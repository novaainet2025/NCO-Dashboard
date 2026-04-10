import React, { useState, useEffect } from 'react';
import { RefreshCw, Plus, Search, Filter, Folder } from 'lucide-react';
import TaskMasterStats from '../../../components/taskmaster/TaskMasterStats';
import TaskHierarchyView from '../../../components/taskmaster/TaskHierarchyView';
import { TaskDetailModalV2 } from '../../../components/taskmaster/TaskDetailModalV2';
import { CreateTaskModal } from '../../../components/taskmaster/CreateTaskModal';

interface TaskMasterTask {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'delegated' | 'done' | 'blocked';
  assignedAI: string;
  priority: string;
  createdAt: number;
  updatedAt: number;
  parentTaskId?: string;
  subtasks?: string[];
  delegationHistory?: Array<{
    from: string;
    to: string;
    reason: string;
    timestamp: number;
  }>;
  // NCO task fields
  prompt?: string;
  response?: string;
  executionTime?: number;
}

interface TaskMasterStats {
  totalCreated: number;
  totalCompleted: number;
  totalDelegated: number;
  byStatus: {
    pending: number;
    inProgress: number;
    delegated: number;
    done: number;
    blocked: number;
  };
  byAI: {
    gemini: number;
    codex: number;
    ollama: number;
    'cursor-agent': number;
    'claude-code': number;
    copilot: number;
  };
}

