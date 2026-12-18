import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTasks } from '../context/TaskContext';
import {
  evaluateNotifications,
  getDefaultNotificationSettings,
  normalizeNotificationState,
  scheduleTaskSnooze,
} from './notificationEngine';
import {
  getBrowserNotificationPermission,
  WebNotificationAdapter,
} from './webNotificationAdapter';
import { ElectronNotificationAdapter } from './electronNotificationAdapter';
import { isDesktopApp } from '../platform/capabilities';

const NotificationContext = createContext(null);
const TOAST_TIMEOUT_MS = 3000;

function NotificationRuntime({ onNotification }) {
  const { currentWorkspace, dispatch } = useTasks();
  const deliveredIds = useRef(new Set());
  const lastWorkspaceId = useRef(currentWorkspace?.id);

  if (lastWorkspaceId.current !== currentWorkspace?.id) {
    lastWorkspaceId.current = currentWorkspace?.id;
    deliveredIds.current.clear();
  }

  useEffect(() => {
    if (!currentWorkspace?.id) return undefined;

    const evaluate = () => {
      const result = evaluateNotifications({
        activeWorkspace: currentWorkspace,
        tasks: currentWorkspace.tasks,
        now: new Date(),
        settings: currentWorkspace.notificationSettings || getDefaultNotificationSettings(),
        firedState: currentWorkspace.notificationState,
      });

      result.events.forEach((event) => {
        if (deliveredIds.current.has(event.id)) return;
        deliveredIds.current.add(event.id);
        onNotification(event);
      });

      if (result.changed) {
        dispatch({
          type: 'SET_NOTIFICATION_STATE',
          payload: {
            workspaceId: currentWorkspace.id,
            notificationState: result.firedState,
          },
        });
      }
    };

    evaluate();
    const intervalId = window.setInterval(evaluate, 20_000);
    return () => window.clearInterval(intervalId);
  }, [
    currentWorkspace,
    dispatch,
    onNotification,
  ]);

  return null;
}

function NotificationToast({ toast, onDismiss, onSnooze }) {
  useEffect(() => {
    const timeoutId = window.setTimeout(() => onDismiss(toast.id), TOAST_TIMEOUT_MS);
    return () => window.clearTimeout(timeoutId);
  }, [onDismiss, toast.id]);

  return (
    <article className="notification-toast" role="status">
      <div className="notification-toast-heading">
        <strong>{toast.title}</strong>
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label={`Dismiss ${toast.title}`}
        >
          ×
        </button>
      </div>
      <p>{toast.body}</p>
      {toast.canSnooze && (
        <div className="notification-toast-actions">
          <button type="button" onClick={() => onSnooze(toast, 5)}>Snooze 5 min</button>
          <button type="button" onClick={() => onSnooze(toast, 10)}>Snooze 10 min</button>
        </div>
      )}
    </article>
  );
}

function NotificationToasts({ toasts, onDismiss, onSnooze }) {
  return (
    <div className="notification-toasts" aria-live="polite" aria-relevant="additions text">
      {toasts.map((toast) => (
        <NotificationToast
          key={toast.id}
          toast={toast}
          onDismiss={onDismiss}
          onSnooze={onSnooze}
        />
      ))}
    </div>
  );
}

