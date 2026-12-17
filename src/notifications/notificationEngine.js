const MINUTE_MS = 60_000;
const DUE_GRACE_MS = 5 * MINUTE_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;

const DEFAULT_NOTIFICATION_SETTINGS = {
  enabled: false,
  before30m: true,
  before5m: true,
  onDue: true,
  dailyPending: false,
  dailyPendingTime: '09:30',
  dailyOverdue: false,
  dailyOverdueTime: '10:00',
};

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function toDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isValidTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function minutesOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function minutesFromTime(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function taskStatus(task) {
  if (task.status) return task.status;
  if (task.onHold) return 'on_hold';
  return task.completed ? 'completed' : 'open';
}

function getTaskDueDate(task) {
  return toDate(task?.dueDate);
}

function getTaskOccurrenceKey(task, dueDate = getTaskDueDate(task)) {
  if (!task?.id || !dueDate) return null;
  const dueKey = dueDate.toISOString();
  const recurrence = task.recurrence;
  if (recurrence?.seriesId) {
    const occurrence = Number(recurrence.occurrence) || 1;
    return `series:${encodeURIComponent(recurrence.seriesId)}:${occurrence}:${dueKey}`;
  }
  return `task:${encodeURIComponent(task.id)}:${dueKey}`;
}

function eventForTask({ workspaceId, task, occurrenceKey, rule, dueDate, title, body }) {
  return {
    id: `${workspaceId}:${rule}:${occurrenceKey}`,
    workspaceId,
    rule,
    taskId: task.id,
    taskTitle: task.title || 'Untitled task',
    occurrenceKey,
    dueAt: dueDate.toISOString(),
    title,
    body,
    canSnooze: rule === 'onDue' || rule === 'snooze',
  };
}

function createDailyEvent({ workspaceId, rule, dateKey, tasks }) {
  const taskNames = tasks.slice(0, 3).map((task) => task.title || 'Untitled task');
  const remainingCount = tasks.length - taskNames.length;
  const suffix = remainingCount > 0 ? `, and ${remainingCount} more` : '';
  const names = taskNames.length ? ` ${taskNames.join(', ')}${suffix}.` : '';
  const subject = rule === 'dailyPending' ? 'pending task' : 'overdue task';
  const phrase = rule === 'dailyPending' ? 'due today' : 'overdue';
  return {
    id: `${workspaceId}:${rule}:${dateKey}`,
    workspaceId,
    rule,
    title: rule === 'dailyPending' ? 'Pending tasks today' : 'Overdue tasks',
    body: `You have ${tasks.length} ${subject}${tasks.length === 1 ? '' : 's'} ${phrase}.${names}`,
    taskIds: tasks.map((task) => task.id),
    canSnooze: false,
  };
}

function validSnooze(value) {
  return isRecord(value) &&
    typeof value.workspaceId === 'string' &&
    typeof value.taskId === 'string' &&
    typeof value.occurrenceKey === 'string' &&
    toDate(value.until);
}

function firedStateEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function getDefaultNotificationSettings() {
  return { ...DEFAULT_NOTIFICATION_SETTINGS };
}

export function normalizeNotificationSettings(value) {
  const settings = isRecord(value) ? value : {};
  return {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...settings,
    enabled: settings.enabled === true,
    before30m: settings.before30m !== false,
    before5m: settings.before5m !== false,
    onDue: settings.onDue !== false,
    dailyPending: settings.dailyPending === true,
    dailyPendingTime: isValidTime(settings.dailyPendingTime)
      ? settings.dailyPendingTime
      : DEFAULT_NOTIFICATION_SETTINGS.dailyPendingTime,
    dailyOverdue: settings.dailyOverdue === true,
    dailyOverdueTime: isValidTime(settings.dailyOverdueTime)
      ? settings.dailyOverdueTime
      : DEFAULT_NOTIFICATION_SETTINGS.dailyOverdueTime,
  };
}

export function normalizeNotificationState(value) {
  const notificationState = isRecord(value) ? value : {};
  const fired = isRecord(notificationState.fired) ? notificationState.fired : {};
  const snoozes = isRecord(notificationState.snoozes) ? notificationState.snoozes : {};
  return { ...notificationState, fired: { ...fired }, snoozes: { ...snoozes } };
}

export function evaluateNotifications({
  activeWorkspace,
  tasks,
  now,
  settings,
  firedState,
}) {
  const currentTime = toDate(now);
  const workspaceId = activeWorkspace?.id;
  const normalizedState = normalizeNotificationState(firedState);
  const currentSettings = normalizeNotificationSettings(settings);
  const taskList = Array.isArray(tasks) ? tasks : [];

  if (!workspaceId || !currentTime || !currentSettings.enabled) {
    return {
      events: [],
      firedState: normalizedState,
      changed: !firedStateEqual(normalizedState, firedState),
    };
  }

  const events = [];
  const fired = { ...normalizedState.fired };
  const snoozes = { ...normalizedState.snoozes };
  const activeOccurrenceKeys = new Set();
  const activeTaskIds = new Set();

  const fire = (key, event) => {
    if (Object.prototype.hasOwnProperty.call(fired, key)) return;
    fired[key] = currentTime.toISOString();
    events.push(event);
  };

  taskList.forEach((task) => {
    if (!task?.id) return;
    activeTaskIds.add(task.id);
    const dueDate = getTaskDueDate(task);
    const occurrenceKey = getTaskOccurrenceKey(task, dueDate);
    if (!dueDate || !occurrenceKey) return;
    activeOccurrenceKeys.add(occurrenceKey);

    const status = taskStatus(task);
    const snoozeKey = `${workspaceId}:${occurrenceKey}`;
    if (status === 'completed') {
      delete snoozes[snoozeKey];
      return;
    }
    if (status === 'on_hold') return;

    const snooze = snoozes[snoozeKey];
    if (validSnooze(snooze) && snooze.workspaceId === workspaceId && snooze.taskId === task.id) {
      const snoozeUntil = toDate(snooze.until);
      if (snoozeUntil <= currentTime) {
        const firedKey = `snooze:${snoozeKey}:${snoozeUntil.toISOString()}`;
        const event = eventForTask({
          workspaceId,
          task,
          occurrenceKey,
          rule: 'snooze',
          dueDate,
          title: 'Snoozed task reminder',
          body: `${task.title || 'Untitled task'} is still due.`,
        });
        event.id = firedKey;
        fire(firedKey, event);
        delete snoozes[snoozeKey];
      }
    }

    const remaining = dueDate.getTime() - currentTime.getTime();
    if (currentSettings.before30m && remaining > 5 * MINUTE_MS && remaining <= 30 * MINUTE_MS) {
      const key = `task:${workspaceId}:${occurrenceKey}:before30m`;
      fire(key, eventForTask({
        workspaceId,
        task,
        occurrenceKey,
        rule: 'before30m',
        dueDate,
        title: 'Task due in 30 minutes',
        body: task.title || 'An upcoming task is due soon.',
      }));
    }
    if (currentSettings.before5m && remaining > 0 && remaining <= 5 * MINUTE_MS) {
      const key = `task:${workspaceId}:${occurrenceKey}:before5m`;
      fire(key, eventForTask({
        workspaceId,
        task,
        occurrenceKey,
        rule: 'before5m',
        dueDate,
        title: 'Task due in 5 minutes',
        body: task.title || 'An upcoming task is due soon.',
      }));
    }
    if (currentSettings.onDue && remaining <= 0 && -remaining <= DUE_GRACE_MS) {
      const key = `task:${workspaceId}:${occurrenceKey}:onDue`;
      fire(key, eventForTask({
        workspaceId,
        task,
        occurrenceKey,
        rule: 'onDue',
        dueDate,
        title: 'Task is due now',
        body: task.title || 'A task is due now.',
      }));
    }
  });

  Object.entries(snoozes).forEach(([key, snooze]) => {
    if (!validSnooze(snooze)) {
      delete snoozes[key];
      return;
    }
    if (snooze.workspaceId !== workspaceId || !activeTaskIds.has(snooze.taskId)) {
      delete snoozes[key];
      return;
    }
    if (!activeOccurrenceKeys.has(snooze.occurrenceKey)) {
      delete snoozes[key];
    }
  });

  const todayKey = localDateKey(currentTime);
  const todayTasks = taskList.filter((task) => {
    const dueDate = getTaskDueDate(task);
    const status = taskStatus(task);
    return dueDate &&
      status !== 'completed' &&
      status !== 'on_hold' &&
      localDateKey(dueDate) === todayKey &&
      dueDate >= currentTime;
  });
  const overdueTasks = taskList.filter((task) => {
    const dueDate = getTaskDueDate(task);
    const status = taskStatus(task);
    return dueDate &&
      status !== 'completed' &&
      status !== 'on_hold' &&
      dueDate < currentTime;
  });
  const digestTimeReached = (time) => minutesOfDay(currentTime) >= minutesFromTime(time);

  if (currentSettings.dailyPending && todayTasks.length && digestTimeReached(currentSettings.dailyPendingTime)) {
    const key = `daily:${workspaceId}:dailyPending:${todayKey}`;
    fire(key, createDailyEvent({ workspaceId, rule: 'dailyPending', dateKey: todayKey, tasks: todayTasks }));
  }
  if (currentSettings.dailyOverdue && overdueTasks.length && digestTimeReached(currentSettings.dailyOverdueTime)) {
    const key = `daily:${workspaceId}:dailyOverdue:${todayKey}`;
    fire(key, createDailyEvent({ workspaceId, rule: 'dailyOverdue', dateKey: todayKey, tasks: overdueTasks }));
  }

  const minimumFiredAt = currentTime.getTime() - 31 * DAY_MS;
  Object.entries(fired).forEach(([key, value]) => {
    if (key.startsWith('daily:')) {
      const firedAt = toDate(value);
      if (!firedAt || firedAt.getTime() < minimumFiredAt) delete fired[key];
      return;
    }
    if (key.startsWith('task:') || key.startsWith('snooze:')) {
      const belongsToActiveTask = [...activeOccurrenceKeys].some((occurrenceKey) =>
        key.includes(`:${occurrenceKey}:`) || key.endsWith(`:${occurrenceKey}`)
      );
      if (!belongsToActiveTask) delete fired[key];
    }
  });

  const nextFiredState = { ...normalizedState, fired, snoozes };
  return {
    events,
    firedState: nextFiredState,
    changed: !firedStateEqual(nextFiredState, normalizedState),
  };
}

export function scheduleTaskSnooze({
  firedState,
  workspaceId,
  taskId,
  occurrenceKey,
  minutes,
  now,
}) {
  if (!workspaceId || !taskId || !occurrenceKey) {
    throw new TypeError('Workspace, task, and occurrence identifiers are required to snooze a reminder.');
  }
  if (minutes !== 5 && minutes !== 10) {
    throw new RangeError('Task reminders can only be snoozed for 5 or 10 minutes.');
  }
  const scheduledAt = toDate(now);
  if (!scheduledAt) throw new TypeError('A valid snooze start time is required.');

  const normalizedState = normalizeNotificationState(firedState);
  const until = new Date(scheduledAt.getTime() + minutes * MINUTE_MS).toISOString();
  const key = `${workspaceId}:${occurrenceKey}`;
  return {
    ...normalizedState,
    snoozes: {
      ...normalizedState.snoozes,
      [key]: {
        workspaceId,
        taskId,
        occurrenceKey,
        minutes,
        scheduledAt: scheduledAt.toISOString(),
        until,
      },
    },
  };
}
