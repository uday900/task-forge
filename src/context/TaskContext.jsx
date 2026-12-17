import { createContext, useContext, useEffect, useReducer } from "react";
import { advanceRecurrenceDate, getNextFutureRecurrenceDate } from "../utils/recurrenceUtils";
import {
  getDefaultNotificationSettings,
  normalizeNotificationSettings,
  normalizeNotificationState,
} from "../notifications/notificationEngine";

const TaskContext = createContext();

// Utility function to calculate overdue display
export function getOverdueDays(dueDate) {
  if (!dueDate) return null;
  const now = new Date();
  const due = new Date(dueDate);
  const diffMs = now - due;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return null;
  if (diffDays === 0) return 'today';
  if (diffDays === 1) return '1d';
  if (diffDays < 7) return `${diffDays}d`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}m`;
  return `${Math.floor(diffDays / 365)}y`;
}

const initialState = {
  // user: { id: "self", name: "Uday Kiran", email: "uday@darla.com" },
  user: null,
  selectedWorkspaceId: "default",
  selectedGroupId: null,
  theme: "dark",
  showTaskModal: false,
  selectedTaskId: null,
  editingTaskId: null,
  workspaces: [
    {
      id: "default",
      name: "Development",
      teamEnabled: false,
      defaultPriority: "medium",
      defaultTaskView: "list",
      notificationSettings: getDefaultNotificationSettings(),
      notificationState: normalizeNotificationState(),
      team: [
      ],
      tasks: [
        {
}
      ],
    },
  ],
};

const validTaskStatuses = new Set(["open", "in_progress", "completed", "on_hold"]);

function normalizeTaskStatus(task) {
  const {
    completed: legacyCompleted,
    onHold: legacyOnHold,
    statusBeforeHold: legacyStatusBeforeHold,
    ...taskData
  } = task;
  const status = validTaskStatuses.has(task.status)
    ? task.status
    : legacyOnHold
      ? "on_hold"
      : legacyCompleted
        ? "completed"
        : "open";
  const normalizedTask = { ...taskData, status };

  if (status === "on_hold") {
    normalizedTask.statusBeforeHold = legacyStatusBeforeHold === "in_progress"
      ? "in_progress"
      : "open";
  } else {
    delete normalizedTask.statusBeforeHold;
    normalizedTask.onHoldSince = null;
  }

  if (status !== "completed") normalizedTask.completedAt = null;
  return normalizedTask;
}

function collapseRepeatingTasks(state) {
  if (!Array.isArray(state?.workspaces)) return state;

  return {
    ...state,
    workspaces: state.workspaces.map((workspace) => {
      const currentTaskBySeries = new Map();
      const tasks = (Array.isArray(workspace.tasks) ? workspace.tasks : [])
        .map(normalizeTaskStatus);

      tasks.forEach((task) => {
        const recurrence = task.recurrence;
        if (!recurrence?.seriesId) return;

        const currentTask = currentTaskBySeries.get(recurrence.seriesId);
        const occurrence = Number(recurrence.occurrence) || 1;
        const currentOccurrence = Number(currentTask?.recurrence?.occurrence) || 1;
        if (
          !currentTask ||
          occurrence > currentOccurrence ||
          (occurrence === currentOccurrence &&
            currentTask.status === "completed" &&
            task.status !== "completed")
        ) {
          currentTaskBySeries.set(recurrence.seriesId, task);
        }
      });

      return {
        ...workspace,
        notificationSettings: normalizeNotificationSettings(workspace.notificationSettings),
        notificationState: normalizeNotificationState(workspace.notificationState),
        tasks: tasks.filter((task) =>
          !task.recurrence?.seriesId ||
          currentTaskBySeries.get(task.recurrence.seriesId)?.id === task.id
        ),
      };
    }),
  };
}

function completeTasks(tasks, taskIds, completedAt) {
  let updatedTasks = tasks;

  taskIds.forEach((taskId) => {
    const task = updatedTasks.find((item) => item.id === taskId);
    if (!task || task.status === "completed") return;

    const recurrence = task.recurrence;
    let updatedRecurrence = recurrence;
    if (
      recurrence?.seriesId &&
      recurrence.nextDueAt &&
      !(recurrence.frequency === "custom" && recurrence.remainingRepeats <= 0)
    ) {
      const nextDueDate = getNextFutureRecurrenceDate(recurrence, new Date(completedAt));
      if (!Number.isNaN(nextDueDate.getTime())) {
        updatedRecurrence = {
          ...recurrence,
          nextDueAt: nextDueDate.toISOString(),
        };
      }
    }

    updatedTasks = updatedTasks.map((item) =>
      item.id === taskId
        ? {
            ...item,
            status: "completed",
            completedAt,
            pinned: false,
            onHoldSince: null,
            statusBeforeHold: null,
            ...(updatedRecurrence && { recurrence: updatedRecurrence }),
          }
        : item
    );
  });

  return updatedTasks;
}

function deleteTasksAndSeries(tasks, taskIds) {
  const taskIdSet = new Set(taskIds);
  const seriesIds = new Set(
    tasks
      .filter((task) => taskIdSet.has(task.id) && task.recurrence?.seriesId)
      .map((task) => task.recurrence.seriesId)
  );
  return tasks.filter(
    (task) => !taskIdSet.has(task.id) && !seriesIds.has(task.recurrence?.seriesId)
  );
}

function taskReducer(state, action) {
  const workspaceIndex = state.workspaces.findIndex(
    (workspace) => workspace.id === state.selectedWorkspaceId
  );

  const updateWorkspace = (updater) => {
    const workspaces = [...state.workspaces];
    workspaces[workspaceIndex] = updater(workspaces[workspaceIndex]);
    return workspaces;
  };

  switch (action.type) {
    case "SET_THEME":
      return {
        ...state,
        theme: action.payload,
      };

    case "SET_USER":
      return {
        ...state,
        user: {
          id: action.payload?.id || state.user?.id || 'self',
          name: action.payload?.name || state.user?.name || '',
          email: action.payload?.email || state.user?.email || '',
          role: action.payload?.role || state.user?.role || 'developer',
        },
      };

    case "ADD_TASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: [
            {
              id: action.payload.id || Date.now().toString(),
              status: "open",
              createdAt: new Date().toISOString(),
              ...action.payload,
            },
            ...workspace.tasks,
          ],
        })),
      };

    case "UPDATE_TASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) => {
            if (task.id !== action.payload.id) return task;
            const updatedTask = { ...task, ...action.payload };
            if (action.payload.recurrence === null) delete updatedTask.recurrence;
            return updatedTask;
          }),
        })),
      };

    case "ADD_SUBTASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) =>
            task.id === action.payload.taskId
              ? {
                  ...task,
                  subtasks: [
                    ...(Array.isArray(task.subtasks) ? task.subtasks : []),
                    action.payload.subtask,
                  ],
                }
              : task
          ),
        })),
      };

    case "TOGGLE_SUBTASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) =>
            task.id === action.payload.taskId
              ? {
                  ...task,
                  subtasks: (Array.isArray(task.subtasks) ? task.subtasks : []).map((subtask) =>
                    subtask.id === action.payload.subtaskId
                      ? { ...subtask, completed: !subtask.completed }
                      : subtask
                  ),
                }
              : task
          ),
        })),
      };

    case "UPDATE_SUBTASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) =>
            task.id === action.payload.taskId
              ? {
                  ...task,
                  subtasks: (Array.isArray(task.subtasks) ? task.subtasks : []).map((subtask) =>
                    subtask.id === action.payload.subtaskId
                      ? { ...subtask, title: action.payload.title }
                      : subtask
                  ),
                }
              : task
          ),
        })),
      };

    case "DELETE_SUBTASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) =>
            task.id === action.payload.taskId
              ? {
                  ...task,
                  subtasks: (Array.isArray(task.subtasks) ? task.subtasks : []).filter(
                    (subtask) => subtask.id !== action.payload.subtaskId
                  ),
                }
              : task
          ),
        })),
      };

    case "PROCESS_DUE_RECURRENCES": {
      const now = new Date(action.payload);
      if (Number.isNaN(now.getTime())) return state;

      let changed = false;
      const workspaces = state.workspaces.map((workspace) => ({
        ...workspace,
        tasks: workspace.tasks.map((task) => {
          const recurrence = task.recurrence;
          if (
            task.status !== "completed" ||
            !recurrence?.seriesId ||
            !recurrence.nextDueAt ||
            (recurrence.frequency === "custom" && recurrence.remainingRepeats <= 0)
          ) {
            return task;
          }

          const dueDate = new Date(recurrence.nextDueAt);
          if (Number.isNaN(dueDate.getTime()) || dueDate > now) return task;

          const followingDueDate = advanceRecurrenceDate(dueDate, recurrence);
          if (!followingDueDate || Number.isNaN(followingDueDate.getTime())) {
            console.error("Cannot advance repeating task schedule:", task.id);
            return task;
          }

          changed = true;
          return {
            ...task,
            status: "open",
            completedAt: null,
            dueDate: dueDate.toISOString(),
            onHoldSince: null,
            statusBeforeHold: null,
            recurrence: {
              ...recurrence,
              occurrence: (recurrence.occurrence || 1) + 1,
              remainingRepeats: recurrence.frequency === "custom"
                ? Math.max(0, Number(recurrence.remainingRepeats) - 1)
                : null,
              nextDueAt: followingDueDate.toISOString(),
            },
            ...(Array.isArray(task.subtasks) && {
              subtasks: task.subtasks.map((subtask) => ({
                ...subtask,
                completed: false,
              })),
            }),
          };
        }),
      }));

      return changed ? { ...state, workspaces } : state;
    }

    case "DELETE_TASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: deleteTasksAndSeries(workspace.tasks, [action.payload]),
        })),
      };

    case "DELETE_ALL_COMPLETED":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.filter((task) => task.status !== "completed"),
        })),
      };

    case "DELETE_COMPLETED_TASKS":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.filter(
            (task) => !action.payload.includes(task.id)
          ),
        })),
      };

    case "BULK_DELETE_TASKS":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: deleteTasksAndSeries(workspace.tasks, action.payload),
        })),
      };

    case "BULK_COMPLETE_TASKS":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: completeTasks(workspace.tasks, action.payload, new Date().toISOString()),
        })),
      };

    case "PIN_TASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => {
          const task = workspace.tasks.find((item) => item.id === action.payload);
          if (!task || task.status === "completed") return workspace;
          if (!task.pinned && workspace.tasks.filter((item) => item.pinned && item.status !== "completed").length >= 3) {
            return workspace;
          }
          return {
            ...workspace,
            tasks: workspace.tasks.map((item) =>
              item.id === action.payload ? { ...item, pinned: !item.pinned } : item
            ),
          };
        }),
      };

    case "SET_TASK_STATUS": {
      const { id, status } = action.payload;
      if (!validTaskStatuses.has(status)) return state;

      if (status === "completed") {
        return {
          ...state,
          workspaces: updateWorkspace((workspace) => ({
            ...workspace,
            tasks: completeTasks(workspace.tasks, [id], new Date().toISOString()),
          })),
        };
      }

      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) => {
            if (task.id !== id) return task;
            if (status === "on_hold") {
              return {
                ...task,
                status,
                statusBeforeHold: task.status === "in_progress"
                  ? "in_progress"
                  : task.status === "on_hold"
                    ? task.statusBeforeHold || "open"
                    : "open",
                onHoldSince: task.status === "on_hold"
                  ? task.onHoldSince
                  : new Date().toISOString(),
                completedAt: null,
              };
            }
            return {
              ...task,
              status,
              statusBeforeHold: null,
              onHoldSince: null,
              completedAt: null,
            };
          }),
        })),
      };
    }

    case "TOGGLE_TASK":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => {
          const task = workspace.tasks.find((item) => item.id === action.payload);
          if (!task) return workspace;
          if (task.status === "completed") {
            return {
              ...workspace,
              tasks: workspace.tasks.map((item) =>
                item.id === action.payload
                  ? {
                      ...item,
                      status: "open",
                      completedAt: null,
                      onHoldSince: null,
                      statusBeforeHold: null,
                    }
                  : item
              ),
            };
          }
          return {
            ...workspace,
            tasks: completeTasks(workspace.tasks, [action.payload], new Date().toISOString()),
          };
        }),
      };

    case "TOGGLE_TASK_HOLD":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          tasks: workspace.tasks.map((task) =>
            task.id === action.payload && task.status !== "completed"
              ? {
                  ...task,
                  status: task.status === "on_hold"
                    ? task.statusBeforeHold || "open"
                    : "on_hold",
                  statusBeforeHold: task.status === "on_hold"
                    ? null
                    : task.status === "in_progress"
                      ? "in_progress"
                      : "open",
                  onHoldSince: task.status === "on_hold"
                    ? null
                    : new Date().toISOString(),
                }
              : task
          ),
        })),
      };

    case "OPEN_TASK_MODAL":
      return {
        ...state,
        showTaskModal: true,
      };

    case "CLOSE_TASK_MODAL":
      return {
        ...state,
        showTaskModal: false,
        selectedTaskId: null,
        editingTaskId: null,
      };

    case "SELECT_TASK":
      return {
        ...state,
        selectedTaskId: action.payload,
        editingTaskId: null,
        showTaskModal: true,
      };

    case "START_EDITING_TASK":
      return {
        ...state,
        editingTaskId: action.payload,
        showTaskModal: true,
      };

    case "STOP_EDITING_TASK":
      return {
        ...state,
        editingTaskId: null,
      };

    case "SET_TEAM_ENABLED":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          teamEnabled: action.payload.enabled,
        })),
      };

    case "SET_WORKSPACE_PREFERENCES":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          ...action.payload,
        })),
      };

    case "SET_NOTIFICATION_SETTINGS":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          notificationSettings: normalizeNotificationSettings({
            ...workspace.notificationSettings,
            ...action.payload,
          }),
        })),
      };

    case "SET_NOTIFICATION_STATE":
      return {
        ...state,
        workspaces: state.workspaces.map((workspace) =>
          workspace.id === action.payload.workspaceId
            ? {
                ...workspace,
                notificationState: normalizeNotificationState(action.payload.notificationState),
              }
            : workspace
        ),
      };

    case "ADD_WORKSPACE": {
      const newWorkspaceId = Date.now().toString();
      return {
        ...state,
        workspaces: [
          ...state.workspaces,
          {
            id: newWorkspaceId,
            name: action.payload.name,
            teamEnabled: false,
            defaultPriority: "medium",
            defaultTaskView: "list",
            notificationSettings: getDefaultNotificationSettings(),
            notificationState: normalizeNotificationState(),
            team: [],
            groups: [],
            tasks: [],
          },
        ],
        selectedWorkspaceId: newWorkspaceId,
      };
    }

    case "SET_ACTIVE_WORKSPACE":
      return {
        ...state,
        selectedWorkspaceId: action.payload,
        selectedGroupId: null,
      };

    case "SET_ACTIVE_GROUP":
      return {
        ...state,
        selectedGroupId: action.payload,
      };

    case "ADD_GROUP":
      return {
        ...state,
        selectedGroupId: action.payload.id,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          groups: [...(workspace.groups || []), action.payload],
        })),
      };

    case "UPDATE_GROUP":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          groups: (workspace.groups || []).map((group) =>
            group.id === action.payload.id
              ? { ...group, name: action.payload.name }
              : group
          ),
        })),
      };

    case "DELETE_GROUP":
      return {
        ...state,
        selectedGroupId: state.selectedGroupId === action.payload
          ? null
          : state.selectedGroupId,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          groups: (workspace.groups || []).filter(
            (group) => group.id !== action.payload
          ),
          tasks: workspace.tasks.map((task) =>
            task.groupId === action.payload ? { ...task, groupId: null } : task
          ),
        })),
      };

    case "ADD_TEAM_MEMBER":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          team: [
            ...workspace.team,
            {
              id: Date.now().toString(),
              ...action.payload,
            },
          ],
        })),
      };

    case "UPDATE_TEAM_MEMBER":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          team: workspace.team.map((member) =>
            member.id === action.payload.id ? action.payload : member
          ),
        })),
      };

    case "DELETE_TEAM_MEMBER":
      return {
        ...state,
        workspaces: updateWorkspace((workspace) => ({
          ...workspace,
          team: workspace.team.filter((member) => member.id !== action.payload),
        })),
      };

    case "UPDATE_WORKSPACE":
      return {
        ...state,
        workspaces: state.workspaces.map((workspace) =>
          workspace.id === state.selectedWorkspaceId
            ? { ...workspace, name: action.payload }
            : workspace
        ),
      };

    case "DELETE_WORKSPACE": {
      const remainingWorkspaces = state.workspaces.filter(
        (workspace) => workspace.id !== state.selectedWorkspaceId
      );
      return {
        ...state,
        workspaces: remainingWorkspaces.length > 0 ? remainingWorkspaces : state.workspaces,
        selectedWorkspaceId: remainingWorkspaces.length > 0 ? remainingWorkspaces[0].id : state.selectedWorkspaceId,
      };
    }

    case "IMPORT_DATA":
      try {
        const imported = JSON.parse(action.payload);
        return collapseRepeatingTasks({
          ...state,
          ...imported,
        });
      } catch (error) {
        console.error('Failed to import data:', error);
        return state;
      }

    case "RESET_DATA":
      return initialState;

    default:
      return state;
  }
}

export function TaskProvider({ children }) {
  
  const loadState = () => {
    try {
      const saved = localStorage.getItem("task-manager-data");

      if (!saved) return initialState;

      return collapseRepeatingTasks(JSON.parse(saved));
    } catch (err) {
      console.error("Failed to load saved state", err);
      return initialState;
    }
  };
const [state, dispatch] = useReducer(
    taskReducer,
    initialState,
    loadState
  ); 
useEffect(() => {
  const processDueRecurrences = () => dispatch({
    type: "PROCESS_DUE_RECURRENCES",
    payload: new Date().toISOString(),
  });

  processDueRecurrences();
  const intervalId = window.setInterval(processDueRecurrences, 15_000);
  return () => window.clearInterval(intervalId);
}, [dispatch]);

  useEffect(() => {
  try {
    localStorage.setItem(
      "task-manager-data",
      JSON.stringify(state)
    );
    console.log("State saved to localStorage");
  } catch (err) {
    console.error("Failed to save state", err);
  }
}, [state]);

  
  const currentWorkspace =
    state.workspaces.find((workspace) => workspace.id === state.selectedWorkspaceId) ||
    state.workspaces[0];

  return (
    <TaskContext.Provider value={{ state, dispatch, currentWorkspace }}>
      {children}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error("useTasks must be used within TaskProvider");
  }
  return context;
}
