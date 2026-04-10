import { ChevronRight, Clock, Copy, Download, Filter, FolderTree, Kanban, LayoutDashboard, Loader2, Menu, Monitor, Navigation, Play, Plus, RotateCcw, Sidebar, X, Trash2, GitBranch, List, Zap } from 'lucide-react';
import { useState, useCallback, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { systemLogger } from '@/lib/logger';

const log = systemLogger.child('KanbanPage');
import type { KanbanTask as KanbanTaskType } from '@/components/kanban';
import { motion, AnimatePresence } from 'framer-motion';
import {
  KanbanBoard,
  KanbanToolbar,
  useKanbanStore,
  useSelectedTask,
  AgentSelector,
  groupTasksByStatus,
  type KanbanTask,
  type KanbanStatus,
} from '@/components/kanban';
import { useKanbanTaskRunner, KanbanTaskRunner } from '@/components/kanban/hooks/useKanbanTaskRunner';
import { useKanbanBatchExecutor } from '@/components/kanban/hooks/useKanbanBatchExecutor';
import { useTaskChangePoller } from '@/hooks/useTaskChangePoller';

const TaskDetails = lazy(() => import('@/components/kanban/TaskDetails'));
import { TwoColumnLayout } from '@/components/layout';
import type { AIProvider, PageType } from '@/types/app';
import { cn } from '@/lib/utils';
import {
  checkMultipleDependencies,
  acquireExecutionLock,
  releaseExecutionLock,
  initializeSafetyModule,
  shutdownSafetyModule,
  // State Machine & Recovery
  isTaskStuck,
  getAdaptiveThresholds,
  heartbeatRegistry,
} from '@/lib/kanban';
import { useWorkspace } from '@/context/WorkspaceContext';
import { usePlanStore } from '@/stores/plan-store';

// Helper function to extract planId from task metadata
const getPlanId = (task: KanbanTask): string | undefined => {
  if (!task.metadata) return undefined;
  try {
    if (typeof task.metadata === 'string') {
      const meta = JSON.parse(task.metadata);
      return meta.planId;
    }
    return (task.metadata as any)?.planId;
  } catch {
    return undefined;
  }
};

// Helper function to safely parse metadata
const getTaskMetadata = (task: KanbanTask): Record<string, unknown> => {
  if (!task.metadata) return {};
  if (typeof task.metadata === 'string') {
    try {
      return JSON.parse(task.metadata);
    } catch {
      return {};
    }
  }
  return task.metadata as Record<string, unknown>;
};

// Helper function to determine functional group for a task
// 직관적인 분류 시스템: 사용자가 태스크 출처를 바로 알 수 있도록
const getFunctionalGroup = (task: KanbanTask): string => {
  const meta = getTaskMetadata(task);
  const planId = meta.planId as string | undefined;
  const sourceDiscussionId = (meta.sourceDiscussionId || meta.sourceSessionId) as string | undefined;
  const source = meta.source as string | undefined;

  const title = (task.title || '').toLowerCase();
  const taskName = (task.taskName || '').toLowerCase();
  const description = (task.description || '').toLowerCase();
  const prompt = (task.prompt || '').toLowerCase();
  const tags = (task.tags || []).join(' ').toLowerCase();
  const combined = `${title} ${taskName} ${description} ${prompt} ${tags}`;

  // 1. Plan에서 생성된 태스크 (가장 높은 우선순위)
  if (planId) {
    const planTitle = meta.planTitle as string | undefined;
    if (planTitle) {
      // 긴 제목은 축약
      const shortTitle = planTitle.length > 30 ? planTitle.slice(0, 30) + '...' : planTitle;
      return `📋 Plan: ${shortTitle}`;
    }
    // planId가 있지만 title이 없으면 ID 축약
    const shortId = planId.length > 12 ? planId.slice(0, 12) + '...' : planId;
    return `📋 Plan: ${shortId}`;
  }

  // 2. Discussion/대화에서 생성된 태스크
  if (sourceDiscussionId) {
    const sessionName = meta.sessionName as string | undefined;
    if (sessionName) {
      const shortName = sessionName.length > 25 ? sessionName.slice(0, 25) + '...' : sessionName;
      return `💬 Discussion: ${shortName}`;
    }
    return '💬 Discussion Tasks';
  }

  // 3. 키워드 기반 분류 (기능별)
  if (combined.includes('download') || combined.includes('scrape') || combined.includes('fetch url')) {
    return '🌐 Web Download';
  }

  if (combined.includes('monitor') || combined.includes('watch') || combined.includes('observe')) {
    return '📊 Monitoring';
  }

  // Testing 분류 제거됨 - 사용자 요청 (2026-01-17)
  // 테스트 관련 태스크는 이제 다른 카테고리 또는 General로 분류됨

  if (combined.includes('fix') || combined.includes('bug') || combined.includes('error')) {
    return '🔧 Bug Fixes';
  }

  if (combined.includes('refactor') || combined.includes('cleanup') || combined.includes('optimize')) {
    return '♻️ Refactoring';
  }

  if (combined.includes('feature') || combined.includes('implement') || combined.includes('add new')) {
    return '✨ New Features';
  }

  if (combined.includes('doc') || combined.includes('readme') || combined.includes('comment')) {
    return '📝 Documentation';
  }

  // 4. 출처 기반 분류
  if (source === 'kanban' || source === 'manual') {
    return '✏️ Manual Tasks';
  }

  if (source === 'cli' || source === 'terminal') {
    return '🖥️ CLI Tasks';
  }

  // 5. AI Provider 기반 (마지막 fallback)
  const ai = task.assignedTo || (task as any).ai;
  if (ai) {
    // CLI AI들은 CLI 그룹으로
    if (['claude-code', 'cursor-agent', 'aider', 'copilot'].includes(ai)) {
      return '🖥️ CLI Tasks';
    }
    // API AI들은 API 그룹으로
    if (['gemini', 'gemini-api', 'opencode', 'codex'].includes(ai)) {
      return '🤖 AI Tasks';
    }
  }

  // 6. 기본값
  return '📁 Other Tasks';
};

// Icon component for subgroup display
// 이모지가 그룹명에 포함되어 있으므로 추가 아이콘은 최소화
const SubgroupIcon = ({ groupName }: { groupName: string }) => {
  // 이모지가 이미 포함된 그룹명은 아이콘 생략
  if (groupName.match(/^[📋💬🌐📊🧪🔧♻✨📝✏🖥🤖📁]/u)) {
    return null;
  }
  // 레거시 그룹명 지원
  if (groupName.startsWith('Plan:')) return <LayoutDashboard className="w-4 h-4 mr-2 text-purple-500" />;
  if (groupName.includes('Monitoring')) return <Monitor className="w-4 h-4 mr-2 text-blue-500" />;
  if (groupName.includes('Download')) return <Download className="w-4 h-4 mr-2 text-green-500" />;
  return null;
};

// Helper to extract session ID from group name
const extractSessionId = (groupName: string, tasks: KanbanTask[]): string | null => {
  // 📋 Plan: 또는 Plan: 형식 모두 지원
  if (!groupName.includes('Plan:')) return null;

  // Try to find a task in this group that has planId in metadata
  const taskInGroup = tasks.find(t => getFunctionalGroup(t) === groupName);
  if (taskInGroup) {
    const planId = getPlanId(taskInGroup);
    if (planId) return planId;
  }

  // Fallback: extract from group name (e.g., "Plan: plan_xxx" -> "plan_xxx")
  const planTitle = groupName.replace('Plan: ', '').trim();
  return planTitle || null;
};

// View mode type for Kanban display
type ViewMode = 'board' | 'tree' | 'list';

interface KanbanPageProps {
  onNavigate: (page: PageType, id?: string | null, sessionId?: string | null) => void;
}

export function KanbanPage({ onNavigate }: KanbanPageProps) {
  // Centralized workspace context for strict isolation
  // STABILITY FIX (2026-01-17): Also get loading state to prevent premature fetchTasks
  const { currentWorkspace, setCurrentWorkspace, loading: workspaceLoading } = useWorkspace();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [availableWorkspaces, setAvailableWorkspaces] = useState<any[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<{ workspace: string; group: string } | null>(null);
  // Auto-expand current workspace by default for strict isolation
  const [expandedWorkspaces, setExpandedWorkspaces] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('nco-current-workspace');
    const wsName = saved || 'NCO-Dashboard';
    return { [wsName]: true };
  });
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('board');
  const [isAutoExecuteEnabled, setIsAutoExecuteEnabled] = useState(() => {
    return localStorage.getItem('nco-kanban-auto-execute') === 'true';
  });
  const initialHighlightProcessed = useRef(false);
  const highlightRetryCount = useRef(0);
  const highlightRetryInterval = useRef<NodeJS.Timeout | null>(null);

  // CLI ↔ Dashboard sync: poll for external task changes every 15s
  useTaskChangePoller(true);

  // URL-based filtering for Plan integration
  const [urlPlanIdFilter, setUrlPlanIdFilter] = useState<string | null>(null);
  const [urlStatusFilter, setUrlStatusFilter] = useState<string | null>(null);

  const {
    tasks,
    selectedTaskId,
    selectTask,
    moveTask,
    removeTask,
    fetchTasks,
    createTask,
    updateTask,
    saveTask,
    deleteTask,
    isLoading,
    detailsPanelOpen,
    closeDetailsPanel
  } = useKanbanStore();
  const selectedTask = useSelectedTask();

  const tasksToRun = useKanbanTaskRunner();

  // Get plans and linkToKanbanTask for task-plan linking (data centralization)
  const { plans, linkToKanbanTask, syncFromServer: syncPlansFromServer } = usePlanStore();

  // Sync plans from server on mount (ensures server-created plans appear)
  useEffect(() => {
    syncPlansFromServer(true);
  }, [syncPlansFromServer]);

  // Initialize safety module and heartbeat registry
  useEffect(() => {
    initializeSafetyModule();
    heartbeatRegistry.start({
      interval: 5000,         // Check every 5 seconds
      staleThreshold: 15000,  // Stale after 15 seconds
      stuckThreshold: 60000,  // Stuck after 1 minute
      recoveryThreshold: 120000, // Dead after 2 minutes
    });
    log.debug('[Kanban] Safety module and heartbeat registry initialized');
    return () => {
      shutdownSafetyModule();
      heartbeatRegistry.stop();
      log.debug('[Kanban] Safety module and heartbeat registry shutdown');
    };
  }, []);

  const [isExecuteWorkspaceLoading, setIsExecuteWorkspaceLoading] = useState<string | null>(null); // workspace name or null

  // Unified batch executor (replaces individual execute/parallel/smart/retry handlers)
  const batchExecutor = useKanbanBatchExecutor();

  // Read URL parameters for Plan integration (planId, status filters)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const planId = urlParams.get('planId');
    const status = urlParams.get('status');

    if (planId) {
      setUrlPlanIdFilter(planId);
      log.debug('[KanbanPage] URL planId filter:', planId);
    }
    if (status) {
      setUrlStatusFilter(status);
      log.debug('[KanbanPage] URL status filter:', status);
    }
  }, []);

  // Filter tasks by URL parameters (planId, status) + selected group
  const filteredByUrlTasks = useMemo(() => {
    let filtered = tasks;

    // Apply planId filter from URL
    if (urlPlanIdFilter) {
      filtered = filtered.filter(t => getPlanId(t) === urlPlanIdFilter);
    }

    // Apply status filter from URL
    if (urlStatusFilter) {
      filtered = filtered.filter(t => t.status === urlStatusFilter);
    }

    return filtered;
  }, [tasks, urlPlanIdFilter, urlStatusFilter]);

  // NOTE: handleExecuteAllTodo, handleExecuteParallel, handleSmartRun, handleRetryErrors
  // have been replaced by the unified useKanbanBatchExecutor hook (batchExecutor).
  // The batch executor handles wave-by-wave execution, safety checks, AI distribution,
  // deduplication, and automatic promotion of next waves when tasks complete.

  // Execute ALL pending/blocked tasks in a workspace (one-click parallel execution)
  const handleExecuteAllWorkspace = useCallback(async (workspaceName: string) => {
    // Get all pending/blocked tasks in the workspace
    const workspaceTasks = tasks.filter(
      t => t.workspace === workspaceName && (t.status === 'pending' || t.status === 'blocked')
    );

    if (workspaceTasks.length === 0) {
      log.debug('[Kanban] No pending tasks in workspace:', workspaceName);
      return;
    }

    setIsExecuteWorkspaceLoading(workspaceName);
    try {
      // Group tasks by AI provider for parallel execution info
      const tasksByAI = new Map<string, typeof workspaceTasks>();
      workspaceTasks.forEach(task => {
        const ai = task.assignedTo || 'auto';
        if (!tasksByAI.has(ai)) tasksByAI.set(ai, []);
        tasksByAI.get(ai)!.push(task);
      });

      log.debug('[Kanban] Executing all workspace tasks:', {
        workspace: workspaceName,
        totalTasks: workspaceTasks.length,
        aiDistribution: Object.fromEntries(
          Array.from(tasksByAI.entries()).map(([ai, tasks]) => [ai, tasks.length])
        ),
      });

      // Move all tasks to in_progress - different AI providers will run in parallel
      // The KanbanTaskRunner will handle actual execution
      await Promise.all(
        workspaceTasks.map(task => moveTask(task.id, 'in_progress'))
      );

      log.debug(`[Kanban] Started ${workspaceTasks.length} tasks in workspace "${workspaceName}"`);
    } catch (error) {
      log.error('[Kanban] Execute workspace failed:', error);
    } finally {
      setIsExecuteWorkspaceLoading(null);
    }
  }, [tasks, moveTask]);

  const handleAutoExecuteToggle = useCallback((enabled: boolean) => {
    setIsAutoExecuteEnabled(enabled);
    localStorage.setItem('nco-kanban-auto-execute', String(enabled));
  }, []);

  // Auto-execute: when enabled, trigger batch executor's smart mode
  useEffect(() => {
    if (!isAutoExecuteEnabled || isLoading || batchExecutor.progress.isRunning) return;
    if (batchExecutor.analysis.readyCount > 0) {
      batchExecutor.startBatch('smart');
    }
  }, [isAutoExecuteEnabled, batchExecutor.analysis.readyCount, isLoading, batchExecutor.progress.isRunning]);

  useEffect(() => {
    const getWorkspaces = async () => {
      try {
        const response = await fetch('/api/file-tree/workspaces');
        const data = await response.json();
        if (data.workspaces && data.workspaces.length > 0) {
          const validWorkspaces = data.workspaces.filter(
            (ws: any) => ws.name && ws.name !== 'default'
          );
          if (validWorkspaces.length > 0) {
            setAvailableWorkspaces(validWorkspaces);
            // Prioritize current workspace for strict isolation
            const currentWsName = currentWorkspace?.name || 'NCO-Dashboard';
            setExpandedWorkspaces({ [currentWsName]: true });
          } else {
            const fallbackWs = 'NCO-Dashboard';
            setAvailableWorkspaces([{ name: fallbackWs }]);
            setExpandedWorkspaces({ [fallbackWs]: true });
          }
        } else {
          setAvailableWorkspaces([{ name: 'NCO-Dashboard' }]);
          setExpandedWorkspaces({ 'NCO-Dashboard': true });
        }
      } catch (error) {
        log.error("Failed to fetch workspaces:", error);
        setAvailableWorkspaces([{ name: 'NCO-Dashboard' }]);
        setExpandedWorkspaces({ 'NCO-Dashboard': true });
      }
    };
    getWorkspaces();

    // STABILITY FIX (2026-01-17): Wait for workspace context to finish loading
    // This prevents double fetchTasks with different workspace values
    // First fetch would use fallback 'NCO-Dashboard', second would use actual workspace
    // causing tasks to appear then disappear as different workspace data loads
    if (workspaceLoading) {
      log.debug('[KanbanPage] Waiting for workspace context to load...');
      return; // Don't fetch until workspace is determined
    }

    // WORKSPACE ISOLATION: Pass current workspace to filter tasks server-side
    const workspaceName = currentWorkspace?.name || 'NCO-Dashboard';
    log.debug('[KanbanPage] Fetching tasks for workspace:', workspaceName);
    fetchTasks(workspaceName);
  }, [fetchTasks, currentWorkspace, workspaceLoading]);

  // Sync expanded workspaces when currentWorkspace changes (strict isolation)
  useEffect(() => {
    if (currentWorkspace?.name) {
      setExpandedWorkspaces(prev => {
        // Expand current workspace, keep others as-is
        return { ...prev, [currentWorkspace.name]: true };
      });
    }
  }, [currentWorkspace]);

  // WORKSPACE ISOLATION FIX: Reset selectedGroup when workspace changes
  // This allows auto-select to pick the first group from the new workspace
  useEffect(() => {
    if (currentWorkspace?.name && selectedGroup && selectedGroup.workspace !== currentWorkspace.name) {
      log.debug('[KanbanPage] Workspace changed, resetting selectedGroup:', currentWorkspace.name);
      setSelectedGroup(null);
    }
  }, [currentWorkspace, selectedGroup]);

  const sidebarTree = useMemo(() => {
    const workspaceMap = new Map<string, { group: string; count: number }[]>();
    availableWorkspaces.forEach(ws => {
      if (ws.name && ws.name !== 'default') {
        workspaceMap.set(ws.name, []);
      }
    });

    tasks.forEach(task => {
      const workspace = task.workspace;
      if (!workspace || workspace === 'default') return;

      if (!workspaceMap.has(workspace)) {
        workspaceMap.set(workspace, []);
      }
      const groups = workspaceMap.get(workspace)!;
      const group = getFunctionalGroup(task);

      const existingGroup = groups.find(g => g.group === group);
      // Only count incomplete tasks (pending, in_progress, blocked)
      const isIncomplete = task.status !== 'completed';
      if (existingGroup) {
        if (isIncomplete) existingGroup.count++;
      } else {
        groups.push({ group, count: isIncomplete ? 1 : 0 });
      }
    });

    return Array.from(workspaceMap.entries()).map(([workspace, groups]) => ({
      workspace,
      groups: groups.sort((a, b) => a.group.localeCompare(b.group)),
    })).sort((a,b) => a.workspace.localeCompare(b.workspace));
  }, [tasks, availableWorkspaces]);

  // Auto-select current workspace's first group for strict isolation
  useEffect(() => {
    if (!selectedGroup && sidebarTree.length > 0) {
      // Prioritize current workspace for strict isolation
      const currentWsName = currentWorkspace?.name || 'NCO-Dashboard';
      const currentWsTree = sidebarTree.find(ws => ws.workspace === currentWsName);

      if (currentWsTree && currentWsTree.groups.length > 0) {
        // Select from current workspace first
        setSelectedGroup({
          workspace: currentWsTree.workspace,
          group: currentWsTree.groups[0].group
        });
        // Ensure current workspace is expanded
        setExpandedWorkspaces(prev => ({ ...prev, [currentWsName]: true }));
      } else if (sidebarTree[0]?.groups.length > 0) {
        // Fallback to first workspace if current has no groups
        const firstWs = sidebarTree[0];
        setSelectedGroup({
          workspace: firstWs.workspace,
          group: firstWs.groups[0].group
        });
      }
    }
  }, [selectedGroup, sidebarTree, currentWorkspace]);

  // Handle URL parameters for highlighting tasks from Plan export
  // Uses robust retry mechanism with polling for newly created tasks
  useEffect(() => {
    // Only process once
    if (initialHighlightProcessed.current) return;

    const urlParams = new URLSearchParams(window.location.search);
    const highlightTaskId = urlParams.get('highlight');
    const planId = urlParams.get('planId');

    // No highlight parameter, mark as processed immediately
    if (!highlightTaskId) {
      initialHighlightProcessed.current = true;
      return;
    }

    // Helper function to apply highlight to a found task
    const applyHighlight = (taskToHighlight: KanbanTask) => {
      log.debug('[KanbanPage] Found task to highlight:', taskToHighlight.id, taskToHighlight.title);

      // Get the workspace and group for this task
      const workspace = taskToHighlight.workspace || 'NCO-Dashboard';
      const group = getFunctionalGroup(taskToHighlight);

      // Expand the workspace and select the group
      setExpandedWorkspaces(prev => ({ ...prev, [workspace]: true }));
      setSelectedGroup({ workspace, group });

      // Set the highlighted task ID for visual highlighting
      setHighlightedTaskId(highlightTaskId);

      // Select the task to show details panel
      selectTask(highlightTaskId);

      // Clear the URL parameters after processing
      setTimeout(() => {
        window.history.replaceState({}, '', window.location.pathname);
      }, 100);

      // Clear highlight effect after 5 seconds
      setTimeout(() => {
        setHighlightedTaskId(null);
      }, 5000);

      log.debug('[KanbanPage] Task highlighted and selected');
      initialHighlightProcessed.current = true;

      // Clear any pending retry interval
      if (highlightRetryInterval.current) {
        clearInterval(highlightRetryInterval.current);
        highlightRetryInterval.current = null;
      }
    };

    // Try to find the task in current tasks
    const taskToHighlight = tasks.find(t => t.id === highlightTaskId);

    if (taskToHighlight) {
      applyHighlight(taskToHighlight);
      return;
    }

    // Task not found - start/continue retry mechanism
    // Only start retry interval once
    if (!highlightRetryInterval.current && highlightRetryCount.current === 0) {
      log.debug('[KanbanPage] Task not found, starting retry mechanism:', highlightTaskId);

      // Force a fresh fetch immediately
      fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');

      // 🔥 PERFORMANCE FIX: Reduced polling frequency from 500ms to 1000ms
      // Set up polling interval (check every 1000ms for up to 10 seconds = 10 attempts)
      const MAX_RETRIES = 10;

      highlightRetryInterval.current = setInterval(() => {
        highlightRetryCount.current += 1;
        // Reduce console spam - only log every 2nd retry
        if (highlightRetryCount.current % 2 === 0) {
          log.debug(`[KanbanPage] Retry ${highlightRetryCount.current}/${MAX_RETRIES} for task:`, highlightTaskId);
        }

        // Check current tasks in store
        const currentTasks = useKanbanStore.getState().tasks;
        const foundTask = currentTasks.find(t => t.id === highlightTaskId);

        if (foundTask) {
          applyHighlight(foundTask);
        } else if (highlightRetryCount.current >= MAX_RETRIES) {
          // Give up after max retries
          log.warn('[KanbanPage] Task not found after max retries, giving up:', highlightTaskId);
          initialHighlightProcessed.current = true;
          if (highlightRetryInterval.current) {
            clearInterval(highlightRetryInterval.current);
            highlightRetryInterval.current = null;
          }
          // Clear URL params even though task not found
          window.history.replaceState({}, '', window.location.pathname);
        } else if (highlightRetryCount.current % 3 === 0) {
          // Force refresh every 3 seconds (every 3 retries)
          log.debug('[KanbanPage] Forcing task refresh...');
          fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
        }
      }, 1000);
    }

    // Cleanup on unmount
    return () => {
      if (highlightRetryInterval.current) {
        clearInterval(highlightRetryInterval.current);
        highlightRetryInterval.current = null;
      }
    };
  }, [tasks, selectTask, fetchTasks]);

  const selectedGroupColumns = useMemo(() => {
    if (!selectedGroup) return null;
    const filteredTasks = tasks.filter(
      task => task.workspace === selectedGroup.workspace && getFunctionalGroup(task) === selectedGroup.group
    );
    return groupTasksByStatus(filteredTasks);
  }, [tasks, selectedGroup]);

  // Filtered tasks for tree and list views
  const filteredTasksForViews = useMemo(() => {
    if (!selectedGroup) return [];
    return tasks.filter(
      task => task.workspace === selectedGroup.workspace && getFunctionalGroup(task) === selectedGroup.group
    );
  }, [tasks, selectedGroup]);

  const handleCreateTask = useCallback(async (taskData: Partial<KanbanTask>) => {
    const createdTask = await createTask(taskData);

    // If task has planId, link it to the plan for data centralization
    if (taskData.planId && createdTask?.id) {
      linkToKanbanTask(taskData.planId, createdTask.id);
      log.debug('[KanbanPage] Task linked to plan:', taskData.planId, '->', createdTask.id);
    }

    await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
    setShowCreateModal(false);
  }, [createTask, fetchTasks, currentWorkspace, linkToKanbanTask]);
  
  // AI-powered fix for blocked tasks: analyze error and improve prompt
  const getAIFixedPrompt = useCallback(async (task: KanbanTask): Promise<string | null> => {
    if (!task.error || !task.prompt) return null;

    try {
      log.debug('[KanbanPage] Requesting AI fix for blocked task:', task.id);

      const fixPrompt = `You are an AI task repair specialist. Analyze this failed task and provide an IMPROVED prompt that will succeed.

## Original Task
Title: ${task.title}
Original Prompt: ${task.prompt}

## Error Message
${task.error}

## Instructions
1. Analyze why the task failed based on the error message
2. Identify what was wrong with the original prompt
3. Create an improved, more specific prompt that addresses the error
4. Make the prompt clearer, more actionable, and less likely to fail

## Response Format
Respond ONLY with the improved prompt text. No explanations, no markdown, just the fixed prompt.`;

      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai: task.assignedTo || 'gemini',
          message: fixPrompt,
          workspace: task.workspace || 'NCO-Dashboard',
        }),
      });

      if (!response.ok) {
        log.warn('[KanbanPage] AI fix request failed:', response.status);
        return null;
      }

      // Read streamed response
      const reader = response.body?.getReader();
      if (!reader) return null;

      let fixedPrompt = '';
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        // Parse SSE events
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content || data.chunk) {
                fixedPrompt += data.content || data.chunk;
              }
            } catch {
              // Not JSON, might be raw text
              fixedPrompt += line.slice(6);
            }
          }
        }
      }

      const cleanedPrompt = fixedPrompt.trim();
      if (cleanedPrompt.length > 10) {
        log.debug('[KanbanPage] AI provided fixed prompt:', cleanedPrompt.substring(0, 100) + '...');
        return cleanedPrompt;
      }

      return null;
    } catch (error) {
      log.error('[KanbanPage] AI fix error:', error);
      return null;
    }
  }, []);

  const handleTaskExecute = useCallback(async (task: KanbanTask) => {
    log.debug('[KanbanPage] Executing task:', task.id, task.title, 'source:', task.source, 'status:', task.status);

    // For blocked tasks, try AI-powered fix first
    const isBlockedTask = task.status === 'blocked';
    const hasError = !!task.error;
    let improvedPrompt: string | null = null;

    if ((isBlockedTask || hasError) && task.error) {
      log.debug('[KanbanPage] Error/Blocked task detected, attempting AI fix...');
      improvedPrompt = await getAIFixedPrompt(task);
    }

    // For fallback tasks, change source to 'user-triggered' so KanbanTaskRunner picks them up
    // Also reset execution flags to allow fresh execution
    const isFallbackTask = task.source === 'fallback';

    // Always increment retry count to generate new execution key
    // This ensures React creates a new KanbanTaskRunner component instance
    const currentRetryCount = ((task.metadata as any)?._retryCount || 0);

    const updates: Partial<KanbanTask> = {
      status: 'in_progress' as KanbanStatus,
      progress: 0,
      result: undefined,
      error: undefined,
      // If AI provided an improved prompt, use it
      ...(improvedPrompt && {
        prompt: improvedPrompt,
        description: improvedPrompt,
      }),
      metadata: {
        ...task.metadata,
        _needsReview: false,
        _autoExecuteAttempted: false, // Reset to allow KanbanTaskRunner to pick it up
        _executionStartedAt: new Date().toISOString(),
        // Always increment retry count to force new component instance
        _retryCount: currentRetryCount + 1,
        // Track AI fix attempt for error/blocked tasks
        ...((isBlockedTask || hasError) && {
          _previousError: task.error,
          _aiFixApplied: !!improvedPrompt,
        }),
      },
      // Change source from 'fallback' to 'user-triggered' for explicit execution
      ...(isFallbackTask && { source: 'user-triggered' }),
    };

    // Update local store first
    await updateTask(task.id, updates);

    // CRITICAL: Persist error clearing to backend to prevent fetchTasks from restoring old error
    // This ensures the backend also knows the error is cleared
    try {
      await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'in_progress',
          error: null, // Explicitly clear error on backend
          progress: 0,
          result: null,
          ...(improvedPrompt && {
            prompt: improvedPrompt,
            description: improvedPrompt,
          }),
        }),
      });
      log.debug('[KanbanPage] Task persisted to backend:', task.id);
    } catch (error) {
      log.warn('[KanbanPage] Failed to persist task update to backend:', error);
      // Continue anyway - local state is updated
    }

    log.debug('[KanbanPage] Task updated for execution:', task.id, 'retry:', currentRetryCount + 1, improvedPrompt ? '(AI-fixed)' : '(manual retry)');
  }, [updateTask, getAIFixedPrompt]);

  // handleRetryErrors removed — now handled by batchExecutor.startBatch('retry')

  const handleDragEnd = useCallback(async (taskId: string, newStatus: KanbanStatus) => {
    await moveTask(taskId, newStatus);
  }, [moveTask]);

  const handleDeleteAllInColumn = useCallback(async (columnId: string) => {
    const tasksInColumn = tasks.filter(t => t.status === columnId);
    for (const task of tasksInColumn) {
      await deleteTask(task.id);
    }
    await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
  }, [tasks, deleteTask, fetchTasks, currentWorkspace]);

  const handleExecuteAllInColumn = useCallback(async (columnId: string) => {
    const tasksInColumn = tasks.filter(t => t.status === columnId && (t.status === 'pending' || t.status === 'blocked'));
    for (const task of tasksInColumn) {
      // Use AI-powered fix for blocked tasks
      if (task.status === 'blocked') {
        await handleTaskExecute(task);
      } else {
        await moveTask(task.id, 'in_progress');
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    // NOTE: Don't call fetchTasks() - optimistic update is sufficient
    // KanbanTaskRunner handles execution and status updates
  }, [tasks, moveTask, handleTaskExecute]);

  const handleTaskDelete = useCallback(async (task: KanbanTask) => {
    log.debug('[KanbanPage] handleTaskDelete called for task:', task.id, task.title);

    // Optimistic UI update: remove immediately from local store
    removeTask(task.id);

    try {
      await deleteTask(task.id);
      log.debug('[KanbanPage] Task deleted successfully (backend):', task.id);
    } catch (error) {
      log.error('[KanbanPage] Failed to delete task:', task.id, error);
      // Backend delete failed – re-sync from server so UI/DB stay consistent
      try {
        await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
      } catch (refreshError) {
        log.error('[KanbanPage] Failed to refresh tasks after delete error:', refreshError);
      }
    }
  }, [deleteTask, removeTask, fetchTasks, currentWorkspace]);

  const handleTaskClone = useCallback(async (task: KanbanTask) => {
    await createTask({
      title: `${task.title} (Copy)`,
      description: task.description,
      workspace: task.workspace,
      assignedTo: task.assignedTo,
      priority: task.priority,
      tags: task.tags,
      status: 'pending',
    });
    await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
  }, [createTask, fetchTasks, currentWorkspace]);

  const handleTaskPriorityChange = useCallback(async (task: KanbanTask, priority: KanbanTask['priority']) => {
    await updateTask(task.id, { priority });
  }, [updateTask]);

  const handleTaskDiscuss = useCallback((task: KanbanTask) => {
    const discussionTopic = `Task Discussion: ${task.title}`;
    window.open(`/realtime-discussion?topic=${encodeURIComponent(discussionTopic)}&taskId=${task.id}`, '_blank');
  }, []);

  // Delete all tasks in a specific group (Plan or functional group)
  const handleDeleteGroup = useCallback(async (workspace: string, group: string) => {
    log.debug('[KanbanPage] handleDeleteGroup called:', { workspace, group });
    log.debug('[KanbanPage] Total tasks:', tasks.length);

    const tasksInGroup = tasks.filter(
      task => {
        const taskWorkspace = task.workspace;
        const taskGroup = getFunctionalGroup(task);
        const matches = taskWorkspace === workspace && taskGroup === group;
        log.debug('[KanbanPage] Task check:', task.id, { taskWorkspace, taskGroup, matches });
        return matches;
      }
    );

    log.debug('[KanbanPage] Tasks in group:', tasksInGroup.length);

    if (tasksInGroup.length === 0) {
      log.debug('[KanbanPage] No tasks found in group, returning');
      alert(`No tasks found in group "${group}" with workspace "${workspace}"`);
      return;
    }

    if (!confirm(`Delete all ${tasksInGroup.length} tasks in "${group}"?`)) {
      log.debug('[KanbanPage] User cancelled deletion');
      return;
    }

    log.debug('[KanbanPage] Deleting', tasksInGroup.length, 'tasks from group:', group);

    try {
      for (const task of tasksInGroup) {
        log.debug('[KanbanPage] Deleting task:', task.id);
        await deleteTask(task.id);
        log.debug('[KanbanPage] Task deleted:', task.id);
      }
      log.debug('[KanbanPage] All tasks deleted, fetching updated list...');
      await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
      log.debug('[KanbanPage] Tasks refreshed');
    } catch (error) {
      log.error('[KanbanPage] Error deleting group:', error);
      alert(`Failed to delete tasks: ${error}`);
    }

    // Clear selection if the deleted group was selected
    if (selectedGroup?.workspace === workspace && selectedGroup?.group === group) {
      setSelectedGroup(null);
    }
  }, [tasks, deleteTask, fetchTasks, selectedGroup, currentWorkspace]);

  // Reset stuck in_progress task back to pending
  const handleTaskResetStatus = useCallback((task: KanbanTask) => {
    log.debug('[KanbanPage] Resetting stuck task:', task.id, task.title);
    updateTask(task.id, {
      status: 'pending',
      progress: 0,
      result: undefined,
      error: undefined,
      metadata: {
        ...task.metadata,
        _autoExecuteAttempted: false,
        _recoveredFromStuck: true,
        _recoveredAt: new Date().toISOString(),
      },
    });
  }, [updateTask]);

  return (
    <div className="h-screen bg-gray-50 dark:bg-gray-900 flex flex-col overflow-hidden">
      <div className="flex-shrink-0 border-b bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm z-30">
        <div className="w-full px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Task Board</h1>
              <div className="flex items-center gap-2">
                <p className="text-muted-foreground text-sm">Select a functional group from the sidebar to view tasks.</p>
                {/* Workspace Badge for strict isolation indicator */}
                <span className="px-2 py-0.5 text-xs bg-primary/10 text-primary rounded-full flex items-center gap-1">
                  <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                  {currentWorkspace?.name || 'NCO-Dashboard'}
                </span>
              </div>
            </div>
          </div>
          <KanbanToolbar
            onCreateTask={() => setShowCreateModal(true)}
            onRefresh={() => fetchTasks(currentWorkspace?.name || 'NCO-Dashboard')}
            isRefreshing={isLoading}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            sortBy='recent'
            onSortChange={() => {}}
            batchExecutor={batchExecutor}
            isAutoExecuteEnabled={isAutoExecuteEnabled}
            onAutoExecuteToggle={handleAutoExecuteToggle}
          />

          {/* Running Tasks Banner - Show when tasks are executing */}
          {/* SYNC FIX: Now filters by selectedGroup to match KanbanBoard view */}
          <RunningTasksBanner
            tasks={tasks}
            onTaskClick={(id) => selectTask(id)}
            onTaskReset={handleTaskResetStatus}
            selectedGroup={selectedGroup}
            getTaskGroup={getFunctionalGroup}
          />

          {/* Plan Filter Banner - Show when filtering by planId from URL */}
          {(urlPlanIdFilter || urlStatusFilter) && (
            <div className="px-4 py-2 bg-purple-50 dark:bg-purple-900/20 border-b border-purple-200 dark:border-purple-800 flex items-center justify-between">
              <div className="flex items-center gap-3 text-sm">
                <Filter className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span className="text-purple-700 dark:text-purple-300">
                  Filtered by Plan
                  {urlPlanIdFilter && (
                    <span className="ml-2 px-2 py-0.5 bg-purple-100 dark:bg-purple-800 rounded text-xs font-mono">
                      {urlPlanIdFilter.length > 20 ? urlPlanIdFilter.slice(0, 20) + '...' : urlPlanIdFilter}
                    </span>
                  )}
                  {urlStatusFilter && (
                    <span className="ml-2 px-2 py-0.5 bg-blue-100 dark:bg-blue-800 rounded text-xs capitalize">
                      {urlStatusFilter.replace('_', ' ')}
                    </span>
                  )}
                </span>
                <span className="text-purple-500 dark:text-purple-400">
                  ({filteredByUrlTasks.length} tasks)
                </span>
              </div>
              <button
                onClick={() => {
                  setUrlPlanIdFilter(null);
                  setUrlStatusFilter(null);
                  // Clear URL params
                  window.history.replaceState({}, '', window.location.pathname);
                }}
                className="flex items-center gap-1 px-2 py-1 text-xs text-purple-600 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-800 rounded"
              >
                <X className="h-3 w-3" />
                Clear Filter
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="w-full flex-1 min-h-0 flex flex-col overflow-hidden">
        <TwoColumnLayout
          storageKey="kanban-layout"
          defaultLeftSize={20}
          minLeftSize={15}
          maxLeftSize={35}
          leftCollapsible={true}
          leftPanelHeader={
            <div className="flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-blue-500" />
              <span className="font-semibold text-gray-800 dark:text-gray-100">Workspaces</span>
            </div>
          }
          leftPanel={
            <div className="p-3 space-y-2 overflow-y-auto h-full">
              {sidebarTree.map(({ workspace, groups }) => (
                <div key={workspace}>
                  <div className="flex items-center gap-1">
                    <button
                      className="flex-1 flex justify-between items-center text-left px-2 py-2 rounded-md font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                      onClick={() => {
                        setExpandedWorkspaces(prev => ({...prev, [workspace]: !prev[workspace]}));
                        // WORKSPACE ISOLATION FIX: Also update current workspace to trigger task refetch
                        if (currentWorkspace?.name !== workspace) {
                          setCurrentWorkspace(workspace);
                        }
                      }}
                    >
                      <span className="truncate">{workspace}</span>
                      <ChevronRight className={cn("w-5 h-5 transition-transform flex-shrink-0", expandedWorkspaces[workspace] && "rotate-90")} />
                    </button>
                    {/* Execute All Workspace Tasks Button */}
                    {(() => {
                      const workspacePendingCount = tasks.filter(
                        t => t.workspace === workspace && (t.status === 'pending' || t.status === 'blocked')
                      ).length;
                      if (workspacePendingCount === 0) return null;
                      const isLoading = isExecuteWorkspaceLoading === workspace;
                      return (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExecuteAllWorkspace(workspace);
                          }}
                          disabled={isLoading}
                          className={cn(
                            "p-1.5 rounded-md transition-all",
                            isLoading
                              ? "bg-yellow-500/20 text-yellow-500 cursor-wait"
                              : "bg-green-500/20 hover:bg-green-500/30 text-green-500 hover:text-green-400"
                          )}
                          title={`전체 실행: ${workspacePendingCount}개 태스크 (병렬 실행)`}
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Zap className="h-4 w-4" />
                          )}
                        </button>
                      );
                    })()}
                  </div>
                  {expandedWorkspaces[workspace] && (
                    <div className="pl-3 mt-1 space-y-1">
                      {groups.map(({ group, count }) => {
                        const isSelected = selectedGroup?.workspace === workspace && selectedGroup?.group === group;
                        return (
                          <div
                            key={group}
                            className={cn(
                              "w-full px-3 py-2 rounded-md text-sm transition-colors flex items-center justify-between group/item",
                              isSelected
                                ? "bg-blue-600 text-white"
                                : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            )}
                          >
                            <button
                              onClick={() => {
                                // WORKSPACE ISOLATION FIX: Sync workspace context when selecting group from different workspace
                                if (currentWorkspace?.name !== workspace) {
                                  setCurrentWorkspace(workspace);
                                }
                                setSelectedGroup({ workspace, group });
                              }}
                              className="flex items-center min-w-0 flex-1 text-left"
                            >
                              <SubgroupIcon groupName={group} />
                              <span className="truncate">{group}</span>
                            </button>
                            <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                              <span className={cn("text-xs font-mono px-2 py-0.5 rounded-full", isSelected ? "bg-blue-500" : "bg-gray-200 dark:bg-gray-600")}>
                                {count}
                              </span>
                              {/* Copy Task IDs Button - For all groups */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  // Get all task IDs in this group
                                  const groupTaskIds = tasks
                                    .filter(t => t.workspace === workspace && getFunctionalGroup(t) === group)
                                    .map(t => t.id);
                                  if (groupTaskIds.length > 0) {
                                    const idsText = groupTaskIds.join('\n');
                                    navigator.clipboard.writeText(idsText);
                                    log.debug('[KanbanPage] Copied', groupTaskIds.length, 'task IDs for group:', group);
                                  }
                                }}
                                className={cn(
                                  "p-1.5 rounded-md transition-all cursor-pointer opacity-0 group-hover/item:opacity-100",
                                  isSelected
                                    ? "bg-blue-500/20 hover:bg-blue-400 text-white"
                                    : "bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-400"
                                )}
                                title={`Copy all task IDs (${count} tasks)`}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              {/* Copy Session ID Button - Only for Plan groups */}
                              {group.startsWith('Plan:') && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    const sessionId = extractSessionId(group, tasks);
                                    if (sessionId) {
                                      navigator.clipboard.writeText(sessionId);
                                      log.debug('[KanbanPage] Copied session ID:', sessionId);
                                    }
                                  }}
                                  className={cn(
                                    "p-1.5 rounded-md transition-all cursor-pointer",
                                    isSelected
                                      ? "bg-blue-500/20 hover:bg-blue-400 text-white"
                                      : "bg-blue-100 dark:bg-blue-900/30 hover:bg-blue-200 dark:hover:bg-blue-800/50 text-blue-500"
                                  )}
                                  title={`Copy session ID: ${extractSessionId(group, tasks) || group}`}
                                >
                                  <GitBranch className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {/* Group Delete Button - Always visible for debugging */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  log.debug('[KanbanPage] Delete button clicked for:', workspace, group);
                                  handleDeleteGroup(workspace, group);
                                }}
                                className={cn(
                                  "p-1.5 rounded-md transition-all cursor-pointer",
                                  isSelected
                                    ? "bg-red-500/20 hover:bg-red-500 text-white"
                                    : "bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-800/50 text-red-500"
                                )}
                                title={`Delete all ${count} tasks in "${group}"`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          }
          rightPanel={
            <div className="h-full overflow-auto flex flex-col min-w-0 w-full">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedGroup ? `${selectedGroup.workspace}-${selectedGroup.group}-${viewMode}` : 'empty'}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.2 }}
                  className="h-full flex-1 min-h-0 min-w-0 flex flex-col overflow-x-auto"
                >
                  {selectedGroup ? (
                    <>
                      {/* Board View (Default Kanban) */}
                      {viewMode === 'board' && selectedGroupColumns && (
                        <KanbanBoard
                          columns={selectedGroupColumns}
                          onDragEnd={handleDragEnd}
                          onViewTaskDetails={(task: KanbanTaskType) => selectTask(task.id)}
                          selectedTaskId={selectedTaskId ?? undefined}
                          highlightedTaskId={highlightedTaskId ?? undefined}
                          onCreateTask={() => setShowCreateModal(true)}
                          isLoading={isLoading}
                          onTaskExecute={handleTaskExecute}
                          onDeleteAll={handleDeleteAllInColumn}
                          onExecuteAll={handleExecuteAllInColumn}
                          onTaskDelete={handleTaskDelete}
                          onTaskClone={handleTaskClone}
                          onTaskPriorityChange={handleTaskPriorityChange}
                          onTaskDiscuss={handleTaskDiscuss}
                          onTaskResetStatus={handleTaskResetStatus}
                        />
                      )}
                      {/* Tree View (Hierarchy) */}
                      {viewMode === 'tree' && (
                        <KanbanHierarchyView
                          tasks={filteredTasksForViews}
                          onTaskClick={(id) => selectTask(id)}
                          selectedTaskId={selectedTaskId}
                          onTaskExecute={handleTaskExecute}
                        />
                      )}
                      {/* List View (Table) */}
                      {viewMode === 'list' && (
                        <KanbanListView
                          tasks={filteredTasksForViews}
                          onTaskClick={(id) => selectTask(id)}
                          selectedTaskId={selectedTaskId}
                          onStatusChange={(id, status) => moveTask(id, status)}
                          onTaskExecute={handleTaskExecute}
                          onTaskDelete={handleTaskDelete}
                        />
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full min-h-[60vh] border-2 border-dashed rounded-lg bg-gray-50 dark:bg-gray-800/50">
                      <LayoutDashboard className="w-16 h-16 text-gray-400 dark:text-gray-500" />
                      <p className="mt-4 text-lg font-medium text-gray-500 dark:text-gray-400">Select a group from the sidebar</p>
                      <p className="text-sm text-gray-400 dark:text-gray-500">The kanban board for the selected group will be displayed here.</p>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          }
        />

        <AnimatePresence>
          {detailsPanelOpen && selectedTask && (
            <Suspense fallback={<div className="fixed right-0 top-0 bottom-0 w-96 bg-card border-l shadow-2xl z-50 animate-pulse" />}>
              <TaskDetails
                task={selectedTask}
                onClose={closeDetailsPanel}
                onUpdate={async (updates: Partial<KanbanTaskType>) => {
                  await saveTask(selectedTask.id, updates);
                  await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
                }}
                onDelete={async () => {
                  await deleteTask(selectedTask.id);
                  await fetchTasks(currentWorkspace?.name || 'NCO-Dashboard');
                }}
                onRetry={() => handleTaskExecute(selectedTask)}
              />
            </Suspense>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showCreateModal && (
          <CreateTaskModal
            onClose={() => setShowCreateModal(false)}
            onCreate={handleCreateTask}
            availableWorkspaces={availableWorkspaces}
            plans={plans.map(p => ({ id: p.id, title: p.title }))}
          />
        )}
      </AnimatePresence>

      {tasksToRun.map(task => (
        <KanbanTaskRunner key={task.executionKey} task={task} />
      ))}
    </div>
  );
}

function CreateTaskModal({ onClose, onCreate, availableWorkspaces, plans }: { onClose: () => void; onCreate: (task: Partial<KanbanTask>) => Promise<void>; availableWorkspaces: any[]; plans?: { id: string; title: string }[]; }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [workspace, setWorkspace] = useState('');
  const [assignedTo, setAssignedTo] = useState<AIProvider | null>(null);
  const [priority, setPriority] = useState<KanbanTask['priority']>('medium');
  const [planId, setPlanId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (availableWorkspaces.length > 0) {
      setWorkspace(availableWorkspaces[0].name);
    }
  }, [availableWorkspaces]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !workspace.trim() || !assignedTo) return;
    setIsSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim() || undefined,
        workspace: workspace.trim(),
        assignedTo,
        priority,
        status: 'pending',
        planId: planId || undefined,
        metadata: planId ? { planId, source: 'kanban-modal' } : { source: 'kanban-modal' },
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-xl shadow-2xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <form onSubmit={handleSubmit}>
          <div className="flex items-center justify-between p-4 border-b dark:border-gray-700">
            <h2 className="font-semibold text-lg text-gray-800 dark:text-gray-100">Create New Task</h2>
            <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"><X className="h-5 w-5" /></button>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-600 dark:text-gray-300">Title *</label>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter task title..." className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" autoFocus />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-600 dark:text-gray-300">Workspace *</label>
              <select
                value={workspace}
                onChange={(e) => setWorkspace(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableWorkspaces.map(ws => (
                  <option key={ws.name} value={ws.name}>{ws.name}</option>
                ))}
              </select>
            </div>
            {/* Plan Selector - Link task to plan for data centralization */}
            {plans && plans.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-1 text-gray-600 dark:text-gray-300">Link to Plan</label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">No plan (standalone task)</option>
                  {plans.map(plan => (
                    <option key={plan.id} value={plan.id}>{plan.title}</option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground mt-1">Link this task to a plan for grouped management.</p>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-600 dark:text-gray-300">Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Enter task description or prompt..." rows={4} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              <p className="text-xs text-muted-foreground mt-1">Hint: Include keywords like 'monitor' or 'download' to auto-assign a group.</p>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-600 dark:text-gray-300">Assign AI * <span className="text-xs font-normal text-red-500">(Required)</span></label>
              <AgentSelector selectedProvider={assignedTo} onChange={setAssignedTo} showLabel={false} />
              {!assignedTo && <p className="text-xs text-red-500 mt-1">Please select an AI provider</p>}
            </div>
          </div>
          <div className="flex justify-end gap-2 p-4 border-t dark:border-gray-700">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm border dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">Cancel</button>
            <button type="submit" disabled={!title.trim() || !workspace.trim() || !assignedTo || isSubmitting} className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50">
              {isSubmitting ? <><Loader2 className="h-4 w-4 animate-spin" />Creating...</> : <><Plus className="h-4 w-4" />Create Task</>}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

function StatusBadge({ status }: { status: KanbanStatus }) {
  const statusConfig: Record<KanbanStatus, string> = {
    pending: 'bg-gray-500/10 text-gray-500',
    in_progress: 'bg-blue-500/10 text-blue-500',
    blocked: 'bg-red-500/10 text-red-500',
    completed: 'bg-green-500/10 text-green-500',
  };
  return <span className={cn('px-2 py-1 rounded-full text-xs font-medium', statusConfig[status])}>{status.replace('_', ' ')}</span>;
}
function getPriorityColor(priority: KanbanTask['priority']): string {
  const colorMap: Record<NonNullable<KanbanTask['priority']>, string> = {
    critical: 'bg-red-500 text-white', high: 'bg-orange-500 text-white', medium: 'bg-yellow-500 text-white', low: 'bg-green-500 text-white'
  }
  return priority ? colorMap[priority] : 'bg-gray-400';
}

// ============ Hierarchy View Component ============

interface KanbanHierarchyViewProps {
  tasks: KanbanTask[];
  onTaskClick: (id: string) => void;
  selectedTaskId: string | null;
  onTaskExecute: (task: KanbanTask) => void;
}

function KanbanHierarchyView({ tasks, onTaskClick, selectedTaskId, onTaskExecute }: KanbanHierarchyViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Build tree structure - group by planId or functional group
  const tree = useMemo(() => {
    const groups: Record<string, KanbanTask[]> = {};

    tasks.forEach(task => {
      const group = getFunctionalGroup(task);
      if (!groups[group]) groups[group] = [];
      groups[group].push(task);
    });

    return Object.entries(groups).map(([groupName, groupTasks]) => ({
      name: groupName,
      tasks: groupTasks.sort((a, b) => {
        const priorityOrder: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
        return (priorityOrder[a.priority || 'medium'] || 2) - (priorityOrder[b.priority || 'medium'] || 2);
      }),
    }));
  }, [tasks]);

  const toggleExpand = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  if (tasks.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <div className="text-center">
          <GitBranch className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No tasks found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto space-y-2 p-4">
      {tree.map(group => {
        const isExpanded = expandedIds.has(group.name) || tree.length === 1;
        const pendingCount = group.tasks.filter(t => t.status === 'pending').length;
        const completedCount = group.tasks.filter(t => t.status === 'completed').length;

        return (
          <div key={group.name} className="border rounded-lg bg-card overflow-hidden">
            <button
              onClick={(e) => toggleExpand(group.name, e)}
              className="w-full flex items-center gap-3 px-4 py-3 bg-muted/50 hover:bg-muted transition-colors"
            >
              <ChevronRight className={cn('w-4 h-4 transition-transform', isExpanded && 'rotate-90')} />
              <GitBranch className="w-4 h-4 text-purple-500" />
              <span className="flex-1 text-left font-medium">{group.name}</span>
              <span className="text-xs text-muted-foreground">
                {pendingCount > 0 && <span className="text-amber-500 mr-2">{pendingCount} pending</span>}
                {completedCount > 0 && <span className="text-green-500">{completedCount} done</span>}
              </span>
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-mono">
                {group.tasks.length}
              </span>
            </button>

            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: 'auto' }}
                  exit={{ height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="divide-y">
                    {group.tasks.map(task => (
                      <div
                        key={task.id}
                        onClick={() => onTaskClick(task.id)}
                        className={cn(
                          'flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors',
                          selectedTaskId === task.id
                            ? 'bg-primary/10 border-l-2 border-primary'
                            : 'hover:bg-muted/50'
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{task.title || task.taskName}</p>
                          {task.description && (
                            <p className="text-xs text-muted-foreground truncate mt-0.5">{task.description}</p>
                          )}
                        </div>
                        {task.assignedTo && (
                          <span className="text-xs bg-muted px-2 py-1 rounded">{task.assignedTo}</span>
                        )}
                        <StatusBadge status={task.status} />
                        {task.status === 'pending' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onTaskExecute(task); }}
                            className="p-1.5 bg-green-600 hover:bg-green-700 text-white rounded transition-colors"
                            title="Execute task"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

// ============ List View Component ============

interface KanbanListViewProps {
  tasks: KanbanTask[];
  onTaskClick: (id: string) => void;
  selectedTaskId: string | null;
  onStatusChange: (id: string, status: KanbanStatus) => void;
  onTaskExecute: (task: KanbanTask) => void;
  onTaskDelete: (task: KanbanTask) => void;
}

const STATUS_OPTIONS: KanbanStatus[] = ['pending', 'in_progress', 'blocked', 'completed'];

function KanbanListView({
  tasks,
  onTaskClick,
  selectedTaskId,
  onStatusChange,
  onTaskExecute,
  onTaskDelete,
}: KanbanListViewProps) {
  if (tasks.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <div className="text-center">
          <List className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No tasks found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted sticky top-0 z-10">
          <tr>
            <th className="text-left px-4 py-3 font-medium">Title</th>
            <th className="text-left px-4 py-3 font-medium w-36">Status</th>
            <th className="text-left px-4 py-3 font-medium">Assigned To</th>
            <th className="text-left px-4 py-3 font-medium">Priority</th>
            <th className="text-left px-4 py-3 font-medium">Created</th>
            <th className="text-center px-4 py-3 font-medium w-24">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map(task => (
            <tr
              key={task.id}
              onClick={() => onTaskClick(task.id)}
              className={cn(
                'border-b cursor-pointer transition-colors',
                selectedTaskId === task.id
                  ? 'bg-primary/5'
                  : 'hover:bg-muted/50'
              )}
            >
              <td className="px-4 py-3 font-medium truncate max-w-xs">
                {task.title || task.taskName}
              </td>
              <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                <select
                  value={task.status}
                  onChange={(e) => onStatusChange(task.id, e.target.value as KanbanStatus)}
                  className={cn(
                    'px-2 py-1 rounded text-xs font-medium border-0 cursor-pointer',
                    'bg-transparent hover:bg-muted focus:ring-1 focus:ring-primary',
                    task.status === 'completed' && 'text-green-600',
                    task.status === 'in_progress' && 'text-blue-600',
                    task.status === 'blocked' && 'text-red-600',
                    task.status === 'pending' && 'text-slate-600'
                  )}
                >
                  {STATUS_OPTIONS.map(s => (
                    <option key={s} value={s}>{s.replace('_', ' ')}</option>
                  ))}
                </select>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {task.assignedTo || '-'}
              </td>
              <td className="px-4 py-3">
                {task.priority ? (
                  <span className={cn(
                    'px-2 py-0.5 rounded text-xs font-medium capitalize',
                    task.priority === 'critical' && 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
                    task.priority === 'high' && 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
                    task.priority === 'medium' && 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
                    task.priority === 'low' && 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
                  )}>
                    {task.priority}
                  </span>
                ) : '-'}
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {task.createdAt ? new Date(task.createdAt).toLocaleDateString() : '-'}
              </td>
              <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-center gap-1">
                  {(task.status === 'pending' || task.status === 'blocked') && (
                    <button
                      onClick={() => onTaskExecute(task)}
                      className="p-1.5 bg-green-600 hover:bg-green-700 text-white rounded transition-colors"
                      title="Execute task"
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    onClick={() => onTaskDelete(task)}
                    className="p-1.5 bg-red-600 hover:bg-red-700 text-white rounded transition-colors"
                    title="Delete task"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============ Running Tasks Banner Component ============

interface RunningTasksBannerProps {
  tasks: KanbanTask[];
  onTaskClick: (id: string) => void;
  onTaskReset: (task: KanbanTask) => void;
  /** If provided, only show tasks from this group. If null, show all in_progress tasks. */
  selectedGroup?: { workspace: string; group: string } | null;
  /** Function to get functional group for a task */
  getTaskGroup?: (task: KanbanTask) => string;
}

function RunningTasksBanner({ tasks, onTaskClick, onTaskReset, selectedGroup, getTaskGroup }: RunningTasksBannerProps) {
  const runningTasks = useMemo(() => {
    const inProgressTasks = tasks.filter(t => t.status === 'in_progress');

    // If selectedGroup is provided, filter to match that group
    if (selectedGroup && getTaskGroup) {
      return inProgressTasks.filter(t =>
        t.workspace === selectedGroup.workspace &&
        getTaskGroup(t) === selectedGroup.group
      );
    }

    return inProgressTasks;
  }, [tasks, selectedGroup, getTaskGroup]);

  // Analyze working vs waiting status
  const taskStatus = useMemo(() => {
    const now = Date.now();
    return runningTasks.map(task => {
      const stats = (task.metadata as Record<string, unknown>)?._streamingStats as {
        lastChunkAt?: string;
        startedAt?: string;
      } | undefined;
      const executionStartedAt = (task.metadata as Record<string, unknown>)?._executionStartedAt as string | undefined;
      const lastChunkTime = stats?.lastChunkAt ? new Date(stats.lastChunkAt).getTime() : 0;
      const startedTime = stats?.startedAt ? new Date(stats.startedAt).getTime() :
                          executionStartedAt ? new Date(executionStartedAt).getTime() : 0;

      // STABILITY FIX (2026-01-17): Consider task as "working" if:
      // 1. It received a chunk within last 5 seconds, OR
      // 2. It was started within last 30 seconds (initial grace period)
      const hasRecentChunk = lastChunkTime > 0 && (now - lastChunkTime) < 5000;
      const recentlyStarted = startedTime > 0 && (now - startedTime) < 30000;
      const isWorking = hasRecentChunk || recentlyStarted;
      const isParallel = (task.metadata as Record<string, unknown>)?._isParallelExecution === true ||
                         (task.executionMode === 'parallel') ||
                         (task.assignedAIs && task.assignedAIs.length > 1);
      const batchId = (task.metadata as Record<string, unknown>)?._batchId as string | undefined;
      const phaseIndex = task.phaseIndex ?? ((task.metadata as Record<string, unknown>)?.phaseIndex as number | undefined);

      return {
        task,
        isWorking,
        isParallel,
        batchId,
        phaseIndex,
        lastChunkTime,
      };
    });
  }, [runningTasks]);

  // Count working vs waiting
  const workingCount = taskStatus.filter(s => s.isWorking).length;
  const waitingCount = taskStatus.filter(s => !s.isWorking).length;
  const parallelCount = taskStatus.filter(s => s.isParallel).length;

  // Group running tasks by AI provider
  const tasksByAI = useMemo(() => {
    const grouped = new Map<string, typeof taskStatus>();
    taskStatus.forEach(status => {
      const ai = status.task.assignedTo || 'auto';
      if (!grouped.has(ai)) grouped.set(ai, []);
      grouped.get(ai)!.push(status);
    });
    return grouped;
  }, [taskStatus]);

  // Identify stuck tasks using adaptive thresholds
  const stuckTasks = useMemo(() => {
    return taskStatus.filter(s => {
      if (s.isWorking) return false;
      // Use adaptive stuck detection based on task type
      const stuckInfo = isTaskStuck(s.task);
      return stuckInfo.isStuck;
    }).map(s => ({
      ...s,
      stuckInfo: isTaskStuck(s.task),
    }));
  }, [taskStatus]);

  if (runningTasks.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className={cn(
        "mt-4 p-4 rounded-xl backdrop-blur-sm max-h-[240px] overflow-hidden",
        stuckTasks.length > 0
          ? "bg-gradient-to-r from-yellow-500/10 via-orange-500/10 to-red-500/10 border border-yellow-500/30"
          : "bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-purple-500/10 border border-blue-500/20"
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="relative">
            {stuckTasks.length > 0 ? (
              <Clock className="h-5 w-5 text-yellow-500" />
            ) : (
              <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
            )}
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className={cn(
                "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                stuckTasks.length > 0 ? "bg-yellow-400" : "bg-blue-400"
              )} />
              <span className={cn(
                "relative inline-flex rounded-full h-3 w-3",
                stuckTasks.length > 0 ? "bg-yellow-500" : "bg-blue-500"
              )} />
            </span>
          </div>
          <h3 className={cn(
            "font-semibold",
            stuckTasks.length > 0 ? "text-yellow-600 dark:text-yellow-400" : "text-blue-600 dark:text-blue-400"
          )}>
            실행 중인 태스크
            <span className={cn(
              "ml-2 px-2 py-0.5 text-xs text-white rounded-full",
              stuckTasks.length > 0 ? "bg-yellow-500" : "bg-blue-500"
            )}>
              {runningTasks.length}
            </span>
          </h3>
          {/* Show selected group context */}
          {selectedGroup && (
            <span className="text-xs text-muted-foreground">
              ({selectedGroup.group})
            </span>
          )}
        </div>
        {/* Status Summary - Working/Waiting/Parallel */}
        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-green-500/10 border border-green-500/20">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <span className="font-medium text-green-600 dark:text-green-400">작업중 {workingCount}</span>
          </div>
          <div className={cn(
            "flex items-center gap-1.5 px-2 py-1 rounded-full border",
            waitingCount > 0 && workingCount === 0
              ? "bg-red-500/10 border-red-500/30"
              : "bg-yellow-500/10 border-yellow-500/20"
          )}>
            <Clock className={cn(
              "h-3 w-3",
              waitingCount > 0 && workingCount === 0 ? "text-red-500" : "text-yellow-500"
            )} />
            <span className={cn(
              "font-medium",
              waitingCount > 0 && workingCount === 0
                ? "text-red-600 dark:text-red-400"
                : "text-yellow-600 dark:text-yellow-400"
            )}>
              대기 {waitingCount}
            </span>
          </div>
          {parallelCount > 0 && (
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-purple-500/10 border border-purple-500/20">
              <GitBranch className="h-3 w-3 text-purple-500" />
              <span className="font-medium text-purple-600 dark:text-purple-400">병렬 {parallelCount}</span>
            </div>
          )}
          <span className="text-muted-foreground">
            {tasksByAI.size}개 AI
          </span>
        </div>
      </div>

      {/* Warning for stuck tasks with adaptive detection info */}
      {stuckTasks.length > 0 && (
        <div className="mb-2 p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-xs text-yellow-700 dark:text-yellow-300">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="h-4 w-4 flex-shrink-0" />
            <span>
              <strong>{stuckTasks.length}개 태스크</strong>가 응답 없이 대기 중입니다.
              리셋 버튼을 눌러 다시 시도하세요.
            </span>
          </div>
          <div className="pl-6 space-y-0.5 text-[10px] text-yellow-600 dark:text-yellow-400">
            {stuckTasks.slice(0, 3).map(s => (
              <div key={s.task.id} className="flex items-center gap-1">
                <span className="truncate max-w-[150px]">{s.task.title?.slice(0, 20) || s.task.id.slice(0, 8)}</span>
                <span className="text-yellow-500">-</span>
                <span className="truncate">{s.stuckInfo?.reason?.slice(0, 40) || '응답 없음'}</span>
              </div>
            ))}
            {stuckTasks.length > 3 && (
              <div className="text-yellow-500">...외 {stuckTasks.length - 3}개 더</div>
            )}
          </div>
        </div>
      )}

      {/* AI Provider Cards - Compact horizontal scroll */}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {Array.from(tasksByAI.entries()).map(([ai, aiTasksStatus]) => {
          const providerName = ai.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
          const aiIcons: Record<string, string> = {
            'claude-code': '🤖',
            'gemini': '✨',
            'gemini-api': '💎',
            'ollama': '🦙',
            'cursor-agent': '📝',
            'aider': '🔧',
            'copilot': '🚁',
            'opencode': '🌐',
            'codex': '💻',
            'auto': '⚡',
          };
          const aiWorkingCount = aiTasksStatus.filter(s => s.isWorking).length;
          const aiWaitingCount = aiTasksStatus.filter(s => !s.isWorking).length;

          return (
            <motion.div
              key={ai}
              className="p-2 rounded-lg bg-card border border-border hover:border-blue-500/50 transition-all flex-shrink-0 w-[280px]"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              {/* AI Header - Compact */}
              <div className="flex items-center gap-1.5 mb-1.5 pb-1.5 border-b border-border">
                <span className="text-sm">{aiIcons[ai] || '🤖'}</span>
                <span className="font-medium text-xs">{providerName}</span>
                <div className="ml-auto flex items-center gap-1">
                  {aiWorkingCount > 0 && (
                    <span className="px-1 py-0.5 text-[9px] bg-green-500/20 text-green-600 rounded flex items-center gap-0.5">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                      {aiWorkingCount}
                    </span>
                  )}
                  {aiWaitingCount > 0 && (
                    <span className="px-1 py-0.5 text-[9px] bg-yellow-500/20 text-yellow-600 rounded flex items-center gap-0.5">
                      <Clock className="w-2 h-2" />
                      {aiWaitingCount}
                    </span>
                  )}
                </div>
              </div>

              {/* Task List - Compact */}
              <div className="space-y-1 max-h-[80px] overflow-y-auto">
                {aiTasksStatus.map(({ task, isWorking }) => {
                  return (
                    <div
                      key={task.id}
                      onClick={() => onTaskClick(task.id)}
                      className={cn(
                        "px-2 py-1 rounded cursor-pointer transition-colors group flex items-center gap-1.5",
                        isWorking
                          ? "bg-green-500/10 hover:bg-green-500/20"
                          : "bg-muted/30 hover:bg-muted/50"
                      )}
                    >
                      {isWorking ? (
                        <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse flex-shrink-0" />
                      ) : (
                        <Clock className="h-2.5 w-2.5 text-yellow-500 flex-shrink-0" />
                      )}
                      <span className="text-[10px] truncate flex-1">{task.title?.slice(0, 20) || task.id.slice(0, 8)}</span>
                      <span className="text-[9px] text-muted-foreground tabular-nums">{task.progress || 0}%</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onTaskReset(task);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-yellow-600 hover:bg-yellow-500/20"
                        title="리셋"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Summary footer */}
      <div className="mt-3 pt-3 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
        <span>
          총 진행률: {Math.round(runningTasks.reduce((acc, t) => acc + (t.progress || 0), 0) / runningTasks.length)}%
        </span>
        <span className="flex items-center gap-1">
          <Loader2 className="h-3 w-3 animate-spin" />
          실시간 업데이트 중...
        </span>
      </div>
    </motion.div>
  );
}

export default KanbanPage;
