import { useState } from 'react';
import { useTasks } from '../context/TaskContext';

const priorityConfig = {
  low: {
    label: 'Low',
    icon: '🟢',
    bg: 'bg-green-500/15',
    color: 'text-green-400',
  },
  medium: {
    label: 'Medium',
    icon: '🔵',
    bg: 'bg-blue-500/15',
    color: 'text-blue-400',
  },
  high: {
    label: 'High',
    icon: '🟠',
    bg: 'bg-orange-500/15',
    color: 'text-orange-400',
  },
  urgent: {
    label: 'Urgent',
    icon: '🔴',
    bg: 'bg-rose-500/15',
    color: 'text-rose-400',
  },
};

const taskStatusConfig = {
  open: { label: 'Open', className: 'bg-slate-500/15 text-slate-300' },
  in_progress: { label: 'In Progress', className: 'bg-blue-500/15 text-blue-300' },
  on_hold: { label: 'On Hold', className: 'bg-amber-500/15 text-amber-300' },
  completed: { label: 'Completed', className: 'bg-green-500/15 text-green-300' },
};

export default function TaskDetails({ task, onClose, onEdit }) {
  const { currentWorkspace, state, dispatch } = useTasks();
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const completedSubtasks = subtasks.filter((subtask) => subtask.completed).length;

  const handleAddSubtask = (event) => {
    event.preventDefault();
    const title = newSubtaskTitle.trim();
    if (!title) return;

    dispatch({
      type: 'ADD_SUBTASK',
      payload: {
        taskId: task.id,
        subtask: {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          title,
          completed: false,
        },
      },
    });
    setNewSubtaskTitle('');
  };

  const assignee =
    currentWorkspace?.team?.find(
      (member) => member.id === task.assignedTo
    ) || (task.assignedTo === state.user?.id ? state.user : null);

  const priority =
    priorityConfig[task.priority] || priorityConfig.medium;
  const taskStatus = taskStatusConfig[task.status] || taskStatusConfig.open;
  const taskGroup = currentWorkspace?.groups?.find((group) => group.id === task.groupId);
  const pinnedCount = currentWorkspace?.tasks?.filter((item) => item.pinned && item.status !== 'completed').length || 0;
  const canPin = task.pinned || pinnedCount < 3;
  const recurrence = task.recurrence;
  const recurrenceLabel = recurrence?.seriesId && recurrence.frequency === 'custom'
    ? `Every ${recurrence.interval} days`
    : recurrence?.seriesId && recurrence.frequency === 'daily'
      ? `Daily at ${recurrence.time}`
      : recurrence?.seriesId && recurrence.frequency === 'weekly'
        ? `Weekly on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][recurrence.weekday]} at ${recurrence.time}`
        : recurrence?.seriesId && recurrence.frequency === 'monthly'
          ? `Monthly on day ${recurrence.dayOfMonth} at ${recurrence.time}`
          : recurrence?.frequency
            ? recurrence.frequency[0].toUpperCase() + recurrence.frequency.slice(1)
            : '';
  const recurrenceStatus = recurrence?.seriesId
    ? recurrence.frequency === 'custom'
      ? recurrence.remainingRepeats > 0
        ? `${recurrence.remainingRepeats} repeat${recurrence.remainingRepeats === 1 ? '' : 's'} remaining after this occurrence`
        : 'Final repeat occurrence'
      : `Next occurrence: ${new Date(recurrence.nextDueAt).toLocaleString()}`
    : recurrence?.total
      ? `${recurrence.occurrence} of ${recurrence.total}`
      : '';

  const formattedDueDate = task.dueDate
    ? new Date(task.dueDate).toLocaleString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'No due date';

  const formattedCreatedDate = task.createdAt
    ? new Date(task.createdAt).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Not available';

  return (
    <div className="relative rounded-3xl bg-slate-900 p-8 text-white">
      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        className="
          absolute
          right-5
          top-5
          flex
          h-10
          w-10
          items-center
          justify-center
          rounded-full
          bg-slate-800
          text-slate-400
          transition-all
          hover:bg-slate-700
          hover:text-white
          rounded-button
        "
      >
        ✕
      </button>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-3xl font-bold">
            {task.title}
          </h2>

          <span className={`rounded-full px-3 py-1 text-xs font-medium ${taskStatus.className}`}>
            {taskStatus.label}
          </span>
        </div>
      </div>

      {/* Description */}
      <div className="mb-8 rounded-2xl bg-slate-800/40 p-3">
        <h3 className="mb-3 text-xs uppercase tracking-wider text-slate-400">
          Description
        </h3>

        <p className="leading-7 text-slate-300">
          {task.description || 'No description provided'}
        </p>
      </div>

      {/* Subtasks */}
      <div className="mb-8 rounded-2xl bg-slate-800/40 p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-xs uppercase tracking-wider text-slate-400">Subtasks</h3>
          {subtasks.length > 0 && (
            <span className="text-xs text-slate-400">
              {completedSubtasks}/{subtasks.length} completed
            </span>
          )}
        </div>

        <form onSubmit={handleAddSubtask} className="mb-3 flex gap-2">
          <input
            type="text"
            value={newSubtaskTitle}
            onChange={(event) => setNewSubtaskTitle(event.target.value)}
            placeholder="Add a subtask"
            aria-label="New subtask title"
            className="min-w-0 flex-1 rounded-xl bg-slate-800 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!newSubtaskTitle.trim()}
            className="rounded-xl bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add
          </button>
        </form>

        {subtasks.length === 0 ? (
          <p className="text-sm text-slate-500">Break this task into smaller steps.</p>
        ) : (
          <ul className="space-y-2">
            {subtasks.map((subtask) => (
              <li key={subtask.id} className="flex items-center gap-3 rounded-xl bg-slate-800/60 px-3 py-2">
                <button
                  type="button"
                  aria-label={subtask.completed ? `Mark ${subtask.title} incomplete` : `Complete ${subtask.title}`}
                  aria-pressed={subtask.completed}
                  onClick={() => dispatch({
                    type: 'TOGGLE_SUBTASK',
                    payload: { taskId: task.id, subtaskId: subtask.id },
                  })}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    subtask.completed
                      ? 'border-blue-500 bg-blue-500 text-white'
                      : 'border-slate-500 text-transparent hover:border-slate-300'
                  }`}
                >
                  {subtask.completed ? '✓' : ''}
                </button>
                <span className={`min-w-0 flex-1 break-words text-sm ${
                  subtask.completed ? 'text-slate-500 line-through' : 'text-slate-200'
                }`}>
                  {subtask.title}
                </span>
                <button
                  type="button"
                  aria-label={`Delete ${subtask.title}`}
                  onClick={() => dispatch({
                    type: 'DELETE_SUBTASK',
                    payload: { taskId: task.id, subtaskId: subtask.id },
                  })}
                  className="rounded-lg px-2 py-1 text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Metadata Grid */}
      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Status */}
        <div className="rounded-2xl bg-slate-800/50 p-4">
          <label htmlFor="task-status" className="mb-2 block text-xs uppercase tracking-wide text-slate-400">
            Status
          </label>
          <select
            id="task-status"
            value={task.status}
            onChange={(event) => dispatch({
              type: 'SET_TASK_STATUS',
              payload: { id: task.id, status: event.target.value },
            })}
            className="w-full rounded-xl bg-slate-800 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        {/* Priority */}
        <div className="rounded-2xl bg-slate-800/50 p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">
            Priority
          </p>

          <span
            className={`
              inline-flex
              items-center
              gap-2
              rounded-full
              px-3
              py-1
              text-sm
              font-medium
              ${priority.bg}
              ${priority.color}
            `}
          >
            <span>{priority.icon}</span>
            {priority.label}
          </span>
        </div>

        {/* Due Date */}
        <div className="rounded-2xl bg-slate-800/50 p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">
            Due Date
          </p>

          <p className="text-slate-200">
            {formattedDueDate}
          </p>
        </div>

        <div className="rounded-2xl bg-slate-800/50 p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">
            Project
          </p>
          <p className="text-slate-200">{taskGroup?.name || 'Ungrouped'}</p>
        </div>

        {/* Assigned To */}
        {currentWorkspace?.teamEnabled && (<div className="rounded-2xl bg-slate-800/50 p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">
            Assigned To
          </p>

          
            <p className="text-slate-200">
              {assignee?.name || 'Unassigned'}
            </p>
         
        </div> )}

        {/* Created */}
        <div className="rounded-2xl bg-slate-800/50 p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">
            Created
          </p>

          <p className="text-slate-200">
            {formattedCreatedDate}
          </p>
        </div>

        {task.recurrence && (
          <div className="rounded-2xl bg-slate-800/50 p-4">
            <p className="mb-2 text-xs uppercase tracking-wide text-slate-400">Repeat</p>
            <p className="text-slate-200">
              {recurrenceLabel}
            </p>
            {recurrenceStatus && <p className="mt-1 text-xs text-slate-400">{recurrenceStatus}</p>}
          </div>
        )}
      </div>

      {/* Actions */}
      {task.status !== 'completed' && (
        <button
          type="button"
          disabled={!canPin}
          onClick={() => dispatch({ type: 'PIN_TASK', payload: task.id })}
          className="mb-4 w-full rounded-2xl bg-slate-800 py-3 font-semibold text-amber-300 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {task.pinned ? 'Unpin task' : canPin ? 'Pin task' : 'Pin limit reached (3 tasks)'}
        </button>
      )}

      {task.status !== 'completed' && (
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_TASK_HOLD', payload: task.id })}
          className={`mb-4 w-full rounded-2xl py-3 font-semibold transition-colors ${
            task.status === 'on_hold'
              ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
          }`}
        >
          {task.status === 'on_hold' ? 'Resume task' : 'Put task on hold'}
        </button>
      )}

      {task.status !== 'completed' && (
        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_TASK', payload: task.id })}
          className="mb-4 w-full rounded-2xl bg-green-600 py-3 font-semibold text-white transition-colors hover:bg-green-500"
        >
          Mark as completed
        </button>
      )}

      <div className="flex gap-4">
        <button
          type="button"
          onClick={onClose}
          className="
            flex-1
            rounded-2xl
            bg-slate-800
            py-3.5
            font-medium
            text-slate-300
            transition-colors
            hover:bg-slate-700
          "
        >
          Close
        </button>

        <button
          type="button"
          onClick={onEdit}
          className="
            flex-1
            rounded-2xl
            bg-blue-500
            py-3.5
            font-semibold
            text-white
            shadow-lg
            shadow-blue-500/20
            transition-all
            hover:bg-blue-400
          "
        >
          Edit Task
        </button>

        <button
          type="button"
          onClick={() => {
            const message = task.recurrence?.seriesId
              ? 'Delete this repeating task and stop its schedule? This action cannot be undone.'
              : 'Delete this task? This action cannot be undone.';
            if (window.confirm(message)) {
              dispatch({ type: 'DELETE_TASK', payload: task.id });
              dispatch({ type: 'CLOSE_TASK_MODAL' });
            }
          }}
          className="
            flex-1
            rounded-2xl
            bg-rose-600
            py-3.5
            font-semibold
            text-white
            shadow-lg
            shadow-rose-600/20
            transition-all
            hover:bg-rose-500
          "
        >
          Delete Task
        </button>
      </div>
    </div>
  );
}