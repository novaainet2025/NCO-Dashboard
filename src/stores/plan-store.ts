/**
 * Plan Store
 * Workspace/session planning with task linkage and sync
 *
 * Server API (/api/plans) is the single source of truth.
 * No localStorage caching - always fetch fresh data from server.
 */

import { create } from 'zustand';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('plan-store');


export type PlanStatus = 'pending' | 'in_progress' | 'blocked' | 'completed' | 'failed_verification';
export type SyncSource = 'claude' | 'nco' | 'both';

export interface PlanItem {
  id: string;
  workItemId?: string; // Link to the canonical WorkItem model
  title: string;
  workspace: string;
  sessionId?: string;
  sessionName?: string;
  spec?: string;
  skills?: string;
  aiPlan?: string;
  artifacts?: string;
  taskPlan?: string;
  architecture?: string;      // System architecture and design diagrams
  taskSources: string[];
  taskIds: string[];
  status: PlanStatus;
  forceActive?: boolean;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt?: string;

  // === Workflow Linking (Discussion → Plan → Kanban) ===
  sourceDiscussionId?: string;    // Explicit link to source Discussion
  kanbanTaskIds?: string[];       // Tasks created from this plan (reverse lookup)
  // ======================================================

  // Sync metadata for Claude Code integration
  claudePlanPath?: string;    // e.g., "wondrous-inventing-puppy.md"
  syncHash?: string;          // MD5 hash of last synced content
  syncSource?: SyncSource;    // Origin of last update
  version?: number;           // For conflict resolution
  syncConflict?: boolean;     // True if unresolved conflict exists
  // Robust system fields
  collaboration?: {
    mode: 'discussion' | 'parallel' | 'consensus';
    participants: string[];
    phase: 'planning' | 'executing' | 'reviewing';
    discussionId?: string;
  };
  execution?: {
    maxRetries: number;
    retryStrategy: 'fix-first' | 'retry-immediately' | 'manual';
    parallelizable: boolean;
    requiresMultiAI: boolean;
  };
  discussionHistory?: string;
  // 100% completeness required fields
  phases?: PlanPhase[];
  assignedAIs?: string[];
}

export interface PlanPhase {
  name: string;
  status: 'pending' | 'in_progress' | 'completed';
  tasks: string[];
}

// Minimum interval between server syncs (10 seconds)
const SYNC_DEBOUNCE_MS = 10000;

