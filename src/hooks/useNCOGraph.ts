import { useState, useEffect, useCallback, useRef } from 'react';
import type { GraphResponse, AgentEntry, TaskEntry, SessionEntry, TeamEntry, OrganizationEntry, SubagentEntry, InvocationEntry } from '../types';

export interface TeamScoreEntry {
  teamId: string;
  slug?: string;
  name?: string;
  organizationId?: string;
  score: number;
  grade: string;
  completion: number;
  n?: number;
  maxN?: number;
  sample?: '48h' | '7d' | 'all';
}

export interface OrganizationScoreEntry {
  orgId: string;
  name?: string;
  score: number;
  grade: string;
  teams: number;
  belowTarget?: Array<{ teamId: string; name: string; score: number; grade: string }>;
}

export interface HeatmapEntry {
  id: string;
  hours: number[];  // 24개 — 시간대별 실패 수
  total: number;
}

// 폴 주기(ms). WS(6201) 연결 실패 시 이 주기로 보강 엔드포인트를 배치 폴한다.
// 5초는 백엔드(요청당 ~3s, 다중 동시 요청 시 9s+로 악화)를 포화시켜 그래프 렌더를 방해했다 →
// 8초로 완화해 스파이크 간 백엔드 여유 확보(2026-07-25).
const POLL_INTERVAL = 8000;
const WS_RECONNECT_MAX_MS = 30_000;
const WS_WATCHDOG_INTERVAL = 15_000;
const NCO_API = '/api';
// 개별 fetch 타임아웃(ms). 백엔드가 특정 엔드포인트에서 응답 스트림을 닫지 않아
// r.json()이 영원히 pending 되면 Promise.all이 통째로 hang → 그래프가 "연결 중"에 영구 정지하던
// 근본 버그(2026-07-25 실측: graph 9s·agents 7s, 동시 16요청 시 전부 미완료)를 막는다.
const FETCH_TIMEOUT = 12000;
const RECENT_TASK_LIMIT = 30;
const LIVE_TASK_STATUSES = new Set(['running', 'streaming']);

interface MergeableTask {
  id: string;
  status?: unknown;
}

/**
 * Keep the bounded recent-task history first, then append live tasks that fell
 * outside that window. A live response wins for duplicate IDs because it is the
 * status-focused snapshot fetched in the same poll.
 */
export function mergeRecentAndLiveTasks<T extends MergeableTask>(
  recentTasks: readonly T[],
  liveTasks: readonly T[],
  recentLimit = RECENT_TASK_LIMIT,
): T[] {
  const liveById = new Map(
    liveTasks
      .filter(task => typeof task.status === 'string'
        && LIVE_TASK_STATUSES.has(task.status.trim().toLowerCase()))
      .map(task => [task.id, task] as const),
  );
  const merged = recentTasks.slice(0, recentLimit).flatMap(task => {
    const liveTask = liveById.get(task.id);
    if (liveTask) liveById.delete(task.id);
    if (liveTask) return [liveTask];
    const wasLive = typeof task.status === 'string'
      && LIVE_TASK_STATUSES.has(task.status.trim().toLowerCase());
    // The supplied live list is authoritative. If this task used to be live but
    // is absent now, retaining its recent/history row would recreate ghost glow.
    return wasLive ? [] : [task];
  });
  merged.push(...liveById.values());
  return merged;
}

/**
 * When the live request fails, the successful recent response supplies its own
 * live rows. Previous live rows remain fallback only outside the recent IDs, so
 * a fresh completion wins without hiding a fresh recent running task.
 */
export function getFallbackLiveTasks<T extends MergeableTask>(
  previousTasks: readonly T[],
  recentTasks: readonly T[],
): T[] {
  const recentIds = new Set(recentTasks.map(task => task.id));
  const currentRecentLiveTasks = recentTasks.filter(task =>
    typeof task.status === 'string'
      && LIVE_TASK_STATUSES.has(task.status.trim().toLowerCase()),
  );
  const previousLiveTasksOutsideRecent = previousTasks.filter(task =>
    !recentIds.has(task.id)
      && typeof task.status === 'string'
      && LIVE_TASK_STATUSES.has(task.status.trim().toLowerCase()),
  );
  return [...currentRecentLiveTasks, ...previousLiveTasksOutsideRecent];
}

/**
 * thunk 배열을 최대 `limit`개 동시 실행하고 결과를 "입력 순서 그대로" 반환한다.
 * 기존 Promise.all(16)은 16요청(StrictMode 개발모드에선 32)을 한꺼번에 쏴서 백엔드
 * (요청당 ~3s, 동시부하 시 9s+)를 포화시켰다 → agents 등이 타임아웃 폴백 → 카운터 0.
 * 동시성을 제한하면 각 요청이 완주해 데이터가 실제로 채워진다.
 */
async function runPooled<T>(thunks: Array<() => Promise<T>>, limit: number): Promise<T[]> {
  const results = new Array<T>(thunks.length);
  let next = 0;
  const worker = async () => {
    while (next < thunks.length) {
      const idx = next++;
      results[idx] = await thunks[idx]();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, thunks.length) }, worker));
  return results;
}

/** AbortController 타임아웃 + 실패 시 fallback 반환. 절대 reject/hang 하지 않는다. */
async function fetchJson<T>(url: string, fallback: T, timeoutMs = FETCH_TIMEOUT, parentSignal?: AbortSignal): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const abortFromParent = () => ctrl.abort();
  parentSignal?.addEventListener('abort', abortFromParent, { once: true });
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return fallback;
    return (await r.json()) as T;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', abortFromParent);
  }
}

/** 선택 기능 endpoint가 이 NCO 버전에 없으면(404/410) 다음 폴부터 조용히 생략한다.
 * 그래프와 무관한 부가 지표가 8초마다 오류·네트워크 부하를 만들지 않도록 한다. */
async function fetchOptionalJson<T>(
  url: string,
  fallback: T,
  unsupportedRef: { current: boolean },
  timeoutMs = FETCH_TIMEOUT,
  parentSignal?: AbortSignal,
): Promise<T> {
  if (unsupportedRef.current) return fallback;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const abortFromParent = () => ctrl.abort();
  parentSignal?.addEventListener('abort', abortFromParent, { once: true });
  try {
    const response = await fetch(url, { signal: ctrl.signal });
    if (response.status === 404 || response.status === 410) unsupportedRef.current = true;
    if (!response.ok) return fallback;
    return (await response.json()) as T;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', abortFromParent);
  }
}

/**
 * 그래프는 화면의 크리티컬 패스이므로, HTTP 응답 실패와 "유효하지만 노드가 없는" 응답을 구분한다.
 * 기존 fetchJson은 폴링의 fallback을 위해 실패를 빈 값으로 바꾸므로 이 구분을 만들 수 없다.
 */
