import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Grid3X3,
  LayoutList,
  ListTodo,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Columns,
  ChevronDown,
  ChevronUp,
  Link2,
} from 'lucide-react';

/**
 * Plan Page
 * Workspace + session planning with task linkage
 *
 * v2.0 Upgrade:
 * - Dashboard with analytics
 * - EnhancedPlanCard with completeness scores
 * - View modes (Grid/List)
 * - Rich field status display
 *
 * Optimized: StatusBadge and PlanEditorModal extracted to components/plan/
 * Filter logic extracted to usePlanFilters hook
 * PlanEditorModal is lazy loaded for better initial bundle size
 */

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePlanStore, type PlanItem, type PlanStatus } from '@/stores/plan-store';
import { useWorkspace } from '@/context/WorkspaceContext';
import { cn } from '@/lib/utils';
import {
  PlanToTasksModal,
  StatusBadge,
  PlanDashboard,
  EnhancedPlanCard,
  PlanTaskOverview,
  type RegistrationConfig,
  type PlanTask
} from '@/components/plan';
import { usePlanFilters, type PlanSortBy } from '@/hooks/usePlanFilters';
import { useKanbanStore } from '@/components/kanban/hooks/useKanbanStore';
import { useTaskStatus } from '@/hooks/useTaskStatus';
import { useNavigation } from '@/context/NavigationContext';
import { useTaskChangePoller } from '@/hooks/useTaskChangePoller';

import { componentLogger } from '@/lib/logger';
/** View mode type */
type ViewMode = 'grid' | 'list' | 'compact';

// Lazy load PlanEditorModal for better code splitting
const PlanEditorModal = lazy(() => import('@/components/plan/PlanEditorModal'));
// Lazy load VirtualizedPlanList to avoid loading react-window unless needed
const VirtualizedPlanList = lazy(() => import('@/components/plan/VirtualizedPlanList'));

/** Virtualization threshold - use virtual scrolling when plans exceed this count */
const VIRTUALIZATION_THRESHOLD = 100;

function mapTaskStatus(status: string): PlanStatus {
  const normalized = status?.toLowerCase();
  if (normalized === 'running' || normalized === 'in_progress') return 'in_progress';
  if (normalized === 'blocked' || normalized === 'failed') return 'blocked';
  if (normalized === 'completed' || normalized === 'success' || normalized === 'done') return 'completed';
  return 'pending';
}

function buildTaskStatusMap(tasks: PlanTask[]): Record<string, PlanStatus> {
  return tasks.reduce<Record<string, PlanStatus>>((acc, task) => {
    acc[task.id] = task.status;
    return acc;
  }, {});
}

/**
 * Calculates the progress percentage for a given plan based on its linked tasks.
 * Assumes PlanTask status is compatible with PlanStatus.
 */
function calculatePlanProgress(plan: PlanItem, allTasks: PlanTask[]): number {
  const linkedTasks = allTasks.filter(task => plan.taskIds?.includes(task.id));
  const totalTasks = linkedTasks.length;
  if (totalTasks === 0) return 0;

  const completedTasks = linkedTasks.filter(task => task.status === 'completed').length;
  return Math.round((completedTasks / totalTasks) * 100);
}

