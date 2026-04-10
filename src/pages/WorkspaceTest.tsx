import { AlertCircle, Bot, CheckCircle2, Circle, Clock, Plus, RefreshCw, Tags, Trash2 } from 'lucide-react';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';

import { componentLogger } from '@/lib/logger';
interface TaskPlan {
  id: string;
  title: string;
  description: string;
  status: 'todo' | 'in_progress' | 'completed' | 'blocked';
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  updated_at: string;
  progress: number;
  assignee?: string;
  notes: string[];
  tags?: string[];
  due_date?: string;
  subtasks?: { id: string; title: string; completed: boolean }[];
  // AI task integration fields
  source?: 'manual' | 'ai-task';
  ai_task_id?: string;
  ai_status?: string;
  ai_result?: string;
  ai_error?: string;
  duration_ms?: number;
}

export function WorkspaceTest() {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<TaskPlan[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedResults, setExpandedResults] = useState<Set<string>>(new Set());
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
    assignee: '',
    tags: '',
    due_date: ''
  });

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    loadTasks();
  }, [currentPage, pageSize, sortBy, sortOrder]);

  useEffect(() => {
    syncAITasks(); // Auto-sync on mount
  }, []);

  const loadTasks = async () => {
    try {
      const params = new URLSearchParams({
        workspace_id: 'nco',
        page: currentPage.toString(),
        limit: pageSize.toString(),
        sort_by: sortBy,
        sort_order: sortOrder
      });

      const response = await fetch(`/api/workspace/tasks?${params}`);
      if (response.ok) {
        const data = await response.json();
        // Parse JSON fields that come as strings from Redis
        const parsedTasks = (data.tasks || []).map((task: any) => ({
          ...task,
          notes: typeof task.notes === 'string' ? JSON.parse(task.notes) : (task.notes || []),
          tags: typeof task.tags === 'string' ? JSON.parse(task.tags) : (task.tags || []),
        }));
        setTasks(parsedTasks);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch (error) {
      componentLogger.error('Error loading tasks:', error);
    }
  };

  const syncAITasks = async () => {
    setSyncing(true);
    setSyncMessage('');
    try {
      const response = await fetch('/api/workspace/tasks/sync-ai-tasks?workspace_id=nco', {
        method: 'POST'
      });
      if (response.ok) {
        const data = await response.json();
        setSyncMessage(`✅ ${data.synced}${t('workspace.test.syncSuccess')}`);
        await loadTasks(); // Reload tasks after sync
      }
    } catch (error) {
      componentLogger.error('Error syncing AI tasks:', error);
      setSyncMessage(`❌ ${t('workspace.test.syncFailed')}`);
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncMessage(''), 3000);
    }
  };

  const addTask = async () => {
    if (!newTask.title.trim()) return;

    const task: TaskPlan = {
      id: `task_${Date.now()}`,
      title: newTask.title,
      description: newTask.description,
      priority: newTask.priority,
      assignee: newTask.assignee,
      status: 'todo',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      progress: 0,
      notes: [],
      tags: newTask.tags ? newTask.tags.split(',').map(t => t.trim()).filter(t => t) : [],
      due_date: newTask.due_date || undefined,
      subtasks: []
    };

    try {
      const response = await fetch('/api/workspace/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(task)
      });

      if (response.ok) {
        setTasks([...tasks, task]);
        setNewTask({ title: '', description: '', priority: 'medium', assignee: '', tags: '', due_date: '' });
        setShowAddForm(false);
      }
    } catch (error) {
      componentLogger.error('Error adding task:', error);
    }
  };

  const updateTaskStatus = async (taskId: string, status: TaskPlan['status']) => {
    const updatedTasks = tasks.map(task =>
      task.id === taskId
        ? { ...task, status, updated_at: new Date().toISOString() }
        : task
    );
    setTasks(updatedTasks);

    try {
      await fetch(`/api/workspace/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
    } catch (error) {
      componentLogger.error('Error updating task:', error);
    }
  };

  const updateTaskProgress = async (taskId: string, progress: number) => {
    const updatedTasks = tasks.map(task =>
      task.id === taskId
        ? { ...task, progress, updated_at: new Date().toISOString() }
        : task
    );
    setTasks(updatedTasks);

    try {
      await fetch(`/api/workspace/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress })
      });
    } catch (error) {
      componentLogger.error('Error updating progress:', error);
    }
  };

  const deleteTask = async (taskId: string) => {
    if (!confirm(t('workspace.test.deleteConfirm'))) return;

    setTasks(tasks.filter(task => task.id !== taskId));

    try {
      await fetch(`/api/workspace/tasks/${taskId}`, {
        method: 'DELETE'
      });
    } catch (error) {
      componentLogger.error('Error deleting task:', error);
    }
  };

  const getStatusIcon = (status: TaskPlan['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'in_progress':
        return <Clock className="h-5 w-5 text-blue-500" />;
      case 'blocked':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Circle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getPriorityColor = (priority: TaskPlan['priority']) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'low':
        return 'bg-gray-100 text-gray-800 dark:bg-card dark:text-foreground';
    }
  };

  // Note: Filtering is now done server-side, so filteredTasks is just tasks
  const filteredTasks = tasks;

  const stats = {
    total,  // Use total from API response (all tasks count)
    todo: tasks.filter(t => t.status === 'todo').length,  // Current page only
    in_progress: tasks.filter(t => t.status === 'in_progress').length,
    completed: tasks.filter(t => t.status === 'completed').length,
    blocked: tasks.filter(t => t.status === 'blocked').length
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">{t('workspace.test.title')}</h2>
          <p className="text-muted-foreground mt-1">
            {t('workspace.test.subtitle')}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={syncAITasks}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? t('workspace.test.syncing') : t('workspace.test.syncButton')}</span>
          </button>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{t('workspace.test.addManualTask')}</span>
          </button>
        </div>
      </div>

      {/* Sync Message */}
      {syncMessage && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-sm text-foreground">
          {syncMessage}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">{t('workspace.test.stats.total')}</div>
          <div className="text-2xl font-bold mt-1">{stats.total}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">{t('workspace.test.stats.todo')}</div>
          <div className="text-2xl font-bold mt-1 text-gray-600">{stats.todo}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">{t('workspace.test.stats.inProgress')}</div>
          <div className="text-2xl font-bold mt-1 text-blue-600">{stats.in_progress}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">{t('workspace.test.stats.completed')}</div>
          <div className="text-2xl font-bold mt-1 text-green-600">{stats.completed}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">{t('workspace.test.stats.blocked')}</div>
          <div className="text-2xl font-bold mt-1 text-red-600">{stats.blocked}</div>
        </div>
      </div>

      {/* Add Task Form */}
      {showAddForm && (
        <div className="bg-card border rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">{t('workspace.test.form.title')}</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">{t('workspace.test.form.taskTitle')}</label>
              <input
                type="text"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                placeholder={t('workspace.test.form.taskTitlePlaceholder')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">{t('workspace.test.form.description')}</label>
              <textarea
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                rows={3}
                placeholder={t('workspace.test.form.descriptionPlaceholder')}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">{t('workspace.test.form.priority')}</label>
                <select
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as any })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option value="low">{t('workspace.test.priority.low')}</option>
                  <option value="medium">{t('workspace.test.priority.medium')}</option>
                  <option value="high">{t('workspace.test.priority.high')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t('workspace.test.form.assignee')}</label>
                <select
                  value={newTask.assignee}
                  onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option value="">{t('workspace.test.form.noAssignee')}</option>
                  <option value="gemini">Gemini</option>
                  <option value="codex">Codex</option>
                  <option value="ollama">Ollama</option>
                  <option value="claude">Claude Code</option>
                  <option value="human">Human</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">{t('workspace.test.form.tags')}</label>
                <input
                  type="text"
                  value={newTask.tags}
                  onChange={(e) => setNewTask({ ...newTask, tags: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  placeholder={t('workspace.test.form.tagsPlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">{t('workspace.test.form.dueDate')}</label>
                <input
                  type="date"
                  value={newTask.due_date}
                  onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowAddForm(false)}
                className="px-4 py-2 border rounded-md hover:bg-muted transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={addTask}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
              >
                {t('workspace.test.form.add')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-card border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t('common.search')}</label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background text-sm"
              placeholder={t('workspace.test.filter.searchPlaceholder')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('workspace.test.filter.status')}</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background text-sm"
            >
              <option value="all">{t('common.all')}</option>
              <option value="todo">{t('workspace.test.status.todo')}</option>
              <option value="in_progress">{t('workspace.test.status.inProgress')}</option>
              <option value="completed">{t('workspace.test.status.completed')}</option>
              <option value="blocked">{t('workspace.test.status.blocked')}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('workspace.test.filter.priority')}</label>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background text-sm"
            >
              <option value="all">{t('common.all')}</option>
              <option value="high">{t('workspace.test.priority.high')}</option>
              <option value="medium">{t('workspace.test.priority.medium')}</option>
              <option value="low">{t('workspace.test.priority.low')}</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setSearchQuery('');
                setFilterStatus('all');
                setFilterPriority('all');
              }}
              className="w-full px-3 py-2 border rounded-md hover:bg-muted transition-colors text-sm"
            >
              {t('workspace.test.filter.reset')}
            </button>
          </div>
        </div>
      </div>

      {/* Task List */}
      <div className="bg-card border rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-semibold">
            {t('workspace.test.list.title')} ({filteredTasks.length}/{total})
          </h3>
          <div className="flex items-center gap-3">
            <label className="text-sm text-muted-foreground">{t('workspace.test.list.sortBy')}:</label>
            <select
              value={`${sortBy}_${sortOrder}`}
              onChange={(e) => {
                const [newSortBy, newSortOrder] = e.target.value.split('_');
                setSortBy(newSortBy);
                setSortOrder(newSortOrder as 'asc' | 'desc');
                setCurrentPage(1);
              }}
              className="px-3 py-1 border rounded-md bg-background text-sm"
            >
              <option value="created_at_desc">{t('workspace.test.list.sort.newest')}</option>
              <option value="created_at_asc">{t('workspace.test.list.sort.oldest')}</option>
              <option value="updated_at_desc">{t('workspace.test.list.sort.recentlyUpdated')}</option>
              <option value="priority_desc">{t('workspace.test.list.sort.highPriority')}</option>
              <option value="progress_desc">{t('workspace.test.list.sort.highProgress')}</option>
              <option value="progress_asc">{t('workspace.test.list.sort.lowProgress')}</option>
            </select>

            <label className="text-sm text-muted-foreground">{t('workspace.test.list.perPage')}:</label>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1); // Reset to first page
              }}
              className="px-3 py-1 border rounded-md bg-background text-sm"
            >
              <option value={10}>{t('workspace.test.list.items', { count: 10 })}</option>
              <option value={20}>{t('workspace.test.list.items', { count: 20 })}</option>
              <option value={50}>{t('workspace.test.list.items', { count: 50 })}</option>
              <option value={100}>{t('workspace.test.list.items', { count: 100 })}</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {filteredTasks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Circle className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>{tasks.length === 0 ? t('workspace.test.list.noTasks') : t('workspace.test.list.noFilteredTasks')}</p>
              <p className="text-sm mt-1">
                {tasks.length === 0 ? t('workspace.test.list.addTaskHint') : t('workspace.test.list.tryDifferentFilter')}
              </p>
            </div>
          ) : (
            filteredTasks.map(task => (
              <div
                key={task.id}
                className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  {/* Status Icon */}
                  <div className="mt-0.5">
                    {getStatusIcon(task.status)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-foreground">{task.title}</h4>
                          {task.source === 'ai-task' && (
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded">
                              <Bot className="h-3 w-3" />
                              {t('workspace.test.task.aiGenerated')}
                            </span>
                          )}
                        </div>
                        {task.description && (
                          <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">
                            {task.description}
                          </p>
                        )}
                        {/* Show AI execution result/error */}
                        {task.source === 'ai-task' && (
                          <div className="mt-3 space-y-2">
                            {task.ai_result && (
                              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                                <div className="flex items-center justify-between mb-2">
                                  <span className="font-semibold text-green-800 dark:text-green-300 text-sm">✅ {t('workspace.test.task.result')}</span>
                                  {task.ai_result.length > 300 && (
                                    <button
                                      onClick={() => {
                                        const newExpanded = new Set(expandedResults);
                                        if (newExpanded.has(task.id)) {
                                          newExpanded.delete(task.id);
                                        } else {
                                          newExpanded.add(task.id);
                                        }
                                        setExpandedResults(newExpanded);
                                      }}
                                      className="text-xs px-2 py-1 bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200 rounded hover:bg-green-200 dark:hover:bg-green-700 transition-colors"
                                    >
                                      {expandedResults.has(task.id) ? t('workspace.test.task.collapse') : t('workspace.test.task.expand')}
                                    </button>
                                  )}
                                </div>
                                <div className="text-sm text-green-700 dark:text-green-400 whitespace-pre-wrap break-words overflow-hidden">
                                  {expandedResults.has(task.id) || task.ai_result.length <= 300
                                    ? task.ai_result
                                    : `${task.ai_result.substring(0, 300)}...`}
                                </div>
                              </div>
                            )}
                            {task.ai_error && (
                              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
                                <span className="font-semibold text-red-800 dark:text-red-300 text-sm block mb-2">❌ {t('workspace.test.task.error')}</span>
                                <div className="text-sm text-red-700 dark:text-red-400 whitespace-pre-wrap break-words">
                                  {task.ai_error}
                                </div>
                              </div>
                            )}
                            {task.duration_ms && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1">
                                <span>⏱️ {t('workspace.test.task.duration')}:</span>
                                <span className="font-medium">{(task.duration_ms / 1000).toFixed(1)}{t('workspace.test.task.seconds')}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(task.priority)}`}>
                          {task.priority === 'high' ? t('workspace.test.priority.high') : task.priority === 'medium' ? t('workspace.test.priority.medium') : t('workspace.test.priority.low')}
                        </span>

                        <button
                          onClick={() => deleteTask(task.id)}
                          className="p-1 hover:bg-destructive/10 text-destructive rounded transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs text-muted-foreground">{t('workspace.test.task.progress')}</span>
                        <span className="text-xs font-medium">{task.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={task.progress}
                        onChange={(e) => updateTaskProgress(task.id, parseInt(e.target.value))}
                        className="w-full mt-2"
                      />
                    </div>

                    {/* Status Buttons */}
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => updateTaskStatus(task.id, 'todo')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'todo'
                            ? 'bg-gray-200 dark:bg-gray-700 font-medium'
                            : 'hover:bg-gray-100 dark:hover:bg-card'
                        }`}
                      >
                        {t('workspace.test.status.todo')}
                      </button>
                      <button
                        onClick={() => updateTaskStatus(task.id, 'in_progress')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'in_progress'
                            ? 'bg-blue-200 dark:bg-blue-900 font-medium'
                            : 'hover:bg-blue-100 dark:hover:bg-blue-950'
                        }`}
                      >
                        {t('workspace.test.status.inProgress')}
                      </button>
                      <button
                        onClick={() => updateTaskStatus(task.id, 'completed')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'completed'
                            ? 'bg-green-200 dark:bg-green-900 font-medium'
                            : 'hover:bg-green-100 dark:hover:bg-green-950'
                        }`}
                      >
                        {t('workspace.test.status.completed')}
                      </button>
                      <button
                        onClick={() => updateTaskStatus(task.id, 'blocked')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'blocked'
                            ? 'bg-red-200 dark:bg-red-900 font-medium'
                            : 'hover:bg-red-100 dark:hover:bg-red-950'
                        }`}
                      >
                        {t('workspace.test.status.blocked')}
                      </button>
                    </div>

                    {/* Tags */}
                    {task.tags && task.tags.length > 0 && (
                      <div className="flex gap-2 mt-3 flex-wrap">
                        {task.tags.map((tag, idx) => (
                          <span
                            key={idx}
                            className="text-xs px-2 py-0.5 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Metadata */}
                    <div className="flex gap-4 mt-3 text-xs text-muted-foreground flex-wrap">
                      {task.assignee && (
                        <span>👤 {t('workspace.test.task.assignee')}: {task.assignee}</span>
                      )}
                      {task.due_date && (
                        <span className={
                          new Date(task.due_date) < new Date() && task.status !== 'completed'
                            ? 'text-red-600 font-medium'
                            : ''
                        }>
                          📅 {t('workspace.test.task.dueDate')}: {new Date(task.due_date).toLocaleDateString('ko-KR')}
                        </span>
                      )}
                      <span>{t('workspace.test.task.created')}: {new Date(task.created_at).toLocaleDateString('ko-KR')}</span>
                      <span>{t('workspace.test.task.updated')}: {new Date(task.updated_at).toLocaleDateString('ko-KR')}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-4 border-t">
            <div className="text-sm text-muted-foreground">
              {t('workspace.test.pagination.info', { current: currentPage, total: totalPages, count: total })}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {t('workspace.test.pagination.first')}
              </button>
              <button
                onClick={() => setCurrentPage(p => p - 1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {t('workspace.test.pagination.previous')}
              </button>

              <div className="flex items-center gap-1">
                {/* Show page numbers */}
                {[...Array(totalPages)].map((_, i) => {
                  const page = i + 1;
                  // Show first 2, last 2, current, and adjacent pages
                  if (
                    page === 1 ||
                    page === 2 ||
                    page === totalPages ||
                    page === totalPages - 1 ||
                    page === currentPage ||
                    page === currentPage - 1 ||
                    page === currentPage + 1
                  ) {
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`min-w-[2rem] px-2 py-1 border rounded-md transition-colors text-sm ${
                          currentPage === page
                            ? 'bg-primary text-primary-foreground font-medium'
                            : 'hover:bg-muted'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  } else if (page === 3 && currentPage > 5) {
                    return <span key={page} className="px-1 text-muted-foreground">...</span>;
                  } else if (page === totalPages - 2 && currentPage < totalPages - 4) {
                    return <span key={page} className="px-1 text-muted-foreground">...</span>;
                  }
                  return null;
                })}
              </div>

              <button
                onClick={() => setCurrentPage(p => p + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {t('workspace.test.pagination.next')}
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {t('workspace.test.pagination.last')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
