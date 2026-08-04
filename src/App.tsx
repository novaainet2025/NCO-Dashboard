import { lazy, Suspense, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import './App.css';

import { useNCOGraph, parseNcoTs } from './hooks/useNCOGraph';
import type { FleetHost, FleetAgent } from './hooks/useNCOGraph';
import { PhysicsGraph, type GraphLayoutControls } from './components/canvas/PhysicsGraph';
import type { CollabRealtimeEvent } from './components/panels/CollabPanel';
import { RightPanel } from './components/panels/RightPanel';
import { ToastProvider, useToast } from './components/Toast';
import { ActivityTicker } from './components/panels/ActivityTicker';
import { MacMemoryPanel } from './components/panels/MacMemoryPanel';
import { TeamEditorModal } from './components/modals/TeamEditorModal';
import { OrganizationModal } from './components/modals/OrganizationModal';
import { STATUS_COLOR } from './types';
import { normalizeSessionHostIdentity, selectInferredProviderIds } from './graphHostIdentity';
import { getNcoWebSocketUrl } from './deployment.ts';

// Graph가 운영 콘솔의 첫 화면이다. 업무보고·목표·성과는 명시적으로 이동할 때만 내려받아
// 초기 대시보드의 스크립트/파싱 비용을 늘리지 않는다.
const WorkReportsPage = lazy(() => import('./pages/WorkReportsPage'));
const GoalsPage = lazy(() => import('./pages/GoalsPage'));
const PerformancePage = lazy(() => import('./pages/PerformancePage'));

// 알람 임계값 기본값 + localStorage 키
const ALERT_LS_KEY = 'nco-alert-thresholds';
interface AlertThresholds {
  failedLast24h: number;   // 24h 실패 수 초과 시 경고
  successRateMin: number;  // 성공률 % 미만 시 경고 (0=비활성)
}
const DEFAULT_THRESHOLDS: AlertThresholds = { failedLast24h: 5, successRateMin: 0 };

const STANDARD_PROVIDER_IDS = [
  'claude-code', 'codex', 'opencode', 'cursor-agent', 'copilot',
  'openrouter', 'ollama', 'gemini', 'hermes', 'nvidia', 'higgsfield',
  'agy', 'openclaw',
];
// 그래프는 실시간 흐름뿐 아니라 직전 근무 주기의 통신 흔적도 보여야 한다.
// 패널 메시지 보관분과 달리 2시간만 남기면 잠깐 비활성인 팀의 실제 연결선이 사라진다.
const INTER_SESSION_GRAPH_HISTORY_MS = 24 * 60 * 60 * 1000;
const GRAPH_LAYOUT_CONTROLS_KEY = 'nco-graph-layout-controls';
const GRAPH_DETAIL_MODE_KEY = 'nco-graph-detail-mode';
const GRAPH_HOVER_INSPECTOR_KEY = 'nco-graph-hover-inspector';
const GRAPH_GROUP_ALIGNMENT_KEY = 'nco-graph-group-alignment';
const GRAPH_UI_STATE_VERSION_KEY = 'nco-graph-ui-state-version';
const GRAPH_UI_STATE_VERSION = '3';
// 첫 화면은 전체 흐름을 읽는 compact overview로 시작한다. 필요한 경우 슬라이더로 즉시 확장한다.
const DEFAULT_GRAPH_LAYOUT_CONTROLS: GraphLayoutControls = { spacing: 75, motion: 100, size: 100 };
const GRAPH_OVERLAY_PANELS_KEY = 'nco-graph-overlay-panels';
type GraphOverlayPanels = { hud: boolean; activity: boolean; memory: boolean };
const DEFAULT_GRAPH_OVERLAY_PANELS: GraphOverlayPanels = { hud: false, activity: false, memory: false };

// 이 대시보드가 붙은 NCO 서버의 머신명 — 로컬 프로바이더 12종이 이미 이 머신을 대표하므로
// IS 메시지/fleet push에서 같은 이름의 "원격 호스트"가 파생되면 이중 계상(12+13=25 버그)이 된다.
const LOCAL_HOSTNAME = 'nova-macstudio';

// 에이전트 상태 변화 감시 → Toast 알림
function AgentToastWatcher({ agents, tasks }: { agents: import('./types').AgentEntry[]; tasks: import('./types').TaskEntry[] }) {
  const { toast } = useToast();
  const prevRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const prev = prevRef.current;
    for (const a of agents) {
      const prevStatus = prev.get(a.id);
      if (prevStatus && prevStatus !== a.status) {
        if (a.status === 'error') {
          toast({ type: 'error', message: `${a.name} 오류 발생${a.health?.lastError ? ': ' + a.health.lastError.slice(0, 60) : ''}` });
        } else if (a.status === 'working' && prevStatus !== 'working') {
          toast({ type: 'info', message: `${a.name} 작업 시작${a.currentTask ? ': ' + a.currentTask.slice(0, 40) : ''}`, duration: 3000 });
        }
      }
      prev.set(a.id, a.status);
    }
  }, [agents, toast]);

  // 태스크 실패 감지
  const failRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const t of tasks) {
      if (t.status === 'failed' && !failRef.current.has(t.id)) {
        failRef.current.add(t.id);
        toast({ type: 'error', message: `태스크 실패: ${(t.prompt ?? '').slice(0, 50)}`, duration: 8000 });
      }
    }
    // 오래된 ID 정리 (1000개 초과 시)
    if (failRef.current.size > 1000) failRef.current.clear();
  }, [tasks, toast]);

  return null;
}

