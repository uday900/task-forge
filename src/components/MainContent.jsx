import { useState } from 'react';
import { Link } from 'react-router-dom';
import TaskCard from './TaskCard';
import { useTasks, getOverdueDays } from '../context/TaskContext';
import { isMemberOnLeave } from '../utils/leaveUtils';

export default function MainContent() {

  const { state, currentWorkspace, dispatch } = useTasks();
  const [search, setSearch] = useState('');
  const [filterAssignees, setFilterAssignees] = useState([]);
  const [filterPriorities, setFilterPriorities] = useState([]);
  const [filterStatuses, setFilterStatuses] = useState([]);
  const [sortOrder, setSortOrder] = useState('newest');
  const [showCompleted, setShowCompleted] = useState(false);
  const [showOverdue, setShowOverdue] = useState(true);
  const [showUpcoming, setShowUpcoming] = useState(true);
  const [showOnHold, setShowOnHold] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [showClearCompletedControls, setShowClearCompletedControls] = useState(false);
  const [completedClearRange, setCompletedClearRange] = useState('today');
  const [customClearStart, setCustomClearStart] = useState('');
  const [customClearEnd, setCustomClearEnd] = useState('');

  const now = new Date();
  const tasks = currentWorkspace?.tasks || [];
  const assignees = currentWorkspace?.team || [];
  const selectedGroupId = state.selectedGroupId ?? null;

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
    <main className="hover-scroll-area flex-1 h-screen overflow-y-auto bg-slate-950 text-white">
      <div className="border-b border-slate-800 px-6 py-2">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-4xl font-bold text-slate-100">{currentWorkspace?.name || 'Workspace'}</h1>
            <p className="text-xs text-slate-400">{tasks.length} tasks in this workspace</p>
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <select
              className="bg-slate-900 px-4 py-2.5 rounded-xl text-sm"
              value={currentWorkspace?.id}
              onChange={(e) => dispatch({ type: 'SET_ACTIVE_WORKSPACE', payload: e.target.value })}
            >
              {state.workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
            <Link
              to="/settings"
              className="bg-slate-900 px-4 py-2.5 rounded-xl text-sm text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Settings
            </Link>
            <button
              type="button"
              onClick={() => dispatch({
                type: 'SET_THEME',
                payload: state.theme === 'light' ? 'dark' : 'light',
              })}
              aria-label={`Switch to ${state.theme === 'light' ? 'dark' : 'light'} theme`}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-slate-200 transition-colors hover:bg-slate-800"
            >
              {state.theme === 'light' ? '☾ Dark' : '☀ Light'}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 py-2">
        <div className="">
          <div className="flex items-center gap-3">
            
           <div className="relative flex-1">
  <svg
    xmlns="http://www.w3.org/2000/svg"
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
    placeholder="Search tasks..."
    className="
      w-full
      rounded-xl
      bg-slate-900
      py-2.5
      pl-12
      pr-10
      text-sm
      outline-none
      focus:ring-2
      focus:ring-blue-500
    "
    value={search}
    onChange={(e) => setSearch(e.target.value)}
  />

  {search.trim() && (
    <button
      type="button"
      onClick={() => setSearch('')}
      className="
        absolute
        right-3
        top-1/2
        -translate-y-1/2
        text-slate-400
        hover:text-white
      "
    >
      ✕
    </button>
  )}
</div>

            {/* Filter Button */}
            <div className="relative">
              <button
                className="bg-slate-800 px-4 py-2.5 filter-button"
                onClick={() => setShowFilters(!showFilters)}
              >
                Filters
                {(filterPriorities.length > 0 || filterAssignees.length > 0 || filterStatuses.length > 0) && (
                  <span className="ml-2 rounded-full bg-blue-500 px-2 py-0.5 text-xs">
                    {filterPriorities.length + filterAssignees.length + filterStatuses.length}
                  </span>
                )}
              </button>

              {showFilters && (
                <div className="absolute right-0 mt-2 w-96 rounded-lg bg-slate-800 p-4 shadow-xl z-50">
                  {/* Priority */}
                  <h3 className="mb-2 text-sm font-semibold">Priority</h3>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {['low', 'medium', 'high', 'urgent'].map((priority) => (
                      <button
                        key={priority}
                        className={`rounded-lg px-3 py-2 text-xs rounded-button ${filterPriorities.includes(priority)
                          ? 'bg-blue-500 text-white'
                          : 'bg-slate-700'
                          }`}
                        onClick={() => togglePriorityFilter(priority)}
                      >
                        {priority}
                      </button>
                    ))}
                  </div>

                  {/* Status */}
                  <h3 className="mb-2 text-sm font-semibold">Status</h3>
                  <div className="mb-4 flex flex-wrap gap-2">
                    {[
                      { value: 'open', label: 'Open' },
                      { value: 'in_progress', label: 'In Progress' },
                      { value: 'on_hold', label: 'On Hold' },
                      { value: 'completed', label: 'Completed' },
                    ].map((status) => (
                      <button
                        key={status.value}
                        className={`rounded-lg px-3 py-2 text-xs rounded-button ${
                          filterStatuses.includes(status.value)
                            ? 'bg-blue-500 text-white'
                            : 'bg-slate-700'
                        }`}
                        onClick={() => toggleStatusFilter(status.value)}
                      >
                        {status.label}
                      </button>
                    ))}
                  </div>

                  {/* Assignee */}
                  {currentWorkspace?.teamEnabled && (
                    <><h3 className="mb-2 text-sm font-semibold">Assignee</h3>

                      <div className="flex flex-wrap gap-2">
                        {assignees.map((member) => {
                          const onLeave = isMemberOnLeave(member);
                          return (
                            <button
                              key={member.id}
                              className={`rounded-lg px-3 py-2 text-xs rounded-button ${filterAssignees.includes(member.id)
                                ? 'bg-blue-500 text-white'
                                : 'bg-slate-700'
                                }`}
                              onClick={() => toggleAssigneeFilter(member.id)}
                            >
                              <span className={onLeave ? 'text-rose-300' : ''}>
                                {member.name}
                              </span>
                              {onLeave && <span className="ml-1 text-rose-300">(On leave)</span>}
                            </button>
                          );
                        })}
                        <button
                            key={state.user.id}
                            className={`rounded-lg px-3 py-2 text-xs filter-button ${filterAssignees.includes(state.user.id)
                              ? 'bg-blue-500 text-white'
                              : 'bg-slate-700'
                              }`}
                            onClick={() => toggleAssigneeFilter(state.user.id)}
                          >
                            {state.user.name} (You)
                          </button>
                      </div></>
                  )}
                  <div className="mt-5 flex justify-end gap-2">
                    <button
                      onClick={() => setShowFilters(!showFilters)}
                      className="rounded-button bg-slate-500 px-3 py-2 text-xs font-medium hover:bg-slate-600 "
                    >
                      Close
                    </button>
                    <button
                      onClick={clearAllFilters}
                      className="rounded-button bg-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-600 "
                    >
                      Clear Filters
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Sort */}
            <select
              className="bg-slate-900 px-4 py-2.5 rounded-xl text-sm outline-none"
              value={sortOrder}
              name="sort"
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="due">Due Date</option>
            </select>
          </div>

          {/* Selected Filter Chips */}
          {(filterPriorities.length > 0 || filterAssignees.length > 0 || filterStatuses.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {filterPriorities.map((priority) => (
                <span
                  key={priority}
                  className="flex items-center gap-1 rounded-button bg-slate-700 px-3 py-1 text-xs"
                >
                  {priority}
                  <button onClick={() => togglePriorityFilter(priority)}>✕</button>
                </span>
              ))}

              {filterAssignees.map((id) => {
                const user = assignees.find((a) => a.id === id);
                const onLeave = isMemberOnLeave(user);
                return (
                  <span
                    key={id}
                    className="flex items-center gap-1 rounded-full bg-slate-700 px-3 py-1 text-xs"
                  >
                    <span className={onLeave ? 'text-rose-300' : ''}>
                      {user?.name || (id === state.user.id ? `${state.user.name} (You)` : 'Unknown')}
                      {onLeave && ' (On leave)'}
                    </span>
                    <button onClick={() => toggleAssigneeFilter(id)}>✕</button>
                  </span>
                );
              })}

              {filterStatuses.map((status) => {
                const labels = {
                  open: 'Open',
                  in_progress: 'In Progress',
                  on_hold: 'On Hold',
                  completed: 'Completed',
                };
                return (
                  <span
                    key={status}
                    className="flex items-center gap-1 rounded-full bg-slate-700 px-3 py-1 text-xs"
                  >
                    {labels[status]}
                    <button onClick={() => toggleStatusFilter(status)}>✕</button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {selectionMode && (
          <div className="sticky top-2 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 p-3 shadow-lg">
            <strong className="mr-auto">{selectedTaskIds.length} selected</strong>
            <button
              type="button"
              onClick={() => setSelectedTaskIds(allOpenTasksSelected ? [] : allOpenTaskIds)}
              className="rounded-lg bg-slate-700 px-3 py-2 text-sm hover:bg-slate-600"
              title={allOpenTasksSelected ? 'Deselect all' : 'Select all open tasks'}
            >
              {allOpenTasksSelected ? '☑ Deselect all' : '☐ Select all'}
            </button>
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
              className="rounded-lg bg-rose-600 px-3 py-2 text-sm disabled:opacity-50"
            >
              Delete all
            </button>
            <button
              type="button"
              disabled={selectedTaskIds.length === 0}
              onClick={() => {
                dispatch({ type: 'BULK_COMPLETE_TASKS', payload: selectedTaskIds });
                setSelectedTaskIds([]);
                setSelectionMode(false);
              }}
              className="rounded-lg bg-blue-600 px-3 py-2 text-sm disabled:opacity-50"
            >
              Complete all
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedTaskIds([]);
                setSelectionMode(false);
              }}
              className="rounded-lg bg-slate-700 px-3 py-2 text-sm hover:bg-slate-600"
            >
              Cancel
            </button>
          </div>
        )}

        {pinnedTasks.length > 0 && (
          <section className="rounded-xl bg-slate-900">
            <div className="p-4 font-semibold text-amber-300">📌 Pinned ({pinnedTasks.length}/3)</div>
            <div className="space-y-2 px-4 pb-4">
              {pinnedTasks.map((task) => renderTaskCard(task))}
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
            <div className="space-y-3 border-t border-slate-700 p-4 pt-0">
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
