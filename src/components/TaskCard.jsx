import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTasks } from "../context/TaskContext";
import Avatar from "./Avatar";

const priorityConfig = {
  low: {
    label: "Low",
    className: "border-slate-600 bg-slate-700/40 text-slate-300",
  },
  medium: {
    label: "Medium",
    className: " border-amber-500/50 bg-amber-500/10 text-amber-300",
  },
  high: {
    label: "High",
    className: " border-rose-500/50 bg-rose-500/10 text-rose-300",
  },
  urgent: {
    label: "Urgent",
    className: " border-red-800/60 bg-red-500/15 text-red-500",
  },
};

const statusConfig = {
  open: { label: 'Open', className: 'bg-slate-500/10 text-slate-300' },
  in_progress: { label: 'In Progress', className: 'bg-blue-500/10 text-blue-300' },
  on_hold: { label: 'On Hold', className: 'bg-amber-500/10 text-amber-300' },
  completed: { label: 'Completed', className: 'bg-green-500/10 text-green-300' },
};

function getTaskAttachmentCount(task) {
  return Array.isArray(task.attachments) ? task.attachments.length : 0;
}

export default function TaskCard({
  task,
  overdueLabel,
  selectionMode = false,
  selected = false,
  onSelectTask,
}) {
  const { currentWorkspace, dispatch } = useTasks();
  const isCompleted = task.status === 'completed';
  const [localCompleted, setLocalCompleted] = useState(isCompleted);
  const [isRemoving, setIsRemoving] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const removeTimeout = useRef(null);
  const contextMenuRef = useRef(null);

  useEffect(() => {
    setLocalCompleted(isCompleted);
  }, [isCompleted]);

  useEffect(() => {
    return () => {
      if (removeTimeout.current) {
        clearTimeout(removeTimeout.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const closeMenu = (event) => {
      if (contextMenuRef.current?.contains(event.target)) return;
      setContextMenu(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') closeMenu();
    };
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [contextMenu]);

  const assignee = currentWorkspace?.team?.find(
    (member) => member.id === task.assignedTo
  ) || (task.assignedTo === "self" ? { name: "You" } : null);
  const holdDate = task.onHoldSince ? new Date(task.onHoldSince) : null;

  const priority =
    priorityConfig[task.priority] || priorityConfig.medium;

  const handleTaskClick = () => {
    if (selectionMode && !isCompleted) {
      onSelectTask?.(task.id);
      return;
    }
    dispatch({
      type: "SELECT_TASK",
      payload: task.id,
    });
  };

  const openContextMenu = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      x: Math.max(0, Math.min(event.clientX, window.innerWidth - 180)),
      y: Math.max(0, Math.min(event.clientY, window.innerHeight - 210)),
    });
  };

  const handleMenuAction = (action) => {
    setContextMenu(null);
    if (action === 'select') {
      onSelectTask?.(task.id);
    } else if (action === 'delete') {
      const message = task.recurrence?.seriesId
        ? 'Delete this repeating task and stop its schedule? This action cannot be undone.'
        : 'Delete this task? This action cannot be undone.';
      if (window.confirm(message)) {
        dispatch({ type: 'DELETE_TASK', payload: task.id });
      }
    } else if (action === 'edit') {
      dispatch({ type: 'START_EDITING_TASK', payload: task.id });
    } else if (action === 'complete') {
      dispatch({ type: 'TOGGLE_TASK', payload: task.id });
    } else if (action === 'pin') {
      dispatch({ type: 'PIN_TASK', payload: task.id });
    }
  };

  const pinnedCount = currentWorkspace?.tasks?.filter((item) => item.pinned && item.status !== 'completed').length || 0;
  const canPin = task.pinned || pinnedCount < 3;
  const taskStatus = statusConfig[task.status] || statusConfig.open;
  const taskStatusTitle = task.status === 'on_hold' && holdDate
    ? `On hold since ${holdDate.toLocaleDateString()}`
    : taskStatus.label;
  const dateLabel = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      })
    : null;
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const completedSubtasks = subtasks.filter((subtask) => subtask.completed).length;
  const attachmentCount = getTaskAttachmentCount(task);
  const taskGroup = currentWorkspace?.groups?.find((group) => group.id === task.groupId);
  const recurrence = task.recurrence?.seriesId ? task.recurrence : null;
  const repeatLabel = recurrence?.frequency === 'daily'
    ? 'Daily'
    : recurrence?.frequency === 'weekly'
      ? 'Weekly'
      : recurrence?.frequency === 'monthly'
        ? 'Monthly'
        : recurrence?.frequency === 'custom'
          ? `Every ${recurrence.interval}d`
          : null;
  const recurrenceTitle = recurrence?.frequency === 'daily'
    ? `Daily at ${recurrence.time}`
    : recurrence?.frequency === 'weekly'
      ? `Weekly on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][recurrence.weekday]} at ${recurrence.time}`
      : recurrence?.frequency === 'monthly'
        ? `Monthly on day ${recurrence.dayOfMonth} at ${recurrence.time}`
        : recurrence?.frequency === 'custom'
          ? `Every ${recurrence.interval} day${recurrence.interval === 1 ? '' : 's'}`
          : '';

  return (
    <div
      className={`
        relative
        group
        task-card
        hover-menu-parent
        flex
        min-w-0
        items-center
        gap-2
        px-3
        py-2.5
        rounded-lg
        transition-all
        duration-300
        transform-gpu
        cursor-pointer
        bg-sky-700/10
        ${selected ? 'ring-2 ring-blue-400 bg-blue-500/10' : ''}
        ${isRemoving ? 'translate-x-6 opacity-0 scale-95' : ''}
        ${isCompleted ? 'translate-x-2 hover:bg-sky-700/10' : 'hover:bg-sky-700/20'}
      `}
      onClick={handleTaskClick}
      onContextMenu={openContextMenu}
    >
      <button
        type="button"
        aria-label="Task options"
        title="Task options"
        onClick={openContextMenu}
        className="task-card-options hover-menu-trigger absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>

      <div className="flex h-5 shrink-0 items-center gap-2 self-center">
        <button
          type="button"
          aria-label={selected ? 'Deselect task' : 'Select task'}
          aria-pressed={selected}
          title={selected ? 'Deselect task' : 'Select task'}
          onClick={(event) => {
            event.stopPropagation();
            onSelectTask?.(task.id);
          }}
          className={`h-4 w-4 shrink-0 items-center justify-center rounded-sm border transition-colors ${
            selectionMode && !isCompleted ? 'flex' : 'hidden'
          } ${
            selected
              ? 'border-blue-500 bg-blue-500 text-white'
              : 'border-slate-500 text-transparent hover:border-slate-300'
          }`}
        >
          {selected && (
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none">
              <path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>

        <button
          type="button"
          aria-label={isCompleted ? 'Mark task as open' : 'Mark task as completed'}
          aria-pressed={isCompleted}
          onClick={(e) => {
            e.stopPropagation();
            if (isRemoving) return;
            setLocalCompleted((value) => !value);
            setIsRemoving(true);
            removeTimeout.current = window.setTimeout(() => {
              dispatch({
                type: 'TOGGLE_TASK',
                payload: task.id,
              });
              setIsRemoving(false);
            }, 220);
          }}
          className={`
            task-card-completion-toggle
            flex
            h-5
            w-5
            shrink-0
            items-center
            justify-center
            self-center
            rounded-full
            border-2
            transition-all
            duration-300
            ${localCompleted ? 'border-green-500 bg-green-500 text-white scale-105' : 'border-slate-500 hover:border-slate-300 hover:scale-110'}
          `}
        >
          {localCompleted ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3 w-3"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={3}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          ) : null}
        </button>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <p
          className={`task-card-title min-w-0 flex-1 truncate whitespace-nowrap text-[14px] leading-5 ${
            isCompleted ? 'line-through text-slate-500 opacity-80' : 'text-slate-300'
          }`}
          title={task.title}
        >
          {task.title}
        </p>

        {taskGroup && (
          <span
            className="max-w-24 shrink-0 truncate rounded-full bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-300"
            title={taskGroup.name}
          >
            {taskGroup.name}
          </span>
        )}

        {repeatLabel && (
          <span
            className="shrink-0 rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-300"
            title={recurrenceTitle}
          >
            {repeatLabel}
          </span>
        )}

        {subtasks.length > 0 && (
          <span
            className="shrink-0 whitespace-nowrap text-[11px] text-slate-500"
            title={`${completedSubtasks} of ${subtasks.length} subtasks completed`}
          >
            {completedSubtasks}/{subtasks.length} subtasks
          </span>
        )}

        {attachmentCount > 0 && (
          <span
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] text-slate-400"
            title={`${attachmentCount} attachment${attachmentCount === 1 ? '' : 's'}`}
            aria-label={`${attachmentCount} attachment${attachmentCount === 1 ? '' : 's'}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="m8 12.5 6.7-6.7a3 3 0 0 1 4.2 4.2l-8.5 8.5a5 5 0 0 1-7.1-7.1l8.5-8.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {attachmentCount}
          </span>
        )}

        {task.status !== 'open' && (
          <span
            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${taskStatus.className}`}
            title={taskStatusTitle}
          >
            {taskStatus.label}
          </span>
        )}
      </div>

      <div className="task-card-priority flex shrink-0 items-center gap-2">
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${priority.className}`}
        >
          {priority.label}
        </span>

        {overdueLabel && (
          <span className="shrink-0 text-[11px] font-semibold text-red-400" title="Overdue">
            {overdueLabel}
          </span>
        )}

        {dateLabel && (
          <span
            className={`shrink-0 whitespace-nowrap text-[11px] ${overdueLabel ? 'text-red-400' : 'text-slate-500'}`}
            title={new Date(task.dueDate).toLocaleString()}
          >
            {dateLabel}
          </span>
        )}

        {assignee && currentWorkspace?.teamEnabled && (
          <span title={assignee.name} className="flex shrink-0 items-center">
            <Avatar name={assignee.name} size="sm" />
          </span>
        )}

        {task.pinned && !isCompleted && (
          <span className="shrink-0 text-amber-400" title="Pinned task" aria-label="Pinned task">
            📌
          </span>
        )}
      </div>

      {contextMenu && createPortal(
        <div
          ref={contextMenuRef}
          className="fixed z-[100] min-w-40 rounded-xl bg-slate-800 p-1 shadow-xl"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          {!isCompleted && (
            <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-slate-700" onClick={() => handleMenuAction('select')}>
              Select
            </button>
          )}
          <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-slate-700" onClick={() => handleMenuAction('edit')}>
            Edit
          </button>
          {!isCompleted && (
            <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50" disabled={!canPin} onClick={() => handleMenuAction('pin')}>
              {task.pinned ? 'Unpin task' : canPin ? 'Pin task' : 'Pin limit reached'}
            </button>
          )}
          {!isCompleted && (
            <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-slate-700" onClick={() => handleMenuAction('complete')}>
              Mark as completed
            </button>
          )}
          <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-slate-700" onClick={() => handleMenuAction('delete')}>
            Delete
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}