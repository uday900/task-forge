import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Avatar from '../components/Avatar';
import { useTasks } from '../context/TaskContext';
import { isMemberOnLeave } from '../utils/leaveUtils';
import { useNotifications } from '../notifications/NotificationProvider';
import { normalizeNotificationSettings } from '../notifications/notificationEngine';

const priorityLabels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export default function Settings() {
  const { state, currentWorkspace, dispatch } = useTasks();
  const [showNewWorkspaceForm, setShowNewWorkspaceForm] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  
  const {
    permission: notificationPermission,
    error: notificationError,
    requestPermission,
    sendTestNotification,
  } = useNotifications();
  const [editingWorkspaceName, setEditingWorkspaceName] = useState(currentWorkspace?.name || '');
  const [teamEnabled, setTeamEnabled] = useState(Boolean(currentWorkspace?.teamEnabled));
  const importInputRef = useRef(null);
  const navigate = useNavigate();
  const workspaces = state.workspaces || [];
  const team = currentWorkspace?.team || [];
  const tasks = currentWorkspace?.tasks || [];
  const notificationSettings = normalizeNotificationSettings(currentWorkspace?.notificationSettings);
  const membersAway = team.filter((member) => isMemberOnLeave(member));
  const activeMemberCount = team.length - membersAway.length;
  const completedTaskCount = tasks.filter((task) => task.status === 'completed').length;
  const onHoldTaskCount = tasks.filter((task) => task.status === 'on_hold').length;
  const upcomingTaskCount = tasks.length - completedTaskCount - onHoldTaskCount;

  useEffect(() => {
    setEditingWorkspaceName(currentWorkspace?.name || '');
    setTeamEnabled(Boolean(currentWorkspace?.teamEnabled));
  }, [currentWorkspace?.id, currentWorkspace?.name, currentWorkspace?.teamEnabled]);

  const handleUpdateWorkspaceName = () => {
    if (!editingWorkspaceName.trim()) return;
    dispatch({ type: 'UPDATE_WORKSPACE', payload: editingWorkspaceName.trim() });
  };

  const handleOpenCreateWorkspace = () => {
  setNewWorkspaceName('');
  setShowNewWorkspaceForm(true);
};

const handleCreateWorkspaceSubmit = (event) => {
  event.preventDefault();
  const name = newWorkspaceName.trim();
  if (!name) return;

  dispatch({ type: 'ADD_WORKSPACE', payload: { name } });
  setNewWorkspaceName('');
  setShowNewWorkspaceForm(false);
};

  const handleCreateWorkspace = () => {
    setShowNewWorkspaceForm(true);
    event.preventDefault();
    const trimmed = newWorkspaceName.trim();
    if (!trimmed) return;
    dispatch({ type: 'ADD_WORKSPACE', payload: { name: trimmed } });
    setNewWorkspaceName('');
    setShowNewWorkspaceForm(false);
  };

  const handleDeleteWorkspace = () => {
    if (workspaces.length === 1) {
      window.alert('You must have at least one workspace.');
      return;
    }
    const confirmed = window.confirm(
      `Are you sure you want to delete "${currentWorkspace?.name}"?\n\n` +
      'Make sure to export your data first to keep it safe.'
    );
    if (confirmed) {
      dispatch({ type: 'DELETE_WORKSPACE' });
      navigate('/');
    }
  };

  const handleDeleteAccount = () => {
    const confirmed = window.confirm(
      'Delete account data? This will wipe all workspaces, tasks, team members, and settings. This cannot be undone.'
    );
    if (confirmed) {
      dispatch({ type: 'RESET_DATA' });
      navigate('/');
    }
  };

  const handleExportData = () => {
    const dataToExport = {
      user: state.user,
      workspaces: state.workspaces,
      selectedWorkspaceId: state.selectedWorkspaceId,
    };
    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `task-manager-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportData = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.json')) {
      window.alert('Please select a JSON file.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      try {
        const imported = JSON.parse(loadEvent.target?.result);
        dispatch({ type: 'IMPORT_DATA', payload: JSON.stringify(imported) });
        window.alert('Data imported successfully.');
      } catch {
        window.alert('Failed to import data. Make sure the file is valid JSON.');
      }
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  const handleTeamEnabledChange = (enabled) => {
    setTeamEnabled(enabled);
    dispatch({ type: 'SET_TEAM_ENABLED', payload: { enabled } });
  };

  const updateWorkspacePreference = (key, value) => {
    dispatch({
      type: 'SET_WORKSPACE_PREFERENCES',
      payload: { [key]: value },
    });
  };

  const updateNotificationSetting = (key, value) => {
    dispatch({
      type: 'SET_NOTIFICATION_SETTINGS',
      payload: { [key]: value },
    });
  };

  const setTheme = (theme) => dispatch({ type: 'SET_THEME', payload: theme });
  const permissionLabel = {
    granted: 'Allowed',
    denied: 'Blocked',
    default: 'Not requested',
    unsupported: 'Unsupported',
    error: 'Unavailable',
  }[notificationPermission] || notificationPermission;

  return (
    <main className="hover-scroll-area h-screen flex-1 overflow-y-auto bg-slate-950 text-white">
      <AppHeader
        viewLabel="Settings"
        actionsAfterAddTask={(
          <button
            type="button"
            onClick={() => navigate('/')}
            className="settings-back-button"
          >
            <span aria-hidden="true">←</span>
            Back to Dashboard
          </button>
        )}
      />

      <div className="settings-page-content">
        <section className="settings-overview">
          <div className="settings-overview-title">
            <Avatar name={currentWorkspace?.name || 'Workspace'} />
            <div>
              <h1>Workspace Settings</h1>
              <p>
                Manage workspace preferences, team members, availability, and data backups for{' '}
                {currentWorkspace?.name || 'your workspace'}.
              </p>
            </div>
          </div>

          <div className="settings-summary-grid">
            <article className="settings-summary-card">
              <span>Workspaces</span>
              <strong>{workspaces.length} Active</strong>
              <small>Primary workspace</small>
            </article>
            <article className="settings-summary-card">
              <span>Tasks</span>
              <strong>{tasks.length} Total</strong>
              <small>
                {upcomingTaskCount} upcoming, {onHoldTaskCount} on hold, {completedTaskCount} done
              </small>
            </article>
            {teamEnabled && (
              <article className="settings-summary-card">
                <span>Members</span>
                <strong>{activeMemberCount} Active</strong>
                <small>{membersAway.length} away today</small>
              </article>
            )}
          </div>
        </section>

        <div className="settings-layout-grid">
          <section className="settings-panel">
            <h2>Workspace Identity &amp; Preferences</h2>
            <div className="settings-panel-content">
              <div className="settings-form-row">
                <label htmlFor="workspace-name">Workspace Name</label>
                <div className="settings-name-control">
                  <input
                    id="workspace-name"
                    type="text"
                    value={editingWorkspaceName}
                    onChange={(event) => setEditingWorkspaceName(event.target.value)}
                  />
                  <button type="button" className="settings-primary-button" onClick={handleUpdateWorkspaceName}>
                    Save
                  </button>
                </div>
              </div>

              <div className="settings-form-row">
                <span>Theme Mode</span>
                <div className="settings-segmented-control" role="group" aria-label="Theme mode">
                  <button
                    type="button"
                    aria-pressed={state.theme !== 'light'}
                    className={state.theme !== 'light' ? 'is-selected' : ''}
                    onClick={() => setTheme('dark')}
                  >
                    Dark Mode
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.theme === 'light'}
                    className={state.theme === 'light' ? 'is-selected' : ''}
                    onClick={() => setTheme('light')}
                  >
                    Light Mode
                  </button>
                </div>
              </div>

              <div className="settings-form-row">
                <label htmlFor="default-task-priority">Default Task Priority</label>
                <select
                  id="default-task-priority"
                  className="settings-select"
                  value={currentWorkspace?.defaultPriority || 'medium'}
                  onChange={(event) => updateWorkspacePreference('defaultPriority', event.target.value)}
                >
                  {Object.entries(priorityLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div className="settings-form-row">
                <span>Default Task View</span>
                <div className="settings-segmented-control" role="group" aria-label="Default task view">
                  <button
                    type="button"
                    aria-pressed={(currentWorkspace?.defaultTaskView || 'list') === 'list'}
                    className={(currentWorkspace?.defaultTaskView || 'list') === 'list' ? 'is-selected' : ''}
                    onClick={() => updateWorkspacePreference('defaultTaskView', 'list')}
                  >
                    List View
                  </button>
                  <button
                    type="button"
                    aria-pressed={currentWorkspace?.defaultTaskView === 'kanban'}
                    className={currentWorkspace?.defaultTaskView === 'kanban' ? 'is-selected' : ''}
                    onClick={() => updateWorkspacePreference('defaultTaskView', 'kanban')}
                  >
                    Kanban Board
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="settings-panel">
            <h2>Team &amp; Collaboration</h2>
            <div className="settings-panel-content">
              <div className="settings-team-mode-row">
                <div>
                  <strong>Team Mode</strong>
                  <p>
                    Enables team member assignments, leave scheduling, and the Team &amp; Leave view.
                    If disabled, Team &amp; Leave view is hidden.
                  </p>
                </div>
                <label className="settings-switch">
                  <span>{teamEnabled ? 'Enabled' : 'Disabled'}</span>
                  <input
                    type="checkbox"
                    checked={teamEnabled}
                    onChange={(event) => handleTeamEnabledChange(event.target.checked)}
                    aria-label="Enable Team Mode"
                  />
                  <i aria-hidden="true" />
                </label>
              </div>

              <div className="settings-team-availability">
                <div>
                  <strong>Team &amp; Availability</strong>
                  <div className="settings-member-stack" aria-label={`${team.length} team members`}>
                    {team.slice(0, 5).map((member) => (
                      <span key={member.id} title={member.name}>
                        <Avatar name={member.name} size="sm" />
                      </span>
                    ))}
                    {team.length > 5 && <span className="settings-member-overflow">+{team.length - 5}</span>}
                    {team.length === 0 && <span className="settings-no-members">No members added</span>}
                  </div>
                  {membersAway.length > 0 && (
                    <small className="settings-away-label">
                      {membersAway.map((member) => member.name).join(', ')} away
                    </small>
                  )}
                </div>
                <Link
                  to="/team"
                  className={`settings-secondary-button ${teamEnabled ? '' : 'is-disabled'}`}
                  aria-disabled={!teamEnabled}
                  onClick={(event) => {
                    if (!teamEnabled) event.preventDefault();
                  }}
                >
                  Manage Members &amp; Leave
                </Link>
              </div>
            </div>
          </section>

          <section className="settings-panel settings-notifications-panel">
            <h2>Notifications</h2>
            <div className="settings-panel-content">
              <div className="settings-notification-master">
                <div>
                  <strong>Workspace reminders</strong>
                  <p>
                    Notifications only evaluate tasks in the active workspace. Scheduled reminders
                    run while TaskForge is open; browser alerts are optional.
                  </p>
                </div>
                <label className="settings-switch settings-notification-switch">
                  <span>{notificationSettings.enabled ? 'Enabled' : 'Disabled'}</span>
                  <input
                    type="checkbox"
                    checked={notificationSettings.enabled}
                    onChange={(event) => updateNotificationSetting('enabled', event.target.checked)}
                    aria-label="Enable workspace notifications"
                  />
                  <i aria-hidden="true" />
                </label>
              </div>

              <div className="settings-notification-permission" role="status" aria-live="polite">
                <div>
                  <strong>Browser permission</strong>
                  <span className={`settings-notification-permission-state is-${notificationPermission}`}>
                    {permissionLabel}
                  </span>
                  <p>
                    {notificationPermission === 'denied'
                      ? "Browser alerts are blocked. Change this site's notification permission in your browser settings; in-app alerts remain available."
                      : notificationPermission === 'unsupported'
                        ? 'This browser does not support system notifications. In-app alerts remain available.'
                        : 'In-app alerts work without browser permission. Allow permission to also receive system notifications.'}
                  </p>
                  {notificationError && <p className="settings-notification-error">{notificationError}</p>}
                </div>
                {notificationPermission === 'default' && (
                  <button
                    type="button"
                    className="settings-secondary-button"
                    onClick={() => { void requestPermission(); }}
                  >
                    Request permission
                  </button>
                )}
              </div>

              <div className="settings-notification-rules">
                <div className="settings-notification-rule-row">
                  <div>
                    <strong>30 minutes before</strong>
                    <small>Remind me as a task approaches its due time.</small>
                  </div>
                  <label className="settings-switch">
                    <span className="sr-only">Enable 30-minute reminders</span>
                    <input
                      type="checkbox"
                      checked={notificationSettings.before30m}
                      onChange={(event) => updateNotificationSetting('before30m', event.target.checked)}
                      aria-label="Enable 30-minute reminders"
                    />
                    <i aria-hidden="true" />
                  </label>
                </div>

                <div className="settings-notification-rule-row">
                  <div>
                    <strong>5 minutes before</strong>
                    <small>Send a final reminder shortly before the due time.</small>
                  </div>
                  <label className="settings-switch">
                    <span className="sr-only">Enable 5-minute reminders</span>
                    <input
                      type="checkbox"
                      checked={notificationSettings.before5m}
                      onChange={(event) => updateNotificationSetting('before5m', event.target.checked)}
                      aria-label="Enable 5-minute reminders"
                    />
                    <i aria-hidden="true" />
                  </label>
                </div>

                <div className="settings-notification-rule-row">
                  <div>
                    <strong>At due time</strong>
                    <small>Due reminders can be snoozed for 5 or 10 minutes.</small>
                  </div>
                  <label className="settings-switch">
                    <span className="sr-only">Enable due-time reminders</span>
                    <input
                      type="checkbox"
                      checked={notificationSettings.onDue}
                      onChange={(event) => updateNotificationSetting('onDue', event.target.checked)}
                      aria-label="Enable due-time reminders"
                    />
                    <i aria-hidden="true" />
                  </label>
                </div>

                <div className="settings-notification-rule-row settings-notification-digest-row">
                  <div>
                    <strong>Daily pending tasks</strong>
                    <small>Summarize tasks still due later today.</small>
                  </div>
                  <label className="settings-switch">
                    <span className="sr-only">Enable daily pending digest</span>
                    <input
                      type="checkbox"
                      checked={notificationSettings.dailyPending}
                      onChange={(event) => updateNotificationSetting('dailyPending', event.target.checked)}
                      aria-label="Enable daily pending digest"
                    />
                    <i aria-hidden="true" />
                  </label>
                  <label className="settings-notification-time">
                    <span>Time</span>
                    <input
                      type="time"
                      value={notificationSettings.dailyPendingTime}
                      onChange={(event) => updateNotificationSetting('dailyPendingTime', event.target.value)}
                      aria-label="Daily pending digest time"
                    />
                  </label>
                </div>

                <div className="settings-notification-rule-row settings-notification-digest-row">
                  <div>
                    <strong>Daily overdue tasks</strong>
                    <small>Summarize unfinished tasks past their due time.</small>
                  </div>
                  <label className="settings-switch">
                    <span className="sr-only">Enable daily overdue digest</span>
                    <input
                      type="checkbox"
                      checked={notificationSettings.dailyOverdue}
                      onChange={(event) => updateNotificationSetting('dailyOverdue', event.target.checked)}
                      aria-label="Enable daily overdue digest"
                    />
                    <i aria-hidden="true" />
                  </label>
                  <label className="settings-notification-time">
                    <span>Time</span>
                    <input
                      type="time"
                      value={notificationSettings.dailyOverdueTime}
                      onChange={(event) => updateNotificationSetting('dailyOverdueTime', event.target.value)}
                      aria-label="Daily overdue digest time"
                    />
                  </label>
                </div>
              </div>

              <div className="settings-notification-test">
                <div>
                  <strong>Check delivery</strong>
                  <small>Sends an immediate test to this app and, when allowed, your browser.</small>
                </div>
                <button type="button" className="settings-primary-button" onClick={sendTestNotification}>
                  Send Test Notification
                </button>
              </div>
            </div>
          </section>

          <section className="settings-panel">
            <h2>Workspaces &amp; Data Management</h2>
            <div className="settings-panel-content settings-data-content">
              <div>
                <strong>Active Workspaces</strong>
                <div className="settings-workspace-row">
                  <div className="settings-workspace-list">
                    {workspaces.map((workspace, index) => (
                      <button
                        type="button"
                        key={workspace.id}
                        className={workspace.id === currentWorkspace?.id ? 'is-current' : ''}
                        onClick={() => dispatch({ type: 'SET_ACTIVE_WORKSPACE', payload: workspace.id })}
                      >
                        <span>
                          {workspace.name} ({index === 0 ? 'Primary' : 'Workspace'}, {workspace.tasks?.length || 0} tasks)
                        </span>
                        {workspace.id === currentWorkspace?.id && <i aria-label="Current workspace" />}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="settings-secondary-button" onClick={handleOpenCreateWorkspace}>
                    <span aria-hidden="true">+</span>
                    Add Workspace
                  </button>
                  
                </div>
                 {showNewWorkspaceForm && (
  <form onSubmit={handleCreateWorkspaceSubmit} className="settings-name-control mt-3">
    <input
      type="text"
      value={newWorkspaceName}
      onChange={(event) => setNewWorkspaceName(event.target.value)}
      placeholder="New workspace name"
      aria-label="New workspace name"
      autoFocus
    />
    <button type="submit" className="settings-primary-button">
      Save
    </button>
    <button
      type="button"
      className="settings-secondary-button"
      onClick={() => {
        setShowNewWorkspaceForm(false);
        setNewWorkspaceName('');
      }}
    >
      Cancel
    </button>
  </form>
)}
              </div>

              <div className="settings-data-portability">
                <div>
                  <strong>Data Portability</strong>
                  <p>Backup, export or import your workspace JSON files.</p>
                </div>
                <div className="settings-data-actions">
                  <button type="button" className="settings-secondary-button" onClick={handleExportData}>
                    Export JSON Data
                  </button>
                  <button
                    type="button"
                    className="settings-secondary-button"
                    onClick={() => importInputRef.current?.click()}
                  >
                    Import JSON Data
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="settings-danger-panel">
            <div className="settings-danger-heading">
              <h2><span aria-hidden="true">⚠</span> Danger Zone</h2>
              <p>Destructive actions cannot be undone.</p>
            </div>
            <div className="settings-danger-actions">
              <div>
                <span>
                  <strong>Delete Workspace</strong>
                  <small>Permanently remove this workspace and all associated tasks.</small>
                </span>
                <button type="button" className="settings-danger-outline" onClick={handleDeleteWorkspace}>
                  Delete Workspace
                </button>
              </div>
              <div>
                <span>
                  <strong>Delete All Account Data</strong>
                  <small>Wipe all workspaces, tasks, members, and settings permanently.</small>
                </span>
                <button type="button" className="settings-danger-solid" onClick={handleDeleteAccount}>
                  Delete Everything
                </button>
              </div>
            </div>
          </section>
        </div>

        <input
          ref={importInputRef}
          type="file"
          accept="application/json"
          onChange={handleImportData}
          className="hidden"
          aria-label="Import workspace backup"
        />
      </div>
     
    </main>
  );
}
