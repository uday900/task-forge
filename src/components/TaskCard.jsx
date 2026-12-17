import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTasks } from "../context/TaskContext";
import Avatar from "./Avatar";

const priorityConfig = {
  low: {
    dot: "bg-slate-500",
    label: "Low",
  },
  medium: {
    dot: "bg-blue-500",
    label: "Medium",
  },
  high: {
    dot: "bg-amber-500",
    label: "High",
  },
  urgent: {
    dot: "bg-rose-500",
    label: "Urgent",
  },
};

const statusConfig = {
  open: { label: 'Open', className: 'bg-slate-500/10 text-slate-300' },
  in_progress: { label: 'In Progress', className: 'bg-blue-500/10 text-blue-300' },
  on_hold: { label: 'On Hold', className: 'bg-amber-500/10 text-amber-300' },
  completed: { label: 'Completed', className: 'bg-green-500/10 text-green-300' },
};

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
  const dateLabel = task.dueDate
    ? new Date(task.dueDate).toLocaleString([], {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const completedSubtasks = subtasks.filter((subtask) => subtask.completed).length;
  const taskGroup = currentWorkspace?.groups?.find((group) => group.id === task.groupId);
  const recurrence = task.recurrence?.seriesId ? task.recurrence : null;
  const repeatLabel = recurrence?.frequency === 'daily'
    ? `Repeats daily at ${recurrence.time}`
    : recurrence?.frequency === 'weekly'
      ? `Repeats weekly on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][recurrence.weekday]} at ${recurrence.time}`
      : recurrence?.frequency === 'monthly'
        ? `Repeats monthly on day ${recurrence.dayOfMonth} at ${recurrence.time}`
        : recurrence?.frequency === 'custom'
          ? `Repeats every ${recurrence.interval} day${recurrence.interval === 1 ? '' : 's'}`
          : null;

  return (
    <div
      className={`
        relative
        group
        task-card
        hover-menu-parent
        flex
        items-start
        gap-3
        px-3
        py-2
        rounded-lg
        transition-all
        duration-300
        transform-gpu
        cursor-pointer
        bg-sky-700/10
        ${selected ? 'ring-2 ring-blue-400 bg-blue-500/10' : ''}
        ${isRemoving ? 'translate-x-6 opacity-0 scale-95' : ''}
        ${isCompleted ? 'translate-x-2 opacity-70 grayscale-[.18] hover:bg-sky-700/10' : 'hover:bg-sky-700/20'}
      `}
      onClick={handleTaskClick}
      onContextMenu={openContextMenu}
    >
      <button
        type="button"
        aria-label="Task options"
        title="Task options"
        onClick={openContextMenu}
        className="task-card-options hover-menu-trigger absolute right-2 top-2 z-10 rounded-md p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation();
          if (selectionMode && !isCompleted) {
            onSelectTask?.(task.id);
            return;
          }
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
          mt-[2px]
          flex
          h-6
          w-6
          shrink-0
          items-center
          justify-center
          rounded-full
          border-2
          transition-all
          duration-300
          ${localCompleted ? 'border-blue-500 bg-blue-500 text-white scale-105' : 'border-slate-500 hover:border-slate-300 hover:scale-110'}
        `}
      >
        {selectionMode && !isCompleted && selected ? (
          <span className="text-sm font-bold text-white">✓</span>
        ) : localCompleted ? (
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

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          {task.pinned && !isCompleted && (
            <span className="text-amber-400" title="Pinned task" aria-label="Pinned task">📌</span>
          )}
          <p
          className={`
            text-[14px]
            leading-5
            truncate
            ${
              isCompleted
                ? "line-through text-slate-500 opacity-80"
                : "text-slate-300"
            }
          `}
        >
          {task.title}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          {dateLabel ? (
            <span>{dateLabel}</span>
          ) : !task.assignedTo && task.description ? (
            <span title={task.description}>{task.description.slice(0, 10)}{task.description.length > 10 ? '…' : ''}</span>
          ) : null}

          {taskGroup && (
            <span className="rounded-full bg-violet-500/10 px-2 py-0.5 font-medium text-violet-300">
              {taskGroup.name}
            </span>
          )}

          { taskStatus?.label != 'Open' && (
            <span className={`rounded-full px-2 py-0.5 font-medium ${taskStatus.className}`}>
              {taskStatus.label}
            </span>
          )}

          {subtasks.length > 0 && (
            <span>
              {completedSubtasks}/{subtasks.length} {subtasks.length === 1 ? 'subtask' : 'subtasks'}
            </span>
          )}

          {repeatLabel && (
            <span className="rounded-full bg-blue-500/10 px-2 py-0.5 font-medium text-blue-300">
              {repeatLabel}
            </span>
          )}

          {task.status === 'on_hold' && holdDate && (
            <span className="font-medium text-amber-400">
              On hold since {holdDate.toLocaleDateString()}
            </span>
          )}

          {assignee && currentWorkspace.teamEnabled && (
            <>
              <span className="font-bold text-xs">•</span>
              <Avatar name={assignee.name} size="sm" />
              <span className="font-semibold">{assignee.name}</span>
            </>
          )}
        </div>
      </div>

      <div className="task-card-priority flex items-center gap-1 shrink-0">
        <span
          className={`
            h-2
            w-2
            rounded-full
            ${priority.dot}
          `}
        />

        <span className="text-[14px] text-slate-500 font-medium">
          {priority.label} {overdueLabel && <span className="ml-1 text-red-500 font-bold">{overdueLabel}</span>}
        </span>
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
          <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm  text-white text-rose-300 hover:bg-slate-700" onClick={() => handleMenuAction('delete')}>
            Delete
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}