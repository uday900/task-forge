import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateNotifications,
  getDefaultNotificationSettings,
  scheduleTaskSnooze,
} from './notificationEngine.js';

const workspace = { id: 'alpha', name: 'Alpha' };

function createTask(dueDate, overrides = {}) {
  return {
    id: 'task-1',
    title: 'Review release',
    status: 'open',
    dueDate: dueDate.toISOString(),
    ...overrides,
  };
}

function evaluate(tasks, now, overrides = {}) {
  return evaluateNotifications({
    activeWorkspace: workspace,
    tasks,
    now,
    settings: { ...getDefaultNotificationSettings(), enabled: true, ...overrides.settings },
    firedState: overrides.firedState || { fired: {}, snoozes: {} },
  });
}

test('fires the 30-minute, 5-minute, and due reminders once per occurrence', () => {
  const dueAt = new Date(2026, 0, 12, 12, 0);
  const task = createTask(dueAt);

  const thirtyMinutesBefore = evaluate([task], new Date(dueAt.getTime() - 30 * 60_000));
  assert.deepEqual(thirtyMinutesBefore.events.map((event) => event.rule), ['before30m']);
  const repeatedTick = evaluate([task], new Date(dueAt.getTime() - 29 * 60_000), {
    firedState: thirtyMinutesBefore.firedState,
  });
  assert.equal(repeatedTick.events.length, 0);

  const fiveMinutesBefore = evaluate([task], new Date(dueAt.getTime() - 5 * 60_000), {
    firedState: thirtyMinutesBefore.firedState,
  });
  assert.deepEqual(fiveMinutesBefore.events.map((event) => event.rule), ['before5m']);

  const onDue = evaluate([task], dueAt, { firedState: fiveMinutesBefore.firedState });
  assert.deepEqual(onDue.events.map((event) => event.rule), ['onDue']);
  assert.equal(evaluate([task], dueAt, { firedState: onDue.firedState }).events.length, 0);
});

test('skips completed and on-hold tasks and does not alert when notifications are disabled', () => {
  const dueAt = new Date(2026, 0, 12, 12, 0);
  const now = new Date(dueAt.getTime() - 2 * 60_000);
  assert.equal(evaluate([createTask(dueAt, { status: 'completed' })], now).events.length, 0);
  assert.equal(evaluate([createTask(dueAt, { status: 'on_hold' })], now).events.length, 0);
  assert.equal(evaluate([createTask(dueAt)], now, { settings: { enabled: false } }).events.length, 0);
});

test('snoozes without changing due date and fires one follow-up when the snooze expires', () => {
  const now = new Date(2026, 0, 12, 12, 0);
  const task = createTask(now);
  const dueEvent = evaluate([task], now).events[0];
  const snoozedState = scheduleTaskSnooze({
    firedState: evaluate([task], now).firedState,
    workspaceId: workspace.id,
    taskId: task.id,
    occurrenceKey: dueEvent.occurrenceKey,
    minutes: 5,
    now,
  });

  assert.equal(task.dueDate, now.toISOString());
  assert.equal(evaluate([task], new Date(now.getTime() + 4 * 60_000), {
    firedState: snoozedState,
  }).events.length, 0);
  const followUp = evaluate([task], new Date(now.getTime() + 5 * 60_000), {
    firedState: snoozedState,
  });
  assert.deepEqual(followUp.events.map((event) => event.rule), ['snooze']);
  assert.equal(evaluate([task], new Date(now.getTime() + 6 * 60_000), {
    firedState: followUp.firedState,
  }).events.length, 0);

  const tenMinuteState = scheduleTaskSnooze({
    firedState: evaluate([task], now).firedState,
    workspaceId: workspace.id,
    taskId: task.id,
    occurrenceKey: dueEvent.occurrenceKey,
    minutes: 10,
    now,
  });
  assert.equal(evaluate([task], new Date(now.getTime() + 9 * 60_000), {
    firedState: tenMinuteState,
  }).events.length, 0);
  assert.deepEqual(evaluate([task], new Date(now.getTime() + 10 * 60_000), {
    firedState: tenMinuteState,
  }).events.map((event) => event.rule), ['snooze']);
});

test('fires each daily digest once at its configured local time with matching tasks only', () => {
  const now = new Date(2026, 0, 12, 9, 45);
  const pendingToday = createTask(new Date(2026, 0, 12, 14, 0), { id: 'today' });
  const overdue = createTask(new Date(2026, 0, 11, 14, 0), { id: 'late' });
  const done = createTask(new Date(2026, 0, 12, 11, 0), { id: 'done', status: 'completed' });
  const result = evaluate([pendingToday, overdue, done], now, {
    settings: {
      dailyPending: true,
      dailyPendingTime: '09:45',
      dailyOverdue: true,
      dailyOverdueTime: '10:15',
    },
  });

  assert.deepEqual(result.events.map((event) => event.rule), ['dailyPending']);
  assert.deepEqual(result.events[0].taskIds, ['today']);
  const beforeOverdueTime = evaluate([pendingToday, overdue, done], new Date(2026, 0, 12, 10, 14), {
    settings: {
      dailyPending: true,
      dailyPendingTime: '09:45',
      dailyOverdue: true,
      dailyOverdueTime: '10:15',
    },
    firedState: result.firedState,
  });
  assert.equal(beforeOverdueTime.events.length, 0);
  const afterOverdueTime = evaluate([pendingToday, overdue, done], new Date(2026, 0, 12, 10, 15), {
    settings: {
      dailyPending: true,
      dailyPendingTime: '09:45',
      dailyOverdue: true,
      dailyOverdueTime: '10:15',
    },
    firedState: beforeOverdueTime.firedState,
  });
  assert.deepEqual(afterOverdueTime.events.map((event) => event.rule), ['dailyOverdue']);
  assert.equal(evaluate([pendingToday, overdue, done], new Date(2026, 0, 12, 10, 16), {
    settings: { dailyPending: true, dailyOverdue: true },
    firedState: afterOverdueTime.firedState,
  }).events.length, 0);
});

test('uses workspace-scoped event keys for otherwise identical tasks', () => {
  const dueAt = new Date(2026, 0, 12, 12, 0);
  const task = createTask(dueAt);
  const alphaEvent = evaluate([task], dueAt).events[0];
  const betaResult = evaluateNotifications({
    activeWorkspace: { id: 'beta', name: 'Beta' },
    tasks: [task],
    now: dueAt,
    settings: { ...getDefaultNotificationSettings(), enabled: true },
    firedState: { fired: {}, snoozes: {} },
  });

  assert.notEqual(alphaEvent.id, betaResult.events[0].id);
  assert.equal(betaResult.events[0].workspaceId, 'beta');
});
