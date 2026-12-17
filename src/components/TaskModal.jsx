import { useEffect } from 'react';
import TaskForm from './TaskForm';
import TaskDetails from './TaskDetails';
import { useTasks } from '../context/TaskContext';

export default function TaskModal() {
  const { state, currentWorkspace, dispatch } = useTasks();
  const { showTaskModal, selectedTaskId, editingTaskId } = state;
  const isDetailsView = Boolean(selectedTaskId && !editingTaskId);

  useEffect(() => {
    if (!showTaskModal) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') dispatch({ type: 'CLOSE_TASK_MODAL' });
    };

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [showTaskModal, dispatch]);

  if (!showTaskModal) {
    return null;
  }

  return (
    <div
      className={isDetailsView
        ? 'task-details-backdrop fixed inset-0 z-[9999] flex justify-end'
        : 'fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm'}
      onClick={() => dispatch({ type: 'CLOSE_TASK_MODAL' })}
    >
      <div
        className={isDetailsView
          ? 'task-details-drawer'
          : 'task-modal-shell relative w-full max-w-4xl overflow-hidden rounded-2xl border-slate-800 bg-slate-950 shadow-2xl'}
        onClick={(e) => e.stopPropagation()}
      >
        {isDetailsView ? (
          <TaskDetails
            task={currentWorkspace?.tasks?.find((task) => task.id === selectedTaskId)}
            onClose={() => dispatch({ type: 'CLOSE_TASK_MODAL' })}
            onEdit={() =>
              dispatch({
                type: 'START_EDITING_TASK',
                payload: selectedTaskId,
              })
            }
          />
        ) : (
          <div className="max-h-[85vh] overflow-y-auto">
            {editingTaskId ? (
            <TaskForm
              task={currentWorkspace?.tasks?.find((t) => t.id === editingTaskId)}
              onClose={() => dispatch({ type: 'CLOSE_TASK_MODAL' })}
            />
            ) : (
              <TaskForm
                onClose={() => dispatch({ type: 'CLOSE_TASK_MODAL' })}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
