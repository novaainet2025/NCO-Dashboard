import { useState, useEffect, useCallback, useRef } from 'react';
import type { GraphResponse, AgentEntry, TaskEntry, SessionEntry, TeamEntry, OrganizationEntry } from '../types';

export interface HeatmapEntry {
  id: string;
  hours: number[];  // 24개 — 시간대별 실패 수
  total: number;
}

const POLL_INTERVAL = 5000;
const NCO_API = '/api';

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
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [mlxLatency, setMlxLatency] = useState<MlxLatency | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapEntry[]>([]);
  const [sessionStatusMap, setSessionStatusMap] = useState<Map<string, SessionStatus>>(new Map());
  const [isMessages, setIsMessages] = useState<InterSessionMessage[]>([]);
  const [fleetData, setFleetData] = useState<FleetData>({ hosts: [], totalAgents: 0, hostCount: 0, updatedAt: '' });
  const [ncoHealth, setNcoHealth] = useState<NcoHealth | null>(null);
  const [connected, setConnected] = useState(false);
  const [liveActivities, setLiveActivities] = useState<Record<string, ActivityRecord[]>>({});
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [memoryOverview, setMemoryOverview] = useState<MemoryOverview | null>(null);
  const [contextNotes, setContextNotes] = useState<ContextNotes | null>(null);
  const [teams, setTeams] = useState<TeamEntry[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationEntry[]>([]);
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

  const fetchAll = useCallback(async () => {
    try {
      const [graphRes, agentsRes, tasksRes, sessionsRes, mlxRes, heatmapRes, msgsRes, fleetRes, healthRes, activityRes, projectsRes, memOverviewRes, ctxNotesRes, isActivityRes, teamsRes, orgsRes] = await Promise.all([
        fetch(`${NCO_API}/dashboard/graph`).then(r => r.json()).catch(() => ({ nodes: [], edges: [], updatedAt: '' })),
        fetch(`${NCO_API}/agents`).then(r => r.json()).catch(() => ({ agents: [] })),
        fetch(`${NCO_API}/tasks?limit=50`).then(r => r.json()).catch(() => ({ tasks: [] })),
        fetch(`${NCO_API}/sessions`).then(r => r.json()).catch(() => ({ sessions: [] })),
        fetch(`${NCO_API}/mlx/latency`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/tasks/heatmap`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/inter-session/messages`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/fleet/agents`).then(r => r.json()).catch(() => null),
        fetch('/health').then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/activity`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/projects?limit=20`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/memory/overview`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/dashboard/context-notes`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/inter-session/activity`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/teams`).then(r => r.json()).catch(() => null),
        fetch(`${NCO_API}/organizations`).then(r => r.json()).catch(() => null),
      ]);

      if (graphRes.nodes) setGraphData(graphRes);
      if (agentsRes.agents) {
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
      if (tasksRes.tasks) {
        // assigned_to → provider 매핑 + duration_ms 계산
        const mapped = (tasksRes.tasks as Record<string, unknown>[]).map((t) => {
          const createdMs = parseNcoTs(t.created_at as string);
          const completedMs = parseNcoTs(t.completed_at as string);
          const duration_ms = completedMs && createdMs ? completedMs - createdMs : (t.duration_ms as number | undefined);
          return {
            ...t,
            provider: (t.provider as string | undefined) ?? (t.assigned_to as string | undefined) ?? '',
            duration_ms,
          };
        });
        setTasks(mapped.slice(0, 30) as TaskEntry[]);
      }
      if (sessionsRes.sessions) {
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
      if (teamsRes?.teams) setTeams(teamsRes.teams);
      if (orgsRes?.organizations) setOrganizations(orgsRes.organizations);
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
        // 최근 STICKY_MS 내에 working이었던 프로바이더는 계속 working으로 유지.
        const STICKY_MS = 5000;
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
        // fleet 노드 working 상태 반영
        const finalNodes = mergedNodes.map((node: any) => {
          if (!node.id.startsWith('fleet:')) return node;
          const isFleetWorking = workingProviders.has(node.id);
          if (isFleetWorking && node.data.status !== 'working') {
            return { ...node, data: { ...node.data, status: 'working' } };
          }
          return node;
        });
        setGraphData({ ...graphRes, nodes: finalNodes });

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
      } else if (agentsRes.agents) {
        setAgents(agentsRes.agents);
      }
    } catch (err) {
      console.warn('[NCO] fetch error', err);
    }
  }, []);

  // fleet 수동 갱신 (POST /api/fleet/refresh → 4초 후 fetchAll)
  const fleetRefresh = useCallback(async () => {
    try {
      await fetch(`${NCO_API}/fleet/refresh`, { method: 'POST' });
      setTimeout(fetchAll, 4000);
    } catch {}
  }, [fetchAll]);

  // WebSocket 연결
  useEffect(() => {
    const connect = () => {
      try {
        const ws = new WebSocket(NCO_WS);
        wsRef.current = ws;

        ws.onopen = () => {
          setConnected(true);
          // WS 연결되면 폴링 간격 늘림
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = setInterval(fetchAll, POLL_INTERVAL * 3);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'task:started' || msg.type === 'task:completed' || msg.type === 'task:failed') {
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
              fetch(`${NCO_API}/activity`).then(r => r.json()).then(res => {
                if (res?.activities) setLiveActivities(res.activities);
              }).catch(() => {});
            }
          } catch {}
        };

        ws.onclose = () => {
          setConnected(false);
          // 폴백: 5초 폴링
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = setInterval(fetchAll, POLL_INTERVAL);
          // 10초 후 재연결 시도 (ref로 추적 → unmount 시 취소 가능)
          if (wsReconnectRef.current) clearTimeout(wsReconnectRef.current);
          wsReconnectRef.current = setTimeout(connect, 10000);
        };

        ws.onerror = () => ws.close();
      } catch {
        // WS 불가 시 폴링만
        setConnected(false);
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(fetchAll, POLL_INTERVAL);
      }
    };

    fetchAll();
    // 초기 로드 3초 후 fleet 자동 갱신 (1회만)
    if (!fleetAutoRefreshed.current) {
      fleetAutoRefreshed.current = true;
      setTimeout(() => {
        fetch(`${NCO_API}/fleet/refresh`, { method: 'POST' }).catch(() => {});
        setTimeout(fetchAll, 4000);
      }, 3000);
    }
    connect();

    // fleet 30초마다 자동 갱신 (원격 PC 실시간 작업 상태 반영)
    const fleetTimer = setInterval(() => {
      fetch(`${NCO_API}/fleet/refresh`, { method: 'POST' }).catch(() => {});
      setTimeout(fetchAll, 4000);
    }, 30 * 1000);

    // activity 적응형 폴링: 활성 시 2초, 빈 응답 10회 연속 시 10초로 전환
    // 빈 응답 3회 연속 시 stale 활동 기록을 클리어 (에이전트 idle 전환 후 잔상 방지)
    let emptyCount = 0;
    const ACTIVITY_FAST = 2000;
    const ACTIVITY_SLOW = 10000;
    const EMPTY_CLEAR_THRESHOLD = 3;
    const pollActivity = () => {
      fetch(`${NCO_API}/activity`).then(r => r.json()).then(res => {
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
      }).catch(() => {
        activityPollRef.current = setTimeout(pollActivity, ACTIVITY_SLOW) as unknown as ReturnType<typeof setInterval>;
      });
    };
    activityPollRef.current = setTimeout(pollActivity, ACTIVITY_FAST) as unknown as ReturnType<typeof setInterval>;

    return () => {
      wsRef.current?.close();
      if (pollRef.current) clearInterval(pollRef.current);
      if (activityPollRef.current) clearTimeout(activityPollRef.current as unknown as ReturnType<typeof setTimeout>);
      if (wsReconnectRef.current) clearTimeout(wsReconnectRef.current);
      clearInterval(fleetTimer);
    };
  }, [fetchAll]);

  return { graphData, agents, tasks, sessions, mlxLatency, heatmap, isMessages, fleetData, ncoHealth, connected, liveActivities, projects, memoryOverview, contextNotes, sessionStatusMap, teams, organizations, refresh: fetchAll, fleetRefresh };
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