export function NotificationProvider({ children }) {
  const { currentWorkspace, dispatch, state } = useTasks();
  const [toasts, setToasts] = useState([]);
  const [permission, setPermission] = useState(() =>
    isDesktopApp() ? 'granted' : getBrowserNotificationPermission()
  );
  const [error, setError] = useState('');
  const adapterRef = useRef(null);

  if (!adapterRef.current) {
    const Adapter = isDesktopApp() ? ElectronNotificationAdapter : WebNotificationAdapter;
    adapterRef.current = new Adapter({
      onToast: (event) => {
        setToasts((current) => [...current.filter((toast) => toast.id !== event.id), event].slice(-4));
      },
      onError: (notificationError) => {
        setError(notificationError instanceof Error ? notificationError.message : String(notificationError));
      },
    });
  }

  const adapter = adapterRef.current;

  useEffect(() => {
    setToasts([]);
  }, [currentWorkspace?.id]);

  const requestPermission = useCallback(async () => {
    setError('');
    try {
      const nextPermission = await adapter.requestPermission();
      setPermission(nextPermission);
      return nextPermission;
    } catch (notificationError) {
      setError(notificationError instanceof Error ? notificationError.message : String(notificationError));
      return 'error';
    }
  }, [adapter]);

  const sendTestNotification = useCallback(() => {
    if (!currentWorkspace?.id) return;
    const timestamp = new Date().toISOString();
    adapter.notify({
      id: `test:${currentWorkspace.id}:${timestamp}`,
      workspaceId: currentWorkspace.id,
      rule: 'test',
      title: 'TaskForge test notification',
      body: `Notifications are working for ${currentWorkspace.name || 'this workspace'}.`,
      canSnooze: false,
    });
  }, [adapter, currentWorkspace]);

  const dismissToast = useCallback((toastId) => {
    setToasts((current) => current.filter((toast) => toast.id !== toastId));
  }, []);

  const snoozeNotification = useCallback((event, minutes) => {
    if (currentWorkspace?.id !== event.workspaceId) {
      dismissToast(event.id);
      return;
    }
    const task = currentWorkspace.tasks?.find((item) => item.id === event.taskId);
    if (!event.canSnooze || !task || task.status === 'completed' || task.status === 'on_hold') {
      dismissToast(event.id);
      return;
    }

    const notificationState = scheduleTaskSnooze({
      firedState: normalizeNotificationState(currentWorkspace.notificationState),
      workspaceId: event.workspaceId,
      taskId: event.taskId,
      occurrenceKey: event.occurrenceKey,
      minutes,
      now: new Date(),
    });
    dispatch({
      type: 'SET_NOTIFICATION_STATE',
      payload: { workspaceId: event.workspaceId, notificationState },
    });
    dismissToast(event.id);
  }, [currentWorkspace, dismissToast, dispatch]);

  const handleDesktopNotificationAction = useCallback((action) => {
    const event = action?.event;
    const taskId = event?.taskId || (Array.isArray(event?.taskIds) ? event.taskIds[0] : null);
    if (!event?.workspaceId || !taskId) return;
    const workspace = state.workspaces.find((item) => item.id === event.workspaceId);
    const task = workspace?.tasks?.find((item) => item.id === taskId);
    if (!workspace || !task) return;

    if (action.type === 'open-task') {
      if (state.selectedWorkspaceId !== workspace.id) {
        dispatch({ type: 'SET_ACTIVE_WORKSPACE', payload: workspace.id });
      }
      dispatch({ type: 'SELECT_TASK', payload: task.id });
      return;
    }

    if (
      action.type !== 'snooze' ||
      !event.taskId ||
      !event.canSnooze ||
      (task.status && task.status !== 'open' && task.status !== 'in_progress') ||
      (action.minutes !== 5 && action.minutes !== 10) ||
      typeof event.occurrenceKey !== 'string'
    ) {
      return;
    }

    const notificationState = scheduleTaskSnooze({
      firedState: normalizeNotificationState(workspace.notificationState),
      workspaceId: workspace.id,
      taskId: task.id,
      occurrenceKey: event.occurrenceKey,
      minutes: action.minutes,
      now: new Date(),
    });
    dispatch({
      type: 'SET_NOTIFICATION_STATE',
      payload: { workspaceId: workspace.id, notificationState },
    });
  }, [dispatch, state.selectedWorkspaceId, state.workspaces]);

  useEffect(() => {
    if (!(adapter instanceof ElectronNotificationAdapter)) return undefined;
    return adapter.subscribeActions(handleDesktopNotificationAction);
  }, [adapter, handleDesktopNotificationAction]);

  const notify = useCallback((event) => adapter.notify(event), [adapter]);

  return (
    <NotificationContext.Provider value={{
      permission,
      error,
      requestPermission,
      sendTestNotification,
    }}>
      <NotificationRuntime onNotification={notify} />
      {children}
      <NotificationToasts
        toasts={toasts.filter((toast) => toast.workspaceId === currentWorkspace?.id)}
        onDismiss={dismissToast}
        onSnooze={snoozeNotification}
      />
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within NotificationProvider');
  return context;
}
