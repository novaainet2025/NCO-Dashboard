import React, { useState, useEffect } from 'react';
import { X, RefreshCw, ExternalLink } from 'lucide-react';

interface Task {
  id: string;
  task_id?: string;
  title: string;
  description: string;
  status: string;
  assigned_ai?: string;
  assignedAI?: string;
  priority?: string;
  created_at?: number;
  createdAt?: number;
  ipc_task_id?: string;
}

interface TaskListModalProps {
  workspaceId: string;
  groupName: string;
  aiFilter: string | null; // If set, filter by specific AI
  onClose: () => void;
}

const TaskListModal: React.FC<TaskListModalProps> = ({
  workspaceId,
  groupName,
  aiFilter,
  onClose,
}) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch tasks for this group
  const fetchTasks = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/task-master/v2/groups/${encodeURIComponent(workspaceId)}/${encodeURIComponent(
          groupName
        )}/tasks`
      );
      const data = await response.json();

      if (data.success) {
        let fetchedTasks = data.tasks;

        // Parse task data (handle both meta string and parsed objects)
        fetchedTasks = fetchedTasks.map((task: any) => {
          if (typeof task.meta === 'string') {
            // Parse meta string to extract fields
            const metaObj: any = {};
            const lines = task.meta.split('\n');
            for (let i = 0; i < lines.length; i += 2) {
              if (lines[i] && lines[i + 1]) {
                metaObj[lines[i]] = lines[i + 1];
              }
            }
            return { ...task, ...metaObj };
          }
          return task;
        });

        // Filter by AI if specified
        if (aiFilter) {
          fetchedTasks = fetchedTasks.filter(
            (task: Task) => task.assigned_ai === aiFilter || task.assignedAI === aiFilter
          );
        }

        setTasks(fetchedTasks);
      } else {
        setError(data.error || 'Failed to fetch tasks');
      }
    } catch (err: any) {
      setError(`Network error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [workspaceId, groupName, aiFilter]);

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'done':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'pending':
        return 'bg-gray-100 text-gray-800 dark:bg-card dark:text-foreground';
      case 'blocked':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'delegated':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-card dark:text-foreground';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-background rounded-lg shadow-xl max-w-4xl w-full max-h-[80vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b dark:border-border">
          <div>
            <h3 className="text-xl font-bold">
              Tasks in {groupName}
              {aiFilter && (
                <span className="ml-2 text-sm font-normal text-gray-500">
                  (Assigned to: {aiFilter})
                </span>
              )}
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              Workspace: {workspaceId} • {tasks.length} tasks
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={fetchTasks}
              disabled={loading}
              className="p-2 hover:bg-gray-100 dark:hover:bg-card rounded"
              title="Refresh"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-card rounded"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading && (
            <div className="text-center py-12">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-blue-600" />
              <p className="mt-2 text-gray-500">Loading tasks...</p>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-md">
              {error}
            </div>
          )}

          {!loading && !error && tasks.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p>No tasks found in this group</p>
              {aiFilter && <p className="text-sm mt-2">for AI: {aiFilter}</p>}
            </div>
          )}

          {!loading && !error && tasks.length > 0 && (
            <div className="space-y-3">
              {tasks.map((task) => (
                <div
                  key={task.id || task.task_id}
                  className="border dark:border-border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-card transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-semibold text-gray-900 dark:text-foreground">
                          {task.title}
                        </h4>
                        <span
                          className={`px-2 py-0.5 text-xs font-medium rounded ${getStatusColor(
                            task.status
                          )}`}
                        >
                          {task.status}
                        </span>
                        {task.priority && (
                          <span className="px-2 py-0.5 text-xs bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200 rounded">
                            {task.priority}
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                        {task.description}
                      </p>

                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span>
                          ID:{' '}
                          <code className="bg-gray-100 dark:bg-card px-1 py-0.5 rounded">
                            {task.id || task.task_id}
                          </code>
                        </span>
                        <span>
                          AI: <strong>{task.assigned_ai || task.assignedAI}</strong>
                        </span>
                        {task.ipc_task_id && (
                          <span className="text-blue-600 dark:text-blue-400">
                            🔗 IPC Linked
                          </span>
                        )}
                        {(task.created_at || task.createdAt) && (
                          <span>
                            Created:{' '}
                            {new Date((task.created_at || task.createdAt)! * 1000).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <a
                      href={`/task-master`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
                      title="Open in Task Master"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t dark:border-border p-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 rounded"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default TaskListModal;