export function PlanPage({ planId: initialPlanId }: { planId: string | null }) {
  // CLI ↔ Dashboard sync: poll for external task changes every 15s
  useTaskChangePoller(true);

  const { navigate } = useNavigation();
  const fetchKanbanTasks = useKanbanStore((state) => state.fetchTasks);
  const selectKanbanTask = useKanbanStore((state) => state.selectTask);

  const {
    plans,
    _hasHydrated,
    addPlan,
    updatePlan,
    deletePlan,
    syncPlanTasks,
    reactivatePlan,
    completePlan,
    syncFromServer,
  } = usePlanStore();
  const { workspaces: contextWorkspaces, currentWorkspace } = useWorkspace();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [tasks, setTasks] = useState<PlanTask[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const [registerModalPlan, setRegisterModalPlan] = useState<PlanItem | null>(null);
  const [syncStatus, setSyncStatus] = useState<{ synced: number; lastSyncAt?: string } | null>(null);

  // v2.0: View mode and dashboard state
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [showDashboard, setShowDashboard] = useState(true);

  // Real-time task status updates
  const taskIds = useMemo(() => tasks.map(t => t.id), [tasks]);
  const realtimeStatuses = useTaskStatus(taskIds);

  // Apply real-time updates to tasks
  useEffect(() => {
    if (Object.keys(realtimeStatuses).length === 0) return;

    setTasks(prevTasks => {
      let hasChanges = false;
      const newTasks = prevTasks.map(task => {
        const newStatus = realtimeStatuses[task.id];
        if (newStatus && newStatus !== task.status) {
          hasChanges = true;
          return { ...task, status: mapTaskStatus(newStatus) };
        }
        return task;
      });
      return hasChanges ? newTasks : prevTasks;
    });
  }, [realtimeStatuses]);

  // Use extracted filter hook with current workspace for strict isolation
  const {
    workspaceFilter,
    setWorkspaceFilter,
    search,
    setSearch,
    sortBy,
    setSortBy,
    filteredPlans,
    groupedPlans,
  } = usePlanFilters({ plans, initialWorkspace: currentWorkspace?.name });

  const fetchTasks = useCallback(async () => {
    setIsLoadingTasks(true);
    setTaskError(null);
    try {
      const response = await fetch('/api/tasks?limit=50&quick=true');
      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Failed to fetch tasks: ${response.status} ${errorText}`);
      }
      const data = await response.json();
      const taskItems: PlanTask[] = (data.tasks || []).map((task: Record<string, unknown>) => ({
        id: (task.id as string) || (task.taskId as string),
        title: (task.title as string) || (task.task_name as string) || 'Untitled',
        status: mapTaskStatus(task.status as string),
        workspace: (task.workspace as string) || (task.workspace_id as string) || 'NCO-Dashboard',
      }));
      setTasks(taskItems);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch tasks';
      setTaskError(errorMessage);
      componentLogger.error('[PlanPage] Failed to fetch tasks:', error);
    } finally {
      setIsLoadingTasks(false);
    }
  }, []);

  // Sync plans with tasks - only run when tasks change, not when plans change
  const syncAllPlansRef = useRef<() => void>(() => {});
  syncAllPlansRef.current = () => {
    if (!tasks.length) return;
    const statusMap = buildTaskStatusMap(tasks);
    const currentPlans = usePlanStore.getState().plans;
    currentPlans.forEach((plan) => {
      syncPlanTasks(plan.id, statusMap);
    });
  };

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Sync from server after hydration is complete (force=true to bypass debounce)
  useEffect(() => {
    if (_hasHydrated) {
      syncFromServer(true);
    }
  }, [_hasHydrated, syncFromServer]);

  // Handle URL parameter for plan selection (from Kanban Source links)
  useEffect(() => {
    if (!_hasHydrated || plans.length === 0) return;

    if (initialPlanId) {
      const targetPlan = plans.find((p) => p.id === initialPlanId);
      if (targetPlan) {
        // Open the plan in editor modal
        setEditingPlan(targetPlan);
        setIsEditorOpen(true);
      }
    }
  }, [_hasHydrated, plans, initialPlanId]);

  // Only sync when tasks change (not plans) to avoid infinite loop
  useEffect(() => {
    if (tasks.length > 0) {
      syncAllPlansRef.current();
    }
  }, [tasks]);

  // Sync workspace filter with centralized workspace for strict isolation
  useEffect(() => {
    if (_hasHydrated && currentWorkspace?.name) {
      // Always sync to current workspace when it changes (strict isolation)
      setWorkspaceFilter(currentWorkspace.name);
    }
  }, [_hasHydrated, currentWorkspace, setWorkspaceFilter]);

  // 🔥 FIX: Use empty dependency array to prevent interval leak
  // fetchTasks is called via ref to avoid stale closure issues
  const fetchTasksRef = useRef(fetchTasks);
  fetchTasksRef.current = fetchTasks;

  useEffect(() => {
    const interval = window.setInterval(() => {
      fetchTasksRef.current().then(() => syncAllPlansRef.current());
    }, 15000);
    return () => window.clearInterval(interval);
  }, []); // Empty deps - interval created once

  const workspaceOptions = useMemo(() => {
    const unique = new Set([
      ...contextWorkspaces.map((workspace) => workspace.name),
      ...plans.map((plan) => plan.workspace).filter(w => w && w !== 'NCO-Dashboard'),
    ]);
    // 'default' 워크스페이스는 금지 - NCO 중앙화된 워크스페이스만 허용
    unique.delete('default');
    return Array.from(unique).sort();
  }, [contextWorkspaces, plans]);

  const workspaces = useMemo(() => {
    return ['all', ...workspaceOptions];
  }, [workspaceOptions]);

  const handleOpenCreate = () => {
    setEditingPlan(null);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (plan: PlanItem) => {
    setEditingPlan(plan);
    setIsEditorOpen(true);
  };

  const handleDelete = (plan: PlanItem) => {
    if (!window.confirm(`Delete plan "${plan.title}"?`)) return;
    deletePlan(plan.id);
  };

  const handleSync = async () => {
    await fetchTasks();
    syncAllPlansRef.current();
  };

  const handleClaudeSync = async () => {
    try {
      const response = await fetch('/api/plans/sync', { method: 'POST' });
      if (response.ok) {
        const data = await response.json();
        setSyncStatus({ synced: data.synced, lastSyncAt: data.lastSyncAt });
        await syncFromServer();
      } else {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Sync failed: ${response.status} ${errorText}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Claude sync failed';
      setSyncStatus(null); // Clear sync status on error
      componentLogger.error('[PlanPage] Claude sync failed:', error);
      alert(`동기화 실패: ${errorMessage}`);
    }
  };

  const handlePushToClaude = async (planId: string) => {
    try {
      const response = await fetch(`/api/plans/sync/push/${planId}`, { method: 'POST' });
      if (response.ok) {
        await syncFromServer();
      } else {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Push failed: ${response.status} ${errorText}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Push to Claude failed';
      componentLogger.error('[PlanPage] Push to Claude failed:', error);
      alert(`전송 실패: ${errorMessage}`);
    }
  };

  const handleRegisterTasks = async (config: RegistrationConfig) => {
    let createdTaskIds: string[] = [];
    try {
      const endpoint = config.target === 'kanban'
        ? `/api/plans/${config.planId}/register/kanban`
        : `/api/plans/${config.planId}/register/taskmaster`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedTaskIndices: config.selectedTaskIndices,
          aiAssignments: Object.fromEntries(config.aiAssignments),
          defaultAI: config.defaultAI,
          executionMode: config.executionMode,
          projectName: config.projectName,
          phaseExecution: config.phaseExecution,
          autoExecute: config.autoExecute,
          // Task Master 상세 분석 정보 전달
          taskAnalysisDetails: config.taskAnalysisDetails,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        let errorMessage = 'Registration failed';
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorMessage;
        } catch {
          errorMessage = errorText || `HTTP ${response.status}`;
        }
        throw new Error(errorMessage);
      }

      const data = await response.json();
      createdTaskIds = Array.isArray(data.createdTaskIds) ? data.createdTaskIds : [];

      // autoExecute가 true이면 생성된 모든 task를 in_progress로 변경
      if (config.autoExecute && config.target === 'kanban' && createdTaskIds.length > 0) {
        const chunkSize = 5;
        for (let i = 0; i < createdTaskIds.length; i += chunkSize) {
          const chunk = createdTaskIds.slice(i, i + chunkSize);
          await Promise.allSettled(
            chunk.map((taskId: string) =>
              fetch(`/api/tasks/${taskId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'in_progress' }),
              }).catch((err) => {
                componentLogger.warn(`[PlanPage] Failed to update task ${taskId} status:`, err);
              })
            )
          );
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to register tasks';
      componentLogger.error('[PlanPage] Task registration failed:', error);
      alert(`태스크 등록 실패: ${errorMessage}`);
      throw error; // Re-throw to let modal handle it
    }

    await fetchTasks();
    await syncFromServer();

    // 칸반으로 내보내기 후 칸반 페이지로 이동
    if (config.navigateToKanban && config.target === 'kanban') {
      // Kanban store 새로고침
      await fetchKanbanTasks();

      // 첫 번째 생성된 task 선택 (있으면)
      if (createdTaskIds.length > 0) {
        selectKanbanTask(createdTaskIds[0]);
      }

      // 통합 워크플로우 페이지로 이동 (칸반 뷰 + planId 필터)
      const searchParams = new URLSearchParams();
      searchParams.set('view', 'kanban');
      if (createdTaskIds.length > 0) {
        searchParams.set('highlight', createdTaskIds[0]);
        searchParams.set('planId', config.planId);
      }
      navigate(`/integrated-workflow?${searchParams.toString()}`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">Plan</h1>
              <div className="flex items-center gap-2">
                <p className="text-muted-foreground text-sm">
                  작업 계획, AI 분배, 협업 전략을 워크스페이스별로 관리합니다.
                </p>
                {/* Workspace Badge for strict isolation indicator */}
                <span className="px-2 py-0.5 text-xs bg-primary/10 text-primary rounded-full flex items-center gap-1">
                  <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                  {currentWorkspace?.name || 'NCO-Dashboard'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* View Mode Switcher */}
              <div className="flex items-center border rounded-lg overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={cn(
                    'p-2 hover:bg-accent',
                    viewMode === 'grid' && 'bg-accent'
                  )}
                  title="Grid View"
                >
                  <Grid3X3 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={cn(
                    'p-2 hover:bg-accent border-l',
                    viewMode === 'list' && 'bg-accent'
                  )}
                  title="List View"
                >
                  <LayoutList className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('compact')}
                  className={cn(
                    'p-2 hover:bg-accent border-l',
                    viewMode === 'compact' && 'bg-accent'
                  )}
                  title="Compact View"
                >
                  <Columns className="h-4 w-4" />
                </button>
              </div>

              <button
                onClick={handleClaudeSync}
                className="flex items-center gap-2 px-3 py-2 border rounded-lg hover:bg-accent text-orange-600 border-orange-300"
                title="Sync with Claude Code Plan Mode"
              >
                <Cloud className="h-4 w-4" />
                Claude Sync
                {syncStatus && (
                  <span className="text-xs bg-orange-100 dark:bg-orange-900/30 px-1.5 rounded">
                    {syncStatus.synced}
                  </span>
                )}
              </button>
              <button
                onClick={handleSync}
                className="flex items-center gap-2 px-3 py-2 border rounded-lg hover:bg-accent"
                disabled={isLoadingTasks}
              >
                <RefreshCw className={cn('h-4 w-4', isLoadingTasks && 'animate-spin')} />
                Sync
              </button>
              <button
                onClick={handleOpenCreate}
                className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" />
                New Plan
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <select
              value={workspaceFilter}
              onChange={(event) => setWorkspaceFilter(event.target.value)}
              className="h-9 bg-card border rounded-lg px-2 text-sm"
              aria-label="Workspace filter"
            >
              {workspaces.map((workspace) => (
                <option key={workspace} value={workspace}>
                  {workspace === 'all' ? 'All Workspaces' : workspace}
                </option>
              ))}
            </select>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search plans..."
              className="h-9 bg-card border rounded-lg px-3 text-sm"
              aria-label="Search plans"
            />
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as PlanSortBy)}
              className="h-9 bg-card border rounded-lg px-2 text-sm"
              aria-label="Sort tasks"
            >
              <option value="recent">Sort: Recent</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="title">Sort: Title</option>
              <option value="status">Sort: Status</option>
            </select>
            {taskError && <span className="text-sm text-red-500">{taskError}</span>}
          </div>
        </div>
      </div>

      {/* 2-Column Layout: Main Content + Sidebar */}
      <div className="max-w-[1800px] mx-auto px-6 py-4 flex gap-6">
        {/* Main Content Column (70%) */}
        <div className="flex-1 min-w-0 space-y-6">

        {/* Dashboard Section */}
        {_hasHydrated && plans.length > 0 && (
          <div className="space-y-2">
            <button
              onClick={() => setShowDashboard(!showDashboard)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              {showDashboard ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {showDashboard ? 'Hide Dashboard' : 'Show Dashboard'}
            </button>
            <AnimatePresence>
              {showDashboard && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <PlanDashboard plans={plans} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {!_hasHydrated && (
          <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            <RefreshCw className="h-5 w-5 mx-auto mb-2 animate-spin" />
            Loading plans...
          </div>
        )}
        {_hasHydrated && groupedPlans.length === 0 && (
          <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            No plans yet. Create a new plan to get started.
          </div>
        )}
        {/* Conditional virtualization: use VirtualizedPlanList when plans >= 100 */}
        {_hasHydrated && filteredPlans.length >= VIRTUALIZATION_THRESHOLD ? (
          <Suspense fallback={<div className="text-center p-8">Loading list...</div>}>
            <VirtualizedPlanList
              groupedPlans={groupedPlans}
              onEdit={handleOpenEdit}
              onDelete={handleDelete}
              onReactivate={reactivatePlan}
              onComplete={completePlan}
              onRegisterTasks={setRegisterModalPlan}
              onPushToClaude={handlePushToClaude}
            />
          </Suspense>
        ) : (
          /* Standard rendering for < 100 plans with view modes */
          groupedPlans.map(([workspace, workspacePlans]) => (
            <section key={workspace} className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">{workspace}</h2>
                <span className="text-xs text-muted-foreground">{workspacePlans.length} plans</span>
              </div>

              {/* Grid View - using EnhancedPlanCard */}
              {viewMode === 'grid' && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {workspacePlans.map((plan) => (
                    <EnhancedPlanCard
                      key={plan.id}
                      plan={plan}
                      onEdit={handleOpenEdit}
                      onDelete={handleDelete}
                      onReactivate={reactivatePlan}
                      onComplete={completePlan}
                      onRegisterTasks={setRegisterModalPlan}
                      onPushToClaude={handlePushToClaude}
                    />
                  ))}
                </div>
              )}

              {/* List View - full width EnhancedPlanCard */}
              {viewMode === 'list' && (
                <div className="grid gap-3">
                  {workspacePlans.map((plan) => (
                    <EnhancedPlanCard
                      key={plan.id}
                      plan={plan}
                      onEdit={handleOpenEdit}
                      onDelete={handleDelete}
                      onReactivate={reactivatePlan}
                      onComplete={completePlan}
                      onRegisterTasks={setRegisterModalPlan}
                      onPushToClaude={handlePushToClaude}
                    />
                  ))}
                </div>
              )}

              {/* Compact View - minimal cards */}
              {viewMode === 'compact' && (
                <div className="grid gap-2">
                  {workspacePlans.map((plan) => (
                    <EnhancedPlanCard
                      key={plan.id}
                      plan={plan}
                      onEdit={handleOpenEdit}
                      onDelete={handleDelete}
                      onReactivate={reactivatePlan}
                      onComplete={completePlan}
                      onRegisterTasks={setRegisterModalPlan}
                      onPushToClaude={handlePushToClaude}
                      compact
                    />
                  ))}
                </div>
              )}
            </section>
          ))
        )}
        </div>

        {/* Sidebar Column (30%) - PlanTaskOverview */}
        <aside className="w-80 flex-shrink-0 hidden lg:block sticky top-20 h-fit">
          {_hasHydrated && plans.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Link2 className="h-4 w-4" />
                Plan-Task Overview
              </h3>
              <PlanTaskOverview
                plans={filteredPlans}
                tasks={tasks}
                onPlanClick={(planId) => {
                  const plan = plans.find(p => p.id === planId);
                  if (plan) handleOpenEdit(plan);
                }}
              />
            </div>
          )}
        </aside>
      </div>

      <AnimatePresence>
        {isEditorOpen && (
          <Suspense fallback={
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-card p-4 rounded-lg flex items-center gap-2">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Loading editor...</span>
              </div>
            </div>
          }>
            <PlanEditorModal
              tasks={tasks}
              plan={editingPlan}
              workspaceOptions={workspaceOptions}
              defaultWorkspace={currentWorkspace?.name || 'NCO-Dashboard'}
              onClose={() => setIsEditorOpen(false)}
              onCreate={(data) => addPlan(data)}
              onUpdate={(id, updates) => updatePlan(id, updates)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Task Registration Modal */}
      {registerModalPlan && (
        <PlanToTasksModal
          plan={registerModalPlan}
          isOpen={!!registerModalPlan}
          onClose={() => setRegisterModalPlan(null)}
          onRegister={handleRegisterTasks}
        />
      )}
    </div>
  );
}

export default PlanPage;
