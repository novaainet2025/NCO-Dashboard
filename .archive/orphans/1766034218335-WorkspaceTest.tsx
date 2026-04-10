import { useState, useEffect } from 'react';
import { Plus, CheckCircle2, Circle, Clock, AlertCircle, Trash2, RefreshCw, Bot } from 'lucide-react';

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
      console.error('Error loading tasks:', error);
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
        setSyncMessage(`✅ ${data.synced}개의 AI 작업을 동기화했습니다`);
        await loadTasks(); // Reload tasks after sync
      }
    } catch (error) {
      console.error('Error syncing AI tasks:', error);
      setSyncMessage('❌ AI 작업 동기화 실패');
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
      console.error('Error adding task:', error);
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
      console.error('Error updating task:', error);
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
      console.error('Error updating progress:', error);
    }
  };

  const deleteTask = async (taskId: string) => {
    if (!confirm('이 Task를 삭제하시겠습니까?')) return;

    setTasks(tasks.filter(task => task.id !== taskId));

    try {
      await fetch(`/api/workspace/tasks/${taskId}`, {
        method: 'DELETE'
      });
    } catch (error) {
      console.error('Error deleting task:', error);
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
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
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
          <h2 className="text-3xl font-bold tracking-tight">Workspace Task</h2>
          <p className="text-muted-foreground mt-1">
            AI 작업 실행 결과 및 수동 작업 계획 통합 관리
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={syncAITasks}
            disabled={syncing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? '동기화 중...' : 'AI 작업 동기화'}</span>
          </button>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>수동 Task 추가</span>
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
          <div className="text-sm text-muted-foreground">전체 Task</div>
          <div className="text-2xl font-bold mt-1">{stats.total}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">대기중</div>
          <div className="text-2xl font-bold mt-1 text-gray-600">{stats.todo}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">진행중</div>
          <div className="text-2xl font-bold mt-1 text-blue-600">{stats.in_progress}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">완료</div>
          <div className="text-2xl font-bold mt-1 text-green-600">{stats.completed}</div>
        </div>

        <div className="bg-card border rounded-lg p-4">
          <div className="text-sm text-muted-foreground">차단됨</div>
          <div className="text-2xl font-bold mt-1 text-red-600">{stats.blocked}</div>
        </div>
      </div>

      {/* Add Task Form */}
      {showAddForm && (
        <div className="bg-card border rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">새 Task 추가</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">제목</label>
              <input
                type="text"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                placeholder="Task 제목을 입력하세요"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">설명</label>
              <textarea
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-md bg-background"
                rows={3}
                placeholder="Task 설명을 입력하세요"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">우선순위</label>
                <select
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as any })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option value="low">낮음</option>
                  <option value="medium">중간</option>
                  <option value="high">높음</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">담당자</label>
                <select
                  value={newTask.assignee}
                  onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                >
                  <option value="">선택 안함</option>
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
                <label className="block text-sm font-medium mb-1">태그 (쉼표로 구분)</label>
                <input
                  type="text"
                  value={newTask.tags}
                  onChange={(e) => setNewTask({ ...newTask, tags: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md bg-background"
                  placeholder="예: frontend, bug, urgent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">마감일</label>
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
                취소
              </button>
              <button
                onClick={addTask}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
              >
                추가
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-card border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">검색</label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background text-sm"
              placeholder="제목, 설명, 태그로 검색..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">상태 필터</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background text-sm"
            >
              <option value="all">전체</option>
              <option value="todo">대기중</option>
              <option value="in_progress">진행중</option>
              <option value="completed">완료</option>
              <option value="blocked">차단됨</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">우선순위 필터</label>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background text-sm"
            >
              <option value="all">전체</option>
              <option value="high">높음</option>
              <option value="medium">중간</option>
              <option value="low">낮음</option>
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
              필터 초기화
            </button>
          </div>
        </div>
      </div>

      {/* Task List */}
      <div className="bg-card border rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-semibold">
            Task 목록 ({filteredTasks.length}/{total})
          </h3>
          <div className="flex items-center gap-3">
            <label className="text-sm text-muted-foreground">정렬:</label>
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
              <option value="created_at_desc">최신순</option>
              <option value="created_at_asc">오래된순</option>
              <option value="updated_at_desc">최근 수정순</option>
              <option value="priority_desc">우선순위 높은순</option>
              <option value="progress_desc">진행률 높은순</option>
              <option value="progress_asc">진행률 낮은순</option>
            </select>

            <label className="text-sm text-muted-foreground">페이지당:</label>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1); // Reset to first page
              }}
              className="px-3 py-1 border rounded-md bg-background text-sm"
            >
              <option value={10}>10개</option>
              <option value={20}>20개</option>
              <option value={50}>50개</option>
              <option value={100}>100개</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {filteredTasks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Circle className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>{tasks.length === 0 ? '등록된 Task가 없습니다.' : '필터 조건에 맞는 Task가 없습니다.'}</p>
              <p className="text-sm mt-1">
                {tasks.length === 0 ? '새 Task를 추가하여 시작하세요.' : '다른 필터를 사용해보세요.'}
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
                              AI 자동 생성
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
                                  <span className="font-semibold text-green-800 dark:text-green-300 text-sm">✅ 실행 결과</span>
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
                                      {expandedResults.has(task.id) ? '접기' : '더보기'}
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
                                <span className="font-semibold text-red-800 dark:text-red-300 text-sm block mb-2">❌ 오류</span>
                                <div className="text-sm text-red-700 dark:text-red-400 whitespace-pre-wrap break-words">
                                  {task.ai_error}
                                </div>
                              </div>
                            )}
                            {task.duration_ms && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded px-2 py-1">
                                <span>⏱️ 소요 시간:</span>
                                <span className="font-medium">{(task.duration_ms / 1000).toFixed(1)}초</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(task.priority)}`}>
                          {task.priority === 'high' ? '높음' : task.priority === 'medium' ? '중간' : '낮음'}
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
                        <span className="text-xs text-muted-foreground">진행률</span>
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
                            : 'hover:bg-gray-100 dark:hover:bg-gray-800'
                        }`}
                      >
                        대기중
                      </button>
                      <button
                        onClick={() => updateTaskStatus(task.id, 'in_progress')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'in_progress'
                            ? 'bg-blue-200 dark:bg-blue-900 font-medium'
                            : 'hover:bg-blue-100 dark:hover:bg-blue-950'
                        }`}
                      >
                        진행중
                      </button>
                      <button
                        onClick={() => updateTaskStatus(task.id, 'completed')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'completed'
                            ? 'bg-green-200 dark:bg-green-900 font-medium'
                            : 'hover:bg-green-100 dark:hover:bg-green-950'
                        }`}
                      >
                        완료
                      </button>
                      <button
                        onClick={() => updateTaskStatus(task.id, 'blocked')}
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          task.status === 'blocked'
                            ? 'bg-red-200 dark:bg-red-900 font-medium'
                            : 'hover:bg-red-100 dark:hover:bg-red-950'
                        }`}
                      >
                        차단됨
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
                        <span>👤 담당: {task.assignee}</span>
                      )}
                      {task.due_date && (
                        <span className={
                          new Date(task.due_date) < new Date() && task.status !== 'completed'
                            ? 'text-red-600 font-medium'
                            : ''
                        }>
                          📅 마감: {new Date(task.due_date).toLocaleDateString('ko-KR')}
                        </span>
                      )}
                      <span>생성: {new Date(task.created_at).toLocaleDateString('ko-KR')}</span>
                      <span>수정: {new Date(task.updated_at).toLocaleDateString('ko-KR')}</span>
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
              페이지 {currentPage} / {totalPages} (전체 {total}개)
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                처음
              </button>
              <button
                onClick={() => setCurrentPage(p => p - 1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                이전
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
                다음
              </button>
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border rounded-md hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                마지막
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