function RouteLoadingFallback() {
  return (
    <main className="route-loading-shell" role="status" aria-live="polite" aria-label="화면을 불러오는 중">
      <div className="route-loading-card">
        <span className="route-loading-signal" aria-hidden="true">●</span>
        <span>화면을 불러오는 중</span>
      </div>
    </main>
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const isWorkReports = location.pathname === '/work-reports';
  const isGoals = location.pathname === '/goals';
  const isPerformance = location.pathname === '/performance';

  const {
    graphData, agents, tasks, subagents, invocations, sessions, mlxLatency, heatmap, isMessages, meshSessions,
    fleetData, ncoHealth, connected, dataState, liveActivities, projects, memoryOverview,
    contextNotes, sessionStatusMap, teams, organizations, teamScores,
    organizationScores, refresh, fleetRefresh,
  } = useNCOGraph();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [showOrgModal, setShowOrgModal] = useState(false);
  const [compareNodeId, setCompareNodeId] = useState<string | null>(null);
  const [nowTime, setNowTime] = useState(() => new Date().toLocaleTimeString('ko-KR'));
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fitAllRef = useRef<(() => void) | null>(null);
  const collapseAllGroupsRef = useRef<(() => void) | null>(null);
  const expandAllGroupsRef = useRef<(() => void) | null>(null);
  const [groupLayoutFitRequest, setGroupLayoutFitRequest] = useState(0);
  const layoutFitFrameRef = useRef<number | null>(null);
  const [showAlertSettings, setShowAlertSettings] = useState(false);
  const [panelWidth, setPanelWidth] = useState(() => Math.max(220, Math.min(700, parseInt(localStorage.getItem('nco-panel-width') ?? '300', 10))));
  const graphUiStateNeedsMigrationRef = useRef(
    localStorage.getItem(GRAPH_UI_STATE_VERSION_KEY) !== GRAPH_UI_STATE_VERSION,
  );
  // 좁은 화면에서는 그래프가 먼저 보여야 한다. 데스크톱에서 열린 패널 상태를
  // 그대로 복원하면 첫 진입부터 캔버스가 한 손가락 폭으로 줄어든다.
  const [panelCollapsed, setPanelCollapsed] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches) return true;
    return localStorage.getItem('nco-panel-collapsed') === '1';
  });
  const [panelDragging, setPanelDragging] = useState(false);
  const [collabEvents, setCollabEvents] = useState<CollabRealtimeEvent[]>([]);
  const [graphLayoutControls, setGraphLayoutControls] = useState<GraphLayoutControls>(() => {
    if (graphUiStateNeedsMigrationRef.current) return DEFAULT_GRAPH_LAYOUT_CONTROLS;
    try {
      const stored = JSON.parse(localStorage.getItem(GRAPH_LAYOUT_CONTROLS_KEY) ?? '{}');
      return {
        spacing: Number.isFinite(stored.spacing) ? Math.max(25, Math.min(240, stored.spacing)) : DEFAULT_GRAPH_LAYOUT_CONTROLS.spacing,
        motion: Number.isFinite(stored.motion) ? Math.max(15, Math.min(300, stored.motion)) : DEFAULT_GRAPH_LAYOUT_CONTROLS.motion,
        size: Number.isFinite(stored.size) ? Math.max(60, Math.min(160, stored.size)) : DEFAULT_GRAPH_LAYOUT_CONTROLS.size,
      };
    } catch { return DEFAULT_GRAPH_LAYOUT_CONTROLS; }
  });
  const [showInactiveDetailNodes, setShowInactiveDetailNodes] = useState(
    () => !graphUiStateNeedsMigrationRef.current && localStorage.getItem(GRAPH_DETAIL_MODE_KEY) === '1',
  );
  // 밀집 그래프에서는 포인터가 여러 노드를 연속 통과하므로 호버 정보창은 기본 비활성화한다.
  // 필요한 운영자만 도크에서 켜고, 선택은 세션 간 유지한다.
  const [hoverInspectorEnabled, setHoverInspectorEnabled] = useState(
    () => localStorage.getItem(GRAPH_HOVER_INSPECTOR_KEY) === '1',
  );
  // 자유 물리 배치가 기본이다. 회사별 격자 정렬은 운영자가 명시적으로 켠 경우에만
  // 적용하고, 선택은 새로고침 뒤에도 유지한다.
  const [groupAlignmentEnabled, setGroupAlignmentEnabled] = useState(
    () => localStorage.getItem(GRAPH_GROUP_ALIGNMENT_KEY) === '1',
  );
  const [graphOverlayPanels, setGraphOverlayPanels] = useState<GraphOverlayPanels>(() => {
    if (graphUiStateNeedsMigrationRef.current) return DEFAULT_GRAPH_OVERLAY_PANELS;
    try {
      const stored = JSON.parse(localStorage.getItem(GRAPH_OVERLAY_PANELS_KEY) ?? '{}');
      return {
        hud: stored.hud === true,
        activity: stored.activity === true,
        memory: stored.memory === true,
      };
    } catch { return DEFAULT_GRAPH_OVERLAY_PANELS; }
  });
  const [alertThresholds, setAlertThresholds] = useState<AlertThresholds>(() => {
    try { return { ...DEFAULT_THRESHOLDS, ...JSON.parse(localStorage.getItem(ALERT_LS_KEY) ?? '{}') }; }
    catch { return DEFAULT_THRESHOLDS; }
  });

  useEffect(() => {
    const narrowViewport = window.matchMedia('(max-width: 760px)');
    const collapseForNarrowViewport = (event: MediaQueryListEvent | MediaQueryList) => {
      if (event.matches) setPanelCollapsed(true);
    };
    collapseForNarrowViewport(narrowViewport);
    narrowViewport.addEventListener('change', collapseForNarrowViewport);
    return () => narrowViewport.removeEventListener('change', collapseForNarrowViewport);
  }, []);
  // 임계값 변경 시 localStorage 저장
  const updateThreshold = useCallback((key: keyof AlertThresholds, val: number) => {
    setAlertThresholds(prev => {
      const next = { ...prev, [key]: val };
      try { localStorage.setItem(ALERT_LS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  // 접기/펼치기는 PhysicsGraph의 노드 재구성과 force 재가열을 유발한다. 고정 시간에
  // 부모가 fit하면 아직 이전 bbox를 읽을 수 있으므로, 그래프가 정착 창을 추적하도록 요청 토큰만 넘긴다.
  const fitAfterGroupLayout = useCallback(() => {
    setGroupLayoutFitRequest(previous => previous + 1);
  }, []);

  useEffect(() => () => {
    if (layoutFitFrameRef.current !== null) window.cancelAnimationFrame(layoutFitFrameRef.current);
  }, []);

  useEffect(() => {
    if (!graphUiStateNeedsMigrationRef.current) return;
    graphUiStateNeedsMigrationRef.current = false;
    localStorage.setItem(GRAPH_UI_STATE_VERSION_KEY, GRAPH_UI_STATE_VERSION);
  }, []);

  useEffect(() => {
    localStorage.setItem(GRAPH_LAYOUT_CONTROLS_KEY, JSON.stringify(graphLayoutControls));
  }, [graphLayoutControls]);

  useEffect(() => {
    localStorage.setItem(GRAPH_DETAIL_MODE_KEY, showInactiveDetailNodes ? '1' : '0');
  }, [showInactiveDetailNodes]);

  useEffect(() => {
    localStorage.setItem(GRAPH_HOVER_INSPECTOR_KEY, hoverInspectorEnabled ? '1' : '0');
  }, [hoverInspectorEnabled]);

  useEffect(() => {
    localStorage.setItem(GRAPH_GROUP_ALIGNMENT_KEY, groupAlignmentEnabled ? '1' : '0');
  }, [groupAlignmentEnabled]);

  useEffect(() => {
    localStorage.setItem(GRAPH_OVERLAY_PANELS_KEY, JSON.stringify(graphOverlayPanels));
  }, [graphOverlayPanels]);

  const toggleGraphOverlayPanel = useCallback((panel: keyof GraphOverlayPanels) => {
    setGraphOverlayPanels(previous => ({ ...previous, [panel]: !previous[panel] }));
  }, []);

  const resetGraphView = useCallback(() => {
    setGraphLayoutControls({ ...DEFAULT_GRAPH_LAYOUT_CONTROLS });
    setGraphOverlayPanels({ ...DEFAULT_GRAPH_OVERLAY_PANELS });
    setShowInactiveDetailNodes(false);
    setHoverInspectorEnabled(false);
    setGroupAlignmentEnabled(false);
    localStorage.setItem(GRAPH_UI_STATE_VERSION_KEY, GRAPH_UI_STATE_VERSION);
    fitAfterGroupLayout();
  }, [fitAfterGroupLayout]);

  // Absolute overlays and the right panel alter the usable graph viewport without
  // changing graph topology. Refit after React commits the panels and once more
  // after the 220ms panel-width transition, without rebuilding the simulation.
  useEffect(() => {
    let innerFrame: number | null = null;
    const outerFrame = window.requestAnimationFrame(() => {
      innerFrame = window.requestAnimationFrame(() => fitAllRef.current?.());
    });
    const settleTimer = window.setTimeout(() => fitAllRef.current?.(), 280);
    return () => {
      window.cancelAnimationFrame(outerFrame);
      if (innerFrame !== null) window.cancelAnimationFrame(innerFrame);
      window.clearTimeout(settleTimer);
    };
  }, [graphOverlayPanels, panelCollapsed, showInactiveDetailNodes]);

  const updateGraphLayoutControl = useCallback((key: keyof GraphLayoutControls, value: number) => {
    setGraphLayoutControls(previous => ({ ...previous, [key]: value }));
    // 크기 조절은 현재 물리 상태를 보존한 채 fit의 배율만 즉시 다시 계산한다.
    if (key === 'size') {
      if (layoutFitFrameRef.current !== null) window.cancelAnimationFrame(layoutFitFrameRef.current);
      layoutFitFrameRef.current = window.requestAnimationFrame(() => {
        layoutFitFrameRef.current = null;
        fitAllRef.current?.();
      });
    }
    // 간격 변화 뒤 자동 fit을 실행하면 카메라가 반대로 축소되어 사용자가 체감하는
    // 거리 변화가 상쇄된다. 현재 뷰를 보존하고, 필요할 때만 상단 fit 버튼으로 재정렬한다.
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(new Date().toLocaleTimeString('ko-KR'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      try {
        ws = new WebSocket(getNcoWebSocketUrl());
        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (typeof msg?.type !== 'string') return;
            if (!msg.type.startsWith('discussion:') && !msg.type.startsWith('collab:')) return;
            const nextEvent: CollabRealtimeEvent = {
              type: msg.type,
              id: typeof msg.id === 'string' ? msg.id : undefined,
              sessionId: typeof msg.sessionId === 'string' ? msg.sessionId : undefined,
              topic: typeof msg.topic === 'string' ? msg.topic : undefined,
              title: typeof msg.title === 'string' ? msg.title : undefined,
              round: typeof msg.round === 'number' ? msg.round : undefined,
              totalRounds: typeof msg.totalRounds === 'number' ? msg.totalRounds : undefined,
              agentId: typeof msg.agentId === 'string' ? msg.agentId : undefined,
              participants: Array.isArray(msg.participants) ? msg.participants.filter((value: unknown): value is string => typeof value === 'string') : undefined,
              participantCount: typeof msg.participantCount === 'number' ? msg.participantCount : undefined,
              consensusRate: typeof msg.consensusRate === 'number' ? msg.consensusRate : undefined,
              status: typeof msg.status === 'string' ? msg.status : undefined,
              contributionId: typeof msg.contributionId === 'string' ? msg.contributionId : undefined,
              vote: typeof msg.vote === 'number' ? msg.vote : undefined,
              score: typeof msg.score === 'number' ? msg.score : undefined,
              contentPreview: typeof msg.contentPreview === 'string' ? msg.contentPreview : undefined,
              collaborationType: typeof msg.collaborationType === 'string' ? msg.collaborationType : undefined,
              resultPreview: typeof msg.resultPreview === 'string' ? msg.resultPreview : undefined,
              timestamp: typeof msg.timestamp === 'string' ? msg.timestamp : new Date().toISOString(),
              report: typeof msg.report === 'object' && msg.report !== null ? msg.report : undefined,
            };
            setCollabEvents(prev => [nextEvent, ...prev].slice(0, 60));
          } catch {}
        };
        ws.onclose = () => {
          if (closed) return;
          reconnectTimer = setTimeout(connect, 10000);
        };
        ws.onerror = () => ws?.close();
      } catch {
        if (closed) return;
        reconnectTimer = setTimeout(connect, 10000);
      }
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  // Cmd+K / Ctrl+K → 검색 오버레이
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowSearch(v => !v);
        setSearchQuery('');
      }
      if (e.key === 'Escape') setShowSearch(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (showSearch) setTimeout(() => searchInputRef.current?.focus(), 50);
  }, [showSearch]);

  // 알람 팝오버 외부 클릭 닫기
  useEffect(() => {
    if (!showAlertSettings) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-alert-popover]')) setShowAlertSettings(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [showAlertSettings]);

  // 패널 너비 저장
  useEffect(() => {
    try { localStorage.setItem('nco-panel-width', String(panelWidth)); } catch {}
  }, [panelWidth]);

  // 패널 접힘 상태 저장
  useEffect(() => {
    try { localStorage.setItem('nco-panel-collapsed', panelCollapsed ? '1' : '0'); } catch {}
  }, [panelCollapsed]);

  // 패널 드래그 핸들러
  const onPanelDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = panelWidth;
    setPanelDragging(true);
    const onMove = (me: MouseEvent) => {
      setPanelWidth(Math.max(220, Math.min(700, startW + (startX - me.clientX))));
    };
    const onUp = () => {
      setPanelDragging(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [panelWidth]);

  const onSelect = useCallback((id: string | null) => {
    setSelectedNodeId(id);
  }, []);

  const onCompare = useCallback((id: string | null) => {
    setCompareNodeId(id);
  }, []);

  const updatedAt = graphData.updatedAt
    ? new Date(graphData.updatedAt).toLocaleTimeString('ko-KR')
    : '--';

  const workingCount = useMemo(
    () => agents.filter(a => a.status === 'working').length,
    [agents]
  );

  const runningCount = useMemo(
    () => tasks.filter(t => ['running', 'assigned', 'streaming'].includes(t.status)).length,
    [tasks]
  );

  // 5분 이상 'assigned' 상태로 멈춘 태스크 (stuck tasks)
  const stuckTaskCount = useMemo(() => {
    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    return tasks.filter(t =>
      t.status === 'assigned' &&
      t.created_at &&
      parseNcoTs(t.created_at) < fiveMinAgo
    ).length;
  }, [tasks]);

  // Fleet 건강도 계산
  const healthStats = useMemo(() => {
    const total = agents.length;
    if (total === 0) return { pct: 0, healthy: 0, total: 0, error: 0 };
    const healthy = agents.filter(a => a.status !== 'error' && a.status !== 'offline').length;
    const error   = agents.filter(a => a.status === 'error').length;
    return { pct: Math.round((healthy / total) * 100), healthy, total, error };
  }, [agents]);

  // 검색 결과 필터링
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks.slice(0, 20);
    return tasks.filter(t =>
      t.prompt?.toLowerCase().includes(q) ||
      (t.assigned_to ?? t.provider ?? '').toLowerCase().includes(q) ||
      t.status.includes(q) ||
      t.id.includes(q) ||
      (t.project ?? '').toLowerCase().includes(q)
    ).slice(0, 30);
  }, [searchQuery, tasks]);

  // 에이전트 검색 결과
  const searchAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return agents.filter(a =>
      a.id.toLowerCase().includes(q) ||
      (a.name ?? '').toLowerCase().includes(q) ||
      (a.role ?? '').toLowerCase().includes(q)
    ).slice(0, 5);
  }, [searchQuery, agents]);

  // IS 메시지에서 fleet 호스트 파생 (fleet API 미보고 kangnote/subnote용)
  const augmentedFleetData = useMemo(() => {
    const hostMap = new Map<string, { count: number; workingCount: number }>();
    for (const msg of isMessages) {
      const text = msg.text ?? '';
      const fromHost = msg.from?.match(/^(.+?)-claude-\d+/)?.[1]?.toLowerCase();
      // 로컬 머신 자신의 세션 메시지("N providers" 언급)로 자기 자신을 원격 호스트로 파생하면
      // 로컬 12 + 합성 미러가 같은 hull에 합산되는 이중 계상 발생 → 제외
      if (!fromHost || fromHost === 'nco' || fromHost === LOCAL_HOSTNAME) continue;

      // 패턴 1: "status: <name> <N> providers <status>"
      const m1 = text.match(/^status:\s+\S+\s+(\d+)\s+providers/i);
      if (m1) {
        const count = parseInt(m1[1], 10);
        if (count > 0) {
          const workingM = text.match(/working[=:](\d+)/i);
          const workingCount = workingM ? parseInt(workingM[1], 10) : 0;
          const existing = hostMap.get(fromHost);
          if (!existing || count > existing.count) hostMap.set(fromHost, { count, workingCount });
        }
        continue;
      }

      // 패턴 2: "providers=NCO online(claude-code,codex,...)" (kangnote 형식)
      const m2 = text.match(/providers?[=:]\s*NCO\s+online\(([^)]+)\)/i);
      if (m2) {
        const provList = m2[1].split(',').map(s => s.trim()).filter(Boolean);
        const count = provList.length;
        if (count > 0) {
          const workingM = text.match(/working[=:](\d+)/i);
          const workingCount = workingM ? parseInt(workingM[1], 10) : 0;
          const existing = hostMap.get(fromHost);
          if (!existing || count > existing.count) hostMap.set(fromHost, { count, workingCount });
        }
        continue;
      }

      // 패턴 3: 숫자만 있는 경우 "N providers" 어디서든
      const m3 = text.match(/(\d+)\s+providers?/i);
      if (m3) {
        const count = parseInt(m3[1], 10);
        if (count > 0) {
          const workingM = text.match(/working[=:](\d+)/i);
          const workingCount = workingM ? parseInt(workingM[1], 10) : 0;
          const existing = hostMap.get(fromHost);
          if (!existing || count > existing.count) hostMap.set(fromHost, { count, workingCount });
        }
      }
    }
    const existingHostNames = new Set(fleetData.hosts.map(h => h.host.toLowerCase()));

    // 기존 fleet 호스트 중 유효 agent가 0개인 경우 합성 agent 주입 (kangnote 등)
    const augmentedExisting = fleetData.hosts.map(h => {
      const valid = h.agents.filter(a => !a.id.includes('/') && a.id.length < 50);
      if (valid.length > 0) return h;
      const isInfo = hostMap.get(h.host.toLowerCase());
      const synCount = Math.min(isInfo?.count ?? 9, STANDARD_PROVIDER_IDS.length);
      const synWorking = isInfo?.workingCount ?? 0;
      return {
        ...h,
        agents: STANDARD_PROVIDER_IDS.slice(0, synCount).map((id, i) => ({
          id, name: id,
          status: (i < synWorking ? 'working' : 'idle') as FleetAgent['status'],
          currentTask: null,
        } as FleetAgent)),
      };
    });

    // IS 메시지 기반 신규 호스트 (fleet API 미등록)
    const syntheticHosts: FleetHost[] = [];
    hostMap.forEach(({ count, workingCount }, host) => {
      if (existingHostNames.has(host)) return;
      const clampedCount = Math.min(count, STANDARD_PROVIDER_IDS.length);
      syntheticHosts.push({
        host,
        agents: STANDARD_PROVIDER_IDS.slice(0, clampedCount).map((id, i) => ({
          id, name: id,
          status: (i < workingCount ? 'working' : 'idle') as FleetAgent['status'],
          currentTask: null,
        } as FleetAgent)),
        from: `${host}-is-derived`, ts: new Date().toISOString(),
      });
    });

    const allHosts = [...augmentedExisting, ...syntheticHosts];
    return {
      ...fleetData,
      hosts: allHosts,
      totalAgents: allHosts.reduce((s, h) => s + h.agents.length, 0),
      hostCount: allHosts.length,
    };
  }, [isMessages, fleetData]);

  // Fleet 전체 현황 (로컬 + 원격 합산, augmented 포함)
  const globalFleetStats = useMemo(() => {
    const localTotal = agents.length;
    const localWorking = agents.filter(a => a.status === 'working').length;
    const remoteTotal = augmentedFleetData.hosts.reduce((s, h) => s + h.agents.length, 0);
    const remoteWorking = augmentedFleetData.hosts.reduce((s, h) => s + h.agents.filter(a => a.status === 'working').length, 0);
    return {
      total: localTotal + remoteTotal,
      working: localWorking + remoteWorking,
      hosts: augmentedFleetData.hostCount,
    };
  }, [agents, augmentedFleetData]);

  // 그래프 위 상태 카드용: 실제 API 메시지 수와 최신 통신 시각을 함께 보여준다.
  // 엣지는 24시간 관측 창을 쓰므로, "왜 선이 보이는지"와 "얼마나 오래된 선인지"를 바로 알 수 있다.
  const graphCommunicationStats = useMemo(() => {
    let direct = 0;
    let broadcast = 0;
    let latestTs = 0;
    for (const message of isMessages) {
      const target = message.to?.trim().toLowerCase();
      if (!target || target === 'broadcast' || target === 'all') broadcast += 1;
      else direct += 1;
      latestTs = Math.max(latestTs, parseNcoTs(message.ts));
    }
    return { total: isMessages.length, direct, broadcast, latestTs };
  }, [isMessages]);

  // 알람 임계값 초과 에이전트 목록 (nova-macstudio-claude-2 제안 #1)
  const alertAgents = useMemo(() => {
    return agents.filter(a => {
      const failAlert = alertThresholds.failedLast24h > 0 && (a.failedLast24h ?? 0) >= alertThresholds.failedLast24h;
      const rateAlert = alertThresholds.successRateMin > 0 && (a.taskCount ?? 0) > 0 &&
        (a.successRate ?? 100) < alertThresholds.successRateMin;
      return failAlert || rateAlert;
    });
  }, [agents, alertThresholds]);

  // Working Now 오버레이 — 현재 작업 중인 로컬+원격 에이전트 목록
  const workingNow = useMemo(() => {
    const local = agents
      .filter(a => a.status === 'working')
      .map(a => ({ id: a.id, name: a.name ?? a.id, task: a.currentTask ?? null, host: null as string | null }));
    const remote = augmentedFleetData.hosts.flatMap(h =>
      h.agents
        .filter(a => a.status === 'working')
        .map(a => ({ id: `${h.host}:${a.id}`, name: a.name ?? a.id, task: a.currentTask ?? null, host: h.host }))
    );
    return [...local, ...remote].slice(0, 8); // 최대 8개
  }, [agents, augmentedFleetData]);

  // 업타임 포맷 (초 → "Xh Ym" 또는 "Ym")
  const uptimeLabel = useMemo(() => {
    if (!ncoHealth) return null;
    const s = Math.floor(ncoHealth.uptimeSeconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }, [ncoHealth]);

  // 오늘 태스크 성공률 (로컬 tasks 기반)
  const sessionTaskStats = useMemo(() => {
    const done = tasks.filter(t => t.status === 'completed').length;
    const fail = tasks.filter(t => t.status === 'failed').length;
    const total = done + fail;
    return { done, fail, total, pct: total > 0 ? Math.round((done / total) * 100) : null };
  }, [tasks]);

  const transportStatus = dataState === 'unavailable'
    ? 'NCO 그래프 응답 지연 — 재시도 중'
    : connected
      ? 'WebSocket 연결'
      : '폴링 모드';

  // Fleet 건강도 스파크라인 히스토리 (최대 30개 샘플)
  const healthHistRef = useRef<number[]>([]);
  const [healthHist, setHealthHist] = useState<number[]>([]);
  useEffect(() => {
    if (healthStats.total === 0) return;
    healthHistRef.current = [...healthHistRef.current, healthStats.pct].slice(-30);
    setHealthHist([...healthHistRef.current]);
  }, [healthStats.pct, healthStats.total]);

  const localHost = graphData.nodes.find(n => n.type === 'nco-session')?.data?.host as string ?? 'nco';

  // 원격 Fleet 노드 합성 — fleetData.hosts → 그래프 노드+엣지
  const mergedGraphData = useMemo(() => {
    if (!graphData.nodes.length) return graphData;

    // ── 로컬 호스트명 탐지 ────────────────────────────────
    // 두 가지 fleet 호스트 집합을 분리:
    // 1. allFleetHostNames: 세션 host 귀속 판정용 (세션명 패턴 제외, agent 유무 무관)
    //    - session:subnote-* 노드의 host='subnote'를 로컬로 잘못 귀속시키지 않기 위해
    // 2. validFleetHostList: 실제 fleet agent 노드 생성용 (유효 agent 있는 호스트만)
    const allFleetHostNames = new Set(
      augmentedFleetData.hosts
        .filter(h => !/claude-\d/.test(h.host))  // 세션명 패턴 제외
        .map(h => h.host.toLowerCase())
    );
    const validFleetHostList = augmentedFleetData.hosts.filter(h =>
      !/claude-\d/.test(h.host) &&
      // 로컬 머신 자신이 fleet 보고(self-push/IS 파생)에 섞여 들어와도 미러 노드를 만들지 않음
      // — 로컬 provider 12종이 이미 이 머신을 대표 (이중 계상 방지)
      h.host.toLowerCase() !== LOCAL_HOSTNAME &&
      h.agents.filter(a => !a.id.includes('/') && a.id.length < 50).length > 0
    );
    // session host 귀속 판정에는 allFleetHostNames 사용
    const fleetHostNames = allFleetHostNames;

    // 로컬 호스트명: NCO API가 실행 중인 머신 = 이 대시보드가 접속한 머신
    // provider 노드의 host가 비어있음 → 모두 로컬 프로바이더
    const localHostname = LOCAL_HOSTNAME;

    // ── 기본 노드 조정 ────────────────────────────────────
    // - 로컬 provider: host → localHostname
    // - 로컬 session(non-fleet): host 유지
    // - 원격 session(in fleet): 나중에 위치 재조정
    const localHostnamePrefix = `${localHostname.toLowerCase()}-`;

    // non-NCO 원격 피어 판정 (2026-07-12): cli-2(nova-cli) 등을 이 맥 대시보드에서 숨긴다.
    // 진짜 NCO CLI 호스트는 <host>-claude-N 세션을 가진다(로컬 nova-macstudio-claude-N, 원격 kangnote-claude-N).
    // cli-2는 그런 세션이 없는 bare 이름 → non-NCO 원격 피어로 판정. (fleetData 유무와 무관하게 견고)
    // ※ validFleetHostList는 IS-메시지 합성 agent를 포함해 cli-2를 NCO로 오판하므로 쓰지 않음.
    const ncoSessionHosts = new Set<string>();
    graphData.nodes.forEach(n => {
      if (n.type === 'session' || n.type === 'nco-session') {
        const m = (((n.data?.label as string) ?? (n.data?.host as string)) ?? '').match(/^(.+?)-claude-\d+/);
        if (m) ncoSessionHosts.add(m[1].toLowerCase());
      }
    });
    const isHiddenRemotePeer = (host: string): boolean => {
      const h = (host ?? '').toLowerCase();
      if (!h) return false;
      const isLocal = h === localHostname.toLowerCase() || h.startsWith(localHostnamePrefix)
        || h === 'cli' || h === 'nco' || /^claude-\d+$/.test(h);
      if (isLocal) return false;              // 로컬로 귀속되는 세션 유지
      if (ncoSessionHosts.has(h)) return false; // <host>-claude-N 세션 보유 = 진짜 NCO 호스트(kangnote 등) 유지
      return true;                            // 비로컬 + non-NCO → 숨김(cli-2 등)
    };

    const baseNodes = graphData.nodes
      // nco-session 노드(NCO 프로바이더 데몬 IS 세션)는 프로바이더 노드와 1:1 중복 → 필터링
      // fleet:cli:claude-code는 로컬 claude-code 프로바이더와 중복 → 필터링
      .filter(n => n.type !== 'nco-session')
      .filter(n => !(n.type === 'provider' && n.id === 'fleet:cli:claude-code'))
      // bare 'claude-N' 세션(mesh 내부 이름, device prefix 없음)이
      // '<LOCAL_HOSTNAME>-claude-N' 세션과 공존하면 같은 세션의 중복 등록 → 제거
      .filter(n => {
        if (n.type !== 'session') return true;
        const label = (n.data.label as string ?? '');
        if (!/^claude-\d+$/.test(label)) return true;
        return !graphData.nodes.some(o =>
          o.type === 'session' && o.data.label === `${LOCAL_HOSTNAME}-${label}`);
      })
      .map(n => {
      if (n.type === 'provider') {
        const existing = n.data.host as string | null;
        if (!existing || (!fleetHostNames.has(existing.toLowerCase()) && existing !== 'nco')) {
          return { ...n, data: { ...n.data, host: localHostname } } as typeof n;
        }
      }
      if (n.type === 'session') {
        // cli/nco/bare claude 이름과 이 머신의 pre-device-prefix `mac-claude-N`
        // 클라이언트를 로컬로 정규화한다. 실제 fleet 보고가 있는 동일명 원격 host는 보존한다.
        const originalHost = (n.data.host as string | null) ?? '';
        const normalizedHost = normalizeSessionHostIdentity({
          host: originalHost,
          label: (n.data.label as string | null) ?? '',
          cwd: (n.data.cwd as string | null) ?? '',
          localHostname,
          localUserRoot: '/Users/nova-ai',
          hasExplicitFleetHost: fleetHostNames.has(originalHost.toLowerCase()),
        });
        if (normalizedHost !== originalHost) {
          return { ...n, data: { ...n.data, host: normalizedHost } } as typeof n;
        }
      }
      return n;
    });

    // session 노드에서 원격 호스트 파생 (fleet API 미보고 호스트 포함 — kangnote/subnote 등)
    const sessionDerivedHosts = new Set<string>();
    baseNodes.forEach(n => {
      if (n.type !== 'session' && n.type !== 'nco-session') return;
      const h = (n.data.host as string | null)?.toLowerCase();
      // bare 'claude-N'은 mesh 내부 이름(NCO_NAME, device prefix 없음)이 host로 흘러든 것 —
      // 실제 원격 머신이 아니므로 원격 호스트 파생 금지 (mirror 11개짜리 유령 hull 방지)
      if (
        h &&
        h !== 'nco' &&
        h !== 'cli' &&
        h !== localHostname.toLowerCase() &&
        !h.startsWith(localHostnamePrefix) &&
        !/^claude-\d+$/.test(h)
      ) {
        sessionDerivedHosts.add(h);
      }
    });
    // 통합 원격 호스트 집합 (fleet API + session 데이터)
    const combinedRemoteHosts = new Set([...fleetHostNames, ...sessionDerivedHosts]);

    // ── 태스크/파일 노드 생성 (fleet 여부 무관) ──────────────────
    const providerPosMap = new Map<string, { x: number; y: number }>();
    baseNodes.forEach(n => {
      if (n.type === 'provider') providerPosMap.set(n.id, n.position);
    });
    const provCx = providerPosMap.size > 0
      ? [...providerPosMap.values()].reduce((s, p) => s + p.x, 0) / providerPosMap.size : 400;
    const provCy = providerPosMap.size > 0
      ? [...providerPosMap.values()].reduce((s, p) => s + p.y, 0) / providerPosMap.size : 300;

    // ── 로컬 호스트 중심 노드 (다이아몬드) — fleet 호스트와 동일 형태 ──
    const localHostNodeId = `host:${localHostname}`;
    const localHostNode: typeof graphData.nodes[number] = {
      id: localHostNodeId,
      type: 'session' as const,
      position: { x: provCx, y: provCy },
      data: {
        label: localHostname,
        role: 'Local Host',
        host: localHostname,
        status: agents.some(a => a.status === 'working') ? 'working' : 'online',
        score: 0,
        enabled: true,
        taskCount: agents.length,
        successRate: Math.round((agents.filter(a => a.status !== 'error').length / Math.max(agents.length, 1)) * 100),
        avgDurationMs: 0,
        currentTask: agents.find(a => a.currentTask)?.currentTask ?? null,
      },
    };

    const taskNodes: typeof graphData.nodes = [];
    const taskEdges: typeof graphData.edges = [];
    const subagentTaskIds = new Set(
      subagents.filter(subagent => subagent.source === 'nco-task').map(subagent => subagent.id)
    );
    // 실행 중 태스크 + 최근 300초(5분) 내 완료 태스크 (잔상 확장)
    const now60 = Date.now() - 300_000;
    const runningTasksForGraph = tasks.filter(t =>
      !subagentTaskIds.has(t.id) && (
        ['running', 'assigned', 'streaming'].includes(t.status) ||
        (t.status === 'completed' && t.updated_at && parseNcoTs(t.updated_at) > now60)
      )
    );
    runningTasksForGraph.slice(0, 12).forEach((t, ti) => {
      if (!t.assigned_to) return;
      const taskId = `task:${t.id}`;
      const provPos = providerPosMap.get(t.assigned_to) ?? { x: provCx, y: provCy };
      const angle = (ti / Math.max(runningTasksForGraph.length, 1)) * 2 * Math.PI;
      taskNodes.push({
        id: taskId,
        type: 'task' as const,
        position: {
          x: provPos.x + Math.cos(angle) * 80,
          y: provPos.y + Math.sin(angle) * 80,
        },
        data: {
          label: (t.prompt ?? '').slice(0, 60),
          provider: t.assigned_to,
          status: t.status,
          recentDone: t.status === 'completed',  // 잔상 페이드아웃용
          fullPrompt: t.prompt ?? '',
          invocationTaskId: t.id,
          project: t.project ?? '',
        },
      });
      const isActive = ['running', 'assigned', 'streaming'].includes(t.status);
      taskEdges.push({
        id: `e-task-${t.id}`,
        source: t.assigned_to,
        target: taskId,
        animated: isActive,
        data: { collaborationCount: 1, type: 'task' as const },
        style: { strokeWidth: isActive ? 1.2 : 0.5, opacity: isActive ? 1 : 0.4 },
      });
    });

    // ── CLI 네이티브/NCO 자식 에이전트 노드 ─────────────────────
    // API가 확인한 lifecycle만 표시한다. 부모 태스크가 그래프에 있으면 task→subagent,
    // 중첩 CLI 에이전트면 parent subagent→child로 연결하고, 부모가 오래되어 빠졌으면
    // 해당 프로바이더에만 폴백 연결한다.
    const subagentNodes: typeof graphData.nodes = [];
    const subagentEdges: typeof graphData.edges = [];
    const subagentNodeIdByExternal = new Map<string, string>();
    const graphTaskIds = new Set(taskNodes.map(node => node.id));
    const taskByIdForGraph = new Map(tasks.map(task => [task.id, task]));
    const invocationByTaskIdForGraph = new Map<string, typeof invocations[number]>();
    invocations.forEach(invocation => {
      if (!invocation.targetTaskId) return;
      const previous = invocationByTaskIdForGraph.get(invocation.targetTaskId);
      if (!previous || (invocation.createdAt ?? '') >= (previous.createdAt ?? '')) {
        invocationByTaskIdForGraph.set(invocation.targetTaskId, invocation);
      }
    });
    const subagentGraphStatus = (subagent: typeof subagents[number]) => {
      if (subagent.source !== 'nco-task' || subagent.status !== 'starting') return subagent.status;
      const task = taskByIdForGraph.get(subagent.id);
      const invocation = invocationByTaskIdForGraph.get(subagent.id);
      // NCO의 assigned/pending은 실행 프로세스가 아니라 provider queue다. 실제 실행
      // 상태(running/streaming)가 확인되기 전까지 pulse/animated edge를 켜지 않는다.
      const executionConfirmed = !!task && ['running', 'streaming'].includes(task.status)
        || invocation?.status === 'running';
      return executionConfirmed ? 'working' : 'queued';
    };
    // API는 최근 5분의 실패/완료 실행을 함께 돌려준다. 오래된 순으로 먼저 40개를
    // 자르면 실제 working 자식이 전부 탈락하므로, live lifecycle을 우선 선별한 뒤
    // 선택된 집합 안에서 부모→자식 계보 순서로 배치한다.
    const isLiveSubagent = (subagent: typeof subagents[number]) => {
      const status = subagentGraphStatus(subagent);
      return status === 'starting' || status === 'working';
    };
    const selectedSubagents = [...subagents]
      .sort((a, b) => {
        const livePriority = Number(isLiveSubagent(b)) - Number(isLiveSubagent(a));
        if (livePriority !== 0) return livePriority;
        return parseNcoTs(b.updatedAt ?? b.startedAt) - parseNcoTs(a.updatedAt ?? a.startedAt);
      })
      .slice(0, 40);
    const orderedSubagents = selectedSubagents
      .sort((a, b) => {
        const depthA = (a.externalAgentId?.match(/\//g) ?? []).length;
        const depthB = (b.externalAgentId?.match(/\//g) ?? []).length;
        return depthA - depthB || (a.startedAt ?? '').localeCompare(b.startedAt ?? '');
      });

    orderedSubagents.forEach((subagent, index) => {
      const visualStatus = subagentGraphStatus(subagent);
      const nodeId = `subagent:${subagent.source ?? 'native'}:${subagent.id}`;
      const parentNativeNodeId = subagent.parentExternalAgentId
        ? subagentNodeIdByExternal.get(subagent.parentExternalAgentId)
        : undefined;
      const parentTaskNodeId = `task:${subagent.parentTaskId}`;
      const parentTaskNode = taskNodes.find(node => node.id === parentTaskNodeId);
      const parentNativeNode = parentNativeNodeId
        ? subagentNodes.find(node => node.id === parentNativeNodeId)
        : undefined;
      const providerId = subagent.parentProvider || subagent.spawnedByCli || 'codex';
      const anchor = parentNativeNode?.position
        ?? parentTaskNode?.position
        ?? providerPosMap.get(providerId)
        ?? providerPosMap.get('codex')
        ?? { x: provCx, y: provCy };
      const angle = ((index * 137.508) % 360) * Math.PI / 180;
      const radius = parentNativeNode ? 44 : parentTaskNode ? 52 : 92;
      const isActive = visualStatus === 'starting' || visualStatus === 'working';
      const isTerminal = !isActive;
      subagentNodes.push({
        id: nodeId,
        type: 'subagent' as const,
        position: {
          x: anchor.x + Math.cos(angle) * radius,
          y: anchor.y + Math.sin(angle) * radius,
        },
        data: {
          label: subagent.name || subagent.externalAgentId?.split('/').pop() || subagent.id,
          provider: providerId,
          status: visualStatus,
          parentTaskId: subagent.parentTaskId,
          externalAgentId: subagent.externalAgentId,
          parentExternalAgentId: subagent.parentExternalAgentId,
          promptSummary: subagent.promptSummary,
          source: subagent.source ?? 'native',
          spawnedByCli: subagent.spawnedByCli,
          startedAt: subagent.startedAt,
          updatedAt: subagent.updatedAt,
          completedAt: subagent.completedAt,
          recentDone: isTerminal,
          fullPrompt: subagent.promptSummary ?? '',
          invocationTaskId: subagent.id,
        },
      });
      if (subagent.externalAgentId) subagentNodeIdByExternal.set(subagent.externalAgentId, nodeId);

      const source = parentNativeNodeId
        ?? (graphTaskIds.has(parentTaskNodeId) ? parentTaskNodeId : providerId);
      if (source === nodeId || (!providerPosMap.has(source) && !source.startsWith('task:') && !source.startsWith('subagent:'))) {
        return;
      }
      subagentEdges.push({
        id: `e-subagent-${subagent.source ?? 'native'}-${subagent.id}`,
        source,
        target: nodeId,
        animated: isActive,
        data: {
          collaborationCount: 1,
          type: 'subagent' as const,
          collaborationKind: subagent.source === 'nco-task' ? 'nco' as const : 'cli' as const,
          label: subagent.source === 'nco-task' ? 'NCO 협업' : `CLI · ${subagent.spawnedByCli || providerId}`,
        },
        style: { strokeWidth: isActive ? 1.4 : 0.6, opacity: isActive ? 1 : 0.42 },
      });
    });

    // 파일 활동 노드 (실시간 도구 활동 기반)
    // 세션 노드가 있으면 그 세션에 붙인다 — claude-code 허브에 붙이면 세션이 멀리
    // 분리됐을 때 세션 가이드 원이 허브까지 늘어나는 왜곡이 생긴다.
    const sessionNodeByName = new Map<string, typeof graphData.nodes[number]>();
    baseNodes.forEach(n => {
      if (n.type === 'session' || n.type === 'nco-session') {
        sessionNodeByName.set((n.data.label as string) ?? n.id.replace(/^session:/, ''), n);
      }
    });
    const fileNodes: typeof graphData.nodes = [];
    const fileEdges: typeof graphData.edges = [];
    const seenFiles = new Set<string>();
    let fileIdx = 0;
    Object.values(liveActivities).forEach(acts => {
      acts.filter(a => a.file).forEach(act => {
        const fileKey = `${act.session}:${act.file}`;
        if (seenFiles.has(fileKey)) return;
        seenFiles.add(fileKey);
        const fileName = act.file.split('/').pop() ?? act.file;
        const fileNodeId = `file:${act.session}:${fileName}`;
        const sessNode = sessionNodeByName.get(act.session);
        const anchorPos = sessNode?.position
          ?? providerPosMap.get('claude-code')
          ?? { x: provCx, y: provCy };
        const angle = (fileIdx / Math.max(seenFiles.size + 1, 1)) * Math.PI * 2;
        fileIdx++;
        fileNodes.push({
          id: fileNodeId,
          type: 'file' as const,
          position: {
            x: anchorPos.x + Math.cos(angle) * 65,
            y: anchorPos.y + Math.sin(angle) * 65,
          },
          data: { label: fileName, file: act.file, tool: act.tool, session: act.session },
        });
        fileEdges.push({
          id: `e-file-${fileNodeId}`,
          source: sessNode?.id ?? 'claude-code',
          target: fileNodeId,
          animated: true,
          data: { collaborationCount: 1, type: 'file' as const },
          style: { strokeWidth: 0.8 },
        });
      });
    });

    // ── 로컬 세션 → host:localHostname 엣지 (fleet 구조와 통일) ────
    // fleet 클러스터: fleet:kangnote → kangnote-claude-1 (다이아몬드 엣지)
    // 로컬 클러스터:  host:nova-macstudio → nova-macstudio-claude-1 (동일 패턴)
    const localSessionEdges: typeof graphData.edges = [];
    baseNodes.forEach(n => {
      if (n.type !== 'session' && n.type !== 'nco-session') return;
      const host = n.data.host as string | null;
      if (!host || host !== localHostname) return;
      if (n.id === localHostNodeId) return; // 자기 자신 제외
      localSessionEdges.push({
        id: `local-session-e:${n.id}`,
        source: localHostNodeId,
        target: n.id,
        animated: false,
        data: { collaborationCount: 1, type: 'session' as const },
        style: { strokeWidth: 0.8, opacity: 0.5 },
      });
    });

    // fleet 데이터(API + IS 파생) 없고 session 파생 원격 호스트도 없으면 로컬만 렌더
    if (!augmentedFleetData.hosts.length && sessionDerivedHosts.size === 0) {
      return {
        ...graphData,
        nodes: [localHostNode, ...baseNodes, ...taskNodes, ...subagentNodes, ...fileNodes],
        edges: [...graphData.edges, ...localSessionEdges, ...taskEdges, ...subagentEdges, ...fileEdges],
      };
    }

    const existingIds = new Set(graphData.nodes.map(n => n.id));
    const fleetNodes: typeof graphData.nodes = [];
    const fleetEdges: typeof graphData.edges = [];

    // 로컬 노드 중심 (평균 위치 + 오프셋으로 원격 배치)
    const localCx = graphData.nodes.reduce((s, n) => s + n.position.x, 0) / graphData.nodes.length;
    const localCy = graphData.nodes.reduce((s, n) => s + n.position.y, 0) / graphData.nodes.length;

    // validFleetHostList (215줄에 정의) 재사용 — 중복 필터 제거

    // fleet 실측 status 오버라이드: 백엔드 graphData가 이미 fleet:<host>:<agent> 노드를
    // 보내는 경우 existingIds 스킵 때문에 신선한 fleet report status가 반영되지 않던 버그 수정.
    // finalNodes 단계에서 id 매칭으로 status만 덮어쓴다 (키는 소문자 정규화).
    const fleetAgentStatusOverride = new Map<string, FleetAgent['status']>();
    // fresh(비 stale) host의 working 에이전트 목록 → 해당 host 세션 노드 working 유도용 (폴백)
    const fleetHostWorkingAgents = new Map<string, FleetAgent[]>();
    // 1순위 소스: 백엔드가 host별로 직접 보고한 세션 working 상태 (구버전 기기는 빈 배열)
    type FleetHostSession = { name: string; working: boolean; lastToolTs: number; currentTool: string | null };
    const fleetHostWorkingSessions = new Map<string, FleetHostSession[]>();
    const getFleetHostSessionsMeta = (host: FleetHost) => {
      const hostWithSessions = host as FleetHost & {
        sessions?: FleetHostSession[];
        sessionsCapable?: boolean;
      };
      const sessionsValue = hostWithSessions.sessions;
      // 1순위: 백엔드가 명시적으로 노출한 sessionsCapable(boolean, 커밋 f3e07e4).
      // 하위호환: 필드가 없는 구버전 응답만 기존 Array 추정으로 폴백.
      const sessionsCapable =
        typeof hostWithSessions.sessionsCapable === 'boolean'
          ? hostWithSessions.sessionsCapable === true
          : Array.isArray(sessionsValue);
      return {
        sessionsCapable,
        hostSessions: Array.isArray(sessionsValue) ? sessionsValue : ([] as FleetHostSession[]),
      };
    };

    // 유효 fleet 호스트 인덱스 재계산
    validFleetHostList.forEach((host, hi) => {
      // 호스트 노드 배치: 로컬 클러스터 주변에 부채꼴 배치
      const hostAngle = (hi / Math.max(validFleetHostList.length, 1)) * 2 * Math.PI - Math.PI / 2;
      const hostDist = 180;
      const hostX = localCx + Math.cos(hostAngle) * hostDist;
      const hostY = localCy + Math.sin(hostAngle) * hostDist;
      const hostNodeId = `fleet:${host.host.toLowerCase()}`;

      // 호스트 세션 노드 (다이아몬드) — host 필드 추가로 hull 그룹핑 활성화
      // 신선도: 마지막 status 보고가 3분 이상 지난 호스트는 라벨에 경과시간 표시 +
      // stale 상태에서는 working 판정을 신뢰하지 않는다 (2시간 전 데이터가 "현재"처럼 보이던 버그)
      const staleSec = (host as { staleSeconds?: number | null }).staleSeconds ?? null;
      const reportAgeSec = host.ts ? (Date.now() - parseNcoTs(host.ts)) / 1000 : 0;
      const isStale = staleSec != null ? staleSec > 120 : reportAgeSec > 120;
      const displayStaleSec = staleSec ?? Math.floor(reportAgeSec);
      const staleLabel = isStale
        ? ` ⏱${displayStaleSec >= 3600 ? `${Math.floor(displayStaleSec / 3600)}h` : `${Math.floor(displayStaleSec / 60)}m`}`
        : '';
      // 백엔드 제공 노드 포함 전체 fleet 에이전트의 신선 status 기록
      // (stale 보고의 working/error는 신뢰하지 않음 — idle로 강등)
      host.agents.forEach(agent => {
        fleetAgentStatusOverride.set(
          `fleet:${host.host}:${agent.id}`.toLowerCase(),
          isStale ? 'idle' : agent.status,
        );
      });
      const { sessionsCapable, hostSessions } = getFleetHostSessionsMeta(host);
      if (!isStale) {
        if (sessionsCapable) {
          // sessions 배열이 존재하는 신버전 기기만 host 세션 보고를 1순위 소스로 사용
          fleetHostWorkingSessions.set(host.host.toLowerCase(), hostSessions.filter(s => s.working));
        } else {
          // 구버전 기기(sessions 미지원)만 에이전트 working 기반 폴백 허용
          const workingAgents = host.agents.filter(a => a.status === 'working');
          if (workingAgents.length > 0) fleetHostWorkingAgents.set(host.host.toLowerCase(), workingAgents);
        }
      }
      if (!existingIds.has(hostNodeId)) {
        fleetNodes.push({
          id: hostNodeId,
          type: 'session' as const,
          position: { x: hostX, y: hostY },
          data: {
            label: host.host.toLowerCase() + (sessionsCapable ? '' : ' ⚠구버전') + staleLabel,
            role: 'Remote Host',
            host: host.host.toLowerCase(),  // ← hull 그룹핑 키 (소문자 정규화)
            status: isStale ? 'idle' : host.agents.some(a => a.status === 'working') ? 'working' : 'online',
            score: 0,
            enabled: true,
            taskCount: host.agents.length,
            successRate: Math.round((host.agents.filter(a => a.status !== 'error').length / Math.max(host.agents.length, 1)) * 100),
            avgDurationMs: 0,
            currentTask: sessionsCapable ? (host.agents.find(a => a.currentTask)?.currentTask ?? null) : '세션 작업표시 미지원 — nco 업데이트 필요',
            sessionsCapable,
            isStale: isStale,
          },
        });
      }

      // 유효한 에이전트만 노드로 생성
      const validAgents = host.agents.filter(a => !a.id.includes('/') && a.id.length < 50);
      // 적응형 배치 반경: 에이전트 수 많을수록 넓게 배치 (노드 겹침 방지)
      // 7개→80px, 9개→90px, 11개→100px, 14개→110px
      const agDist = Math.max(70, Math.ceil(Math.sqrt(validAgents.length) * 30));
      validAgents.forEach((agent, ai) => {
        const remoteId = `fleet:${host.host}:${agent.id}`;
        if (existingIds.has(remoteId)) return;

        // 호스트 주변 원형 배치 — validAgents 수 기준으로 각도 계산
        const agAngle = (ai / Math.max(validAgents.length, 1)) * 2 * Math.PI - Math.PI / 2;
        const agX = hostX + Math.cos(agAngle) * agDist;
        const agY = hostY + Math.sin(agAngle) * agDist;

        fleetNodes.push({
          id: remoteId,
          type: 'provider' as const,
          position: { x: agX, y: agY },
          data: {
            label: agent.name ?? agent.id,
            role: 'Remote',
            host: host.host.toLowerCase(),  // ← hull 그룹핑 키 (소문자 정규화)
            status: isStale ? 'idle' : agent.status,  // stale 보고의 working/error는 신뢰하지 않음
            score: 0,
            enabled: true,
            taskCount: 0,
            successRate: 0,
            avgDurationMs: 0,
            currentTask: agent.currentTask ?? null,
            isStale: isStale,
            since: agent.since ?? null,
            taskId: agent.taskId ?? null,
            // 원격 리밋/서킷 상세 매핑 (2026-07-12): push의 enriched 필드를 노드에 반영해 대시보드가
            // 로컬 프로바이더와 동일하게 리밋(해제 대기)·circuitState를 표시. stale 보고의 리밋은 불신.
            limited: !isStale && (((agent as any).limited === true) || ((agent as any).gate?.available === false)),
            circuitState: ((agent as any).circuitState as 'closed' | 'half-open' | 'open' | undefined) ?? 'closed',
            cooldownUntil: (agent as any).gate?.cooldownUntil ?? null,
            gateReason: (agent as any).gate?.reason ?? null,
            lastError: (agent as any).lastError ?? null,
          },
        });

        // 호스트 → 에이전트 엣지
        fleetEdges.push({
          id: `fleet-e:${hostNodeId}-${remoteId}`,
          source: hostNodeId,
          target: remoteId,
          animated: !isStale && agent.status === 'working',
          data: { collaborationCount: 1 },
          style: { strokeWidth: 1 },
        });
      });

      // 원격 프로바이더 간 ring 엣지 (nova-macstudio의 협업 엣지와 통일된 형태)
      if (validAgents.length > 1) {
        for (let ai = 0; ai < validAgents.length; ai++) {
          const nextIdx = (ai + 1) % validAgents.length;
          const srcId = `fleet:${host.host}:${validAgents[ai].id}`;
          const tgtId = `fleet:${host.host}:${validAgents[nextIdx].id}`;
          fleetEdges.push({
            id: `fleet-ring-e:${srcId}-${tgtId}`,
            source: srcId,
            target: tgtId,
            animated: false,
            data: { collaborationCount: 1 },
            style: { strokeWidth: 0.5, opacity: 0.3 },
          });
        }
      }
    }); // validFleetHostList.forEach

    // 유효 agent는 없지만 세션이 있는 원격 호스트도 중심 다이아몬드 노드 생성
    // (fleet API 미보고 호스트 포함 — kangnote/subnote 등)
    const validFleetHostNames = new Set(validFleetHostList.map(h => h.host.toLowerCase()));
    const sessionOnlyHosts: Array<{ host: string; agents: typeof validFleetHostList[number]['agents']; ts?: string; staleSeconds?: number | null; sessionsCapable: boolean }> = augmentedFleetData.hosts
      .filter(h => !/claude-\d/.test(h.host) && !validFleetHostNames.has(h.host.toLowerCase()))
      .map(h => ({
        host: h.host,
        agents: h.agents,
        ts: h.ts,
        staleSeconds: (h as { staleSeconds?: number | null }).staleSeconds,
        sessionsCapable: getFleetHostSessionsMeta(h).sessionsCapable,
      }));
    // session 데이터에서 파생된 호스트 중 fleet API에 없는 것도 추가
    sessionDerivedHosts.forEach(hostName => {
      if (!validFleetHostNames.has(hostName) && !sessionOnlyHosts.find(h => h.host.toLowerCase() === hostName)) {
        sessionOnlyHosts.push({ host: hostName, agents: [], sessionsCapable: false });
      }
    });
    const sessionOnlyCount = validFleetHostList.length;
    sessionOnlyHosts.forEach((host, si) => {
      const hostNodeId = `fleet:${host.host.toLowerCase()}`;
      if (existingIds.has(hostNodeId)) return;
      const staleSec = (host as { staleSeconds?: number | null }).staleSeconds ?? null;
      const reportAgeSec = host.ts ? (Date.now() - parseNcoTs(host.ts)) / 1000 : 0;
      const isStale = staleSec != null ? staleSec > 120 : (host.ts ? reportAgeSec > 120 : false);
      const staleLabel = isStale ? ' ⏱stale' : '';
      // 기존 valid fleet 호스트 수 이후로 각도 배치
      const hostAngle = ((sessionOnlyCount + si) / Math.max(validFleetHostList.length + sessionOnlyHosts.length, 1)) * 2 * Math.PI - Math.PI / 2;
      const hostX = localCx + Math.cos(hostAngle) * 180;
      const hostY = localCy + Math.sin(hostAngle) * 180;
      fleetNodes.push({
        id: hostNodeId,
        type: 'session' as const,
        position: { x: hostX, y: hostY },
        data: {
          label: host.host.toLowerCase() + (host.sessionsCapable ? '' : ' ⚠구버전') + staleLabel,
          role: 'Remote Host',
          host: host.host.toLowerCase(),
          status: isStale ? 'idle' : 'online',
          score: 0,
          enabled: true,
          taskCount: 0,
          successRate: 0,
          avgDurationMs: 0,
          currentTask: host.sessionsCapable ? null : '세션 작업표시 미지원 — nco 업데이트 필요',
          sessionsCapable: host.sessionsCapable,
          isStale: isStale,
        },
      });
    });

    if (!fleetNodes.length) {
      return { ...graphData, nodes: [localHostNode, ...baseNodes] };
    }

    // fleet 호스트 위치 맵 (hull grouping용)
    const fleetHostPos = new Map<string, { x: number; y: number }>();
    fleetNodes.forEach(fn => {
      if (fn.type === 'session') {
        // data.host is already lowercased; key by host for consistent lookups
        fleetHostPos.set(fn.data.host as string, fn.position);
      }
    });

    // 원격 세션 ID 집합 (fleet API + session 파생 호스트 모두 포함)
    const remoteSessionIds = new Set<string>();
    graphData.nodes.forEach(n => {
      if (n.type !== 'session') return;
      const host = n.data.host as string | null;
      if (host && combinedRemoteHosts.has(host.toLowerCase())) remoteSessionIds.add(n.id);
    });

    // 세션 노드 조정:
    //  - 원격 세션(fleet 소속) → fleet 호스트 근처로 초기 배치
    //  - 로컬 세션 → 그대로 유지 (host 보존, 로컬 hull 포함)
    const hostSessionIdx = new Map<string, number>();
    const adjustedNodes = baseNodes.map(n => {
      if (n.type !== 'session') return n;
      const host = n.data.host as string | null;
      if (!host || !combinedRemoteHosts.has(host.toLowerCase())) return n;  // 로컬 세션은 유지

      // 원격 세션: fleet 호스트 근처에 초기 배치
      const fp = fleetHostPos.get(host.toLowerCase()) ?? { x: localCx, y: localCy };
      const idx = hostSessionIdx.get(host) ?? 0;
      hostSessionIdx.set(host, idx + 1);
      const angle = (idx * Math.PI * 0.75) + Math.PI * 0.25;
      const r = 55 + (idx % 2) * 20;
      return {
        ...n,
        // anchorKnown: fleet host 위치를 실제로 아는가 — 모르면(fleet report 아직 없음) 로컬중앙 fallback에
        // 심어지는데, 이후 host가 나타나면 PhysicsGraph가 1회 재앵커한다 (stale 중앙매몰 방지, 2026-07-12 claude-2)
        data: { ...n.data, anchorKnown: fleetHostPos.has(host.toLowerCase()) },
        position: { x: fp.x + Math.cos(angle) * r, y: fp.y + Math.sin(angle) * r },
      };
    });

    // 원격 세션 엣지 제거 (로컬 provider 연결 대신 fleet host 연결로 대체)
    const filteredBaseEdges = graphData.edges.filter(e =>
      !remoteSessionIds.has(e.source) && !remoteSessionIds.has(e.target)
    );

    // 원격 세션 → fleet 호스트 엣지
    graphData.nodes.forEach(n => {
      if (n.type !== 'session') return;
      const host = n.data.host as string | null;
      if (!host || !combinedRemoteHosts.has(host.toLowerCase())) return;
      const hostNodeId = `fleet:${host.toLowerCase()}`;
      fleetEdges.push({
        id: `fleet-sess-e:${hostNodeId}-${n.id}`,
        source: hostNodeId,
        target: n.id,
        animated: (n.data.status as string) === 'working',
        data: { collaborationCount: 1 },
        style: { strokeWidth: 0.8 },
      });
    });

    // cross-PC 연결선은 hull centroid 기반 시각 선으로 PhysicsGraph에서 직접 렌더
    // (physics 엣지로 추가하면 claude-code가 fleet 쪽으로 당겨지는 부작용)
    // → PhysicsGraph의 hull 레이어에서 localHostname ↔ fleet hosts 간 점선 그림

    // 약한 provider 협업 엣지 필터링 (strokeWidth < 2 = 협업 3회 미만) — 시각적 노이즈 감소
    const MIN_EDGE_STRENGTH = 2;
    const providerIds = new Set(graphData.nodes.filter(n => n.type === 'provider').map(n => n.id));
    const cleanedEdges = filteredBaseEdges.filter(e => {
      const isProviderEdge = providerIds.has(e.source) && providerIds.has(e.target);
      if (isProviderEdge) {
        return (e.style?.strokeWidth ?? 1) >= MIN_EDGE_STRENGTH;
      }
      return true;  // session, nco-session 엣지는 유지
    });

    // Fix 1: 로컬 세션 → host:localHostname 엣지 (fleet 클러스터와 동일 패턴)
    // fleet 클러스터: fleet:kangnote → session노드
    // 로컬 클러스터:  host:nova-macstudio → session노드 (동일 시각 구조)
    const localSessionEdgesFleet: typeof graphData.edges = adjustedNodes
      .filter(n => (n.type === 'session' || n.type === 'nco-session') && n.data.host === localHostname && n.id !== localHostNodeId)
      .map(n => ({
        id: `local-session-e:${n.id}`,
        source: localHostNodeId,
        target: n.id,
        animated: (n.data.status as string) === 'working',
        data: { collaborationCount: 1, type: 'session' as const },
        style: { strokeWidth: 0.8, opacity: 0.5 },
      }));

    // Fix 2: Inter-session 통신 기반 피어 연결 엣지
    // - isMessages.from/to 로 세션 간 실제 IS 채널 표시
    // - session name/label → graph node ID 매핑으로 연결
    const isEdges: typeof graphData.edges = [];
    if (isMessages.length > 0) {
      const sessionLabelToId = new Map<string, string>();
      // 전략 1: 그래프 세션 노드의 label → node ID
      graphData.nodes.forEach(n => {
        if (n.type === 'session' || n.type === 'nco-session') {
          const label = (n.data.label as string ?? '').toLowerCase();
          if (label) sessionLabelToId.set(label, n.id);
        }
      });
      // 전략 2: sessions API name/label → node ID (graph node ID와 연결)
      sessions.forEach(s => {
        if (s.name) sessionLabelToId.set(s.name.toLowerCase(), s.id);
        if (s.label && s.label !== s.name) sessionLabelToId.set(s.label.toLowerCase(), s.id);
        const deviceClaude = s.name?.match(/claude-\d+/)?.[0];
        if (deviceClaude) sessionLabelToId.set(deviceClaude, s.id);
      });
      // 전략 3: fleet 세션 노드
      fleetNodes.forEach(fn => {
        if (fn.type === 'session') {
          const label = (fn.data.label as string ?? '').toLowerCase();
          if (label) sessionLabelToId.set(label, fn.id);
        }
      });
      // 전략 4: graph 세션의 host-label 조합 역매핑 (축약형 label 대응)
      [...baseNodes, ...fleetNodes].forEach(n => {
        if (n.type !== 'session' && n.type !== 'nco-session') return;
        const host = (n.data.host as string ?? '').toLowerCase();
        const label = (n.data.label as string ?? '').toLowerCase();
        if (host && label) {
          sessionLabelToId.set(`${host}-${label}`, n.id);
          // claude-N suffix만으로도 매핑 (kangnote-claude-2 → session:kangnote-claude-2)
          const cm = label.match(/claude-\d+/);
          if (cm && host) sessionLabelToId.set(`${host}-${cm[0]}`, n.id);
        }
      });
      // 전략 5: sessions API name을 graph node에서 재탐색 (id 불일치 대비)
      sessions.forEach(s => {
        if (!s.name) return;
        const existing = sessionLabelToId.get(s.name.toLowerCase());
        if (existing) return; // 이미 매핑됨
        // graph 노드 중 같은 label을 가진 세션 찾기
        const match = [...baseNodes, ...fleetNodes].find(n =>
          (n.type === 'session' || n.type === 'nco-session') &&
          (n.data.label as string ?? '').toLowerCase() === s.name.toLowerCase()
        );
        if (match) sessionLabelToId.set(s.name.toLowerCase(), match.id);
      });

      // IS 메시지 → 세션 간 통신 엣지 (DM/broadcast 구분 + 시간 감쇠)
      const seenIsPairs = new Map<string, number>(); // pairKey → 최신 timestamp
      // 전체 세션 ID 목록 (broadcast 분해용)
      const allSessionIds = [...sessionLabelToId.values()];
      const allSessionNodeIds = new Set(
        [...baseNodes, ...fleetNodes]
          .filter(n => n.type === 'session')
          .map(n => n.id)
      );

      const addIsPair = (fromId: string, toId: string, msg: typeof isMessages[0], isBroadcast: boolean) => {
        if (fromId === toId) return;
        const pairKey = [fromId, toId].sort().join('↔');
        const msgTs = parseNcoTs(msg.ts);
        const existingTs = seenIsPairs.get(pairKey) ?? 0;
        if (msgTs <= existingTs) return;
        seenIsPairs.set(pairKey, msgTs);

        const msgAge = Date.now() - msgTs;
        const ageFactor = Math.max(0, 1 - (msgAge / INTER_SESSION_GRAPH_HISTORY_MS));
        const opacity = 0.2 + ageFactor * 0.7;

        const existingIdx = isEdges.findIndex(e => e.id === `is-e:${pairKey}`);
        if (existingIdx >= 0) isEdges.splice(existingIdx, 1);

        isEdges.push({
          id: `is-e:${pairKey}`,
          source: fromId,
          target: toId,
          animated: !isBroadcast,
          data: { collaborationCount: 1, type: 'session' as const, isBroadcast },
          style: {
            strokeWidth: isBroadcast ? 0.4 : 1.5,
            // broadcast도 과거 통신선은 관찰 가능해야 한다. 쌍별 최신 메시지로 이미 축약된다.
            opacity: isBroadcast ? Math.max(0.35, opacity * 0.55) : opacity,
          },
        });
      };

      isMessages.forEach(msg => {
        const messageSource = msg.from?.trim().toLowerCase();
        if (!messageSource) return;
        const fromId = sessionLabelToId.get(messageSource);
        if (!fromId) return;
        const msgAge = Date.now() - parseNcoTs(msg.ts);
        if (msgAge > INTER_SESSION_GRAPH_HISTORY_MS) return;

        const messageTarget = msg.to?.trim().toLowerCase();
        const isBroadcast = !messageTarget || messageTarget === 'broadcast' || messageTarget === 'all';
        if (isBroadcast) {
          // broadcast: from → 다른 모든 세션 노드에 연결
          allSessionNodeIds.forEach(sid => {
            if (sid !== fromId) addIsPair(fromId, sid, msg, true);
          });
        } else {
          const toId = sessionLabelToId.get(messageTarget);
          if (toId) addIsPair(fromId, toId, msg, false);
        }
      });

      // 세션↔프로바이더 연결 엣지 (IS status의 providers 목록 기반)
      const providerNodeIds = new Set(baseNodes.filter(n => n.type === 'provider').map(n => n.id));
      sessionStatusMap.forEach((ss, sessionName) => {
        if (ss.providers.length === 0) return;
        const sessionNodeId = sessionLabelToId.get(sessionName.toLowerCase());
        if (!sessionNodeId) return;
        ss.providers.forEach(provName => {
          const provId = provName.toLowerCase().trim();
          if (!providerNodeIds.has(provId)) return;
          isEdges.push({
            id: `sess-prov-e:${sessionNodeId}-${provId}`,
            source: sessionNodeId,
            target: provId,
            animated: ss.status === 'working',
            data: { collaborationCount: 1, type: 'session' as const },
            style: {
              strokeWidth: ss.status === 'working' ? 1.0 : 0.5,
              opacity: ss.status === 'working' ? 0.6 : 0.3,
            },
          });
        });
      });
    }

    // Fix 3: 세션 working 상태 — liveActivities + IS 메시지 기반으로 세션 노드 status 갱신
    // liveActivities: 세션 ID → 활동 목록 (done=false = 진행 중)
    const activeSessionIdSet = new Set(
      Object.entries(liveActivities)
        .filter(([, acts]) => acts.some(a => !a.done))
        .map(([sid]) => sid)
    );
    // 세션 노드 id는 'session:<name>' prefix를 갖지만 liveActivities 키는 bare name(<device>-claude-N).
    // 또한 도구 완료(done) 직후 LLM 생성 중에도 '작업중'을 유지하도록, GET이 이미 TTL(진행 30s/완료 12s)로
    // 필터링한 "최근 활동 세션명" 집합을 label과 매칭한다. (prefix 불일치 + 생성갭 깜빡임 동시 해결)
    const activeSessionNames = new Set(
      Object.keys(liveActivities).map(s => s.toLowerCase())
    );
    // IS 메시지 발신 시각 기반: 최근 2분 내 메시지를 보낸 원격 세션 = 활동 중 (working)
    // done:/answer: = 작업 완료/진행 증거, status:idle만 제외
    const IS_IDLE_PREFIX = /^(status:\s*(idle|fleet-sync|fleet-status|host=|ping)|ok:|ack:)/i;
    const isActiveNames = new Set<string>();
    const twoMinAgo = Date.now() - 2 * 60 * 1000;
    isMessages.forEach(msg => {
      if (msg.from && parseNcoTs(msg.ts) >= twoMinAgo && !IS_IDLE_PREFIX.test(msg.text ?? '')) {
        isActiveNames.add(msg.from.toLowerCase());
      }
    });

    // ── 원격 클러스터 미러 프로바이더: 모든 NCO 프로바이더를 원격 호스트에도 표시 ──
    // 원격 세션도 NCO를 통해 14개 프로바이더를 모두 사용 가능 → 개별 아이콘으로 표시
    // 미러 상태: 해당 세션이 요청한 작업만 working 표시 (전역 상태 복사 금지)
    const ncoProviders = graphData.nodes.filter(n => n.type === 'provider' && !n.id.startsWith('fleet:'));
    // 세션별 활성 프로바이더 매핑: running/assigned 태스크의 (assigned_to, spawned_by) 추적
    // spawned_by_cli → 세션 이름 (예: kangnote-claude-1) → 세션 host (예: kangnote)로 변환
    const sessionHostMap = new Map<string, string>();
    graphData.nodes.filter(n => n.type === 'session').forEach(n => {
      const label = (n.data.label as string ?? '').toLowerCase();
      const host = (n.data.host as string ?? '').toLowerCase();
      if (label && host) sessionHostMap.set(label, host);
    });
    const hostWorkingProviders = new Map<string, Set<string>>();
    tasks.forEach(t => {
      if (!['running', 'assigned', 'streaming'].includes(t.status)) return;
      const provider = t.assigned_to;
      const source = t.spawned_by_cli ?? null;
      if (provider && source) {
        // spawned_by_cli → 세션 호스트 매핑
        const sourceKey = source.toLowerCase();
        const hostKey = sessionHostMap.get(sourceKey) ?? sourceKey;
        if (!hostWorkingProviders.has(hostKey)) hostWorkingProviders.set(hostKey, new Set());
        hostWorkingProviders.get(hostKey)!.add(provider);
      }
    });
    const sessionUseEdges: typeof graphData.edges = [];
    const sessionUseSeen = new Set<string>();
    const sessionNodeIds = new Set(baseNodes.filter(n => n.type === 'session').map(n => n.id));
    const providerNodeIds = new Set(baseNodes.filter(n => n.type === 'provider').map(n => n.id));
    tasks.forEach(t => {
      if (!['running', 'assigned', 'streaming'].includes(t.status)) return;
      const provider = t.assigned_to?.trim();
      const sessionName = t.spawned_by_cli?.trim();
      const label = (t.prompt ?? '').replace(/\s+/g, ' ').slice(0, 28);
      if (!provider || !sessionName) return;
      const directSource = `session:${sessionName}`;
      const prefixedSource = `session:${LOCAL_HOSTNAME}-${sessionName}`;
      const source = sessionNodeIds.has(directSource)
        ? directSource
        : sessionNodeIds.has(prefixedSource)
          ? prefixedSource
          : null;
      if (!source || !providerNodeIds.has(provider)) return;
      const matchedSessionName = source.slice('session:'.length);
      const edgeId = `e-sess-use:${matchedSessionName}:${provider}`;
      if (sessionUseSeen.has(edgeId)) return;
      sessionUseSeen.add(edgeId);
      sessionUseEdges.push({
        id: edgeId,
        source,
        target: provider,
        animated: true,
        data: { collaborationCount: 1, type: 'session-use', ...(label ? { label } : {}) },
        style: { strokeWidth: 1.5, opacity: 0.9 },
      });
    });
    const mirrorNodes: typeof graphData.nodes = [];
    const mirrorEdges: typeof graphData.edges = [];
    combinedRemoteHosts.forEach(remoteHost => {
      const hostKey = remoteHost.toLowerCase();
      // 세션 존재만으로 "모든 NCO provider가 이 host에서 실행 중"이라고 추정하지 않는다.
      // 실측 fleet agent는 fleet:* 경로에서 그려지고, 미보고 host는 live task가 실제로
      // 귀속한 provider만 mirror로 표시한다. 따라서 유휴 legacy 세션이 7개 복제 노드를
      // 만드는 현상을 차단하면서 실제 원격 협업은 보존한다.
      const inferredProviderIds = selectInferredProviderIds({
        hasMeasuredFleetAgents: validFleetHostNames.has(hostKey),
        availableProviderIds: ncoProviders.map(provider => provider.id),
        evidencedProviderIds: hostWorkingProviders.get(hostKey) ?? new Set<string>(),
      });
      if (inferredProviderIds.length === 0) return;
      const inferredProviderIdSet = new Set(inferredProviderIds);
      const fleetHostId = `fleet:${hostKey}`;
      const fp = fleetHostPos.get(hostKey) ?? { x: localCx, y: localCy };
      const hostWorking = hostWorkingProviders.get(hostKey);
      ncoProviders.filter(provider => inferredProviderIdSet.has(provider.id)).forEach((provider, i) => {
        const mirrorId = `mirror:${hostKey}:${provider.id}`;
        // 미러 상태: 해당 세션이 요청한 작업일 때만 working, 아니면 online
        const isWorkingForHost = hostWorking?.has(provider.id) ?? false;
        const mirrorStatus = isWorkingForHost ? 'working' : 'online';
        // 원형 배치: fleet 호스트 위치 기준 반경 70px
        const angle = (2 * Math.PI * i) / inferredProviderIds.length - Math.PI / 2;
        const radius = 70;
        mirrorNodes.push({
          id: mirrorId,
          type: 'provider' as const,
          position: { x: fp.x + Math.cos(angle) * radius, y: fp.y + Math.sin(angle) * radius },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          data: Object.assign({}, provider.data, { host: hostKey, status: mirrorStatus, currentTask: null }) as any,
        });
        mirrorEdges.push({
          id: `mirror-e:${hostKey}:${provider.id}`,
          source: fleetHostId,
          target: mirrorId,
          animated: isWorkingForHost,
          data: { collaborationCount: 1 },
          style: { strokeWidth: 0.8, opacity: 0.4 },
        });
      });
    });

    // fleet working → 세션 노드 상태 유도: fresh host에 working 에이전트가 있으면
    // 해당 host 소속 세션 노드도 working 표시. stale host는 fleetHostWorkingTask에
    // 아예 들어오지 않으므로 절대 working 유도되지 않는다.
    const fleetSessionWorkingOverride = new Map<string, string | null>(); // session node id → working agent currentTask
    const isActiveFleetTask = (status: string) => ['running', 'assigned', 'streaming'].includes(status);
    const matchesSpawnedSession = (spawnedByCli: string | null | undefined, hostKey: string, sessionLabel: string) => {
      const src = spawnedByCli?.trim().toLowerCase();
      if (!src) return false;
      return src === sessionLabel || `${hostKey}-${src}` === sessionLabel || src === `${hostKey}-${sessionLabel}`;
    };
    // 1순위: 백엔드 세션 working 보고 → 해당 host 세션 노드에 직접 매칭 (label==name 또는 host- prefix 차이 폴백)
    fleetHostWorkingSessions.forEach((workingSessions, hostKey) => {
      const hostSessionNodes = adjustedNodes.filter(n => {
        if (n.type !== 'session' || !n.id.startsWith('session:')) return false;
        const sHost = ((n.data.host as string | null) ?? '').toLowerCase();
        const sLabel = ((n.data.label as string) ?? '').toLowerCase();
        return sHost === hostKey || sLabel.startsWith(`${hostKey}-`);
      });
      workingSessions.forEach(ws => {
        const wsName = ws.name.trim().toLowerCase();
        const match = hostSessionNodes.find(n => {
          const sLabel = ((n.data.label as string) ?? '').toLowerCase();
          return sLabel === wsName || sLabel === `${hostKey}-${wsName}` || `${hostKey}-${sLabel}` === wsName;
        });
        if (match) fleetSessionWorkingOverride.set(match.id, ws.currentTool);
      });
    });
    fleetHostWorkingAgents.forEach((workingAgents, hostKey) => {
      const hostSessions = adjustedNodes.filter(n => {
        if (n.type !== 'session' || !n.id.startsWith('session:')) return false;
        const sHost = ((n.data.host as string | null) ?? '').toLowerCase();
        const sLabel = ((n.data.label as string) ?? '').toLowerCase();
        return sHost === hostKey || sLabel.startsWith(`${hostKey}-`);
      });
      if (hostSessions.length === 1) {
        // host 세션이 정확히 1개 → 그 세션이 working
        fleetSessionWorkingOverride.set(hostSessions[0].id, workingAgents[0]?.currentTask ?? null);
      } else if (hostSessions.length > 1) {
        // 세션 2개+ → 활성 태스크의 spawned_by_cli가 세션 label과 일치하는 것만
        hostSessions.forEach(sn => {
          const sLabel = ((sn.data.label as string) ?? '').toLowerCase();
          const matchingTask = tasks.find(t =>
            isActiveFleetTask(t.status) &&
            matchesSpawnedSession(t.spawned_by_cli, hostKey, sLabel)
          );
          if (!matchingTask) return;
          const matchedWorkingAgent = workingAgents.find(agent =>
            agent.id.toLowerCase() === matchingTask.assigned_to.trim().toLowerCase()
          );
          fleetSessionWorkingOverride.set(
            sn.id,
            matchedWorkingAgent?.currentTask ?? workingAgents[0]?.currentTask ?? null,
          );
        });
      }
    });

    const finalNodes = ([localHostNode, ...adjustedNodes, ...fleetNodes, ...mirrorNodes, ...taskNodes, ...subagentNodes, ...fileNodes] as typeof graphData.nodes).map(n => {
      if (n.type === 'session' || n.type === 'nco-session') {
        const label = (n.data.label as string ?? '').toLowerCase();
        const isWorking = activeSessionIdSet.has(n.id) || activeSessionNames.has(label) || isActiveNames.has(label);
        // sessionStatusMap에서 IS 파싱 상태 반영
        const isStatus = sessionStatusMap.get(label) ?? sessionStatusMap.get(n.data.label as string);
        const effectiveStatus = isWorking ? 'working' :
          isStatus?.status === 'working' ? 'working' :
          isStatus?.status === 'waiting' ? 'online' :
          isStatus?.status === 'idle' ? 'online' :
          n.data.status;
        // IS 상태 텍스트를 currentTask에 주입 (세션 노드에 작업 내용 표시)
        const currentTask = isStatus?.lastMessage && isStatus.lastMessage !== '' ?
          isStatus.lastMessage : (n.data.currentTask as string | null);
        // fleet report 실측 working 유도 (fresh host 한정)
        if (fleetSessionWorkingOverride.has(n.id)) {
          const fleetTask = fleetSessionWorkingOverride.get(n.id) ?? null;
          return { ...n, data: { ...n.data, status: 'working', currentTask: fleetTask ?? currentTask } } as typeof n;
        }
        return { ...n, data: { ...n.data, status: effectiveStatus, currentTask } } as typeof n;
      }
      // fleet 에이전트 노드: 백엔드 제공분 포함, 신선한 fleet report status로 덮어쓰기
      const fleetStatus = fleetAgentStatusOverride.get(n.id.toLowerCase());
      if (fleetStatus !== undefined && n.data.status !== fleetStatus) {
        return { ...n, data: { ...n.data, status: fleetStatus } } as typeof n;
      }
      return n;
    });

    // 선택된 프로바이더의 태스크 노드 — 클릭 시 Obsidian 스타일 연결
    const selTaskNodes: typeof graphData.nodes = [];
    const selTaskEdges: typeof graphData.edges = [];
    const selProjectNodes: typeof graphData.nodes = [];
    const selProjectEdges: typeof graphData.edges = [];
    if (selectedNodeId && !selectedNodeId.startsWith('task') && !selectedNodeId.startsWith('session') &&
        !selectedNodeId.startsWith('host:') && !selectedNodeId.startsWith('fleet:') &&
        !selectedNodeId.startsWith('file:') && !selectedNodeId.startsWith('subagent:')) {
      const provTasks = tasks.filter(t => (t.provider ?? t.assigned_to) === selectedNodeId).slice(0, 10);
      const provNode = finalNodes.find(n => n.id === selectedNodeId);
      if (provNode && provTasks.length > 0) {
        provTasks.forEach((t, ti) => {
          const tId = `sel-task:${t.id}`;
          const angle = (ti / Math.max(provTasks.length, 1)) * 2 * Math.PI - Math.PI / 2;
          const radius = 160;
          selTaskNodes.push({
            id: tId, type: 'task' as const,
            position: { x: provNode.position.x + Math.cos(angle) * radius, y: provNode.position.y + Math.sin(angle) * radius },
            data: {
              label: (t.prompt ?? '').trim().replace(/\s+/g, ' ').slice(0, 24),
              fullPrompt: (t.prompt ?? '').trim(),
              provider: t.provider ?? t.assigned_to ?? '',
              recentDone: t.status === 'completed',
              status: t.status,
              invocationTaskId: t.id,
              project: t.project ?? '',
            },
          });
          selTaskEdges.push({
            id: `sel-task-e:${t.id}`,
            source: selectedNodeId, target: tId,
            animated: ['running', 'assigned', 'streaming'].includes(t.status),
            data: { collaborationCount: 1 },
            style: { strokeWidth: 0.8, opacity: t.status === 'completed' ? 0.4 : 0.8 },
          });
        });
      }
      // 프로젝트 메시: 이 프로바이더가 작업한 프로젝트 노드 표시 (외부 링)
      if (provNode) {
        const provProjects = projects.filter(p => p.agents.includes(selectedNodeId)).slice(0, 8);
        provProjects.forEach((p, pi) => {
          const pId = `sel-proj:${p.name}`;
          const angle = (pi / Math.max(provProjects.length, 1)) * 2 * Math.PI + Math.PI / 6;
          const radius = 270;
          selProjectNodes.push({
            id: pId, type: 'task' as const,
            position: { x: provNode.position.x + Math.cos(angle) * radius, y: provNode.position.y + Math.sin(angle) * radius },
            data: {
              label: `📁 ${p.name.slice(0, 14)}`,
              provider: selectedNodeId,
              status: p.fail > 0 ? 'failed' : 'completed',
              recentDone: true,
              project: p.name,
              done: p.done, fail: p.fail, total: p.total,
            },
          });
          selProjectEdges.push({
            id: `sel-proj-e:${p.name}`,
            source: selectedNodeId, target: pId,
            animated: false,
            data: { collaborationCount: p.total },
            style: { strokeWidth: Math.min(3, 0.5 + p.total / 20), opacity: 0.45 },
          });
        });
      }
    }

    const _allNodes = [...finalNodes, ...selTaskNodes, ...selProjectNodes];
    const _allEdges = [...cleanedEdges, ...fleetEdges, ...localSessionEdgesFleet, ...mirrorEdges, ...isEdges, ...sessionUseEdges, ...taskEdges, ...subagentEdges, ...fileEdges, ...selTaskEdges, ...selProjectEdges];
    // non-NCO 원격 피어(cli/cli-2 등)의 모든 노드(세션 host + 합성 provider 클러스터 포함) + 참조 엣지 제거 (dangling 방지)
    const _hiddenIds = new Set(
      _allNodes.filter(n => {
        if (isHiddenRemotePeer((n.data?.host as string) ?? '')) return true;
        // nova-cli 피어 세션(label 'cli'/'cli-2'…)은 host가 로컬로 remap돼도 label로 식별해 숨김.
        // (NCO 작동 없는 외부 제품 세션 — org:org_nova-cli/team:cli-*는 프로젝트 구조라 유지)
        if (n.type === 'session' && /^cli(-\d+)?$/.test(String((n.data?.label as string) ?? '').toLowerCase())) return true;
        return false;
      }).map(n => n.id)
    );
    if (_hiddenIds.size === 0) {
      return { ...graphData, nodes: _allNodes, edges: _allEdges };
    }
    const _eid = (v: unknown): string => typeof v === 'string' ? v : ((v as { id?: string })?.id ?? '');
    return {
      ...graphData,
      nodes: _allNodes.filter(n => !_hiddenIds.has(n.id)),
      edges: _allEdges.filter(e => !_hiddenIds.has(_eid(e.source)) && !_hiddenIds.has(_eid(e.target))),
    };
  }, [graphData, augmentedFleetData, tasks, subagents, invocations, projects, liveActivities, isMessages, sessions, selectedNodeId, sessionStatusMap]);

  return (
    <ToastProvider>
    <AgentToastWatcher agents={agents} tasks={tasks} />
    <div className="nco-app">
      {/* TopBar */}
      <div className="top-bar">
        <span className="top-bar-title">NCO MESH</span>
        
        {/* Toggle Segment */}
        <div className="top-bar-navigation">
          <button
            className="top-bar-nav-button"
            onClick={() => navigate('/')}
            style={{
              background: (!isWorkReports && !isGoals && !isPerformance) ? '#2a2a4e' : 'transparent',
              border: 'none', borderRadius: 3, color: (!isWorkReports && !isGoals && !isPerformance) ? '#fff' : '#667',
              fontSize: 9, padding: '2px 8px', cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace"
            }}
          >Graph</button>
          <button
            className="top-bar-nav-button"
            onClick={() => navigate('/work-reports')}
            style={{
              background: isWorkReports ? '#2a2a4e' : 'transparent',
              border: 'none', borderRadius: 3, color: isWorkReports ? '#fff' : '#667',
              fontSize: 9, padding: '2px 8px', cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace",
              marginLeft: 2
            }}
          >업무보고</button>
          <button
            className="top-bar-nav-button"
            onClick={() => navigate('/goals')}
            style={{
              background: isGoals ? '#2a2a4e' : 'transparent',
              border: 'none', borderRadius: 3, color: isGoals ? '#fff' : '#667',
              fontSize: 9, padding: '2px 8px', cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace",
              marginLeft: 2
            }}
          >목표설정</button>
          <button
            className="top-bar-nav-button"
            onClick={() => navigate('/performance')}
            style={{
              background: isPerformance ? '#2a2a4e' : 'transparent',
              border: 'none', borderRadius: 3, color: isPerformance ? '#fff' : '#667',
              fontSize: 9, padding: '2px 8px', cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace",
              marginLeft: 2
            }}
          >성과보고</button>
        </div>

        {/* 에이전트 (로컬+원격) */}
        <span className="top-bar-stat" title={`로컬: ${agents.length} / 원격: ${globalFleetStats.total - agents.length}`}>
          에이전트{' '}
          <span>{agents.length}</span>
          {augmentedFleetData.hosts.length > 0 && (
            <span style={{ color: '#26C6DA88', fontSize: 8, marginLeft: 2 }}>
              +{globalFleetStats.total - agents.length}
            </span>
          )}
        </span>
        <span className="top-bar-stat">세션 <span>{sessions.length}</span></span>
        {isMessages.length > 0 && (
          <span className="top-bar-stat" title={`inter-session 연결 피어: ${[...new Set(isMessages.map(m => m.from))].join(', ')}`}>
            IS <span style={{ color: '#26C6DA' }}>{new Set(isMessages.map(m => m.from)).size}</span>
          </span>
        )}
        <span className="top-bar-stat" style={{ color: globalFleetStats.working > 0 ? '#2196F3' : undefined }}>
          작업중 <span style={{ color: globalFleetStats.working > 0 ? '#2196F3' : '#aaa' }}>{globalFleetStats.working}</span>
        </span>
        <span className="top-bar-stat">태스크 <span>{runningCount}</span></span>
        {stuckTaskCount > 0 && (
          <span className="top-bar-stat" title={`5분 이상 assigned 상태로 멈춘 태스크: ${stuckTaskCount}개`}
            style={{ color: '#FF8A65' }}>
            stuck <span style={{ color: '#FF8A65' }}>{stuckTaskCount}</span>
          </span>
        )}

        {/* NCO 업타임 + 세션 태스크 통계 */}
        {uptimeLabel && (
          <div className="top-bar-optional" style={{
            display: 'flex', alignItems: 'center', gap: 5, marginLeft: 6,
            padding: '1px 7px', background: '#08081a', border: '1px solid #12122a', borderRadius: 4,
          }}>
            <span style={{ fontSize: 7, color: '#5a6a7a', fontFamily: "'JetBrains Mono', monospace", letterSpacing: 0.5 }}>UP</span>
            <span style={{ fontSize: 8, color: '#7a8a9a', fontFamily: "'JetBrains Mono', monospace" }}>{uptimeLabel}</span>
            {ncoHealth && ncoHealth.agentsOnline > 0 && (
              <>
                <span style={{ color: '#3a3a5e', fontSize: 7 }}>·</span>
                <span style={{ fontSize: 7, color: '#4CAF50', fontFamily: "'JetBrains Mono', monospace" }}>
                  {ncoHealth.agentsOnline}{ncoHealth.providerCount > 0 ? `/${ncoHealth.providerCount}` : ''}↑
                </span>
              </>
            )}
            {sessionTaskStats.pct !== null && (
              <>
                <span style={{ color: '#3a3a5e', fontSize: 7 }}>·</span>
                <span style={{ fontSize: 7.5, fontFamily: "'JetBrains Mono', monospace", color: sessionTaskStats.pct >= 80 ? '#66BB6A' : sessionTaskStats.pct >= 60 ? '#FFB74D' : '#EF5350' }}>
                  {sessionTaskStats.pct}%
                </span>
                <span style={{ fontSize: 6.5, color: '#5a6a7a', fontFamily: "'JetBrains Mono', monospace" }}>
                  {sessionTaskStats.done}✓{sessionTaskStats.fail > 0 ? ` ${sessionTaskStats.fail}✗` : ''}
                </span>
              </>
            )}
          </div>
        )}

        {/* 전체 Fleet 현황 (로컬+원격 합산) */}
        {globalFleetStats.hosts > 0 && (
          <div className="top-bar-optional" style={{
            display: 'flex', alignItems: 'center', gap: 4,
            marginLeft: 4, padding: '1px 6px',
            background: '#0a0a1a', border: '1px solid #1a1a2e', borderRadius: 4,
          }}>
            <span style={{ fontSize: 7, color: '#5a6a7a', fontFamily: "'JetBrains Mono', monospace" }}>
              FLEET
            </span>
            <span style={{ fontSize: 7.5, color: '#8898aa', fontFamily: "'JetBrains Mono', monospace" }}>
              {globalFleetStats.hosts}PC
            </span>
            <span style={{ fontSize: 7.5, color: '#6a7a8a', fontFamily: "'JetBrains Mono', monospace" }}>
              {globalFleetStats.total}에이전트
            </span>
            {globalFleetStats.working > 0 && (
              <span style={{
                fontSize: 7, color: '#29B6F6', background: '#29B6F614',
                borderRadius: 3, padding: '0 4px', fontFamily: "'JetBrains Mono', monospace",
              }}>
                ▶{globalFleetStats.working}
              </span>
            )}
          </div>
        )}

        {/* Fleet 갱신 버튼 */}
        <button
          onClick={fleetRefresh}
          className="top-bar-fleet-refresh"
          title="원격 Fleet 상태 갱신 (inter-session broadcast)"
          style={{
            background: 'none', border: '1px solid #1a1a3e', borderRadius: 3,
            color: '#445', fontSize: 9, cursor: 'pointer', padding: '1px 5px',
            fontFamily: "'JetBrains Mono', monospace", marginLeft: 2,
            transition: 'color 0.2s, border-color 0.2s',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#7988a8'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#3a3a5e'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#445'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#1a1a3e'; }}
        >⟳ fleet</button>

        {/* Fleet 건강도 바 (nova-macstudio-claude-2 제안) */}
        {healthStats.total > 0 && (
          <div className="top-bar-optional" style={{ display: 'flex', alignItems: 'center', gap: 5, marginLeft: 4 }}>
            <div style={{
              width: 60, height: 6, background: '#12121e', borderRadius: 3,
              overflow: 'hidden', border: '1px solid #2a2a3e',
            }}>
              <div style={{
                width: `${healthStats.pct}%`, height: '100%', borderRadius: 3,
                background: healthStats.pct >= 90 ? '#66BB6A' : healthStats.pct >= 70 ? '#FFB74D' : '#EF5350',
                transition: 'width 0.5s',
              }} />
            </div>
            <span style={{
              fontSize: 8, fontFamily: "'JetBrains Mono', monospace",
              color: healthStats.pct >= 90 ? '#66BB6A' : healthStats.pct >= 70 ? '#FFB74D' : '#EF5350',
            }}>
              {healthStats.pct}%
              {healthStats.error > 0 && <span style={{ color: '#EF5350', marginLeft: 3 }}>✗{healthStats.error}</span>}
            </span>
            {/* 스파크라인 */}
            {healthHist.length >= 2 && (() => {
              const W = 48, H = 12, pad = 1;
              const n = healthHist.length;
              const xStep = (W - pad * 2) / (n - 1);
              const pts = healthHist.map((v, i) => {
                const x = pad + i * xStep;
                const y = H - pad - ((v / 100) * (H - pad * 2));
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              }).join(' ');
              const lastPct = healthHist[n - 1];
              const lineColor = lastPct >= 90 ? '#66BB6A' : lastPct >= 70 ? '#FFB74D' : '#EF5350';
              return (
                <svg width={W} height={H} style={{ display: 'block', opacity: 0.7 }}>
                  <title>{`건강도 트렌드 (${n}샘플): ${healthHist.slice(-5).join('→')}%`}</title>
                  <polyline points={pts} fill="none" stroke={lineColor} strokeWidth="1" strokeLinejoin="round" />
                  {/* 마지막 점 강조 */}
                  {(() => {
                    const lx = pad + (n - 1) * xStep;
                    const ly = H - pad - ((lastPct / 100) * (H - pad * 2));
                    return <circle cx={lx.toFixed(1)} cy={ly.toFixed(1)} r="1.5" fill={lineColor} />;
                  })()}
                </svg>
              );
            })()}
          </div>
        )}

        {/* MLX 레이턴시 (kangnote 요청) */}
        {mlxLatency && (
          <div className="top-bar-optional" style={{ display: 'flex', gap: 6, fontSize: 7.5, fontFamily: "'JetBrains Mono', monospace", color: '#445', marginLeft: 4 }}>
            <span title="로컬 MLX (localhost:8000)">
              MLX:{' '}
              <span style={{ color: mlxLatency.local.online ? '#66BB6A' : '#EF5350' }}>
                {mlxLatency.local.online ? `${mlxLatency.local.latencyMs}ms` : '오프'}
              </span>
            </span>
            <span title="원격 MLX (Tailscale 100.88.88.69)">
              rMLX:{' '}
              <span style={{ color: mlxLatency.remote.online ? '#66BB6A' : '#EF535077' }}>
                {mlxLatency.remote.online ? `${mlxLatency.remote.latencyMs}ms` : '오프'}
              </span>
            </span>
            {mlxLatency.lastKeepaliveAt && (() => {
              const ts = mlxLatency.lastKeepaliveAt!;
              // 백엔드가 "HH:MM:SS"(시각만)를 주는 경우 오늘 로컬 날짜로 해석 (NaN분 전 방지)
              let t: number;
              if (/^\d{2}:\d{2}:\d{2}$/.test(ts)) {
                const [h, mi, s] = ts.split(':').map(Number);
                const d = new Date(); d.setHours(h, mi, s, 0);
                if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1); // 자정 넘김 보정
                t = d.getTime();
              } else {
                t = new Date(ts.includes('T') ? ts : ts.replace(' ', 'T') + 'Z').getTime();
              }
              const mins = Math.floor((Date.now() - t) / 60000);
              const relLabel = !Number.isFinite(mins) ? '—' : mins < 1 ? '방금' : `${mins}분 전`;
              const relColor = mins < 5 ? '#66BB6A88' : mins < 15 ? '#FFB74D88' : '#EF535055';
              return (
                <span title={`mlx-keepalive 마지막: ${ts}`} style={{ color: '#334' }}>
                  keep: <span style={{ color: relColor }}>{relLabel}</span>
                </span>
              );
            })()}
          </div>
        )}

        <span className="top-bar-stat" style={{ marginLeft: 'auto', fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.05em' }}>
          <span style={{ color: '#556' }}>⏱</span> <span style={{ color: '#8899aa' }}>{nowTime}</span>
        </span>
        <span className="top-bar-stat top-bar-stat--updated">업데이트 <span>{updatedAt}</span></span>

        <div className="top-bar-actions">
        <button
          onClick={() => setShowTeamModal(true)}
          title="팀 생성 — 멤버를 묶어 대시보드에 팀 노드로 표시"
          className="refresh-btn"
          style={{ marginRight: 2, color: '#a78bfa', borderColor: '#8b5cf655' }}
        >+ 팀</button>
        <button
          onClick={() => setShowOrgModal(true)}
          title="회사(AX그룹) 생성 — 팀들을 묶는 상위 그룹"
          className="refresh-btn"
          style={{ marginRight: 2, color: '#a78bfa', borderColor: '#8b5cf655' }}
        >+ 회사</button>
        <button
          onClick={() => fitAllRef.current?.()}
          title="전체 노드 화면에 맞추기"
          className="refresh-btn"
          style={{ marginRight: 2 }}
        >⊡ fit</button>
        <button
          type="button"
          onClick={() => {
            setGroupAlignmentEnabled(enabled => !enabled);
            fitAfterGroupLayout();
          }}
          title={groupAlignmentEnabled
            ? '회사별 격자 정렬 끄기 — 기존 자유 물리 배치로 복귀'
            : '회사별 격자 정렬 켜기 — 회사와 소속 팀을 행·열로 정돈'}
          aria-label="회사별 그룹 정렬"
          aria-pressed={groupAlignmentEnabled}
          className={`refresh-btn group-alignment-toggle${groupAlignmentEnabled ? ' is-active' : ''}`}
          style={{ marginLeft: 0, marginRight: 2 }}
        >▦ <span className="top-bar-btn-text">그룹 정렬</span></button>
        <button
          onClick={() => {
            collapseAllGroupsRef.current?.();
            fitAfterGroupLayout();
          }}
          title="그래프의 모든 그룹 노드를 한 번에 접기"
          aria-label="그래프 그룹 노드 일괄 접기"
          className="refresh-btn"
          style={{ marginLeft: 0, marginRight: 2 }}
        >⊟ <span className="top-bar-btn-text">그룹 접기</span></button>
        <button
          onClick={() => {
            expandAllGroupsRef.current?.();
            fitAfterGroupLayout();
          }}
          title="그래프의 모든 그룹 노드를 한 번에 펼치기"
          aria-label="그래프 그룹 노드 일괄 펼치기"
          className="refresh-btn"
          style={{ marginLeft: 0, marginRight: 2 }}
        >⊞ <span className="top-bar-btn-text">그룹 펼치기</span></button>
        <button onClick={refresh} className="refresh-btn" aria-label="새로고침">↺ <span className="top-bar-btn-text">새로고침</span></button>

        {/* 알람 뱃지 + 설정 (nova-macstudio-claude-2 제안 #1) */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowAlertSettings(v => !v)}
            title={alertAgents.length > 0 ? `⚠ 임계값 초과 에이전트 ${alertAgents.length}개` : '알람 임계값 설정'}
            style={{
              background: alertAgents.length > 0 ? '#EF535022' : 'none',
              border: `1px solid ${alertAgents.length > 0 ? '#EF535066' : '#1a1a3e'}`,
              borderRadius: 3, color: alertAgents.length > 0 ? '#EF5350' : '#445',
              fontSize: 9, cursor: 'pointer', padding: '1px 6px',
              fontFamily: "'JetBrains Mono', monospace",
              transition: 'all 0.2s',
            }}
          >
            {alertAgents.length > 0 ? `⚠ ${alertAgents.length}` : '⚙'}
          </button>

          {/* 설정 팝오버 */}
          {showAlertSettings && (
            <div data-alert-popover style={{
              position: 'absolute', top: '100%', right: 0, zIndex: 100, marginTop: 4,
              background: '#0d0d1e', border: '1px solid #2a2a4e', borderRadius: 6,
              padding: '10px 12px', minWidth: 220,
              fontFamily: "'JetBrains Mono', monospace", boxShadow: '0 4px 20px #00000088',
            }}>
              <div style={{ fontSize: 8, color: '#556', letterSpacing: 1, marginBottom: 8 }}>알람 임계값 설정</div>

              {/* 24h 실패 수 */}
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 7.5, color: '#667', flex: 1 }}>24h 실패 &gt;=</span>
                <input
                  type="number" min={0} max={100}
                  value={alertThresholds.failedLast24h}
                  onChange={e => updateThreshold('failedLast24h', Number(e.target.value))}
                  style={{
                    width: 40, background: '#12122a', border: '1px solid #2a2a4e',
                    color: '#8899bb', borderRadius: 3, padding: '1px 4px',
                    fontSize: 8, fontFamily: "'JetBrains Mono', monospace", textAlign: 'right',
                  }}
                />
                <span style={{ fontSize: 7, color: '#445' }}>건</span>
              </label>

              {/* 성공률 최소 */}
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 7.5, color: '#667', flex: 1 }}>성공률 &lt;</span>
                <input
                  type="number" min={0} max={100}
                  value={alertThresholds.successRateMin}
                  onChange={e => updateThreshold('successRateMin', Number(e.target.value))}
                  style={{
                    width: 40, background: '#12122a', border: '1px solid #2a2a4e',
                    color: '#8899bb', borderRadius: 3, padding: '1px 4px',
                    fontSize: 8, fontFamily: "'JetBrains Mono', monospace", textAlign: 'right',
                  }}
                />
                <span style={{ fontSize: 7, color: '#445' }}>% (0=비활성)</span>
              </label>

              {/* 현재 알람 목록 */}
              {alertAgents.length > 0 && (
                <div style={{ borderTop: '1px solid #1a1a3e', paddingTop: 6 }}>
                  <div style={{ fontSize: 7, color: '#EF5350', marginBottom: 4 }}>⚠ 임계값 초과</div>
                  {alertAgents.map(a => (
                    <div key={a.id} style={{ fontSize: 7, color: '#EF535099', marginBottom: 2 }}>
                      {a.name ?? a.id}
                      <span style={{ color: '#445', marginLeft: 4 }}>
                        fail={a.failedLast24h ?? 0} rate={a.successRate ?? 100}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {alertAgents.length === 0 && (
                <div style={{ fontSize: 7, color: '#334' }}>✓ 모든 에이전트 정상</div>
              )}
            </div>
          )}
        </div>

        </div>
        <div
          className={`ws-dot ${connected ? 'on' : ''} ${dataState === 'unavailable' ? 'warn' : ''}`}
          title={transportStatus}
          aria-label={transportStatus}
        />
      </div>

      {/* Main — 레이아웃은 항상 100%, 스케일은 CSS 변수로 내부 요소에만 적용 */}
      <Routes>
        <Route path="/" element={
          <div className={`main-layout ${panelCollapsed ? 'right-panel-collapsed' : 'right-panel-open'}`}>
        <div className="graph-wrap" style={{ position: 'relative' }}>
          {/* 그래프를 가리지 않는 작은 도크. 각 HUD는 필요할 때만 펼친다. */}
          <div className={`graph-overlay-dock${graphOverlayPanels.memory ? ' with-memory' : ''}`} data-graph-fit-edge="top" role="toolbar" aria-label="그래프 오버레이 표시 제어">
            <button
              type="button"
              title={showInactiveDetailNodes ? '종료·실패 subagent 상세 숨기기' : '종료·실패 subagent 상세 보기'}
              aria-label={showInactiveDetailNodes ? '종료·실패 subagent 상세 숨기기' : '종료·실패 subagent 상세 보기'}
              aria-pressed={showInactiveDetailNodes}
              onClick={() => setShowInactiveDetailNodes((visible) => !visible)}
            >
              {showInactiveDetailNodes ? '▾ HISTORY' : '▸ HISTORY'}
            </button>
            <button type="button" aria-pressed={graphOverlayPanels.hud} onClick={() => toggleGraphOverlayPanel('hud')}>
              {graphOverlayPanels.hud ? '▾ HUD' : '▸ HUD'}
            </button>
            <button type="button" aria-pressed={graphOverlayPanels.activity} onClick={() => toggleGraphOverlayPanel('activity')}>
              {graphOverlayPanels.activity ? '▾ LIVE' : '▸ LIVE'}
            </button>
            <button type="button" aria-pressed={graphOverlayPanels.memory} onClick={() => toggleGraphOverlayPanel('memory')}>
              {graphOverlayPanels.memory ? '▾ MEM' : '▸ MEM'}
            </button>
            <button
              type="button"
              title={hoverInspectorEnabled ? '노드 호버 정보창 끄기' : '노드 호버 정보창 켜기'}
              aria-label={hoverInspectorEnabled ? '노드 호버 정보창 끄기' : '노드 호버 정보창 켜기'}
              aria-pressed={hoverInspectorEnabled}
              onClick={() => setHoverInspectorEnabled(enabled => !enabled)}
            >
              {hoverInspectorEnabled ? '● HOVER' : '○ HOVER'}
            </button>
            <button type="button" className="graph-view-reset" onClick={resetGraphView} title="그래프 레이아웃과 오버레이를 기본 상태로 복원">
              기본 보기
            </button>
            {dataState === 'unavailable' && mergedGraphData.nodes.length > 0 && (
              <div className="graph-recovery-notice" role="status" aria-live="polite">
                <span>응답 지연 · 마지막 snapshot 유지</span>
                <button type="button" onClick={() => void refresh()}>지금 다시 시도</button>
              </div>
            )}
          </div>

          {/* 우상단 — 이 Mac 통합 메모리 사용량 */}
          {graphOverlayPanels.memory && (
            <div className="graph-memory-overlay" data-graph-fit-edge="right">
              <MacMemoryPanel />
            </div>
          )}

          {/* LIVE는 좌상단·하단을 쓰고, HUD는 그 오른쪽/아래에 쌓아 서로 가리지 않는다. */}
          {graphOverlayPanels.activity && (
            <div className="graph-activity-ticker" data-graph-fit-edge="bottom">
              <ActivityTicker fleetData={augmentedFleetData} />
            </div>
          )}

          {graphOverlayPanels.hud && (
            <div className={`graph-hud-stack${graphOverlayPanels.activity ? ' with-activity' : ''}`} data-graph-fit-edge="left">
              <div className="graph-communication-legend" aria-label="그래프 통신 관계 범례">
                <span><i className="legend-line legend-subagent" />subagent</span>
                <span><i className="legend-line legend-direct" />inter-session</span>
                <span><i className="legend-line legend-broadcast" />broadcast</span>
                <span><i className="legend-line legend-task" />task</span>
              </div>
              {graphCommunicationStats.total > 0 && (
                <div className="graph-communication-status" aria-label="그래프 inter-session 통신 상태">
                  <div className="graph-communication-status-title">
                    <span>⇢ INTER-SESSION FLOW</span>
                    <span>24h edges</span>
                  </div>
                  <div>
                    <span className="graph-comm-direct">DM {graphCommunicationStats.direct}</span>
                    <span className="graph-comm-broadcast">⋯ BCAST {graphCommunicationStats.broadcast}</span>
                    <span className="graph-comm-last">
                      latest {graphCommunicationStats.latestTs
                        ? `${Math.max(0, Math.floor((Date.now() - graphCommunicationStats.latestTs) / 60_000))}m ago`
                        : '--'}
                    </span>
                  </div>
                </div>
              )}
              <div className="graph-layout-controls" aria-label="그래프 레이아웃 조절">
                <div className="graph-layout-controls-title">⌘ LAYOUT</div>
                <label title="그룹·세션 노드 사이 거리">
                  <span>간격</span><output>{graphLayoutControls.spacing}%</output>
                  <input aria-label="그래프 노드 간격" type="range" min="25" max="240" step="5"
                    value={graphLayoutControls.spacing}
                    onChange={event => updateGraphLayoutControl('spacing', Number(event.target.value))} />
                </label>
                <label title="물리력과 부유 움직임의 세기">
                  <span>움직임</span><output>{graphLayoutControls.motion}%</output>
                  <input aria-label="그래프 움직임 세기" type="range" min="15" max="300" step="5"
                    value={graphLayoutControls.motion}
                    onChange={event => updateGraphLayoutControl('motion', Number(event.target.value))} />
                </label>
                <label title="전체 노드에 맞춘 뒤의 확대 배율">
                  <span>크기</span><output>{graphLayoutControls.size}%</output>
                  <input aria-label="그래프 크기" type="range" min="60" max="160" step="5"
                    value={graphLayoutControls.size}
                    onChange={event => updateGraphLayoutControl('size', Number(event.target.value))} />
                </label>
              </div>
            </div>
          )}

          {/* Working Now 오버레이 — 좌하단 */}
          {graphOverlayPanels.activity && workingNow.length > 0 && (
            <div className="graph-working-now" data-graph-fit-edge="left" style={{
              position: 'absolute', bottom: 14, left: 14, zIndex: 10,
              background: '#07071499', backdropFilter: 'blur(6px)',
              border: '1px solid #1a2a3a', borderRadius: 6,
              padding: '5px 8px', minWidth: 160, maxWidth: 240,
              fontFamily: "'JetBrains Mono', monospace",
              pointerEvents: 'none',
            }}>
              <div style={{ fontSize: 6.5, color: '#29B6F699', letterSpacing: 1.2, marginBottom: 4 }}>
                ▶ WORKING NOW ({workingNow.length})
              </div>
              {workingNow.map(w => (
                <div key={w.id} style={{ display: 'flex', flexDirection: 'column', marginBottom: 3 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{
                      width: 5, height: 5, borderRadius: '50%',
                      background: '#29B6F6', display: 'inline-block', flexShrink: 0,
                      boxShadow: '0 0 4px #29B6F688',
                      animation: 'pulse-dot 1.4s ease-in-out infinite',
                    }} />
                    <span style={{ fontSize: 8, color: '#8899bb', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {w.name}
                      {w.host && <span style={{ color: '#26C6DA66', fontSize: 7, marginLeft: 3 }}>[{w.host.split('.')[0]}]</span>}
                    </span>
                  </div>
                  {w.task && (
                    <div style={{
                      fontSize: 6.5, color: '#4a5a6a', marginLeft: 9,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      maxWidth: 200,
                    }}>
                      {w.task.length > 48 ? w.task.slice(0, 48) + '…' : w.task}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {mergedGraphData.nodes.length > 0 ? (
            <PhysicsGraph
              nodes={mergedGraphData.nodes}
              edges={mergedGraphData.edges}
              localHost={localHost}
              agents={agents}
              tasks={tasks}
              selectedId={selectedNodeId}
              compareId={compareNodeId}
              onSelect={onSelect}
              onCompare={onCompare}
              searchQuery={searchQuery}
              fitAllRef={fitAllRef}
              collapseAllGroupsRef={collapseAllGroupsRef}
              expandAllGroupsRef={expandAllGroupsRef}
              liveActivities={liveActivities}
              isMessages={isMessages}
              sessionStatusMap={sessionStatusMap}
              teamScores={teamScores}
              organizationScores={organizationScores}
              invocations={invocations}
              layoutControls={graphLayoutControls}
              groupAlignmentEnabled={groupAlignmentEnabled}
              groupLayoutFitRequest={groupLayoutFitRequest}
              showLiveActivityFeed={graphOverlayPanels.activity}
              showInactiveDetailNodes={showInactiveDetailNodes}
              hoverInspectorEnabled={hoverInspectorEnabled}
            />
          ) : (
            <div className="loading-overlay" role="status" aria-live="polite">
              <div className={`graph-empty-state ${dataState === 'unavailable' ? 'is-unavailable' : ''}`}>
                {dataState === 'unavailable' ? (
                  <>
                    <div className="graph-empty-state-kicker">CONNECTION DELAY</div>
                    <div className="graph-empty-state-title">NCO 그래프 응답을 아직 받지 못했습니다</div>
                    <p>그래프와 통신 데이터는 마지막 정상 스냅샷을 유지하며, 백그라운드에서 계속 재연결합니다.</p>
                    <button type="button" onClick={() => void refresh()}>지금 다시 시도</button>
                  </>
                ) : dataState === 'empty' ? (
                  <>
                    <div className="graph-empty-state-kicker">EMPTY SNAPSHOT</div>
                    <div className="graph-empty-state-title">표시할 그래프 노드가 없습니다</div>
                    <p>연결은 확인됐지만 현재 수집된 에이전트·팀·세션 데이터가 없습니다.</p>
                    <button type="button" onClick={() => void refresh()}>새로 고침</button>
                  </>
                ) : (
                  <>
                    <div className="graph-empty-state-kicker">CONNECTING</div>
                    <div className="graph-empty-state-title loading-text">NCO 상태를 확인하고 있습니다</div>
                    <p>그래프 스냅샷을 받는 즉시 현재 작업 흐름을 표시합니다.</p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 패널 리사이즈 핸들 (접힘 시 숨김) */}
        {!panelCollapsed && (
          <div
            className="panel-resize-handle"
            onMouseDown={onPanelDragStart}
            title="드래그하여 패널 너비 조절"
          />
        )}

        {/* 패널 접기/펼치기 토글 */}
        <button
          type="button"
          className={`panel-collapse-toggle ${panelCollapsed ? 'is-collapsed' : 'is-open'}`}
          onClick={() => setPanelCollapsed(v => !v)}
          title={panelCollapsed ? '패널 펼치기' : '패널 접기'}
          aria-label={panelCollapsed ? '오른쪽 패널 펼치기' : '오른쪽 패널 접기'}
          aria-expanded={!panelCollapsed}
        >
          {panelCollapsed ? '«' : '»'}
        </button>

        <div className={`right-panel-container ${panelCollapsed ? 'is-collapsed' : 'is-open'}`} style={{ width: panelCollapsed ? 0 : panelWidth, flexShrink: 0, height: '100%', overflow: 'hidden', display: 'flex', transition: panelDragging ? 'none' : 'width 0.22s ease' }}>
          <RightPanel
            agents={agents}
            tasks={tasks}
            sessions={sessions}
            heatmap={heatmap}
            isMessages={isMessages}
            subagents={subagents}
            meshSessions={meshSessions}
            connected={connected}
            dataState={dataState}
            fleetData={augmentedFleetData}
            selectedNodeId={selectedNodeId}
            compareNodeId={compareNodeId}
            projects={projects}
            liveActivities={liveActivities}
            memoryOverview={memoryOverview}
            contextNotes={contextNotes}
            collabEvents={collabEvents}
            teams={teams}
            organizations={organizations}
          />
        </div>
      </div>
        } />
        <Route path="/work-reports" element={<Suspense fallback={<RouteLoadingFallback />}><WorkReportsPage /></Suspense>} />
        <Route path="/goals" element={<Suspense fallback={<RouteLoadingFallback />}><GoalsPage /></Suspense>} />
        <Route path="/performance" element={<Suspense fallback={<RouteLoadingFallback />}><PerformancePage /></Suspense>} />
      </Routes>

      {/* ── 팀 / 회사(AX그룹) 생성 모달 ── */}
      {showTeamModal && (
        <TeamModalWithToast
          agents={agents}
          sessions={sessions.filter(s => !s.isNco)}
          organizations={organizations}
          onClose={() => setShowTeamModal(false)}
          refresh={refresh}
        />
      )}
      {showOrgModal && (
        <OrgModalWithToast onClose={() => setShowOrgModal(false)} refresh={refresh} />
      )}

      {/* ── Cmd+K 글로벌 태스크 검색 오버레이 ── */}
      {showSearch && (
        <div
          onClick={() => setShowSearch(false)}
          style={{
            position: 'fixed', inset: 0, background: '#000000aa', zIndex: 1000,
            display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 80,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 540, maxHeight: '60vh', background: '#0d0d1e',
              border: '1px solid #2a2a4e', borderRadius: 10,
              boxShadow: '0 24px 80px #000000cc', overflow: 'hidden',
              display: 'flex', flexDirection: 'column',
            }}
          >
            {/* 검색 입력 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: '1px solid #1a1a2e' }}>
              <span style={{ color: '#334', fontSize: 14 }}>🔍</span>
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="태스크 검색... (프롬프트, 에이전트, 상태)"
                style={{
                  flex: 1, background: 'transparent', border: 'none', outline: 'none',
                  color: '#8898aa', fontSize: 12, fontFamily: "'JetBrains Mono', monospace",
                }}
              />
              <span style={{ color: '#5a6a7a', fontSize: 9, fontFamily: "'JetBrains Mono', monospace", flexShrink: 0 }}>ESC</span>
            </div>
            {/* 결과 목록 */}
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {/* 에이전트 매칭 섹션 */}
              {searchAgents.length > 0 && (
                <div>
                  <div style={{ padding: '4px 14px 2px', color: '#5a6a7a', fontSize: 7.5, letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace", background: '#08081a', borderBottom: '1px solid #0c0c18' }}>
                    AGENTS
                  </div>
                  {searchAgents.map(agent => {
                    const sc = STATUS_COLOR[agent.status] ?? '#556';
                    return (
                      <div
                        key={agent.id}
                        onClick={() => { onSelect(agent.id); setShowSearch(false); setSearchQuery(''); }}
                        style={{ padding: '7px 14px', borderBottom: '1px solid #0c0c18', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#12122a')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: sc, flexShrink: 0, boxShadow: agent.status === 'working' ? `0 0 6px ${sc}` : undefined }} />
                        <span style={{ color: '#8898aa', fontSize: 10, fontWeight: 600 }}>{agent.id}</span>
                        {agent.role && <span style={{ color: '#6a7a8a', fontSize: 8 }}>{agent.role}</span>}
                        <span style={{ flex: 1 }} />
                        <span style={{ color: sc + 'aa', fontSize: 8 }}>{agent.status}</span>
                        {agent.successRate != null && (
                          <span style={{ color: '#7a8a9a', fontSize: 7.5, fontFamily: "'JetBrains Mono', monospace" }}>
                            {agent.successRate}%
                          </span>
                        )}
                        <span style={{ color: '#5a6a7a', fontSize: 8 }}>→ 선택</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {searchResults.length === 0 && searchAgents.length === 0 && (
                <div style={{ color: '#5a6a7a', fontSize: 10, textAlign: 'center', padding: 24 }}>결과 없음</div>
              )}
              {searchResults.length > 0 && searchAgents.length > 0 && (
                <div style={{ padding: '4px 14px 2px', color: '#5a6a7a', fontSize: 7.5, letterSpacing: 1, fontFamily: "'JetBrains Mono', monospace", background: '#08081a', borderBottom: '1px solid #0c0c18' }}>
                  TASKS
                </div>
              )}
              {searchResults.map(task => {
                const TCOLOR: Record<string, string> = { completed: '#66BB6A', failed: '#EF5350', running: '#29B6F6', pending: '#FFB74D' };
                const TICON: Record<string, string> = { completed: '✓', failed: '✗', running: '▶', pending: '⏳' };
                const tc = TCOLOR[task.status] ?? '#444';
                const diff = task.created_at ? Math.floor((Date.now() - parseNcoTs(task.created_at)) / 60000) : null;
                const ago = diff != null ? (diff < 60 ? `${diff}m` : `${Math.floor(diff/60)}h`) : '';
                return (
                  <div key={task.id}
                    onClick={() => setShowSearch(false)}
                    style={{
                      padding: '8px 14px', borderBottom: '1px solid #0c0c18', cursor: 'pointer',
                      transition: 'background 0.1s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#12122a')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <span style={{ color: tc, fontSize: 10, flexShrink: 0 }}>{TICON[task.status] ?? '○'}</span>
                      <span style={{ color: tc + 'cc', fontSize: 9, fontWeight: 600, flexShrink: 0 }}>
                        {task.assigned_to || task.provider}
                      </span>
                      <span style={{ color: tc + '77', fontSize: 8, background: tc + '18', borderRadius: 3, padding: '0 4px', flexShrink: 0 }}>
                        {task.status}
                      </span>
                      {task.duration_ms && task.duration_ms > 0 && (
                        <span style={{ color: '#5a6a7a', fontSize: 8, flexShrink: 0 }}>
                          {task.duration_ms < 1000 ? `${task.duration_ms}ms` : `${(task.duration_ms/1000).toFixed(1)}s`}
                        </span>
                      )}
                      <span style={{ flex: 1 }} />
                      {ago && <span style={{ color: '#5a6a7a', fontSize: 8, flexShrink: 0 }}>{ago} 전</span>}
                    </div>
                    <div style={{ color: '#5a6a8e', fontSize: 9, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', paddingLeft: 16 }}>
                      {task.prompt?.slice(0, 80) ?? '(프롬프트 없음)'}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ padding: '6px 14px', borderTop: '1px solid #0c0c18', color: '#5a6a7a', fontSize: 8, fontFamily: "'JetBrains Mono', monospace" }}>
              {searchResults.length}개 결과 · Cmd+K로 토글
            </div>
          </div>
        </div>
      )}
    </div>
    </ToastProvider>
  );
}

// ── 팀/회사 생성 모달 래퍼 — 생성 성공 시 toast + 그래프 즉시 갱신 ──
function TeamModalWithToast({ agents, sessions, organizations, onClose, refresh }: {
  agents: import('./types').AgentEntry[];
  sessions: import('./types').SessionEntry[];
  organizations: import('./types').OrganizationEntry[];
  onClose: () => void;
  refresh: () => void;
}) {
  const { toast } = useToast();
  return (
    <TeamEditorModal
      agents={agents}
      sessions={sessions}
      organizations={organizations}
      onClose={onClose}
      onCreated={name => {
        toast({ type: 'success', message: `팀 "${name}" 생성됨 — 그래프에 표시됩니다`, duration: 4000 });
        refresh();
      }}
    />
  );
}

function OrgModalWithToast({ onClose, refresh }: { onClose: () => void; refresh: () => void }) {
  const { toast } = useToast();
  return (
    <OrganizationModal
      onClose={onClose}
      onCreated={name => {
        toast({ type: 'success', message: `회사 "${name}" 생성됨 — 그래프에 표시됩니다`, duration: 4000 });
        refresh();
      }}
    />
  );
}
