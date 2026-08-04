import { useMemo, useState, useEffect, useCallback } from 'react';
import { STATUS_COLOR } from '../../types';
import type { AgentEntry, TaskEntry, SessionEntry, TeamEntry, OrganizationEntry, SubagentEntry } from '../../types';
import type { DashboardDataState, HeatmapEntry, InterSessionMessage, FleetData, ProjectEntry, ActivityRecord, MemoryOverview, ContextNotes, MeshSession } from '../../hooks/useNCOGraph';
import { parseNcoTs, useAgentTimeline } from '../../hooks/useNCOGraph';
import { CollabPanel, type CollabRealtimeEvent } from './CollabPanel';
import { CommunicationPanel } from './CommunicationPanel';
import { SparklineChart } from './SparklineChart';
import { SectionToggle, SectionBody } from './Collapsible';
import { ProviderControlPanel } from './ProviderControlPanel';

interface AgentMemStats { total: number; semantic_count: number; avg_importance: number; indexLoaded: boolean; latest?: string; total_accesses: number }
interface AgentEvolStats { suggestedTone: string; suggestedFocus: string; successRate: number; avgDurationMs: number; totalTasks: number }


const TASK_COLOR: Record<string, string> = {
  completed: '#66BB6A',
  failed:    '#EF5350',
  running:   '#29B6F6',
  pending:   '#FFB74D',
  assigned:  '#FF8A65',
  queued:    '#26C6DA',
};

const TASK_ICON: Record<string, string> = {
  completed: '✓',
  failed:    '✗',
  running:   '▶',
  pending:   '⏳',
  assigned:  '⊙',
  queued:    '◎',
};

// 오류 메시지 → 원인 분류
type ErrorClass = 'timeout' | 'rate_limit' | 'auth' | 'parse' | 'context' | 'unknown';
const ERROR_CLASS_LABEL: Record<ErrorClass, string> = {
  timeout:    '⏱ timeout',
  rate_limit: '🚦 rate limit',
  auth:       '🔑 auth',
  parse:      '⚙ parse',
  context:    '📄 ctx limit',
  unknown:    '✗ unknown',
};
const ERROR_CLASS_COLOR: Record<ErrorClass, string> = {
  timeout:    '#FFB74D',
  rate_limit: '#FF8A65',
  auth:       '#CE93D8',
  parse:      '#80DEEA',
  context:    '#FFF176',
  unknown:    '#EF5350',
};
function classifyError(err: string | undefined): ErrorClass {
  if (!err) return 'unknown';
  const e = err.toLowerCase();
  if (e.includes('timeout') || e.includes('timed out') || e.includes('etimedout') || e.includes('econnreset')) return 'timeout';
  if (e.includes('rate limit') || e.includes('429') || e.includes('quota') || e.includes('too many requests')) return 'rate_limit';
  if (e.includes('unauthorized') || e.includes('401') || e.includes('not logged in') || e.includes('/login') || e.includes('api key')) return 'auth';
  if (e.includes('parse') || e.includes('json') || e.includes('unexpected token') || e.includes('syntax error')) return 'parse';
  if (e.includes('context length') || e.includes('token limit') || e.includes('max_tokens') || e.includes('context window')) return 'context';
  return 'unknown';
}

const ROLE_ICON: Record<string, string> = {
  Commander: '👑', Architect: '🏗️', Designer: '🎨',
  Engineer: '⚡', Reviewer: '🔍', Researcher: '🔭',
  Reasoner: '🧠', Generalist: '🌀', ToolUser: '🔧',
  BrowserAgent: '🌐', Media: '🎬',
};

interface RightPanelProps {
  agents: AgentEntry[];
  tasks: TaskEntry[];
  sessions: SessionEntry[];
  heatmap: HeatmapEntry[];
  isMessages: InterSessionMessage[];
  fleetData?: FleetData;
  selectedNodeId?: string | null;
  compareNodeId?: string | null;
  projects?: ProjectEntry[];
  liveActivities?: Record<string, ActivityRecord[]>;
  memoryOverview?: MemoryOverview | null;
  contextNotes?: ContextNotes | null;
  collabEvents?: CollabRealtimeEvent[];
  teams?: TeamEntry[];
  organizations?: OrganizationEntry[];
  subagents?: SubagentEntry[];
  meshSessions?: MeshSession[];
  connected?: boolean;
  dataState?: DashboardDataState;
}

