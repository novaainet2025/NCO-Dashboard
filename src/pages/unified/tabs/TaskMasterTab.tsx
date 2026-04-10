import { AlertTriangle, Archive, ArrowLeft, BarChart3, Check, CheckCircle, Clock, Delete, FileOutput, FileText, Filter, FolderKanban, List, Loader2, Logs, Maximize2, Minimize2, PauseCircle, PlayCircle, RefreshCw, RotateCcw, Section as SectionIcon, Settings, Trash2, View, X, XCircle } from 'lucide-react';

import React, { useState, useCallback, useMemo, Suspense, lazy, useEffect } from 'react';
import type {
  TaskMasterProject,
  TaskMasterTask,
  AIMetrics,
  TimelineEvent,
  IssueLog,
  DelegationRule,
} from '@/types/task-master';
import { AI_PROVIDERS } from '@/lib/nco-core';
import { circuitBreakerManager, CircuitState } from '@/lib/governance/circuit-breaker';

// Lazy load components
const TaskMasterDocViewer = lazy(
  () => import('@/components/task-management/components/TaskMasterDocViewer')
);
const AIDistributionChart = lazy(
  () => import('@/components/task-management/dashboards/AIDistributionChart')
);
const TaskProgressTimeline = lazy(
  () => import('@/components/task-management/components/TaskProgressTimeline')
);
const AutoDelegationSettings = lazy(
  () => import('@/components/task-management/components/AutoDelegationSettings')
);
const IssueLogPanel = lazy(() => import('@/components/task-management/components/IssueLogPanel'));
const ReportGenerator = lazy(() => import('@/components/task-management/utilities/ReportGenerator'));
const TaskMasterProjectList = lazy(
  () => import('@/components/task-management/components/TaskMasterProjectList')
);
const CreateProjectModal = lazy(
  () => import('@/components/task-management/modals/CreateProjectModal')
);

// Loading skeleton
const PanelSkeleton: React.FC<{ height?: string }> = ({ height = 'h-48' }) => (
  <div className={`${height} animate-pulse bg-muted rounded-lg`} />
);