export const ActiveTasksTab: React.FC = () => {
  const [stats, setStats] = useState<TaskMasterStats | null>(null);
  const [tasks, setTasks] = useState<TaskMasterTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskMasterTask | null>(null);
  const [workspaces, setWorkspaces] = useState<Array<{id: string, name: string}>>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Fetch stats from NCO API
  const fetchStats = async () => {
    try {
      const response = await fetch('/api/tasks?limit=500');
      const data = await response.json();

      if (data.success && data.tasks) {
        const allTasks = data.tasks;
        const byStatus = { pending: 0, inProgress: 0, delegated: 0, done: 0, blocked: 0 };
        const byAI: { [key: string]: number } = { gemini: 0, codex: 0, ollama: 0, 'cursor-agent': 0, 'claude-code': 0, copilot: 0 };

        allTasks.forEach((task: any) => {
          // Count by status
          if (task.status === 'completed') byStatus.done++;
          else if (task.status === 'failed') byStatus.blocked++;
          else if (task.status === 'running') byStatus.inProgress++;
          else byStatus.pending++;

          // Count by AI
          const ai = task.ai || 'unknown';
          if (byAI[ai] !== undefined) {
            byAI[ai]++;
          }
        });

        setStats({
          totalCreated: data.total || allTasks.length,
          totalCompleted: byStatus.done,
          totalDelegated: byStatus.delegated,
          byStatus,
          byAI: byAI as TaskMasterStats['byAI'],
        });
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
      // Set default empty stats on error
      setStats({
        totalCreated: 0,
        totalCompleted: 0,
        totalDelegated: 0,
        byStatus: { pending: 0, inProgress: 0, delegated: 0, done: 0, blocked: 0 },
        byAI: { gemini: 0, codex: 0, ollama: 0, 'cursor-agent': 0, 'claude-code': 0, copilot: 0 },
      });
    }
  };

  // Fetch workspaces - NCO-ONLY mode: Task Master API is not available
  const fetchWorkspaces = async () => {
    // NCO-ONLY mode: Return empty workspaces without making API call
    setWorkspaces([]);
  };

  // Transform NCO API response to TaskMasterTask format
  const transformTask = (task: any): TaskMasterTask => {
    // Map NCO status to TaskMaster status
    const mapStatus = (ncoStatus: string): TaskMasterTask['status'] => {
      switch (ncoStatus) {
        case 'completed': return 'done';
        case 'failed': return 'blocked';
        case 'running': return 'in-progress';
        case 'queued': return 'pending';
        default: return 'pending';
      }
    };

    return {
      id: task.id,
      title: task.prompt?.substring(0, 50) || task.title || 'No title',
      description: task.prompt || task.description || '',
      status: mapStatus(task.status),
      assignedAI: task.ai || task.assigned_ai || task.assignedAI || '',
      priority: task.priority || 'medium',
      createdAt: task.createdAt || parseInt(task.created_at || '0'),
      updatedAt: task.completedAt || task.createdAt || parseInt(task.updated_at || task.created_at || '0'),
      parentTaskId: task.parent_task_id || task.parentTaskId,
      subtasks: task.subtasks,
      delegationHistory: task.delegation_history || task.delegationHistory,
      prompt: task.prompt,
      response: task.response,
      executionTime: task.executionTime,
    };
  };

  // Fetch tasks from NCO API
  const fetchTasks = async (status: string, workspace: string = 'all', isInitial: boolean = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);

    try {
      // NCO API endpoint - fetch all tasks
      const response = await fetch('/api/tasks?limit=500');
      const data = await response.json();

      if (data.success && data.tasks) {
        // Transform and filter tasks by status
        let transformedTasks = data.tasks.map(transformTask);

        // Filter by status if not 'all'
        if (status !== 'all') {
          transformedTasks = transformedTasks.filter((t: TaskMasterTask) => t.status === status);
        }

        setTasks(transformedTasks);
      } else if (data.tasks) {
        // Direct array response
        let transformedTasks = data.tasks.map(transformTask);
        if (status !== 'all') {
          transformedTasks = transformedTasks.filter((t: TaskMasterTask) => t.status === status);
        }
        setTasks(transformedTasks);
      } else {
        setError(data.error || 'Failed to fetch tasks');
        setTasks([]);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setError('Network error while fetching tasks');
      setTasks([]);
    } finally {
      if (isInitial) {
        setLoading(false);
      } else {
        setIsRefreshing(false);
      }
    }
  };

  // Search tasks
  const searchTasks = async (keyword: string) => {
    if (!keyword.trim()) {
      fetchTasks(selectedStatus);
      return;
    }

    setIsRefreshing(true);
    setError(null);
    try {
      const response = await fetch(`/api/task-master/search?q=${encodeURIComponent(keyword)}`);
      const data = await response.json();
      if (Array.isArray(data)) {
        setTasks(data.map(transformTask));
      } else if (data.success) {
        setTasks((data.tasks || []).map(transformTask));
      } else if (data.tasks) {
        setTasks(data.tasks.map(transformTask));
      } else {
        setError(data.error || 'Search failed');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Delegate task
  const handleDelegate = async (taskId: string, targetAI: string, reason: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/delegate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetAI, reason }),
      });
      const data = await response.json();
      if (data.success) {
        fetchTasks(selectedStatus);
        fetchStats();
      } else {
        setError(data.error || 'Delegation failed');
      }
    } catch (err) {
      setError('Network error');
    }
  };

  // Change task status
  const handleStatusChange = async (taskId: string, newStatus: string, note: string = '') => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, note }),
      });
      const data = await response.json();
      if (data.success) {
        fetchTasks(selectedStatus);
        fetchStats();
      } else {
        setError(data.error || 'Status update failed');
      }
    } catch (err) {
      setError('Network error');
    }
  };

  // Send task to NCO AI
  const handleSendToAI = async (taskId: string, aiName: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/send-to-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiName }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`Task sent to ${aiName}!\nIPC Task ID: ${data.ipcTaskId}\n\nThe AI is now processing your task.`);
        fetchTasks(selectedStatus);
        fetchStats();
      } else {
        setError(data.error || 'Failed to send task to AI');
        alert(`Failed to send task: ${data.error}`);
      }
    } catch (err: any) {
      setError('Network error');
      alert(`Network error: ${err.message}`);
    }
  };

  // Check IPC task status
  const handleCheckIPCStatus = async (taskId: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/ipc-status`);
      const data = await response.json();
      if (data.success) {
        const ipcData = data.ipcData;
        const status = ipcData.status || 'unknown';
        const progress = ipcData.progress || 'N/A';

        let statusEmoji = '⏳';
        if (status === 'completed') statusEmoji = '✅';
        else if (status === 'failed') statusEmoji = '❌';
        else if (status === 'running') statusEmoji = '🔄';

        alert(`${statusEmoji} IPC Task Status\n\nTask ID: ${data.ipcTaskId}\nStatus: ${status}\nProgress: ${progress}\nAI: ${data.taskMasterData.assigned_ai}\n\nRefresh the page or click "Copy Result" when completed.`);

        fetchTasks(selectedStatus);
      } else {
        alert(`${data.error || 'Failed to check status'}`);
      }
    } catch (err: any) {
      alert(`Network error: ${err.message}`);
    }
  };

  // Copy IPC result back to Task Master
  const handleCopyIPCResult = async (taskId: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/copy-ipc-result`, {
        method: 'POST',
      });
      const data = await response.json();
      if (data.success) {
        const statusEmoji = data.tmStatus === 'done' ? '✅' : data.tmStatus === 'blocked' ? '❌' : '🔄';
        alert(`${statusEmoji} Result Copied!\n\nTask updated to: ${data.tmStatus}\nIPC Status: ${data.ipcStatus}\n\n${data.result ? `Result: ${data.result.substring(0, 200)}...` : 'No result available yet.'}`);
        fetchTasks(selectedStatus);
        fetchStats();
      } else {
        alert(`${data.error || 'Failed to copy result'}`);
      }
    } catch (err: any) {
      alert(`Network error: ${err.message}`);
    }
  };

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchWorkspaces();
    fetchTasks(selectedStatus, selectedWorkspace, true);
  }, []);

  // Fetch when status or workspace filter changes
  useEffect(() => {
    if (!searchKeyword) {
      fetchTasks(selectedStatus, selectedWorkspace);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStatus, selectedWorkspace, searchKeyword]);

  // Build task hierarchy
  const buildTaskHierarchy = (tasks: TaskMasterTask[]) => {
    const rootTasks = tasks.filter(t => !t.parentTaskId);
    const taskMap = new Map(tasks.map(t => [t.id, t]));

    return rootTasks.map(task => ({
      ...task,
      children: (task.subtasks || [])
        .map(subtaskId => taskMap.get(subtaskId))
        .filter(Boolean) as TaskMasterTask[]
    }));
  };

  const hierarchicalTasks = buildTaskHierarchy(tasks);

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {isRefreshing && (
            <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors"
            title="Create new task"
          >
            <Plus className="w-4 h-4" />
            Create Task
          </button>
          <button
            onClick={() => {
              fetchStats();
              fetchTasks(selectedStatus);
            }}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Manual refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Statistics */}
      {stats && <TaskMasterStats stats={stats} />}

      {/* Search & Filters */}
      <div className="bg-card rounded-lg border dark:border-border p-6">
        <div className="flex gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    searchTasks(searchKeyword);
                  }
                }}
                placeholder="Search tasks by keyword..."
                className="w-full pl-10 pr-4 py-2 border rounded-md dark:bg-gray-800 dark:border-gray-700 dark:text-foreground"
              />
            </div>
          </div>
          <button
            onClick={() => searchTasks(searchKeyword)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Search
          </button>
          {searchKeyword && (
            <button
              onClick={() => {
                setSearchKeyword('');
                fetchTasks(selectedStatus);
              }}
              className="px-4 py-2 border rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              Clear
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Status Filter:</span>
          <div className="flex gap-2">
            {['all', 'done', 'pending', 'in-progress', 'delegated', 'blocked'].map(status => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1 text-sm rounded-md ${
                  selectedStatus === status
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {/* Workspace Filter */}
        <div className="mt-4 flex items-center gap-2">
          <Folder className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">Workspace:</span>
          <select
            value={selectedWorkspace}
            onChange={(e) => setSelectedWorkspace(e.target.value)}
            className="px-3 py-1 text-sm border rounded-md dark:bg-gray-800 dark:border-gray-700 dark:text-foreground"
          >
            <option value="all">All Workspaces</option>
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-md dark:bg-red-900 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="text-center py-12">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="mt-2 text-muted-foreground">Loading tasks...</p>
        </div>
      )}

      {/* Task Hierarchy View */}
      {!loading && hierarchicalTasks.length > 0 && (
        <TaskHierarchyView
          tasks={hierarchicalTasks}
          onDelegate={handleDelegate}
          onStatusChange={handleStatusChange}
          onSendToAI={handleSendToAI}
          onCheckIPCStatus={handleCheckIPCStatus}
          onCopyIPCResult={handleCopyIPCResult}
          onClick={(task) => setSelectedTask(task)}
        />
      )}

      {/* Empty State */}
      {!loading && tasks.length === 0 && (
        <div className="bg-card rounded-lg border dark:border-border p-12 text-center">
          <p className="text-muted-foreground text-lg">
            {searchKeyword
              ? `No tasks found for "${searchKeyword}"`
              : `No ${selectedStatus} tasks found`}
          </p>
        </div>
      )}

      {/* Task Detail Modal V2 */}
      {selectedTask && (
        <TaskDetailModalV2
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onRefresh={() => {
            fetchStats();
            fetchTasks(selectedStatus, selectedWorkspace);
          }}
        />
      )}

      {/* Create Task Modal */}
      {showCreateModal && (
        <CreateTaskModal
          onClose={() => setShowCreateModal(false)}
          onTaskCreated={() => {
            fetchStats();
            fetchTasks(selectedStatus, selectedWorkspace);
          }}
        />
      )}
    </div>
  );
};

export default ActiveTasksTab;
