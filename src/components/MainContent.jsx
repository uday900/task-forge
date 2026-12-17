import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TaskCard from './TaskCard';
import Avatar from './Avatar';
import { useTasks, getOverdueDays } from '../context/TaskContext';
import { isMemberOnLeave } from '../utils/leaveUtils';

function ProfileMenu() {
  const { state, dispatch } = useTasks();
  const { user, theme } = state;
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-label="Open profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className="nav-profile-button"
      >
        <Avatar name={user?.name || 'Guest User'} size="sm" />
      </button>

      {open && (
        <div role="menu" className="nav-profile-menu absolute right-0 top-full z-50 mt-2 w-60 rounded-xl  border-slate-700 bg-slate-800 p-2 shadow-xl">
          <div className="flex items-center gap-3 border-b border-slate-700 px-2 py-3">
            <Avatar name={user?.name || 'Guest User'} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user?.name || 'Guest User'}</p>
              <p className="truncate text-xs text-slate-400">{user?.role || 'Developer'}</p>
            </div>
          </div>
          <Link
            to="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white hover:bg-slate-700 text-decoration-none"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
              <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
              <path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
            </svg>
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => dispatch({
              type: 'SET_THEME',
              payload: theme === 'light' ? 'dark' : 'light',
            })}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700"
          >
            <span aria-hidden="true" className="w-4 text-center">{theme === 'light' ? '☾' : '☀'}</span>
            {theme === 'light' ? 'Dark theme' : 'Light theme'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function MainContent() {

  const { state, currentWorkspace, dispatch } = useTasks();
  const [search, setSearch] = useState('');
  const [filterAssignees, setFilterAssignees] = useState([]);
  const [filterPriorities, setFilterPriorities] = useState([]);
  const [filterStatuses, setFilterStatuses] = useState([]);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState('newest');
  const [showCompleted, setShowCompleted] = useState(false);
  const [showOverdue, setShowOverdue] = useState(true);
  const [showUpcoming, setShowUpcoming] = useState(true);
  const [showOnHold, setShowOnHold] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const filterMenuRef = useRef(null);
  const [showClearCompletedControls, setShowClearCompletedControls] = useState(false);
  const [completedClearRange, setCompletedClearRange] = useState('today');
  const [customClearStart, setCustomClearStart] = useState('');
  const [customClearEnd, setCustomClearEnd] = useState('');

  const now = new Date();
  const tasks = currentWorkspace?.tasks || [];
  const assignees = currentWorkspace?.team || [];
  const teamEnabled = Boolean(currentWorkspace?.teamEnabled);
  const selectedGroupId = state.selectedGroupId ?? null;
  const activeGroup = currentWorkspace?.groups?.find((group) => group.id === selectedGroupId);
  const activeViewLabel = selectedGroupId === 'ungrouped'
    ? 'Ungrouped'
    : activeGroup?.name || 'Dashboard';
  const activeFilterCount = filterAssignees.length + filterPriorities.length + filterStatuses.length;

  useEffect(() => {
    if (!filterMenuOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!filterMenuRef.current?.contains(event.target)) setFilterMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setFilterMenuOpen(false);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [filterMenuOpen]);

  const filteredTasks = tasks
    .filter((task) => {
      if (!search.trim()) return true;
      const query = search.toLowerCase();
      return (
        task.title.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query)
      );
    })
    .filter((task) => filterAssignees.length === 0 || filterAssignees.includes(task.assignedTo))
    .filter((task) => filterStatuses.length === 0 || filterStatuses.includes(task.status))
    .filter((task) => {
      if (!selectedGroupId) return true;
      if (selectedGroupId === 'ungrouped') return !task.groupId;
      return task.groupId === selectedGroupId;
    })
    .filter((task) => filterPriorities.length === 0 || filterPriorities.includes(task.priority));

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sortOrder === 'oldest') {
      return new Date(a.createdAt) - new Date(b.createdAt);
    }
    if (sortOrder === 'due') {
      const aDue = a.dueDate ? new Date(a.dueDate) : new Date(8640000000000000);
      const bDue = b.dueDate ? new Date(b.dueDate) : new Date(8640000000000000);
      return aDue - bDue;
    }
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const overdueTasks = sortedTasks.filter(
    (task) => task.dueDate && new Date(task.dueDate) < now &&
      task.status !== 'completed' && task.status !== 'on_hold'
  );

  const upcomingTasks = sortedTasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'on_hold' &&
      (!task.dueDate || new Date(task.dueDate) >= now)
  );

  const onHoldTasks = sortedTasks.filter((task) => task.status === 'on_hold');
  const completedTasks = sortedTasks.filter((task) => task.status === 'completed');
  const pinnedTasks = sortedTasks.filter((task) => task.pinned && task.status !== 'completed');
  const metricCards = [
    {
      key: 'upcoming',
      title: 'Upcoming',
      count: upcomingTasks.length,
      caption: 'Active & scheduled',
      color: 'text-indigo-400',
      iconColor: 'bg-indigo-500/15 text-indigo-400',
      icon: <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" strokeLinecap="round" /></svg>,
    },
    {
      key: 'on-hold',
      title: 'On Hold',
      count: onHoldTasks.length,
      caption: 'Paused tasks',
      color: 'text-amber-400',
      iconColor: 'bg-amber-500/15 text-amber-400',
      icon: <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 5v14M15 5v14" strokeLinecap="round" /></svg>,
    },
    {
      key: 'completed',
      title: 'Completed',
      count: completedTasks.length,
      caption: 'Finished tasks',
      color: 'text-emerald-400',
      iconColor: 'bg-emerald-500/15 text-emerald-400',
      icon: <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" strokeLinecap="round" strokeLinejoin="round" /></svg>,
    },
    {
      key: 'overdue',
      title: 'Overdue',
      count: overdueTasks.length,
      caption: 'Needs immediate action',
      color: 'text-rose-400',
      iconColor: 'bg-rose-500/15 text-rose-400',
      icon: <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10.3 4.7 2.9 18a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.7a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 3h.01" strokeLinecap="round" /></svg>,
    },
  ];
  const orderedMetricCards = overdueTasks.length > 0
    ? [metricCards[3], metricCards[0], metricCards[1], metricCards[2]]
    : metricCards;

  const toggleSelectedTask = (taskId) => {
    setSelectionMode(true);
    setSelectedTaskIds((selected) =>
      selected.includes(taskId)
        ? selected.filter((id) => id !== taskId)
        : [...selected, taskId]
    );
  };

  const allOpenTaskIds = tasks.filter((task) => task.status !== 'completed').map((task) => task.id);
  const allOpenTasksSelected = allOpenTaskIds.length > 0 &&
    allOpenTaskIds.every((id) => selectedTaskIds.includes(id));

  const renderTaskCard = (task, overdueLabel) => (
    <TaskCard
      key={task.id}
      task={task}
      overdueLabel={overdueLabel}
      selectionMode={selectionMode}
      selected={selectedTaskIds.includes(task.id)}
      onSelectTask={toggleSelectedTask}
    />
  );

  const clearCompletedTasks = () => {
    const nowDate = new Date();
    let start;
    let end = new Date(nowDate);
    if (completedClearRange === 'today') {
      start = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
    } else if (completedClearRange === 'week') {
      start = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    } else if (completedClearRange === 'month') {
      start = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1);
    } else if (completedClearRange === 'year') {
      start = new Date(nowDate.getFullYear(), 0, 1);
    } else if (completedClearRange === 'custom') {
      if (!customClearStart || !customClearEnd) {
        window.alert('Choose both a start and end date.');
        return;
      }
      start = new Date(`${customClearStart}T00:00:00`);
      end = new Date(`${customClearEnd}T23:59:59.999`);
      if (start > end) {
        window.alert('The start date must be on or before the end date.');
        return;
      }
    } else {
      start = new Date(0);
      end = new Date(8640000000000000);
    }

    if (completedClearRange !== 'custom' && completedClearRange !== 'all') {
      end.setHours(23, 59, 59, 999);
    }
    const matchingIds = completedTasks
      .filter((task) => {
        const completionDate = new Date(task.completedAt || task.createdAt);
        return !Number.isNaN(completionDate.getTime()) &&
          completionDate >= start && completionDate <= end;
      })
      .map((task) => task.id);

    if (matchingIds.length === 0) {
      window.alert('No completed tasks match this date range.');
      return;
    }
    if (window.confirm(`Permanently delete ${matchingIds.length} completed task${matchingIds.length === 1 ? '' : 's'}? This cannot be undone.`)) {
      dispatch({ type: 'DELETE_COMPLETED_TASKS', payload: matchingIds });
      setShowClearCompletedControls(false);
    }
  };

  const toggleAssigneeFilter = (assigneeId) => {
    setFilterAssignees((prev) =>
      prev.includes(assigneeId)
        ? prev.filter((id) => id !== assigneeId)
        : [...prev, assigneeId]
    );
  };

  const togglePriorityFilter = (priority) => {
    setFilterPriorities((prev) =>
      prev.includes(priority)
        ? prev.filter((p) => p !== priority)
        : [...prev, priority]
    );
  };

  const toggleStatusFilter = (status) => {
    setFilterStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((value) => value !== status)
        : [...prev, status]
    );
  };

  const clearAllFilters = () => {
    setSearch('');
    setFilterAssignees([]);
    setFilterPriorities([]);
    setFilterStatuses([]);
  };

  return (
    <main className={`hover-scroll-area flex-1 h-screen overflow-y-auto bg-slate-950 text-white ${selectionMode ? 'pb-24' : ''}`}>
      <div className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
        <div className="flex min-w-0 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="max-w-56 truncate font-semibold text-slate-200">
              {currentWorkspace?.name || 'Workspace'}
            </span>
            <span className="text-slate-600">/</span>
            <span className="max-w-48 truncate text-slate-400">{activeViewLabel}</span>
          </div>

          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <div className="relative w-56 shrink-0">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                aria-label="Search tasks"
                placeholder="Search tasks..."
                className="w-full rounded-xl bg-slate-900 py-2.5 pl-12 pr-10 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search.trim() && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="relative shrink-0" ref={filterMenuRef}>
              <button
                type="button"
                aria-label="Open filters"
                aria-haspopup="true"
                aria-expanded={filterMenuOpen}
                onClick={() => setFilterMenuOpen((open) => !open)}
                className="nav-filter-icon"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 5h16l-6.5 7.5V19l-3 1v-7.5L4 5Z" />
                </svg>
                {activeFilterCount > 0 && (
                  <span className="nav-filter-count">{activeFilterCount}</span>
                )}
              </button>

              {filterMenuOpen && (
                <div className="nav-filter-panel" role="group" aria-label="Task filters and sorting">
                  <h2 className="nav-filter-heading">Filters</h2>
                  {teamEnabled && (
                    <section className="nav-filter-section">
                      <h3>Assignees</h3>
                      {assignees.map((member) => {
                        const onLeave = isMemberOnLeave(member);
                        return (
                          <label key={member.id} className="nav-filter-option">
                            <input
                              type="checkbox"
                              checked={filterAssignees.includes(member.id)}
                              onChange={() => toggleAssigneeFilter(member.id)}
                            />
                            <span className={onLeave ? 'text-rose-300' : ''}>
                              {member.name}{onLeave ? ' (On leave)' : ''}
                            </span>
                          </label>
                        );
                      })}
                      {state.user?.id && !assignees.some((member) => member.id === state.user.id) && (
                        <label className="nav-filter-option">
                          <input
                            type="checkbox"
                            checked={filterAssignees.includes(state.user.id)}
                            onChange={() => toggleAssigneeFilter(state.user.id)}
                          />
                          <span>{state.user.name || 'You'} (You)</span>
                        </label>
                      )}
                    </section>
                  )}

                  <section className="nav-filter-section">
                    <h3>Priorities</h3>
                    {['low', 'medium', 'high', 'urgent'].map((priority) => (
                      <label key={priority} className="nav-filter-option">
                        <input
                          type="checkbox"
                          checked={filterPriorities.includes(priority)}
                          onChange={() => togglePriorityFilter(priority)}
                        />
                        <span>{priority.charAt(0).toUpperCase() + priority.slice(1)}</span>
                      </label>
                    ))}
                  </section>

                  <section className="nav-filter-section">
                    <h3>Status</h3>
                    {[
                      ['open', 'Open'],
                      ['in_progress', 'In Progress'],
                      ['on_hold', 'On Hold'],
                      ['completed', 'Completed'],
                    ].map(([status, label]) => (
                      <label key={status} className="nav-filter-option">
                        <input
                          type="checkbox"
                          checked={filterStatuses.includes(status)}
                          onChange={() => toggleStatusFilter(status)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </section>

                  <label className="nav-filter-sort">
                    <span>Sort by</span>
                    <select
                      aria-label="Sort tasks"
                      value={sortOrder}
                      name="sort"
                      onChange={(event) => setSortOrder(event.target.value)}
                    >
                      <option value="newest">Newest</option>
                      <option value="oldest">Oldest</option>
                      <option value="due">Due Date</option>
                    </select>
                  </label>
                  <button type="button" className="nav-filter-clear" onClick={clearAllFilters}>
                    Clear filters
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => dispatch({ type: 'OPEN_TASK_MODAL' })}
              className="nav-add-task"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10 4v12M4 10h12" strokeLinecap="round" />
              </svg>
              Add Task
            </button>
            <ProfileMenu />
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {selectionMode && (
          <div className="bulk-selection-toolbar flex flex-wrap items-center gap-1 rounded-2xl  border-slate-700 bg-slate-800/95 px-2 py-2 shadow-lg backdrop-blur">
            <strong className="selection-toolbar-count">{selectedTaskIds.length} selected</strong>
            <button
              type="button"
              onClick={() => setSelectedTaskIds(allOpenTasksSelected ? [] : allOpenTaskIds)}
              className="selection-toolbar-action"
              title={allOpenTasksSelected ? 'Deselect all' : 'Select all open tasks'}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
                <path d="m7.5 12 3 3 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{allOpenTasksSelected ? 'Deselect all' : 'Select all'}</span>
            </button>
            <span aria-hidden="true" className="selection-toolbar-divider" />
            <button
              type="button"
              disabled={selectedTaskIds.length === 0}
              onClick={() => {
                dispatch({ type: 'BULK_COMPLETE_TASKS', payload: selectedTaskIds });
                setSelectedTaskIds([]);
                setSelectionMode(false);
              }}
              className="selection-toolbar-action selection-toolbar-action--complete"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Complete selected</span>
            </button>
            <span aria-hidden="true" className="selection-toolbar-divider" />
            <button
              type="button"
              disabled={selectedTaskIds.length === 0}
              onClick={() => {
                const containsRecurringTask = tasks.some(
                  (task) => selectedTaskIds.includes(task.id) && task.recurrence?.seriesId
                );
                const message = containsRecurringTask
                  ? `Delete ${selectedTaskIds.length} selected task${selectedTaskIds.length === 1 ? '' : 's'}? Deleting a repeating task will stop its schedule.`
                  : `Delete ${selectedTaskIds.length} selected task${selectedTaskIds.length === 1 ? '' : 's'}?`;
                if (window.confirm(message)) {
                  dispatch({ type: 'BULK_DELETE_TASKS', payload: selectedTaskIds });
                  setSelectedTaskIds([]);
                  setSelectionMode(false);
                }
              }}
              className="selection-toolbar-action selection-toolbar-action--delete"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Delete selected</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedTaskIds([]);
                setSelectionMode(false);
              }}
              className="selection-toolbar-action selection-toolbar-action--clear"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
              <span>Clear</span>
            </button>
          </div>
        )}

        <section aria-label="Task summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {orderedMetricCards.map((metric) => (
            <article key={metric.key} className="dashboard-metric-card rounded-2xl bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-slate-300">{metric.title}</h2>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${metric.iconColor}`}>
                  <span className="dashboard-metric-icon">{metric.icon}</span>
                </span>
              </div>
              <p className="dashboard-metric-count">{metric.count}</p>
              <p className={`dashboard-metric-caption ${metric.color}`}>{metric.caption}</p>
            </article>
          ))}
        </section>

        {pinnedTasks.length > 0 && (
          <section className="rounded-xl bg-slate-900">
            <div className="p-4 font-semibold text-amber-300">📌 Pinned ({pinnedTasks.length}/3)</div>
            <div className="space-y-2 px-4 pb-4">
              {pinnedTasks.map((task) => renderTaskCard(task, getOverdueDays(task?.dueDate)))}
            </div>
          </section>
        )}

        {overdueTasks.filter((task) => !task.pinned).length > 0 && (
          <section className="rounded-xl bg-slate-900">
            <button
              onClick={() => setShowOverdue(!showOverdue)}
              className="flex w-full items-center justify-between p-4"
            >
              <span className="text-red-400 font-semibold">
                    {showOverdue ? "▾" : "▸"} Overdue ({overdueTasks.filter((task) => !task.pinned).length})
              </span>
            </button>

            {showOverdue && (
              <div className="space-y-2 px-4 pb-4">
                {overdueTasks.filter((task) => !task.pinned).map((task) => {
                  const overdueLabel = getOverdueDays(task.dueDate);
                  return renderTaskCard(task, overdueLabel);
                })}
              </div>
            )}
          </section>
        )}

        <section className="rounded-xl bg-slate-900">
          <button
            onClick={() => setShowUpcoming(!showUpcoming)}
            className="flex w-full items-center justify-between p-4"
          >
            <span className="text-slate-300 font-semibold">
              {showUpcoming ? "▾" : "▸"} Upcoming ({upcomingTasks.filter((task) => !task.pinned).length})
            </span>
          </button>

          {showUpcoming && (
            <div className="space-y-2 px-4 pb-4">
              {upcomingTasks.filter((task) => !task.pinned).length ? (
                upcomingTasks.filter((task) => !task.pinned).map((task) => renderTaskCard(task))
              ) : (
                <p className="text-slate-500">
                  No upcoming tasks
                </p>
              )}
            </div>
          )}
        </section>

        {onHoldTasks.filter((task) => !task.pinned).length > 0 && (
          <section className="rounded-xl bg-slate-900">
            <button
              onClick={() => setShowOnHold(!showOnHold)}
              className="flex w-full items-center justify-between p-4"
            >
              <span className="text-amber-400 font-semibold">
                {showOnHold ? "▾" : "▸"} On hold ({onHoldTasks.filter((task) => !task.pinned).length})
              </span>
            </button>

            {showOnHold && (
              <div className="space-y-2 px-4 pb-4">
                {onHoldTasks.filter((task) => !task.pinned).map((task) => renderTaskCard(task))}
              </div>
            )}
          </section>
        )}

        <section className="rounded-xl bg-slate-900">
          <div
            className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-sm font-semibold text-white"
            role="button"
            onClick={() => setShowCompleted((value) => !value)}
          >
            <span className="inline-flex items-center gap-2 text-slate-300">
              <span className="text-lg">{showCompleted ? '▾' : '▸'}</span>
              Completed ({completedTasks.length})
            </span>
            {completedTasks.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCompleted(true);
                  setShowClearCompletedControls((visible) => !visible);
                }}
                className="text-xs text-slate-500 hover:text-rose-400 transition-colors"
              >
                Clear completed
              </button>
            )}
          </div>

          {showCompleted && (
            <div className="space-y-3  border-slate-700 p-4 pt-0">
              {showClearCompletedControls && completedTasks.length > 0 && (
                <div className="mb-3 rounded-xl bg-slate-800 p-4" onClick={(event) => event.stopPropagation()}>
                  <label className="mb-2 block text-sm text-slate-300" htmlFor="completed-clear-range">Delete completed tasks from</label>
                  <select
                    id="completed-clear-range"
                    className="mb-3 w-full rounded-lg bg-slate-700 px-3 py-2 text-sm"
                    value={completedClearRange}
                    onChange={(event) => setCompletedClearRange(event.target.value)}
                  >
                    <option value="today">Today</option>
                    <option value="week">This week</option>
                    <option value="month">This month</option>
                    <option value="year">This year</option>
                    <option value="custom">Custom range</option>
                    <option value="all">All completed tasks</option>
                  </select>
                  {completedClearRange === 'custom' && (
                    <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input aria-label="Start date" type="date" value={customClearStart} onChange={(event) => setCustomClearStart(event.target.value)} className="rounded-lg bg-slate-700 px-3 py-2 text-sm" />
                      <input aria-label="End date" type="date" value={customClearEnd} onChange={(event) => setCustomClearEnd(event.target.value)} className="rounded-lg bg-slate-700 px-3 py-2 text-sm" />
                    </div>
                  )}
                  <div className="flex justify-end gap-2">
                    <button type="button" className="rounded-lg bg-slate-700 px-3 py-2 text-sm" onClick={() => setShowClearCompletedControls(false)}>Cancel</button>
                    <button type="button" className="rounded-lg bg-rose-600 px-3 py-2 text-sm" onClick={clearCompletedTasks}>Delete matching</button>
                  </div>
                </div>
              )}
              {completedTasks.length ? (
                completedTasks.map((task) => renderTaskCard(task))
              ) : (
                <p className="text-slate-400">No completed tasks.</p>
              )}
            </div>
          )}
        </section>
        
      </div>

    </main>
  );
}
