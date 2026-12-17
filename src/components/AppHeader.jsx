import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import { useTasks } from '../context/TaskContext';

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
        <div role="menu" className="nav-profile-menu absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-slate-700 bg-slate-800 p-2 shadow-xl">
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
            className="mt-2 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-200 no-underline hover:bg-slate-700"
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

// The header is a shared layout slot; prop-types is not a direct project dependency.
// eslint-disable-next-line react/prop-types
export default function AppHeader({ viewLabel, children, actionsAfterAddTask }) {
  const { currentWorkspace, dispatch } = useTasks();

  return (
    <header className="app-header sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
      <div className="flex min-w-0 items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <span className="max-w-56 truncate font-semibold text-slate-200">
            {currentWorkspace?.name || 'Workspace'}
          </span>
          <span className="text-slate-600">/</span>
          <span className="max-w-48 truncate text-slate-400">{viewLabel}</span>
        </div>

        <div className="app-header-actions flex min-w-0 shrink-0 items-center gap-2">
          {children}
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
          {actionsAfterAddTask}
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
