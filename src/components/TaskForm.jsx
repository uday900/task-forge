import { useState } from 'react';
import { useTasks } from '../context/TaskContext';
import { getFirstRecurrenceDate, toLocalDateTimeValue } from '../utils/recurrenceUtils';

export default function TaskForm({ onClose, task }) {
  const { currentWorkspace, dispatch, state } = useTasks();
  const team = currentWorkspace?.team || [];
  const groups = currentWorkspace?.groups || [];
  const defaultEffectiveAt = toLocalDateTimeValue(new Date());

  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    priority: task?.priority || 'medium',
    deadline: toLocalDateTimeValue(task?.dueDate),
    assignee: task?.assignedTo || '',
    groupId: task
      ? task.groupId || ''
      : state.selectedGroupId && state.selectedGroupId !== 'ungrouped'
        ? state.selectedGroupId
        : '',
    repeatFrequency: task?.recurrence?.frequency || 'none',
    repeatInterval: task?.recurrence?.interval || 2,
    repeatTime: task?.recurrence?.time || '00:00',
    repeatWeekday: String(task?.recurrence?.weekday ?? new Date().getDay()),
    repeatMonthDay: String(task?.recurrence?.dayOfMonth || 1),
    effectiveAt: toLocalDateTimeValue(task?.recurrence?.effectiveAt) || defaultEffectiveAt,
  });

  const [titleError, setTitleError] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!form.title.trim()) {
      setTitleError(true);
      return;
    }

    setTitleError(false);

    const createdAt = new Date().toISOString();
    const seriesId = task?.recurrence?.seriesId || task?.id ||
      `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let recurrence = null;
    if (form.repeatFrequency !== 'none') {
      const interval = form.repeatFrequency === 'custom'
        ? Math.max(1, Math.floor(Number(form.repeatInterval) || 1))
        : 1;
      const occurrence = task?.recurrence?.occurrence || 1;
      recurrence = {
        seriesId,
        frequency: form.repeatFrequency,
        interval,
        time: form.repeatTime,
        weekday: Number(form.repeatWeekday),
        dayOfMonth: Number(form.repeatMonthDay),
        effectiveAt: form.repeatFrequency === 'custom'
          ? new Date(form.effectiveAt).toISOString()
          : createdAt,
        nextDueAt: null,
        occurrence,
        remainingRepeats: form.repeatFrequency === 'custom'
          ? Math.max(0, interval - occurrence + 1)
          : null,
      };
      const editedDueDate = task && form.deadline
        ? new Date(form.deadline).toISOString()
        : task?.dueDate;
      const recurrenceAnchor = task
        ? editedDueDate || task.createdAt || createdAt
        : createdAt;
      recurrence.nextDueAt = getFirstRecurrenceDate(recurrenceAnchor, recurrence).toISOString();
    }

    if (task) {
      // Edit mode - update existing task
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          id: task.id,
          title: form.title,
          description: form.description,
          priority: form.priority,
          dueDate: form.deadline || null,
          assignedTo: form.assignee || null,
          groupId: form.groupId || null,
          recurrence,
        },
      });
    } else {
      dispatch({
        type: 'ADD_TASK',
        payload: {
          id: recurrence ? `${seriesId}-1` : seriesId,
          createdAt,
          title: form.title.trim(),
          description: form.description,
          priority: form.priority,
          dueDate: form.deadline ? new Date(form.deadline).toISOString() : null,
          assignedTo: form.assignee || null,
          groupId: form.groupId || null,
          ...(recurrence && { recurrence }),
        },
      });
    }

    if (!task) {
      setForm({
        title: '',
        description: '',
        priority: 'medium',
        deadline: '',
        assignee: '',
        groupId: '',
        repeatFrequency: 'none',
        repeatInterval: 2,
        repeatTime: '00:00',
        repeatWeekday: String(new Date().getDay()),
        repeatMonthDay: '1',
        effectiveAt: toLocalDateTimeValue(new Date()),
      });
    }

    if (onClose) onClose();
  };

  const isEditMode = !!task;

  return (
    <div className="bg-slate-900 rounded-3xl p-8 relative">
      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center text-white font-bold text-xl transition-colors"
        aria-label="Close"
      >
        ✕
      </button>

      <h2 className="text-3xl font-bold text-white mb-6">
        {isEditMode ? 'Edit Task' : 'Create Task'}
      </h2>

      <form onSubmit={handleSubmit}>
        {/* Title */}
        <div className="mb-2">
          <label className="block text-sm text-slate-400 mb-2">
            Task Title *
          </label>
          <input
            placeholder="Enter task title"
            className="
          w-full
          rounded-2xl
          bg-slate-800
          px-3
          py-2
          text-white
          outline-none
          focus:ring-2
          focus:ring-blue-500
        "
            value={form.title}
            onChange={(e) => {
              setForm({ ...form, title: e.target.value });
              if (titleError) setTitleError(false);
            }}
            required
          />
          {titleError && (
            <p className="text-red-500 text-sm mt-2">Title is required</p>
          )}
        </div>

      {/* Description */}
      <div className="mb-2">
        <label className="block text-sm text-slate-400 mb-2">
          Description
        </label>
        <textarea
          rows={4}
          placeholder="Describe your task..."
          className="
        w-full
        rounded-2xl
        bg-slate-800
        px-3
        py-2
        text-white
        outline-none
        resize-none
        focus:ring-2
        focus:ring-blue-500
      "
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>

      {/* Priority */}
      <div className="mb-2">
        <label className="block text-sm text-slate-400 mb-2">
          Priority
        </label>

        <select
          className="
        w-full
        rounded-2xl
        bg-slate-800
        px-4
        py-3
        text-white
        outline-none
      "
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
        >
          <option value="low">🟢 Low</option>
          <option value="medium">🟡 Medium</option>
          <option value="high">🟠 High</option>
          <option value="urgent">🔴 Urgent</option>
        </select>
      </div>

      {/* Due Date */}
      <div className="mb-2">
        <label className="block text-sm text-slate-400 mb-2">
          Due Date
        </label>

        <input
          type="datetime-local"
          className="
        w-full
        rounded-2xl
        bg-slate-800
        px-4
        py-3
        text-white
        outline-none
      "
          value={form.deadline}
          onChange={(e) => setForm({ ...form, deadline: e.target.value })}
        />
      </div>

      {/* Project */}
      <div className="mb-2">
        <label className="block text-sm text-slate-400 mb-2">Project</label>
        <select
          className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
          value={form.groupId}
          onChange={(event) => setForm({ ...form, groupId: event.target.value })}
        >
          <option value="">Ungrouped</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>{group.name}</option>
          ))}
        </select>
      </div>

      {/* Assignee */}
      {currentWorkspace?.teamEnabled && team.length > 0 && (
        <div className="mb-2">
          <label className="block text-sm text-slate-400 mb-2">
            Assign To
          </label>

          <select
            className="
          w-full
          rounded-2xl
          bg-slate-800
          px-4
          py-3
          text-white
          outline-none
        "
            value={form.assignee}
            onChange={(e) => setForm({ ...form, assignee: e.target.value })}
          >
            <option value="">Select an assignee</option>
            <option value={state.user?.id || 'self'}>Assign to me</option>

            {team.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm text-slate-400">Repeat</label>
            <select
              className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
              value={form.repeatFrequency}
              onChange={(e) => setForm({ ...form, repeatFrequency: e.target.value })}
            >
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="custom">Every X days</option>
            </select>
          </div>
          {isEditMode && (
            <p className="self-end pb-3 text-xs text-slate-500">
              Repeat changes update this task&apos;s schedule.
            </p>
          )}
          {form.repeatFrequency === 'daily' && (
            <div>
              <label className="mb-2 block text-sm text-slate-400">Repeat time</label>
              <input
                type="time"
                required
                className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                value={form.repeatTime}
                onChange={(e) => setForm({ ...form, repeatTime: e.target.value })}
              />
            </div>
          )}
          {form.repeatFrequency === 'weekly' && (
            <>
              <div>
                <label className="mb-2 block text-sm text-slate-400">Repeat on</label>
                <select
                  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                  value={form.repeatWeekday}
                  onChange={(e) => setForm({ ...form, repeatWeekday: e.target.value })}
                >
                  {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => (
                    <option key={day} value={index}>{day}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm text-slate-400">Repeat time</label>
                <input
                  type="time"
                  required
                  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                  value={form.repeatTime}
                  onChange={(e) => setForm({ ...form, repeatTime: e.target.value })}
                />
              </div>
            </>
          )}
          {form.repeatFrequency === 'monthly' && (
            <>
              <div>
                <label className="mb-2 block text-sm text-slate-400">Repeat on day</label>
                <select
                  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                  value={form.repeatMonthDay}
                  onChange={(e) => setForm({ ...form, repeatMonthDay: e.target.value })}
                >
                  {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
                    <option key={day} value={day}>{day}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm text-slate-400">Repeat time</label>
                <input
                  type="time"
                  required
                  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                  value={form.repeatTime}
                  onChange={(e) => setForm({ ...form, repeatTime: e.target.value })}
                />
              </div>
            </>
          )}
          {form.repeatFrequency === 'custom' && (
            <>
              <div>
                <label className="mb-2 block text-sm text-slate-400">Days between repeats</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                  value={form.repeatInterval}
                  onChange={(e) => setForm({ ...form, repeatInterval: e.target.value })}
                />
                <p className="mt-1 text-xs text-slate-500">
                  The task will repeat this many times after the first occurrence.
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm text-slate-400">Effective date and time</label>
                <input
                  type="datetime-local"
                  required
                  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-white outline-none"
                  value={form.effectiveAt}
                  onChange={(e) => setForm({ ...form, effectiveAt: e.target.value })}
                />
                <p className="mt-1 text-xs text-slate-500">Defaults to the task creation time.</p>
              </div>
            </>
          )}
        </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onClose}
          className="
        flex-1
        rounded-2xl
        bg-slate-800
        py-3
        font-medium
        text-slate-300
        hover:bg-slate-700
      "
        >
          Cancel
        </button>

        <button
          type="submit"
          className="
        flex-1
        rounded-2xl
        bg-blue-500
        py-3
        font-semibold
        text-white
        shadow-lg
        shadow-blue-500/20
        hover:bg-blue-400
        transition-all
      "
        >
          {isEditMode ? 'Update Task' : 'Create Task'}
        </button>
      </div>
      </form>
    </div>
  );
}