async function fetchGraphSnapshot(parentSignal?: AbortSignal): Promise<{ graph: GraphResponse; received: boolean }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
  const abortFromParent = () => ctrl.abort();
  parentSignal?.addEventListener('abort', abortFromParent, { once: true });
  try {
    const response = await fetch(`${NCO_API}/dashboard/graph`, { signal: ctrl.signal });
    if (!response.ok) return { graph: { nodes: [], edges: [], updatedAt: '' }, received: false };
    const graph = await response.json() as GraphResponse;
    return {
      graph: {
        nodes: Array.isArray(graph?.nodes) ? graph.nodes : [],
        edges: Array.isArray(graph?.edges) ? graph.edges : [],
        updatedAt: graph?.updatedAt ?? '',
      },
      received: true,
    };
  } catch {
    return { graph: { nodes: [], edges: [], updatedAt: '' }, received: false };
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', abortFromParent);
  }
}

/** D3 재시작을 피하기 위한 의미 있는 그래프 상태 서명. 수집 시각만 바뀐 응답은 무시한다. */
function graphSignature(graph: GraphResponse): string {
  const nodes = graph.nodes.map((node) => {
    const data = node.data as Record<string, unknown>;
    return [
      node.id, node.type, data.label, data.status, data.currentTask, data.taskId, data.score,
      data.activeTask, data.connectedSince, JSON.stringify(data.workflow ?? null),
    ].map((value) => String(value ?? '')).join('\u001f');
  }).join('\u001e');
  const edges = graph.edges.map((edge) => [
    edge.id, edge.source, edge.target, edge.animated, edge.data?.type,
    edge.data?.collaborationCount, edge.data?.isBroadcast, edge.style?.strokeWidth, edge.style?.opacity,
  ].map((value) => String(value ?? '')).join('\u001f')).join('\u001e');
  return `${nodes}\u001d${edges}`;
}

/** SQLite UTC 타임스탬프("2026-07-01 04:26:45") → Date (UTC 기준 정확 파싱) */
export function parseNcoTs(ts: string | null | undefined): number {
  if (!ts) return 0;
  // 이미 ISO 형식(T 포함)이면 그대로, 아니면 공백을 T로 + Z 추가
  const iso = ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z';
  return new Date(iso).getTime();
}
// 127.0.0.1 강제(IPv4): Chromium은 localhost를 IPv6(::1)로 먼저 해석하는데
// WS 브리지는 127.0.0.1(IPv4)에만 바인딩 → 'ws://localhost'는 브라우저에서 연결 실패,
// 5초 폴백 폴링으로 저하된다. IPv4 명시로 실시간 WS 복구.
const NCO_WS = 'ws://127.0.0.1:6201';

export interface MlxLatency {
  local:  { latencyMs: number; online: boolean };
  remote: { latencyMs: number; online: boolean };
  checkedAt: string;
  lastKeepaliveAt: string | null;
}

export interface InterSessionMessage {
  id: string;
  from: string;
  to: string;
  text: string;
  ts: string;
}

/** GET /api/mesh/sessions — CLI mesh heartbeat의 원천 응답. */
export interface MeshSession {
  sessionId: string;
  agentId: string;
  pid?: number;
  status: string;
  workMode?: string;
  currentWork?: string;
  currentFiles?: string[];
  branch?: string;
  collaborators?: string[];
  startedAt?: string;
  lastHeartbeat?: string;
  messageQueue?: unknown[];
}

export interface FleetAgent {
  id: string;
  name: string;
  status: 'idle' | 'working' | 'error' | 'offline';
  currentTask: string | null;
  taskId?: string | null;
  since?: string | null;
}

export interface FleetHost {
  host: string;
  agents: FleetAgent[];
  from: string;
  ts: string;
}

export interface FleetData {
  hosts: FleetHost[];
  totalAgents: number;
  hostCount: number;
  updatedAt: string;
}

export interface NcoHealth {
  uptimeSeconds: number;
  agentsOnline: number;
  providerCount: number;
}

/** 그래프의 수신 상태. WS 연결 여부와 별개로 REST 스냅샷을 실제 받았는지 UI에 전달한다. */
export type DashboardDataState = 'checking' | 'ready' | 'empty' | 'unavailable';

export interface ActivityRecord {
  session: string;
  tool: string;
  action: string;
  file: string;
  project: string;
  ts: number;
  done?: boolean;
}

export interface MemoryOverview {
  totalMemories: number;
  totalAgents: number;
  lastConsolidatedAt: string | null;
  byAgent: Array<{ agentId: string; total: number; semantic_count: number; avg_importance: number; total_accesses: number; indexLoaded: boolean; latest?: string }>;
}

export interface ImprovementNote {
  filename: string;
  mtime: string;
  score: string;
  nextItems: string;
}

export interface ContextNotes {
  contextNote: { exists: boolean; content: string; mtime: string };
  improvementNotes: ImprovementNote[];
}

export interface ProjectEntry {
  name: string;
  done: number;
  fail: number;
  running: number;
  pending: number;
  total: number;
  agents: string[];
  lastAt: string;
  successPct: number | null;
}

/** IS status 메시지에서 파싱한 세션 상태 */
export interface SessionStatus {
  sessionName: string;
  host: string;
  status: 'idle' | 'working' | 'waiting' | 'online';
  providerCount: number;
  workingCount: number;
  providers: string[];
  cwd: string;
  lastStatusTs: string;
  lastMessage: string;
}

/** IS status 메시지 파싱 — 세션별 최신 상태 맵 생성 */
export function parseSessionStatuses(msgs: InterSessionMessage[]): Map<string, SessionStatus> {
  const map = new Map<string, SessionStatus>();

  for (const m of msgs) {
    const from = m.from;
    const text = m.text ?? '';
    if (!from) continue;

    // 호스트 추출: kangnote-claude-2 → kangnote
    const hostMatch = from.match(/^(.+?)-claude-\d+/);
    const host = hostMatch ? hostMatch[1] : from;

    const existing = map.get(from);
    // 최신 메시지만 유지
    if (existing && existing.lastStatusTs > m.ts) continue;

    // 패턴 1: "status: <name> <N> providers <status>"
    const p1 = text.match(/^status:\s+\S+\s+(\d+)\s+providers?\s+(.*)/i);
    // 패턴 2: "status: idle, no active task. cwd=... providers=NCO online(...)"
    const p2 = text.match(/^status:\s*(idle|working|waiting|busy)/i);
    // 패턴 3: fleet-sync 상태
    const p3 = text.match(/^status:\s*fleet-sync/i);
    // 패턴 4: 일반 status 브로드캐스트 (host=... config=...)
    const p4 = text.match(/^status:\s*host=/i);

    let status: SessionStatus['status'] = 'online';
    let providerCount = 0;
    let workingCount = 0;
    let providers: string[] = [];
    let cwd = '';

    if (p1) {
      providerCount = parseInt(p1[1], 10);
      const rest = p1[2];
      const wm = rest.match(/working[=:](\d+)/i);
      workingCount = wm ? parseInt(wm[1], 10) : 0;
      status = workingCount > 0 ? 'working' : 'idle';
    } else if (p2) {
      const rawStatus = p2[1].toLowerCase();
      status = rawStatus === 'busy' ? 'working' : rawStatus as SessionStatus['status'];
      // providers 파싱
      const pm = text.match(/providers?[=:]\s*NCO\s+online\(([^)]+)\)/i);
      if (pm) providers = pm[1].split(',').map(s => s.trim());
      providerCount = providers.length;
      // cwd 파싱
      const cm = text.match(/cwd[=:]([^\s.,]+)/i);
      if (cm) cwd = cm[1];
    } else if (p3 || p4) {
      status = 'online';
      // fleet-sync / config 상태 = online
      const pm = text.match(/providers?[=:]([\w-]+)/i);
      if (pm && pm[1] === 'all-ok') status = 'idle';
    } else if (/^(question:|answer:|done:)/i.test(text)) {
      // question = waiting, answer/done = 활동 중 → working
      if (/^question:/i.test(text)) {
        status = 'waiting';
      } else {
        // done:/answer: 메시지 = 작업 수행 완료/진행 중
        const msgAge = Date.now() - parseNcoTs(m.ts);
        status = msgAge < 120_000 ? 'working' : (existing?.status ?? 'online');
      }
    } else {
      // 기타 메시지 — 최근 2분 내 활동이면 working
      const msgAge = Date.now() - parseNcoTs(m.ts);
      status = msgAge < 120_000 ? 'working' : (existing?.status ?? 'online');
    }

    map.set(from, {
      sessionName: from,
      host,
      status,
      providerCount,
      workingCount,
      providers,
      cwd: cwd || existing?.cwd || '',
      lastStatusTs: m.ts,
      lastMessage: text.slice(0, 80),
    });
  }

  return map;
}

