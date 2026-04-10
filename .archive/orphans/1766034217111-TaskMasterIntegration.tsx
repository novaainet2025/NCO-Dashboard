import React, { useState, useEffect } from 'react';
import { Plus, RefreshCw, Search, Filter, Folder, Send, Expand, Tag, Link2, Trash2, Edit2, Check, X } from 'lucide-react';
import { CreateTaskModal } from '../taskmaster/CreateTaskModal';
import { TaskDetailModalV2 } from '../taskmaster/TaskDetailModalV2';

interface TaskMasterTask {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in-progress' | 'delegated' | 'done' | 'blocked';
  assignedAI: string;
  priority: string;
  createdAt: number;
  updatedAt: number;
  workspace?: string;
  group?: string;
  ipc_task_id?: string;
  ai_thoughts?: string;
  ai_opinions?: string;
  reasoning?: string;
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
    [key: string]: number;
  };
}

export const TaskMasterIntegration: React.FC = () => {
  const [stats, setStats] = useState<TaskMasterStats | null>(null);
  const [tasks, setTasks] = useState<TaskMasterTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskMasterTask | null>(null);
  const [workspaces, setWorkspaces] = useState<Array<{id: string, name: string}>>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('pending');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Fetch stats
  const fetchStats = async () => {
    try {
      const response = await fetch('/api/task-master/stats');
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  // Fetch workspaces
  const fetchWorkspaces = async () => {
    try {
      const response = await fetch('/api/task-master/workspaces');
      const data = await response.json();
      if (data.success && data.workspaces) {
        setWorkspaces(data.workspaces);
      }
    } catch (err) {
      console.error('Failed to fetch workspaces:', err);
    }
  };

  // Fetch tasks
  const fetchTasks = async (status: string, workspace: string = 'all', isInitial: boolean = false) => {
    if (isInitial) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setError(null);
    try {
      let url = `/api/task-master/tasks?status=${status}`;
      if (workspace !== 'all') {
        url += `&workspace=${workspace}`;
      }
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setTasks(data.tasks);
      } else {
        setError(data.error || 'Failed to fetch tasks');
      }
    } catch (err) {
      setError('Network error');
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
      if (data.success) {
        setTasks(data.tasks);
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

  // Send task to AI
  const handleSendToAI = async (taskId: string, aiName: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/send-to-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiName }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`✅ Task sent to ${aiName}!\nIPC Task ID: ${data.ipcTaskId}`);
        fetchTasks(selectedStatus);
        fetchStats();
      } else {
        setError(data.error || 'Failed to send task to AI');
      }
    } catch (err: any) {
      setError('Network error');
    }
  };

  // Expand task
  const handleExpand = async (taskId: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/expand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ num_subtasks: 5, ai_model: 'gemini' }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`✅ Task expanded into ${data.subtasksCreated || 0} subtasks`);
        fetchTasks(selectedStatus);
      } else {
        setError(data.error || 'Failed to expand task');
      }
    } catch (err: any) {
      setError('Network error');
    }
  };

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchWorkspaces();
    fetchTasks(selectedStatus, selectedWorkspace, true);
  }, []);

  // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
  // useEffect(() => {
  //   if (!autoRefresh) return;
  //   const interval = setInterval(() => {
  //     fetchStats();
  //     if (!searchKeyword) {
  //       fetchTasks(selectedStatus, selectedWorkspace);
  //     }
  //   }, 5000);
  //   return () => clearInterval(interval);
  // }, [autoRefresh, selectedStatus, selectedWorkspace, searchKeyword]);

  // Fetch when filters change
  useEffect(() => {
    if (!searchKeyword) {
      fetchTasks(selectedStatus, selectedWorkspace);
    }
  }, [selectedStatus, selectedWorkspace]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">Task Master</h2>
            <p className="text-muted-foreground mt-1">
              AI Collaboration Task Management & Delegation
            </p>
          </div>
          {isRefreshing && (
            <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors"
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
            className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-4 py-2 border rounded-md ${autoRefresh ? 'bg-blue-50 dark:bg-blue-900 text-blue-700 dark:text-blue-200' : ''}`}
          >
            {autoRefresh ? 'Auto: ON' : 'Auto: OFF'}
          </button>
        </div>
      </div>

      {/* Statistics */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-card rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">Total Created</div>
            <div className="text-2xl font-bold">{stats.totalCreated}</div>
          </div>
          <div className="bg-card rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">Completed</div>
            <div className="text-2xl font-bold text-green-600">{stats.totalCompleted}</div>
          </div>
          <div className="bg-card rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">Delegated</div>
            <div className="text-2xl font-bold text-blue-600">{stats.totalDelegated}</div>
          </div>
          <div className="bg-card rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">Pending</div>
            <div className="text-2xl font-bold text-yellow-600">{stats.byStatus.pending}</div>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-card rounded-lg border p-6">
        <div className="flex gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    searchTasks(searchKeyword);
                  }
                }}
                placeholder="Search tasks..."
                className="w-full pl-10 pr-4 py-2 border rounded-md bg-background"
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
              className="px-4 py-2 border rounded-md hover:bg-muted"
            >
              Clear
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Status:</span>
            {['pending', 'in-progress', 'delegated', 'done', 'blocked'].map(status => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1 text-sm rounded-md ${
                  selectedStatus === status
                    ? 'bg-blue-600 text-white'
                    : 'bg-muted hover:bg-muted/80'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">Workspace:</span>
            <select
              value={selectedWorkspace}
              onChange={(e) => setSelectedWorkspace(e.target.value)}
              className="px-3 py-1 text-sm border rounded-md bg-background"
            >
              <option value="all">All</option>
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>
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

      {/* Task List */}
      {!loading && tasks.length > 0 && (
        <div className="bg-card rounded-lg border">
          <div className="divide-y">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="p-4 hover:bg-muted transition-colors cursor-pointer"
                onClick={() => setSelectedTask(task)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-lg">{task.title}</h3>
                      <span className={`px-2 py-1 text-xs rounded ${
                        task.status === 'done' ? 'bg-green-100 text-green-800' :
                        task.status === 'in-progress' ? 'bg-blue-100 text-blue-800' :
                        task.status === 'blocked' ? 'bg-red-100 text-red-800' :
                        'bg-muted text-muted-foreground'
                      }`}>
                        {task.status}
                      </span>
                      {task.ai_thoughts && (
                        <span className="px-2 py-1 text-xs bg-purple-100 text-purple-800 rounded" title="AI has thoughts">
                          💭 AI Thoughts
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">{task.description}</p>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span>🤖 {task.assignedAI}</span>
                      {task.workspace && <span>📁 {task.workspace}</span>}
                      <span>Priority: {task.priority}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSendToAI(task.id, task.assignedAI);
                      }}
                      className="p-2 hover:bg-blue-100 dark:hover:bg-blue-900 rounded"
                      title="Send to AI"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExpand(task.id);
                      }}
                      className="p-2 hover:bg-green-100 dark:hover:bg-green-900 rounded"
                      title="Expand task"
                    >
                      <Expand className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && tasks.length === 0 && (
        <div className="bg-card rounded-lg border p-12 text-center">
          <p className="text-muted-foreground text-lg">
            {searchKeyword ? `No tasks found for "${searchKeyword}"` : `No ${selectedStatus} tasks found`}
          </p>
        </div>
      )}

      {/* Task Detail Modal */}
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