interface PlanState {
  plans: PlanItem[];
  _hasHydrated: boolean;
  _lastSyncedAt: number;  // Timestamp of last successful sync
  _isSyncing: boolean;    // Prevent concurrent syncs
  addPlan: (data: Omit<PlanItem, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => PlanItem;
  updatePlan: (id: string, updates: Partial<PlanItem>) => void;
  deletePlan: (id: string) => Promise<void>;
  syncPlanTasks: (id: string, taskStatusMap: Record<string, PlanStatus>) => void;
  reactivatePlan: (id: string) => void;
  completePlan: (id: string) => void;
  // API Sync functions
  syncFromServer: (force?: boolean) => Promise<void>;
  syncToServer: (plan: PlanItem) => Promise<void>;
  setHasHydrated: (state: boolean) => void;
  // Claude Code sync functions
  syncFromClaude: (claudePath: string) => Promise<PlanItem | null>;
  pushToClaude: (id: string) => Promise<boolean>;
  getPlanByClaudePath: (claudePath: string) => PlanItem | undefined;
  markSyncConflict: (id: string, hasConflict: boolean) => void;
  incrementVersion: (id: string) => void;
  // === Workflow Linking Functions ===
  linkToDiscussion: (planId: string, discussionId: string) => void;
  linkToKanbanTask: (planId: string, taskId: string) => void;
  unlinkKanbanTask: (planId: string, taskId: string) => void;
  getPlansByDiscussion: (discussionId: string) => PlanItem[];
  getPlanById: (planId: string) => PlanItem | undefined;
  createPlanFromDiscussion: (discussionId: string, topic: string, conclusion: string, participants: string[]) => Promise<PlanItem>;
}

function computePlanStatus(statuses: PlanStatus[]): PlanStatus {
  if (!statuses.length) return 'pending';
  if (statuses.some((status) => status === 'blocked')) return 'blocked';
  if (statuses.some((status) => status === 'in_progress')) return 'in_progress';
  if (statuses.every((status) => status === 'completed')) return 'completed';
  return 'pending';
}

export const usePlanStore = create<PlanState>()(
    (set, get) => ({
      plans: [],
      _hasHydrated: true,
      _lastSyncedAt: 0,
      _isSyncing: false,
      setHasHydrated: (state: boolean) => set({ _hasHydrated: state }),
      addPlan: (data) => {
        const now = new Date().toISOString();
        const plan: PlanItem = {
          id: crypto.randomUUID(),
          status: 'pending',
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        set((state) => ({ plans: [plan, ...state.plans] }));
        return plan;
      },
      updatePlan: (id, updates) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id ? { ...plan, ...updates, updatedAt: now } : plan
          ),
        }));
      },
      deletePlan: async (id) => {
        // Delete from server first
        try {
          await fetch(`/api/plans/${id}`, { method: 'DELETE' });
        } catch (error) {
          log.warn('Failed to delete from server', error);
        }
        // Then remove from local state
        set((state) => ({ plans: state.plans.filter((plan) => plan.id !== id) }));
      },
      syncPlanTasks: (id, taskStatusMap) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) => {
            if (plan.id !== id) return plan;
            const statuses = (plan.taskIds ?? [])
              .map((taskId) => taskStatusMap[taskId])
              .filter(Boolean) as PlanStatus[];
            const nextStatus = computePlanStatus(statuses);
            if (plan.forceActive && nextStatus === 'completed') {
              return { ...plan, status: 'pending', lastSyncedAt: now, updatedAt: now };
            }
            return { ...plan, status: nextStatus, lastSyncedAt: now, updatedAt: now };
          }),
        }));
      },
      reactivatePlan: (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id
              ? { ...plan, status: 'pending', forceActive: true, updatedAt: now }
              : plan
          ),
        }));
      },
      completePlan: (id) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id
              ? { ...plan, status: 'completed', forceActive: false, updatedAt: now }
              : plan
          ),
        }));
      },
      // Sync plans from server API (with debounce to prevent flicker on page navigation)
      syncFromServer: async (force = false) => {
        const now = Date.now();
        const { _lastSyncedAt, _isSyncing } = get();

        // Skip if already syncing or synced recently (unless forced)
        if (_isSyncing) {
          log.info('Sync already in progress, skipping');
          return;
        }
        if (!force && now - _lastSyncedAt < SYNC_DEBOUNCE_MS) {
          log.info(`Sync skipped - last sync was ${Math.round((now - _lastSyncedAt) / 1000)}s ago`);
          return;
        }

        set({ _isSyncing: true });

        try {
          const response = await fetch('/api/plans', { cache: 'no-store' });
          if (!response.ok) {
            set({ _isSyncing: false });
            return;
          }
          const data = await response.json();
          if (data.success && Array.isArray(data.plans)) {
            const serverPlans = data.plans as PlanItem[];
            const currentPlans = get().plans;

            // Server is the single source of truth
            // If server returns empty, local cache must be cleared too
            if (serverPlans.length === 0) {
              if (currentPlans.length > 0) {
                set({
                  plans: [],
                  _lastSyncedAt: Date.now(),
                  _isSyncing: false,
                });
                log.info('Server returned empty plans - cleared local cache');
              } else {
                set({ _lastSyncedAt: Date.now(), _isSyncing: false });
              }
              return;
            }

            // Build lookup maps for proper merge
            const localMap = new Map(currentPlans.map(p => [p.id, p]));

            // Merge strategy: server is source of truth
            // 1. Server plans always included (update local if exists, add if new)
            // 2. Local-only plans NOT on server are removed (server already deleted them)
            const merged: PlanItem[] = [];

            // Add all server plans (with local overrides for client-only fields)
            for (const sp of serverPlans) {
              const local = localMap.get(sp.id);
              if (local) {
                // Server plan exists locally - merge (server fields win, keep local-only fields)
                merged.push({ ...local, ...sp });
              } else {
                // New server plan - add it
                merged.push(sp);
              }
            }

            // Always update from server to pick up enrichment changes
            const hasChanges = merged.length !== currentPlans.length ||
              JSON.stringify(merged.map(p => p.id).sort()) !== JSON.stringify(currentPlans.map(p => p.id).sort()) ||
              merged.some(mp => {
                const cp = currentPlans.find(c => c.id === mp.id);
                return !cp || mp.updatedAt !== cp.updatedAt || (mp.spec && !cp.spec) || (mp.skills && !cp.skills);
              });
            if (hasChanges) {
              set({
                plans: merged,
                _lastSyncedAt: Date.now(),
                _isSyncing: false,
              });
              log.info(`Synced plans from server: ${serverPlans.length} server, ${merged.length} total`);
            } else {
              set({ _lastSyncedAt: Date.now(), _isSyncing: false });
            }
          } else {
            set({ _isSyncing: false });
          }
        } catch (error) {
          log.warn('Failed to sync from server', error);
          set({ _isSyncing: false });
        }
      },
      // Sync a single plan to server
      syncToServer: async (plan: PlanItem) => {
        try {
          await fetch('/api/plans', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(plan),
          });
        } catch (error) {
          log.warn('Failed to sync to server', error);
        }
      },
      // Sync plan from Claude Code plan.md file
      syncFromClaude: async (claudePath: string) => {
        try {
          const response = await fetch(`/api/plans/sync/pull/${encodeURIComponent(claudePath)}`);
          if (!response.ok) {
            log.warn(`Failed to pull from Claude: ${response.status}`);
            return null;
          }
          const data = await response.json();
          if (!data.success || !data.plan) {
            log.warn('No plan data from Claude');
            return null;
          }

          const remotePlan = data.plan as PlanItem;
          const existingPlan = get().getPlanByClaudePath(claudePath);

          if (existingPlan) {
            // Update existing plan
            const now = new Date().toISOString();
            set((state) => ({
              plans: state.plans.map((plan) =>
                plan.id === existingPlan.id
                  ? {
                      ...plan,
                      ...remotePlan,
                      id: existingPlan.id, // Keep original ID
                      updatedAt: now,
                      lastSyncedAt: now,
                      syncSource: 'claude' as SyncSource,
                      claudePlanPath: claudePath,
                    }
                  : plan
              ),
            }));
            log.info(`Updated plan from Claude: ${claudePath}`);
            return get().plans.find((p) => p.id === existingPlan.id) || null;
          } else {
            // Create new plan
            const newPlan = get().addPlan({
              ...remotePlan,
              claudePlanPath: claudePath,
              syncSource: 'claude' as SyncSource,
              taskSources: remotePlan.taskSources || [],
              taskIds: remotePlan.taskIds || [],
            });
            log.info(`Created plan from Claude: ${claudePath}`);
            return newPlan;
          }
        } catch (error) {
          log.error('Error syncing from Claude', error);
          return null;
        }
      },
      // Push plan to Claude Code plan.md file
      pushToClaude: async (id: string) => {
        try {
          const plan = get().plans.find((p) => p.id === id);
          if (!plan) {
            log.warn(`Plan not found: ${id}`);
            return false;
          }

          const response = await fetch(`/api/plans/sync/push/${id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(plan),
          });

          if (!response.ok) {
            log.warn(`Failed to push to Claude: ${response.status}`);
            return false;
          }

          const data = await response.json();
          if (data.success) {
            const now = new Date().toISOString();
            set((state) => ({
              plans: state.plans.map((p) =>
                p.id === id
                  ? {
                      ...p,
                      lastSyncedAt: now,
                      syncSource: 'nco' as SyncSource,
                      syncHash: data.hash,
                      claudePlanPath: data.claudePath || p.claudePlanPath,
                      version: (p.version || 0) + 1,
                    }
                  : p
              ),
            }));
            log.info(`Pushed plan to Claude: ${id}`);
            return true;
          }
          return false;
        } catch (error) {
          log.error('Error pushing to Claude', error);
          return false;
        }
      },
      // Find plan by Claude path
      getPlanByClaudePath: (claudePath: string) => {
        return get().plans.find((p) => p.claudePlanPath === claudePath);
      },
      // Mark sync conflict state
      markSyncConflict: (id: string, hasConflict: boolean) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id
              ? { ...plan, syncConflict: hasConflict, updatedAt: now }
              : plan
          ),
        }));
      },
      // Increment version for conflict resolution
      incrementVersion: (id: string) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id
              ? { ...plan, version: (plan.version || 0) + 1, updatedAt: now }
              : plan
          ),
        }));
      },

      // === Workflow Linking Implementation ===

      // Link plan to a discussion (bidirectional)
      linkToDiscussion: (planId: string, discussionId: string) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === planId
              ? {
                  ...plan,
                  sourceDiscussionId: discussionId,
                  collaboration: {
                    ...plan.collaboration,
                    discussionId,
                    mode: plan.collaboration?.mode || 'discussion',
                    participants: plan.collaboration?.participants || [],
                    phase: plan.collaboration?.phase || 'planning',
                  },
                  updatedAt: now,
                }
              : plan
          ),
        }));
        // Also update discussion via API (bidirectional sync)
        fetch(`/api/discussions/${discussionId}/link-plan`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planId }),
        }).catch((err) => log.warn('Failed to link discussion', err));
      },

      // Link plan to a kanban task
      linkToKanbanTask: (planId: string, taskId: string) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) => {
            if (plan.id !== planId) return plan;
            const kanbanTaskIds = plan.kanbanTaskIds || [];
            if (kanbanTaskIds.includes(taskId)) return plan;
            return {
              ...plan,
              kanbanTaskIds: [...kanbanTaskIds, taskId],
              taskIds: plan.taskIds.includes(taskId) ? plan.taskIds : [...plan.taskIds, taskId],
              updatedAt: now,
            };
          }),
        }));
        // Update task with planId via API (bidirectional sync)
        fetch(`/api/tasks/${taskId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planId }),
        }).catch((err) => log.warn('Failed to link task', err));
      },

      // Unlink kanban task from plan
      unlinkKanbanTask: (planId: string, taskId: string) => {
        const now = new Date().toISOString();
        set((state) => ({
          plans: state.plans.map((plan) => {
            if (plan.id !== planId) return plan;
            return {
              ...plan,
              kanbanTaskIds: (plan.kanbanTaskIds || []).filter((id) => id !== taskId),
              taskIds: plan.taskIds.filter((id) => id !== taskId),
              updatedAt: now,
            };
          }),
        }));
      },

      // Get all plans linked to a discussion
      getPlansByDiscussion: (discussionId: string) => {
        return get().plans.filter(
          (plan) =>
            plan.sourceDiscussionId === discussionId ||
            plan.collaboration?.discussionId === discussionId ||
            plan.sessionId === discussionId
        );
      },

      // Get plan by ID
      getPlanById: (planId: string) => {
        return get().plans.find((plan) => plan.id === planId);
      },

      // Create plan from discussion conclusion (100% completeness required)
      createPlanFromDiscussion: async (
        discussionId: string,
        topic: string,
        conclusion: string,
        participants: string[]
      ): Promise<PlanItem> => {
        // Validate inputs to prevent downstream errors
        if (!discussionId) throw new Error('discussionId is required');
        if (!topic) throw new Error('topic is required');

        // Ensure arrays are safe
        const safeParticipants = (participants && participants.length > 0)
          ? participants
          : ['claude-code', 'gemini'];
        const safeConclusion = conclusion || topic;

        const aiList = safeParticipants.join(', ');

        const specText = [
          `## 목표 (Objectives)\n${topic}`,
          `\n## 결론 (Conclusions)\n${safeConclusion}`,
          `\n## 요구사항 (Requirements)\n- 핵심 기능 구현 및 테스트 완료\n- TypeScript strict 모드 통과\n- ESLint 검사 통과`,
          `\n## 범위 (Scope)\n- 포함: Discussion 결론 기반 구현, 테스트, 문서화\n- 제외: 성능 최적화 (추후 단계)`,
          `\n## 수락 기준 (Acceptance Criteria)\n- [ ] 모든 기능 구현 완료\n- [ ] 테스트 통과\n- [ ] 코드 리뷰 완료`,
        ].join('\n');

        const skillsText = [
          `## Core Stack`,
          `- React 19 + TypeScript 5.9 (hooks, context, strict mode)`,
          `- Vite 7 + Tailwind CSS 3.4 (utility-first styling)`,
          `- TanStack Query + Zustand (state management)`,
          `- Framer Motion (animations)`,
          `\n## AI Integration`,
          `- NCO Gateway (port 6200) - API Gateway`,
          `- WebSocket Streaming (port 6201) - Real-time`,
          `- Multi-AI Orchestration: ${aiList}`,
          `- SQLite + Redis (persistence layer)`,
        ].join('\n');

        const aiPlanText = [
          `## AI 역할 분배 (AI Distribution)`,
          `| Role | Provider | Responsibility |`,
          `|------|----------|----------------|`,
          ...safeParticipants.map((p, i) =>
            `| ${i === 0 ? 'Lead Architect' : i === 1 ? 'Core Implementation' : 'Support'} | ${p} | Phase ${(i % 3) + 1} tasks |`
          ),
          `\n## 협업 모드 (Collaboration Mode)`,
          `- **모드**: Discussion (실시간 WebSocket)`,
          `- **턴**: 순차적 + 컨텍스트 공유`,
          `- **의사결정**: Lead AI 주도 + 합의`,
          `\n## 폴백 전략 (Fallback Strategy)`,
          `- Primary: ${safeParticipants[0] || 'claude-code'}`,
          `- Fallback: 자동 provider 전환`,
        ].join('\n');

        const taskPlanText = [
          `## 작업 계획 (Task Plan)`,
          `\n### Phase 1: 분석 및 설계 (Analysis & Setup)`,
          `- [ ] **P0** 요구사항 분석: ${topic.slice(0, 60)} (${safeParticipants[0] || 'claude-code'})`,
          `- [ ] **P0** 아키텍처 설계 (${safeParticipants[0] || 'claude-code'})`,
          `- [ ] **P1** 환경 설정 및 의존성 확인 (${safeParticipants[1] || 'gemini'})`,
          `\n### Phase 2: 구현 (Implementation)`,
          `- [ ] **P0** 핵심 기능 구현 (${safeParticipants[1] || 'gemini'})`,
          `- [ ] **P0** 부가 기능 구현 (${safeParticipants[2] || 'aider'})`,
          `- [ ] **P1** 단위 테스트 작성 (${safeParticipants[0] || 'claude-code'})`,
          `\n### Phase 3: 검증 및 배포 (Verification)`,
          `- [ ] **P0** 통합 테스트 실행 (${safeParticipants[0] || 'claude-code'})`,
          `- [ ] **P0** 코드 리뷰 (${safeParticipants[1] || 'gemini'})`,
          `- [ ] **P1** 문서화 및 변경 로그 (${safeParticipants[2] || 'aider'})`,
          `\n## 우선순위`,
          `- **P0**: Critical path (필수)`,
          `- **P1**: Important (중요)`,
        ].join('\n');

        const artifactsText = [
          `## 산출물 (Expected Artifacts)`,
          `\n### 코드 산출물 (Code Deliverables)`,
          `- [ ] 핵심 구현 파일 (src/)`,
          `- [ ] TypeScript 타입 정의`,
          `- [ ] 단위 테스트 (tests/)`,
          `- [ ] 통합 테스트`,
          `\n### 문서 산출물 (Documentation)`,
          `- [ ] 코드 주석 (복잡한 로직)`,
          `- [ ] API 문서 (해당 시)`,
          `- [ ] README 업데이트`,
          `\n### 검증 산출물 (Review)`,
          `- [ ] TypeScript strict 통과`,
          `- [ ] ESLint 통과`,
          `- [ ] 코드 리뷰 완료`,
        ].join('\n');

        const architectureText = [
          '```mermaid',
          'graph TD',
          '    subgraph "System Architecture"',
          '        A[Frontend React] --> B[API Gateway :6200]',
          '        B --> C[NCO Engine]',
          '        C --> D[AI Providers]',
          '        C --> E[Redis Cache]',
          '        C --> F[SQLite DB]',
          '    end',
          '    subgraph "Real-time"',
          '        K[WebSocket :6201] --> L[Discussion]',
          '        K --> M[Streaming]',
          '    end',
          '```',
          '',
          '## 컴포넌트 설명',
          '- **Frontend**: React 19 + Vite 7',
          '- **API Gateway**: NCO 6200 포트',
          `- **AI Layer**: ${safeParticipants.length}개 AI 통합`,
        ].join('\n');

        const plan = get().addPlan({
          title: `Plan: ${topic}`,
          workspace: 'NCO-Dashboard',
          sessionId: discussionId,
          sourceDiscussionId: discussionId,
          spec: specText,
          skills: skillsText,
          aiPlan: aiPlanText,
          taskPlan: taskPlanText,
          artifacts: artifactsText,
          architecture: architectureText,
          taskSources: ['discussion'],
          taskIds: [],
          kanbanTaskIds: [],
          collaboration: {
            mode: 'discussion',
            participants: safeParticipants,
            phase: 'planning',
            discussionId,
          },
          phases: [
            { name: 'Phase 1: 분석 및 설계', status: 'pending', tasks: [] },
            { name: 'Phase 2: 구현', status: 'pending', tasks: [] },
            { name: 'Phase 3: 검증 및 배포', status: 'pending', tasks: [] },
          ],
          assignedAIs: safeParticipants,
        });

        if (!plan?.id) {
          throw new Error('addPlan returned plan without id');
        }

        // Sync to server (await to ensure it completes)
        try {
          await get().syncToServer(plan);
        } catch (syncErr) {
          log.warn('Plan created locally but server sync failed:', syncErr);
          // Don't throw - plan exists locally, sync can retry later
        }

        // Link discussion to this plan via API (fire-and-forget but log errors)
        fetch(`/api/discussions/${discussionId}/link-plan`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planId: plan.id }),
        }).catch((err) => log.warn('Failed to link discussion to plan:', err));

        log.info(`Created plan from discussion: ${plan.id} <- ${discussionId}`);
        return plan;
      },
    })
);

// Auto-sync from server on module load (browser only)
// Server is the single source of truth - no localStorage cache
if (typeof window !== 'undefined') {
  // Immediate sync on load
  usePlanStore.getState().syncFromServer(true);
}
