import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import { useTasks } from '../context/TaskContext';
import { isMemberOnLeave } from '../utils/leaveUtils';

export default function Sidebar() {
  const { state, currentWorkspace, dispatch } = useTasks();
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editedGroupName, setEditedGroupName] = useState('');
  const [groupMenu, setGroupMenu] = useState(null);
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const groupMenuRef = useRef(null);
  const workspaceMenuRef = useRef(null);
  const tasks = currentWorkspace?.tasks || [];
  const groups = currentWorkspace?.groups || [];
  const user = state.user;
  const team = currentWorkspace?.team || [];
  const teamEnabled = currentWorkspace?.teamEnabled;
  const teamWithTaskCounts = team
    .map((member) => ({
      ...member,
      taskCount: tasks.filter((task) => task.assignedTo === member.id && task.status !== 'completed').length,
    }))
    .sort((a, b) => b.taskCount - a.taskCount);

  const importantCount = tasks.filter(
    (task) => (task.priority === 'high' || task.priority === 'urgent') && task.status !== 'completed'
  ).length;
  const myTasksCount = tasks.filter(
    (task) => task.assignedTo === user?.id && task.status !== 'completed'
  ).length;

  useEffect(() => {
    if (!groupMenu) return undefined;

    const closeMenu = (event) => {
      if (groupMenuRef.current?.contains(event.target)) return;
      setGroupMenu(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setGroupMenu(null);
    };

    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [groupMenu]);

  useEffect(() => {
    if (!showWorkspaceMenu) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!workspaceMenuRef.current?.contains(event.target)) {
        setShowWorkspaceMenu(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setShowWorkspaceMenu(false);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showWorkspaceMenu]);

  const handleCreateGroup = (event) => {
    event.preventDefault();
    const name = newGroupName.trim();
    if (!name) return;

    dispatch({
      type: 'ADD_GROUP',
      payload: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name,
      },
    });
    setNewGroupName('');
    setShowGroupForm(false);
  };

  const handleRenameGroup = (event) => {
    event.preventDefault();
    const name = editedGroupName.trim();
    if (!name || !editingGroupId) return;

    dispatch({
      type: 'UPDATE_GROUP',
      payload: { id: editingGroupId, name },
    });
    setEditingGroupId(null);
    setEditedGroupName('');
  };

  const deleteGroup = (group) => {
    if (!window.confirm(`Delete "${group.name}"? Its tasks will become ungrouped.`)) return;
    dispatch({ type: 'DELETE_GROUP', payload: group.id });
  };

  const openGroupMenu = (event, groupId) => {
    event.preventDefault();
    event.stopPropagation();
    const bounds = event.currentTarget.getBoundingClientRect();
    setGroupMenu((currentMenu) => currentMenu?.id === groupId
      ? null
      : {
          id: groupId,
          x: Math.max(0, bounds.right - 148),
          y: Math.min(bounds.bottom, window.innerHeight - 96),
        });
  };

  const selectedMenuGroup = groups.find((group) => group.id === groupMenu?.id);

  return (
    <aside className="w-[280px] min-w-[240px] max-w-[360px] flex h-screen flex-col bg-slate-900 border-r border-slate-800 text-white">
      <div className="hover-scroll-area overflow-y-auto flex-1 px-3 py-4 space-y-6">
        <div className="mb-4 ">
          <Link to="/" className="flex items-center gap-3 text-decoration-none">
            <img src="/app-logo.png" alt="TaskForge logo" className="h-14 w-14 rounded-xl object-cover" />
            <span className="text-lg font-semibold text-white">TaskForge</span>
          </Link>
        </div>

        <div className="relative" ref={workspaceMenuRef}>
          <button
            type="button"
            className="workspace-switcher-trigger"
            aria-expanded={showWorkspaceMenu}
            aria-haspopup="menu"
            onClick={() => setShowWorkspaceMenu((open) => !open)}
          >
            <Avatar name={currentWorkspace?.name || 'Workspace'} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-white">
                {currentWorkspace?.name || 'Workspace'}
              </span>
              <span className="block text-xs text-slate-400">
                {teamEnabled
                  ? `Workspace · ${team.length} member${team.length === 1 ? '' : 's'}`
                  : 'Workspace'}
              </span>
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className={`h-4 w-4 shrink-0 transition-transform ${showWorkspaceMenu ? 'rotate-180' : ''}`}
            >
              <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {showWorkspaceMenu && (
            <div className="workspace-switcher-menu" role="menu">
              <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Workspaces
              </p>
              <div className="space-y-1">
                {state.workspaces.map((workspace) => {
                  const isActive = workspace.id === currentWorkspace?.id;
                  return (
                    <button
                      key={workspace.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        dispatch({ type: 'SET_ACTIVE_WORKSPACE', payload: workspace.id });
                        setShowWorkspaceMenu(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors ${
                        isActive ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <Avatar name={workspace.name} size="sm" />
                      <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
                      {isActive && (
                        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-indigo-300">
                          <path d="m4 10 4 4 8-8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
              <Link
                to="/settings"
                onClick={() => setShowWorkspaceMenu(false)}
                className="mt-2 flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-indigo-300 transition-colors hover:bg-slate-800 text-decoration-none"
              >
                <span aria-hidden="true">+</span>
                Create new workspace
              </Link>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-slate-800/60 p-3 text-sm">
          <div className="space-y-3">
            <div className="flex justify-between">
              <span>Important</span>
              <span>{importantCount}</span>
            </div>

            {teamEnabled && (
              <div className="flex justify-between">
                <span>My tasks</span>
                <span>{myTasksCount}</span>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-slate-800 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="font-semibold">Projects</p>
            <button
              type="button"
              onClick={() => setShowGroupForm((visible) => !visible)}
              className="rounded-lg px-2 py-1 text-xs text-blue-300 hover:bg-slate-700"
              aria-label="Add project"
            >
              + Add
            </button>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_GROUP', payload: null })}
              className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${
                state.selectedGroupId == null ? 'bg-blue-500/15 text-blue-200' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <span>All tasks</span>
              <span className="text-xs text-slate-500">{tasks.length}</span>
            </button>

            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ACTIVE_GROUP', payload: 'ungrouped' })}
              className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${
                state.selectedGroupId === 'ungrouped' ? 'bg-blue-500/15 text-blue-200' : 'text-slate-300 hover:bg-slate-700'
              }`}
            >
              <span>Ungrouped</span>
              <span className="text-xs text-slate-500">{tasks.filter((task) => !task.groupId).length}</span>
            </button>

            {groups.map((group) => (
              <div key={group.id} className="project-group-row group hover-menu-parent relative">
                {editingGroupId === group.id ? (
                  <form onSubmit={handleRenameGroup} className="flex min-w-0 flex-1 gap-1">
                    <input
                      autoFocus
                      value={editedGroupName}
                      onChange={(event) => setEditedGroupName(event.target.value)}
                      aria-label="Project name"
                      className="min-w-0 flex-1 rounded-lg bg-slate-900 px-2 py-1 text-sm text-white outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button type="submit" className="rounded-lg px-2 text-xs text-blue-300 hover:bg-slate-700">
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGroupId(null)}
                      className="rounded-lg px-2 text-xs text-slate-400 hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'SET_ACTIVE_GROUP', payload: group.id })}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm ${
                        state.selectedGroupId === group.id ? 'bg-blue-500/15 text-blue-200' : 'text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span className="truncate">{group.name}</span>
                      <span className="project-group-count ml-2 text-xs text-slate-500">
                        {tasks.filter((task) => task.groupId === group.id).length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => openGroupMenu(event, group.id)}
                      aria-label={`Settings for ${group.name}`}
                      title={`Settings for ${group.name}`}
                      className="project-group-options hover-menu-trigger absolute right-1 top-1/2 z-10 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                        <circle cx="12" cy="5" r="1.8" />
                        <circle cx="12" cy="12" r="1.8" />
                        <circle cx="12" cy="19" r="1.8" />
                      </svg>
                    </button>
                  </>
                )}
              </div>
            ))}

            {showGroupForm && (
              <form onSubmit={handleCreateGroup} className="flex gap-1 pt-2">
                <input
                  autoFocus
                  value={newGroupName}
                  onChange={(event) => setNewGroupName(event.target.value)}
                  placeholder="Project name"
                  aria-label="New project name"
                  className="min-w-0 flex-1 rounded-lg bg-slate-900 px-2 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={!newGroupName.trim()}
                  className="rounded-lg bg-blue-500 px-2 py-1 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Add
                </button>
              </form>
            )}
          </div>
        </div>

        {groupMenu && selectedMenuGroup && createPortal(
          <div
            ref={groupMenuRef}
            className="fixed z-[100] min-w-36 rounded-xl bg-slate-800 p-1 shadow-xl"
            style={{ left: groupMenu.x, top: groupMenu.y }}
          >
            <button
              type="button"
              onClick={() => {
                setEditingGroupId(selectedMenuGroup.id);
                setEditedGroupName(selectedMenuGroup.name);
                setGroupMenu(null);
              }}
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-slate-700"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                setGroupMenu(null);
                deleteGroup(selectedMenuGroup);
              }}
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-slate-700"
            >
              Delete
            </button>
          </div>,
          document.body
        )}

        {teamEnabled && (
          <div className="rounded-xl p-3 bg-slate-800">
            <p className="text-lg font-semibold mb-2">Team details</p>

            <div className="space-y-4">
              {team.length === 0 && (
                <p className="text-sm text-slate-400">No team members yet.</p>
              )}
              {teamWithTaskCounts.map((member) => {
                const onLeave = isMemberOnLeave(member);
                return (
                  <div key={member.id} className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <Avatar name={member.name} />
                      <div>
                        <span className={onLeave ? 'text-rose-400' : ''}>{member.name}</span>
                        {onLeave && <div className="text-xs font-medium text-rose-400">On leave</div>}
                      </div>
                    </div>
                    <span>{member.taskCount}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

    </aside>
  );
}
