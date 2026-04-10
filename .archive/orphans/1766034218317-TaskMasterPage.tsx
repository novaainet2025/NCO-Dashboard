import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RefreshCw, Plus, Search, Filter, Folder, ChevronDown, ChevronUp } from 'lucide-react';
import TaskMasterStats from '../components/taskmaster/TaskMasterStats';
import TaskHierarchyView from '../components/taskmaster/TaskHierarchyView';
import TaskCard from '../components/taskmaster/TaskCard';
import { TaskDetailModal } from '../components/taskmaster/TaskDetailModal';
import { TaskDetailModalV2 } from '../components/taskmaster/TaskDetailModalV2';
import { CreateTaskModal } from '../components/taskmaster/CreateTaskModal';
import { AITestPanel } from '../components/taskmaster/AITestPanel';
import { useTranslation } from '@/lib/i18n';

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

export const TaskMasterPage: React.FC = () => {
  // i18n
  const { t } = useTranslation();

  const [stats, setStats] = useState<TaskMasterStats | null>(null);
  const [tasks, setTasks] = useState<TaskMasterTask[]>([]);
  const [loading, setLoading] = useState(true); // Start as loading to prevent flicker
  const [isRefreshing, setIsRefreshing] = useState(false); // Separate refresh indicator
  const [error, setError] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskMasterTask | null>(null);
  const [workspaces, setWorkspaces] = useState<Array<{ id: string, name: string }>>([]);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('pending');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [viewMode, setViewMode] = useState<'ipc-tasks' | 'daemon-tasks'>('ipc-tasks'); // New: view mode toggle
  const [showAITestPanel, setShowAITestPanel] = useState(false); // AI Test Panel toggle
  const isInitialMount = useRef(true);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch('/api/task-master/stats');
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  // Fetch workspaces
  const fetchWorkspaces = useCallback(async () => {
    try {
      const response = await fetch('/api/task-master/workspaces');
      const data = await response.json();
      if (data.success && data.workspaces) {
        setWorkspaces(data.workspaces);
      }
    } catch (err) {
      console.error('Failed to fetch workspaces:', err);
    }
  }, []);

  // Transform API response (snake_case -> camelCase)
  const transformTask = useCallback((task: any): TaskMasterTask => ({
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    assignedAI: task.assigned_ai || task.assignedAI || '',
    priority: task.priority || 'medium',
    createdAt: parseInt(task.created_at || task.createdAt || '0'),
    updatedAt: parseInt(task.updated_at || task.updatedAt || '0'),
    parentTaskId: task.parent_task_id || task.parentTaskId,
    subtasks: task.subtasks,
    delegationHistory: task.delegation_history || task.delegationHistory,
  }), []);

  // Fetch tasks by status and workspace
  const fetchTasks = useCallback(async (status: string, workspace: string = 'all', isInitial: boolean = false) => {
    // Only show loading spinner on initial load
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
      // Handle both array format (E2E compatible) and object format
      if (Array.isArray(data)) {
        setTasks(data.map(transformTask));
      } else if (data.success) {
        setTasks((data.tasks || []).map(transformTask));
      } else if (data.tasks) {
        setTasks(data.tasks.map(transformTask));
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
  }, [transformTask]);

  // Search tasks
  const searchTasks = useCallback(async (keyword: string) => {
    if (!keyword.trim()) {
      fetchTasks(selectedStatus);
      return;
    }

    setIsRefreshing(true); // Use isRefreshing instead of loading for search
    setError(null);
    try {
      const response = await fetch(`/api/task-master/search?q=${encodeURIComponent(keyword)}`);
      const data = await response.json();
      // Handle both array format and object format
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
  }, [fetchTasks, selectedStatus, transformTask]);

  // Delegate task
  const handleDelegate = useCallback(async (taskId: string, targetAI: string, reason: string) => {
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
  }, [fetchTasks, fetchStats, selectedStatus]);

  // Change task status
  const handleStatusChange = useCallback(async (taskId: string, newStatus: string, note: string = '') => {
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
  }, [fetchTasks, fetchStats, selectedStatus]);

  // NEW: Send task to NCO AI
  const handleSendToAI = useCallback(async (taskId: string, aiName: string) => {
    try {
      const response = await fetch(`/api/task-master/tasks/${taskId}/send-to-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiName }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`✅ Task sent to ${aiName}!\nIPC Task ID: ${data.ipcTaskId}\n\nThe AI is now processing your task.`);
        fetchTasks(selectedStatus);
        fetchStats();
      } else {
        setError(data.error || 'Failed to send task to AI');
        alert(`❌ Failed to send task: ${data.error}`);
      }
    } catch (err: any) {
      setError('Network error');
      alert(`❌ Network error: ${err.message}`);
    }
  }, [fetchTasks, fetchStats, selectedStatus]);

  // NEW: Check IPC task status
  const handleCheckIPCStatus = useCallback(async (taskId: string) => {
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

        // Auto-refresh tasks to get updated status
        fetchTasks(selectedStatus);
      } else {
        alert(`⚠️ ${data.error || 'Failed to check status'}`);
      }
    } catch (err: any) {
      alert(`❌ Network error: ${err.message}`);
    }
  }, [fetchTasks, selectedStatus]);

  // NEW: Copy IPC result back to Task Master
  const handleCopyIPCResult = useCallback(async (taskId: string) => {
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
        alert(`⚠️ ${data.error || 'Failed to copy result'}`);
      }
    } catch (err: any) {
      alert(`❌ Network error: ${err.message}`);
    }
  }, [fetchTasks, fetchStats, selectedStatus]);

  // Initial load
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      fetchStats();
      fetchWorkspaces();
      fetchTasks(selectedStatus, selectedWorkspace, true); // isInitial = true
    }
  }, [fetchStats, fetchWorkspaces, fetchTasks, selectedStatus, selectedWorkspace]);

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
  // }, [autoRefresh, selectedStatus, selectedWorkspace, searchKeyword, fetchStats, fetchTasks]);

  // Fetch when status or workspace filter changes
  useEffect(() => {
    // Skip initial mount (handled by initial load useEffect)
    if (isInitialMount.current) return;

    if (!searchKeyword) {
      fetchTasks(selectedStatus, selectedWorkspace);
    }
  }, [selectedStatus, selectedWorkspace, searchKeyword, fetchTasks]);

  // Build task hierarchy
  const buildTaskHierarchy = useCallback((tasks: TaskMasterTask[]) => {
    const rootTasks = tasks.filter(t => !t.parentTaskId);
    const taskMap = new Map(tasks.map(t => [t.id, t]));

    return rootTasks.map(task => ({
      ...task,
      children: (task.subtasks || [])
        .map(subtaskId => taskMap.get(subtaskId))
        .filter(Boolean) as TaskMasterTask[]
    }));
  }, []);

  const hierarchicalTasks = buildTaskHierarchy(tasks);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-3xl font-bold tracking-tight dark:text-foreground">{t('taskmaster.title')}</h2>
            <p className="text-muted-foreground mt-1">
              {t('taskmaster.aiCollaboration')}
            </p>
            {/* Data Source Tabs */}
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => setViewMode('ipc-tasks')}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${viewMode === 'ipc-tasks'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
              >
                {t('taskmaster.ipcTasks')}
              </button>
              <button
                onClick={() => setViewMode('daemon-tasks')}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${viewMode === 'daemon-tasks'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
              >
                {t('taskmaster.daemonTasks')}
              </button>
            </div>
          </div>
          {isRefreshing && (
            <RefreshCw className="w-5 h-5 animate-spin text-blue-600" />
          )}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAITestPanel(!showAITestPanel)}
            className={`flex items-center gap-2 px-4 py-2 border rounded-md font-medium transition-colors ${showAITestPanel
              ? 'bg-purple-50 dark:bg-purple-900/30 border-purple-500 text-purple-700 dark:text-purple-300'
              : 'hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            title="Toggle AI Communication Test Panel"
          >
            {showAITestPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {t('taskmaster.aiTest')}
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium transition-colors"
            title={t('taskmaster.createTask')}
          >
            <Plus className="w-4 h-4" />
            {t('taskmaster.createTask')}
          </button>
          <button
            onClick={() => {
              fetchStats();
              fetchTasks(selectedStatus);
            }}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
            title={t('taskmaster.manualRefresh')}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t('taskmaster.refresh')}
          </button>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-4 py-2 border rounded-md ${autoRefresh ? 'bg-blue-50 dark:bg-blue-900 text-blue-700 dark:text-blue-200' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}
            title={autoRefresh ? t('taskmaster.disableAutoRefresh') : t('taskmaster.enableAutoRefresh')}
          >
            {autoRefresh ? t('taskmaster.autoOn') : t('taskmaster.autoOff')}
          </button>
        </div>
      </div>

      {/* AI Test Panel (Collapsible) */}
      {showAITestPanel && <AITestPanel />}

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
                placeholder={t('taskmaster.searchPlaceholder')}
                className="w-full pl-10 pr-4 py-2 border rounded-md dark:bg-gray-800 dark:border-gray-700 dark:text-foreground"
              />
            </div>
          </div>
          <button
            onClick={() => searchTasks(searchKeyword)}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            {t('taskmaster.search')}
          </button>
          {searchKeyword && (
            <button
              onClick={() => {
                setSearchKeyword('');
                fetchTasks(selectedStatus);
              }}
              className="px-4 py-2 border rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {t('taskmaster.clear')}
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">{t('taskmaster.statusFilter')}</span>
          <div className="flex gap-2">
            {['pending', 'in-progress', 'delegated', 'done', 'blocked'].map(status => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-3 py-1 text-sm rounded-md ${selectedStatus === status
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
          <span className="text-sm font-medium text-gray-600 dark:text-gray-300">{t('taskmaster.workspace')}</span>
          <select
            value={selectedWorkspace}
            onChange={(e) => setSelectedWorkspace(e.target.value)}
            className="px-3 py-1 text-sm border rounded-md dark:bg-gray-800 dark:border-gray-700 dark:text-foreground"
          >
            <option value="all">{t('taskmaster.allWorkspaces')}</option>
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
          <p className="mt-2 text-muted-foreground">{t('taskmaster.loadingTasks')}</p>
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
              ? `${t('taskmaster.noTasksFoundFor')} "${searchKeyword}"`
              : t('taskmaster.noStatusTasks', { status: selectedStatus })}
          </p>
        </div>
      )}

      {/* Task Detail Modal V2 - New Features: Subtasks, Dependencies, Tags */}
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

export default TaskMasterPage;
