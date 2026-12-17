import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Avatar from '../components/Avatar';
import { useTasks } from '../context/TaskContext';
import { getLocalDateString, getMemberLeaveDays, isMemberOnLeave } from '../utils/leaveUtils';

const emptyMemberForm = {
  name: '',
  email: '',
  role: 'developer',
  customRole: '',
  leaveStartDate: '',
  leaveEndDate: '',
};

const statusLabels = {
  open: 'Open',
  in_progress: 'In Progress',
  on_hold: 'On Hold',
  completed: 'Completed',
};

function formatLeaveRange(member) {
  if (!member.leaveStartDate || !member.leaveEndDate) return '';
  const formatDate = (date) => new Date(`${date}T00:00:00`).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${formatDate(member.leaveStartDate)} – ${formatDate(member.leaveEndDate)}`;
}

export default function Team() {
  const { currentWorkspace, dispatch } = useTasks();
  const team = currentWorkspace?.team || [];
  const tasks = currentWorkspace?.tasks || [];
  const teamEnabled = Boolean(currentWorkspace?.teamEnabled);
  const [search, setSearch] = useState('');
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [memberForm, setMemberForm] = useState(emptyMemberForm);

  const filteredMembers = team.filter((member) => {
    const query = search.trim().toLowerCase();
    return !query || [member.name, member.email, member.role]
      .some((value) => value?.toLowerCase().includes(query));
  });
  const selectedMember = team.find((member) => member.id === selectedMemberId);
  const selectedMemberTasks = selectedMember
    ? tasks.filter((task) => task.assignedTo === selectedMember.id)
    : [];
  const activeTaskCount = selectedMemberTasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'on_hold'
  ).length;
  const completedTaskCount = selectedMemberTasks.length - activeTaskCount;

  useEffect(() => {
    if (!memberModalOpen && !selectedMemberId) return undefined;

    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      if (memberModalOpen) {
        setMemberModalOpen(false);
        setEditingMemberId(null);
        setMemberForm(emptyMemberForm);
      } else {
        setSelectedMemberId(null);
      }
    };

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [memberModalOpen, selectedMemberId]);

  const openAddMember = () => {
    setEditingMemberId(null);
    setMemberForm(emptyMemberForm);
    setMemberModalOpen(true);
  };

  const openEditMember = (member) => {
    const predefinedRoles = ['developer', 'designer', 'manager', 'contributor'];
    const isPredefined = predefinedRoles.includes(member.role);
    setSelectedMemberId(null);
    setEditingMemberId(member.id);
    setMemberForm({
      name: member.name,
      email: member.email,
      role: isPredefined ? member.role : 'custom',
      customRole: isPredefined ? '' : member.role,
      leaveStartDate: member.leaveStartDate || '',
      leaveEndDate: member.leaveEndDate || '',
    });
    setMemberModalOpen(true);
  };

  const closeMemberModal = () => {
    setMemberModalOpen(false);
    setEditingMemberId(null);
    setMemberForm(emptyMemberForm);
  };

  const handleSaveMember = (event) => {
    event.preventDefault();
    if (!memberForm.name.trim() || !memberForm.email.trim()) return;
    if (Boolean(memberForm.leaveStartDate) !== Boolean(memberForm.leaveEndDate)) {
      window.alert('Please select both the leave start and end dates.');
      return;
    }
    if (memberForm.leaveStartDate && memberForm.leaveEndDate < memberForm.leaveStartDate) {
      window.alert('The leave end date must be on or after the start date.');
      return;
    }

    const selectedRole = memberForm.role === 'custom'
      ? memberForm.customRole.trim() || 'Custom'
      : memberForm.role;

    if (editingMemberId) {
      dispatch({
        type: 'UPDATE_TEAM_MEMBER',
        payload: { ...memberForm, id: editingMemberId, role: selectedRole },
      });
    } else {
      dispatch({
        type: 'ADD_TEAM_MEMBER',
        payload: {
          name: memberForm.name,
          email: memberForm.email,
          role: selectedRole,
          leaveStartDate: memberForm.leaveStartDate,
          leaveEndDate: memberForm.leaveEndDate,
        },
      });
    }
    closeMemberModal();
  };

  const setQuickLeaveDate = (offsetDays) => {
    const leaveDate = new Date();
    leaveDate.setDate(leaveDate.getDate() + offsetDays);
    const dateString = getLocalDateString(leaveDate);
    setMemberForm((form) => ({
      ...form,
      leaveStartDate: dateString,
      leaveEndDate: dateString,
    }));
  };

  const deleteMember = (member) => {
    if (!window.confirm(`Delete ${member.name} from this team?`)) return;
    dispatch({ type: 'DELETE_TEAM_MEMBER', payload: member.id });
    setSelectedMemberId(null);
  };

  const openAssignedTask = (taskId) => {
    setSelectedMemberId(null);
    dispatch({ type: 'SELECT_TASK', payload: taskId });
  };

  if (!teamEnabled) {
    return (
      <main className="hover-scroll-area flex-1 h-screen overflow-y-auto bg-slate-950 text-white">
        <AppHeader viewLabel="Team & Leave" />
        <div className="team-page-empty">
          <h1>Team &amp; Leave</h1>
          <p>Enable team mode in Settings to manage workspace members.</p>
          <Link to="/settings" className="team-primary-button">Open Settings</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="hover-scroll-area flex-1 h-screen overflow-y-auto bg-slate-950 text-white">
      <AppHeader viewLabel="Team & Leave" />
      <div className="team-page-content">
        <div className="team-page-heading">
          <div>
            <h1>Team &amp; Leave Availability</h1>
            <p>Manage roles, track assigned workloads, and schedule member leave.</p>
          </div>
          <span className="team-page-member-count">
            {team.length} member{team.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="team-page-toolbar">
          <div className="team-search-field">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 4 4" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              aria-label="Search team members"
              placeholder="Search by name, email, or role..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <button type="button" className="team-primary-button" onClick={openAddMember}>
            <span aria-hidden="true">+</span>
            Add team member
          </button>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="team-page-empty">
            <h2>{search ? 'No matching team members' : 'No team members yet'}</h2>
            <p>
              {search
                ? 'Try another name, email, or role.'
                : 'Add a member to assign tasks and track team availability.'}
            </p>
            {!search && (
              <button type="button" className="team-primary-button" onClick={openAddMember}>
                Add team member
              </button>
            )}
          </div>
        ) : (
          <div className="team-member-grid">
            {filteredMembers.map((member) => {
              const activeTasks = tasks.filter(
                (task) => task.assignedTo === member.id &&
                  task.status !== 'completed' &&
                  task.status !== 'on_hold'
              ).length;
              const onLeave = isMemberOnLeave(member);
              const hasUpcomingLeave = member.leaveStartDate &&
                member.leaveStartDate > getLocalDateString();
              const availability = onLeave
                ? `On leave: ${formatLeaveRange(member)}`
                : hasUpcomingLeave
                  ? `Leave planned: ${formatLeaveRange(member)}`
                  : 'Available';

              return (
                <button
                  key={member.id}
                  type="button"
                  className="team-member-card"
                  onClick={() => setSelectedMemberId(member.id)}
                >
                  <span className="team-member-card-top">
                    <span className="team-member-identity">
                      <Avatar name={member.name} />
                      <span className="team-member-name-role">
                        <strong>{member.name}</strong>
                        <span>{member.role}</span>
                      </span>
                    </span>
                    <span className={`team-availability ${onLeave ? 'is-away' : hasUpcomingLeave ? 'is-planned' : ''}`}>
                      {availability}
                    </span>
                  </span>
                  <span className="team-member-card-bottom">
                    <span><strong>{activeTasks}</strong> active tasks assigned</span>
                    <span className="team-member-open-hint">View details →</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedMember && (
        <div className="team-details-backdrop" onClick={() => setSelectedMemberId(null)}>
          <aside
            className="team-details-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedMember.name} details`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="team-details-header">
              <div className="team-details-member-identity">
                <Avatar name={selectedMember.name} size="lg" />
                <div>
                  <h2>{selectedMember.name}</h2>
                  <p>{selectedMember.role}</p>
                </div>
              </div>
              <div className="team-details-header-actions">
                <button type="button" onClick={() => openEditMember(selectedMember)}>Edit member</button>
                <button type="button" aria-label="Close member details" onClick={() => setSelectedMemberId(null)}>×</button>
              </div>
            </header>

            <div className="team-details-content">
              <section className="team-details-section">
                <h3>Member details</h3>
                <dl>
                  <div><dt>Email</dt><dd>{selectedMember.email}</dd></div>
                  <div><dt>Role</dt><dd>{selectedMember.role}</dd></div>
                  <div>
                    <dt>Availability</dt>
                    <dd>
                      {isMemberOnLeave(selectedMember)
                        ? `On leave · ${formatLeaveRange(selectedMember)}`
                        : selectedMember.leaveStartDate > getLocalDateString()
                          ? `Leave planned · ${formatLeaveRange(selectedMember)}`
                          : 'Available'}
                    </dd>
                  </div>
                  {getMemberLeaveDays(selectedMember) > 0 && (
                    <div><dt>Leave duration</dt><dd>{getMemberLeaveDays(selectedMember)} days</dd></div>
                  )}
                  <div><dt>Active tasks</dt><dd>{activeTaskCount}</dd></div>
                  <div><dt>Completed tasks</dt><dd>{completedTaskCount}</dd></div>
                </dl>
              </section>

              <section className="team-details-section">
                <div className="team-details-task-heading">
                  <h3>Assigned tasks</h3>
                  <span>{selectedMemberTasks.length}</span>
                </div>
                {selectedMemberTasks.length === 0 ? (
                  <p className="team-details-empty">No tasks assigned to this member yet.</p>
                ) : (
                  <div className="team-assigned-tasks">
                    {selectedMemberTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        className="team-assigned-task"
                        onClick={() => openAssignedTask(task.id)}
                      >
                        <span>
                          <strong>{task.title}</strong>
                          <span>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</span>
                        </span>
                        <span className={`team-task-status is-${task.status || 'open'}`}>
                          {statusLabels[task.status] || 'Open'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <button
                type="button"
                className="team-delete-member"
                onClick={() => deleteMember(selectedMember)}
              >
                Delete team member
              </button>
            </div>
          </aside>
        </div>
      )}

      {memberModalOpen && (
        <div className="team-member-modal-backdrop" onClick={closeMemberModal}>
          <section
            className="team-member-modal"
            role="dialog"
            aria-modal="true"
            aria-label={editingMemberId ? 'Edit team member' : 'Add team member'}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="team-member-modal-header">
              <div className="flex items-center gap-3">
                <span className="task-form-workspace">Team &amp; Leave</span>
                <h2>{editingMemberId ? 'Edit member' : 'New team member'}</h2>
              </div>
              <div className="flex items-center gap-4">
                <span className="task-form-escape-hint">Press <kbd>Esc</kbd> to close</span>
                <button type="button" className="task-form-close" aria-label="Close form" onClick={closeMemberModal}>×</button>
              </div>
            </header>

            <form className="team-member-modal-form" onSubmit={handleSaveMember}>
              <div className="team-member-form-fields">
                <label>
                  <span>Name</span>
                  <input
                    type="text"
                    value={memberForm.name}
                    onChange={(event) => setMemberForm({ ...memberForm, name: event.target.value })}
                    placeholder="Member name"
                    required
                  />
                </label>
                <label>
                  <span>Email</span>
                  <input
                    type="email"
                    value={memberForm.email}
                    onChange={(event) => setMemberForm({ ...memberForm, email: event.target.value })}
                    placeholder="name@example.com"
                    required
                  />
                </label>
                <label>
                  <span>Role</span>
                  <select
                    value={memberForm.role}
                    onChange={(event) => setMemberForm({ ...memberForm, role: event.target.value })}
                  >
                    <option value="developer">Developer</option>
                    <option value="designer">Designer</option>
                    <option value="manager">Manager</option>
                    <option value="contributor">Contributor</option>
                    <option value="custom">Custom role...</option>
                  </select>
                </label>
                {memberForm.role === 'custom' && (
                  <label>
                    <span>Custom role</span>
                    <input
                      type="text"
                      value={memberForm.customRole}
                      onChange={(event) => setMemberForm({ ...memberForm, customRole: event.target.value })}
                      placeholder="Enter custom role"
                    />
                  </label>
                )}
              </div>

              <section className="team-member-leave-form">
                <div className="team-member-leave-heading">
                  <div>
                    <h3>Schedule leave</h3>
                    <p>Set both dates to keep the member&apos;s availability accurate.</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setQuickLeaveDate(0)}>Today</button>
                    <button type="button" onClick={() => setQuickLeaveDate(1)}>Tomorrow</button>
                  </div>
                </div>
                <div className="team-member-leave-dates">
                  <label>
                    <span>From</span>
                    <input
                      type="date"
                      value={memberForm.leaveStartDate}
                      onChange={(event) => setMemberForm({ ...memberForm, leaveStartDate: event.target.value })}
                    />
                  </label>
                  <label>
                    <span>To</span>
                    <input
                      type="date"
                      value={memberForm.leaveEndDate}
                      onChange={(event) => setMemberForm({ ...memberForm, leaveEndDate: event.target.value })}
                    />
                  </label>
                </div>
                {(memberForm.leaveStartDate || memberForm.leaveEndDate) && (
                  <div className="team-member-leave-summary">
                    <span>
                      {getMemberLeaveDays(memberForm)} leave {getMemberLeaveDays(memberForm) === 1 ? 'day' : 'days'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMemberForm({ ...memberForm, leaveStartDate: '', leaveEndDate: '' })}
                    >
                      Clear leave
                    </button>
                  </div>
                )}
              </section>

              <footer className="team-member-modal-actions">
                <button type="button" className="team-member-modal-cancel" onClick={closeMemberModal}>Cancel</button>
                <button type="submit" className="team-member-modal-submit">
                  {editingMemberId ? 'Save changes' : 'Add team member'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