// Section wrapper
const Section: React.FC<{
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  action?: React.ReactNode;
}> = ({
  title,
  icon,
  children,
  className = '',
  collapsible = false,
  defaultCollapsed = false,
  action,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  return (
    <section className={`bg-card rounded-lg border dark:border-border shadow-sm ${className}`}>
      <div
        className={`p-4 border-b dark:border-border flex items-center justify-between ${collapsible ? 'cursor-pointer hover:bg-muted/50' : ''}`}
        onClick={collapsible ? () => setIsCollapsed(!isCollapsed) : undefined}
      >
        <h3 className="font-semibold flex items-center gap-2 text-foreground">
          {icon}
          {title}
        </h3>
        <div className="flex items-center gap-2">
          {action}
          {collapsible && (
            <button className="p-1 hover:bg-muted rounded">
              {isCollapsed ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
      {!isCollapsed && <div className="p-4">{children}</div>}
    </section>
  );
};

// Task Detail Modal with Retry, Analysis, and Approval features
const TaskDetailModal: React.FC<{
  task: TaskMasterTask | null;
  onClose: () => void;
  onRetry?: (taskId: string, ai?: string) => void;
  onAnalyze?: (taskId: string) => void;
  onApprove?: (taskId: string, status: 'approved' | 'rejected') => void;
}> = ({ task, onClose, onRetry, onAnalyze, onApprove }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [taskHistory, setTaskHistory] = useState<any>(null);
  const [selectedAI, setSelectedAI] = useState<string>('');
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retrySuccess, setRetrySuccess] = useState<string | null>(null);

  // Load task history on mount
  useEffect(() => {
    if (task) {
      fetch(`/api/task-master/tasks/${task.id}/history`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setTaskHistory(data);
          }
        })
        .catch(e => componentLogger.error('Task update failed', e));
    }
  }, [task]);

  if (!task) return null;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'running':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-5 h-5 text-yellow-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'failed':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      case 'running':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      default:
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    }
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const res = await fetch(`/api/task-master/tasks/${task.id}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ai: selectedAI || 'gemini' }),
      });
      const data = await res.json();
      if (data.success) {
        setAnalysis(data.analysis);
      }
    } catch (e) {
      componentLogger.error('Analysis failed:', e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRetry = async () => {
    setIsRetrying(true);
    setRetryError(null);
    setRetrySuccess(null);
    try {
      const res = await fetch(`/api/task-master/tasks/${task.id}/retry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai: selectedAI || undefined,
          reason: 'Manual retry from UI',
        }),
      });
      const data = await res.json();
      componentLogger.info('[TaskMaster] Retry response:', data);

      if (data.success) {
        setRetrySuccess(
          `재시도 성공! 새 Task: ${data.newTask?.taskId || data.newTask?.id || 'created'}`
        );
        // Refresh history
        const historyRes = await fetch(`/api/task-master/tasks/${task.id}/history`);
        const historyData = await historyRes.json();
        if (historyData.success) {
          setTaskHistory(historyData);
        }
        // Call parent callback to refresh data and close modal
        if (onRetry) {
          setTimeout(() => onRetry(task.id, selectedAI), 1500);
        }
      } else {
        setRetryError(data.error || '재시도 실패');
      }
    } catch (e) {
      componentLogger.error('Retry failed:', e);
      setRetryError(`재시도 오류: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setIsRetrying(false);
    }
  };

  const handleApprove = async (status: 'approved' | 'rejected') => {
    try {
      await fetch(`/api/task-master/tasks/${task.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'result',
          status,
          reviewedBy: 'user',
        }),
      });
      if (onApprove) onApprove(task.id, status);
    } catch (e) {
      componentLogger.error('Approval failed:', e);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-card border rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b flex items-center justify-between bg-muted/50">
          <div className="flex items-center gap-3">
            {getStatusIcon(task.status)}
            <div>
              <h2 className="text-lg font-semibold">{task.title}</h2>
              <p className="text-sm text-muted-foreground">ID: {task.id.slice(0, 8)}...</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Status</p>
              <span
                className={`inline-block mt-1 px-2 py-1 rounded text-xs font-medium ${getStatusColor(task.status)}`}
              >
                {task.status.toUpperCase()}
              </span>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Assigned AI</p>
              <p className="font-medium mt-1 capitalize">{task.assignedAI || 'N/A'}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Retry Count</p>
              <p className="font-medium mt-1">{taskHistory?.retryCount || 0}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Execution Time</p>
              <p className="font-medium mt-1">
                {task.executionTime ? `${(task.executionTime / 1000).toFixed(2)}s` : 'N/A'}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4" /> Original Prompt
            </h3>
            <div className="bg-muted/50 rounded-lg p-4 max-h-40 overflow-auto">
              <pre className="whitespace-pre-wrap text-sm font-mono">{task.originalPrompt}</pre>
            </div>
          </div>

          {task.result && (
            <div>
              <h3 className="font-semibold mb-2 flex items-center gap-2 text-green-600">
                <CheckCircle className="w-4 h-4" /> Result
              </h3>
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 max-h-60 overflow-auto border border-green-200 dark:border-green-800">
                <pre className="whitespace-pre-wrap text-sm">{task.result}</pre>
              </div>
            </div>
          )}

          {task.error && (
            <div>
              <h3 className="font-semibold mb-2 flex items-center gap-2 text-red-600">
                <XCircle className="w-4 h-4" /> Error
              </h3>
              <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 max-h-40 overflow-auto border border-red-200 dark:border-red-800">
                <pre className="whitespace-pre-wrap text-sm text-red-700 dark:text-red-300">
                  {task.error}
                </pre>
              </div>
            </div>
          )}

          {/* AI Analysis Section */}
          {analysis && (
            <div>
              <h3 className="font-semibold mb-2 flex items-center gap-2 text-blue-600">
                <BarChart3 className="w-4 h-4" /> AI Analysis
              </h3>
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 max-h-60 overflow-auto border border-blue-200 dark:border-blue-800">
                <pre className="whitespace-pre-wrap text-sm">{analysis}</pre>
              </div>
            </div>
          )}

          {/* Retry History Section */}
          {taskHistory?.retryHistory?.length > 0 && (
            <div>
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <RotateCcw className="w-4 h-4" /> Retry History
              </h3>
              <div className="space-y-2">
                {taskHistory.retryHistory.map((retry: any, idx: number) => (
                  <div key={retry.id || idx} className="bg-muted/30 rounded p-2 text-sm">
                    <span
                      className={`px-2 py-0.5 rounded text-xs mr-2 ${
                        retry.status === 'success'
                          ? 'bg-green-200 text-green-800'
                          : retry.status === 'failed'
                            ? 'bg-red-200 text-red-800'
                            : 'bg-yellow-200 text-yellow-800'
                      }`}
                    >
                      {retry.status}
                    </span>
                    <span className="text-muted-foreground">
                      Attempt #{retry.attemptNumber} with {retry.aiProvider}
                    </span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {new Date(retry.startedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Checkpoints Section */}
          {taskHistory?.checkpoints?.length > 0 && (
            <div>
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" /> Checkpoints
              </h3>
              <div className="flex gap-2 flex-wrap">
                {taskHistory.checkpoints.map((cp: any, idx: number) => (
                  <div
                    key={cp.id || idx}
                    className={`px-3 py-1 rounded text-xs ${
                      cp.status === 'completed'
                        ? 'bg-green-200 text-green-800'
                        : cp.status === 'failed'
                          ? 'bg-red-200 text-red-800'
                          : 'bg-blue-200 text-blue-800'
                    }`}
                  >
                    {cp.phaseName || `Phase ${cp.phase}`}: {cp.progress}%
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Retry Feedback Messages */}
        {retrySuccess && (
          <div className="mx-4 mb-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
              <CheckCircle className="w-4 h-4" />
              <span className="text-sm">{retrySuccess}</span>
            </div>
          </div>
        )}
        {retryError && (
          <div className="mx-4 mb-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <XCircle className="w-4 h-4" />
              <span className="text-sm">{retryError}</span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="p-4 border-t bg-muted/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <select
              value={selectedAI}
              onChange={(e) => setSelectedAI(e.target.value)}
              className="px-2 py-1 text-sm border rounded bg-background"
            >
              <option value="">Same AI</option>
              <option value="gemini">Gemini</option>
              <option value="codex">Codex</option>
              <option value="ollama">Ollama</option>
              <option value="claude-code">Claude Code</option>
            </select>

            {task.status === 'failed' && (
              <>
                <button
                  onClick={handleAnalyze}
                  disabled={isAnalyzing}
                  className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
                >
                  {isAnalyzing ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <BarChart3 className="w-3 h-3" />
                  )}
                  AI 분석
                </button>
                <button
                  onClick={handleRetry}
                  disabled={isRetrying}
                  className="px-3 py-1.5 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 disabled:opacity-50 flex items-center gap-1"
                >
                  {isRetrying ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3 h-3" />
                  )}
                  재시도
                </button>
              </>
            )}

            {task.status === 'success' && (
              <>
                <button
                  onClick={() => handleApprove('approved')}
                  className="px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 flex items-center gap-1"
                >
                  <CheckCircle className="w-3 h-3" />
                  승인
                </button>
                <button
                  onClick={() => handleApprove('rejected')}
                  className="px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700 flex items-center gap-1"
                >
                  <XCircle className="w-3 h-3" />
                  거부
                </button>
              </>
            )}
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 text-sm bg-muted hover:bg-muted/80 rounded-md"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// Helper functions
const formatAIName = (ai: string): string => {
  const names: Record<string, string> = {
    gemini: 'Google Gemini',
    codex: 'OpenAI Codex',
    ollama: 'Ollama (Local)',
    'claude-code': 'Claude Code',
    copilot: 'GitHub Copilot',
    'cursor-agent': 'Cursor Agent',
  };
  return names[ai] || ai;
};

// Import Kanban store for unified data access
import { useKanbanStore, type KanbanTask } from '@/components/kanban';
import { usePlanStore, type PlanItem } from '@/stores/plan-store';

import { componentLogger } from '@/lib/logger';
interface TaskMasterTabProps {
  filterPlanId?: string | null;
}

export const TaskMasterTab: React.FC<TaskMasterTabProps> = ({ filterPlanId }) => {
  // View mode: 'unified' (from Kanban), 'list' (프로젝트 목록) or 'detail' (프로젝트 상세)
  const [viewMode, setViewMode] = useState<'unified' | 'list' | 'detail'>('unified');

  // Kanban store for unified data
  const { tasks: kanbanTasks, fetchTasks: fetchKanbanTasks, isLoading: kanbanLoading, deleteTask: deleteKanbanTask, removeTask: removeKanbanTask } = useKanbanStore();
  const { plans } = usePlanStore();

  // Projects state
  const [projects, setProjects] = useState<TaskMasterProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<TaskMasterProject | null>(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProject, setEditingProject] = useState<TaskMasterProject | null>(null);

  // Detail view state
  const [selectedTask, setSelectedTask] = useState<TaskMasterTask | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showAllTasksModal, setShowAllTasksModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryProgress, setRetryProgress] = useState<{
    current: number;
    total: number;
    currentTask: string;
  } | null>(null);
  const [retryResult, setRetryResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [activeDocument, setActiveDocument] = useState<string>('');

  // Data states for detail view
  const [tasks, setTasks] = useState<TaskMasterTask[]>([]);
  const [aiMetrics, setAIMetrics] = useState<AIMetrics[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [issueLogs, setIssueLogs] = useState<IssueLog[]>([]);
  const [delegationRules, setDelegationRules] = useState<DelegationRule[]>([]);
  const [totalStats, setTotalStats] = useState({
    total: 0,
    completed: 0,
    failed: 0,
    running: 0,
  });

  // Load delegation rules
  useEffect(() => {
    const savedRules = localStorage.getItem('nco-delegation-rules');
    if (savedRules) {
      try {
        setDelegationRules(JSON.parse(savedRules));
      } catch (e) {
        componentLogger.warn('Failed to parse delegation rules from storage', e);
      }
    }
  }, []);

  // Fetch projects
  const fetchProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    try {
      const res = await fetch('/api/task-master/projects');
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (e) {
      componentLogger.error('Failed to fetch projects:', e);
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  // Fetch project detail
  const fetchProjectDetail = useCallback(async (projectId: string) => {
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/task-master/projects/${projectId}`);
      if (res.ok) {
        const data = await res.json();

        // Update project
        setSelectedProject(data.project);

        // Transform tasks (status는 이미 vite-taskmaster-plugin에서 매핑됨)
        const transformedTasks: TaskMasterTask[] = (data.tasks || []).map((t: any) => ({
          id: t.id,
          title: t.title || 'Untitled',
          description: t.description || '',
          status: t.status, // 이미 plugin에서 success/failed/running/pending으로 매핑됨
          priority: 'medium',
          complexity: 5,
          assignedAI: t.assignedAI || '',
          subtasks: [],
          currentPhase: 0,
          totalPhases: 1,
          createdAt: t.createdAt || Date.now(),
          updatedAt: t.createdAt || Date.now(),
          completedAt: t.completedAt,
          executionTime: t.executionTime,
          originalPrompt: t.description || '',
          result: t.result,
          error: t.error,
        }));
        setTasks(transformedTasks);

        // Timeline events
        setTimelineEvents(data.timeline || []);

        // Issue logs
        setIssueLogs(data.issues || []);

        // Calculate AI metrics from tasks
        const aiCounts: Record<string, { completed: number; failed: number; active: number }> = {};
        transformedTasks.forEach((t) => {
          if (!t.assignedAI) return;
          if (!aiCounts[t.assignedAI]) {
            aiCounts[t.assignedAI] = { completed: 0, failed: 0, active: 0 };
          }
          if (t.status === 'success') aiCounts[t.assignedAI].completed++;
          else if (t.status === 'failed') aiCounts[t.assignedAI].failed++;
          else if (t.status === 'running') aiCounts[t.assignedAI].active++;
        });

        const metrics: AIMetrics[] = Object.entries(aiCounts).map(([ai, data]) => ({
          aiId: ai,
          aiName: formatAIName(ai),
          taskCount: data.completed + data.failed + data.active,
          completedCount: data.completed,
          failedCount: data.failed,
          activeCount: data.active,
          avgResponseTime: Math.random() * 50000 + 10000,
          errorRate: data.completed > 0 ? data.failed / (data.completed + data.failed) : 0,
          status: data.active > 0 ? ('busy' as const) : ('idle' as const),
        }));
        setAIMetrics(metrics);

        // Total stats
        setTotalStats({
          total: data.project?.stats?.total || 0,
          completed: data.project?.stats?.completed || 0,
          failed: data.project?.stats?.failed || 0,
          running: data.project?.stats?.running || 0,
        });
      }
    } catch (e) {
      componentLogger.error('Failed to fetch project detail:', e);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  // Create project
  const handleCreateProject = useCallback(
    async (projectData: Partial<TaskMasterProject>) => {
      const res = await fetch('/api/task-master/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(projectData),
      });
      if (res.ok) {
        await fetchProjects();
      }
    },
    [fetchProjects]
  );

  // Update project
  const handleUpdateProject = useCallback(
    async (projectData: Partial<TaskMasterProject>) => {
      if (!editingProject) return;
      const res = await fetch(`/api/task-master/projects/${editingProject.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(projectData),
      });
      if (res.ok) {
        await fetchProjects();
        setEditingProject(null);
      }
    },
    [editingProject, fetchProjects]
  );

  // Delete project
  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      if (!confirm('정말 이 프로젝트를 삭제하시겠습니까?')) return;
      const res = await fetch(`/api/task-master/projects/${projectId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await fetchProjects();
      }
    },
    [fetchProjects]
  );

  // Archive project
  const handleArchiveProject = useCallback(
    async (projectId: string) => {
      const res = await fetch(`/api/task-master/projects/${projectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'archived' }),
      });
      if (res.ok) {
        await fetchProjects();
      }
    },
    [fetchProjects]
  );

  // AI providers for failover - ordered by success rate (best first)
  // Success rates: copilot(97.4%) > claude-code(91.9%) > codex(67.7%) > gemini(51.7%) > cursor-agent(32.3%) > ollama(31.6%)
  const AI_FAILOVER_ORDER = ['copilot', 'claude-code', 'codex', 'gemini', 'cursor-agent', 'ollama'];

  // Configuration for smart retry
  const SMART_RETRY_CONFIG = {
    maxRounds: 5, // Maximum retry rounds
    maxAttemptsPerTask: 6, // Max attempts per task (matches AI_FAILOVER_ORDER length)
    pollInterval: 5000, // How often to check task status (5 seconds)
    pollTimeout: 120000, // Max wait for task completion (2 minutes)
    delayBetweenTasks: 2000, // Delay between task retries
  };

  // Helper: Poll task status until completion or timeout
  const pollTaskStatus = useCallback(
    async (
      taskId: string,
      timeout: number = SMART_RETRY_CONFIG.pollTimeout
    ): Promise<'success' | 'failed' | 'timeout'> => {
      const startTime = Date.now();

      while (Date.now() - startTime < timeout) {
        try {
          // Check NCO Backend for task status
          const res = await fetch(`/api/tasks/${taskId}`);
          if (res.ok) {
            const task = await res.json();

            if (task) {
              if (task.status === 'completed') return 'success';
              if (task.status === 'failed' || task.status === 'timeout') return 'failed';
              // Still running, continue polling
            }
          }
        } catch (e) {
          componentLogger.error('[SmartRetry] Poll error:', e);
        }

        await new Promise((resolve) => setTimeout(resolve, SMART_RETRY_CONFIG.pollInterval));
      }

      return 'timeout';
    },
    []
  );

  // Smart retry - loops until 100% success or max rounds reached
  const handleRetryFailed = useCallback(
    async (targetAI?: string) => {
      if (!selectedProject) return;

      let currentFailedTasks = tasks.filter((t) => t.status === 'failed');
      if (currentFailedTasks.length === 0) {
        setRetryResult({ success: false, message: '실패한 태스크가 없습니다' });
        setTimeout(() => setRetryResult(null), 3000);
        return;
      }

      setIsRetrying(true);
      setRetryResult(null);

      const originalFailedCount = currentFailedTasks.length;
      let totalSuccessCount = 0;
      let round = 0;

      // Track retry attempts per original task
      const taskAttempts: Record<
        string,
        { attempts: number; lastAI: string; newTaskIds: string[] }
      > = {};
      currentFailedTasks.forEach((t) => {
        taskAttempts[t.id] = {
          attempts: 0,
          lastAI: t.assignedAI || 'gemini',
          newTaskIds: [],
        };
      });

      componentLogger.info(`[SmartRetry] Starting smart retry for ${originalFailedCount} failed tasks`);

      // Loop until all tasks succeed or max rounds reached
      while (currentFailedTasks.length > 0 && round < SMART_RETRY_CONFIG.maxRounds) {
        round++;
        componentLogger.info(
          `[SmartRetry] Round ${round}/${SMART_RETRY_CONFIG.maxRounds}, ${currentFailedTasks.length} tasks to retry`
        );

        setRetryProgress({
          current: round,
          total: SMART_RETRY_CONFIG.maxRounds,
          currentTask: `라운드 ${round}: ${currentFailedTasks.length}개 태스크 재시도 중...`,
        });

        const roundNewTasks: Array<{
          originalId: string;
          newTaskId: string;
          ai: string;
        }> = [];

        // Retry each failed task
        for (let i = 0; i < currentFailedTasks.length; i++) {
          const task = currentFailedTasks[i];
          const taskInfo = taskAttempts[task.id];

          // Skip if max attempts reached for this task
          if (taskInfo.attempts >= SMART_RETRY_CONFIG.maxAttemptsPerTask) {
            componentLogger.info(`[SmartRetry] Task ${task.id.slice(0, 8)} reached max attempts, skipping`);
            continue;
          }

          // Determine AI - cycle through failover order, skip AIs with open circuit breakers
          let aiToUse = targetAI;
          if (!targetAI) {
            const currentIndex = AI_FAILOVER_ORDER.indexOf(taskInfo.lastAI);
            let nextIndex = (currentIndex + 1) % AI_FAILOVER_ORDER.length;

            // Skip AIs with open circuit breakers (try up to 6 AIs)
            let skipped = 0;
            while (skipped < AI_FAILOVER_ORDER.length) {
              const candidateAI = AI_FAILOVER_ORDER[nextIndex];
              const cbState = circuitBreakerManager.getState(`ai-${candidateAI}`);

              if (cbState === CircuitState.OPEN) {
                componentLogger.info(`[SmartRetry] Skipping ${candidateAI} - circuit breaker is OPEN`);
                nextIndex = (nextIndex + 1) % AI_FAILOVER_ORDER.length;
                skipped++;
              } else {
                break;
              }
            }

            aiToUse = AI_FAILOVER_ORDER[nextIndex];
          }

          setRetryProgress({
            current: round,
            total: SMART_RETRY_CONFIG.maxRounds,
            currentTask: `[${round}/${SMART_RETRY_CONFIG.maxRounds}] ${task.title.slice(0, 30)}... (${aiToUse})`,
          });

          try {
            const res = await fetch(`/api/task-master/tasks/${task.id}/retry`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ai: aiToUse,
                reason: `Smart retry round ${round}, attempt ${taskInfo.attempts + 1}`,
              }),
            });

            const data = await res.json();
            if (res.ok && data.success && data.newTask?.taskId) {
              taskInfo.attempts++;
              taskInfo.lastAI = aiToUse || 'gemini';
              taskInfo.newTaskIds.push(data.newTask.taskId);
              roundNewTasks.push({
                originalId: task.id,
                newTaskId: data.newTask.taskId,
                ai: aiToUse || 'gemini',
              });
              componentLogger.info(
                `[SmartRetry] Task ${task.id.slice(0, 8)} retried as ${data.newTask.taskId.slice(0, 8)} with ${aiToUse}`
              );
            }
          } catch (e) {
            componentLogger.error(`[SmartRetry] Retry failed for task ${task.id}:`, e);
          }

          // Delay between retries
          if (i < currentFailedTasks.length - 1) {
            await new Promise((resolve) =>
              setTimeout(resolve, SMART_RETRY_CONFIG.delayBetweenTasks)
            );
          }
        }

        // Now wait for all new tasks to complete and check their status
        if (roundNewTasks.length > 0) {
          setRetryProgress({
            current: round,
            total: SMART_RETRY_CONFIG.maxRounds,
            currentTask: `[${round}/${SMART_RETRY_CONFIG.maxRounds}] ${roundNewTasks.length}개 태스크 완료 대기 중...`,
          });

          componentLogger.info(`[SmartRetry] Waiting for ${roundNewTasks.length} tasks to complete...`);

          // Poll all new tasks
          const results = await Promise.all(
            roundNewTasks.map(async (taskInfo) => {
              const status = await pollTaskStatus(taskInfo.newTaskId);
              return { ...taskInfo, status };
            })
          );

          // Count successes and update failed tasks list
          const stillFailedOriginalIds: string[] = [];
          for (const result of results) {
            if (result.status === 'success') {
              totalSuccessCount++;
              componentLogger.info(
                `[SmartRetry] Task ${result.newTaskId.slice(0, 8)} (${result.ai}) succeeded!`
              );
            } else {
              stillFailedOriginalIds.push(result.originalId);
              componentLogger.info(
                `[SmartRetry] Task ${result.newTaskId.slice(0, 8)} (${result.ai}) ${result.status}`
              );
            }
          }

          // Update current failed tasks for next round
          currentFailedTasks = currentFailedTasks.filter(
            (t) =>
              stillFailedOriginalIds.includes(t.id) &&
              taskAttempts[t.id].attempts < SMART_RETRY_CONFIG.maxAttemptsPerTask
          );
        }

        // Show intermediate progress
        const remainingFailed = currentFailedTasks.length;
        const progressMsg = `라운드 ${round} 완료: ${totalSuccessCount}/${originalFailedCount} 성공, ${remainingFailed} 남음`;
        componentLogger.info(`[SmartRetry] ${progressMsg}`);
        setRetryResult({
          success: remainingFailed === 0,
          message: progressMsg,
        });

        // If all succeeded, exit early
        if (remainingFailed === 0) {
          componentLogger.info('[SmartRetry] All tasks succeeded!');
          break;
        }

        // Short delay before next round
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      setRetryProgress(null);
      setIsRetrying(false);

      // Final result
      const finalFailedCount = currentFailedTasks.length;
      const finalMessage =
        finalFailedCount === 0
          ? `🎉 스마트 재시도 완료: ${totalSuccessCount}/${originalFailedCount}개 모두 성공!`
          : `스마트 재시도 완료: ${totalSuccessCount}/${originalFailedCount}개 성공, ${finalFailedCount}개 실패 (${round}라운드)`;

      setRetryResult({
        success: finalFailedCount === 0,
        message: finalMessage,
      });

      componentLogger.info(`[SmartRetry] Final: ${finalMessage}`);

      // Refresh project data
      setTimeout(() => {
        fetchProjectDetail(selectedProject.id);
        setRetryResult(null);
      }, 5000);
    },
    [selectedProject, tasks, fetchProjectDetail, pollTaskStatus]
  );

  // Select project and switch to detail view
  const handleSelectProject = useCallback(
    (project: TaskMasterProject) => {
      setSelectedProject(project);
      setViewMode('detail');
      fetchProjectDetail(project.id);
    },
    [fetchProjectDetail]
  );

  // Task click handler
  const handleTaskClick = useCallback((task: TaskMasterTask) => {
    setSelectedTask(task);
    setShowTaskModal(true);
    const docContent = `# Task: ${task.title}

## Status: ${task.status.toUpperCase()}
- **AI**: ${task.assignedAI || 'N/A'}
- **Created**: ${new Date(task.createdAt).toLocaleString()}

## Original Prompt
\`\`\`
${task.originalPrompt}
\`\`\`

${task.result ? `## Result\n${task.result}` : ''}
${task.error ? `## Error\n\`\`\`\n${task.error}\n\`\`\`` : ''}
`;
    setActiveDocument(docContent);
  }, []);

  // Timeline event click
  const handleTimelineClick = useCallback(
    (event: TimelineEvent) => {
      if (event.taskId) {
        const task = tasks.find((t) => t.id === event.taskId);
        if (task) handleTaskClick(task);
      }
    },
    [tasks, handleTaskClick]
  );

  const availableAIs = useMemo(
    () => AI_PROVIDERS.filter(p => p !== 'gemini-api'),
    []
  );

  // Filter Kanban tasks by planId if provided
  const filteredKanbanTasks = useMemo(() => {
    if (!filterPlanId) return kanbanTasks;
    return kanbanTasks.filter(t => {
      const meta = typeof t.metadata === 'object' ? t.metadata : {};
      return meta?.planId === filterPlanId || t.planId === filterPlanId;
    });
  }, [kanbanTasks, filterPlanId]);

  // Convert Kanban tasks to TaskMasterTask format for unified view
  const unifiedTasks = useMemo((): TaskMasterTask[] => {
    // Map Kanban priority to TaskMaster priority (no 'critical')
    const mapPriority = (p?: string): 'high' | 'medium' | 'low' => {
      if (p === 'critical' || p === 'high') return 'high';
      if (p === 'low') return 'low';
      return 'medium';
    };
    // Map Kanban status to TaskMaster status
    const mapStatus = (s: string): TaskMasterTask['status'] => {
      if (s === 'completed') return 'success';
      if (s === 'blocked') return 'failed';
      if (s === 'in_progress') return 'running';
      return 'pending';
    };

    return filteredKanbanTasks.map(t => ({
      id: t.id,
      title: t.title,
      description: t.description || '',
      status: mapStatus(t.status),
      priority: mapPriority(t.priority),
      complexity: 5,
      assignedAI: t.assignedTo || '',
      subtasks: [],
      currentPhase: 0,
      totalPhases: 1,
      createdAt: t.createdAt ? new Date(t.createdAt).getTime() : Date.now(),
      updatedAt: t.updatedAt ? new Date(t.updatedAt).getTime() : Date.now(),
      originalPrompt: t.prompt || t.description || '',
      result: t.result,
      error: t.error,
    }));
  }, [filteredKanbanTasks]);

  // Unified view stats
  const unifiedStats = useMemo(() => {
    const total = unifiedTasks.length;
    const completed = unifiedTasks.filter(t => t.status === 'success').length;
    const failed = unifiedTasks.filter(t => t.status === 'failed').length;
    const running = unifiedTasks.filter(t => t.status === 'running').length;
    const pending = unifiedTasks.filter(t => t.status === 'pending').length;
    return { total, completed, failed, running, pending };
  }, [unifiedTasks]);

  // Get plan info for display
  const selectedPlan = filterPlanId ? plans.find(p => p.id === filterPlanId) : null;

  // Delete a kanban task from unified view
  const handleDeleteUnifiedTask = useCallback(async (e: React.MouseEvent, taskId: string, title: string) => {
    e.stopPropagation();
    if (!confirm(`태스크 "${title}"를 삭제하시겠습니까?`)) return;
    removeKanbanTask(taskId);
    try {
      await deleteKanbanTask(taskId);
    } catch (error) {
      componentLogger.error('[TaskMasterTab] Failed to delete task:', taskId, error);
      await fetchKanbanTasks();
    }
  }, [deleteKanbanTask, removeKanbanTask, fetchKanbanTasks]);

  // Unified view task click handler
  const handleUnifiedTaskClick = useCallback((task: TaskMasterTask) => {
    setSelectedTask(task);
    setShowTaskModal(true);
    const docContent = `# Task: ${task.title}

## Status: ${task.status.toUpperCase()}
- **AI**: ${task.assignedAI || 'N/A'}
- **Created**: ${new Date(task.createdAt).toLocaleString()}
${selectedPlan ? `- **Plan**: ${selectedPlan.title}` : ''}

## Original Prompt
\`\`\`
${task.originalPrompt}
\`\`\`

${task.result ? `## Result\n${task.result}` : ''}
${task.error ? `## Error\n\`\`\`\n${task.error}\n\`\`\`` : ''}
`;
    setActiveDocument(docContent);
  }, [selectedPlan]);

  // Render Unified View (Kanban data)
  if (viewMode === 'unified') {
    return (
      <div className="space-y-4 animate-in fade-in duration-300">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <List className="w-5 h-5 text-primary" />
                {selectedPlan ? selectedPlan.title : 'All Tasks (Unified View)'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {selectedPlan ? `Plan에서 생성된 Tasks` : 'Kanban과 동기화된 모든 Tasks'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">
                전체: <strong>{unifiedStats.total}</strong>
              </span>
              <span className="text-green-600">
                완료: <strong>{unifiedStats.completed}</strong>
              </span>
              <span className="text-red-600">
                실패: <strong>{unifiedStats.failed}</strong>
              </span>
              <span className="text-blue-600">
                실행중: <strong>{unifiedStats.running}</strong>
              </span>
            </div>
            <button
              onClick={() => setViewMode('list')}
              className="flex items-center gap-2 px-3 py-2 text-sm border rounded-lg hover:bg-muted"
            >
              <FolderKanban className="w-4 h-4" />
              Projects View
            </button>
            <button
              onClick={() => fetchKanbanTasks()}
              disabled={kanbanLoading}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${kanbanLoading ? 'animate-spin' : ''}`} />
              새로고침
            </button>
          </div>
        </div>

        {/* Task List */}
        <div className="bg-card rounded-lg border">
          <div className="p-4 border-b bg-muted/50 flex items-center justify-between">
            <h4 className="font-semibold flex items-center gap-2">
              <List className="w-4 h-4" />
              Tasks ({unifiedTasks.length})
            </h4>
            {selectedPlan && (
              <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded">
                Plan: {selectedPlan.title}
              </span>
            )}
          </div>
          <div className="divide-y max-h-[60vh] overflow-auto">
            {unifiedTasks.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <List className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No tasks found</p>
                <p className="text-sm mt-1">
                  {selectedPlan ? 'This plan has no tasks yet' : 'Create tasks from the Kanban board'}
                </p>
              </div>
            ) : (
              unifiedTasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => handleUnifiedTaskClick(task)}
                  className="group p-4 hover:bg-muted/50 cursor-pointer transition-colors flex items-center gap-4"
                >
                  {/* Status Icon */}
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      task.status === 'success'
                        ? 'bg-green-100 dark:bg-green-900/30'
                        : task.status === 'failed'
                          ? 'bg-red-100 dark:bg-red-900/30'
                          : task.status === 'running'
                            ? 'bg-blue-100 dark:bg-blue-900/30'
                            : 'bg-muted'
                    }`}
                  >
                    {task.status === 'success' ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : task.status === 'failed' ? (
                      <XCircle className="w-5 h-5 text-red-600" />
                    ) : task.status === 'running' ? (
                      <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                    ) : (
                      <Clock className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>

                  {/* Task Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{task.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium shrink-0 ${
                          task.status === 'success'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : task.status === 'failed'
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : task.status === 'running'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                      <span className="capitalize">{task.assignedAI || 'Unassigned'}</span>
                      <span>•</span>
                      <span>{new Date(task.createdAt).toLocaleString()}</span>
                    </div>
                    {task.originalPrompt && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">
                        {task.originalPrompt.slice(0, 100)}...
                      </p>
                    )}
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={(e) => handleDeleteUnifiedTask(e, task.id, task.title)}
                    className="shrink-0 p-2 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100"
                    title="Delete task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Task Modal */}
        {showTaskModal && (
          <TaskDetailModal
            task={selectedTask}
            onClose={() => setShowTaskModal(false)}
          />
        )}
      </div>
    );
  }

  // Render Project List View
  if (viewMode === 'list') {
    return (
      <div className="space-y-4 animate-in fade-in duration-300">
        <Suspense fallback={<PanelSkeleton height="h-96" />}>
          <TaskMasterProjectList
            projects={projects}
            selectedProjectId={selectedProject?.id}
            onSelectProject={handleSelectProject}
            onCreateProject={() => setShowCreateModal(true)}
            onEditProject={(p) => {
              setEditingProject(p);
              setShowCreateModal(true);
            }}
            onDeleteProject={handleDeleteProject}
            onArchiveProject={handleArchiveProject}
            isLoading={isLoadingProjects}
          />
        </Suspense>

        <Suspense fallback={null}>
          <CreateProjectModal
            isOpen={showCreateModal}
            onClose={() => {
              setShowCreateModal(false);
              setEditingProject(null);
            }}
            onSave={editingProject ? handleUpdateProject : handleCreateProject}
            editProject={editingProject}
          />
        </Suspense>
      </div>
    );
  }

  // Render Project Detail View
  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setViewMode('list')}
            className="flex items-center gap-2 px-3 py-2 text-sm border rounded-lg hover:bg-muted"
          >
            <ArrowLeft className="w-4 h-4" />
            프로젝트 목록
          </button>
          <div>
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: selectedProject?.color || '#3B82F6' }}
              />
              {selectedProject?.name || 'Task Master'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {selectedProject?.description || '프로젝트 상세 뷰'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">
              전체: <strong>{totalStats.total}</strong>
            </span>
            <span className="text-green-600">
              완료: <strong>{totalStats.completed}</strong>
            </span>
            <span className="text-red-600">
              실패: <strong>{totalStats.failed}</strong>
            </span>
            <span className="text-blue-600">
              실행중: <strong>{totalStats.running}</strong>
            </span>
          </div>

          {/* Retry Progress */}
          {retryProgress && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 dark:bg-blue-900/30 rounded text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span className="text-blue-800 dark:text-blue-300">
                재시도 중 ({retryProgress.current}/{retryProgress.total}):{' '}
                {retryProgress.currentTask.slice(0, 20)}...
              </span>
            </div>
          )}

          {/* Retry Result Message */}
          {retryResult && !retryProgress && (
            <div
              className={`text-sm px-3 py-1 rounded ${
                retryResult.success
                  ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
              }`}
            >
              {retryResult.message}
            </div>
          )}

          {/* View All Tasks Button */}
          <button
            onClick={() => setShowAllTasksModal(true)}
            className="flex items-center gap-2 px-3 py-2 text-sm border rounded-md hover:bg-muted"
            title="모든 Task 보기"
          >
            <List className="w-4 h-4" />
            전체 Task ({tasks.length})
          </button>

          {/* Retry Failed Button */}
          {totalStats.failed > 0 && !isRetrying && (
            <button
              onClick={() => handleRetryFailed()}
              disabled={isRetrying}
              className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 disabled:opacity-50"
              title={`${totalStats.failed}개의 실패한 태스크를 순차적으로 재시도 (AI 자동 전환)`}
            >
              <RotateCcw className="w-4 h-4" />
              스마트 재시도 ({totalStats.failed})
            </button>
          )}

          <button
            onClick={() => selectedProject && fetchProjectDetail(selectedProject.id)}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            새로고침
          </button>
        </div>
      </div>

      {/* Timeline */}
      <Section
        title={`Task Progress Timeline (${timelineEvents.length} events)`}
        icon={<Clock className="w-4 h-4" />}
        collapsible
      >
        <Suspense fallback={<PanelSkeleton height="h-32" />}>
          <TaskProgressTimeline
            events={timelineEvents}
            currentStepId={selectedTask?.id}
            onEventClick={handleTimelineClick}
          />
        </Suspense>
      </Section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Document Viewer */}
        <div className="lg:col-span-8">
          <Section
            title="Live Document Viewer"
            icon={<FileText className="w-4 h-4" />}
            className="h-[500px] flex flex-col"
          >
            <Suspense fallback={<PanelSkeleton height="h-96" />}>
              <TaskMasterDocViewer
                docId={selectedTask?.id || 'default'}
                content={
                  activeDocument ||
                  `# ${selectedProject?.name || 'Task Master'}

타임라인에서 작업을 선택하면 상세 내용이 표시됩니다.

## 프로젝트 통계
- **전체 작업**: ${totalStats.total}
- **완료**: ${totalStats.completed}
- **실패**: ${totalStats.failed}
- **실행중**: ${totalStats.running}

## 최근 작업
${tasks
  .slice(0, 5)
  .map((t) => `- [${t.status}] ${t.title} (${t.assignedAI || 'N/A'})`)
  .join('\n')}
`
                }
                language="markdown"
                readOnly={false}
                onSave={setActiveDocument}
                isStreamActive={false}
              />
            </Suspense>
          </Section>
        </div>

        {/* Side Panel */}
        <div className="lg:col-span-4 space-y-4">
          <Section title="AI Resource Distribution" icon={<BarChart3 className="w-4 h-4" />}>
            <Suspense fallback={<PanelSkeleton height="h-48" />}>
              <AIDistributionChart metrics={aiMetrics} refreshInterval={30000} />
            </Suspense>
          </Section>

          {/* Task List - Clickable */}
          <Section
            title={`Task 목록 (${tasks.length})`}
            icon={<FolderKanban className="w-4 h-4" />}
            collapsible
            defaultCollapsed={false}
          >
            <div className="space-y-2 max-h-[400px] overflow-auto">
              {tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No tasks</p>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => handleTaskClick(task)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted/50 ${
                      selectedTask?.id === task.id ? 'bg-muted border-primary' : 'border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm truncate flex-1">{task.title}</span>
                      <span
                        className={`ml-2 px-2 py-0.5 rounded text-xs font-medium ${
                          task.status === 'success'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : task.status === 'failed'
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : task.status === 'running'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="capitalize">{task.assignedAI || 'N/A'}</span>
                      <span>•</span>
                      <span>{new Date(task.createdAt).toLocaleTimeString()}</span>
                      {task.status === 'failed' && (
                        <>
                          <span>•</span>
                          <span className="text-red-500 flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" />
                            재시도 가능
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Section>

          <Section
            title="Auto Delegation"
            icon={<Settings className="w-4 h-4" />}
            collapsible
            defaultCollapsed={false}
          >
            <Suspense fallback={<PanelSkeleton height="h-32" />}>
              <AutoDelegationSettings
                rules={delegationRules}
                availableAIs={availableAIs}
                onUpdateRules={(rules) => {
                  setDelegationRules(rules);
                  localStorage.setItem('nco-delegation-rules', JSON.stringify(rules));
                }}
              />
            </Suspense>
          </Section>

          <Section
            title="Report Generator"
            icon={<FileOutput className="w-4 h-4" />}
            collapsible
            defaultCollapsed
          >
            <Suspense fallback={<PanelSkeleton height="h-24" />}>
              <ReportGenerator
                taskData={
                  selectedTask
                    ? {
                        taskId: selectedTask.id,
                        summary: selectedTask.title,
                        artifacts: [],
                        costUsage: 0,
                      }
                    : {
                        taskId: 'all',
                        summary: `${selectedProject?.name || 'Task Master'} Report`,
                        artifacts: [],
                        costUsage: 0,
                      }
                }
                stats={totalStats}
                onGenerate={(format) => componentLogger.info('Generate report:', format)}
              />
            </Suspense>
          </Section>
        </div>
      </div>

      {/* Issue Logs */}
      <Section
        title={`Issue Logs & Alerts (${issueLogs.length})`}
        icon={<AlertTriangle className="w-4 h-4 text-destructive" />}
        collapsible
        action={
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIssueLogs([]);
            }}
            className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 hover:bg-muted rounded"
          >
            Clear All
          </button>
        }
      >
        <Suspense fallback={<PanelSkeleton height="h-48" />}>
          <IssueLogPanel
            logs={issueLogs}
            maxLines={500}
            onClearLogs={() => setIssueLogs([])}
            onLogClick={(log) => {
              if (log.taskId) {
                const task = tasks.find((t) => t.id === log.taskId);
                if (task) handleTaskClick(task);
              }
            }}
          />
        </Suspense>
      </Section>

      {/* Task Modal */}
      {showTaskModal && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setShowTaskModal(false)}
          onRetry={(taskId, ai) => {
            // Close modal and refresh project data
            setShowTaskModal(false);
            if (selectedProject) {
              fetchProjectDetail(selectedProject.id);
            }
            // Show success feedback
            setRetryResult({
              success: true,
              message: `재시도 요청됨: ${taskId.slice(0, 8)}... (${ai || 'same AI'})`,
            });
            setTimeout(() => setRetryResult(null), 5000);
          }}
          onAnalyze={(taskId) => {
            // Refresh project data after analysis
            if (selectedProject) {
              fetchProjectDetail(selectedProject.id);
            }
          }}
        />
      )}

      {/* All Tasks Modal */}
      {showAllTasksModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowAllTasksModal(false)}
        >
          <div
            className="bg-card border rounded-lg w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b flex items-center justify-between bg-muted/50">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <List className="w-5 h-5" />
                  전체 Task 목록 ({tasks.length}개)
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  성공: {totalStats.completed} | 실패: {totalStats.failed} | 실행중:{' '}
                  {totalStats.running}
                </p>
              </div>
              <button
                onClick={() => setShowAllTasksModal(false)}
                className="p-2 hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="p-2 border-b flex gap-2">
              {(['all', 'success', 'failed', 'running', 'pending'] as const).map((filter) => (
                <button
                  key={filter}
                  className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                    filter === 'all'
                      ? 'bg-primary text-primary-foreground'
                      : filter === 'success'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : filter === 'failed'
                          ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                          : filter === 'running'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                            : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {filter === 'all'
                    ? '전체'
                    : filter === 'success'
                      ? '성공'
                      : filter === 'failed'
                        ? '실패'
                        : filter === 'running'
                          ? '실행중'
                          : '대기'}{' '}
                  (
                  {filter === 'all'
                    ? tasks.length
                    : filter === 'success'
                      ? totalStats.completed
                      : filter === 'failed'
                        ? totalStats.failed
                        : filter === 'running'
                          ? totalStats.running
                          : tasks.filter((t) => t.status === 'pending').length}
                  )
                </button>
              ))}
            </div>

            {/* Tasks List */}
            <div className="flex-1 overflow-auto p-4">
              <div className="space-y-2">
                {tasks.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No tasks</p>
                ) : (
                  tasks.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => {
                        setShowAllTasksModal(false);
                        handleTaskClick(task);
                      }}
                      className="p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted/50 flex items-center gap-4"
                    >
                      {/* Status Icon */}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          task.status === 'success'
                            ? 'bg-green-100 dark:bg-green-900/30'
                            : task.status === 'failed'
                              ? 'bg-red-100 dark:bg-red-900/30'
                              : task.status === 'running'
                                ? 'bg-blue-100 dark:bg-blue-900/30'
                                : 'bg-muted'
                        }`}
                      >
                        {task.status === 'success' ? (
                          <CheckCircle className="w-5 h-5 text-green-600" />
                        ) : task.status === 'failed' ? (
                          <XCircle className="w-5 h-5 text-red-600" />
                        ) : task.status === 'running' ? (
                          <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
                        ) : (
                          <Clock className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>

                      {/* Task Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium truncate">{task.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-xs font-medium ${
                              task.status === 'success'
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                : task.status === 'failed'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                  : task.status === 'running'
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                    : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                            }`}
                          >
                            {task.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                          <span className="capitalize">{task.assignedAI || 'N/A'}</span>
                          <span>•</span>
                          <span>{new Date(task.createdAt).toLocaleString()}</span>
                          {task.executionTime && (
                            <>
                              <span>•</span>
                              <span>{(task.executionTime / 1000).toFixed(1)}s</span>
                            </>
                          )}
                        </div>
                        {task.originalPrompt && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">
                            {task.originalPrompt.slice(0, 100)}...
                          </p>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2">
                        {task.status === 'failed' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              fetch(`/api/task-master/tasks/${task.id}/retry`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  reason: 'Manual retry from modal',
                                }),
                              }).then(() => {
                                if (selectedProject) fetchProjectDetail(selectedProject.id);
                              });
                            }}
                            className="px-2 py-1 text-xs bg-orange-600 text-white rounded hover:bg-orange-700"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskMasterTab;