export function useNCOGraph() {
  const [graphData, setGraphData] = useState<GraphResponse>({ nodes: [], edges: [], updatedAt: '' });
  const [agents, setAgents] = useState<AgentEntry[]>([]);
  const [tasks, setTasks] = useState<TaskEntry[]>([]);
  const [subagents, setSubagents] = useState<SubagentEntry[]>([]);
  const [invocations, setInvocations] = useState<InvocationEntry[]>([]);
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [mlxLatency, setMlxLatency] = useState<MlxLatency | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapEntry[]>([]);
  const [sessionStatusMap, setSessionStatusMap] = useState<Map<string, SessionStatus>>(new Map());
  const [isMessages, setIsMessages] = useState<InterSessionMessage[]>([]);
  const [meshSessions, setMeshSessions] = useState<MeshSession[]>([]);
  const [fleetData, setFleetData] = useState<FleetData>({ hosts: [], totalAgents: 0, hostCount: 0, updatedAt: '' });
  const [ncoHealth, setNcoHealth] = useState<NcoHealth | null>(null);
  const [connected, setConnected] = useState(false);
  const [dataState, setDataState] = useState<DashboardDataState>('checking');
  const [liveActivities, setLiveActivities] = useState<Record<string, ActivityRecord[]>>({});
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [memoryOverview, setMemoryOverview] = useState<MemoryOverview | null>(null);
  const [contextNotes, setContextNotes] = useState<ContextNotes | null>(null);
  const [teams, setTeams] = useState<TeamEntry[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationEntry[]>([]);
  const [teamScores, setTeamScores] = useState<Record<string, TeamScoreEntry>>({});
  const [organizationScores, setOrganizationScores] = useState<Record<string, OrganizationScoreEntry>>({});
  const wsRef = useRef<WebSocket | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activityPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsReconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevAgentStatus = useRef<Map<string, string>>(new Map());
  // working 상태 sticky window — 폴 주기(activity 2s / main 5·15s / fleet 30s) 불일치로 인한
  // 랜덤 깜빡임 방지: 한 번 working 감지되면 STICKY_MS 동안 유지한다.
  const workingStickyRef = useRef<Map<string, number>>(new Map());
  const fleetAutoRefreshed = useRef(false);
  const latestHostTs = useRef<Map<string, string>>(new Map());
  // 첫 그래프 렌더 완료 여부 — 크리티컬 패스 조기 fetch를 첫 로드에만 수행(폴 중복 방지)
  const firstGraphLoadedRef = useRef(false);
  const mountedRef = useRef(false);
  const fetchInFlightRef = useRef(false);
  const fetchQueuedRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const fetchAllRef = useRef<(() => Promise<void>) | null>(null);
  const deferredFetchTimersRef = useRef<Set<number>>(new Set());
  const graphSignatureRef = useRef('');
  const mlxEndpointUnsupportedRef = useRef(false);

  // React StrictMode는 state updater를 중복 호출할 수 있다. updater 안에서 ref를 갱신하면
  // 첫 호출만 데이터를 반환하고 두 번째 호출은 이전(빈) 그래프를 반환할 수 있으므로,
  // 비교·ref 갱신·commit을 한 번의 명시적 경로로 분리한다.
  const commitGraph = useCallback((nextGraph: GraphResponse) => {
    const signature = graphSignature(nextGraph);
    if (graphSignatureRef.current === signature) return;
    graphSignatureRef.current = signature;
    setGraphData(nextGraph);
  }, []);

  const scheduleFetch = useCallback((delayMs = 0) => {
    const timer = window.setTimeout(() => {
      deferredFetchTimersRef.current.delete(timer);
      void fetchAllRef.current?.();
    }, delayMs);
    deferredFetchTimersRef.current.add(timer);
  }, []);

  const fetchAll = useCallback(async () => {
    // WS 이벤트·주기 폴링·visibility 복귀가 겹쳐도 하나의 수집만 실행한다.
    // 마지막 요청은 큐에 한 번만 남겨 최신 상태를 놓치지 않는다.
    if (fetchInFlightRef.current) {
      fetchQueuedRef.current = true;
      return;
    }
    fetchInFlightRef.current = true;
    const requestAbort = new AbortController();
    let graphSnapshotUnavailable = false;
    fetchAbortRef.current?.abort();
    fetchAbortRef.current = requestAbort;
    try {
      // ── 크리티컬 패스: 그래프를 최우선으로 즉시 렌더 ──────────────────────
      // 기존엔 16개 엔드포인트를 하나의 Promise.all로 묶어 "가장 느린 응답"이 끝나야
      // 그래프가 떴다(백엔드 포화 시 사실상 무한 → "NCO 연결 중" 영구 정지).
      // graph를 독립 fetch해 도착 즉시 raw 노드로 렌더하고, 보강(working/always-on)은
      // 아래 배치가 끝난 뒤 갱신한다. setGraphData는 이미 노드가 있으면 덮지 않는다.
      const graphSnapshotRequest = fetchGraphSnapshot(requestAbort.signal);
      // 빈 화면을 오래 "연결 중"이라고만 보이지 않게 한다. HTTP 응답이 아예 없으면
      // 현재 실행 중인 그래프를 보존하면서도 운영자가 즉시 재시도할 수 있는 상태로 전환한다.
      void graphSnapshotRequest.then(({ graph, received }) => {
        if (!mountedRef.current || requestAbort.signal.aborted) return;
        setDataState(received ? (graph.nodes.length ? 'ready' : 'empty') : 'unavailable');
      });
      if (!firstGraphLoadedRef.current) {
        void graphSnapshotRequest.then(({ graph: g }) => {
          if (!mountedRef.current || requestAbort.signal.aborted || !g?.nodes?.length) return;
          firstGraphLoadedRef.current = true;
          commitGraph(g);
        });
      }

      const graphSnapshot = await graphSnapshotRequest;
      if (!mountedRef.current || requestAbort.signal.aborted) return;
      const graphRes = graphSnapshot.graph;
      // 그래프는 대시보드의 필수 snapshot이다. 여기서 실패했는데 부가 endpoint 17개까지
      // 요청하면 장애 시 매 8초마다 서버와 콘솔을 불필요하게 포화시킨다.
      if (!graphSnapshot.received) {
        graphSnapshotUnavailable = true;
        return;
      }

      // MLX provider가 그래프에 없으면 latency endpoint는 설치되지 않은 선택 기능이다.
      // 첫 404도 남기지 않고 요청 자체를 생략하되, 실제 MLX provider가 보이는 배포에서는
      // 기존 optional fetch·timeout·unsupported fallback을 그대로 사용한다.
      const hasMlxProvider = graphRes.nodes.some(node =>
        node.type === 'provider' && `${node.id} ${node.data.label}`.toLowerCase().includes('mlx'),
      );

      // 동시 4개로 제한해 백엔드 포화 방지. 그래프 수신이 확인된 뒤에만 보강 데이터를 수집한다.
      const [agentsRes, tasksRes, liveTasksRes, sessionsRes, mlxRes, heatmapRes, msgsRes, fleetRes, healthRes, activityRes, projectsRes, memOverviewRes, ctxNotesRes, isActivityRes, teamsRes, orgsRes, meshRes] = await runPooled<any>([
        () => fetchJson<any>(`${NCO_API}/agents`, { agents: [] }, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/tasks?limit=50`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/tasks?limit=500&status=running,streaming`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/sessions`, { sessions: [] }, FETCH_TIMEOUT, requestAbort.signal),
        () => hasMlxProvider
          ? fetchOptionalJson<any>(`${NCO_API}/mlx/latency`, null, mlxEndpointUnsupportedRef, FETCH_TIMEOUT, requestAbort.signal)
          : Promise.resolve(null),
        () => fetchJson<any>(`${NCO_API}/tasks/heatmap`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/inter-session/messages`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/fleet/agents`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>('/health', null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/activity`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/projects?limit=20`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/memory/overview`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/dashboard/context-notes`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/inter-session/activity`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/teams`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/organizations`, null, FETCH_TIMEOUT, requestAbort.signal),
        () => fetchJson<any>(`${NCO_API}/mesh/sessions`, null, FETCH_TIMEOUT, requestAbort.signal),
      ], 4);
      if (!mountedRef.current || requestAbort.signal.aborted) return;
      // 빈 배열은 truthy → 타임아웃 폴백({nodes:[]})이 렌더된 그래프를 지워 "연결 중"으로
      // 되돌리던 버그(2026-07-25). 실제로 노드가 있을 때만 갱신하고, 빈 응답은 무시(이전값 유지).
      if (graphRes.nodes?.length) {
        commitGraph(graphRes);
      }

      // 빈 배열 폴백(타임아웃)이 실제 에이전트 목록을 지워 카운터가 0으로 깜빡이던 버그 방지.
      // NCO는 항상 프로바이더 노드를 가지므로 빈 응답 = 실패 → 이전값 유지.
      if (agentsRes.agents?.length) {
        // setAgents는 아래 working 상태 보강 후 호출 (중복 방지)
        // 에이전트 상태 전환 시 알림 (데스크탑 + AudioContext beep)
        for (const a of agentsRes.agents as AgentEntry[]) {
          const prev = prevAgentStatus.current.get(a.id);
          const toError = prev && prev !== 'error' && a.status === 'error';
          const recovered = prev === 'error' && a.status !== 'error';

          if (toError || recovered) {
            // 데스크탑 알림
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification(`NCO ${toError ? '⚠ Alert' : '✓ Recovered'}: ${a.id}`, {
                body: toError ? '에이전트 error 상태 전환 (CB OPEN)' : '에이전트 복구됨',
                icon: '/favicon.ico',
              });
            }
            // AudioContext beep — error=하강음(440→220Hz), 복구=상승음(220→440Hz)
            try {
              const ctx = new AudioContext();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.type = 'sine';
              const now = ctx.currentTime;
              osc.frequency.setValueAtTime(toError ? 440 : 220, now);
              osc.frequency.linearRampToValueAtTime(toError ? 220 : 440, now + 0.3);
              gain.gain.setValueAtTime(0.12, now);
              gain.gain.linearRampToValueAtTime(0, now + 0.4);
              osc.start(now);
              osc.stop(now + 0.4);
              osc.onended = () => ctx.close();
              setTimeout(() => { ctx.close().catch(() => {}); }, 600);
            } catch {}
          }

          prevAgentStatus.current.set(a.id, a.status);
        }
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
          Notification.requestPermission().catch(() => {});
        }
      }
      const mapTasks = (rawTasks: Record<string, unknown>[]) => rawTasks.map((t) => {
        const createdMs = parseNcoTs(t.created_at as string);
        const completedMs = parseNcoTs(t.completed_at as string);
        const duration_ms = completedMs && createdMs ? completedMs - createdMs : (t.duration_ms as number | undefined);
        return {
          ...t,
          provider: (t.provider as string | undefined) ?? (t.assigned_to as string | undefined) ?? '',
          duration_ms,
        } as TaskEntry;
      });
      const recentTaskResponseReceived = Array.isArray(tasksRes?.tasks);
      const liveTaskResponseReceived = Array.isArray(liveTasksRes?.tasks);
      if (recentTaskResponseReceived || liveTaskResponseReceived) {
        const mappedRecent = recentTaskResponseReceived
          ? mapTasks(tasksRes.tasks as Record<string, unknown>[])
          : null;
        const mappedLive = liveTaskResponseReceived
          ? mapTasks(liveTasksRes.tasks as Record<string, unknown>[])
          : null;
        setTasks(previousTasks => {
          const recentTasks = mappedRecent ?? previousTasks.slice(0, RECENT_TASK_LIMIT);
          const liveTasks = mappedLive
            ?? (mappedRecent
              ? getFallbackLiveTasks(previousTasks, mappedRecent)
              : previousTasks);
          return mergeRecentAndLiveTasks(recentTasks, liveTasks);
        });
      }
      if (sessionsRes.sessions?.length || sessionsRes.ncoSessions?.length) {
        // ncoSessions(프로바이더)와 sessions(인간) 합산 — isNco 플래그로 구분
        const human: SessionEntry[] = sessionsRes.sessions;
        const nco: SessionEntry[] = (sessionsRes.ncoSessions ?? []).map((s: SessionEntry) => ({ ...s, isNco: true }));
        setSessions([...human, ...nco]);
      }
      if (mlxRes?.local) setMlxLatency(mlxRes);
      if (heatmapRes?.agents) setHeatmap(heatmapRes.agents);
      if (msgsRes?.messages) {
        setIsMessages(msgsRes.messages);
        const statusMap = parseSessionStatuses(msgsRes.messages);
        // IS activity endpoint로 보강 — messages.log 500줄 분석 기반 빈도 감지
        if (isActivityRes?.sessions) {
          for (const sa of isActivityRes.sessions as Array<{ name: string; status: string; statusSource: string; lastMsgTs: string; lastMsgText: string; msgCount1m: number; msgCount5m: number }>) {
            const existing = statusMap.get(sa.name);
            if (!existing) {
              // IS 메시지 20개에 없었지만 activity 500줄에는 있는 세션 추가
              const hostMatch = sa.name.match(/^(.+?)-claude-\d+/);
              statusMap.set(sa.name, {
                sessionName: sa.name,
                host: hostMatch ? hostMatch[1] : sa.name,
                status: sa.status as SessionStatus['status'],
                providerCount: 0,
                workingCount: sa.status === 'working' ? 1 : 0,
                providers: [],
                cwd: '',
                lastStatusTs: sa.lastMsgTs,
                lastMessage: sa.lastMsgText?.slice(0, 80) ?? '',
              });
            } else if (sa.status === 'working' && existing.status !== 'working') {
              // activity 분석이 working인데 messages에선 idle — activity 우선 (더 넓은 분석)
              existing.status = 'working';
              existing.workingCount = Math.max(existing.workingCount, 1);
            }
          }
        }
        setSessionStatusMap(statusMap);
      }
      if (Array.isArray(meshRes?.sessions)) setMeshSessions(meshRes.sessions as MeshSession[]);
      if (fleetRes?.hosts) {
        setFleetData(prev => {
          const newHosts = (fleetRes.hosts as FleetHost[]).map(incomingHost => {
            const incomingTs = incomingHost.ts;
            const existingTs = latestHostTs.current.get(incomingHost.host.toLowerCase());
            if (existingTs && incomingTs < existingTs) {
              const existingHost = prev.hosts.find(h => h.host.toLowerCase() === incomingHost.host.toLowerCase());
              return existingHost || incomingHost;
            }
            latestHostTs.current.set(incomingHost.host.toLowerCase(), incomingTs);
            return incomingHost;
          });
          const totalAgents = newHosts.reduce((sum, h) => sum + h.agents.length, 0);
          return {
            hosts: newHosts,
            totalAgents,
            hostCount: newHosts.length,
            updatedAt: fleetRes.updatedAt || new Date().toISOString()
          };
        });
      }
      if (activityRes?.activities) setLiveActivities(activityRes.activities);
      if (projectsRes?.projects) setProjects(projectsRes.projects);
      // 빈 배열 폴백이 팀/회사 목록을 지우지 않도록 length 가드 (teams 응답 66KB → 타임아웃 잦음)
      if (teamsRes?.teams?.length) setTeams(teamsRes.teams);
      if (orgsRes?.organizations?.length) setOrganizations(orgsRes.organizations);
      if (memOverviewRes?.byAgent) setMemoryOverview(memOverviewRes as MemoryOverview);
      if (ctxNotesRes?.improvementNotes) setContextNotes(ctxNotesRes as ContextNotes);
      if (healthRes?.runtime?.uptime != null) {
        setNcoHealth({
          uptimeSeconds: healthRes.runtime.uptime,
          agentsOnline: healthRes.runtime.agentsOnline ?? 0,
          providerCount: healthRes.providerCount ?? 0,
        });
      }

      // 에이전트 실시간 상태를 그래프 노드에 병합
      // 백엔드 status + activity/tasks 기반으로 working 상태 보강
      if (agentsRes.agents && graphRes.nodes) {
        const agentMap = new Map(agentsRes.agents.map((a: AgentEntry) => [a.id, a]));

        // working 판정 소스 3가지: activity, tasks, IS 메시지
        const workingProviders = new Set<string>();

        // 1) activity — 진행 중 도구 활동이 있으면 해당 세션의 프로바이더 = working
        const acts = activityRes?.activities ?? {};
        for (const [sessionId, records] of Object.entries(acts)) {
          const hasActive = (records as any[]).some((r: any) => !r.done);
          if (!hasActive) continue;
          // 세션 ID에서 프로바이더 추론: nco-codex → codex, unknown/claude-N → claude-code
          const provMatch = sessionId.match(/^nco-(.+)$/);
          if (provMatch) {
            workingProviders.add(provMatch[1]);
          } else {
            workingProviders.add('claude-code'); // 기본 = claude-code
          }
        }

        // 2) tasks — running/assigned/streaming 태스크가 있는 프로바이더
        const taskList = (tasksRes.tasks ?? []) as Record<string, unknown>[];
        for (const t of taskList) {
          const st = t.status as string;
          if (st === 'running' || st === 'assigned' || st === 'streaming') {
            const prov = (t.assigned_to as string) ?? (t.provider as string) ?? '';
            if (prov) workingProviders.add(prov);
          }
        }

        // 3) IS 메시지 — 최근 5분 내 working 상태 보고 + sessionStatusMap 활용
        const sMap = msgsRes?.messages ? parseSessionStatuses(msgsRes.messages) : new Map<string, SessionStatus>();
        for (const [, ss] of sMap) {
          if (ss.status === 'working' && ss.providers.length > 0) {
            // 원격 세션에서 working 중인 프로바이더 → fleet 노드에 반영
            ss.providers.forEach(p => workingProviders.add(`fleet:${ss.host}:${p}`));
          }
        }

        // sticky window 병합 — 깜빡임 안정화: 이번에 working이면 타임스탬프 갱신,
        // 도구 호출 간 생성 침묵 브리지 — 한 번 working이면 45초 유지.
        const STICKY_MS = 45000;
        const nowMs = Date.now();
        const sticky = workingStickyRef.current;
        for (const p of workingProviders) sticky.set(p, nowMs);
        for (const [p, ts] of sticky) {
          if (nowMs - ts <= STICKY_MS) workingProviders.add(p);
          else sticky.delete(p);
        }

        const mergedNodes = graphRes.nodes.map((node: any) => {
          const agent = agentMap.get(node.id) as AgentEntry | undefined;
          if (!agent) return node;

          // working 판정: 백엔드 확정값 우선, 그 외 activity/task/IS 기반 보강
          let effectiveStatus = agent.status;
          if (effectiveStatus !== 'working' && effectiveStatus !== 'error') {
            if (workingProviders.has(agent.id)) {
              effectiveStatus = 'working';
            }
          }

          return {
            ...node,
            data: {
              ...node.data,
              status: effectiveStatus,
              currentTask: agent.currentTask,
              score: agent.score,
              taskCount: agent.taskCount ?? node.data.taskCount,
              successRate: agent.successRate ?? node.data.successRate,
              avgDurationMs: agent.avgDurationMs ?? node.data.avgDurationMs,
              p95LatencyMs: agent.p95LatencyMs ?? node.data.p95LatencyMs,
              failedLast24h: agent.failedLast24h ?? 0,
              // 리밋 단일 신호: statusline과 동일하게 gate.available===false 사용
              // (status=error뿐 아니라 gate로 리밋된 idle 프로바이더도 표시 — 표면 간 일치)
              limited: (agent as unknown as { gate?: { available?: boolean } }).gate?.available === false,
              cooldownUntil: (agent as unknown as { gate?: { cooldownUntil?: string | null } }).gate?.cooldownUntil ?? null,
              gateReason: (agent as unknown as { gate?: { reason?: string | null } }).gate?.reason ?? null,
            },
          };
        });
        // 상시임무(예약) 신호를 팀/조직 노드 data에 주입 — 그래프 타이머 아이콘 렌더용.
        // teams/organizations API는 이미 fetch됨(isAlwaysOn 포함)이라 서버 그래프 재빌드 없이 프론트에서 병합한다.
        const alwaysOnByNodeId = new Map<string, boolean>();
        const scheduleByNodeId = new Map<string, string | null>();
        const activeByNodeId = new Map<string, boolean>();
        if (teamsRes?.teams) for (const t of teamsRes.teams as TeamEntry[]) {
          alwaysOnByNodeId.set(`team:${t.id}`, t.isAlwaysOn === true);
          scheduleByNodeId.set(`team:${t.id}`, t.schedule ?? null);
          activeByNodeId.set(`team:${t.id}`, t.isActive !== false);
        }
        if (orgsRes?.organizations) for (const o of orgsRes.organizations as OrganizationEntry[]) {
          alwaysOnByNodeId.set(`org:${o.id}`, o.isAlwaysOn === true);
          scheduleByNodeId.set(`org:${o.id}`, o.schedule ?? null);
          activeByNodeId.set(`org:${o.id}`, o.isActive !== false);
        }
        // fleet 노드 working 상태 반영 + 팀/조직 예약 신호 주입
        const finalNodes = mergedNodes.map((node: any) => {
          let out = node;
          if (alwaysOnByNodeId.has(node.id)) {
            out = {
              ...out,
              data: {
                ...out.data,
                isAlwaysOn: alwaysOnByNodeId.get(node.id),
                schedule: scheduleByNodeId.get(node.id) ?? null,
                isActive: activeByNodeId.get(node.id) ?? true,
              },
            };
          }
          if (node.id.startsWith('fleet:')) {
            const isFleetWorking = workingProviders.has(node.id);
            if (isFleetWorking && out.data.status !== 'working') {
              out = { ...out, data: { ...out.data, status: 'working' } };
            }
          }
          return out;
        });
        // 빈 그래프로 덮어쓰기 금지 — 백엔드 타임아웃 시 이전 렌더 유지(깜빡임 방지)
        if (finalNodes.length) {
          const nextGraph = { ...graphRes, nodes: finalNodes } as GraphResponse;
          commitGraph(nextGraph);
        }

        // 에이전트 목록도 working 상태 보강 (RightPanel에서 사용)
        const enhancedAgents = (agentsRes.agents as AgentEntry[]).map(a => {
          if (a.status !== 'working' && a.status !== 'error') {
            if (workingProviders.has(a.id)) {
              return { ...a, status: 'working' as const };
            }
          }
          return a;
        });
        setAgents(enhancedAgents);
      } else if (agentsRes.agents?.length) {
        setAgents(agentsRes.agents);
      }
    } catch (err) {
      if (!requestAbort.signal.aborted) console.warn('[NCO] fetch error', err);
    } finally {
      if (fetchAbortRef.current === requestAbort) fetchAbortRef.current = null;
      fetchInFlightRef.current = false;
      // 그래프 snapshot 자체가 실패한 경우 WS 이벤트가 남긴 즉시 재시도 큐를 비운다.
      // 다음 정기 폴링/명시적 재시도만 허용해 장애 중 request storm을 만들지 않는다.
      if (graphSnapshotUnavailable) {
        fetchQueuedRef.current = false;
      } else if (fetchQueuedRef.current && mountedRef.current) {
        fetchQueuedRef.current = false;
        queueMicrotask(() => { void fetchAllRef.current?.(); });
      }
    }
  }, [commitGraph]);
  fetchAllRef.current = fetchAll;

  // fleet 수동 갱신 (POST /api/fleet/refresh → 4초 후 fetchAll)
  const fleetRefresh = useCallback(async () => {
    try {
      await fetch(`${NCO_API}/fleet/refresh`, { method: 'POST' });
      scheduleFetch(4000);
    } catch {}
  }, [scheduleFetch]);

  // WebSocket 연결
  useEffect(() => {
    mountedRef.current = true;
    let reconnectAttempt = 0;
    let disposed = false;
    const startPolling = (intervalMs: number) => {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(() => {
        if (document.visibilityState === 'visible') void fetchAll();
      }, intervalMs);
    };
    const scheduleReconnect = () => {
      if (disposed || !mountedRef.current || wsReconnectRef.current) return;
      const baseDelay = Math.min(WS_RECONNECT_MAX_MS, 1000 * (2 ** Math.min(reconnectAttempt, 5)));
      const jitter = Math.round(baseDelay * (0.1 + Math.random() * 0.15));
      reconnectAttempt += 1;
      wsReconnectRef.current = setTimeout(() => {
        wsReconnectRef.current = null;
        connect();
      }, baseDelay + jitter);
    };
    const connect = () => {
      if (disposed || !mountedRef.current) return;
      try {
        const ws = new WebSocket(NCO_WS);
        wsRef.current = ws;

        ws.onopen = () => {
          if (disposed || wsRef.current !== ws) return ws.close();
          reconnectAttempt = 0;
          setConnected(true);
          // WS가 열려도 정기 스냅샷은 유지한다. 이벤트 누락/half-open 시에도 화면이 멈추지 않는다.
          startPolling(POLL_INTERVAL * 3);
        };

        ws.onmessage = (event) => {
          if (disposed || wsRef.current !== ws) return;
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'task:started' || msg.type === 'task:completed' || msg.type === 'task:failed' ||
                (typeof msg.type === 'string' && msg.type.startsWith('subagent:'))) {
              // 태스크 이벤트 → 즉시 리프레시
              fetchAll();
            } else if (typeof msg.type === 'string' && (msg.type.startsWith('team:') || msg.type.startsWith('organization:'))) {
              // 팀/회사 생성·수정·삭제 → 새로고침 없이 그래프 즉시 갱신
              fetchAll();
            } else if (msg.type === 'fleet:update') {
              // fleet:update 수신 시 즉시 갱신
              const { host, agents: fleetAgents, ts } = msg;
              const hostKey = host.toLowerCase();
              const incomingTs = ts || new Date().toISOString();

              const existingTs = latestHostTs.current.get(hostKey);
              if (existingTs && incomingTs < existingTs) {
                return;
              }
              latestHostTs.current.set(hostKey, incomingTs);

              // 1. fleetData 갱신
              setFleetData(prev => {
                const existingHostIdx = prev.hosts.findIndex(h => h.host.toLowerCase() === hostKey);
                const mappedAgents = (fleetAgents || []).map((a: any) => ({
                  id: a.id,
                  name: a.name || a.id,
                  status: a.status,
                  currentTask: a.currentTask,
                  taskId: a.taskId,
                  since: a.since
                }));
                const newHost: FleetHost = {
                  host,
                  agents: mappedAgents,
                  from: `${host}-push`,
                  ts: incomingTs
                };
                let newHosts = [...prev.hosts];
                if (existingHostIdx >= 0) {
                  newHosts[existingHostIdx] = newHost;
                } else {
                  newHosts.push(newHost);
                }
                const totalAgents = newHosts.reduce((sum, h) => sum + h.agents.length, 0);
                return {
                  hosts: newHosts,
                  totalAgents,
                  hostCount: newHosts.length,
                  updatedAt: incomingTs
                };
              });

              // 2. graphData.nodes 내의 해당 fleet 노드 상태 즉시 갱신
              setGraphData(prev => {
                if (!prev.nodes) return prev;
                const updatedNodes = prev.nodes.map((node: any) => {
                  if (node.id.startsWith(`fleet:${host}:`)) {
                    const agentId = node.id.split(':').pop();
                    const matchingAgent = (fleetAgents || []).find((a: any) => a.id === agentId);
                    if (matchingAgent) {
                      return {
                        ...node,
                        data: {
                          ...node.data,
                          status: matchingAgent.status,
                          currentTask: matchingAgent.currentTask,
                          taskId: matchingAgent.taskId,
                          since: matchingAgent.since,
                        }
                      };
                    }
                  }
                  return node;
                });
                return { ...prev, nodes: updatedNodes };
              });

              fetchAll();
            } else if (msg.type === 'activity:update') {
              // 도구 활동 이벤트 → activity만 빠르게 갱신
              void fetchJson<any>(`${NCO_API}/activity`, null, 8_000).then(res => {
                if (mountedRef.current && res?.activities) setLiveActivities(res.activities);
              });
            }
          } catch {}
        };

        ws.onclose = () => {
          if (disposed || !mountedRef.current || wsRef.current !== ws) return;
          wsRef.current = null;
          setConnected(false);
          // WS가 끊긴 동안에는 짧은 폴링 + capped exponential backoff로 계속 회복을 시도한다.
          startPolling(POLL_INTERVAL);
          scheduleReconnect();
        };

        ws.onerror = () => ws.close();
      } catch {
        // WebSocket 생성 자체가 실패해도 REST 폴링과 재연결은 계속한다.
        setConnected(false);
        startPolling(POLL_INTERVAL);
        scheduleReconnect();
      }
    };

    fetchAll();
    // 초기 로드 3초 후 fleet 자동 갱신 (1회만)
    let autoFleetTimer: ReturnType<typeof setTimeout> | null = null;
    if (!fleetAutoRefreshed.current) {
      fleetAutoRefreshed.current = true;
      autoFleetTimer = setTimeout(() => {
        void fleetRefresh();
      }, 3000);
    }
    connect();

    // fleet 30초마다 자동 갱신 (원격 PC 실시간 작업 상태 반영)
    const fleetTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void fleetRefresh();
    }, 30 * 1000);

    // activity 적응형 폴링: 활성 시 4초, 빈 응답 10회 연속 시 12초로 전환
    // 빈 응답 3회 연속 시 stale 활동 기록을 클리어 (에이전트 idle 전환 후 잔상 방지)
    // 2초→4초 완화: activity 엔드포인트도 백엔드 부하(요청당 ~2.5s)라 2초 폴은 상시 겹침 → 포화 가중.
    let emptyCount = 0;
    const ACTIVITY_FAST = 4000;
    const ACTIVITY_SLOW = 12000;
    const EMPTY_CLEAR_THRESHOLD = 3;
    const pollActivity = async () => {
      const res = await fetchJson<any>(`${NCO_API}/activity`, null, 8_000);
      if (disposed || !mountedRef.current) return;
      try {
        const acts = res?.activities ?? {};
        const hasActivity = Object.keys(acts).length > 0;
        if (hasActivity) {
          setLiveActivities(acts);
          emptyCount = 0;
        } else {
          emptyCount++;
          // 3회 연속 빈 응답 → stale 활동 클리어
          if (emptyCount === EMPTY_CLEAR_THRESHOLD) {
            setLiveActivities({});
          }
        }
        // 빈 응답 10회 초과 → 10초 인터벌; 활성 있으면 2초 복귀
        const nextDelay = emptyCount > 10 ? ACTIVITY_SLOW : ACTIVITY_FAST;
        activityPollRef.current = setTimeout(pollActivity, nextDelay) as unknown as ReturnType<typeof setInterval>;
      } catch {
        activityPollRef.current = setTimeout(pollActivity, ACTIVITY_SLOW) as unknown as ReturnType<typeof setInterval>;
      }
    };
    activityPollRef.current = setTimeout(pollActivity, ACTIVITY_FAST) as unknown as ReturnType<typeof setInterval>;

    const refreshScores = () => {
      Promise.all([
        fetchJson<any>(`${NCO_API}/teams/scores`, null, 8_000),
        fetchJson<any>(`${NCO_API}/org/scores`, null, 8_000),
      ]).then(([teamResponse, organizationResponse]) => {
        if (disposed || !mountedRef.current) return;
        if (Array.isArray(teamResponse)) {
          const scoreMap: Record<string, TeamScoreEntry> = {};
          teamResponse.forEach((score: TeamScoreEntry) => {
            if (score.teamId) scoreMap[score.teamId] = score;
          });
          setTeamScores(scoreMap);
        }
        if (Array.isArray(organizationResponse)) {
          const scoreMap: Record<string, OrganizationScoreEntry> = {};
          organizationResponse.forEach((score: OrganizationScoreEntry) => {
            if (score.orgId) scoreMap[score.orgId] = score;
          });
          setOrganizationScores(scoreMap);
        }
      }).catch(() => {
        // 조용히 이전값 유지
      });
    };
    const scorePollTimer = setInterval(refreshScores, 30000);
    // 초기 1회 즉시 호출
    refreshScores();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchAll();
        if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED || wsRef.current.readyState === WebSocket.CLOSING) {
          connect();
        }
      }
    };
    const onOnline = () => {
      reconnectAttempt = 0;
      void fetchAll();
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) connect();
    };
    // REST health probe가 실패하면 OPEN으로 남은 WS도 half-open으로 취급해 재연결한다.
    const wsWatchdogTimer = setInterval(() => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        connect();
        return;
      }
      void fetchJson(`${NCO_API.replace('/api', '')}/health`, null, 4_000).then(health => {
        if (!health && !disposed && wsRef.current === ws) ws.close();
      });
    }, WS_WATCHDOG_INTERVAL);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);

    return () => {
      disposed = true;
      mountedRef.current = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      fetchAbortRef.current?.abort();
      wsRef.current?.close();
      wsRef.current = null;
      if (pollRef.current) clearInterval(pollRef.current);
      if (activityPollRef.current) clearTimeout(activityPollRef.current as unknown as ReturnType<typeof setTimeout>);
      if (wsReconnectRef.current) clearTimeout(wsReconnectRef.current);
      if (autoFleetTimer) clearTimeout(autoFleetTimer);
      for (const timer of deferredFetchTimersRef.current) clearTimeout(timer);
      deferredFetchTimersRef.current.clear();
      clearInterval(fleetTimer);
      clearInterval(scorePollTimer);
      clearInterval(wsWatchdogTimer);
    };
  }, [fetchAll, fleetRefresh]);

  // 서브에이전트 계보와 실행 토큰은 느린 17개 보강 endpoint batch에서 분리한다.
  // 2.5초 독립 폴로 반영하므로 memory/fleet timeout 중에도 협업 노드가 바로 나타난다.
  // 토큰은 provider가 실제 usage를 보고한 값만 쓰고, 0은 추정하지 않은 "측정 대기"다.
  // 각 endpoint 실패/타임아웃에서는 마지막 정상 snapshot을 유지한다.
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const pollWorkTelemetry = async () => {
      const [subagentResponse, invocationResponse] = await Promise.all([
        fetchJson<{ subagents?: Array<Record<string, unknown>>; subagentRuns?: Array<Record<string, unknown>> } | null>(
          `${NCO_API}/subagents?includeRecentSeconds=300&limit=100`,
          null,
          6_000,
        ),
        fetchJson<{ invocations?: Array<Record<string, unknown>> } | null>(
          `${NCO_API}/invocations?limit=200`,
          null,
          6_000,
        ),
      ]);
      if (disposed) return;
      const rawSubagents = subagentResponse?.subagents ?? subagentResponse?.subagentRuns;
      if (Array.isArray(rawSubagents)) {
        setSubagents(rawSubagents.map((subagent) => ({
          id: String(subagent.id ?? ''),
          parentTaskId: String(subagent.parentTaskId ?? ''),
          rootTaskId: typeof subagent.rootTaskId === 'string' ? subagent.rootTaskId : undefined,
          parentProvider: String(subagent.parentProvider ?? ''),
          spawnedByCli: typeof subagent.spawnedByCli === 'string' ? subagent.spawnedByCli : null,
          externalAgentId: typeof subagent.externalAgentId === 'string' ? subagent.externalAgentId : undefined,
          parentExternalAgentId: typeof subagent.parentExternalAgentId === 'string' ? subagent.parentExternalAgentId : undefined,
          name: typeof subagent.name === 'string' ? subagent.name : undefined,
          status: String(subagent.status ?? 'working'),
          promptSummary: typeof subagent.promptSummary === 'string' ? subagent.promptSummary : undefined,
          startedAt: typeof subagent.startedAt === 'string' ? subagent.startedAt : undefined,
          updatedAt: typeof subagent.updatedAt === 'string' ? subagent.updatedAt : undefined,
          completedAt: typeof subagent.completedAt === 'string' ? subagent.completedAt : undefined,
          source: typeof subagent.source === 'string' ? subagent.source : undefined,
          evidenceSource: typeof subagent.evidenceSource === 'string' ? subagent.evidenceSource : undefined,
        })).filter((subagent) => subagent.id && subagent.parentTaskId));
      }
      if (Array.isArray(invocationResponse?.invocations)) {
        setInvocations(invocationResponse.invocations.map((invocation) => ({
          id: String(invocation.id ?? ''),
          targetTaskId: typeof invocation.targetTaskId === 'string' ? invocation.targetTaskId : undefined,
          targetAgentId: String(invocation.targetAgentId ?? ''),
          status: String(invocation.status ?? 'pending'),
          promptTokens: Number(invocation.promptTokens ?? 0),
          completionTokens: Number(invocation.completionTokens ?? 0),
          totalTokens: Number(invocation.totalTokens ?? 0),
          model: typeof invocation.model === 'string' ? invocation.model : undefined,
          createdAt: typeof invocation.createdAt === 'string' ? invocation.createdAt : undefined,
          completedAt: typeof invocation.completedAt === 'string' ? invocation.completedAt : undefined,
        })).filter((invocation) => invocation.id && invocation.targetAgentId));
      }
      timer = setTimeout(pollWorkTelemetry, subagentResponse || invocationResponse ? 2_500 : 8_000);
    };

    void pollWorkTelemetry();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return {
    graphData, agents, tasks, subagents, invocations, sessions, mlxLatency, heatmap, isMessages, meshSessions,
    fleetData, ncoHealth, connected, dataState, liveActivities, projects, memoryOverview,
    contextNotes, sessionStatusMap, teams, organizations, teamScores,
    organizationScores, refresh: fetchAll, fleetRefresh,
  };
}

