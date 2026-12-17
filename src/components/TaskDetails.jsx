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
  open: { label: 'Open' },
  in_progress: { label: 'In Progress' },
  on_hold: { label: 'On Hold' },
  completed: { label: 'Completed' },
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
    ) || (task.assignedTo === 'self'
      ? { name: 'You' }
      : task.assignedTo === state.user?.id
        ? state.user
        : null);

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

  const updateTask = (updates) => {
      dispatch({
        type: 'UPDATE_TASK',
        payload: { id: task.id, ...updates },
      });
  };

  const handleDeleteTask = () => {
      const message = task.recurrence?.seriesId
        ? 'Delete this repeating task and stop its schedule? This action cannot be undone.'
        : 'Delete this task? This action cannot be undone.';
      if (!window.confirm(message)) return;

      dispatch({ type: 'DELETE_TASK', payload: task.id });
      onClose();
  };

  return (
    <div className="task-details-view">
      <header className="task-details-toolbar">
        <div className="task-details-toolbar-status">
          <label htmlFor="task-details-status" className="sr-only">Task status</label>
          <select
            id="task-details-status"
            aria-label={`Task status: ${taskStatus.label}`}
            value={task.status || 'open'}
            data-status={task.status || 'open'}
            onChange={(event) => dispatch({
              type: 'SET_TASK_STATUS',
              payload: { id: task.id, status: event.target.value },
            })}
            className="task-details-status-select"
          >
            {Object.entries(taskStatusConfig).map(([status, config]) => (
              <option key={status} value={status}>{config.label}</option>
            ))}
          </select>
        </div>

        <div className="task-details-toolbar-actions">
          <button
            type="button"
            aria-label={task.status === 'completed' ? 'Reopen task' : 'Mark task as completed'}
            title={task.status === 'completed' ? 'Reopen task' : 'Mark task as completed'}
            onClick={() => dispatch({ type: 'TOGGLE_TASK', payload: task.id })}
            className={`task-details-action task-details-action-primary ${
              task.status === 'completed' ? 'is-completed' : ''
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{task.status === 'completed' ? 'Reopen' : 'Complete'}</span>
          </button>

          {task.status !== 'completed' && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_TASK_HOLD', payload: task.id })}
              className="task-details-action task-details-action-hold"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                {task.status === 'on_hold'
                  ? <path d="m8 5 11 7-11 7V5Z" strokeLinejoin="round" />
                  : <path d="M8 5v14m8-14v14" strokeLinecap="round" />}
              </svg>
              <span>{task.status === 'on_hold' ? 'Resume' : 'Put On Hold'}</span>
            </button>
          )}

          {task.status !== 'completed' && (
            <button
              type="button"
              aria-label={task.pinned ? 'Unpin task' : canPin ? 'Pin task' : 'Pin limit reached'}
              title={task.pinned ? 'Unpin task' : canPin ? 'Pin task' : 'Pin limit reached (3 tasks)'}
              disabled={!canPin}
              onClick={() => dispatch({ type: 'PIN_TASK', payload: task.id })}
              className="task-details-icon-action task-details-pin-action"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m16 3 5 5-4 1-4 4-1 6-2-2-4 4-1-1 4-4-2-2 6-1 4-4 1-4Z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}

          <button
            type="button"
            aria-label="Edit task"
            title="Edit task"
            onClick={onEdit}
            className="task-details-icon-action"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Delete task"
            title="Delete task"
            onClick={handleDeleteTask}
            className="task-details-icon-action task-details-delete-action"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Close task details"
            title="Close"
            onClick={onClose}
            className="task-details-icon-action task-details-close-action"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <div className="task-details-scroll">
        <section className="task-details-title-section">
          <p className="task-details-eyebrow">Task title</p>
          <h1>{task.title}</h1>
        </section>

        <section className="task-details-description-section">
          <h2 className="task-details-eyebrow">Execution notes &amp; description</h2>
          <div className="task-details-description">
            {task.description || 'No description provided'}
          </div>
        </section>

        <section className="task-details-properties">
          <h2 className="task-details-eyebrow">Task properties</h2>
          <div className="task-details-properties-grid">
            <div className="task-details-property">
              <label htmlFor="task-details-priority">Priority</label>
              <select
                id="task-details-priority"
                aria-label={`Priority: ${(priorityConfig[task.priority] || priorityConfig.medium).label}`}
                value={task.priority || 'medium'}
                onChange={(event) => updateTask({ priority: event.target.value })}
              >
                {Object.entries(priorityConfig).map(([value, option]) => (
                  <option key={value} value={value}>{option.icon} {option.label}</option>
                ))}
              </select>
            </div>

            <div className="task-details-property">
              <label>Due date</label>
              <div className="task-details-property-value">{formattedDueDate}</div>
            </div>

            {currentWorkspace?.teamEnabled && (
              <div className="task-details-property">
                <label htmlFor="task-details-assignee">Owner / Assignee</label>
                <select
                  id="task-details-assignee"
                  aria-label={`Owner or assignee: ${assignee?.name || 'Unassigned'}`}
                  value={task.assignedTo || ''}
                  onChange={(event) => updateTask({ assignedTo: event.target.value || null })}
                >
                  <option value="">Unassigned</option>
                  <option value={state.user?.id || 'self'}>Assign to me</option>
                  {currentWorkspace.team.map((member) => (
                    <option key={member.id} value={member.id}>{member.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="task-details-property">
              <label>Project</label>
              <div className="task-details-property-value">{taskGroup?.name || 'Ungrouped'}</div>
            </div>

            <div className="task-details-property">
              <label>Schedule / Recurrence</label>
              <div className="task-details-property-value">
                {task.recurrence ? recurrenceLabel : 'One-time task'}
              </div>
              {recurrenceStatus && <p>{recurrenceStatus}</p>}
            </div>

            <div className="task-details-property">
              <label>Created</label>
              <div className="task-details-property-value">{formattedCreatedDate}</div>
            </div>
          </div>
        </section>

      {/* Subtasks */}
      <section className="task-details-subtasks">
        <div className="task-details-subtasks-header">
          <h2 className="task-details-eyebrow">Subtasks</h2>
          {subtasks.length > 0 && (
            <span className="task-details-subtask-progress">
              {completedSubtasks}/{subtasks.length} completed
            </span>
          )}
        </div>

        <form onSubmit={handleAddSubtask} className="task-details-subtask-form">
          <input
            type="text"
            value={newSubtaskTitle}
            onChange={(event) => setNewSubtaskTitle(event.target.value)}
            placeholder="Add a subtask"
            aria-label="New subtask title"
          />
          <button type="submit" disabled={!newSubtaskTitle.trim()}>Add</button>
        </form>

        {subtasks.length === 0 ? (
          <p className="task-details-empty-subtasks">Break this task into smaller steps.</p>
        ) : (
          <ul className="task-details-subtask-list">
            {subtasks.map((subtask) => (
              <li key={subtask.id}>
                <button
                  type="button"
                  aria-label={subtask.completed ? `Mark ${subtask.title} incomplete` : `Complete ${subtask.title}`}
                  aria-pressed={subtask.completed}
                  onClick={() => dispatch({
                    type: 'TOGGLE_SUBTASK',
                    payload: { taskId: task.id, subtaskId: subtask.id },
                  })}
                  className={subtask.completed ? 'is-completed' : ''}
                >
                  {subtask.completed ? '✓' : ''}
                </button>
                <span className={subtask.completed ? 'is-completed' : ''}>{subtask.title}</span>
                <button
                  type="button"
                  aria-label={`Delete ${subtask.title}`}
                  onClick={() => dispatch({
                    type: 'DELETE_SUBTASK',
                    payload: { taskId: task.id, subtaskId: subtask.id },
                  })}
                  className="task-details-subtask-delete"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>
    </div>
  );
}