// 태스크 CSV/JSON 내보내기 (nova-macstudio-claude-2 제안 #2)
function exportTasks(taskList: TaskEntry[], format: 'csv' | 'json') {
  const now = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  if (format === 'json') {
    const blob = new Blob([JSON.stringify(taskList, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `nco-tasks-${now}.json`; a.click(); URL.revokeObjectURL(a.href);
  } else {
    const cols = ['id', 'status', 'mode', 'prompt', 'provider', 'startedAt', 'completedAt', 'durationMs', 'error'];
    const esc = (v: string | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = taskList.map(t => [
      esc(t.id), esc(t.status), esc(t.mode), esc(t.prompt),
      esc(t.provider), esc((t as any).started_at ?? (t as any).startedAt), esc(t.completed_at),
      esc(String(t.duration_ms ?? '')), esc(t.error),
    ].join(','));
    const csv = [cols.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `nco-tasks-${now}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }
}

// 상대 시간 포맷 (예: "방금", "3분 전", "2시간 전") — parseNcoTs 활용
function relativeTime(ts: string | undefined): string {
  if (!ts) return '--';
  const ms = parseNcoTs(ts);
  const diffMs = Date.now() - ms;
  if (isNaN(diffMs) || diffMs < 0) return '--';
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return '방금';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  return `${Math.floor(hr / 24)}일 전`;
}

export function RightPanel({ agents, tasks, sessions, heatmap, isMessages, fleetData, selectedNodeId, compareNodeId, projects = [], liveActivities = {}, memoryOverview = null, contextNotes = null, collabEvents = [], teams = [], organizations = [], subagents = [], meshSessions = [], connected = false, dataState = 'checking' }: RightPanelProps) {
  const selectedAgent = selectedNodeId ? agents.find(a => a.id === selectedNodeId) : null;
  const compareAgent = compareNodeId ? agents.find(a => a.id === compareNodeId) : null;

  // 선택 에이전트 시계열 데이터
  const { timeline: agentTimeline } = useAgentTimeline(selectedAgent ? selectedAgent.id : null);
  const sparklineData = useMemo(() =>
    agentTimeline.map(p => ({ ts: p.ts, value: p.successRate })),
  [agentTimeline]);

  // fleet 노드 선택 처리 (fleet:host 또는 fleet:host:agentId)
  const selectedFleetInfo = useMemo(() => {
    if (!selectedNodeId?.startsWith('fleet:') || !fleetData) return null;
    const parts = selectedNodeId.split(':');
    const hostName = parts[1];
    const agentId = parts[2] ?? null;
    // 대소문자 무관 매칭 (fleet 노드 ID는 소문자, fleetData.host는 원본 케이스)
    const host = fleetData.hosts.find(h => h.host.toLowerCase() === hostName.toLowerCase());
    if (!host) return null;
    if (agentId) {
      const agent = host.agents.find(a => a.id === agentId);
      return agent ? { type: 'agent' as const, host: host.host, agent } : null;
    }
    return { type: 'host' as const, host: host.host, agents: host.agents, from: host.from, ts: host.ts };
  }, [selectedNodeId, fleetData]);
  // 태스크 노드 선택 (task_* 접두사)
  const selectedTask = useMemo(() => {
    if (!selectedNodeId?.startsWith('task_') && !selectedNodeId?.startsWith('task-')) return null;
    return tasks.find(t => t.id === selectedNodeId) ?? null;
  }, [selectedNodeId, tasks]);

  // 팀 노드 선택 (team:* 접두사)
  const selectedTeam = useMemo(() => {
    if (!selectedNodeId?.startsWith('team:')) return null;
    return teams.find(t => `team:${t.id}` === selectedNodeId) ?? null;
  }, [selectedNodeId, teams]);

  // 조직(회사) 노드 선택 (org:* 접두사)
  const selectedOrg = useMemo(() => {
    if (!selectedNodeId?.startsWith('org:')) return null;
    return organizations.find(o => `org:${o.id}` === selectedNodeId) ?? null;
  }, [selectedNodeId, organizations]);

  // 팀 태스크 연결 UI 상태 — 최근 태스크를 팀 워크플로우에 연결 (R6)
  const [attachTaskId, setAttachTaskId] = useState('');
  const [attaching, setAttaching] = useState(false);
  const attachTaskToTeam = useCallback(async (teamId: string, taskId: string) => {
    if (!taskId) return;
    setAttaching(true);
    try {
      await fetch(`/api/teams/${teamId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId }),
      });
      setAttachTaskId('');
      // WS team:updated → fetchAll이 워크플로우를 갱신한다
    } catch { /* 실패 시 다음 폴링에서 상태 일치 */ }
    finally { setAttaching(false); }
  }, []);
  // 아직 팀 미연결 최근 태스크 (연결 후보)
  const unlinkedTasks = useMemo(() =>
    tasks.filter(t => !t.team_id).slice(0, 15),
  [tasks]);
  // 이 팀에 연결된 태스크 — 전용 API 사용 (전역 recency window에 밀려도 항상 표시)
  interface TeamTaskRow {
    id: string;
    status: string | null;
    assigned_to: string | null;
    prompt: string;
    stage: string;
    created_at: string | null;
    required?: boolean;
    skip_reason?: string | null;
    workflow_run_id?: string | null;
  }
  const [teamTasks, setTeamTasks] = useState<TeamTaskRow[]>([]);
  useEffect(() => {
    if (!selectedTeam) { setTeamTasks([]); return; }
    let cancelled = false;
    const load = () => {
      fetch(`/api/teams/${selectedTeam.id}/tasks?limit=8`)
        .then(r => r.json())
        .then(res => { if (!cancelled && res?.tasks) setTeamTasks(res.tasks); })
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 15_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [selectedTeam, attaching]);

  // 로컬 호스트 노드 선택 (host:* 접두사)
  const selectedLocalHost = useMemo(() => {
    if (!selectedNodeId?.startsWith('host:')) return null;
    const hostname = selectedNodeId.replace(/^host:/, '');
    const localSessions = sessions.filter(s => s.host === hostname);
    const localAgents = agents.filter(a => !(a as any).isRemote);
    return { hostname, sessions: localSessions, agentCount: localAgents.length };
  }, [selectedNodeId, sessions, agents]);

  // 세션 노드 선택 (session:* 접두사)
  const selectedSession = useMemo(() => {
    if (!selectedNodeId?.startsWith('session:')) return null;
    const label = selectedNodeId.replace(/^session:/, '');
    const found = sessions.find(s => s.name === label || s.label === label || s.id === selectedNodeId);
    return found ?? { id: selectedNodeId, name: label, label, cwd: '', connectedSince: '', host: '' } as SessionEntry;
  }, [selectedNodeId, sessions]);

  // 세션별 IS 메시지 활동
  const sessionIsActivity = useMemo(() => {
    if (!selectedSession) return { msgs: [], count: 0, lastTs: null as string | null };
    const label = (selectedSession.label || selectedSession.name || '').toLowerCase();
    const msgs = isMessages.filter(m =>
      m.from.toLowerCase() === label || m.to.toLowerCase() === label
    ).sort((a, b) => parseNcoTs(b.ts) - parseNcoTs(a.ts)).slice(0, 10);
    return { msgs, count: msgs.length, lastTs: msgs[0]?.ts ?? null };
  }, [selectedSession, isMessages]);

  // 상대시간 자동갱신 ticker (30초마다 리렌더)
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick(v => v + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  // 에이전트 선택 변경 시 메모 편집 모드 종료
  useEffect(() => { setEditingNote(false); }, [selectedNodeId]);

  // 에이전트 메모 (nova-macstudio-claude-2 제안 #1) — localStorage 저장
  const NOTES_KEY = 'nco-agent-notes';
  const [agentNotes, setAgentNotes] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem(NOTES_KEY) ?? '{}'); } catch { return {}; }
  });
  const [editingNote, setEditingNote] = useState(false);
  const saveNote = useCallback((agentId: string, text: string) => {
    setAgentNotes(prev => {
      const next = { ...prev, [agentId]: text };
      try { localStorage.setItem(NOTES_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  // 메모리 + Evolver 통계 (선택 에이전트)
  const [agentMemStats, setAgentMemStats] = useState<AgentMemStats | null>(null);
  const [agentEvolStats, setAgentEvolStats] = useState<AgentEvolStats | null>(null);
  const [consolidating, setConsolidating] = useState(false);
  const [consolidateResult, setConsolidateResult] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedNodeId) { setAgentMemStats(null); setAgentEvolStats(null); return; }
    const id = selectedNodeId;
    Promise.all([
      fetch(`/api/memory/${id}/stats`).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`/api/evolver/${id}/stats`).then(r => r.ok ? r.json() : null).catch(() => null),
    ]).then(([mem, evol]) => {
      setAgentMemStats(mem ?? null);
      setAgentEvolStats(evol ?? null);
    });
  }, [selectedNodeId]);

  const triggerConsolidate = async () => {
    setConsolidating(true);
    try {
      const res = await fetch('/api/memory/consolidate', { method: 'POST' });
      const d = await res.json();
      const total = (d.reports ?? []).reduce((s: number, r: any) => s + (r.boosted ?? 0), 0);
      setConsolidateResult(`boosted: ${total}`);
      setTimeout(() => setConsolidateResult(null), 4000);
    } catch { setConsolidateResult('failed'); }
    setConsolidating(false);
  };

  const TONE_COLOR: Record<string, string> = {
    careful: '#FFB74D', confident: '#66BB6A', balanced: '#29B6F6', detailed: '#AB47BC',
  };

  const ALL_SECTIONS = ['leaderboard', 'heatmap', 'memory', 'trend', 'tasks', 'projects', 'sessions', 'fleet-feed', 'remote-fleet'] as const;
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('nco-panel-collapsed-sections');
      return saved ? new Set(JSON.parse(saved)) : new Set(['heatmap', 'memory']);
    } catch {
      return new Set(['heatmap', 'memory']);
    }
  });
  useEffect(() => {
    try { localStorage.setItem('nco-panel-collapsed-sections', JSON.stringify(Array.from(collapsedSections))); } catch {}
  }, [collapsedSections]);
  const toggleSection = (name: string) => setCollapsedSections(prev => {
    const next = new Set(prev);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });
  const allCollapsed = ALL_SECTIONS.every(s => collapsedSections.has(s));
  const toggleAll = () => setCollapsedSections(allCollapsed ? new Set() : new Set(ALL_SECTIONS));

  // 텍스트 크기 배율 — 6~8px 관제 텍스트가 실화면에서 읽히도록 기본 1.3배
  const FONT_SCALE_KEY = 'nco-panel-font-scale';
  const FONT_SCALE_DEFAULT = 1.3;
  const FONT_SCALE_MIN = 0.7;
  const FONT_SCALE_MAX = 2;
  const [fontScale, setFontScale] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem(FONT_SCALE_KEY) ?? '');
      // 이미 저장된 사용자 설정은 그대로 보존 — 값이 없을 때만 새 기본 배율 적용
      return Number.isFinite(saved) && saved > 0 ? saved : FONT_SCALE_DEFAULT;
    } catch { return FONT_SCALE_DEFAULT; }
  });
  useEffect(() => {
    try { localStorage.setItem(FONT_SCALE_KEY, String(fontScale)); } catch {}
  }, [fontScale]);
  const adjustFont = (delta: number) => setFontScale(prev => Math.round(Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, prev + delta)) * 100) / 100);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [rerunningId, setRerunningId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<'all' | 'running' | 'failed' | 'completed'>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [agentHistoryTasks, setAgentHistoryTasks] = useState<TaskEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);

  const loadAgentHistory = useCallback(async (agentId: string) => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/tasks?provider=${encodeURIComponent(agentId)}&limit=25`);
      const data = await res.json();
      setAgentHistoryTasks(data.tasks ?? []);
      setHistoryExpanded(true);
    } catch { setAgentHistoryTasks([]); }
    setHistoryLoading(false);
  }, []);

  useEffect(() => {
    setAgentHistoryTasks([]);
    setHistoryExpanded(false);
  }, [selectedNodeId]);

  const [rerunResult, setRerunResult] = useState<{ id: string; ok: boolean } | null>(null);
  const rerunTask = async (task: TaskEntry) => {
    if (!task.prompt || rerunningId) return;
    setRerunningId(task.id);
    setRerunResult(null);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: task.assigned_to || task.provider, prompt: task.prompt }),
      });
      setRerunResult({ id: task.id, ok: res.ok });
    } catch {
      setRerunResult({ id: task.id, ok: false });
    }
    setTimeout(() => { setRerunningId(null); setRerunResult(null); }, 2500);
  };
  const sortedAgents = useMemo(() => [...agents].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)), [agents]);

  // 에이전트별 pending/running 태스크 수
  const pendingByAgent = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      if (t.status === 'pending' || t.status === 'running') {
        const key = t.assigned_to || t.provider;
        if (key) map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return map;
  }, [tasks]);

  // 에이전트별 마지막 작업 정보 (리더보드 표시용)
  const lastTaskByAgent = useMemo(() => {
    const map = new Map<string, { prompt: string; status: string; ago: string; at: string }>();
    for (const t of tasks) {
      const key = t.assigned_to || t.provider;
      if (!key) continue;
      if (map.has(key)) continue; // tasks는 최신순 — 첫 번째가 최신
      const ts = t.completed_at || t.updated_at || t.created_at;
      let ago = '';
      if (ts) {
        const diff = Date.now() - new Date(ts.endsWith('Z') ? ts : ts + 'Z').getTime();
        if (diff < 60_000) ago = '방금';
        else if (diff < 3600_000) ago = `${Math.floor(diff / 60_000)}분 전`;
        else if (diff < 86400_000) ago = `${Math.floor(diff / 3600_000)}시간 전`;
        else ago = `${Math.floor(diff / 86400_000)}일 전`;
      }
      map.set(key, { prompt: t.prompt?.slice(0, 40) ?? '', status: t.status, ago, at: ts ?? '' });
    }
    return map;
  }, [tasks]);

  // 선택된 에이전트의 태스크 분류
  const agentTasks = useMemo(() => {
    if (!selectedNodeId) return { running: [], pending: [], completed: [], failed: [] };
    const all = tasks.filter(t => (t.assigned_to || t.provider) === selectedNodeId);
    return {
      running:   all.filter(t => t.status === 'running'),
      pending:   all.filter(t => t.status === 'pending'),
      completed: all.filter(t => t.status === 'completed').slice(0, 10),
      failed:    all.filter(t => t.status === 'failed').slice(0, 5),
    };
  }, [selectedNodeId, tasks]);

  const mono = "'JetBrains Mono', 'Fira Code', monospace";
  // 툴바 버튼 공통 — 최소 24px 높이로 포인터 타깃 확보
  const toolbarBtn: React.CSSProperties = {
    background: 'none', border: '1px solid #1a1a3e', borderRadius: 3,
    minHeight: 24, padding: '0 8px', cursor: 'pointer',
    fontFamily: mono, lineHeight: 1.2,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  };

  return (
    <div className="right-panel-responsive" style={{
      width: '100%', minWidth: 0, height: '100%',
      background: '#060610',
      borderLeft: '1px solid #12122a',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden', fontFamily: mono,
    }}>

      {/* ── 패널 툴바: 텍스트 크기 + 전체 접기/펼치기 ── */}
      <div style={{
        flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4,
        padding: '3px 10px', borderBottom: '1px solid #12122a',
        background: '#08081a',
        /* 툴바는 스케일 밖 — 항상 기본 크기 유지 */
      }}>
        <button onClick={() => adjustFont(-0.1)}
          title="패널 텍스트 축소 (10%씩)" aria-label="패널 텍스트 축소"
          style={{ ...toolbarBtn, color: '#6a7a8a', fontSize: 11 }}>A−</button>
        <span title="현재 패널 읽기 배율" aria-live="polite"
          style={{ color: '#8a9aaa', fontSize: 10, minWidth: 64, textAlign: 'center' }}>
          읽기 {Math.round(fontScale * 100)}%
        </span>
        <button onClick={() => adjustFont(0.1)}
          title="패널 텍스트 확대 (10%씩)" aria-label="패널 텍스트 확대"
          style={{ ...toolbarBtn, color: '#6a7a8a', fontSize: 11 }}>A+</button>
        <button onClick={() => setFontScale(FONT_SCALE_DEFAULT)}
          title={`읽기 배율을 기본값 ${Math.round(FONT_SCALE_DEFAULT * 100)}%로 되돌리기`}
          aria-label={`읽기 배율 기본값 ${Math.round(FONT_SCALE_DEFAULT * 100)}%로 재설정`}
          style={{ ...toolbarBtn, color: '#6a7a8a', fontSize: 9 }}>reset</button>
        <div style={{ flex: 1 }} />
        <button onClick={toggleAll}
          title={allCollapsed ? '모든 섹션 펼치기' : '모든 섹션 접기'}
          aria-label={allCollapsed ? '모든 섹션 펼치기' : '모든 섹션 접기'}
          aria-expanded={!allCollapsed}
          style={{ ...toolbarBtn, color: '#7a8a9a', fontSize: 9 }}>
          {allCollapsed ? '▶ 전체 펼치기' : '▼ 전체 접기'}
        </button>
      </div>

      {/* ── scale 적용 영역: 모든 px 단위 fontSize에 일괄 적용 (Firefox 호환) ── */}
      <div style={{
        flex: 1, minHeight: 0,
        overflow: 'hidden',
      }}>
      <div style={{
        width: `${100 / fontScale}%`,
        height: `${100 / fontScale}%`,
        transform: `scale(${fontScale})`,
        transformOrigin: 'top left',
        overflowY: 'auto', overflowX: 'hidden',
      }}>

      <CommunicationPanel
        messages={isMessages}
        meshSessions={meshSessions}
        subagents={subagents}
        liveConnected={connected}
        dataState={dataState}
      />
      <CollabPanel events={collabEvents} />

      {/* ── 로컬 호스트 노드 선택 패널 (host:*) ── */}
      {selectedLocalHost && !selectedAgent && (
        <div style={{
          padding: '12px 14px', borderBottom: '1px solid #12122a',
          background: '#060a10', flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 16 }}>⬡</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: '#66BB6A', fontSize: 11, fontWeight: 700 }}>{selectedLocalHost.hostname}</div>
              <div style={{ color: '#5a6a7a', fontSize: 8 }}>
                LOCAL HOST · {selectedLocalHost.agentCount} agents · {selectedLocalHost.sessions.length} sessions
              </div>
            </div>
            <div style={{
              padding: '2px 6px', borderRadius: 3, fontSize: 8,
              background: '#66BB6A22', border: '1px solid #66BB6A44', color: '#66BB6A',
            }}>online</div>
          </div>
          {selectedLocalHost.sessions.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {selectedLocalHost.sessions.map(s => (
                <div key={s.id} style={{
                  padding: '2px 6px', borderRadius: 3, fontSize: 7.5,
                  background: '#66BB6A18', border: '1px solid #66BB6A33', color: '#66BB6Acc',
                }}>
                  {s.name ?? s.label ?? s.id.slice(0, 8)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}



      {/* ── 원격 Fleet 노드 선택 패널 ── */}
      {selectedFleetInfo && !selectedAgent && (
        <div style={{
          padding: '12px 14px', borderBottom: '1px solid #12122a',
          background: '#041216', flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 16 }}>⊞</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: '#26C6DA', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                {selectedFleetInfo.type === 'agent'
                  ? `${selectedFleetInfo.agent.name ?? selectedFleetInfo.agent.id}`
                  : selectedFleetInfo.host}
                {/* IS-derived 배지: fleet API 미보고 호스트 (IS 메시지에서 합성) */}
                {selectedFleetInfo.type === 'host' && selectedFleetInfo.from?.includes('-is-derived') && (
                  <span style={{
                    fontSize: 6.5, color: '#26C6DA99', background: '#26C6DA11',
                    border: '1px solid #26C6DA33', borderRadius: 2, padding: '1px 3px',
                  }}>IS</span>
                )}
              </div>
              <div style={{ color: '#5a6a7a', fontSize: 8 }}>
                {selectedFleetInfo.type === 'agent'
                  ? `REMOTE · ${selectedFleetInfo.host}`
                  : (() => {
                      const ags = selectedFleetInfo.agents ?? [];
                      const wk = ags.filter(a => a.status === 'working').length;
                      return `REMOTE HOST · ${ags.length} agents${wk > 0 ? ` · ${wk} working` : ''}`;
                    })()}
              </div>
            </div>
            {selectedFleetInfo.type === 'agent' && (
              <div style={{
                padding: '2px 6px', borderRadius: 3, fontSize: 8,
                background: STATUS_COLOR[selectedFleetInfo.agent.status] + '22',
                border: `1px solid ${STATUS_COLOR[selectedFleetInfo.agent.status]}44`,
                color: STATUS_COLOR[selectedFleetInfo.agent.status],
              }}>
                {selectedFleetInfo.agent.status}
              </div>
            )}
          </div>
          {selectedFleetInfo.type === 'agent' && selectedFleetInfo.agent.currentTask && (
            <div style={{
              background: '#051820', borderRadius: 4, padding: '5px 8px',
              border: '1px solid #26C6DA22', fontSize: 8, color: '#26C6DA88',
              whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 60, overflow: 'hidden',
            }}>
              ▶ {selectedFleetInfo.agent.currentTask}
            </div>
          )}
          {selectedFleetInfo.type === 'host' && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                {selectedFleetInfo.agents.map(a => (
                  <div key={a.id} style={{
                    padding: '2px 6px', borderRadius: 3, fontSize: 7.5,
                    background: STATUS_COLOR[a.status] + '18',
                    border: `1px solid ${STATUS_COLOR[a.status]}33`,
                    color: STATUS_COLOR[a.status] + 'cc',
                  }}>
                    {a.id}
                  </div>
                ))}
              </div>
              {(selectedFleetInfo.from || selectedFleetInfo.ts) && (
                <div style={{ marginTop: 6, fontSize: 7, color: '#3a4a5a', display: 'flex', gap: 8 }}>
                  {selectedFleetInfo.from && !selectedFleetInfo.from.includes('-is-derived') && (
                    <span>via <span style={{ color: '#5a7a8a' }}>{selectedFleetInfo.from}</span></span>
                  )}
                  {selectedFleetInfo.from?.includes('-is-derived') && (
                    <span style={{ color: '#26C6DA55' }}>IS 메시지 기반 합성 데이터</span>
                  )}
                  {selectedFleetInfo.ts && (
                    <span>· {relativeTime(selectedFleetInfo.ts)}</span>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── 선택 에이전트 상세 ── */}
      {selectedAgent ? (
        <div style={{
          padding: '12px 14px',
          borderBottom: '1px solid #12122a',
          background: '#0a0a1a',
          flexShrink: 0,
        }}>
          {/* 헤더 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 20 }}>{ROLE_ICON[selectedAgent.role] ?? '🤖'}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: STATUS_COLOR[selectedAgent.status ?? 'offline'], fontSize: 11, fontWeight: 700, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                {selectedAgent.name}
              </div>
              <div style={{ color: '#5a6a7a', fontSize: 8.5 }}>{selectedAgent.role} · {selectedAgent.id}</div>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ color: '#FFD700', fontSize: 20, fontWeight: 800, lineHeight: 1 }}>{selectedAgent.score}</div>
              <div style={{ color: '#5a6a7a', fontSize: 7.5 }}>점수</div>
            </div>
          </div>

          {/* 상태 + 성공률 바 */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
            <div style={{
              background: STATUS_COLOR[selectedAgent.status ?? 'offline'] + '18',
              border: `1px solid ${STATUS_COLOR[selectedAgent.status ?? 'offline']}44`,
              borderRadius: 4, padding: '2px 8px', fontSize: 8,
              color: STATUS_COLOR[selectedAgent.status ?? 'offline'],
              flexShrink: 0,
            }}>
              {selectedAgent.status === 'working' ? '▶ 작업중' : selectedAgent.status === 'idle' ? '● 대기중' : selectedAgent.status === 'error' ? '✗ CB 차단' : '● 온라인'}
            </div>
            <div style={{ flex: 1, background: '#0d0d1e', borderRadius: 3, height: 6, overflow: 'hidden', border: '1px solid #1a1a2e' }}>
              <div style={{
                width: `${selectedAgent.successRate ?? 0}%`,
                height: '100%',
                background: STATUS_COLOR.idle,
                borderRadius: 3,
                transition: 'width 0.5s',
              }} />
            </div>
            <div style={{ color: '#66BB6A', fontSize: 8, flexShrink: 0 }}>{selectedAgent.successRate ?? 0}%</div>
          </div>

          {/* 성공률 시계열 sparkline */}
          {sparklineData.length > 1 && (
            <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: '#5a6a7a', fontSize: 7, letterSpacing: 0.5, flexShrink: 0 }}>TREND</span>
              <SparklineChart data={sparklineData} width={160} height={24} color="#66BB6A" showArea />
            </div>
          )}

          {/* 24h 실패 스파크라인 */}
          {(() => {
            const hm = heatmap.find(h => h.id === selectedAgent.id);
            const f24 = selectedAgent.failedLast24h ?? 0;
            if (!hm && f24 === 0) return null;
            const hours = hm?.hours ?? new Array(24).fill(0);
            const maxH = Math.max(...hours, 1);
            const nowH = new Date().getUTCHours();  // 백엔드 SQLite UTC 기준
            return (
              <div style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <span style={{ color: '#5a6a7a', fontSize: 7, letterSpacing: 1 }}>24H FAILURES</span>
                  {f24 > 0 && <span style={{ color: '#EF5350', fontSize: 7.5, fontWeight: 700 }}>✗{f24}</span>}
                </div>
                <div style={{ display: 'flex', gap: 1, alignItems: 'flex-end', height: 20 }}>
                  {hours.map((v: number, i: number) => (
                    <div key={i} style={{
                      flex: 1, borderRadius: 1,
                      height: v > 0 ? `${Math.max(20, Math.round((v / maxH) * 100))}%` : '4px',
                      background: i === nowH ? '#29B6F6' : v > 0 ? `rgba(239,83,80,${0.3 + (v/maxH)*0.7})` : '#0d0d1e',
                      border: i === nowH ? '1px solid #29B6F644' : 'none',
                      transition: 'height 0.3s',
                    }} title={`${String(i).padStart(2,'0')}시: ${v}건`} />
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 오류 상태 — CircuitBreaker / 연속 실패 */}
          {(selectedAgent.health?.consecutiveFailures ?? 0) > 0 && (
            <div style={{
              background: '#1a0808', border: '1px solid #EF535033',
              borderRadius: 5, padding: '6px 8px', marginBottom: 8,
              fontSize: 7.5, lineHeight: 1.6,
            }}>
              <div style={{ color: '#EF5350', marginBottom: 2 }}>
                ✗ 연속 {selectedAgent.health?.consecutiveFailures}회 실패
                {selectedAgent.health?.circuitState !== 'closed' && (
                  <span style={{ marginLeft: 8, color: '#FFB74D' }}>CB: {selectedAgent.health?.circuitState?.toUpperCase()}</span>
                )}
              </div>
              {selectedAgent.health?.lastError && (
                <div style={{ color: '#EF535077', wordBreak: 'break-all' }}>
                  {selectedAgent.health.lastError.slice(0, 100)}{(selectedAgent.health.lastError?.length ?? 0) > 100 ? '…' : ''}
                </div>
              )}
            </div>
          )}

          {/* 현재 작업 */}
          {selectedAgent.currentTask && (
            <div style={{
              background: '#08122a', border: '1px solid #29B6F633',
              borderRadius: 5, padding: '6px 8px', marginBottom: 8,
              fontSize: 7.5, color: '#29B6F6', lineHeight: 1.6, wordBreak: 'break-all',
            }}>
              <span style={{ color: '#29B6F688' }}>▶ </span>{selectedAgent.currentTask}
            </div>
          )}

          {/* 태스크 현황 카드 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 4 }}>
            {[
              { label: '진행', count: agentTasks.running.length, color: '#29B6F6' },
              { label: '대기', count: agentTasks.pending.length, color: '#FFB74D' },
              { label: '완료', count: agentTasks.completed.length, color: '#66BB6A' },
              { label: '실패', count: agentTasks.failed.length, color: '#EF5350' },
            ].map(({ label, count, color }) => (
              <div key={label} style={{
                background: count > 0 ? color + '14' : '#0d0d1e',
                border: `1px solid ${count > 0 ? color + '33' : '#1a1a2e'}`,
                borderRadius: 5, padding: '5px 0', textAlign: 'center',
              }}>
                <div style={{ color: count > 0 ? color : '#4a5a6a', fontSize: 13, fontWeight: 700 }}>{count}</div>
                <div style={{ color: '#5a6a7a', fontSize: 7 }}>{label}</div>
              </div>
            ))}
          </div>

          {/* 관련 프로젝트 */}
          {(() => {
            const agentProjects = projects.filter(p => p.agents.includes(selectedAgent.id));
            if (agentProjects.length === 0) return null;
            return (
              <div style={{ marginTop: 8 }}>
                <div style={{ color: '#FFB74D88', fontSize: 7.5, letterSpacing: 1, marginBottom: 4 }}>📁 관련 프로젝트</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {agentProjects.slice(0, 5).map((p, pi) => {
                    const total = p.total || 1;
                    const donePct = Math.round((p.done / total) * 100);
                    return (
                      <div key={`${p.name}-${pi}`} style={{
                        display: 'flex', alignItems: 'center', gap: 5,
                        background: '#100d00', borderRadius: 3, padding: '3px 6px',
                        border: '1px solid #FFB74D22',
                      }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 7, color: '#FFB74Dcc', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}
                            title={p.name}>{p.name}</div>
                          <div style={{ height: 2, borderRadius: 1, background: '#1a1000', marginTop: 2, overflow: 'hidden' }}>
                            <div style={{ width: `${donePct}%`, height: '100%', background: '#FFB74D88' }} />
                          </div>
                        </div>
                        <span style={{ fontSize: 6.5, color: p.fail > 0 ? '#EF535088' : '#66BB6A88', flexShrink: 0 }}>
                          {p.done}/{p.total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 🧠 메모리 + Evolver 통계 */}
          {(agentMemStats || agentEvolStats) && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {/* Evolver 톤 배지 */}
              {agentEvolStats && (
                <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                  {agentEvolStats.suggestedTone && (
                    <span style={{
                      fontSize: 7, padding: '1px 6px', borderRadius: 8,
                      background: (TONE_COLOR[agentEvolStats.suggestedTone] ?? '#556') + '22',
                      border: `1px solid ${TONE_COLOR[agentEvolStats.suggestedTone] ?? '#556'}44`,
                      color: TONE_COLOR[agentEvolStats.suggestedTone] ?? '#556',
                      fontWeight: 600,
                    }} title="Evolver 추천 톤">
                      🎭 {agentEvolStats.suggestedTone}
                    </span>
                  )}
                  {agentEvolStats.suggestedFocus && (
                    <span style={{
                      fontSize: 7, padding: '1px 6px', borderRadius: 8,
                      background: '#29B6F611', border: '1px solid #29B6F633',
                      color: '#29B6F688',
                    }}>🎯 {agentEvolStats.suggestedFocus}</span>
                  )}
                  {agentEvolStats.avgDurationMs > 0 && (
                    <span style={{ fontSize: 6.5, color: '#5a6a7a' }}>
                      avg {agentEvolStats.avgDurationMs < 1000
                        ? `${agentEvolStats.avgDurationMs}ms`
                        : `${(agentEvolStats.avgDurationMs/1000).toFixed(1)}s`}
                    </span>
                  )}
                </div>
              )}
              {/* 메모리 통계 */}
              {agentMemStats && agentMemStats.total > 0 && (
                <div style={{
                  background: '#08081a', border: '1px solid #AB47BC22',
                  borderRadius: 5, padding: '5px 8px', fontSize: 7,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 3 }}>
                    <span style={{ color: '#AB47BC88', letterSpacing: 1 }}>🧠 MEMORY</span>
                    <span style={{ color: agentMemStats.indexLoaded ? '#66BB6A' : '#FFB74D', fontSize: 6.5 }}>
                      {agentMemStats.indexLoaded ? '● HNSW' : '○ 오프라인'}
                    </span>
                    <button onClick={triggerConsolidate} disabled={consolidating} style={{
                      marginLeft: 'auto', fontSize: 6, padding: '0 5px', borderRadius: 3,
                      background: 'transparent', border: '1px solid #AB47BC44',
                      color: consolidating ? '#4a5a6a' : '#AB47BCaa', cursor: 'pointer',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}>
                      {consolidating ? '⟳' : consolidateResult ?? '통합'}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 3 }}>
                    {[
                      ['기억', agentMemStats.total, ''],
                      ['시맨틱', agentMemStats.semantic_count, ''],
                      ['조회', agentMemStats.total_accesses, ''],
                    ].map(([label, val, unit]) => (
                      <div key={String(label)} style={{ textAlign: 'center', background: '#0d0d1e', borderRadius: 3, padding: '3px 0' }}>
                        <div style={{ color: '#AB47BCcc', fontSize: 11, fontWeight: 700 }}>{val}{unit}</div>
                        <div style={{ color: '#5a6a7a', fontSize: 6 }}>{label}</div>
                      </div>
                    ))}
                  </div>
                  {agentMemStats.avg_importance > 0 && (
                    <div style={{ marginTop: 3, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: '#5a6a7a', fontSize: 6 }}>중요도</span>
                      <div style={{ flex: 1, background: '#0d0d1e', borderRadius: 2, height: 3 }}>
                        <div style={{ width: `${Math.min(agentMemStats.avg_importance * 10, 100)}%`, height: '100%', background: '#AB47BC', borderRadius: 2 }} />
                      </div>
                      <span style={{ color: '#AB47BC88', fontSize: 6 }}>{agentMemStats.avg_importance.toFixed(1)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 에이전트 메모 (nova-macstudio-claude-2 제안 #1) */}
          {(() => {
            const note = agentNotes[selectedAgent.id] ?? '';
            const hasNote = note.trim().length > 0;
            return (
              <div style={{ marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                  <span style={{ fontSize: 7, color: hasNote ? '#FFB74D88' : '#22223a', letterSpacing: 1 }}>
                    📝 MEMO
                  </span>
                  {hasNote && !editingNote && (
                    <button onClick={() => setEditingNote(true)} style={{
                      fontSize: 6.5, padding: '0 4px', borderRadius: 2, cursor: 'pointer',
                      background: 'transparent', border: '1px solid #2a2a2e', color: '#5a6a7a',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}>편집</button>
                  )}
                  {hasNote && (
                    <button onClick={() => saveNote(selectedAgent.id, '')} style={{
                      fontSize: 6.5, padding: '0 4px', borderRadius: 2, cursor: 'pointer',
                      background: 'transparent', border: '1px solid #2a1a1a', color: '#553',
                      fontFamily: "'JetBrains Mono', monospace", marginLeft: 'auto',
                    }}>삭제</button>
                  )}
                </div>
                {(editingNote || !hasNote) ? (
                  <textarea
                    autoFocus={editingNote}
                    placeholder="운영 메모 입력 (예: 키 만료 임박, 점검 중)…"
                    value={note}
                    rows={2}
                    onChange={e => saveNote(selectedAgent.id, e.target.value)}
                    onBlur={() => setEditingNote(false)}
                    style={{
                      width: '100%', background: '#09091a', border: '1px solid #2a2a3e',
                      borderRadius: 4, color: '#8899bb', fontSize: 7.5, padding: '4px 6px',
                      resize: 'vertical', fontFamily: "'JetBrains Mono', monospace",
                      lineHeight: 1.5, outline: 'none', boxSizing: 'border-box',
                      minHeight: 36,
                    }}
                  />
                ) : (
                  <div
                    onClick={() => setEditingNote(true)}
                    style={{
                      background: '#09091a', border: '1px solid #FFB74D22',
                      borderRadius: 4, padding: '4px 6px', fontSize: 7.5,
                      color: '#FFB74Dcc', lineHeight: 1.5, cursor: 'text',
                      whiteSpace: 'pre-wrap', wordBreak: 'break-all',
                    }}
                  >
                    {note}
                  </div>
                )}
              </div>
            );
          })()}

          {/* 진행 중 태스크 */}
          {agentTasks.running.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <div style={{ color: '#29B6F688', fontSize: 7.5, letterSpacing: 1, marginBottom: 3 }}>▶ 진행 중</div>
              {agentTasks.running.map(t => (
                <TaskRow key={t.id} task={t} color="#29B6F6" />
              ))}
            </div>
          )}

          {/* 대기 태스크 */}
          {agentTasks.pending.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div style={{ color: '#FFB74D88', fontSize: 7.5, letterSpacing: 1, marginBottom: 3 }}>⏳ 대기 중</div>
              {agentTasks.pending.map(t => (
                <TaskRow key={t.id} task={t} color="#FFB74D" />
              ))}
            </div>
          )}

          {/* 태스크 이력 더보기 */}
          <div style={{ marginTop: 8 }}>
            {!historyExpanded ? (
              <button
                onClick={() => loadAgentHistory(selectedAgent.id)}
                disabled={historyLoading}
                style={{
                  width: '100%', background: '#0a0a1a', border: '1px solid #1a1a2e',
                  color: historyLoading ? '#4a5a6a' : '#7a8a9a', borderRadius: 4, padding: '4px 0',
                  fontSize: 7.5, cursor: historyLoading ? 'default' : 'pointer',
                  fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.05em',
                }}
              >
                {historyLoading ? '⟳ 로딩...' : `📋 최근 태스크 이력 조회 (${selectedAgent.taskCount ?? 0}건 중 25건)`}
              </button>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span style={{ fontSize: 7.5, color: '#5a6a7a', letterSpacing: 1 }}>TASK HISTORY</span>
                  <span style={{ fontSize: 6.5, color: '#29B6F666', background: '#29B6F610', borderRadius: 3, padding: '0 3px' }}>
                    {agentHistoryTasks.length}건
                  </span>
                  <button
                    onClick={() => setHistoryExpanded(false)}
                    style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#5a6a7a', fontSize: 8, cursor: 'pointer' }}
                  >✕</button>
                </div>
                {/* duration 스파크라인 */}
                {(() => {
                  const pts = agentHistoryTasks
                    .filter(t => t.duration_ms != null && t.duration_ms > 0)
                    .slice(-20);
                  if (pts.length < 2) return null;
                  // viewBox 고정 좌표계 사용 — polyline points는 절대 좌표만 허용 (% 단위 무효)
                  const VW = 200, H = 28, pad = 2;
                  const vals = pts.map(t => t.duration_ms as number);
                  const maxV = Math.max(...vals);
                  const n = pts.length;
                  const xStep = (VW - pad * 2) / (n - 1);
                  const coords = vals.map((v, i) => ({
                    x: pad + i * xStep,
                    y: H - pad - ((v / maxV) * (H - pad * 2)),
                  }));
                  const polyPts = coords.map(c => `${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(', ');
                  const avgMs = vals.reduce((a, b) => a + b, 0) / vals.length;
                  const avgLabel = avgMs < 1000 ? `avg ${Math.round(avgMs)}ms` : `avg ${(avgMs / 1000).toFixed(1)}s`;
                  return (
                    <div style={{ marginBottom: 6, background: '#08081a', borderRadius: 4, padding: '4px 6px', border: '1px solid #12122a' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: 6, color: '#5a6a7a', letterSpacing: 1 }}>DURATION TREND</span>
                        <span style={{ fontSize: 6, color: '#29B6F6', fontFamily: "'JetBrains Mono',monospace" }}>{avgLabel}</span>
                      </div>
                      <svg width="100%" height={H} viewBox={`0 0 ${VW} ${H}`} preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
                        <polyline
                          points={polyPts}
                          fill="none"
                          stroke="#29B6F6"
                          strokeWidth="1"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          opacity="0.8"
                        />
                        {coords.map((c, i) => {
                          const t = pts[i];
                          const v = vals[i];
                          const isErr = t.status === 'failed';
                          return (
                            <circle
                              key={i}
                              cx={c.x}
                              cy={c.y}
                              r={2}
                              fill={isErr ? '#EF5350' : '#29B6F6'}
                              opacity={0.9}
                            >
                              <title>{t.status} — {v < 1000 ? `${v}ms` : `${(v/1000).toFixed(1)}s`}</title>
                            </circle>
                          );
                        })}
                      </svg>
                    </div>
                  );
                })()}
                <div style={{ maxHeight: 180, overflowY: 'auto' }}>
                  {agentHistoryTasks.map(t => {
                    const c = TASK_COLOR[t.status] ?? '#444';
                    const ic = TASK_ICON[t.status] ?? '○';
                    const dur = t.duration_ms && t.duration_ms > 0
                      ? (t.duration_ms < 1000 ? `${t.duration_ms}ms` : `${(t.duration_ms/1000).toFixed(1)}s`) : '';
                    const ago = relativeTime(t.created_at);
                    return (
                      <div key={t.id} style={{
                        padding: '4px 6px', marginBottom: 2, borderRadius: 3,
                        background: c + '0a', borderLeft: `2px solid ${c}44`,
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 1 }}>
                          <span style={{ color: c, fontSize: 7.5, flexShrink: 0 }}>{ic}</span>
                          <span style={{ color: c + 'bb', fontSize: 7, flexShrink: 0 }}>{t.status}</span>
                          {dur && <span style={{ color: '#5a6a7a', fontSize: 6.5 }}>{dur}</span>}
                          {ago && <span style={{ color: '#5a6a7a', fontSize: 6, marginLeft: 'auto' }}>{ago}</span>}
                        </div>
                        <div style={{ fontSize: 7, color: '#5a5a8e', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', paddingLeft: 12 }}>
                          {t.prompt?.slice(0, 60) ?? '(프롬프트 없음)'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : selectedTask ? (
        <div style={{ padding: '10px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 7 }}>
            <span style={{ color: TASK_COLOR[selectedTask.status] ?? '#888', fontSize: 11 }}>
              {TASK_ICON[selectedTask.status] ?? '○'}
            </span>
            <span style={{ color: '#8898aa', fontSize: 9, fontWeight: 700, letterSpacing: 1 }}>
              TASK
            </span>
            <span style={{ marginLeft: 'auto', fontSize: 7.5, color: TASK_COLOR[selectedTask.status] ?? '#888',
              background: (TASK_COLOR[selectedTask.status] ?? '#888') + '18', borderRadius: 3, padding: '1px 5px' }}>
              {selectedTask.status}
            </span>
          </div>
          <div style={{ color: '#7a8a9a', fontSize: 7.5, marginBottom: 5, lineHeight: 1.5,
            wordBreak: 'break-all', maxHeight: 80, overflow: 'hidden' }}>
            {selectedTask.prompt}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 8px', fontSize: 7 }}>
            {([
              ['에이전트', selectedTask.provider || selectedTask.assigned_to || '—'],
              ['모드', selectedTask.mode || '—'],
              ...(selectedTask.project ? [['프로젝트', selectedTask.project]] as [string, string][] : []),
              ['소요', selectedTask.duration_ms != null
                ? (selectedTask.duration_ms < 1000 ? `${selectedTask.duration_ms}ms` : `${(selectedTask.duration_ms/1000).toFixed(1)}s`)
                : '—'],
              ['생성', selectedTask.created_at ? new Date(parseNcoTs(selectedTask.created_at)).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '—'],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#5a6a7a' }}>{k}</span>
                <span style={{ color: '#8898aa', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 80 }}>{v}</span>
              </div>
            ))}
          </div>
          {selectedTask.error && (
            <div style={{ marginTop: 5, fontSize: 7, color: '#EF5350', background: '#EF535012', borderRadius: 3, padding: '3px 6px' }}>
              {selectedTask.error.slice(0, 120)}
            </div>
          )}
        </div>
      ) : selectedOrg ? (
        /* ── 회사(조직) 노드 선택 패널 ── */
        <div style={{ padding: '12px 14px', borderBottom: '1px solid #12122a', background: '#0a0a1a', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 16 }}>🏢</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: '#E0E0E0', fontSize: 11, fontWeight: 700 }}>{selectedOrg.name}</div>
              <div style={{ color: '#5a6a7a', fontSize: 8 }}>ORG · {selectedOrg.id}</div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <div style={{ padding: '2px 6px', borderRadius: 3, fontSize: 7, background: selectedOrg.isAlwaysOn ? '#66BB6A22' : '#FFB74D22', color: selectedOrg.isAlwaysOn ? '#66BB6A' : '#FFB74D' }}>
                {selectedOrg.isAlwaysOn ? '상시 운영' : '일회성 조직'}
              </div>
              <div style={{ padding: '2px 6px', borderRadius: 3, fontSize: 7, background: selectedOrg.isActive ? '#29B6F622' : '#EF535022', color: selectedOrg.isActive ? '#29B6F6' : '#EF5350' }}>
                {selectedOrg.isActive ? '활성' : '비활성'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, marginBottom: 8, fontSize: 7.5, color: '#8898aa' }}>
            <span>관리: {selectedOrg.manager ?? '—'}</span>
            <span>·</span>
            <span>산하 팀: {selectedOrg.teamCount}개</span>
          </div>

          <ProviderControlPanel scope={{ type: 'organization', id: selectedOrg.id }} />

          {/* 조직 액션 버튼 */}
          <div style={{ display: 'flex', gap: 6, marginTop: 12, borderTop: '1px solid #1a1a3e', paddingTop: 8 }}>
            <button
              onClick={async () => {
                if (!confirm(`회사 "${selectedOrg.name}" 상태를 변경하시겠습니까?`)) return;
                try {
                  await fetch(`/api/organizations/${selectedOrg.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isActive: !selectedOrg.isActive })
                  });
                } catch (e) { alert('오류: ' + String(e)); }
              }}
              style={{ flex: 1, padding: '4px', fontSize: 8, background: '#1a1a3e', color: '#a78bfa', border: '1px solid #2a2a5a', borderRadius: 3, cursor: 'pointer' }}
            >
              상태 토글
            </button>
            <button
              onClick={async () => {
                if (!confirm(`회사 "${selectedOrg.name}" 삭제하시겠습니까?`)) return;
                try {
                  await fetch(`/api/organizations/${selectedOrg.id}`, { method: 'DELETE' });
                } catch (e) { alert('삭제 오류: ' + String(e)); }
              }}
              style={{ flex: 1, padding: '4px', fontSize: 8, background: '#3f0f1f', color: '#f87171', border: '1px solid #5f1f2f', borderRadius: 3, cursor: 'pointer' }}
            >
              회사 삭제
            </button>
          </div>
        </div>
      ) : selectedTeam ? (
        /* ── 팀 노드 선택 패널 — 멤버 + 워크플로우 파이프라인 ── */
        <div style={{ padding: '10px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <span style={{ fontSize: 14, color: selectedTeam.color || '#8b5cf6' }}>▣</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: selectedTeam.color || '#a78bfa', fontSize: 11, fontWeight: 700, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                {selectedTeam.name}
              </div>
              <div style={{ color: '#5a6a7a', fontSize: 7.5 }}>
                TEAM{selectedTeam.organizationId
                  ? ` · ${organizations.find(o => o.id === selectedTeam.organizationId)?.name ?? selectedTeam.organizationId}`
                  : ''}
              </div>
            </div>
            <div style={{
              padding: '2px 6px', borderRadius: 3, fontSize: 7.5,
              background: (selectedTeam.status === 'working' ? '#22d3ee' : '#64748b') + '18',
              border: `1px solid ${(selectedTeam.status === 'working' ? '#22d3ee' : '#64748b')}33`,
              color: selectedTeam.status === 'working' ? '#22d3ee' : '#64748b',
            }}>
              {selectedTeam.status}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <span style={{ fontSize: 7.5, color: selectedTeam.isAlwaysOn ? '#a78bfa' : '#94a3b8', background: '#12122a', padding: '2px 6px', borderRadius: 3 }}>
              {selectedTeam.isAlwaysOn ? '🔁 상시 작업' : '📌 일회성 작업'}
            </span>
            <span style={{ fontSize: 7.5, color: selectedTeam.isActive ? '#4ade80' : '#f87171', background: '#12122a', padding: '2px 6px', borderRadius: 3 }}>
              {selectedTeam.isActive ? '✅ 활성' : '❌ 비활성'}
            </span>
          </div>

          {selectedTeam.description && (
            <div style={{ color: '#5a6a7a', fontSize: 7.5, marginBottom: 6 }}>{selectedTeam.description}</div>
          )}

          {/* 관리 체계: 조직 관리 주체 + 팀 리더 */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 6, fontSize: 7 }}>
            {selectedTeam.organizationId && (
              <span style={{ color: '#8898aa', background: '#08081a', border: '1px solid #1a1a3e', borderRadius: 3, padding: '1px 5px' }}>
                관리: {organizations.find(o => o.id === selectedTeam.organizationId)?.manager ?? '—'}
              </span>
            )}
            {selectedTeam.lead && (
              <span style={{ color: '#a78bfa', background: '#08081a', border: '1px solid #8b5cf644', borderRadius: 3, padding: '1px 5px' }}>
                리더: {selectedTeam.lead}
              </span>
            )}
          </div>

          <ProviderControlPanel scope={{ type: 'team', id: selectedTeam.id }} />

          {/* 상시 임무 (charter) — team-runner 자동 디스패치 대상 */}
          {selectedTeam.charter && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 2 }}>CHARTER (상시 임무 · 자동)</div>
              <div style={{ color: '#7a8a9a', fontSize: 7, background: '#0a1005', borderRadius: 3, padding: '3px 5px', border: '1px solid #2a3a1a' }}>
                🔁 {selectedTeam.charter}
              </div>
            </div>
          )}

          {/* 진행 중 태스크 */}
          {selectedTeam.activeTask && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 2 }}>ACTIVE TASK</div>
              <div style={{ color: '#22d3eecc', fontSize: 7.5, wordBreak: 'break-all', background: '#08181f', borderRadius: 3, padding: '3px 5px' }}>
                ▶ {selectedTeam.activeTask.slice(0, 100)}
              </div>
            </div>
          )}

          {/* 멤버 목록 */}
          <div style={{ marginBottom: 6 }}>
            <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 2 }}>MEMBERS ({selectedTeam.members.length})</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
              {selectedTeam.members.length > 0 ? selectedTeam.members.map(m => (
                <span key={`${m.type}:${m.ref}`} style={{
                  fontSize: 7, color: m.type === 'provider' ? '#8898aa' : '#26C6DA',
                  background: '#08081a', border: '1px solid #1a1a3e', borderRadius: 3, padding: '1px 5px',
                }}>
                  {m.type === 'provider' ? '⬡' : '◈'} {m.ref}
                </span>
              )) : <span style={{ fontSize: 7, color: '#445' }}>(멤버 없음)</span>}
            </div>
          </div>

          {/* 워크플로우 파이프라인: 토론→설계→구현→리뷰→검증 */}
          <div>
            <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 3 }}>WORKFLOW</div>
            {([['discussion', '토론'], ['design', '설계'], ['implementation', '구현'], ['review', '리뷰'], ['verification', '검증']] as const).map(([stage, label], si) => {
              const st = selectedTeam.workflow?.[stage];
              const total = st ? st.pending + st.running + st.completed + st.failed + (st.skipped ?? 0) : 0;
              const stColor = !st || total === 0 ? '#334155'
                : st.running > 0 ? '#22d3ee'
                : st.failed > 0 && st.completed === 0 ? '#ef4444'
                : st.failed > 0 && st.completed > 0 ? '#FFB74D'
                : st.completed > 0 ? '#4CAF50'
                : (st.skipped ?? 0) > 0 ? '#94a3b8' : '#334155';
              return (
                <div key={stage} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '2px 0', fontSize: 7.5 }}>
                  <span style={{ color: '#445', width: 8 }}>{si + 1}</span>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: stColor, flexShrink: 0,
                    boxShadow: st && st.running > 0 ? `0 0 6px ${stColor}` : 'none' }} />
                  <span style={{ color: '#8898aa', width: 26 }}>{label}</span>
                  {st && total > 0 ? (
                    <span style={{ color: '#5a6a7a', marginLeft: 'auto' }}>
                      {st.running > 0 && <span style={{ color: '#22d3ee' }}>▶{st.running} </span>}
                      {st.completed > 0 && <span style={{ color: '#4CAF50' }}>✓{st.completed} </span>}
                      {st.failed > 0 && <span style={{ color: '#ef4444' }}>✗{st.failed} </span>}
                      {(st.skipped ?? 0) > 0 && <span style={{ color: '#94a3b8' }}>↷{st.skipped} </span>}
                      {st.pending > 0 && <span style={{ color: '#667' }}>⏸{st.pending}</span>}
                    </span>
                  ) : (
                    <span style={{ color: '#455166', marginLeft: 'auto' }}>미실행</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 이 팀에 연결된 최근 태스크 (전용 API — 단계 뱃지 포함) */}
          {teamTasks.length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 2 }}>TEAM TASKS ({teamTasks.length})</div>
              {teamTasks.map(t => {
                const stageLabel: Record<string, string> = { discussion: '토론', design: '설계', implementation: '구현', review: '리뷰', verification: '검증' };
                return (
                  <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 7, padding: '1px 0' }}>
                    <span style={{ color: t.status === 'completed' ? '#4CAF50' : t.status === 'skipped' ? '#94a3b8' : (t.status === 'failed' || t.status === 'timed_out') ? '#ef4444' : '#22d3ee', flexShrink: 0 }}>
                      {t.status === 'completed' ? '✓' : t.status === 'skipped' ? '↷' : (t.status === 'failed' || t.status === 'timed_out') ? '✗' : '▶'}
                    </span>
                    <span style={{ color: '#667', background: '#08081a', borderRadius: 2, padding: '0 3px', flexShrink: 0 }}>
                      {stageLabel[t.stage] ?? t.stage}{t.required ? ' · 필수' : ''}
                    </span>
                    <span style={{ color: '#7a8a9a', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                      {(t.skip_reason || t.prompt || '').slice(0, 38)}
                    </span>
                    {t.assigned_to && <span style={{ color: '#556', marginLeft: 'auto', flexShrink: 0 }}>{t.assigned_to}</span>}
                  </div>
                );
              })}
            </div>
          )}

          {/* 태스크 연결 — 최근 미연결 태스크를 이 팀 워크플로우로 (R6) */}
          <div style={{ marginTop: 6, display: 'flex', gap: 4, alignItems: 'center' }}>
            <select
              value={attachTaskId}
              onChange={e => setAttachTaskId(e.target.value)}
              style={{ flex: 1, minWidth: 0, background: '#08081a', border: '1px solid #1a1a3e', borderRadius: 3,
                color: '#8898aa', fontSize: 7, padding: '2px 4px', fontFamily: "'JetBrains Mono', monospace" }}
            >
              <option value="">태스크 연결…</option>
              {unlinkedTasks.map(t => (
                <option key={t.id} value={t.id}>{(t.prompt ?? t.id).slice(0, 40)}</option>
              ))}
            </select>
            <button
              disabled={!attachTaskId || attaching}
              onClick={() => attachTaskToTeam(selectedTeam.id, attachTaskId)}
              style={{ background: '#8b5cf618', border: '1px solid #8b5cf655', borderRadius: 3, color: '#a78bfa',
                fontSize: 7.5, cursor: attachTaskId ? 'pointer' : 'default', padding: '2px 7px',
                opacity: !attachTaskId || attaching ? 0.4 : 1, fontFamily: "'JetBrains Mono', monospace", flexShrink: 0 }}
            >{attaching ? '…' : '+ 연결'}</button>
          </div>
        </div>
      ) : selectedSession ? (
        /* ── 세션 노드 선택 패널 ── */
        <div style={{ padding: '10px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <span style={{ fontSize: 16 }}>💬</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: '#26C6DA', fontSize: 11, fontWeight: 700, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                {selectedSession.label || selectedSession.name}
              </div>
              <div style={{ color: '#5a6a7a', fontSize: 7.5 }}>
                SESSION · {selectedSession.host || 'local'}
              </div>
            </div>
            {sessionIsActivity.count > 0 && (
              <div style={{
                padding: '2px 6px', borderRadius: 3, fontSize: 7.5,
                background: '#00E5FF18', border: '1px solid #00E5FF33', color: '#00E5FF',
              }}>
                IS {sessionIsActivity.count}
              </div>
            )}
          </div>

          {/* CWD */}
          {selectedSession.cwd && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 2 }}>CWD</div>
              <div style={{ color: '#5a6a7a', fontSize: 7, wordBreak: 'break-all', background: '#08081a', borderRadius: 3, padding: '3px 5px' }}>
                {selectedSession.cwd}
              </div>
            </div>
          )}

          {/* 연결 정보 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 8px', fontSize: 7, marginBottom: 8 }}>
            {([
              ['연결', selectedSession.connectedSince || '—'],
              ['호스트', selectedSession.host || 'local'],
              ['IS 메시지', sessionIsActivity.count > 0 ? `${sessionIsActivity.count}건` : '없음'],
              ['마지막 IS', sessionIsActivity.lastTs ? relativeTime(sessionIsActivity.lastTs) : '—'],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#5a6a7a' }}>{k}</span>
                <span style={{ color: '#8898aa', fontWeight: 600 }}>{v}</span>
              </div>
            ))}
          </div>

          {/* IS 최근 메시지 */}
          {sessionIsActivity.msgs.length > 0 && (
            <div>
              <div style={{ color: '#3a4a5a', fontSize: 6.5, letterSpacing: 1, marginBottom: 4 }}>
                IS 메시지 <span style={{ color: '#2a3a4a' }}>최근 {sessionIsActivity.msgs.length}건</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 120, overflowY: 'auto' }}>
                {sessionIsActivity.msgs.map(msg => {
                  const sessionLabel = (selectedSession.label || selectedSession.name || '').toLowerCase();
                  const isOutgoing = msg.from.toLowerCase() === sessionLabel;
                  const arrowColor = isOutgoing ? '#29B6F6' : '#66BB6A';
                  return (
                    <div key={msg.id} style={{
                      fontSize: 6.5, padding: '3px 5px', borderRadius: 3,
                      background: isOutgoing ? '#29B6F608' : '#66BB6A08',
                      borderLeft: `2px solid ${arrowColor}44`,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 1 }}>
                        <span style={{ color: arrowColor, fontSize: 6 }}>{isOutgoing ? '→' : '←'}</span>
                        <span style={{ color: arrowColor + 'aa', fontSize: 6 }}>
                          {isOutgoing ? msg.to : msg.from}
                        </span>
                        <span style={{ color: '#3a4a5a', fontSize: 5.5, marginLeft: 'auto' }}>
                          {relativeTime(msg.ts)}
                        </span>
                      </div>
                      <div style={{ color: '#5a6a7a', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                        {msg.text?.slice(0, 60)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div style={{
          padding: '14px 14px', borderBottom: '1px solid #12122a',
          color: '#4a5a6a', fontSize: 9, textAlign: 'center', flexShrink: 0,
        }}>
          노드를 클릭하면 상세 정보가 표시됩니다
        </div>
      )}

      {/* ── 에이전트 비교 패널 (Ctrl+클릭) ── */}
      {selectedAgent && compareAgent && (
        <div style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
          <div style={{ color: '#5a6a7a', fontSize: 8, marginBottom: 6, letterSpacing: 1.5 }}>COMPARE</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {[selectedAgent, compareAgent].map((ag, i) => {
              const c = STATUS_COLOR[ag.status ?? 'offline'] ?? '#333';
              const isCompare = i === 1;
              return (
                <div key={ag.id} style={{
                  background: '#080814', borderRadius: 6, padding: '6px 8px',
                  border: `1px solid ${isCompare ? '#FFB74D44' : c + '44'}`,
                }}>
                  <div style={{ color: isCompare ? '#FFB74D' : c, fontSize: 8.5, fontWeight: 700, marginBottom: 4,
                    overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {isCompare ? '⬡ ' : '● '}{ag.name}
                  </div>
                  {([
                    ['점수', ag.score, ''],
                    ['성공률', ag.successRate ?? 0, '%'],
                    ['태스크', ag.taskCount ?? 0, '건'],
                    ['24h실패', ag.failedLast24h ?? 0, ''],
                  ] as [string, number, string][]).map(([label, val, unit]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 7.5, marginBottom: 2 }}>
                      <span style={{ color: '#5a6a7a' }}>{label}</span>
                      <span style={{ color: label === '24h실패' && val > 0 ? '#EF5350' : '#8898aa', fontWeight: 600 }}>
                        {val}{unit}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          {/* diff 요약 */}
          <div style={{ marginTop: 5, fontSize: 7, color: '#5a6a7a', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {selectedAgent.score !== compareAgent.score && (
              <span>점수차: <span style={{ color: selectedAgent.score > compareAgent.score ? '#66BB6A' : '#EF5350' }}>
                {selectedAgent.score > compareAgent.score ? '+' : ''}{selectedAgent.score - compareAgent.score}
              </span></span>
            )}
            {(selectedAgent.successRate ?? 0) !== (compareAgent.successRate ?? 0) && (
              <span>성공률차: <span style={{ color: (selectedAgent.successRate ?? 0) > (compareAgent.successRate ?? 0) ? '#66BB6A' : '#EF5350' }}>
                {(selectedAgent.successRate ?? 0) > (compareAgent.successRate ?? 0) ? '+' : ''}{((selectedAgent.successRate ?? 0) - (compareAgent.successRate ?? 0)).toFixed(0)}%
              </span></span>
            )}
          </div>
        </div>
      )}

      {/* ── 리더보드 ── */}
      <div style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('leaderboard') ? 0 : 6 }}>
          <SectionToggle
            collapsed={collapsedSections.has('leaderboard')}
            onToggle={() => toggleSection('leaderboard')}
            label={`리더보드 섹션 ${collapsedSections.has('leaderboard') ? '펼치기' : '접기'}`}
          >
            <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>LEADERBOARD</span>
          </SectionToggle>
          {memoryOverview && memoryOverview.totalMemories > 0 && (
            <span title={`${memoryOverview.totalAgents}개 에이전트 ${memoryOverview.totalMemories}개 기억`} style={{
              fontSize: 7, padding: '1px 5px', borderRadius: 8,
              background: '#AB47BC18', border: '1px solid #AB47BC33',
              color: '#AB47BC88', cursor: 'default',
            }}>🧠 {memoryOverview.totalMemories}</span>
          )}
        </div>
        <SectionBody collapsed={collapsedSections.has('leaderboard')}><div style={{ overflowY: 'auto', maxHeight: 170 }}>
          {sortedAgents.slice(0, 10).map((agent, i) => {
            const color = STATUS_COLOR[agent.status ?? 'offline'] ?? '#333';
            const isSelected = selectedNodeId === agent.id;
            return (
              <div key={agent.id} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '3px 5px', borderRadius: 4, marginBottom: 1,
                background: isSelected ? '#141430' : 'transparent',
                border: isSelected ? '1px solid #2a2a5a' : '1px solid transparent',
              }}>
                <span style={{ color: '#556677', fontSize: 8, width: 14, textAlign: 'right', flexShrink: 0 }}>{i + 1}</span>
                <span style={{ fontSize: 10, flexShrink: 0 }}>{ROLE_ICON[agent.role] ?? '🤖'}</span>
                <div style={{ flex: 1, overflow: 'hidden', minWidth: 0 }}>
                  <span style={{ fontSize: 8.5, color, display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {agent.name}
                  </span>
                  {/* 현재 태스크 또는 마지막 작업 */}
                  {agent.currentTask ? (
                    <span style={{ fontSize: 6.5, color: '#29B6F688', display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                      ▶ {agent.currentTask.slice(0, 35)}
                    </span>
                  ) : lastTaskByAgent.get(agent.id) ? (
                    <span style={{ fontSize: 6.5, color: '#445566', display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                      {lastTaskByAgent.get(agent.id)!.status === 'completed' ? '✓' : lastTaskByAgent.get(agent.id)!.status === 'failed' ? '✗' : '○'}{' '}
                      {lastTaskByAgent.get(agent.id)!.ago} · {lastTaskByAgent.get(agent.id)!.prompt}
                    </span>
                  ) : null}
                </div>
                {/* 성공률 미니바 */}
                <div style={{ width: 24, background: '#0d0d1e', borderRadius: 2, height: 4, overflow: 'hidden', flexShrink: 0 }}>
                  <div style={{ width: `${agent.successRate ?? 0}%`, height: '100%', background: color, borderRadius: 2 }} />
                </div>
                {/* 큐 깊이 배지 (pending+running) */}
                {(pendingByAgent.get(agent.id) ?? 0) > 0 && (
                  <span style={{
                    color: '#29B6F6', fontSize: 7, flexShrink: 0,
                    background: '#29B6F618', border: '1px solid #29B6F633',
                    borderRadius: 3, padding: '0 3px',
                  }} title="대기+진행 중 태스크 수">
                    ▶{pendingByAgent.get(agent.id)}
                  </span>
                )}
                {/* 24h 실패 배지 */}
                {(agent.failedLast24h ?? 0) > 0 && (
                  <span style={{
                    color: '#EF5350', fontSize: 7, flexShrink: 0,
                    background: '#EF535018', border: '1px solid #EF535044',
                    borderRadius: 3, padding: '0 3px',
                  }} title="24h 실패 건수">
                    ✗{agent.failedLast24h}
                  </span>
                )}
                {/* p95 latency */}
                {(agent.p95LatencyMs ?? 0) > 0 && (agent.p95LatencyMs ?? 0) < 300_000 && (
                  <span style={{ color: '#5a7a9a', fontSize: 7, flexShrink: 0, width: 30, textAlign: 'right' }} title="P95 latency">
                    {(agent.p95LatencyMs! < 60_000
                      ? `${(agent.p95LatencyMs! / 1000).toFixed(0)}s`
                      : `${(agent.p95LatencyMs! / 60_000).toFixed(0)}m`)}
                  </span>
                )}
                <span style={{ color: '#FFD700', fontSize: 8.5, fontWeight: 700, flexShrink: 0, width: 22, textAlign: 'right' }}>
                  {agent.score}
                </span>
              </div>
            );
          })}
        </div></SectionBody>
      </div>

      {/* ── 24h 실패 히트맵 (nova-macstudio-claude-2 제안) ── */}
      {heatmap.length > 0 && (() => {
        const nowHour = new Date().getUTCHours();  // 백엔드 SQLite는 UTC 기준 → getUTCHours 사용
        return (
          <div style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('heatmap') ? 0 : 6 }}>
              <SectionToggle
                collapsed={collapsedSections.has('heatmap')}
                onToggle={() => toggleSection('heatmap')}
                label={`실패 히트맵 섹션 ${collapsedSections.has('heatmap') ? '펼치기' : '접기'}`}
              >
                <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
                  FAILURE HEATMAP <span style={{ color: '#556677', fontSize: 7 }}>24h</span>
                  <span style={{ color: '#334455', fontSize: 6, marginLeft: 4, letterSpacing: 0.5 }}>UTC</span>
                </span>
              </SectionToggle>
              {/* 현재 시각 표시 — UTC 기준 */}
              <div style={{ color: '#29B6F666', fontSize: 7, fontFamily: "'JetBrains Mono', monospace" }}>
                ▼{String(nowHour).padStart(2,'0')}h<span style={{ fontSize: 6, color: '#29B6F644', marginLeft: 1 }}>UTC</span>
              </div>
            </div>
            <SectionBody collapsed={collapsedSections.has('heatmap')}><>{/* 시간 축 — 3시간 단위 레이블, 현재 시간대 강조 */}
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 3, paddingLeft: 57 }}>
              {Array.from({ length: 24 }, (_, h) => {
                const isNow = h === nowHour;
                const showLabel = h % 3 === 0;
                return (
                  <div key={h} style={{
                    flex: 1, textAlign: 'left',
                    color: isNow ? '#29B6F6aa' : '#1e1e2e',
                    fontSize: 6, fontFamily: "'JetBrains Mono', monospace",
                    fontWeight: isNow ? 700 : 400,
                  }}>
                    {showLabel ? String(h).padStart(2,'0') : isNow ? '↓' : ''}
                  </div>
                );
              })}
            </div>
            {[...heatmap].sort((a, b) => b.total - a.total).map(entry => {
              const maxVal = Math.max(...entry.hours, 1);
              return (
                <div key={entry.id} style={{ display: 'flex', alignItems: 'center', marginBottom: 2 }}>
                  <div style={{
                    width: 50, fontSize: 7, color: '#5a6a7a',
                    fontFamily: "'JetBrains Mono', monospace",
                    overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
                    flexShrink: 0, marginRight: 4,
                  }}>
                    {entry.id.length > 7 ? entry.id.slice(0, 7) : entry.id}
                  </div>
                  <div style={{ display: 'flex', gap: 1, flex: 1 }}>
                    {entry.hours.map((cnt, h) => {
                      const isNow = h === nowHour;
                      const bg = cnt === 0 ? '#0d0d1e'
                        : cnt === 1 ? '#FFB74D55'
                        : cnt <= 3 ? '#FFB74D'
                        : cnt <= 6 ? '#EF535088'
                        : '#EF5350';
                      return (
                        <div key={h} title={`${String(h).padStart(2,'0')}시: ${cnt}건`} style={{
                          flex: 1, height: 7, borderRadius: 1,
                          background: bg,
                          opacity: cnt > 0 ? 0.8 + (cnt / maxVal) * 0.2 : 0.3,
                          outline: isNow ? '1px solid #29B6F655' : undefined,
                          outlineOffset: isNow ? '1px' : undefined,
                        }} />
                      );
                    })}
                  </div>
                  <div style={{
                    width: 16, textAlign: 'right', fontSize: 7,
                    color: entry.total > 10 ? '#EF5350' : '#FFB74D',
                    fontFamily: "'JetBrains Mono', monospace",
                    flexShrink: 0, marginLeft: 3,
                  }}>
                    {entry.total}
                  </div>
                </div>
              );
            })}
          </></SectionBody>
          </div>
        );
      })()}

      {/* ── 메모리 통계 (nova-macstudio-claude-2 제안 #1: HNSW 벡터 통계 패널) ── */}
      {memoryOverview && memoryOverview.byAgent && memoryOverview.byAgent.length > 0 && (() => {
        const sorted = [...memoryOverview.byAgent].filter(a => a.total > 0).sort((a, b) => b.total - a.total);
        if (sorted.length === 0) return null;
        const maxTotal = Math.max(...sorted.map(a => a.total), 1);
        return (
          <div style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('memory') ? 0 : 5 }}>
              <SectionToggle
                collapsed={collapsedSections.has('memory')}
                onToggle={() => toggleSection('memory')}
                label={`메모리 통계 섹션 ${collapsedSections.has('memory') ? '펼치기' : '접기'}`}
              >
                <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
                  MEMORY STATS <span style={{ color: '#AB47BC66', fontSize: 6.5 }}>HNSW</span>
                </span>
              </SectionToggle>
              <span style={{ color: '#AB47BC55', fontSize: 6.5 }}>
                총 {memoryOverview.totalMemories}개 · {sorted.length}에이전트
              </span>
            </div>
            <SectionBody collapsed={collapsedSections.has('memory')}><div style={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              {sorted.slice(0, 8).map(a => {
                const semanticRatio = a.total > 0 ? a.semantic_count / a.total : 0;
                const importanceWidth = Math.min((a.avg_importance / 5) * 100, 100);
                const hasHnsw = a.indexLoaded;
                return (
                  <div key={a.agentId} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {/* Agent name */}
                    <div style={{
                      width: 48, fontSize: 6.5, color: '#5a7a9a',
                      fontFamily: "'JetBrains Mono', monospace",
                      overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', flexShrink: 0,
                    }} title={a.agentId}>
                      {(() => {
                        // 하이픈 포함 이름은 마지막 세그먼트 우선 표시 (e.g. cursor-agent → c-agnt)
                        const parts = a.agentId.split('-');
                        if (parts.length > 1 && a.agentId.length > 7) {
                          const last = parts[parts.length - 1];
                          const first = parts[0].slice(0, 1);
                          const short = `${first}-${last}`;
                          return short.length <= 8 ? short : short.slice(0, 8);
                        }
                        return a.agentId.length > 7 ? a.agentId.slice(0, 7) : a.agentId;
                      })()}
                    </div>
                    {/* Memory count bar */}
                    <div style={{ flex: 1, position: 'relative', height: 7, background: '#0d0d1e', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{
                        position: 'absolute', left: 0, top: 0, height: '100%', borderRadius: 2,
                        width: `${(a.total / maxTotal) * 100}%`,
                        background: hasHnsw ? '#AB47BC' : '#AB47BC44',
                      }} />
                      {/* semantic ratio overlay */}
                      {semanticRatio > 0 && (
                        <div style={{
                          position: 'absolute', left: 0, top: 0, height: '100%', borderRadius: 2,
                          width: `${(a.semantic_count / maxTotal) * 100}%`,
                          background: '#26C6DA88',
                        }} />
                      )}
                    </div>
                    {/* Count */}
                    <span style={{ color: '#AB47BCaa', fontSize: 6.5, width: 14, textAlign: 'right', flexShrink: 0 }}>
                      {a.total}
                    </span>
                    {/* Semantic ratio */}
                    <span title={`시맨틱 ${a.semantic_count}개 (${(semanticRatio * 100).toFixed(0)}%)`} style={{
                      color: semanticRatio > 0.5 ? '#26C6DAaa' : '#334455', fontSize: 6, width: 20, textAlign: 'right', flexShrink: 0,
                    }}>
                      {semanticRatio > 0 ? `${(semanticRatio * 100).toFixed(0)}%` : '—'}
                    </span>
                    {/* Access count */}
                    {(a.total_accesses ?? 0) > 0 && (
                      <span title={`${a.total_accesses}회 접근`} style={{
                        fontSize: 5.5, color: '#AB47BC66', flexShrink: 0,
                        fontFamily: "'JetBrains Mono', monospace",
                      }}>↑{a.total_accesses}</span>
                    )}
                    {/* Importance dot */}
                    <div title={`중요도 avg ${a.avg_importance.toFixed(1)}`} style={{
                      width: 5, height: 5, borderRadius: '50%', flexShrink: 0,
                      background: importanceWidth > 60 ? '#FFD70088' : importanceWidth > 30 ? '#FFB74D55' : '#22223a',
                    }} />
                  </div>
                );
              })}
            </div></SectionBody>
            <SectionBody collapsed={collapsedSections.has('memory')}><>{/* Legend */}
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <div style={{ width: 8, height: 4, background: '#AB47BC', borderRadius: 1 }} />
                <span style={{ fontSize: 5.5, color: '#5a6a7a' }}>기억</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <div style={{ width: 8, height: 4, background: '#26C6DA88', borderRadius: 1 }} />
                <span style={{ fontSize: 5.5, color: '#5a6a7a' }}>시맨틱</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#FFD70088' }} />
                <span style={{ fontSize: 5.5, color: '#5a6a7a' }}>중요도 높음</span>
              </div>
            </div>
          </></SectionBody>
          </div>
        );
      })()}

      {/* ── 개선노트 점수 트렌드 (context-notes API — Loop #62) ── */}
      {contextNotes && contextNotes.improvementNotes.length > 0 && (() => {
        const notes = contextNotes.improvementNotes;
        // 점수 파싱: "85/100", "9/10", "85" 등 → 0~100 정규화. 미점수는 null
        const parseScore = (s: string): number | null => {
          if (!s || s === '-') return null;
          const m = s.match(/(\d+)(?:\/(\d+))?/);
          if (!m) return null;
          const val = parseInt(m[1]);
          const max = m[2] ? parseInt(m[2]) : 100;
          return Math.round((val / max) * 100);
        };
        const withPct = notes.slice(0, 6).map(n => ({ ...n, pct: parseScore(n.score) }));
        const scoredCount = withPct.filter(n => n.pct !== null).length;
        const maxPct = Math.max(...withPct.map(n => n.pct ?? 0), 1);
        return (
          <div style={{ padding: '8px 12px', borderBottom: '1px solid #12122a', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('trend') ? 0 : 5 }}>
              <SectionToggle
                collapsed={collapsedSections.has('trend')}
                onToggle={() => toggleSection('trend')}
                label={`세션 로그 섹션 ${collapsedSections.has('trend') ? '펼치기' : '접기'}`}
              >
                <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
                  SESSION LOG <span style={{ color: '#4a5a6a', fontSize: 6.5 }}>최근 {notes.length}세션</span>
                </span>
              </SectionToggle>
              {scoredCount > 0 && <span style={{ color: '#FFD70055', fontSize: 6.5 }}>개선점수</span>}
            </div>
            <SectionBody collapsed={collapsedSections.has('trend')}><div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {withPct.map((n, i) => {
                const pct = n.pct;
                const barColor = pct == null ? '#334' : pct >= 80 ? '#66BB6A' : pct >= 60 ? '#FFB74D' : '#EF5350';
                const barWidth = pct == null ? 30 : (pct / maxPct) * 100;  // 미점수는 30% 회색 바
                const dateStr = (() => {
                  try { return new Date(n.mtime).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }); }
                  catch { return ''; }
                })();
                const nextPreview = n.nextItems ? n.nextItems.replace(/^\d+\.\s*/, '').slice(0, 40) : '';
                return (
                  <div key={n.filename} title={nextPreview || n.filename} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: '#3a4a5a', fontSize: 6, width: 24, flexShrink: 0 }}>{dateStr}</span>
                    <div style={{ flex: 1, background: '#0d0d1e', borderRadius: 2, height: 5, overflow: 'hidden' }}>
                      <div style={{ width: `${barWidth}%`, height: '100%', background: barColor, borderRadius: 2, opacity: pct == null ? 0.25 : 0.8 - i * 0.08 }} />
                    </div>
                    <span style={{ color: pct == null ? '#3a4a5a' : barColor + '99', fontSize: 6.5, width: 22, textAlign: 'right', flexShrink: 0 }}>
                      {pct == null ? '—' : n.score}
                    </span>
                  </div>
                );
              })}
            </div></SectionBody>
          </div>
        );
      })()}

      {/* ── 태스크 타임라인 ── */}
      <div style={{ padding: '8px 12px', flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('tasks') ? 0 : 3, gap: 3 }}>
          <SectionToggle
            collapsed={collapsedSections.has('tasks')}
            onToggle={() => toggleSection('tasks')}
            label={`태스크 타임라인 섹션 ${collapsedSections.has('tasks') ? '펼치기' : '접기'}`}
          >
            <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
              {selectedAgent ? `${selectedAgent.name.toUpperCase()} TASKS` : 'RECENT TASKS'}
            </span>
          </SectionToggle>
          {/* Export 버튼 (nova-macstudio-claude-2 제안 #2) */}
          {(() => {
            const exportList = selectedAgent
              ? tasks.filter(t => t.provider === selectedAgent.id)
              : tasks;
            if (!exportList.length) return null;
            return (
              <div style={{ display: 'flex', gap: 2 }}>
                <button onClick={() => exportTasks(exportList, 'csv')} title="Export CSV" style={{
                  fontSize: 6.5, padding: '1px 5px', borderRadius: 3, cursor: 'pointer',
                  background: 'transparent', border: '1px solid #2a4a2a', color: '#5a8a5a',
                  fontFamily: "'JetBrains Mono', monospace",
                }}>CSV↓</button>
                <button onClick={() => exportTasks(exportList, 'json')} title="Export JSON" style={{
                  fontSize: 6.5, padding: '1px 5px', borderRadius: 3, cursor: 'pointer',
                  background: 'transparent', border: '1px solid #1a3a4a', color: '#4a7a9a',
                  fontFamily: "'JetBrains Mono', monospace",
                }}>JSON↓</button>
              </div>
            );
          })()}
          {/* 상태 필터 탭 */}
          {(['all', 'running', 'failed', 'completed'] as const).map(f => {
            const labels: Record<string, string> = { all: '전체', running: '▶', failed: '✗', completed: '✓' };
            const colors: Record<string, string> = { all: '#556', running: '#29B6F6', failed: '#EF5350', completed: '#66BB6A' };
            const active = taskFilter === f;
            return (
              <button key={f} onClick={() => setTaskFilter(f)} style={{
                fontSize: 7, padding: '1px 5px', borderRadius: 3, cursor: 'pointer',
                background: active ? colors[f] + '22' : 'transparent',
                border: `1px solid ${active ? colors[f] + '66' : '#252540'}`,
                color: active ? colors[f] : '#4a5a6a',
                fontFamily: "'JetBrains Mono', monospace",
                transition: 'all 0.15s',
              }}>{labels[f]}</button>
            );
          })}
        </div>
        <SectionBody collapsed={collapsedSections.has('tasks')}><>{/* 모드 필터 탭 (nova-macstudio-claude-2 제안 #3) */}
        {(() => {
          const baseTasks = selectedAgent
            ? [...agentTasks.running, ...agentTasks.pending, ...agentTasks.completed, ...agentTasks.failed]
            : tasks.slice(0, 50);
          const modes = Array.from(new Set(baseTasks.map(t => t.mode).filter(Boolean))).sort();
          if (modes.length <= 1) return null;
          const MODE_COLOR: Record<string, string> = {
            task: '#7986CB', discussion: '#26C6DA', consensus: '#FFB74D',
            parallel: '#AB47BC', hive: '#EF5350', broadcast: '#29B6F6',
          };
          return (
            <div style={{ display: 'flex', gap: 3, marginBottom: 5, flexWrap: 'wrap' }}>
              <button onClick={() => setModeFilter('all')} style={{
                fontSize: 6.5, padding: '1px 4px', borderRadius: 3, cursor: 'pointer',
                background: modeFilter === 'all' ? '#556622' : 'transparent',
                border: `1px solid ${modeFilter === 'all' ? '#556' : '#252540'}`,
                color: modeFilter === 'all' ? '#8899aa' : '#4a5a6a',
                fontFamily: "'JetBrains Mono', monospace",
              }}>ALL</button>
              {modes.map(m => {
                const c = MODE_COLOR[m] ?? '#556';
                const active = modeFilter === m;
                return (
                  <button key={m} onClick={() => setModeFilter(active ? 'all' : m)} style={{
                    fontSize: 6.5, padding: '1px 4px', borderRadius: 3, cursor: 'pointer',
                    background: active ? c + '22' : 'transparent',
                    border: `1px solid ${active ? c + '66' : '#252540'}`,
                    color: active ? c : '#4a5a6a',
                    fontFamily: "'JetBrains Mono', monospace",
                  }}>{m}</button>
                );
              })}
            </div>
          );
        })()}
        <div style={{ overflowY: 'auto', maxHeight: 280 }}>
          {(selectedAgent
            ? [...agentTasks.running, ...agentTasks.pending, ...agentTasks.completed, ...agentTasks.failed]
            : tasks.slice(0, 50)
          ).filter(task =>
            (taskFilter === 'all' || task.status === taskFilter) &&
            (modeFilter === 'all' || task.mode === modeFilter)
          ).map(task => {
            const isExpanded = expandedTaskId === task.id;
            const tc = TASK_COLOR[task.status] ?? '#444';
            return (
              <div key={task.id}
                onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                style={{
                  padding: '4px 0',
                  borderBottom: `1px solid ${isExpanded ? tc + '22' : '#0c0c18'}`,
                  cursor: 'pointer',
                  background: isExpanded ? tc + '08' : 'transparent',
                  borderRadius: isExpanded ? 4 : 0,
                  transition: 'background 0.15s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 8, color: tc, flexShrink: 0 }}>
                    {TASK_ICON[task.status] ?? '○'}
                  </span>
                  <span style={{ color: '#5a6a8a', fontSize: 8, flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {task.provider || task.assigned_to}
                  </span>
                  {relativeTime(task.created_at) && (
                    <span style={{ color: '#5a6a7a', fontSize: 7, flexShrink: 0 }} title={task.created_at}>
                      {relativeTime(task.created_at)}
                    </span>
                  )}
                  {task.duration_ms != null && task.duration_ms > 0 && (
                    <span style={{ color: '#5a6a7a', fontSize: 7, flexShrink: 0 }} title="소요시간">
                      {task.duration_ms < 1000 ? `${task.duration_ms}ms` : `${(task.duration_ms / 1000).toFixed(1)}s`}
                    </span>
                  )}
                  {task.status === 'failed' && task.error && (() => {
                    const cls = classifyError(task.error);
                    const cc = ERROR_CLASS_COLOR[cls];
                    return (
                      <span style={{
                        fontSize: 6.5, color: cc, background: cc + '18',
                        border: `1px solid ${cc}33`, padding: '0 3px', borderRadius: 3, flexShrink: 0,
                        fontFamily: "'JetBrains Mono', monospace",
                      }} title={task.error}>{ERROR_CLASS_LABEL[cls]}</span>
                    );
                  })()}
                  {task.mode && task.mode !== 'task' && (
                    <span style={{
                      fontSize: 6.5, padding: '0 3px', borderRadius: 3, flexShrink: 0,
                      color: ({ discussion:'#26C6DA', consensus:'#FFB74D', parallel:'#AB47BC', hive:'#EF5350', broadcast:'#29B6F6' } as Record<string,string>)[task.mode] ?? '#556',
                      background: (({ discussion:'#26C6DA', consensus:'#FFB74D', parallel:'#AB47BC', hive:'#EF5350', broadcast:'#29B6F6' } as Record<string,string>)[task.mode] ?? '#556') + '18',
                      fontFamily: "'JetBrains Mono', monospace",
                    }}>{task.mode}</span>
                  )}
                  <span style={{
                    fontSize: 7, color: tc + '88',
                    background: tc + '18',
                    padding: '0 4px', borderRadius: 3, flexShrink: 0,
                  }}>
                    {task.status}
                  </span>
                  <span style={{ color: '#556677', fontSize: 7, flexShrink: 0 }}>{isExpanded ? '▲' : '▼'}</span>
                </div>
                <div
                  title={task.prompt ? task.prompt.slice(0, 300) : undefined}
                  style={{
                    color: '#7a8a9a', fontSize: 7.5, marginTop: 1,
                    overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
                    paddingLeft: 16, cursor: task.prompt ? 'help' : 'default',
                  }}
                >
                  {task.prompt?.trim().replace(/\s+/g, ' ').slice(0, 80)}
                </div>
                {/* 확장 상세 */}
                {isExpanded && (
                  <div style={{
                    marginTop: 5, paddingLeft: 12, paddingRight: 4,
                    borderLeft: `2px solid ${tc}44`,
                    marginLeft: 4,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                      <div style={{ color: '#6a7a8a', fontSize: 7, letterSpacing: 1, flex: 1 }}>DETAIL</div>
                      {task.status === 'failed' && task.prompt && (
                        <button
                          onClick={(e) => { e.stopPropagation(); rerunTask(task); }}
                          disabled={rerunningId === task.id}
                          style={{
                            fontSize: 7, padding: '1px 6px', borderRadius: 3, cursor: 'pointer',
                            background: rerunningId === task.id ? '#1e2a3a' : '#0a1929',
                            border: '1px solid #29B6F644',
                            color: rerunningId === task.id ? '#29B6F644' : rerunResult?.id === task.id ? (rerunResult.ok ? '#66BB6A' : '#EF5350') : '#29B6F6',
                            fontFamily: mono,
                          }}
                        >
                          {rerunningId === task.id ? '전송중…' : rerunResult?.id === task.id ? (rerunResult.ok ? '✓ 전송됨' : '✗ 실패') : '↺ 재실행'}
                        </button>
                      )}
                    </div>
                    {task.id && (
                      <div style={{ fontSize: 7, color: '#5a6a7a', marginBottom: 2 }}>
                        ID: <span style={{ color: '#4a5a6a', fontFamily: "'JetBrains Mono',monospace" }}>{task.id.slice(0, 16)}…</span>
                      </div>
                    )}
                    {task.prompt && (
                      <div style={{
                        fontSize: 7.5, color: '#8a9aaa',
                        wordBreak: 'break-word', lineHeight: 1.6,
                        maxHeight: 100, overflowY: 'auto',
                        marginBottom: 2,
                      }}>
                        {task.prompt}
                      </div>
                    )}
                    {task.response && (
                      <div style={{
                        fontSize: 7, color: '#29B6F677',
                        wordBreak: 'break-word', lineHeight: 1.5,
                        maxHeight: 60, overflowY: 'auto',
                        borderTop: '1px solid #12122a', paddingTop: 3, marginTop: 2,
                      }}>
                        <span style={{ color: '#5a6a7a' }}>결과: </span>{task.response.slice(0, 200)}
                      </div>
                    )}
                    {task.error && (() => {
                      const cls = classifyError(task.error);
                      const clsColor = ERROR_CLASS_COLOR[cls];
                      return (
                        <div style={{
                          fontSize: 7, color: '#EF535077',
                          wordBreak: 'break-word', lineHeight: 1.5,
                          borderTop: '1px solid #EF535022', paddingTop: 3, marginTop: 2,
                        }}>
                          <span style={{
                            display: 'inline-block', marginRight: 5, marginBottom: 2,
                            color: clsColor, background: clsColor + '18',
                            border: `1px solid ${clsColor}44`,
                            borderRadius: 3, padding: '0 4px', fontSize: 6.5, fontFamily: "'JetBrains Mono', monospace",
                          }}>{ERROR_CLASS_LABEL[cls]}</span>
                          <span style={{ color: '#EF5350aa' }}>{task.error.slice(0, 150)}</span>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })}
          {tasks.length === 0 && (
            <div style={{ color: '#5a6a7a', fontSize: 8, textAlign: 'center', marginTop: 20 }}>태스크 없음</div>
          )}
        </div>
        </></SectionBody>
      </div>

      {/* ── 프로젝트 현황 ── */}
      {projects.length > 0 && (
        <div style={{ padding: '8px 12px', borderTop: '1px solid #12122a', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('projects') ? 0 : 5, gap: 6 }}>
            <SectionToggle
              collapsed={collapsedSections.has('projects')}
              onToggle={() => toggleSection('projects')}
              label={`프로젝트 현황 섹션 ${collapsedSections.has('projects') ? '펼치기' : '접기'}`}
            >
              <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
                PROJECTS <span style={{ color: '#6a7a8a' }}>({projects.length})</span>
              </span>
            </SectionToggle>
            {(() => {
              const running = projects.filter(p => p.running > 0).length;
              if (!running) return null;
              return (
                <span style={{ fontSize: 7, color: '#29B6F6', background: '#29B6F612', border: '1px solid #29B6F622', borderRadius: 3, padding: '0 4px' }}>
                  ▶ {running}진행
                </span>
              );
            })()}
          </div>
          <SectionBody collapsed={collapsedSections.has('projects')}><>{/* 라이브 활동 요약 (현재 작업 중인 세션) */}
          {Object.keys(liveActivities).length > 0 && (
            <div style={{ marginBottom: 6 }}>
              {Object.entries(liveActivities).slice(0, 4).map(([session, acts]) => {
                const act = acts[0];
                if (!act) return null;
                const iconMap: Record<string, string> = { reading: '📖', writing: '✍', editing: '✏', executing: '⚡', scanning: '🔍', searching: '🔍', fetching: '🌐' };
                const icon = Object.entries(iconMap).find(([k]) => act.action.startsWith(k))?.[1] ?? '⚙';
                const shortSession = session.replace(/^.+?(?=claude-)/, '').slice(0, 14) || session.slice(0, 14);
                const fname = act.file ? act.file.split('/').pop() ?? act.file : '';
                return (
                  <div key={session} style={{
                    display: 'flex', alignItems: 'center', gap: 4,
                    padding: '2px 5px', marginBottom: 2, borderRadius: 3,
                    background: '#051830', border: '1px solid #29B6F622', fontSize: 7,
                  }}>
                    <span>{icon}</span>
                    <span style={{ color: '#29B6F6aa', flexShrink: 0, maxWidth: 55, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shortSession}</span>
                    <span style={{ color: '#6a7a8a', flexShrink: 0 }}>{act.action.replace(':done','')}</span>
                    {fname && <span style={{ color: '#5a7a8a', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={act.file}>{fname}</span>}
                    {act.project && <span style={{ color: '#FFB74D88', flexShrink: 0, fontSize: 6.5 }}>{act.project}</span>}
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ overflowY: 'auto', maxHeight: 200 }}>
            {projects.map((p, pi) => {
              const total = p.total || 1;
              const donePct    = Math.round((p.done / total) * 100);
              const runPct     = Math.round((p.running / total) * 100);
              const failPct    = Math.round((p.fail / total) * 100);
              const pendingPct = Math.max(0, 100 - donePct - runPct - failPct);
              const hasActivity = Object.values(liveActivities).some(acts =>
                acts.some(a => a.project === p.name)
              );
              return (
                <div key={`${p.name}-${pi}`} style={{
                  padding: '5px 6px', marginBottom: 4, borderRadius: 4,
                  background: hasActivity ? '#051830' : '#080814',
                  border: `1px solid ${hasActivity ? '#29B6F633' : '#12122a'}`,
                  transition: 'border-color 0.3s',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                    {hasActivity && <span style={{ color: '#29B6F6', fontSize: 6, animation: 'none' }}>●</span>}
                    <span style={{
                      fontSize: 7.5, color: hasActivity ? '#29B6F6' : '#778899',
                      fontWeight: hasActivity ? 700 : 400,
                      flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
                    }} title={p.name}>{p.name}</span>
                    {p.successPct != null && (
                      <span style={{ fontSize: 6.5, color: p.successPct >= 80 ? '#66BB6A' : p.successPct >= 50 ? '#FFB74D' : '#EF5350', flexShrink: 0 }}>
                        {p.successPct}%
                      </span>
                    )}
                    <span style={{ fontSize: 6, color: '#5a6a7a', flexShrink: 0 }}>{relativeTime(p.lastAt)}</span>
                  </div>
                  {/* 상태바 */}
                  <div style={{ height: 4, borderRadius: 2, overflow: 'hidden', background: '#0d0d1e', display: 'flex', marginBottom: 3 }}>
                    {donePct    > 0 && <div style={{ width: `${donePct}%`,    background: '#66BB6A', transition: 'width 0.5s' }} />}
                    {runPct     > 0 && <div style={{ width: `${runPct}%`,     background: '#29B6F6', transition: 'width 0.5s' }} />}
                    {failPct    > 0 && <div style={{ width: `${failPct}%`,    background: '#EF5350', transition: 'width 0.5s' }} />}
                    {pendingPct > 0 && <div style={{ width: `${pendingPct}%`, background: '#2a2a3a', transition: 'width 0.5s' }} />}
                  </div>
                  <div style={{ display: 'flex', gap: 5, fontSize: 6.5 }}>
                    {p.done    > 0 && <span style={{ color: '#66BB6A88' }}>✓{p.done}</span>}
                    {p.running > 0 && <span style={{ color: '#29B6F6' }}>▶{p.running}</span>}
                    {p.pending > 0 && <span style={{ color: '#FFB74D88' }}>⏳{p.pending}</span>}
                    {p.fail    > 0 && <span style={{ color: '#EF535088' }}>✗{p.fail}</span>}
                    {p.agents.length > 0 && (
                      <span style={{ color: '#6a88aa', marginLeft: 'auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 80 }}>
                        {p.agents.slice(0, 3).join(', ')}{p.agents.length > 3 ? `+${p.agents.length - 3}` : ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </></SectionBody>
        </div>
      )}

      {/* ── 세션 목록 ── */}
      {(() => {
        const humanSessions = sessions.filter(s => !s.isNco);
        const ncoSessions = sessions.filter(s => s.isNco);
        // inter-session 연결된 피어 집합 (isMessages에서 추출)
        const isConnected = new Set(isMessages.map(m => m.from));
        // 호스트 우선순위: local(nova-macstudio) → 원격 알파벳순 → nco 마지막
        const HOST_ORDER = ['nova-macstudio', 'snt', 'subnote', 'kangnote', 'cli'];
        const sortedSessions = [...sessions].sort((a, b) => {
          const ah = (a.host ?? '').toLowerCase(), bh = (b.host ?? '').toLowerCase();
          const ai = HOST_ORDER.indexOf(ah) === -1 ? 99 : HOST_ORDER.indexOf(ah);
          const bi = HOST_ORDER.indexOf(bh) === -1 ? 99 : HOST_ORDER.indexOf(bh);
          if (ai !== bi) return ai - bi;
          const aNco = a.isNco ? 1 : 0, bNco = b.isNco ? 1 : 0;
          if (aNco !== bNco) return aNco - bNco;
          return (a.name ?? '').localeCompare(b.name ?? '');
        });
        return (
          <div style={{ padding: '8px 12px', borderTop: '1px solid #12122a', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('sessions') ? 0 : 5, gap: 6 }}>
              <SectionToggle
                collapsed={collapsedSections.has('sessions')}
                onToggle={() => toggleSection('sessions')}
                label={`세션 목록 섹션 ${collapsedSections.has('sessions') ? '펼치기' : '접기'}`}
              >
                <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
                  SESSIONS <span style={{ color: '#6a7a8a' }}>({sessions.length})</span>
                </span>
              </SectionToggle>
              {humanSessions.length > 0 && (
                <span style={{ fontSize: 7, color: '#66BB6A88', background: '#66BB6A12', border: '1px solid #66BB6A22', borderRadius: 3, padding: '0 4px' }}>
                  👤{humanSessions.length}
                </span>
              )}
              {ncoSessions.length > 0 && (
                <span style={{ fontSize: 7, color: '#29B6F688', background: '#29B6F612', border: '1px solid #29B6F622', borderRadius: 3, padding: '0 4px' }}>
                  🤖{ncoSessions.length}
                </span>
              )}
            </div>
            <SectionBody collapsed={collapsedSections.has('sessions')}><div style={{ overflowY: 'auto', maxHeight: 110 }}>
              {sortedSessions.slice(0, 12).map(s => {
                const isNco = s.isNco;
                const dotColor = isNco ? '#29B6F6' : '#66BB6A';
                const cwdShort = s.cwd ? s.cwd.split('/').filter(Boolean).pop() ?? s.cwd : '';
                // inter-session 연결 여부 (피어 이름이 세션 이름과 매칭)
                const sName = s.name ?? s.id ?? '';
                const isISConn = isConnected.has(sName) || [...isConnected].some(p => sName.includes(p) || p.includes(sName));
                // 호스트 배지 — 원격 세션(host != null)에 표시, 색상은 호스트명 해시
                const hostBadge = s.host && s.host !== 'cli' ? s.host : null;
                const HOST_COLORS: Record<string, string> = {
                  kangnote: '#FF8A65', snt: '#CE93D8', subnote: '#80DEEA',
                  'nova-macstudio': '#66BB6A',
                };
                const hostColor = hostBadge ? (HOST_COLORS[hostBadge] ?? '#8899aa') : null;
                return (
                  <div key={s.id} style={{
                    fontSize: 8, color: isNco ? '#29B6F6bb' : '#7a9aaa',
                    padding: '2px 0', display: 'flex', alignItems: 'center', gap: 5,
                    borderBottom: '1px solid #0d0d20',
                  }}>
                    <span style={{
                      width: 5, height: 5, borderRadius: isNco ? 1 : '50%',
                      background: dotColor, display: 'inline-block', flexShrink: 0,
                      boxShadow: `0 0 4px ${dotColor}66`,
                    }} />
                    {hostBadge && (
                      <span style={{
                        fontSize: 6, color: hostColor + 'cc',
                        background: hostColor + '18', border: `1px solid ${hostColor}33`,
                        borderRadius: 2, padding: '0 3px', flexShrink: 0,
                        letterSpacing: 0.3,
                      }} title={`host: ${hostBadge}`}>
                        {hostBadge.slice(0, 5)}
                      </span>
                    )}
                    <span style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}
                      title={`${s.name} — ${s.cwd}`}>
                      {s.name}
                    </span>
                    {isISConn && (
                      <span style={{ fontSize: 6, color: '#26C6DA99', background: '#26C6DA12', border: '1px solid #26C6DA22', borderRadius: 2, padding: '0 2px', flexShrink: 0 }} title="inter-session 연결됨">IS</span>
                    )}
                    {cwdShort && (
                      <span style={{ color: '#6a8a9a', fontSize: 7, flexShrink: 0, maxWidth: 50, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}
                        title={s.cwd}>
                        {cwdShort}
                      </span>
                    )}
                    <span style={{ color: '#6a7a8a', fontSize: 7, flexShrink: 0 }}>{s.connectedSince}</span>
                  </div>
                );
              })}
              {sessions.length === 0 && <div style={{ fontSize: 8, color: '#5a6a7a' }}>세션 없음</div>}
            </div></SectionBody>
          </div>
        );
      })()}

      {/* ── Fleet 피어 상태 피드 ── */}
      {isMessages.length > 0 && (() => {
        // 피어별 최신 status/answer/done 메시지 집계
        const peerLatest = new Map<string, { text: string; ts: string; isStatus: boolean }>();
        for (const m of isMessages) {
          const t = m.text ?? '';
          const isStatus = /^(status:|answer:|done:)/i.test(t);
          const existing = peerLatest.get(m.from);
          if (!existing || m.ts > existing.ts) {
            peerLatest.set(m.from, { text: t, ts: m.ts, isStatus });
          }
        }
        // working 에이전트 키워드 파싱
        const extractWorking = (text: string): string[] => {
          // working=, working:, task=, task: 모두 감지
          const m = text.match(/(?:working|task)[=:\s(（]+([^|)\n,\s][^|)\n]*)/i);
          if (!m) return [];
          const val = m[1].trim();
          // "idle", "no-active", "none" 등 대기 상태 키워드 제외
          if (/^(idle|no-?active|none|ok|all-?ok|healthy)$/i.test(val)) return [];
          return val.split(/[,、，]/).map(s => s.trim()).filter(Boolean).slice(0, 5);
        };
        // 메시지 타입 분류
        const getMsgType = (text: string): { type: string; color: string } => {
          if (/^question:/i.test(text)) return { type: '?', color: '#FFB74D' };
          if (/^answer:/i.test(text))   return { type: '✓', color: '#66BB6A' };
          if (/^done:/i.test(text))     return { type: '■', color: '#66BB6A' };
          if (/^status:/i.test(text))   return { type: '◉', color: '#29B6F6' };
          return { type: '·', color: '#5a6a7a' };
        };
        const peers = [...peerLatest.entries()]
          .filter(([from]) => !from.startsWith('nco-'))
          .sort(([, a], [, b]) => (b.ts > a.ts ? 1 : -1)); // 최신 활동 순 정렬
        // 최근 IS 메시지 (시간순, DM/broadcast 구분)
        const recentMsgs = [...isMessages]
          .sort((a, b) => (b.ts > a.ts ? 1 : -1))
          .slice(0, 8);
        return (
          <div style={{ padding: '8px 12px', borderTop: '1px solid #12122a', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: collapsedSections.has('fleet-feed') ? 0 : 5 }}>
              <SectionToggle
                collapsed={collapsedSections.has('fleet-feed')}
                onToggle={() => toggleSection('fleet-feed')}
                label={`플릿 상태 섹션 ${collapsedSections.has('fleet-feed') ? '펼치기' : '접기'}`}
              >
                <span style={{ color: '#5a6a7a', fontSize: 8, letterSpacing: 1.5 }}>
                  FLEET STATUS <span style={{ color: '#6a7a8a' }}>({peers.length}개 피어)</span>
                </span>
              </SectionToggle>
              {peers.filter(([,i]) => extractWorking(i.text).length > 0).length > 0 && (
                <span style={{ fontSize: 6.5, color: '#29B6F6', background: '#29B6F614', border: '1px solid #29B6F630', borderRadius: 3, padding: '0 4px' }}>
                  ▶ {peers.filter(([,i]) => extractWorking(i.text).length > 0).length}작업중
                </span>
              )}
            </div>
            <SectionBody collapsed={collapsedSections.has('fleet-feed')}><><div style={{ overflowY: 'auto', maxHeight: 160 }}>
              {peers.map(([from, info]) => {
                const working = extractWorking(info.text);
                const hasError = /error|openclaw|failed/i.test(info.text);
                const isWorking = working.length > 0;
                const dotColor = hasError ? '#EF5350' : isWorking ? '#29B6F6' : '#66BB6A';
                const timeStr = relativeTime(info.ts);
                // nco agent count
                const agentMatch = info.text.match(/(\d+)\s*(agents?|providers?|에이전트)/i);
                const agentCount = agentMatch ? agentMatch[1] : null;
                return (
                  <div key={from} style={{
                    padding: '4px 5px', marginBottom: 3, borderRadius: 4,
                    background: '#08081a', border: `1px solid ${dotColor}22`,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: working.length ? 2 : 0 }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', background: dotColor, flexShrink: 0, boxShadow: `0 0 4px ${dotColor}88` }} />
                      <span style={{ fontSize: 7.5, color: dotColor + 'cc', fontWeight: 600, flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                        {from}
                      </span>
                      {agentCount && (
                        <span style={{ fontSize: 6.5, color: '#29B6F688', background: '#29B6F612', borderRadius: 3, padding: '0 3px' }}>
                          🤖{agentCount}
                        </span>
                      )}
                      <span style={{ fontSize: 6.5, color: '#5a6a7a', flexShrink: 0 }}>{timeStr}</span>
                    </div>
                    {working.length > 0 && (
                      <div style={{ paddingLeft: 9, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                        {working.map(w => (
                          <span key={w} style={{
                            fontSize: 6.5, color: '#29B6F6', background: '#29B6F614',
                            border: '1px solid #29B6F630', borderRadius: 3, padding: '0 3px',
                          }}>▶ {w}</span>
                        ))}
                      </div>
                    )}
                    {!working.length && (() => {
                      const raw = info.text.replace(/^(status:|answer:|done:)\s*/i, '').trim();
                      // fleet-sync 파이프 구분 컴포넌트 배지 파싱 (claude-2 제안 #3: fleet-sync 히스토리)
                      // 형식: "key=value|key=value|..." 또는 "host=X ts=Y config=Z|..."
                      const fleetSyncComponents = (() => {
                        const pairs = raw.split(/[|\s]+/).filter(s => s.includes('='));
                        const KNOWN_KEYS = ['config', 'apply', 'brain', 'providers', 'nco', 'inter-session'];
                        const found: Array<{ key: string; val: string }> = [];
                        for (const p of pairs) {
                          const eq = p.indexOf('=');
                          if (eq < 0) continue;
                          const k = p.slice(0, eq).toLowerCase();
                          const v = p.slice(eq + 1);
                          if (KNOWN_KEYS.includes(k)) found.push({ key: k, val: v });
                        }
                        return found;
                      })();
                      if (fleetSyncComponents.length >= 2) {
                        // fleet-sync 포맷 감지 → 컴포넌트별 미니 배지
                        const STATUS_ABBR: Record<string, string> = {
                          'config': 'CFG', 'apply': 'APL', 'brain': 'BRN',
                          'providers': 'PRV', 'nco': 'NCO', 'inter-session': 'IS',
                        };
                        const isOk = (v: string) => /^(ok|up-to-date|healthy|all-ok)$/i.test(v);
                        return (
                          <div style={{ paddingLeft: 9, display: 'flex', flexWrap: 'wrap', gap: 2, marginTop: 1 }}>
                            {fleetSyncComponents.map(({ key, val }) => {
                              const ok = isOk(val);
                              const abbr = STATUS_ABBR[key] ?? key.slice(0, 3).toUpperCase();
                              return (
                                <span key={key} title={`${key}=${val}`} style={{
                                  fontSize: 5.5, padding: '0 3px', borderRadius: 2,
                                  background: ok ? '#66BB6A11' : '#EF535011',
                                  border: `1px solid ${ok ? '#66BB6A33' : '#EF535033'}`,
                                  color: ok ? '#66BB6Aaa' : '#EF5350aa',
                                }}>
                                  {abbr}
                                </span>
                              );
                            })}
                          </div>
                        );
                      }
                      // JSON payload 감지 → 요약 표시
                      // "N providers all-ok" / "N providers working=M" 구조화 파싱
                      const providerStatusMatch = raw.match(/(\d+)\s+providers?\s+([\w-]+(?:\s+working=\d+)?)/i);
                      if (providerStatusMatch) {
                        const pCount = parseInt(providerStatusMatch[1], 10);
                        const pStatus = providerStatusMatch[2].trim();
                        const wMatch = raw.match(/working=(\d+)/i);
                        const wCount = wMatch ? parseInt(wMatch[1], 10) : 0;
                        const ncoMatch = raw.match(/nco=([\w-]+)/i);
                        const ncoStatus = ncoMatch ? ncoMatch[1] : null;
                        const isAllOk = /all-?ok/i.test(pStatus);
                        return (
                          <div style={{ paddingLeft: 9, display: 'flex', alignItems: 'center', gap: 3, marginTop: 1, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 6.5, color: '#29B6F6bb', background: '#29B6F610', border: '1px solid #29B6F625', borderRadius: 3, padding: '0 4px' }}>
                              🤖 {pCount}
                            </span>
                            {wCount > 0 ? (
                              <span style={{ fontSize: 6, color: '#29B6F6', background: '#29B6F614', borderRadius: 3, padding: '0 3px' }}>▶{wCount}작업중</span>
                            ) : (
                              <span style={{ fontSize: 6, color: isAllOk ? '#66BB6Aaa' : '#FFB74Daa', background: isAllOk ? '#66BB6A0e' : '#FFB74D0e', borderRadius: 3, padding: '0 3px' }}>
                                {isAllOk ? 'all-ok' : pStatus}
                              </span>
                            )}
                            {ncoStatus && (
                              <span style={{ fontSize: 6, color: ncoStatus === 'healthy' ? '#66BB6Aaa' : '#EF5350aa', background: '#0e0e1a', borderRadius: 3, padding: '0 3px', border: '1px solid #ffffff0e' }}>
                                NCO:{ncoStatus}
                              </span>
                            )}
                          </div>
                        );
                      }
                      let summary = raw;
                      if (raw.startsWith('{') || raw.startsWith('[')) {
                        try {
                          const parsed = JSON.parse(raw);
                          if (parsed?.agents) {
                            const total = parsed.agents.length;
                            const wk = parsed.agents.filter((a: any) => a.status === 'working').length;
                            const err = parsed.agents.filter((a: any) => a.status === 'error').length;
                            summary = `${total}개 에이전트` + (wk ? ` · ▶ ${wk}작업중` : ' · 대기') + (err ? ` · ✗${err}오류` : '');
                          } else if (parsed?.host) {
                            summary = `host: ${parsed.host}`;
                          }
                        } catch { summary = raw.slice(0, 80); }
                      } else if (/providers=all-ok/i.test(raw)) {
                        summary = '모든 프로바이더 정상';
                      } else if (/providers=\[([^\]]+)\]/.test(raw)) {
                        const m = raw.match(/providers=\[([^\]]+)\]/);
                        const count = m ? m[1].split(',').length : 0;
                        summary = `프로바이더 ${count}개 온라인`;
                      }
                      return (
                        <div style={{ paddingLeft: 9, color: '#5a6a7a', fontSize: 6.5, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                          {summary.slice(0, 80)}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>

            {/* IS 메시지 로그 (최근 8건 시간순) */}
            <div style={{ marginTop: 8 }}>
              <div style={{ color: '#4a5a6a', fontSize: 7, letterSpacing: 1, marginBottom: 4 }}>
                IS LOG <span style={{ color: '#3a4a5a' }}>최근 {recentMsgs.length}건</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {recentMsgs.map(msg => {
                  const { type: msgType, color: msgColor } = getMsgType(msg.text ?? '');
                  const body = (msg.text ?? '').replace(/^(question:|answer:|done:|status:)\s*/i, '').trim();
                  const isDirect = msg.to && msg.to !== 'broadcast' && msg.to !== '';
                  const tsLabel = (() => {
                    try {
                      const ts = msg.ts.includes('T') ? msg.ts : msg.ts.replace(' ', 'T') + 'Z';
                      return new Date(ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
                    } catch { return ''; }
                  })();
                  return (
                    <div key={msg.id} style={{
                      display: 'flex', gap: 4, alignItems: 'flex-start',
                      padding: '2px 4px', borderRadius: 3,
                      background: msgType === '?' ? '#1a1200' : '#06060e',
                      border: `1px solid ${msgColor}18`,
                    }}>
                      <span style={{ color: msgColor, fontSize: 7, flexShrink: 0, marginTop: 1 }}>{msgType}</span>
                      <span style={{ color: '#5a7a8a', fontSize: 6.5, flexShrink: 0, minWidth: 60, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {/* 예: kangnote-claude-1 → kan·1, nova-macstudio-claude-2 → nm·2, snt-claude-1 → snt·1 */}
                        {(() => {
                          const m = msg.from.match(/^(.+?)-claude-(\d+(-\d+)?)$/);
                          if (!m) return msg.from.slice(0, 10);
                          const parts = m[1].split('-');
                          const host = parts.length === 1 ? m[1].slice(0, 3) : parts.map(s => s[0]).join('');
                          return `${host}·${m[2]}`;
                        })()}
                      </span>
                      {isDirect && (
                        <span style={{ color: '#FF8A6555', fontSize: 6, flexShrink: 0 }}>→{(msg.to ?? '').slice(0, 8)}</span>
                      )}
                      <span style={{ color: '#6a7a8a', fontSize: 6.5, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {body.replace(/\s+/g, ' ').slice(0, 60)}
                      </span>
                      <span style={{ color: '#3a4a5a', fontSize: 6, flexShrink: 0 }}>{tsLabel}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </></SectionBody>
          </div>
        );
      })()}

      {/* ── REMOTE FLEET (모든 PC 프로바이더) ── */}
      {fleetData && fleetData.hosts.length > 0 && (() => {
        const totalAgents = fleetData.hosts.reduce((s, h) => s + h.agents.length, 0);
        const workingTotal = fleetData.hosts.reduce((s, h) => s + h.agents.filter(a => a.status === 'working').length, 0);
        return (
          <div style={{ marginTop: 8 }}>
            <div style={{
              fontSize: 7.5, fontWeight: 700, color: '#5a6a7a', letterSpacing: '0.08em',
              textTransform: 'uppercase', marginBottom: collapsedSections.has('remote-fleet') ? 0 : 4, display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <SectionToggle
                collapsed={collapsedSections.has('remote-fleet')}
                onToggle={() => toggleSection('remote-fleet')}
                label={`리모트 플릿 섹션 ${collapsedSections.has('remote-fleet') ? '펼치기' : '접기'}`}
                arrowSize={7}
                style={{ flex: '0 0 auto', fontSize: 7.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', gap: 6 }}
              >
                REMOTE FLEET
              </SectionToggle>
              <span style={{ fontSize: 6.5, color: '#29B6F6', background: '#29B6F614', borderRadius: 3, padding: '0 4px' }}>
                {fleetData.hosts.length}PC · {totalAgents}에이전트
              </span>
              {workingTotal > 0 && (
                <span style={{ fontSize: 6.5, color: '#FFB74D', background: '#FFB74D14', borderRadius: 3, padding: '0 4px' }}>
                  ▶ {workingTotal}작업중
                </span>
              )}
              <button
                onClick={() => fetch('/api/fleet/refresh', { method: 'POST' })}
                style={{
                  marginLeft: 'auto', background: 'transparent', border: '1px solid #1a1a3e',
                  color: '#5a6a7a', borderRadius: 3, padding: '0 5px', fontSize: 6.5,
                  cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace",
                }}
                title="원격 PC에 fleet-status-request 브로드캐스트"
              >↺</button>
            </div>
            <SectionBody collapsed={collapsedSections.has('remote-fleet')}><>{/* ── 호스트별 요약 테이블 (nova-macstudio-claude-2 제안) ── */}
            <div style={{
              background: '#06060e', border: '1px solid #12122a', borderRadius: 4,
              marginBottom: 6, overflow: 'hidden',
            }}>
              <div style={{
                display: 'grid', gridTemplateColumns: '80px 1fr 1fr 1fr 1fr',
                padding: '3px 6px', borderBottom: '1px solid #0c0c1a',
                fontSize: 6, color: '#5a6a7a', fontFamily: "'JetBrains Mono', monospace",
                letterSpacing: 0.5,
              }}>
                <span>HOST</span><span style={{ textAlign: 'center' }}>IDLE</span>
                <span style={{ textAlign: 'center', color: '#29B6F666' }}>WORK</span>
                <span style={{ textAlign: 'center', color: '#EF535066' }}>ERR</span>
                <span style={{ textAlign: 'right' }}>TOTAL</span>
              </div>
              {fleetData.hosts.map(h => {
                const idle = h.agents.filter(a => a.status === 'idle').length;
                const work = h.agents.filter(a => a.status === 'working').length;
                const err  = h.agents.filter(a => a.status === 'error').length;
                return (
                  <div key={`tbl-${h.host}`} style={{
                    display: 'grid', gridTemplateColumns: '80px 1fr 1fr 1fr 1fr',
                    padding: '3px 6px', borderBottom: '1px solid #0a0a16',
                    fontSize: 7, fontFamily: "'JetBrains Mono', monospace",
                  }}>
                    <span style={{ color: '#26C6DA99', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {h.host}
                    </span>
                    <span style={{ textAlign: 'center', color: '#66BB6A88' }}>{idle || '-'}</span>
                    <span style={{ textAlign: 'center', color: work > 0 ? '#29B6F6' : '#1e2a3a' }}>{work || '-'}</span>
                    <span style={{ textAlign: 'center', color: err > 0 ? '#EF5350' : '#1e2a3a' }}>{err || '-'}</span>
                    <span style={{ textAlign: 'right', color: '#5a6a7a' }}>{h.agents.length}</span>
                  </div>
                );
              })}
            </div>

            {fleetData.hosts.map(host => {
              const working = host.agents.filter(a => a.status === 'working');
              const errors  = host.agents.filter(a => a.status === 'error');
              const hostLabel = host.host.charAt(0).toUpperCase() + host.host.slice(1);
              const tsStr = host.ts
                ? new Date(host.ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
                : '';
              return (
                <div key={host.host} style={{
                  background: '#0a0a14', border: '1px solid #12122a',
                  borderRadius: 5, padding: '5px 7px', marginBottom: 5,
                }}>
                  {/* 호스트 헤더 */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                    <span style={{ fontSize: 7.5, fontWeight: 700, color: '#8898aa', fontFamily: "'JetBrains Mono', monospace" }}>
                      🖥 {hostLabel}
                    </span>
                    <span style={{ fontSize: 6, color: '#29B6F677', background: '#29B6F610', borderRadius: 3, padding: '0 3px' }}>
                      {host.agents.length}개
                    </span>
                    {working.length > 0 && (
                      <span style={{ fontSize: 6, color: '#FFB74D', background: '#FFB74D12', borderRadius: 3, padding: '0 3px' }}>
                        ▶ {working.length}
                      </span>
                    )}
                    {errors.length > 0 && (
                      <span style={{ fontSize: 6, color: '#EF5350', background: '#EF535012', borderRadius: 3, padding: '0 3px' }}>
                        ✗ {errors.length}
                      </span>
                    )}
                    {tsStr && <span style={{ marginLeft: 'auto', fontSize: 6, color: '#5a6a7a' }}>{tsStr}</span>}
                  </div>
                  {/* 에이전트 그리드 */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                    {host.agents.map(agent => {
                      const sColor = agent.status === 'working' ? '#29B6F6'
                                   : agent.status === 'error'   ? '#EF5350'
                                   : agent.status === 'offline' ? '#37474F' : '#66BB6A';
                      return (
                        <div key={agent.id} title={agent.currentTask ?? agent.status} style={{
                          display: 'flex', alignItems: 'center', gap: 3,
                          background: sColor + '12', border: `1px solid ${sColor}30`,
                          borderRadius: 4, padding: '2px 5px',
                        }}>
                          <div style={{
                            width: 5, height: 5, borderRadius: '50%', background: sColor, flexShrink: 0,
                            boxShadow: agent.status === 'working' ? `0 0 4px ${sColor}` : 'none',
                          }} />
                          <span style={{ fontSize: 6.5, color: sColor + 'cc', fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'nowrap' }}>
                            {((agent.name ?? agent.id) || '').length > 10 ? (agent.name ?? agent.id ?? '').slice(0, 10) : (agent.name ?? agent.id ?? '')}
                          </span>
                          {agent.currentTask && (
                            <span style={{ fontSize: 5.5, color: sColor + '77', maxWidth: 60, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {agent.currentTask.slice(0, 20)}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </></SectionBody>
          </div>
        );
      })()}
      </div>{/* scale inner 끝 */}
      </div>{/* scale outer 끝 */}
    </div>
  );
}

// 태스크 행 컴포넌트
function TaskRow({ task, color }: { task: TaskEntry; color: string }) {
  return (
    <div style={{
      padding: '3px 6px', marginBottom: 2,
      background: color + '08', borderLeft: `2px solid ${color}44`,
      borderRadius: '0 3px 3px 0', fontSize: 7.5,
      overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
      color: color + 'aa',
    }}>
      {task.prompt?.slice(0, 60)}
    </div>
  );
}
