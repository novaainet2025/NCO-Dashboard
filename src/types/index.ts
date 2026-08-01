// NCO Dashboard 타입 정의

export type AgentStatus = 'online' | 'idle' | 'working' | 'offline' | 'error';

export interface ProviderNodeData extends Record<string, unknown> {
  label: string;
  role: string;
  status: AgentStatus;
  score: number;
  enabled: boolean;
  taskCount: number;
  successRate: number;
  avgDurationMs: number;
  currentTask?: string | null;
  failedLast24h?: number;
}

export interface SessionNodeData extends Record<string, unknown> {
  label: string;
  host: string | null;
  cwd: string;
  connectedSince: string;
  collaboratingWith: string[];
}

export interface TeamNodeData extends Record<string, unknown> {
  label: string;
  members: string[];
  activeTask?: string | null;
  organizationId?: string | null;
  color?: string | null;
  workflow?: TeamWorkflow;
  status?: 'working' | 'idle';
  score?: number;
  grade?: string;
  completion?: number;
}

/** 회사(AX그룹) 노드 데이터 — type: 'nova-ax' */
export interface CompanyNodeData extends Record<string, unknown> {
  label: string;
  teamCount: number;
  activeTeams: number;
}

/** 팀 워크플로우 단계별 태스크 상태 집계 */
export interface TeamStageCount {
  pending: number;
  running: number;
  completed: number;
  failed: number;
  skipped: number;
}

export interface TeamWorkflow {
  discussion: TeamStageCount;
  design: TeamStageCount;
  implementation: TeamStageCount;
  review: TeamStageCount;
  verification: TeamStageCount;
}

export interface TeamMemberEntry {
  type: 'provider' | 'session' | 'nco-session';
  ref: string;
}

/** GET /api/teams 응답 항목 */
export interface TeamEntry {
  id: string;
  organizationId: string | null;
  name: string;
  slug: string;
  description?: string | null;
  color?: string | null;
  lead?: string | null;      // 팀 리더 워커 모델 (예: mlx)
  charter?: string | null;   // 상시 임무 — team-runner가 일일 자동 디스패치
  schedule?: string | null;  // 실제 실행 예약 cron(5-field). null이면 예약 없음
  createdAt?: string;
  updatedAt?: string;
  members: TeamMemberEntry[];
  workflow: TeamWorkflow;
  activeTask: string | null;
  status: 'working' | 'idle';
  isAlwaysOn?: boolean;
  isActive?: boolean;
  score?: number;
  grade?: string;
  completion?: number;
}

/** GET /api/organizations 응답 항목 */
export interface OrganizationEntry {
  id: string;
  name: string;
  slug: string;
  teamCount: number;
  manager?: string | null;   // 조직 관리 주체 (두뇌 세션)
  schedule?: string | null;  // 실제 실행 예약 cron(5-field). null이면 예약 없음
  isAlwaysOn?: boolean;
  isActive?: boolean;
}

export interface CollabEdgeData extends Record<string, unknown> {
  collaborationCount: number;
  lastCollabAt?: string;
  type?: 'team' | 'session' | 'ax' | 'task' | 'subagent' | 'file' | 'session-use' | 'mesh' | 'broadcast';
  /** inter-session 메시지가 모든 수신자에게 전송된 broadcast인지 여부. */
  isBroadcast?: boolean;
  /** 서브에이전트 연결이 NCO task 계보인지 CLI-native spawn인지 구분한다. */
  collaborationKind?: 'nco' | 'cli';
  label?: string;
}

// API 응답 타입
export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  updatedAt: string;
}

export interface TaskNodeData extends Record<string, unknown> {
  label: string;
  provider: string;
  status: string;
}

export interface FileNodeData extends Record<string, unknown> {
  label: string;
  file: string;
  tool: string;
  session: string;
}

export interface SubagentNodeData extends Record<string, unknown> {
  label: string;
  provider: string;
  status: string;
  parentTaskId?: string;
  externalAgentId?: string;
  parentExternalAgentId?: string;
  promptSummary?: string;
  source?: string;
  durationMs?: number;
}

export interface SubagentEntry {
  id: string;
  parentTaskId: string;
  rootTaskId?: string;
  parentProvider: string;
  spawnedByCli?: string | null;
  externalAgentId?: string;
  parentExternalAgentId?: string;
  name?: string;
  status: string;
  promptSummary?: string;
  startedAt?: string;
  updatedAt?: string;
  completedAt?: string;
  source?: string;
  evidenceSource?: string;
}

/** GET /api/invocations가 제공하는 실제 provider 보고 토큰 집계. */
export interface InvocationEntry {
  id: string;
  targetTaskId?: string;
  targetAgentId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  model?: string;
  createdAt?: string;
  completedAt?: string;
}

export interface GraphNode {
  id: string;
  type: 'provider' | 'session' | 'nco-session' | 'team' | 'nova-ax' | 'task' | 'file' | 'subagent';
  position: { x: number; y: number };
  data: ProviderNodeData | SessionNodeData | TeamNodeData | CompanyNodeData | TaskNodeData | FileNodeData | SubagentNodeData;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  animated: boolean;
  data: CollabEdgeData;
  style?: { strokeWidth?: number; opacity?: number };
}

export interface SessionEntry {
  id: string;
  name: string;
  label: string;
  cwd: string;
  connectedSince: string;
  host: string;
  isNco?: boolean;
}

export interface AgentEntry {
  id: string;
  name: string;
  status: AgentStatus;
  running: boolean;
  role: string;
  score: number;
  enabled: boolean;
  currentTask: string | null;
  taskCount?: number;
  successRate?: number;
  avgDurationMs?: number;
  p95LatencyMs?: number;
  failedLast24h?: number;
  health?: {
    consecutiveFailures: number;
    circuitState: string;
    lastError: string | null;
  };
}

export interface TaskEntry {
  id: string;
  mode: string;
  prompt: string;
  provider: string;
  assigned_to: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'assigned' | 'queued' | 'streaming' | 'reviewing' | 'lease_expired' | 'timed_out';
  /** NCO가 보고한 실제 진행률. 값이 없을 때 UI에서 추정 퍼센트를 만들지 않는다. */
  progress?: number | null;
  currentStep?: string | null;
  workflow_stage?: string | null;
  liveness?: string | null;
  lastActivityAt?: string | null;
  last_activity_at?: string | null;
  evidence_json?: unknown;
  result_json?: unknown;
  response?: string;
  error?: string;
  created_at: string;
  completed_at?: string;
  updated_at?: string;
  duration_ms?: number;
  project?: string;
  spawned_by_cli?: string | null;
  parent_task_id?: string | null;
  delegated_from?: string | null;
  team_id?: string | null;
}

export const STATUS_COLOR: Record<string, string> = {
  working: '#22d3ee',
  idle: '#64748b',
  online: '#64748b',
  offline: '#37474F',
  error: '#ef4444',
};