export interface TimelinePoint {
  ts: string;
  successRate: number;
  avgDuration: number;
  count: number;
}

export function useAgentTimeline(agentId: string | null) {
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!agentId) {
      setTimeline([]);
      return;
    }

    let cancelled = false;

    const fetchTimeline = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${NCO_API}/tasks?provider=${encodeURIComponent(agentId)}&limit=50`);
        const data = await res.json();
        const tasks: Record<string, unknown>[] = data.tasks ?? [];

        // 시간순 정렬 (오래된 것 먼저)
        tasks.sort((a, b) => parseNcoTs(a.created_at as string) - parseNcoTs(b.created_at as string));

        // 1시간 단위 그룹핑
        const buckets = new Map<string, { success: number; fail: number; totalDuration: number; count: number }>();

        for (const t of tasks) {
          const ms = parseNcoTs(t.created_at as string);
          if (!ms) continue;
          const d = new Date(ms);
          // 시간 단위 키: "YYYY-MM-DD HH:00"
          const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:00`;

          let bucket = buckets.get(key);
          if (!bucket) {
            bucket = { success: 0, fail: 0, totalDuration: 0, count: 0 };
            buckets.set(key, bucket);
          }

          bucket.count++;
          const status = t.status as string;
          if (status === 'done' || status === 'completed') {
            bucket.success++;
          } else if (status === 'failed' || status === 'error') {
            bucket.fail++;
          }

          const createdMs = parseNcoTs(t.created_at as string);
          const completedMs = parseNcoTs(t.completed_at as string);
          const duration = completedMs && createdMs ? completedMs - createdMs : (t.duration_ms as number | undefined);
          if (duration && duration > 0) {
            bucket.totalDuration += duration;
          }
        }

        const points: TimelinePoint[] = [];
        for (const [ts, b] of buckets) {
          const total = b.success + b.fail;
          points.push({
            ts,
            successRate: total > 0 ? Math.round((b.success / total) * 100) : 0,
            avgDuration: b.count > 0 ? Math.round(b.totalDuration / b.count) : 0,
            count: b.count,
          });
        }

        if (!cancelled) {
          setTimeline(points);
        }
      } catch (err) {
        console.warn('[NCO] timeline fetch error', err);
        if (!cancelled) setTimeline([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchTimeline();
    const interval = setInterval(fetchTimeline, 30_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [agentId]);

  return { timeline, loading };
}
