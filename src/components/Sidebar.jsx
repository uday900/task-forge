import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import Avatar from './Avatar';
import { useTasks } from '../context/TaskContext';
import { isMemberOnLeave } from '../utils/leaveUtils';
import appLogo from '../assets/app_internal_logo.png';

const MIN_SIDEBAR_WIDTH = 240;
const MAX_SIDEBAR_WIDTH = 440;
const DEFAULT_SIDEBAR_WIDTH = 280;

function clampSidebarWidth(width) {
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, width));
}

function loadSidebarWidth() {
  try {
    const storedWidth = Number(window.localStorage.getItem('taskforge-sidebar-width'));
    return Number.isFinite(storedWidth) && storedWidth > 0
      ? clampSidebarWidth(storedWidth)
      : DEFAULT_SIDEBAR_WIDTH;
  } catch (error) {
    console.error('Failed to load sidebar width', error);
    return DEFAULT_SIDEBAR_WIDTH;
  }
}

export default function Sidebar() {
  const { state, currentWorkspace, dispatch } = useTasks();
  const location = useLocation();
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editedGroupName, setEditedGroupName] = useState('');
  const [groupMenu, setGroupMenu] = useState(null);
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(loadSidebarWidth);
  const sidebarWidthRef = useRef(sidebarWidth);
  const isResizingSidebarRef = useRef(false);
  const groupMenuRef = useRef(null);
  const workspaceMenuRef = useRef(null);
  const tasks = currentWorkspace?.tasks || [];
  const groups = currentWorkspace?.groups || [];
  const user = state.user;
  const team = currentWorkspace?.team || [];
  const teamEnabled = currentWorkspace?.teamEnabled;
  const onLeaveCount = team.filter((member) => isMemberOnLeave(member)).length;

  useEffect(() => () => {
    document.body.classList.remove('sidebar-resizing');
  }, []);

  const updateSidebarWidth = (width) => {
    const clampedWidth = clampSidebarWidth(width);
    sidebarWidthRef.current = clampedWidth;
    setSidebarWidth(clampedWidth);
    return clampedWidth;
  };

  const persistSidebarWidth = (width) => {
    try {
      window.localStorage.setItem('taskforge-sidebar-width', String(width));
    } catch (error) {
      console.error('Failed to save sidebar width', error);
    }
  };

  const finishSidebarResize = () => {
    if (!isResizingSidebarRef.current) return;
    isResizingSidebarRef.current = false;
    document.body.classList.remove('sidebar-resizing');
    persistSidebarWidth(sidebarWidthRef.current);
  };

  const handleSidebarResizeStart = (event) => {
    event.preventDefault();
    isResizingSidebarRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    document.body.classList.add('sidebar-resizing');
  };

  const handleSidebarResizeMove = (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    updateSidebarWidth(event.clientX);
  };

  const handleSidebarResizeKeyDown = (event) => {
    let nextWidth;
    if (event.key === 'ArrowLeft') nextWidth = sidebarWidth - 16;
    else if (event.key === 'ArrowRight') nextWidth = sidebarWidth + 16;
    else if (event.key === 'Home') nextWidth = MIN_SIDEBAR_WIDTH;
    else if (event.key === 'End') nextWidth = MAX_SIDEBAR_WIDTH;
    else return;

    event.preventDefault();
    const updatedWidth = updateSidebarWidth(nextWidth);
    persistSidebarWidth(updatedWidth);
  };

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
    <aside
      className="sidebar-shell flex h-screen flex-col bg-slate-900 border-r border-slate-800 text-white"
      style={{ width: sidebarWidth, minWidth: sidebarWidth, flexBasis: sidebarWidth }}
    >
      <div className="sidebar-scroll hover-scroll-area overflow-y-auto flex-1 px-3 py-4">
        <div className="sidebar-brand">
          <Link to="/" className="flex items-center gap-3 text-decoration-none">
            <img src={appLogo} alt="TaskForge logo" className="h-10 w-10 rounded-xl object-cover" />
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
            <div className="workspace-switcher-menu custom-border" role="menu">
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
                className="mt-2 flex items-center gap-2 rounded-lg px-2 py-2 
                text-sm text-white transition-colors hover:bg-slate-800 hover:text-blue-300 text-decoration-none"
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

        <nav className="sidebar-views" aria-label="Views">
          <p className="sidebar-section-label">Views</p>
          <Link
            to="/"
            onClick={() => dispatch({ type: 'SET_ACTIVE_GROUP', payload: null })}
            aria-current={location.pathname === '/' ? 'page' : undefined}
            className={`sidebar-view-link ${location.pathname === '/' ? 'is-active' : ''}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="4" y="4" width="6" height="6" rx="1" />
              <rect x="14" y="4" width="6" height="6" rx="1" />
              <rect x="4" y="14" width="6" height="6" rx="1" />
              <rect x="14" y="14" width="6" height="6" rx="1" />
            </svg>
            <span>Dashboard</span>
          </Link>

          {teamEnabled && (
            <Link
              to="/team"
              aria-current={location.pathname === '/team' ? 'page' : undefined}
              className={`sidebar-view-link sidebar-team-view ${location.pathname === '/team' ? 'is-active' : ''}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3.5" y="5" width="17" height="16" rx="2" />
                <path d="M8 3v4m8-4v4M3.5 10h17M8 14h3m-3 3h6" />
              </svg>
              <span className="sidebar-view-copy">
                <span>Team &amp; Leave</span>
                <small>{team.length} members { onLeaveCount > 0 && <span className="text-red-400"> · {onLeaveCount} away</span> }</small>
              </span>
              <span className="sidebar-team-badge">Team View</span>
            </Link>
          )}
        </nav>

        <div className="sidebar-projects">
          <div className="mb-2 flex items-center justify-between">
            <p className="sidebar-section-label">Projects</p>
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

      </div>

      <div className="sidebar-account">
        <Link
          to="/settings"
          aria-current={location.pathname === '/settings' ? 'page' : undefined}
          className={`sidebar-settings-link ${location.pathname === '/settings' ? 'is-active' : ''}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
            <path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
          </svg>
          <span>Settings</span>
        </Link>
        <div className="sidebar-user">
          <Avatar name={user?.name || 'Guest User'} size="sm" />
          <span className="sidebar-user-copy">
            <span>{user?.name || 'Guest User'}</span>
            <small>{user?.role || 'Developer'}</small>
          </span>
        </div>
      </div>
      <div
        className="sidebar-resize-handle"
        role="separator"
        aria-label="Resize sidebar"
        aria-orientation="vertical"
        aria-valuemin={MIN_SIDEBAR_WIDTH}
        aria-valuemax={MAX_SIDEBAR_WIDTH}
        aria-valuenow={sidebarWidth}
        tabIndex={0}
        onPointerDown={handleSidebarResizeStart}
        onPointerMove={handleSidebarResizeMove}
        onPointerUp={finishSidebarResize}
        onPointerCancel={finishSidebarResize}
        onLostPointerCapture={finishSidebarResize}
        onKeyDown={handleSidebarResizeKeyDown}
      />
    </aside>
  );
}
