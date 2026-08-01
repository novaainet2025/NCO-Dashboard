export const LIVE_TEAM_TASK_STATUSES = new Set([
  'running',
  'streaming',
]);

export interface TeamTaskStatusSnapshot {
  id?: string;
  team_id?: string | null;
  status?: unknown;
  assigned_to?: string | null;
  provider?: string | null;
  prompt?: string | null;
  progress?: number | null;
  currentStep?: string | null;
  workflow_stage?: string | null;
  liveness?: string | null;
  lastActivityAt?: string | null;
  last_activity_at?: string | null;
  updated_at?: string | null;
  response?: string | null;
  error?: string | null;
  evidence_json?: unknown;
}

export interface TeamTaskDetail {
  id: string;
  provider: string;
  status: string;
  isExecuting: boolean;
  isStale: boolean;
  progress: number | null;
  prompt: string;
  currentStep: string | null;
  workflowStage: string | null;
  evidence: string | null;
  updatedAt: string | null;
}

const TEAM_TASK_STATUS_PRIORITY: Record<string, number> = {
  running: 0,
  streaming: 0,
  reviewing: 1,
  assigned: 2,
  queued: 3,
  pending: 3,
};

const VISIBLE_TEAM_TASK_STATUSES = new Set(Object.keys(TEAM_TASK_STATUS_PRIORITY));

function compactText(value: unknown, maxLength = 240): string | null {
  if (typeof value !== 'string') return null;
  const compact = value.trim().replace(/\s+/g, ' ');
  if (!compact) return null;
  return compact.length > maxLength ? `${compact.slice(0, maxLength)}…` : compact;
}

function fullText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text || null;
}

function parseTaskTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value.replace(' ', 'T')}Z`;
  const timestamp = Date.parse(normalized);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function summarizeEvidence(task: TeamTaskStatusSnapshot): string | null {
  const error = compactText(task.error);
  if (error) return `오류 · ${error}`;

  if (task.evidence_json) {
    const rawEvidence = typeof task.evidence_json === 'string'
      ? task.evidence_json
      : JSON.stringify(task.evidence_json);
    const evidence = compactText(rawEvidence, 180);
    if (evidence && evidence !== '{}' && evidence !== '[]') return `근거 · ${evidence}`;
  }

  const response = compactText(task.response, 180);
  return response ? `최신 응답 · ${response}` : null;
}

export function normalizeReportedProgress(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * 팀 호버에 노출할 현재 실행/대기 태스크를 실제 team_id 기준으로 묶는다.
 * 숫자 진행률은 API가 보고한 값만 사용하며, 상태에서 임의 추정하지 않는다.
 */
export function collectTeamTaskDetails(
  teamId: string,
  tasks: readonly TeamTaskStatusSnapshot[],
  nowMs = Date.now(),
  staleAfterMs = 3 * 60_000,
): TeamTaskDetail[] {
  const normalizedTeamId = normalizeTeamNodeId(teamId);

  return tasks
    .filter(task => task.team_id
      && normalizeTeamNodeId(task.team_id) === normalizedTeamId
      && typeof task.status === 'string'
      && VISIBLE_TEAM_TASK_STATUSES.has(task.status.trim().toLowerCase()))
    .map(task => {
      const status = String(task.status).trim().toLowerCase();
      const updatedAt = task.lastActivityAt ?? task.last_activity_at ?? task.updated_at ?? null;
      const updatedMs = parseTaskTime(updatedAt);
      const isExecuting = isLiveTeamTaskStatus(status);
      const isStale = task.liveness === 'stale'
        || (isExecuting && updatedMs != null && nowMs - updatedMs > staleAfterMs);
      return {
        id: task.id ?? `${normalizedTeamId}:${task.assigned_to ?? task.provider ?? 'unassigned'}:${updatedAt ?? status}`,
        provider: task.assigned_to?.trim() || task.provider?.trim() || '미배정',
        status,
        isExecuting,
        isStale,
        progress: normalizeReportedProgress(task.progress),
        // Compactness is a presentation concern. Preserve the source prompt here
        // so the explicit full-view dialog can show the complete work request.
        prompt: fullText(task.prompt) ?? '(작업 내용 없음)',
        currentStep: compactText(task.currentStep, 220),
        workflowStage: compactText(task.workflow_stage, 80),
        evidence: summarizeEvidence(task),
        updatedAt,
      };
    })
    .sort((left, right) => {
      const statusOrder = (TEAM_TASK_STATUS_PRIORITY[left.status] ?? 9)
        - (TEAM_TASK_STATUS_PRIORITY[right.status] ?? 9);
      if (statusOrder !== 0) return statusOrder;
      return (parseTaskTime(right.updatedAt) ?? 0) - (parseTaskTime(left.updatedAt) ?? 0);
    });
}

export interface LiveTeamActivity {
  teamIds: Set<string>;
  assignedMemberIdsByTeam: Map<string, Set<string>>;
}

export function normalizeTeamNodeId(teamId: string): string {
  return teamId.startsWith('team:') ? teamId : `team:${teamId}`;
}

export function isLiveTeamTaskStatus(status: unknown): boolean {
  return typeof status === 'string'
    && LIVE_TEAM_TASK_STATUSES.has(status.trim().toLowerCase());
}

export function collectLiveTeamActivity(tasks: readonly TeamTaskStatusSnapshot[]): LiveTeamActivity {
  const teamIds = new Set<string>();
  const assignedMemberIdsByTeam = new Map<string, Set<string>>();
  for (const task of tasks) {
    if (!task.team_id || !isLiveTeamTaskStatus(task.status)) continue;
    const teamId = normalizeTeamNodeId(task.team_id);
    teamIds.add(teamId);

    const assignedMemberIds = assignedMemberIdsByTeam.get(teamId) ?? new Set<string>();
    for (const memberId of [task.assigned_to, task.provider]) {
      if (typeof memberId === 'string' && memberId.trim()) {
        assignedMemberIds.add(memberId.trim());
      }
    }
    assignedMemberIdsByTeam.set(teamId, assignedMemberIds);
  }
  return { teamIds, assignedMemberIdsByTeam };
}

/**
 * Team glow is an execution signal, not an availability or historical signal.
 * A stale `working` base status must therefore fall back to idle when the team
 * has no task that is executing right now.
 */
export function deriveTeamExecutionStatus(baseStatus: string, hasLiveTask: boolean): string {
  if (hasLiveTask) return 'working';
  return baseStatus === 'working' ? 'idle' : baseStatus;
}
