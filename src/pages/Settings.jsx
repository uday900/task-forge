import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Avatar from '../components/Avatar';
import { useTasks } from '../context/TaskContext';
import { isMemberOnLeave } from '../utils/leaveUtils';

const priorityLabels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export default function Settings() {
  const { state, currentWorkspace, dispatch } = useTasks();
  const [editingWorkspaceName, setEditingWorkspaceName] = useState(currentWorkspace?.name || '');
  const [teamEnabled, setTeamEnabled] = useState(Boolean(currentWorkspace?.teamEnabled));
  const importInputRef = useRef(null);
  const navigate = useNavigate();
  const workspaces = state.workspaces || [];
  const team = currentWorkspace?.team || [];
  const tasks = currentWorkspace?.tasks || [];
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

  const handleCreateWorkspace = () => {
    const name = window.prompt('New workspace name');
    if (name?.trim()) {
      dispatch({ type: 'ADD_WORKSPACE', payload: { name: name.trim() } });
    }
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

  const setTheme = (theme) => dispatch({ type: 'SET_THEME', payload: theme });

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
                  <button type="button" className="settings-secondary-button" onClick={handleCreateWorkspace}>
                    <span aria-hidden="true">+</span>
                    Add Workspace
                  </button>
                </div>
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
