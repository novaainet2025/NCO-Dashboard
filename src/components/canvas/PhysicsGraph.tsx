/**
 * PhysicsGraph v3 — Obsidian-style NCO Mesh 시각화
 * - 미니멀 점+선 그래프 (작은 원, 가는 직선)
 * - 허브 노드(provider) 중심 방사형 패턴
 * - 선택 시 보라/파랑 연결선 강조
 * - 배경 부유 파티클 (우주/별 느낌)
 */
import { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { STATUS_COLOR } from '../../types';
import type { GraphNode, GraphEdge, AgentEntry, TaskEntry } from '../../types';
import type { ActivityRecord, SessionStatus } from '../../hooks/useNCOGraph';
import { parseNcoTs } from '../../hooks/useNCOGraph';

// ── 상수 ─────────────────────────────────────────────────────────

const STATUS_BG: Record<string, string> = {
  working: '#0a1929',
  idle:    '#0a1a0a',
  online:  '#0a1a0a',
  offline: '#0d0d0d',
  error:   '#1a0808',
};

// Provider ID → 로고 파일 경로 (public/logos/ 기준)
// Codex = OpenAI 제품, Gemini = Google CLI (legacy, agy로 대체됨)
const PROVIDER_LOGO: Record<string, string> = {
  'claude-code':  '/logos/anthropic.svg',
  'opencode':     '/logos/opencode.svg',
  'codex':        '/logos/openai.svg',    // Codex CLI by OpenAI
  'gemini':       '/logos/google.svg',    // Gemini CLI (Google)
  'aider':        '/logos/aider.svg',
  'cursor-agent': '/logos/cursor.svg',
  'copilot':      '/logos/copilot.svg',
  'openrouter':   '/logos/openrouter.svg',
  'ollama':       '/logos/ollama.svg',
  'mlx':          '/logos/apple.svg',     // MLX = Apple MLX framework
  'remote-mlx':   '/logos/apple.svg',
  'agy':          '/logos/agy.svg',       // Anti-Gravity AI
  'hermes':       '/logos/hermes.svg',
  'openclaw':     '/logos/openclaw.svg',
  'higgsfield':   '/logos/higgsfield.svg',
  'nvidia':       '/logos/nvidia.svg',
};

// Role → fallback 아이콘 (로고 없는 경우용)
const ROLE_FALLBACK: Record<string, string> = {
  Commander: 'C', Architect: 'A', Designer: 'D',
  Engineer: 'E', Developer: 'E', Reviewer: 'R',
  Researcher: 'Rs', Reasoner: 'Rn', Generalist: 'G',
  ToolUser: 'T', BrowserAgent: 'B', Media: 'M',
  'Local LLM': 'L', Local: 'L', 'Image Gen': 'IG',
};

const NODE_R = 20;  // v3: 허브 노드 (Obsidian 스타일)

// v3: 디바이스별 노드 색상 (모듈 스코프 — 상태 업데이트에서도 접근)
const HOST_COLOR_MAP: Record<string, string> = {
  'nova-macstudio': '#5c6bc0',
  'kangnote': '#66BB6A',
  'snt': '#ef5350',
  'subnote': '#26C6DA',
  'gentop': '#FFB74D',
  'cli': '#78909C',
  'nco': '#42A5F5',
};
const SESSION_NODE_R = 10;
const TASK_NODE_R = 8;
const FILE_NODE_R = 4;
const HOST_NODE_R = 26;
// 팀/회사(AX그룹) 노드 크기 — 팀은 라운드 사각형(스테이지 바 내장), 회사는 대형 원
const TEAM_NODE_W = 92;
const TEAM_NODE_H = 48;
const ORG_NODE_R = 30;
// 워크플로우 5단계 순서 + 한글 라벨 (백엔드 classifyTaskStage와 동일 순서)
const TEAM_STAGES = ['discussion', 'design', 'implementation', 'review', 'verification'] as const;
const TEAM_STAGE_LABEL: Record<string, string> = {
  discussion: '토론', design: '설계', implementation: '구현', review: '리뷰', verification: '검증',
};
// 선택 시 방사형 강조 색상
const SELECT_COLOR = '#7C4DFF';  // 보라
const SELECT_GLOW = '#B388FF';

// 성공률 호(arc) path 계산
function arcPath(pct: number, r: number): string {
  if (pct <= 0) return '';
  const fraction = Math.min(pct / 100, 0.9999);
  const angle = fraction * 2 * Math.PI;
  const x = r * Math.sin(angle);
  const y = -r * Math.cos(angle);
  const large = angle > Math.PI ? 1 : 0;
  return `M 0 ${-r} A ${r} ${r} 0 ${large} 1 ${x} ${y}`;
}

// 마름모(다이아몬드) path 계산 — 세션 노드용
function diamondPath(r: number): string {
  return `M 0 ${-r} L ${r} 0 L 0 ${r} L ${-r} 0 Z`;
}

// 밀리초 → 사람이 읽기 쉬운 형식
function fmtMs(ms: number): string {
  if (!ms || ms <= 0) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m${Math.floor((ms % 60000) / 1000)}s`;
}

// 원격 호스트 에이전트 currentTask 요약 생성
function getRemoteTaskSummary(d: any): string {
  if (!d.currentTask) return '';
  const provider = d.id.startsWith('fleet:') ? d.id.split(':').pop() : '';
  const prompt = d.currentTask.trim().replace(/\s+/g, ' ');
  const slicedPrompt = prompt.length > 60 ? prompt.slice(0, 60) + '…' : prompt;
  const elapsedMs = d.since ? Date.now() - parseNcoTs(d.since) : 0;
  const elapsedStr = elapsedMs > 0 ? ` (${fmtMs(elapsedMs)})` : '';
  return `[${provider}] ${slicedPrompt}${elapsedStr}`;
}

// 경과 시간 계산 함수 (예: 3m, 45s)
function getElapsedTime(since: string | null | undefined): string {
  if (!since) return '';
  const ms = Date.now() - parseNcoTs(since);
  if (ms <= 0) return '';
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`;
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  return `${hours}h`;
}

// ── 타입 ─────────────────────────────────────────────────────────
interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  role: string;
  status: string;
  limited?: boolean;   // gate.available===false (statusline과 동일한 리밋 단일신호)
  score: number;
  enabled: boolean;
  taskCount: number;
  successRate: number;
  avgDurationMs: number;
  p95LatencyMs: number;
  currentTask: string | null;
  pendingCount: number;   // 대기 중 태스크 수
  nodeType: 'provider' | 'session' | 'nco-session' | 'task' | 'file' | 'team' | 'org';
  circuitState?: 'closed' | 'half-open' | 'open'; // CircuitBreaker
  consecutiveFailures: number; // 연속 실패 횟수
  lastError: string | null;    // 마지막 오류 메시지
  host?: string; // 세션 소속 디바이스
  failedLast24h: number; // 24h 실패 수
  recentDone?: boolean; // 최근 완료된 태스크 (잔상 페이드아웃)
  provider?: string;    // 태스크 노드 소속 프로바이더
  fullPrompt?: string;  // 태스크 전체 프롬프트
  cwd?: string;         // 세션 작업 디렉터리
  connectedSince?: string; // 세션 연결 시각
  homeX?: number;  // 초기 홈 위치 (출렁임 후 복귀용)
  homeY?: number;
  since?: string | null;
  taskId?: string | null;
  isStale?: boolean;
  // 팀/회사(AX그룹) 노드 전용
  teamWorkflow?: Record<string, { pending: number; running: number; completed: number; failed: number }>;
  teamMembers?: string[];
  teamColor?: string | null;
  teamCount?: number;   // org: 소속 팀 수
  orgId?: string | null; // team: 소속 회사
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  id: string;
  strength: number;
  active: boolean;  // 한쪽이라도 working이면 true
  edgeType?: 'task' | 'file' | 'session' | 'fleet' | 'ax' | 'team';
}

// CircuitBreaker 색상
const CB_COLOR: Record<string, string> = {
  closed: '#66BB6A',
  'half-open': '#FFB74D',
  open: '#EF5350',
};

interface PhysicsGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  localHost?: string;
  agents: AgentEntry[];
  tasks: TaskEntry[];
  selectedId: string | null;
  compareId?: string | null;
  onSelect: (id: string | null) => void;
  onCompare?: (id: string | null) => void;
  searchQuery?: string;
  fitAllRef?: React.MutableRefObject<(() => void) | null>;
  liveActivities?: Record<string, ActivityRecord[]>; // 세션별 실시간 도구 활동
  isMessages?: Array<{ id: string; from: string; to: string; text: string; ts: string }>; // IS 메시지
  sessionStatusMap?: Map<string, SessionStatus>; // IS 파싱 세션 상태
}

// ── 컴포넌트 ──────────────────────────────────────────────────────
export function PhysicsGraph(props: PhysicsGraphProps) {
  const { nodes, edges, agents, tasks, selectedId, compareId, onSelect, onCompare, searchQuery = '', fitAllRef, liveActivities = {}, isMessages = [], sessionStatusMap = new Map() } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const simRef = useRef<d3.Simulation<SimNode, SimLink> | null>(null);
  const gRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [showHelp, setShowHelp] = useState(false);

  // "?" 키로 단축키 도움말 토글
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) setShowHelp(v => !v);
      if (e.key === 'Escape') setShowHelp(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const agentMap = useRef<Map<string, AgentEntry>>(new Map());
  useEffect(() => {
    agentMap.current = new Map(agents.map(a => [a.id, a]));
  }, [agents]);

  // IS 활동 맵 ref — 상태 업데이트 effect에서 접근
  const isMessagesRef = useRef(isMessages);
  useEffect(() => { isMessagesRef.current = isMessages; }, [isMessages]);

  // IS-연결 호스트 Set ref — tick마다 재계산 방지 (isMessages 변경 시만 갱신)
  const isConnectedHostsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const hosts = new Set<string>();
    for (const msg of isMessages) {
      // from 호스트
      const mf = msg.from?.match(/^([a-z0-9-]+)-claude-\d+/);
      if (mf) hosts.add(mf[1].toLowerCase());
      // to 호스트 (원격 세션 간 직접 통신도 감지)
      const mt = (msg as any).to?.match?.(/^([a-z0-9-]+)-claude-\d+/);
      if (mt) hosts.add(mt[1].toLowerCase());
    }
    isConnectedHostsRef.current = hosts;
  }, [isMessages]);

  // 노드 ID 집합 안정 키 — 노드 추가/제거 시만 재빌드, 상태 변경으로는 리셋 안 됨
  // volatile 노드(task/file/sel-*)는 매 폴링마다 변동 → simulation 리셋 트리거에서 제외
  // provider/session/host/fleet 노드만 안정적 key로 사용하여 불필요한 전체 리셋 방지
  const VOLATILE_PREFIX = /^(task:|file:|sel-task:|sel-proj:)/;
  const nodeIdKey = useMemo(() => {
    return nodes
      .filter(n => !VOLATILE_PREFIX.test(n.id))
      .map(n => n.id).sort().join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes]);

  // 에이전트별 태스크 맵
  const tasksByAgent = useMemo(() => {
    const m = new Map<string, TaskEntry[]>();
    for (const t of tasks) {
      const key = t.assigned_to || t.provider;
      if (!key) continue;
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(t);
    }
    return m;
  }, [tasks]);

  // 컨테이너 크기 추적
  useEffect(() => {
    const el = svgRef.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setDims({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── SVG 초기화 ──────────────────────────────────────────────────
  useEffect(() => {
    if (nodes.length === 0 || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { w, h } = dims;

    // 줌/팬
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.05, 5])
      .on('zoom', (event) => { g.attr('transform', event.transform); });
    svg.call(zoom);

    const g = svg.append('g');
    gRef.current = g;

    // ── SVG defs ──────────────────────────────────────────────────
    const defs = svg.append('defs');

    // glow 필터
    const glow = defs.append('filter').attr('id', 'glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    glow.append('feGaussianBlur').attr('stdDeviation', '5').attr('result', 'blur');
    const glowMerge = glow.append('feMerge');
    glowMerge.append('feMergeNode').attr('in', 'blur');
    glowMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // 강한 glow (선택 상태)
    const glowStrong = defs.append('filter').attr('id', 'glow-strong').attr('x', '-80%').attr('y', '-80%').attr('width', '260%').attr('height', '260%');
    glowStrong.append('feGaussianBlur').attr('stdDeviation', '10').attr('result', 'blur');
    const gsm = glowStrong.append('feMerge');
    gsm.append('feMergeNode').attr('in', 'blur');
    gsm.append('feMergeNode').attr('in', 'SourceGraphic');

    // 엣지 화살표 마커
    defs.append('marker')
      .attr('id', 'arrow-idle')
      .attr('viewBox', '0 -4 8 8')
      .attr('refX', NODE_R + 9)
      .attr('refY', 0)
      .attr('markerWidth', 5)
      .attr('markerHeight', 5)
      .attr('orient', 'auto')
      .append('path').attr('d', 'M0,-4L8,0L0,4').attr('fill', '#2a3a50');

    defs.append('marker')
      .attr('id', 'arrow-active')
      .attr('viewBox', '0 -4 8 8')
      .attr('refX', NODE_R + 9)
      .attr('refY', 0)
      .attr('markerWidth', 5)
      .attr('markerHeight', 5)
      .attr('orient', 'auto')
      .append('path').attr('d', 'M0,-4L8,0L0,4').attr('fill', '#29B6F6aa');

    // working 전용 강화 glow 필터
    const glowWork = defs.append('filter').attr('id', 'glow-working').attr('x', '-60%').attr('y', '-60%').attr('width', '220%').attr('height', '220%');
    glowWork.append('feGaussianBlur').attr('stdDeviation', '6').attr('result', 'blur');
    glowWork.append('feFlood').attr('flood-color', '#22d3ee').attr('flood-opacity', '0.35');
    glowWork.append('feComposite').attr('in2', 'blur').attr('operator', 'in').attr('result', 'colored');
    const gwMerge = glowWork.append('feMerge');
    gwMerge.append('feMergeNode').attr('in', 'colored');
    gwMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    // CSS 애니메이션
    defs.append('style').text(`
      @keyframes dash-flow {
        from { stroke-dashoffset: 12; }
        to   { stroke-dashoffset: 0; }
      }
      @keyframes pulse-soft {
        0%, 100% { opacity: 0.6; }
        50%      { opacity: 1.0; }
      }
      @keyframes pulse-ring-expand {
        0%   { r: ${NODE_R + 2}; stroke-opacity: 0.6; }
        100% { r: ${NODE_R + 18}; stroke-opacity: 0; }
      }
      .edge-active {
        animation: dash-flow 0.8s linear infinite;
      }
      .pulse-soft {
        animation: pulse-soft 3s ease-in-out infinite;
      }
      .pulse-ring {
        animation: pulse-ring-expand 1.8s ease-out infinite;
      }
      @keyframes error-blink {
        0%, 100% { stroke-opacity: 0.6; }
        50%      { stroke-opacity: 1.0; stroke: #FF1744; }
      }
      .error-blink-anim {
        animation: error-blink 1.5s ease-in-out infinite;
      }
      /* floating: 별도 rAF 루프에서 .node-body에 미세 translate 적용 — D3 외부 <g> transform과 충돌 없음 */
      .comm-active {
        animation: comm-flow 1.2s linear infinite;
        filter: url(#glow-working);
      }
      @keyframes comm-flow {
        to { stroke-dashoffset: -24; }
      }
      @keyframes cyan-pulse-glow {
        0%, 100% {
          stroke: #22d3ee;
          stroke-width: 2.5px;
          filter: drop-shadow(0 0 2px #22d3ee) drop-shadow(0 0 4px #22d3ee);
        }
        50% {
          stroke: #22d3ee;
          stroke-width: 4.5px;
          filter: drop-shadow(0 0 6px #22d3ee) drop-shadow(0 0 12px #22d3ee);
        }
      }
      @keyframes red-glow-pulse {
        0%, 100% {
          stroke: #ef4444;
          stroke-width: 2px;
          filter: drop-shadow(0 0 2px #ef4444) drop-shadow(0 0 4px #ef4444);
        }
        50% {
          stroke: #ef4444;
          stroke-width: 3.5px;
          filter: drop-shadow(0 0 5px #ef4444) drop-shadow(0 0 8px #ef4444);
        }
      }
      .node-working {
        animation: cyan-pulse-glow 1.8s ease-in-out infinite;
      }
      .node-error {
        animation: red-glow-pulse 1.8s ease-in-out infinite;
      }
    `);

    // ── 파티클 레이어 ─────────────────────────────────────────────
    const particleLayer = g.append('g').attr('class', 'particles');

    // 배경 별(starfield) — 랜덤 위치의 작은 점 (zoom/pan과 함께 이동)
    const starCount = 300;
    const starGroup = g.insert('g', ':first-child').attr('class', 'starfield');
    for (let i = 0; i < starCount; i++) {
      const sx = (Math.random() - 0.5) * w * 3;
      const sy = (Math.random() - 0.5) * h * 3;
      const sr = 0.5 + Math.random() * 1.2;
      const so = 0.08 + Math.random() * 0.18;
      starGroup.append('circle')
        .attr('cx', sx).attr('cy', sy).attr('r', sr)
        .attr('fill', '#ffffff').attr('opacity', so);
    }

    // 미니멀 버스트 함수
    const emitBurst = (cx: number, cy: number, count: number, baseColor?: string) => {
      const color = baseColor ?? SELECT_COLOR;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const dist = 15 + Math.random() * 30;
        particleLayer.append('circle')
          .attr('cx', cx).attr('cy', cy)
          .attr('r', 1 + Math.random() * 2)
          .attr('fill', color).attr('opacity', 0.8)
          .transition().delay(Math.random() * 100)
          .duration(400 + Math.random() * 300)
          .ease(d3.easeCubicOut)
          .attr('cx', cx + Math.cos(angle) * dist)
          .attr('cy', cy + Math.sin(angle) * dist)
          .attr('r', 0).attr('opacity', 0).remove();
      }
    };

    const emitDragSpark = (cx: number, cy: number, color: string) => {
      for (let i = 0; i < 2; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 6 + Math.random() * 12;
        particleLayer.append('circle')
          .attr('cx', cx).attr('cy', cy)
          .attr('r', 0.8 + Math.random() * 1.2)
          .attr('fill', color).attr('opacity', 0.6)
          .transition().duration(250 + Math.random() * 150)
          .ease(d3.easeCubicOut)
          .attr('cx', cx + Math.cos(angle) * dist)
          .attr('cy', cy + Math.sin(angle) * dist)
          .attr('r', 0).attr('opacity', 0).remove();
      }
    };

    // ── 시뮬레이션 노드 생성 ──────────────────────────────────────
    const existingNodes = simRef.current?.nodes() ?? [];
    const existingMap = new Map(existingNodes.map(n => [n.id, n]));

    const HOST_COLORS = HOST_COLOR_MAP;
    const HOST_STROKE = HOST_COLOR_MAP;

    // 그룹 헐(hull) 레이어 — 노드 아래에 배경으로 렌더
    const hullGroup = g.append('g').attr('class', 'hulls');

    const simNodes: SimNode[] = nodes.map((n, i) => {
      const existing = existingMap.get(n.id);
      const agent = agentMap.current.get(n.id);
      const isSession = n.type === 'session' || n.type === 'nco-session';
      const isTask = n.type === 'task';
      const isFile = n.type === 'file';
      const isTeam = n.type === 'team';
      const isOrg = n.type === 'nova-ax';
      // 로컬/원격 호스트 판정 + 중앙/링 배치
      const localHost = props.localHost ?? nodes.find(m => m.type === 'nco-session')?.data?.host as string ?? 'nco';
      const isLocalHost = (h: string) => h === localHost || h === 'nova-macstudio' || h === 'nco' || !h;
      const remoteHosts = [...new Set(
        nodes.filter(m => m.data?.host && !isLocalHost(m.data.host as string))
          .map(m => m.data!.host as string)
      )].sort();
      const nodeHost = (n.data?.host as string) ?? '';
      const isLocal = isLocalHost(nodeHost);

      const localSessionNodes = nodes.filter(m =>
        (m.type === 'session' || m.type === 'nco-session') && isLocalHost(m.data?.host as string ?? '')
      );
      const localProviders = nodes.filter(m =>
        m.type === 'provider' && !m.id.startsWith('fleet:') && isLocalHost(m.data?.host as string ?? '')
      );
      const localProvIdx = localProviders.indexOf(n);
      const localProvCount = Math.max(localProviders.length, 1);
      const remoteHostIdx = remoteHosts.indexOf(nodeHost);
      const remoteHostAngle = remoteHosts.length > 0
        ? (remoteHostIdx / remoteHosts.length) * 2 * Math.PI - Math.PI / 2
        : 0;
      const sameRemoteProvs = nodes.filter(m =>
        m.type === 'provider' && (m.data?.host ?? '') === nodeHost
      );
      const remoteProvIdx = sameRemoteProvs.indexOf(n);
      const remoteProvCount = Math.max(sameRemoteProvs.length, 1);

      let angle: number;
      let defaultR: number;
      if (isTeam || isOrg) {
        // 팀/회사: 상단 영역에 가로 분산 배치 (position은 서버가 지정, 폴백만 계산)
        const orgTeamNodes = nodes.filter(m => m.type === 'team' || m.type === 'nova-ax');
        const otIdx = Math.max(orgTeamNodes.indexOf(n), 0);
        angle = Math.PI * 1.5 + (otIdx / Math.max(orgTeamNodes.length, 1) - 0.5) * 0.9;
        defaultR = isOrg ? 320 : 260;
      } else if (isTask || isFile) {
        angle = (i / nodes.length) * 2 * Math.PI;
        defaultR = 150;
      } else if (isLocal) {
        if (isSession) {
          const idx = localSessionNodes.indexOf(n);
          angle = (idx / Math.max(localSessionNodes.length, 1)) * 2 * Math.PI - Math.PI / 2;
          defaultR = 60;
        } else {
          angle = (localProvIdx / localProvCount) * 2 * Math.PI;
          defaultR = 180;
        }
      } else {
        if (isSession) {
          angle = remoteHostAngle;
          defaultR = 380;
        } else {
          angle = remoteHostAngle + (remoteProvIdx / remoteProvCount - 0.5) * 0.8;
          defaultR = 380;
        }
      }
      // pending count from tasks
      const agentTaskList = tasksByAgent.get(n.id) ?? [];
      const pendingCount = agentTaskList.filter(t => t.status === 'pending').length;
      const health = agent?.health as any;
      return {
        id: n.id,
        label: n.data.label as string ?? n.id,
        role: (n.data.role as string) ?? (isSession ? 'Session' : isTask ? 'Task' : isFile ? 'File' : isTeam ? 'Team' : isOrg ? 'Company' : 'Agent'),
        status: agent?.status ?? (n.data.status as string ?? 'online'),
        limited: ((agent as any)?.gate?.available === false) || (n.data.limited as boolean ?? false),
        score: (n.data.score as number) ?? 0,
        enabled: n.data.enabled !== false,
        taskCount: (n.data.taskCount as number) ?? 0,
        successRate: (n.data.successRate as number) ?? 0,
        avgDurationMs: agent?.avgDurationMs ?? (n.data.avgDurationMs as number) ?? 0,
        p95LatencyMs: agent?.p95LatencyMs ?? 0,
        currentTask: agent?.currentTask ?? (n.data.currentTask as string | null) ?? null,
        pendingCount,
        nodeType: (n.type === 'nco-session' ? 'nco-session' : isSession ? 'session' : isTask ? 'task' : isFile ? 'file' : isTeam ? 'team' : isOrg ? 'org' : 'provider') as SimNode['nodeType'],
        circuitState: health?.circuitState ?? 'closed',
        consecutiveFailures: health?.consecutiveFailures ?? 0,
        lastError: health?.lastError ?? null,
        host: (isTask || isFile || isTeam || isOrg) ? undefined : ((n.data.host as string) || 'nco'),
        failedLast24h: (n.data.failedLast24h as number) ?? agent?.failedLast24h ?? 0,
        recentDone: isTask ? !!(n.data.recentDone) : undefined,
        provider: isTask ? (n.data.provider as string | undefined) : undefined,
        fullPrompt: isTask ? (n.data.fullPrompt as string | undefined) : undefined,
        cwd: isSession ? (n.data.cwd as string | undefined) : undefined,
        connectedSince: isSession ? (n.data.connectedSince as string | undefined) : undefined,
        x: existing?.x ?? n.position.x ?? (Math.cos(angle) * defaultR + w / 2),
        y: existing?.y ?? n.position.y ?? (Math.sin(angle) * defaultR + h / 2),
        vx: existing?.vx ?? 0,
        vy: existing?.vy ?? 0,
        fx: undefined,
        fy: undefined,
        homeX: existing?.homeX ?? n.position.x ?? (Math.cos(angle) * defaultR + w / 2),
        homeY: existing?.homeY ?? n.position.y ?? (Math.sin(angle) * defaultR + h / 2),
        since: (n.data.since as string | null) ?? null,
        taskId: (n.data.taskId as string | null) ?? null,
        isStale: !!n.data.isStale,
        teamWorkflow: isTeam ? (n.data.workflow as SimNode['teamWorkflow']) : undefined,
        teamMembers: isTeam ? ((n.data.members as string[]) ?? []) : undefined,
        teamColor: isTeam ? ((n.data.color as string | null) ?? null) : undefined,
        teamCount: isOrg ? ((n.data.teamCount as number) ?? 0) : undefined,
        orgId: isTeam ? ((n.data.organizationId as string | null) ?? null) : undefined,
      };
    });

    const nodeById = new Map(simNodes.map(n => [n.id, n]));

    const simLinks: SimLink[] = edges
      .filter(e => nodeById.has(e.source) && nodeById.has(e.target))
      .map(e => {
        const src = nodeById.get(e.source);
        const tgt = nodeById.get(e.target);
        const et = e.data?.type as string | undefined;
        // sel-task/sel-proj 엣지: 강한 탄성 (부모 근처 유지)
        const isSelEdge = e.id.startsWith('sel-task-e:') || e.id.startsWith('sel-proj-e:');
        const isTaskEdge = src?.nodeType === 'task' || tgt?.nodeType === 'task';
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          strength: isSelEdge ? 0.6 : isTaskEdge ? 0.4
            : (et === 'ax' || et === 'team') ? 0.35
            : (src?.nodeType === 'nco-session' || tgt?.nodeType === 'nco-session') ? 0.8
            : (src?.nodeType === 'session' || tgt?.nodeType === 'session') ? 0.5
            : Math.min((e.style?.strokeWidth ?? 1) / 5, 0.5),
          active: src?.status === 'working' || tgt?.status === 'working',
          edgeType: (et === 'task' || et === 'file' || et === 'session' || et === 'fleet' || et === 'ax' || et === 'team')
            ? et as SimLink['edgeType']
            : (src?.nodeType === 'task' || tgt?.nodeType === 'task' ? 'task'
              : src?.nodeType === 'file' || tgt?.nodeType === 'file' ? 'file'
              : undefined),
        };
      });

    // ── d3 force 시뮬레이션 ──────────────────────────────────────
    simRef.current?.stop();

    // 클러스터(host) 간 반발력 — 동적 반경 기반으로 클러스터 겹침 방지
    const isLocalHost = (h: string | undefined) => !h || h === 'nco' || h === 'nova-macstudio';
    const clusterSeparation = () => {
      const alpha = sim.alpha();
      if (alpha < 0.005) return; // 안정 시 비활성 → 무한 확산 방지
      // 호스트별 무게중심 + 동적 반경 계산 (모든 노드 포함)
      // org 그룹(회사+팀)도 클러스터로 편입 — 그룹 영역끼리 겹침 방지 (가독성)
      const clusterKeyOf = (n: SimNode): string | null =>
        n.host ? n.host
        : n.nodeType === 'org' ? `orggrp:${n.id.replace(/^org:/, '')}`
        : n.nodeType === 'team' ? `orggrp:${n.orgId ?? 'none'}`
        : null;
      const hostCentroids = new Map<string, { x: number; y: number; count: number; nodes: SimNode[]; radius: number }>();
      simNodes.forEach(n => {
        const key = clusterKeyOf(n);
        if (!key) return;
        const entry = hostCentroids.get(key);
        if (entry) {
          entry.x += (n.x ?? 0);
          entry.y += (n.y ?? 0);
          entry.count++;
          entry.nodes.push(n);
        } else {
          hostCentroids.set(key, { x: n.x ?? 0, y: n.y ?? 0, count: 1, nodes: [n], radius: 0 });
        }
      });
      hostCentroids.forEach(v => { v.x /= v.count; v.y /= v.count; });

      // 각 클러스터의 실제 반경 계산 (centroid → 가장 먼 노드 거리)
      hostCentroids.forEach(cluster => {
        let maxR = 0;
        cluster.nodes.forEach(n => {
          const dx = (n.x ?? 0) - cluster.x;
          const dy = (n.y ?? 0) - cluster.y;
          const r = Math.sqrt(dx * dx + dy * dy);
          if (r > maxR) maxR = r;
        });
        cluster.radius = Math.max(maxR, 40); // 최소 반경 40px
      });

      // 클러스터 중심 간 반발 — 동적 minDist = radiusA + radiusB + padding
      const PADDING = 80;  // 최소 여백 (축소: 무한 확산 방지)
      const hosts = [...hostCentroids.keys()];
      for (let i = 0; i < hosts.length; i++) {
        for (let j = i + 1; j < hosts.length; j++) {
          const ha = hostCentroids.get(hosts[i])!;
          const hb = hostCentroids.get(hosts[j])!;
          const minDist = ha.radius + hb.radius + PADDING;
          const dx = hb.x - ha.x;
          const dy = hb.y - ha.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist < minDist) {
            const overlap = (minDist - dist) / minDist;
            // alpha 비례 감쇠: 안정 시 force 자연 소멸
            const strength = (0.06 + overlap * 0.12) * Math.min(alpha * 10, 1);
            const force = (minDist - dist) / dist * strength;
            const fx = dx * force;
            const fy = dy * force;
            ha.nodes.forEach(n => { n.vx = (n.vx ?? 0) - fx; n.vy = (n.vy ?? 0) - fy; });
            hb.nodes.forEach(n => { n.vx = (n.vx ?? 0) + fx; n.vy = (n.vy ?? 0) + fy; });
          }
          // 최대 거리 제한: 클러스터 간 거리가 maxDist 초과 시 서로 끌어당김
          const MAX_DIST = Math.max(minDist * 2.5, 400);
          if (dist > MAX_DIST) {
            const pull = (dist - MAX_DIST) / dist * 0.03 * Math.min(alpha * 10, 1);
            const px = dx * pull;
            const py = dy * pull;
            ha.nodes.forEach(n => { n.vx = (n.vx ?? 0) + px; n.vy = (n.vy ?? 0) + py; });
            hb.nodes.forEach(n => { n.vx = (n.vx ?? 0) - px; n.vy = (n.vy ?? 0) - py; });
          }
        }
      }
    };

    // fleet 엣지와 일반 엣지의 링크 거리 분리:
    //  - task/file 노드 ↔ provider: 75px / 55px (provider 가까이 붙음)
    //  - fleet host ↔ provider/session: 70px (ring 패턴 방지, 타이트 클러스터)
    //  - 로컬 provider ↔ provider: 200px (기존)
    const linkDistanceFn = (d: SimLink) => {
      const srcId = typeof d.source === 'string' ? d.source : (d.source as SimNode).id;
      const tgtId = typeof d.target === 'string' ? d.target : (d.target as SimNode).id;
      const srcN = nodeById.get(srcId);
      const tgtN = nodeById.get(tgtId);
      if (srcN?.nodeType === 'task' || tgtN?.nodeType === 'task') return 55;
      if (srcN?.nodeType === 'file' || tgtN?.nodeType === 'file') return 40;
      // 회사 ↔ 팀: 조직 계층 간격 / 팀 ↔ 멤버: 멤버십 간격
      if (d.edgeType === 'ax') return 110;
      if (d.edgeType === 'team') return 130;
      if (srcId.startsWith('fleet:') || tgtId.startsWith('fleet:')) return 55;
      // session ↔ provider: 중간 거리 (세션이 클러스터 중심에 위치하도록)
      if (srcN?.nodeType === 'session' || tgtN?.nodeType === 'session') return 60;
      return 160; // provider ↔ provider: 넉넉한 간격
    };

    // 경계 제한 force — 노드가 중심에서 maxRadius 이상 벗어나면 선형 복귀력 적용
    const boundaryForce = () => {
      const cx = w / 2, cy = h / 2;
      const maxRadius = Math.min(w, h) * 0.42;
      simNodes.forEach(n => {
        const dx = (n.x ?? cx) - cx;
        const dy = (n.y ?? cy) - cy;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > maxRadius) {
          // alpha 무관 상시 복귀력 — 무한 확산 방지의 핵심 안전장치
          const pull = (dist - maxRadius) * 0.02;
          n.vx = (n.vx ?? 0) - (dx / dist) * pull;
          n.vy = (n.vy ?? 0) - (dy / dist) * pull;
        }
      });
    };

    // 드래그 체인 팔로우용 공유 상태
    let dragGroup: SimNode[] = [];
    let dragOffsets: Array<{ dx: number; dy: number }> = [];
    const dragLeader = { active: false, x: 0, y: 0 };

    // ── 부유 출렁임 force (brownian drift) ─────────────────────────
    // 각 노드에 sin/cos 기반 미세 속도를 주입하여 물 위를 떠다니는 느낌
    // 탄성: velocity에 가산 → D3 physics가 자연스러운 탄성 + velocityDecay가 감쇠
    const floatForce = () => {
      const t = performance.now() / 1000;
      simNodes.forEach((n, i) => {
        if (n.fx != null) return; // 드래그 중 스킵
        const isWorking = n.status === 'working';
        const amp = isWorking ? 0.18 : 0.06;     // 미세한 출렁임
        const spd = isWorking ? 1.2 : 0.35;      // working: 빠른 출렁임
        const ph = i * 1.618;                     // 황금비 위상차
        const vx = Math.sin(t * spd + ph) * amp + Math.cos(t * spd * 0.6 + ph * 2.3) * amp * 0.4;
        const vy = Math.cos(t * spd * 0.7 + ph + 1.2) * amp + Math.sin(t * spd * 0.4 + ph * 1.9) * amp * 0.35;
        n.vx = (n.vx ?? 0) + vx;
        n.vy = (n.vy ?? 0) + vy;
      });
    };

    // ── 1:1 페어 맵 구축 (nco-session ↔ provider, session ↔ fleet) ──
    const sessionPairMap = new Map<string, string>(); // session.id → paired provider.id
    const providerPairMap = new Map<string, string>(); // provider.id → paired session.id
    simLinks.forEach(l => {
      const sId = typeof l.source === 'string' ? l.source : (l.source as SimNode).id;
      const tId = typeof l.target === 'string' ? l.target : (l.target as SimNode).id;
      const sN = nodeById.get(sId);
      const tN = nodeById.get(tId);
      if (!sN || !tN) return;
      // nco-session → provider 또는 session → fleet:provider
      if ((sN.nodeType === 'nco-session' || sN.nodeType === 'session') && tN.nodeType === 'provider') {
        sessionPairMap.set(sId, tId);
        providerPairMap.set(tId, sId);
      }
      if ((tN.nodeType === 'nco-session' || tN.nodeType === 'session') && sN.nodeType === 'provider') {
        sessionPairMap.set(tId, sId);
        providerPairMap.set(sId, tId);
      }
    });

    // 같은 host 그룹 내 인력 (세션 중심 배치 + 클러스터 응집)
    const clusterGravity = () => {
      // ── 1) 호스트별 프로바이더-only 무게중심 + 전체 무게중심 ──
      const hostProvCenters = new Map<string, { x: number; y: number; count: number }>();
      const hostAllCenters = new Map<string, { x: number; y: number; count: number }>();
      simNodes.forEach(n => {
        if (!n.host) return;
        // 전체 무게중심
        const all = hostAllCenters.get(n.host);
        if (all) { all.x += (n.x ?? 0); all.y += (n.y ?? 0); all.count++; }
        else hostAllCenters.set(n.host, { x: n.x ?? 0, y: n.y ?? 0, count: 1 });
        // 프로바이더-only 무게중심 (세션 중심 배치용)
        if (n.nodeType === 'provider') {
          const prov = hostProvCenters.get(n.host);
          if (prov) { prov.x += (n.x ?? 0); prov.y += (n.y ?? 0); prov.count++; }
          else hostProvCenters.set(n.host, { x: n.x ?? 0, y: n.y ?? 0, count: 1 });
        }
      });
      hostProvCenters.forEach(v => { v.x /= v.count; v.y /= v.count; });
      hostAllCenters.forEach(v => { v.x /= v.count; v.y /= v.count; });

      // ── 2) 세션 → 프로바이더 무게중심으로 강한 인력 (세션이 클러스터 중앙에 위치) ──
      simNodes.forEach(n => {
        if (!n.host) return;
        if (n.nodeType === 'session') {
          // 세션 → 같은 호스트 프로바이더들의 무게중심으로 이동
          const provCenter = hostProvCenters.get(n.host);
          if (provCenter && provCenter.count > 0) {
            const dx = provCenter.x - (n.x ?? 0);
            const dy = provCenter.y - (n.y ?? 0);
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            if (dist > 5) {
              // 매우 강한 인력: 세션이 프로바이더 클러스터 정중앙에 위치
              const f = Math.min(dist * 0.08, 6.0);
              n.vx = (n.vx ?? 0) + (dx / dist) * f;
              n.vy = (n.vy ?? 0) + (dy / dist) * f;
            }
          } else {
            // 프로바이더가 없으면 (원격 세션) 1:1 페어 바인딩
            const pairedId = sessionPairMap.get(n.id);
            if (pairedId) {
              const paired = nodeById.get(pairedId);
              if (paired) {
                const dx = (paired.x ?? 0) - (n.x ?? 0);
                const dy = (paired.y ?? 0) - (n.y ?? 0);
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                if (dist > 5) {
                  const f = Math.min(dist * 0.04, 3.0);
                  n.vx = (n.vx ?? 0) + (dx / dist) * f;
                  n.vy = (n.vy ?? 0) + (dy / dist) * f;
                }
              }
            }
          }
        }
      });

      // ── 3) 클러스터 응집: 같은 host 노드 → 클러스터 전체 무게중심 ──
      simNodes.forEach(n => {
        if (!n.host) return;
        const cc = hostAllCenters.get(n.host);
        if (!cc) return;
        const dx = cc.x - (n.x ?? 0);
        const dy = cc.y - (n.y ?? 0);
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > 20) {
          const f = Math.min(dist * 0.008, 0.8);
          n.vx = (n.vx ?? 0) + (dx / dist) * f;
          n.vy = (n.vy ?? 0) + (dy / dist) * f;
        }
      });

      // ── 4) 멀티세션 호스트: 세션끼리 응집 (kangnote, subnote) ──
      const hostSessions = new Map<string, SimNode[]>();
      simNodes.forEach(n => {
        if (n.nodeType !== 'session') return;
        if (!n.host) return;
        if (!hostSessions.has(n.host)) hostSessions.set(n.host, []);
        hostSessions.get(n.host)!.push(n);
      });
      hostSessions.forEach((sessions) => {
        if (sessions.length < 2) return;
        const cx = sessions.reduce((s, n) => s + (n.x ?? 0), 0) / sessions.length;
        const cy = sessions.reduce((s, n) => s + (n.y ?? 0), 0) / sessions.length;
        sessions.forEach(n => {
          const dx = cx - (n.x ?? 0);
          const dy = cy - (n.y ?? 0);
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist > 10) {
            const f = Math.min(dist * 0.015, 0.8);
            n.vx = (n.vx ?? 0) + (dx / dist) * f;
            n.vy = (n.vy ?? 0) + (dy / dist) * f;
          }
        });
      });

      // 드래그 체인 팔로우: 드래그 중이면 각 그룹 노드에 순차 인력 적용
      if (dragLeader.active && dragGroup.length > 0) {
        dragGroup.forEach((n, i) => {
          let targetX = 0;
          let targetY = 0;
          
          if (i === 0) {
            // 첫 번째 노드는 드래그 리더를 직접 따름
            targetX = dragLeader.x + dragOffsets[0].dx;
            targetY = dragLeader.y + dragOffsets[0].dy;
          } else {
            // 이후 노드는 체인 앞자리 노드(i-1)의 실시간 위치를 기준으로 상대 오프셋만큼 따름
            const prevNode = dragGroup[i - 1];
            const relOffsetX = dragOffsets[i].dx - dragOffsets[i - 1].dx;
            const relOffsetY = dragOffsets[i].dy - dragOffsets[i - 1].dy;
            targetX = (prevNode.x ?? 0) + relOffsetX;
            targetY = (prevNode.y ?? 0) + relOffsetY;
          }
          
          const dx = targetX - (n.x ?? 0);
          const dy = targetY - (n.y ?? 0);
          const dist = Math.hypot(dx, dy) || 1;
          
          // 지수 감쇠 지연 계수: 체인의 앞단에서 뒷단으로 갈수록 인장 계수를 줄여서 시차 지연을 극대화
          const k = Math.max(0.04, 0.45 * Math.pow(0.65, i));
          
          // 가감속 탄성 완화 곡선 (Ease curve):
          // - 가까울 때 (dist < 50): 충격을 완화하고 부드럽게 감속(soft-settle)하기 위해 거리에 비례하여 탄성을 1.6승 감쇠 (흔들림/진동 방지)
          // - 멀어질 때 (dist >= 50): 드래그를 빠르게 따라잡도록 탄성을 비선형으로 점진 가속 (찢어짐 방지)
          const easePower = dist < 50
            ? Math.pow(dist / 50, 1.6)
            : 1.0 + (dist - 50) * 0.008;
            
          if (dist > 1.5) {
            const f = dist * k * easePower;
            n.vx = (n.vx ?? 0) + (dx / dist) * f;
            n.vy = (n.vy ?? 0) + (dy / dist) * f;
          }
        });
      }
    };

    // 로컬→중앙, 원격→링 유지 force (alpha 비례 감쇠 → 안정 시 떨림 방지)
    const centerRingForce = () => {
      const alpha = sim.alpha();
      if (alpha < 0.002) return; // 거의 정지 시 force 비활성 (0.003 alphaTarget 대응)
      const cx = w / 2, cy = h / 2;
      const ringR = Math.min(w, h) * 0.42;
      const remoteHostList = [...new Set(
        simNodes.filter(nd => nd.host && !['nco', 'nova-macstudio', ''].includes(nd.host))
          .map(nd => nd.host!)
      )].sort();

      // 원격 호스트별 노드 수 계산 → 각도를 노드 수에 비례 배분
      const hostNodeCounts = new Map<string, number>();
      remoteHostList.forEach(host => {
        hostNodeCounts.set(host, simNodes.filter(n => n.host === host).length);
      });
      const totalRemoteNodes = [...hostNodeCounts.values()].reduce((a, b) => a + b, 0) || 1;

      // 각도 배분: 각 클러스터에 노드 수 비례 호(arc) 할당 + 최소 간격 보장
      const MIN_GAP_RAD = Math.PI / 8; // 최소 22.5° 간격
      const ringTargets = new Map<string, { x: number; y: number }>();
      let currentAngle = -Math.PI / 2; // 12시 방향 시작
      remoteHostList.forEach(host => {
        const count = hostNodeCounts.get(host) ?? 1;
        // 이 클러스터가 차지하는 호 비율 + 최소 간격
        const arcSpan = Math.max(
          (count / totalRemoteNodes) * (2 * Math.PI - MIN_GAP_RAD * remoteHostList.length),
          MIN_GAP_RAD
        );
        const targetAngle = currentAngle + arcSpan / 2;
        ringTargets.set(host, {
          x: cx + Math.cos(targetAngle) * ringR,
          y: cy + Math.sin(targetAngle) * ringR,
        });
        currentAngle += arcSpan + MIN_GAP_RAD;
      });

      simNodes.forEach(nd => {
        const isLocalN = !nd.host || nd.host === 'nco' || nd.host === 'nova-macstudio';
        if (isLocalN) {
          const dx = cx - (nd.x ?? 0);
          const dy = cy - (nd.y ?? 0);
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const f = Math.min(dist * 0.0002, 0.06) * alpha;
          nd.vx = (nd.vx ?? 0) + dx * f;
          nd.vy = (nd.vy ?? 0) + dy * f;
        } else if (nd.host && ringTargets.has(nd.host)) {
          // 원격 클러스터: 세션 노드만 링 타겟으로 이동
          // 프로바이더는 clusterGravity가 세션 주위로 배치 → 링 형성 방지
          if (nd.nodeType !== 'session' && nd.nodeType !== 'nco-session') return;
          const target = ringTargets.get(nd.host)!;
          const dx = target.x - (nd.x ?? 0);
          const dy = target.y - (nd.y ?? 0);
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const f = Math.min(dist * 0.0004, 0.08) * alpha;
          nd.vx = (nd.vx ?? 0) + dx * f;
          nd.vy = (nd.vy ?? 0) + dy * f;
        }
      });
    };

    const sim = d3.forceSimulation<SimNode, SimLink>(simNodes)
      .force('link', d3.forceLink<SimNode, SimLink>(simLinks)
        .id(d => d.id).distance(linkDistanceFn).strength(d => d.strength + 0.08))
      .force('charge', d3.forceManyBody<SimNode>().strength(n =>
        n.nodeType === 'task' ? -80 : n.nodeType === 'file' ? -50 :
        n.nodeType === 'session' ? -10 :
        n.nodeType === 'team' ? -240 : n.nodeType === 'org' ? -300 : -180 // session 반발 최소 (프로바이더 센터 유지)
      ).distanceMax(250))
      // forceCenter 제거: clusterGravity + centerRing + boundary가 배치 담당
      // forceCenter는 매 틱마다 전체 노드 중심을 이동시켜 클릭 시 몰림 유발
      .force('collision', d3.forceCollide<SimNode>(n =>
        n.nodeType === 'task' ? TASK_NODE_R + 4 : n.nodeType === 'file' ? FILE_NODE_R + 3 :
        n.nodeType === 'session' ? SESSION_NODE_R + 4 :
        n.nodeType === 'team' ? Math.max(TEAM_NODE_W, TEAM_NODE_H) / 2 + 8 :
        n.nodeType === 'org' ? ORG_NODE_R + 8 :
        n.id.startsWith('mirror:') ? NODE_R * 0.7 + 3 : NODE_R + 6
      ).strength(0.7))
      .force('float', floatForce)
      .force('clusterSep', clusterSeparation)
      .force('clusterGravity', clusterGravity)
      .force('centerRing', centerRingForce)
      .force('boundary', boundaryForce)
      .alphaDecay(0.015)       // 느린 감쇠 → 출렁임 유지
      .alphaTarget(0.003)      // 완전 정지 않고 미세 활성 유지 (부유 효과)
      .velocityDecay(0.7);
    simRef.current = sim;

    // 배경 클릭 → 선택 해제 / 더블클릭 → fitAll
    svg.on('click', (event) => {
      if (event.target === svgRef.current) onSelect(null);
    });
    svg.on('dblclick.zoom', null);  // d3 zoom 기본 더블클릭 방지
    svg.on('dblclick', (event) => {
      if (event.target === svgRef.current) doFitAll();
    });

    // ── 엣지 렌더링 ──────────────────────────────────────────────
    // task/file 엣지: 커브 path (탄성), 일반 엣지: 직선 line
    const linkGroup = g.append('g').attr('class', 'links');
    const particleGroup = g.append('g').attr('class', 'edge-particles');
    const linkSel = linkGroup
      .selectAll<SVGPathElement, SimLink>('path')
      .data(simLinks, d => d.id)
      .join('path')
      .attr('id', d => `path-${d.id}`)
      .attr('fill', 'none')
      .attr('stroke', d =>
        d.edgeType === 'task' ? '#29B6F699' :
        d.edgeType === 'file' ? '#4CAF5077' :
        d.edgeType === 'ax' ? '#a78bfa77' :
        d.edgeType === 'team' ? (d.active ? '#8b5cf6cc' : '#8b5cf655') :
        d.active ? '#29B6F6aa' : '#283848'
      )
      .attr('stroke-width', d =>
        d.edgeType === 'task' ? 1.2 :
        d.edgeType === 'file' ? 0.8 :
        d.edgeType === 'ax' ? 2 :
        d.edgeType === 'team' ? 1.4 :
        d.active ? (d.strength * 5 + 2) : (d.strength * 3 + 0.7)
      )
      .attr('stroke-dasharray', d =>
        d.edgeType === 'task' ? '5,3' :
        d.edgeType === 'file' ? '2,4' :
        d.edgeType === 'ax' ? 'none' :
        d.edgeType === 'team' ? (d.active ? '6,3' : '2,3') :
        d.active ? '6,4' : '3,5'
      )
      .attr('marker-end', d =>
        d.edgeType === 'task' || d.edgeType === 'file' || d.edgeType === 'ax' || d.edgeType === 'team' ? 'none' :
        d.active ? 'url(#arrow-active)' : 'url(#arrow-idle)'
      )
      .attr('class', d =>
        d.edgeType === 'task' || d.edgeType === 'file' ? 'edge-active' :
        d.edgeType === 'team' && d.active ? 'edge-active comm-active' :
        d.active && d.edgeType !== 'ax' && d.edgeType !== 'team' ? 'edge-active comm-active' : ''
      );

    // ── 노드 그룹 ────────────────────────────────────────────────
    const nodeSel = g.append('g').attr('class', 'nodes')
      .selectAll<SVGGElement, SimNode>('g')
      .data(simNodes, d => d.id)
      .join('g')
      .attr('cursor', 'pointer')
      .attr('data-node-id', d => d.id)
      .on('click', (event, d) => {
        event.stopPropagation();
        // 클릭 시 팝콘 버스트
        const sc = STATUS_COLOR[d.status] ?? '#29B6F6';
        emitBurst(d.x ?? 0, d.y ?? 0, 8, sc);
        if (event.ctrlKey || event.metaKey) {
          onCompare?.(d.id === compareId ? null : d.id);
        } else {
          onSelect(d.id === selectedId ? null : d.id);
        }
      })
      .on('mouseenter', (event, d) => {
        const transform = d3.zoomTransform(svgRef.current!);
        const sx = transform.applyX(d.x ?? 0);
        const sy = transform.applyY(d.y ?? 0);
        setHoverId(d.id);
        setHoverPos({ x: sx, y: sy });
      })
      .on('mouseleave', () => setHoverId(null));

    // 드래그 — 리더 즉시 이동 + 그룹 노드 순차 체인 팔로우
    let dragStarted = false; // 실제 이동이 발생했는지 (클릭과 드래그 구분)
    const drag = d3.drag<SVGGElement, SimNode>()
      .on('start', (event, d) => {
        // 클릭 시 alpha spike 방지: fx/fy 핀 + alphaTarget 부스트를 실제 drag 이동 시로 지연
        dragStarted = false;
        // d.fx/fy는 실제 드래그 시작 시 설정 (클릭만으로 핀→해제 사이클 방지)
        
        let others: SimNode[] = [];
        
        if (d.nodeType === 'org') {
          const orgRawId = d.id.replace(/^org:/, '');
          const teamNodes = simNodes.filter(n => n.nodeType === 'team' && n.orgId === orgRawId);
          const memberRefs = new Set<string>();
          teamNodes.forEach(t => {
            if (t.teamMembers) {
              t.teamMembers.forEach(m => memberRefs.add(m));
            }
          });
          others = simNodes.filter(n => {
            if (n.id === d.id) return false;
            if (n.nodeType === 'team' && n.orgId === orgRawId) return true;
            const rawId = n.id.replace(/^(provider|session|nco-session):/, '');
            if (memberRefs.has(n.id) || memberRefs.has(rawId)) return true;
            return false;
          });
        } else if (d.nodeType === 'team') {
          others = simNodes.filter(n => {
            if (n.id === d.id) return false;
            if (n.nodeType === 'org' && n.id === `org:${d.orgId}`) return true;
            const rawId = n.id.replace(/^(provider|session|nco-session):/, '');
            if (d.teamMembers && (d.teamMembers.includes(n.id) || d.teamMembers.includes(rawId))) return true;
            return false;
          });
        } else if (d.nodeType === 'provider' || d.nodeType === 'session' || d.nodeType === 'nco-session') {
          const rawId = d.id.replace(/^(provider|session|nco-session):/, '');
          const parentTeams = simNodes.filter(n => 
            n.nodeType === 'team' && 
            n.teamMembers && 
            (n.teamMembers.includes(d.id) || n.teamMembers.includes(rawId))
          );
          
          if (parentTeams.length > 0) {
            const teamIds = new Set(parentTeams.map(t => t.id));
            const orgIds = new Set(parentTeams.map(t => `org:${t.orgId}`));
            const coMembers = new Set<string>();
            parentTeams.forEach(t => {
              if (t.teamMembers) {
                t.teamMembers.forEach(m => coMembers.add(m));
              }
            });
            others = simNodes.filter(n => {
              if (n.id === d.id) return false;
              if (teamIds.has(n.id)) return true;
              if (orgIds.has(n.id)) return true;
              const nRawId = n.id.replace(/^(provider|session|nco-session):/, '');
              if (coMembers.has(n.id) || coMembers.has(nRawId)) return true;
              return false;
            });
          } else if (d.host) {
            others = simNodes.filter(n => n.host === d.host && n.id !== d.id);
          }
        }

        if (others.length > 0) {
          // 드래그 리더 기준 거리순 정렬 → 가까운 노드가 먼저 따라옴
          others.sort((a, b) => {
            const da = Math.hypot((a.x ?? 0) - (d.x ?? 0), (a.y ?? 0) - (d.y ?? 0));
            const db = Math.hypot((b.x ?? 0) - (d.x ?? 0), (b.y ?? 0) - (d.y ?? 0));
            return da - db;
          });
          dragGroup = others;
          dragOffsets = dragGroup.map(n => ({
            dx: (n.x ?? 0) - (d.x ?? 0),
            dy: (n.y ?? 0) - (d.y ?? 0),
          }));
          // 그룹 노드는 fx/fy 해제 → physics 시뮬이 속도(velocity)로 따라오게 함
          dragGroup.forEach(n => { n.fx = null; n.fy = null; });
          dragLeader.active = true;
          dragLeader.x = d.x ?? 0;
          dragLeader.y = d.y ?? 0;
        } else {
          dragGroup = []; dragOffsets = [];
          dragLeader.active = false;
        }
      })
      .on('drag', (event, d) => {
        // 첫 실제 이동 시에만 alpha 부스트 (클릭은 여기 도달 안 함)
        if (!dragStarted) {
          dragStarted = true;
          d.fx = d.x; d.fy = d.y; // 첫 이동 시 현재 위치에 핀
          if (!event.active) {
            sim.alphaTarget(0.3).restart();
            sim.velocityDecay(0.45);
          }
        }
        d.fx = event.x; d.fy = event.y;
        d.x = event.x; d.y = event.y;
        // 리더 위치 갱신 → clusterGravity의 체인 팔로우 force가 나머지를 순차 끌어당김
        dragLeader.x = event.x;
        dragLeader.y = event.y;
        nodeSel.filter(n => n.id === d.id).attr('transform', `translate(${event.x},${event.y})`);
        // 드래그 스파크 파티클 (5프레임마다 1회)
        if (Math.random() < 0.2) {
          const sc = STATUS_COLOR[d.status] ?? '#29B6F6';
          emitDragSpark(event.x, event.y, sc);
        }
      })
      .on('end', (event, d) => {
        dragLeader.active = false;
        // 드롭 시 팝콘 버스트 (실제 드래그했을 때만)
        if (dragStarted) {
          const sc = STATUS_COLOR[d.status] ?? '#29B6F6';
          emitBurst(event.x, event.y, 12, sc);
        }
        if (!event.active && dragStarted) {
          sim.velocityDecay(0.7);
          sim.alphaTarget(0.05);
          setTimeout(() => { sim.alphaTarget(0.003); }, 800);
        }
        if (dragStarted) {
          d.fx = null; d.fy = null; // 실제 드래그했을 때만 핀 해제
        }
        dragGroup = []; dragOffsets = [];
        dragStarted = false;
      });
    nodeSel.call(drag as any);

    // ── 노드 요소들 ──────────────────────────────────────────────

    // 세션 노드: 마름모 모양 (provider와 분리)
    const sessionSel = nodeSel.filter(d => d.nodeType === 'session');
    const ncoSessionSel = nodeSel.filter(d => d.nodeType === 'nco-session');
    const providerSel = nodeSel.filter(d => d.nodeType === 'provider');
    const taskSel = nodeSel.filter(d => d.nodeType === 'task');
    const fileSel = nodeSel.filter(d => d.nodeType === 'file');
    const teamSel = nodeSel.filter(d => d.nodeType === 'team');
    const orgSel = nodeSel.filter(d => d.nodeType === 'org');

    // ── v3: 세션 노드 — 미니멀 점 / 호스트 = 큰 원 ──────────────────
    sessionSel.each(function(d) {
      const el = d3.select(this);
      const isFleetHost = d.id.startsWith('fleet:') || d.id.startsWith('host:');
      const hostKey = (isFleetHost ? d.label : (d.host ?? '')).toLowerCase();
      const c = HOST_COLORS[hostKey] ?? HOST_STROKE[hostKey] ?? '#7986CB';
      const sc = STATUS_COLOR[d.status] ?? '#66BB6A';

      if (isFleetHost) {
        // 호스트 중심 노드: 큰 원 + 이름
        const r = HOST_NODE_R;
        el.append('circle').attr('r', r + 3).attr('fill', 'none')
          .attr('stroke', c + '22').attr('stroke-width', 1);
        el.append('circle').attr('class', 'node-body')
          .attr('r', r).attr('fill', '#0a0a14').attr('stroke', c).attr('stroke-width', 1.5);
        el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('font-size', '8px').attr('fill', c + 'dd')
          .attr('font-family', "'JetBrains Mono', monospace").attr('font-weight', '600')
          .text(d.label.slice(0, 12));
        // working 시 펄스 링
        if (d.status === 'working') {
          el.append('circle').attr('class', 'pulse-ring')
            .attr('r', r + 4).attr('fill', 'none').attr('stroke', sc).attr('stroke-width', 1);
        }
      } else {
        // 일반 세션: 원 + 이름 + IS 상태
        const r = SESSION_NODE_R;
        // IS 상태 조회
        const isStatus = sessionStatusMap.get(d.label) ?? sessionStatusMap.get(d.label.toLowerCase());
        const effectiveStatus = isStatus?.status ?? d.status;
        const statusColor = effectiveStatus === 'working' ? STATUS_COLOR.working :
          effectiveStatus === 'waiting' ? '#FFB74D' :
          effectiveStatus === 'idle' ? STATUS_COLOR.idle : c;

        el.append('circle').attr('class', 'node-body session-body-circle')
          .attr('r', r).attr('fill', '#0a0a18')
          .attr('stroke', statusColor).attr('stroke-width', effectiveStatus === 'working' ? 2.5 : 1);
        // 세션 이름 (내부)
        const shortName = d.label.replace(/^.+?(?=claude-)/, '').slice(0, 8) || d.label.slice(0, 8);
        el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('font-size', '5px').attr('fill', statusColor + 'cc')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(shortName);
        // 호스트명 (하단)
        el.append('text').attr('class', 'node-label')
          .attr('text-anchor', 'middle').attr('dy', r + 8)
          .attr('font-size', '5px').attr('fill', c + '77')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(d.label.split('-claude-')[0] || '');
        // IS 상태 텍스트 (2번째 줄)
        if (isStatus) {
          const stText = isStatus.workingCount > 0 ? `▶${isStatus.workingCount} working` :
            isStatus.providerCount > 0 ? `${isStatus.providerCount}prov ${isStatus.status}` :
            isStatus.lastMessage.slice(0, 16);
          el.append('text').attr('text-anchor', 'middle').attr('dy', r + 16)
            .attr('font-size', '4px').attr('fill', statusColor + '88')
            .attr('font-family', "'JetBrains Mono', monospace")
            .text(stText);
        } else if (d.cwd) {
          const cwdBase = d.cwd.replace(/\\/g, '/').split('/').filter(Boolean).pop() ?? '';
          if (cwdBase && cwdBase !== 'project' && cwdBase !== 'projects') {
            el.append('text').attr('text-anchor', 'middle').attr('dy', r + 16)
              .attr('font-size', '4px').attr('fill', c + '55')
              .attr('font-family', "'JetBrains Mono', monospace")
              .text(cwdBase.slice(0, 10));
          }
        }
        // working/waiting 시 글로우 링
        if (effectiveStatus === 'working' || effectiveStatus === 'waiting') {
          el.append('circle').attr('class', 'pulse-ring')
            .attr('r', r + 3).attr('fill', 'none').attr('stroke', statusColor).attr('stroke-width', 1);
        }
      }
    });

    // ── v3: NCO 세션 — 작은 점 ──────────────────────────────────────
    ncoSessionSel.each(function(d) {
      const el = d3.select(this);
      const r = SESSION_NODE_R; // 10px — 세션과 동일 크기
      const sc = STATUS_COLOR[d.status] ?? '#4FC3F7';
      // 외곽 글로우 링
      el.append('circle').attr('r', r + 3).attr('fill', 'none')
        .attr('stroke', sc + '18').attr('stroke-width', 1);
      // 본체 원
      el.append('circle').attr('class', 'node-body nco-session-circle')
        .attr('r', r).attr('fill', '#0a0a18')
        .attr('stroke', sc).attr('stroke-width', d.status === 'working' ? 2.5 : 1);
      // 이름 (프로바이더명에서 nco- 제거)
      const shortName = d.label.replace(/^nco-/, '').slice(0, 8);
      el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('font-size', '5px').attr('fill', sc + 'cc')
        .attr('font-family', "'JetBrains Mono', monospace")
        .text(shortName);
      // 하단 호스트 라벨
      el.append('text').attr('text-anchor', 'middle').attr('dy', r + 8)
        .attr('font-size', '4px').attr('fill', '#4FC3F755')
        .attr('font-family', "'JetBrains Mono', monospace")
        .text('nco');
      // working 시 펄스
      if (d.status === 'working') {
        el.append('circle').attr('class', 'pulse-ring')
          .attr('r', r + 4).attr('fill', 'none').attr('stroke', sc).attr('stroke-width', 1);
      }
    });

    // ── v3.1: Task 노드 — 원형 + 프롬프트 + 프로바이더 ──────────────
    taskSel.each(function(d) {
      const el = d3.select(this);
      const isProject = d.label.startsWith('📁');
      const isDone = d.recentDone;
      const r = isProject ? 10 : 8;
      const c = isProject ? '#FFB74D' : (isDone ? '#78909C' : '#29B6F6');
      el.attr('opacity', isDone && !isProject ? 0.4 : 1);

      // 본체 원
      el.append('circle').attr('r', r)
        .attr('fill', '#0a0a18')
        .attr('stroke', c + (isDone ? '55' : 'cc'))
        .attr('stroke-width', isDone ? 0.5 : 1);

      // 프로바이더명 (상단)
      if (d.provider) {
        el.append('text').attr('text-anchor', 'middle')
          .attr('dy', -2).attr('font-size', '4.5px')
          .attr('fill', c + '99').attr('font-family', "'JetBrains Mono', monospace")
          .text(d.provider.slice(0, 8));
      }

      // 프롬프트 미리보기 (하단)
      if (!isProject) {
        const preview = (d.label ?? '').slice(0, 12);
        el.append('text').attr('text-anchor', 'middle')
          .attr('dy', r + 8).attr('font-size', '4px')
          .attr('fill', c + '77').attr('font-family', "'JetBrains Mono', monospace")
          .text(preview + (d.label.length > 12 ? '…' : ''));
      } else {
        el.append('text').attr('text-anchor', 'middle')
          .attr('dy', 4).attr('font-size', '6px')
          .text('📁');
      }

      // 새 태스크 등장 시 버스트
      if (!isDone && !existingMap.has(d.id)) {
        setTimeout(() => emitBurst(d.x ?? 0, d.y ?? 0, isProject ? 12 : 8, c), 150);
      }
    });

    // ── v3: File 노드 — 미세 점 ─────────────────────────────────────
    fileSel.each(function(d) {
      d3.select(this).append('circle')
        .attr('r', FILE_NODE_R)
        .attr('fill', '#4CAF5099')
        .attr('stroke', '#4CAF5044').attr('stroke-width', 0.3);
    });

    // ── 팀 노드 — 라운드 사각형 + 워크플로우 5단계 스테이지 바 ──────────
    teamSel.each(function(d) {
      const el = d3.select(this);
      const c = d.teamColor || '#8b5cf6';
      const working = d.status === 'working';
      const isSel = selectedId === d.id;
      const hw = TEAM_NODE_W / 2, hh = TEAM_NODE_H / 2;

      // 선택 링
      if (isSel) {
        el.append('rect').attr('class', 'select-ring')
          .attr('x', -hw - 5).attr('y', -hh - 5)
          .attr('width', TEAM_NODE_W + 10).attr('height', TEAM_NODE_H + 10)
          .attr('rx', 10).attr('fill', 'none')
          .attr('stroke', SELECT_COLOR).attr('stroke-width', 2)
          .attr('stroke-opacity', 0.8).attr('filter', 'url(#glow-strong)');
      }
      // working 글로우 링
      if (working) {
        el.append('rect').attr('class', 'pulse-ring')
          .attr('x', -hw - 3).attr('y', -hh - 3)
          .attr('width', TEAM_NODE_W + 6).attr('height', TEAM_NODE_H + 6)
          .attr('rx', 9).attr('fill', 'none')
          .attr('stroke', c).attr('stroke-width', 1.2);
      }
      // 본체
      el.append('rect').attr('class', 'node-body')
        .attr('x', -hw).attr('y', -hh)
        .attr('width', TEAM_NODE_W).attr('height', TEAM_NODE_H)
        .attr('rx', 7)
        .attr('fill', '#0d0d20')
        .attr('stroke', c + (working ? 'ee' : '88'))
        .attr('stroke-width', working ? 2 : 1.2);
      // 팀명
      el.append('text').attr('text-anchor', 'middle')
        .attr('y', -hh + 12).attr('font-size', '7px').attr('font-weight', '700')
        .attr('fill', c + 'ee').attr('font-family', "'JetBrains Mono', monospace")
        .text(d.label.length > 13 ? d.label.slice(0, 12) + '…' : d.label);
      // 멤버 수
      el.append('text').attr('text-anchor', 'middle')
        .attr('y', -hh + 20).attr('font-size', '4.5px')
        .attr('fill', '#8899aa99').attr('font-family', "'JetBrains Mono', monospace")
        .text(`👥 ${d.teamMembers?.length ?? 0} members`);
      // 워크플로우 스테이지 바 (5칸: 토론→설계→구현→리뷰→검증)
      const segW = (TEAM_NODE_W - 14) / TEAM_STAGES.length;
      const segY = hh - 17;
      TEAM_STAGES.forEach((stage, si) => {
        const st = d.teamWorkflow?.[stage];
        // 색 규칙: 진행중=시안 > 실패만=적색 > 성공+실패 혼재=주황 > 성공=녹색
        const segColor = !st ? '#33415566'
          : st.running > 0 ? '#22d3ee'
          : st.failed > 0 && st.completed === 0 ? '#ef4444'
          : st.failed > 0 && st.completed > 0 ? '#FFB74D'
          : st.completed > 0 ? '#4CAF50'
          : '#33415588';
        const segX = -hw + 7 + si * segW;
        const seg = el.append('rect')
          .attr('x', segX).attr('y', segY)
          .attr('width', segW - 2).attr('height', 5)
          .attr('rx', 1.5)
          .attr('fill', segColor)
          .attr('opacity', st && st.running > 0 ? 1 : 0.75);
        // running 단계 펄스 애니메이션
        if (st && st.running > 0) {
          seg.append('animate')
            .attr('attributeName', 'opacity')
            .attr('values', '1;0.4;1').attr('dur', '1.2s')
            .attr('repeatCount', 'indefinite');
        }
        // 단계 라벨
        el.append('text')
          .attr('x', segX + (segW - 2) / 2).attr('y', segY + 11)
          .attr('text-anchor', 'middle').attr('font-size', '3.8px')
          .attr('fill', st && (st.running + st.completed + st.failed + st.pending) > 0 ? segColor : '#556')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(TEAM_STAGE_LABEL[stage]);
      });
      // 진행 중 태스크 (하단 외부)
      if (d.currentTask) {
        const t = d.currentTask.trim().replace(/\s+/g, ' ');
        el.append('text').attr('class', 'task-text')
          .attr('text-anchor', 'middle').attr('y', hh + 9)
          .attr('font-size', '5px').attr('fill', '#22d3ee99')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(t.slice(0, 24) + (t.length > 24 ? '…' : ''));
      }
      // 신규 등장 버스트
      if (!existingMap.has(d.id)) {
        setTimeout(() => emitBurst(d.x ?? 0, d.y ?? 0, 14, c), 150);
      }
    });

    // ── 회사(AX그룹) 노드 — 대형 원 + 팀 수 뱃지 ────────────────────
    orgSel.each(function(d) {
      const el = d3.select(this);
      const c = '#a78bfa';
      const isSel = selectedId === d.id;
      if (isSel) {
        el.append('circle').attr('class', 'select-ring')
          .attr('r', ORG_NODE_R + 6).attr('fill', 'none')
          .attr('stroke', SELECT_COLOR).attr('stroke-width', 2)
          .attr('stroke-opacity', 0.8).attr('filter', 'url(#glow-strong)');
      }
      // 이중 링 (조직 표현)
      el.append('circle')
        .attr('r', ORG_NODE_R + 4).attr('fill', 'none')
        .attr('stroke', c + '33').attr('stroke-width', 1)
        .attr('stroke-dasharray', '4,3');
      el.append('circle').attr('class', 'node-body')
        .attr('r', ORG_NODE_R)
        .attr('fill', '#100a24')
        .attr('stroke', c + 'aa').attr('stroke-width', 1.6);
      // 회사명
      el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('dy', -4).attr('font-size', '7.5px').attr('font-weight', '700')
        .attr('fill', c + 'ee').attr('font-family', "'JetBrains Mono', monospace")
        .text(d.label.length > 10 ? d.label.slice(0, 9) + '…' : d.label);
      // 팀 수 뱃지
      el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('dy', 8).attr('font-size', '5px')
        .attr('fill', '#8899aacc').attr('font-family', "'JetBrains Mono', monospace")
        .text(`${d.teamCount ?? 0} teams`);
      // 신규 등장 버스트
      if (!existingMap.has(d.id)) {
        setTimeout(() => emitBurst(d.x ?? 0, d.y ?? 0, 16, c), 150);
      }
    });

    // ── v3.1: Provider 노드 — 로고 + 이름 + 상태 ──────────────────
    providerSel.each(function(d) {
      const el = d3.select(this);
      const c = STATUS_COLOR[d.status] ?? '#66BB6A';
      const hostKey = (d.host ?? '').toLowerCase();
      const hostC = HOST_COLORS[hostKey] ?? c;
      const isSel = selectedId === d.id;
      const isCmp = compareId === d.id;
      // 미러 프로바이더는 약간 작게 렌더링 (원격 클러스터 크기 조절)
      const isMirror = d.id.startsWith('mirror:');
      const nodeR = isMirror ? NODE_R * 0.7 : NODE_R;

      // 선택 시 보라 글로우 링
      if (isSel) {
        el.append('circle').attr('class', 'select-ring')
          .attr('r', nodeR + 6).attr('fill', 'none')
          .attr('stroke', SELECT_COLOR).attr('stroke-width', 2)
          .attr('stroke-opacity', 0.8).attr('filter', 'url(#glow-strong)');
      }
      if (isCmp) {
        el.append('circle').attr('class', 'compare-ring')
          .attr('r', nodeR + 8).attr('fill', 'none')
          .attr('stroke', '#FFB74D').attr('stroke-width', 1)
          .attr('stroke-dasharray', '3,2').attr('stroke-opacity', 0.7);
      }

      // working 시 펄스 링 (눈에 띄게)
      el.append('circle').attr('class', 'pulse-ring')
        .attr('r', nodeR + 4).attr('fill', 'none')
        .attr('stroke', d.status === 'working' ? c : 'none')
        .attr('stroke-width', 1.5).attr('stroke-opacity', 0);

      // 본체 원
      el.append('circle')
        .attr('class', 'node-body')
        .classed('node-working', d.status === 'working')
        .classed('node-error', d.status === 'error')
        .attr('r', nodeR)
        .attr('fill', '#0a0a18')
        .attr('stroke', c)
        .attr('stroke-width', d.status === 'working' ? 2.5 : 1.2);

      // 리밋 마커: gate.available===false인데 error(빨강)로 안 잡히는 프로바이더(idle-but-gated)에
      // 앰버 점선 링 — statusline ⛔와 동일 집합. error 노드는 이미 빨강이라 중복 표시 안 함.
      if (d.limited && d.status !== 'error') {
        el.append('circle').attr('class', 'limited-ring')
          .attr('r', nodeR + 2).attr('fill', 'none')
          .attr('stroke', '#FFA726').attr('stroke-width', 1.2)
          .attr('stroke-dasharray', '2,2').attr('stroke-opacity', 0.85);
      }

      // 로고 이미지 (축소 버전)
      const baseId = d.id.startsWith('fleet:') ? d.id.split(':').pop()!
        : d.id.startsWith('mirror:') ? d.id.split(':').slice(2).join(':')
        : d.id;
      const logo = PROVIDER_LOGO[baseId];
      const iconSize = isMirror ? 13 : 18;
      if (logo) {
        el.append('image').attr('class', 'node-icon')
          .attr('href', logo)
          .attr('width', iconSize).attr('height', iconSize)
          .attr('x', -iconSize / 2).attr('y', -iconSize / 2 - (isMirror ? 1 : 2))
          .style('filter', 'invert(1) opacity(0.85)')
          .style('pointer-events', 'none');
      } else {
        const fallback = ROLE_FALLBACK[d.role] ?? baseId.slice(0, 2).toUpperCase();
        el.append('text').attr('class', 'node-icon')
          .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('dy', -1).attr('font-size', isMirror ? '8px' : '11px').attr('font-weight', '700')
          .attr('fill', c).attr('font-family', "'JetBrains Mono', monospace")
          .text(fallback);
      }

      // 이름 라벨 (미러 노드는 라벨 숨김 — 공간 절약)
      if (!isMirror) {
        el.append('text').attr('class', 'node-label')
          .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('dy', nodeR + 10)
          .attr('font-size', '7px')
          .attr('fill', c + 'cc')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(d.label.length > 11 ? d.label.slice(0, 10) + '…' : d.label);
      }

      // 작업중 태스크 텍스트
      let taskText = '';
      if (d.currentTask) {
        if (d.id.startsWith('fleet:') && d.nodeType === 'provider') {
          taskText = getRemoteTaskSummary(d);
        } else {
          const rawTask = d.currentTask.trim().replace(/\s+/g, ' ');
          taskText = rawTask.slice(0, 22) + (rawTask.length > 22 ? '…' : '');
        }
      }
      if (!isMirror || taskText) {
        el.append('text').attr('class', 'task-text')
          .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('dy', nodeR + (isMirror ? 12 : 20))
          .attr('font-size', '5.5px')
          .attr('fill', STATUS_COLOR.working + '99')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(taskText);
      }
    });

    // 호버 시 확대 (부드러운 스케일)
    providerSel
      .on('mouseover.hover', function(_event, d) {
        d3.select(this).transition().duration(150)
          .attr('transform', `translate(${(d as SimNode).x ?? 0},${(d as SimNode).y ?? 0}) scale(1.3)`);
      })
      .on('mouseout.hover', function(_event, d) {
        d3.select(this).transition().duration(150)
          .attr('transform', `translate(${(d as SimNode).x ?? 0},${(d as SimNode).y ?? 0})`);
      });

    // ── tick ────────────────────────────────────────────────────
    sim.on('tick', () => {
      // 엣지 path: task/file은 커브, 나머지는 직선
      linkSel.attr('d', d => {
        const sx = (d.source as SimNode).x ?? 0;
        const sy = (d.source as SimNode).y ?? 0;
        const tx = (d.target as SimNode).x ?? 0;
        const ty = (d.target as SimNode).y ?? 0;
        if (d.edgeType === 'task' || d.edgeType === 'file') {
          // 탄성 커브: 중점에서 수직 방향으로 벌리기
          const mx = (sx + tx) / 2;
          const my = (sy + ty) / 2;
          const dx = tx - sx;
          const dy = ty - sy;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const bulge = Math.min(dist * 0.2, 25); // 거리 비례 곡률 (최대 25px)
          const nx = -dy / dist * bulge;
          const ny = dx / dist * bulge;
          return `M ${sx} ${sy} Q ${mx + nx} ${my + ny} ${tx} ${ty}`;
        }
        return `M ${sx} ${sy} L ${tx} ${ty}`;
      });
      nodeSel.attr('transform', d => {
        const x = Number.isFinite(d.x) ? d.x : 0;
        const y = Number.isFinite(d.y) ? d.y : 0;
        return `translate(${x},${y})`;
      });

      // 디바이스 그룹 헐 업데이트
      const hostGroups = new Map<string, SimNode[]>();
      simNodes.forEach(n => {
        if (!n.host) return;
        const key = n.host.toLowerCase();
        if (!hostGroups.has(key)) hostGroups.set(key, []);
        hostGroups.get(key)!.push(n);
      });
      // IS-연결 호스트 Set — isMessages 변경 시 useEffect에서 갱신됨 (tick마다 재계산 불필요)
      const isConnectedHosts = isConnectedHostsRef.current;

      // v3.1: 연한 반투명 배경 원 + 호스트 라벨 + cross-PC 연결선
      hullGroup.selectAll('*').remove();
      const validHullKeys = [...hostGroups.keys()].filter(k => k && k !== 'nco' && k !== 'cli');
      const hullCentroids = new Map<string, { x: number; y: number }>();

      hostGroups.forEach((groupNodes, hostName) => {
        if (groupNodes.length < 1 || hostName === 'nco' || hostName === 'cli') return;
        const xs = groupNodes.map(n => n.x ?? 0);
        const ys = groupNodes.map(n => n.y ?? 0);
        const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
        const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
        hullCentroids.set(hostName, { x: cx, y: cy });
        const pad = groupNodes.length > 10 ? 30 : 50;
        const rx = Math.max(...xs.map(x => Math.abs(x - cx))) + pad;
        const ry = Math.max(...ys.map(y => Math.abs(y - cy))) + pad;
        const minR = 50;
        const color = HOST_COLOR_MAP[hostName] ?? '#5c6bc0';
        const provNodes = groupNodes.filter(n => n.nodeType === 'provider');
        const hasWorking = provNodes.some(n => n.status === 'working');
        const hasError = provNodes.some(n => n.status === 'error');

        // 반투명 배경 원
        hullGroup.append('ellipse')
          .attr('cx', cx).attr('cy', cy)
          .attr('rx', Math.max(rx, minR)).attr('ry', Math.max(ry, minR))
          .attr('fill', color).attr('fill-opacity', hasWorking ? 0.08 : 0.04)
          .attr('stroke', color).attr('stroke-width', hasWorking ? 1.2 : 0.6)
          .attr('stroke-opacity', hasWorking ? 0.4 : 0.15)
          .attr('stroke-dasharray', hasWorking ? '0' : '4,4');

        // 호스트 라벨
        const agentCount = provNodes.length;
        const workingCount = provNodes.filter(n => n.status === 'working').length;
        const statusText = hasError ? ' ⚠' : workingCount > 0 ? ` ▶${workingCount}` : '';
        hullGroup.append('text')
          .attr('x', cx).attr('y', cy - Math.max(ry, minR) - 6)
          .attr('text-anchor', 'middle')
          .attr('font-size', '9px')
          .attr('fill', color)
          .attr('font-family', "'JetBrains Mono', monospace")
          .attr('font-weight', hasWorking ? '700' : '400')
          .attr('opacity', 0.7)
          .text(`${hostName}${agentCount > 0 ? ` ·${agentCount}` : ''}${statusText}`);
      });

      // ── 회사(AX그룹) 그룹 영역 — 호스트 헐과 동일한 원형 영역으로 org+팀 묶음 표시 ──
      const orgNodes = simNodes.filter(n => n.nodeType === 'org');
      orgNodes.forEach(orgNode => {
        const orgRawId = orgNode.id.replace(/^org:/, '');
        const memberTeams = simNodes.filter(n => n.nodeType === 'team' && n.orgId === orgRawId);
        const groupNodes = [orgNode, ...memberTeams];
        const xs = groupNodes.map(n => n.x ?? 0);
        const ys = groupNodes.map(n => n.y ?? 0);
        const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
        const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
        // 팀 노드는 사각형이 크므로 여유 패딩
        const pad = 70;
        const rx = Math.max(...xs.map(x => Math.abs(x - cx))) + pad;
        const ry = Math.max(...ys.map(y => Math.abs(y - cy))) + pad;
        const minR = 90;
        const color = '#a78bfa';
        const hasWorking = memberTeams.some(n => n.status === 'working');

        hullGroup.append('ellipse')
          .attr('cx', cx).attr('cy', cy)
          .attr('rx', Math.max(rx, minR)).attr('ry', Math.max(ry, minR))
          .attr('fill', color).attr('fill-opacity', hasWorking ? 0.07 : 0.04)
          .attr('stroke', color).attr('stroke-width', hasWorking ? 1.2 : 0.7)
          .attr('stroke-opacity', hasWorking ? 0.45 : 0.2)
          .attr('stroke-dasharray', hasWorking ? '0' : '6,4');

        const workingCount = memberTeams.filter(n => n.status === 'working').length;
        hullGroup.append('text')
          .attr('x', cx).attr('y', cy - Math.max(ry, minR) - 6)
          .attr('text-anchor', 'middle')
          .attr('font-size', '9px')
          .attr('fill', color)
          .attr('font-family', "'JetBrains Mono', monospace")
          .attr('font-weight', hasWorking ? '700' : '400')
          .attr('opacity', 0.8)
          .text(`◉ ${orgNode.label} ·${memberTeams.length}팀${workingCount > 0 ? ` ▶${workingCount}` : ''}`);
      });

      // 신경망 시냅스 연결: 로컬 ↔ 원격 호스트 간 데이터 통신 시각화
      const localCenter = hullCentroids.get('nova-macstudio') ?? hullCentroids.get('nco')
        ?? { x: w / 2, y: h / 2 };
      // 로컬 센터가 없으면 nco 그룹 중심 사용
      if (!hullCentroids.has('nova-macstudio') && !hullCentroids.has('nco')) {
        const ncoNodes = simNodes.filter(n => !n.host || n.host === 'nco' || n.host === 'nova-macstudio');
        if (ncoNodes.length > 0) {
          localCenter.x = ncoNodes.reduce((s, n) => s + (n.x ?? 0), 0) / ncoNodes.length;
          localCenter.y = ncoNodes.reduce((s, n) => s + (n.y ?? 0), 0) / ncoNodes.length;
        }
      }

      // 각 원격 호스트 → 로컬 중심 간 시냅스 연결
      validHullKeys.forEach(hostName => {
        if (hostName === 'nova-macstudio' || hostName === 'nco') return;
        const rc = hullCentroids.get(hostName);
        if (!rc) return;
        const isConn = isConnectedHosts.has(hostName);
        const remoteProvs = simNodes.filter(n => n.host === hostName && n.nodeType === 'provider');
        const hasWorking = remoteProvs.some(n => n.status === 'working');

        // 시냅스 본선: 로컬 센터 ↔ 원격 센터
        const dx = rc.x - localCenter.x;
        const dy = rc.y - localCenter.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        // 베지어 커브 (약간 휘어짐)
        const mx = (localCenter.x + rc.x) / 2;
        const my = (localCenter.y + rc.y) / 2;
        const nx = -dy / dist * (dist * 0.08);
        const ny = dx / dist * (dist * 0.08);
        const pathD = `M ${localCenter.x} ${localCenter.y} Q ${mx + nx} ${my + ny} ${rc.x} ${rc.y}`;

        const synapseColor = hasWorking ? '#29B6F6' : isConn ? '#66BB6A' : '#5c6bc044';
        const synapseWidth = hasWorking ? 2.0 : isConn ? 1.2 : 0.5;
        const synapseOpacity = hasWorking ? 0.6 : isConn ? 0.35 : 0.12;

        // 메인 시냅스 경로
        const synapsePath = hullGroup.append('path')
          .attr('d', pathD)
          .attr('fill', 'none')
          .attr('stroke', synapseColor)
          .attr('stroke-width', synapseWidth)
          .attr('stroke-opacity', synapseOpacity)
          .attr('stroke-dasharray', hasWorking ? '8,4' : isConn ? '6,6' : '3,8');

        if (hasWorking || isConn) {
          synapsePath.attr('class', hasWorking ? 'comm-active' : 'edge-active');
          // 글로우 더블 라인
          hullGroup.append('path')
            .attr('d', pathD)
            .attr('fill', 'none')
            .attr('stroke', synapseColor)
            .attr('stroke-width', synapseWidth + 3)
            .attr('stroke-opacity', 0.08)
            .attr('filter', 'url(#glow-working)');
        }

        // 데이터 펄스: 시냅스 경로 중점에 pulse dot 표시 (tick마다 위치 업데이트만)
        if (isConn) {
          const pulseX = (localCenter.x + rc.x) / 2 + nx * 0.5;
          const pulseY = (localCenter.y + rc.y) / 2 + ny * 0.5;
          hullGroup.append('circle')
            .attr('cx', pulseX).attr('cy', pulseY)
            .attr('r', hasWorking ? 3 : 2)
            .attr('fill', synapseColor)
            .attr('opacity', hasWorking ? 0.8 : 0.4)
            .attr('class', 'pulse-soft');
        }
      });

      // 원격 ↔ 원격 간 메시 연결 (모든 원격 호스트 쌍)
      const remoteKeys = validHullKeys.filter(k => k !== 'nova-macstudio' && k !== 'nco');
      for (let i = 0; i < remoteKeys.length; i++) {
        for (let j = i + 1; j < remoteKeys.length; j++) {
          const ka = remoteKeys[i], kb = remoteKeys[j];
          const ca = hullCentroids.get(ka), cb = hullCentroids.get(kb);
          if (!ca || !cb) continue;
          const bothConn = isConnectedHosts.has(ka) && isConnectedHosts.has(kb);
          const eitherConn = isConnectedHosts.has(ka) || isConnectedHosts.has(kb);
          // 양쪽 다 연결: 강한 시냅스, 한쪽만: 약한 연결, 없으면: 점선
          const dx = cb.x - ca.x, dy = cb.y - ca.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const mx = (ca.x + cb.x) / 2, my = (ca.y + cb.y) / 2;
          const nx = -dy / dist * (dist * 0.06), ny = dx / dist * (dist * 0.06);
          const pathD = `M ${ca.x} ${ca.y} Q ${mx + nx} ${my + ny} ${cb.x} ${cb.y}`;
          const color = bothConn ? '#66BB6A' : eitherConn ? '#5c6bc0' : '#ffffff';
          const sw = bothConn ? 1.0 : eitherConn ? 0.6 : 0.3;
          const op = bothConn ? 0.3 : eitherConn ? 0.15 : 0.06;
          const synPath = hullGroup.append('path')
            .attr('d', pathD)
            .attr('fill', 'none')
            .attr('stroke', color)
            .attr('stroke-width', sw)
            .attr('stroke-opacity', op)
            .attr('stroke-dasharray', bothConn ? '6,4' : '3,6');
          if (bothConn) {
            synPath.attr('class', 'edge-active');
            // 글로우
            hullGroup.append('path')
              .attr('d', pathD)
              .attr('fill', 'none')
              .attr('stroke', color)
              .attr('stroke-width', sw + 2)
              .attr('stroke-opacity', 0.06)
              .attr('filter', 'url(#glow-working)');
          }
        }
      }
    });

    // fitAll 함수 — 외부에서도 호출 가능
    const doFitAll = () => {
      requestAnimationFrame(() => {
        if (!svgRef.current) return;
        const bbox = (svgRef.current.querySelector('.nodes') as SVGGElement)?.getBBox();
        if (!bbox || bbox.width === 0) return;
        const pad = 100;
        const scale = Math.min(w / (bbox.width + pad * 2), h / (bbox.height + pad * 2), 1.2);
        const tx = (w - (bbox.width + bbox.x * 2) * scale) / 2;
        const ty = (h - (bbox.height + bbox.y * 2) * scale) / 2;
        svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
      });
    };

    if (fitAllRef) fitAllRef.current = doFitAll;

    // 초기 fitView
    setTimeout(doFitAll, 2200);

    return () => { sim.stop(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeIdKey, dims.w, dims.h]);

  // ── 에이전트 상태 실시간 업데이트 ──────────────────────────────
  // nodes prop → nodeDataMap (fleet 노드 포함 최신 상태)
  const nodeDataMap = useMemo(() =>
    new Map(nodes.map(n => [n.id, n.data])),
    [nodes]
  );

  useEffect(() => {
    if (!gRef.current || !simRef.current) return;
    const sim = simRef.current;

    sim.nodes().forEach(n => {
      const agent = agentMap.current.get(n.id);
      if (agent) {
        // 로컬 에이전트: 정밀 업데이트
        const health = agent.health as any;
        n.status = agent.status;
        n.currentTask = agent.currentTask ?? null;
        n.score = agent.score;
        n.taskCount = agent.taskCount ?? n.taskCount;
        n.successRate = agent.successRate ?? n.successRate;
        n.circuitState = health?.circuitState ?? 'closed';
        n.consecutiveFailures = health?.consecutiveFailures ?? 0;
        n.lastError = health?.lastError ?? null;
        n.avgDurationMs = agent.avgDurationMs ?? n.avgDurationMs;
        n.p95LatencyMs = agent.p95LatencyMs ?? n.p95LatencyMs;
        const agentTasks = tasksByAgent.get(n.id) ?? [];
        n.pendingCount = agentTasks.filter(t => t.status === 'pending').length;
      } else {
        // fleet 노드 / 세션 노드: nodes prop에서 최신 상태 반영
        const nd = nodeDataMap.get(n.id);
        if (nd) {
          if (nd.status) n.status = nd.status as string;
          if (nd.currentTask !== undefined) n.currentTask = nd.currentTask as string | null;
          if (nd.taskCount !== undefined) n.taskCount = nd.taskCount as number;
          if (nd.since !== undefined) n.since = nd.since as string | null;
          if (nd.taskId !== undefined) n.taskId = nd.taskId as string | null;
          if (nd.isStale !== undefined) n.isStale = nd.isStale as boolean;
        }
      }
    });

    // v3: 노드 상태 + 선택 하이라이트 업데이트
    // 선택된 노드의 이웃 집합 계산
    const connectedIds = new Set<string>();
    if (selectedId) {
      connectedIds.add(selectedId);
      sim.force<d3.ForceLink<SimNode, SimLink>>('link')?.links().forEach(l => {
        const sId = (l.source as SimNode).id;
        const tId = (l.target as SimNode).id;
        if (sId === selectedId) connectedIds.add(tId);
        if (tId === selectedId) connectedIds.add(sId);
      });
    }

    gRef.current.selectAll<SVGGElement, SimNode>('.nodes g').each(function(d) {
      const el = d3.select(this);
      const c = STATUS_COLOR[d.status] ?? '#444';
      const hostKey = (d.host ?? '').toLowerCase();
      const hostC = HOST_COLOR_MAP[hostKey] ?? c;

      // 선택 시: 연결 노드는 밝게, 비연결은 페이드
      const isConnected = !selectedId || connectedIds.has(d.id);
      let fadeOpacity = selectedId ? (isConnected ? 1 : 0.15) : 1;
      if (d.nodeType === 'provider' && (d.status === 'idle' || d.status === 'online' || d.status === 'offline')) {
        fadeOpacity = selectedId ? (isConnected ? 0.45 : 0.15) : 0.45;
      }
      if (d.isStale) {
        fadeOpacity *= 0.4;
      }
      el.transition().duration(200).attr('opacity', fadeOpacity);

      const isSelected = d.id === selectedId;

      // 본체 원
      el.select<SVGCircleElement>('circle.node-body')
        .attr('fill', isSelected ? SELECT_COLOR + '44' : '#0a0a18')
        .attr('stroke', isSelected ? SELECT_GLOW : c)
        .attr('stroke-width', isSelected ? 3.0 : d.status === 'working' ? 3.0 : d.status === 'error' ? 2.0 : 1.2)
        .attr('filter', isSelected ? 'url(#glow-strong)' : '')
        .classed('node-working', d.status === 'working')
        .classed('node-error', d.status === 'error')
        .classed('error-blink-anim', d.status === 'error');

      // 이름 색
      el.select<SVGTextElement>('text.node-label')
        .attr('fill', isSelected ? SELECT_GLOW : c + 'cc');

      // 펄스 링 (working 시 활성)
      el.selectAll('.pulse-ring').attr('stroke', d.status === 'working' ? c : 'none');

      // 작업중 태스크 텍스트 갱신
      let taskText = '';
      if (d.currentTask) {
        if (d.id.startsWith('fleet:') && d.nodeType === 'provider') {
          taskText = getRemoteTaskSummary(d);
        } else {
          const rawTask = d.currentTask.trim().replace(/\s+/g, ' ');
          taskText = rawTask.slice(0, 22) + (rawTask.length > 22 ? '…' : '');
        }
      }
      
      const isProv = d.nodeType === 'provider';
      const showPill = isProv && d.status === 'working' && d.currentTask;

      el.select('text.task-text')
        .style('display', showPill ? 'none' : 'block')
        .text(taskText)
        .attr('fill', STATUS_COLOR.working + '99');

      el.selectAll('.task-pill-fo').remove();
      if (showPill) {
        const task = d.currentTask ?? '';
        const truncatedTask = task.slice(0, 60) + (task.length > 60 ? '…' : '');
        const elapsed = getElapsedTime(d.since);
        const nodeR = d.id.startsWith('mirror:') ? NODE_R * 0.7 : NODE_R;
        
        el.append('foreignObject')
          .attr('class', 'task-pill-fo')
          .attr('width', 220)
          .attr('height', 45)
          .attr('x', nodeR + 6)
          .attr('y', -18)
          .style('pointer-events', 'none')
          .html(`
            <div xmlns="http://www.w3.org/1999/xhtml" style="
              display: inline-flex;
              align-items: center;
              background: rgba(10, 10, 24, 0.85);
              border: 1px solid rgba(34, 211, 238, 0.45);
              border-radius: 8px;
              padding: 3px 6px;
              color: #22d3ee;
              font-family: 'JetBrains Mono', monospace;
              font-size: 6.5px;
              line-height: 1.2;
              box-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
              max-width: 200px;
              word-break: break-all;
            ">
              <span style="font-weight: 500;">${truncatedTask}</span>
              ${elapsed ? `<span style="color: #64748b; margin-left: 4px; font-weight: bold; flex-shrink: 0;">${elapsed}</span>` : ''}
            </div>
          `);
      }

      // 선택/비교 링
      el.select<SVGCircleElement>('circle.select-ring')
        .attr('stroke', isSelected ? SELECT_COLOR : 'none')
        .attr('filter', isSelected ? 'url(#glow-strong)' : '');
      el.select<SVGCircleElement>('circle.compare-ring')
        .attr('stroke', compareId === d.id ? '#FFB74D' : 'none');
    });

    // Session node status dot + IS active badge update
    const isNow = Date.now();
    const isActs = isMessagesRef.current;
    const recentWindow = 20 * 60 * 1000; // 20분
    // IS 활동 카운트 맵: sender → {count, isFleetStatus}
    const isCountMap = new Map<string, { count: number; isFleetStatus: boolean }>();
    for (const m of isActs) {
      if (isNow - parseNcoTs(m.ts) >= recentWindow) continue;
      const key = m.from.toLowerCase();
      const isFleetStatus = /^(status:|fleet-sync|config=)/i.test(m.text ?? '');
      const existing = isCountMap.get(key);
      if (existing) { existing.count++; if (isFleetStatus) existing.isFleetStatus = true; }
      else isCountMap.set(key, { count: 1, isFleetStatus });
    }
    gRef.current.selectAll<SVGGElement, SimNode>('.nodes g').each(function(d) {
      if (d.nodeType !== 'session' && d.nodeType !== 'nco-session') return;
      const el = d3.select(this);
      const sc = STATUS_COLOR[d.status] ?? '#66BB6A';
      const isWorking = d.status === 'working';
      // working 시: 강한 글로우 + 밝은 stroke + 펄스 링
      el.select('.node-body')
        .attr('filter', isWorking ? 'url(#glow-working)' : '')
        .attr('stroke', isWorking ? '#29B6F6' : sc)
        .attr('stroke-width', isWorking ? 3.0 : 1);
      el.select('.session-body-circle')
        .attr('stroke', isWorking ? '#29B6F6' : sc)
        .attr('stroke-width', isWorking ? 3.0 : 1)
        .classed('node-breathe', isWorking);
      // working 시 펄스 링 추가/갱신 (없으면 생성)
      let pulseRing = el.select('.working-pulse');
      if (isWorking) {
        if (pulseRing.empty()) {
          el.insert('circle', ':first-child')
            .attr('class', 'working-pulse pulse-ring')
            .attr('r', SESSION_NODE_R + 4).attr('fill', 'none')
            .attr('stroke', '#29B6F6').attr('stroke-width', 1.5);
        } else {
          pulseRing.attr('stroke', '#29B6F6');
        }
      } else {
        pulseRing.remove();
      }
      // IS 활성 배지: 최근 20분 내 IS 메시지 발신 세션에 표시 + 메시지 수
      const isInfo = isCountMap.get(d.label.toLowerCase());
      el.select('.is-badge').remove();
      if (isInfo) {
        const label = isInfo.count > 1 ? `IS·${isInfo.count}` : 'IS';
        const color = isInfo.isFleetStatus ? '#4CAF50' : '#26C6DA'; // fleet status → 초록, 일반 → cyan
        el.append('text')
          .attr('class', 'is-badge')
          .attr('text-anchor', 'middle')
          .attr('x', 24).attr('y', -24)
          .attr('font-size', '6px')
          .attr('font-family', "'JetBrains Mono', monospace")
          .attr('fill', color)
          .text(label);
      }
    });

    // 엣지 활성/비활성 갱신 — working/통신 표시 강화
    const nodeStatusMap = new Map(sim.nodes().map(n => [n.id, n.status]));
    // IS 최근 2분 내 통신 활성 세션 Set + 통신 쌍
    const isNowEdge = Date.now();
    const recentCommSenders = new Set<string>();  // 최근 메시지 보낸 세션
    const recentCommPairs = new Set<string>();
    for (const m of isMessagesRef.current) {
      if (isNowEdge - parseNcoTs(m.ts) < 120_000) {
        const from = m.from.toLowerCase();
        recentCommSenders.add(from);
        if (m.to && m.to !== 'broadcast' && m.to !== 'all' && m.to !== '') {
          recentCommPairs.add([from, m.to.toLowerCase()].sort().join('↔'));
        }
      }
    }
    gRef.current.selectAll<SVGPathElement, SimLink>('.links path').each(function(d) {
      const srcId = (d.source as SimNode).id;
      const tgtId = (d.target as SimNode).id;
      const srcWorking = nodeStatusMap.get(srcId) === 'working';
      const tgtWorking = nodeStatusMap.get(tgtId) === 'working';
      const active = srcWorking || tgtWorking;
      // task/file 엣지는 상태 업데이트 스킵
      const et = (d as any).edgeType;
      if (et === 'task' || et === 'file') return;
      const isSelectedEdge = selectedId && (srcId === selectedId || tgtId === selectedId);
      const isSessionProvEdge = d.id.startsWith('sess-prov-e:');
      const isISEdge = d.id.startsWith('is-e:');
      const edgeFade = selectedId && !isSelectedEdge ? 0.06 : 1;

      // IS 통신 엣지: 최근 통신이면 밝고 빠르게 흐르는 효과
      if (isISEdge) {
        const srcLabel = (d.source as SimNode).label?.toLowerCase() ?? '';
        const tgtLabel = (d.target as SimNode).label?.toLowerCase() ?? '';
        // 직접 통신 쌍 OR 양쪽 중 하나라도 최근 메시지 발신 = 통신 활성
        const isDirectComm = recentCommPairs.has([srcLabel, tgtLabel].sort().join('↔'));
        const isActiveSender = recentCommSenders.has(srcLabel) || recentCommSenders.has(tgtLabel);
        const isRecentComm = isDirectComm || isActiveSender;
        d3.select(this)
          .attr('stroke', isRecentComm ? '#26C6DA' : active ? '#29B6F6aa' : '#ffffff44')
          .attr('stroke-width', isRecentComm ? 2.0 : active ? 1.0 : 0.4)
          .attr('stroke-dasharray', isRecentComm ? '6,3' : '3,5')
          .attr('stroke-opacity', edgeFade * (isRecentComm ? 0.9 : 0.5))
          .classed('comm-active', isRecentComm)
          .classed('edge-active', false);
        return;
      }

      // 세션↔프로바이더 엣지
      if (isSessionProvEdge) {
        d3.select(this)
          .attr('stroke', active ? '#29B6F6cc' : '#ffffff33')
          .attr('stroke-width', active ? 1.5 : 0.4)
          .attr('stroke-dasharray', active ? '4,3' : '3,5')
          .attr('stroke-opacity', edgeFade)
          .classed('comm-active', active)
          .classed('edge-active', false);
        return;
      }

      // 일반 엣지
      const c = isSelectedEdge ? SELECT_COLOR + 'cc' : active ? '#29B6F6cc' : '#ffffff22';
      const sw = isSelectedEdge ? 1.5 : active ? 1.0 : 0.25;
      d3.select(this)
        .attr('stroke', c)
        .attr('stroke-width', sw)
        .attr('stroke-dasharray', active ? '4,3' : isSelectedEdge ? '0' : '2,4')
        .attr('stroke-opacity', edgeFade)
        .attr('marker-end', 'none')
        .classed('edge-active', active)
        .classed('comm-active', active);
    });

    // ── 파티클 플로우 (호스트→working 프로바이더 엣지) ──
    const activeFleetLinks = sim.force<d3.ForceLink<SimNode, SimLink>>('link')?.links().filter(l => {
      const src = l.source as SimNode;
      const tgt = l.target as SimNode;
      const tgtStatus = nodeStatusMap.get(tgt.id) ?? tgt.status;
      // fleet-e:(호스트→원격 미러) + sess-prov-e:(세션→로컬 프로바이더): target이 working이면 파티클
      // e-task-(working 프로바이더→태스크 노드): source가 working이면 파티클
      // — 기존엔 fleet-e:만 허용해 로컬 프로바이더 작업 시 파티클이 전혀 안 나오는 버그
      if (!tgt) return false;
      if (l.id.startsWith('fleet-e:') || l.id.startsWith('sess-prov-e:')) return tgtStatus === 'working';
      if (l.id.startsWith('e-task-')) {
        const srcStatus = nodeStatusMap.get(src.id) ?? src.status;
        return srcStatus === 'working';
      }
      return false;
    }) ?? [];

    const particleData: Array<{ id: string; linkId: string; begin: string }> = [];
    activeFleetLinks.forEach(l => {
      particleData.push({ id: `${l.id}-p-0`, linkId: l.id, begin: '0s' });
      particleData.push({ id: `${l.id}-p-1`, linkId: l.id, begin: '0.6s' });
      particleData.push({ id: `${l.id}-p-2`, linkId: l.id, begin: '1.2s' });
    });

    let particleGroup = gRef.current.select<SVGGElement>('.edge-particles');
    if (particleGroup.empty()) {
      particleGroup = gRef.current.append('g').attr('class', 'edge-particles');
    }

    const particles = particleGroup.selectAll<SVGCircleElement, any>('circle')
      .data(particleData, d => d.id);

    particles.exit().remove();

    const particlesEnter = particles.enter().append('circle')
      .attr('r', 1.8)
      .attr('fill', '#22d3ee')
      .attr('filter', 'url(#glow-working)');

    particlesEnter.append('animateMotion')
      .attr('dur', '1.8s')
      .attr('repeatCount', 'indefinite')
      .attr('begin', d => d.begin)
      .append('mpath')
      .attr('href', d => `#path-${d.linkId}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, selectedId, compareId, tasksByAgent, nodeDataMap]);

  // ── 검색 하이라이트: searchQuery 변화 시 노드 opacity 조정 ──────
  useEffect(() => {
    if (!gRef.current) return;
    const q = searchQuery.trim().toLowerCase();
    gRef.current.selectAll<SVGGElement, SimNode>('.nodes g[data-node-id]').each(function(d) {
      const baseId = d.id.startsWith('fleet:') ? d.id.split(':').pop()!
        : d.id.startsWith('mirror:') ? d.id.split(':').slice(2).join(':')
        : d.id;
      const match = !q || d.id.toLowerCase().includes(q) || d.label.toLowerCase().includes(q) || baseId.toLowerCase().includes(q)
        || (d.role ?? '').toLowerCase().includes(q)
        || (d.cwd ?? '').toLowerCase().includes(q)
        || (d.currentTask ?? '').toLowerCase().includes(q);
      let targetOpacity = q && !match ? 0.15 : 1;
      if (d.isStale) {
        targetOpacity *= 0.4;
      }
      d3.select(this).transition().duration(200).attr('opacity', targetOpacity);
    });
  }, [searchQuery]);

  // ── IS 메시지 활동 맵 (세션 label → {count, lastTs}) ────────────
  const isActivityMap = useMemo(() => {
    const m = new Map<string, { count: number; lastTs: string }>();
    isMessages.forEach(msg => {
      const key = msg.from.toLowerCase();
      const prev = m.get(key);
      if (!prev || msg.ts > prev.lastTs) {
        m.set(key, { count: (prev?.count ?? 0) + 1, lastTs: msg.ts });
      } else {
        m.set(key, { ...prev, count: prev.count + 1 });
      }
    });
    return m;
  }, [isMessages]);

  // ── 호버 노드 & 툴팁 데이터 ────────────────────────────────────
  const hoverNode = hoverId ? simRef.current?.nodes().find(n => n.id === hoverId) : null;
  const hoverTasks = useMemo(() => {
    if (!hoverId) return { running: [], completed: [], failed: [], pending: [] };
    const all = tasksByAgent.get(hoverId) ?? [];
    return {
      running:   all.filter(t => t.status === 'running').slice(0, 3),
      completed: all.filter(t => t.status === 'completed').slice(0, 5),
      failed:    all.filter(t => t.status === 'failed').slice(0, 3),
      pending:   all.filter(t => t.status === 'pending').slice(0, 3),
    };
  }, [hoverId, tasksByAgent]);

  const handleSvgMouseMove = useCallback((event: React.MouseEvent) => {
    if (!hoverId || !svgRef.current) return;
    const node = simRef.current?.nodes().find(n => n.id === hoverId);
    if (!node) return;
    const transform = d3.zoomTransform(svgRef.current);
    setHoverPos({
      x: transform.applyX(node.x ?? 0),
      y: transform.applyY(node.y ?? 0),
    });
  }, [hoverId]);

  // 실시간 활동 — 노드 ID별 활동 목록
  const nodeActivities = useMemo(() => {
    const m = new Map<string, ActivityRecord[]>();
    // 노드 ID 집합 사전 구성 (nodes prop 사용)
    const nodeIds = new Set(nodes.map((n: any) => n.id as string));
    for (const [session, acts] of Object.entries(liveActivities)) {
      // 1) 정확 매칭: session:nova-macstudio-claude-1 형태
      if (nodeIds.has(`session:${session}`)) {
        m.set(`session:${session}`, acts);
        continue;
      }
      // 2) NCO 프로바이더 직접 ID 매핑 (nco-로 시작하는 세션)
      const ncoId = session.replace(/^nco-/, '');
      if (nodeIds.has(ncoId)) {
        m.set(ncoId, acts);
        continue;
      }
      // 3) device prefix 없이 claude-N suffix 패턴 → session 노드 탐색
      // "claude-2" → session:*-claude-2 형태의 노드 탐색
      const matchNode = nodes.find((n: any) =>
        (n.id as string).startsWith('session:') && (n.id as string).endsWith(`-${session}`)
      );
      if (matchNode) {
        m.set(matchNode.id as string, acts);
        continue;
      }
      // 4) 폴백: session:session 형태로 저장
      m.set(`session:${session}`, acts);
    }
    return m;
  }, [liveActivities, nodes]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        style={{ background: 'transparent', display: 'block' }}
        onMouseMove={handleSvgMouseMove}
      />

      {/* 실시간 활동 스트림 오버레이 (좌상단) */}
      {Object.keys(liveActivities).length > 0 && (
        <div style={{
          position: 'absolute', top: 12, left: 12,
          display: 'flex', flexDirection: 'column', gap: 4,
          maxHeight: 200, overflowY: 'auto',
          pointerEvents: 'none', zIndex: 100,
        }}>
          {Object.entries(liveActivities).flatMap(([session, acts]) =>
            acts.map((a, i) => {
              const toolIcon: Record<string, string> = {
                Read: '📖', Write: '✏️', Edit: '✏️', MultiEdit: '✏️',
                Bash: '⚡', Glob: '🔍', Grep: '🔍', WebFetch: '🌐', WebSearch: '🌐',
              };
              const icon = toolIcon[a.tool] ?? '🔧';
              const fname = a.file ? a.file.split('/').pop() ?? a.file : '';
              return (
                <div key={`${session}-${i}`} style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: '#08081acc', backdropFilter: 'blur(4px)',
                  border: '1px solid #29B6F633',
                  borderLeft: '2px solid #29B6F6',
                  borderRadius: 4, padding: '3px 8px',
                  fontSize: 8, fontFamily: "'JetBrains Mono', monospace",
                  color: '#8898aa', maxWidth: 320,
                }}>
                  <span style={{ fontSize: 10 }}>{icon}</span>
                  <span style={{ color: '#29B6F6bb', minWidth: 40 }}>{session.replace(/^.+?(?=claude-)/, '').slice(0, 12) || session.slice(0, 12)}</span>
                  <span style={{ color: '#7a8a9a' }}>{a.action}</span>
                  <span style={{ color: '#8898aa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}
                    title={a.file}>{fname || a.file.slice(0, 40)}</span>
                  {a.project && <span style={{ color: '#667788', borderLeft: '1px solid #2a3a4a', paddingLeft: 5 }}>{a.project}</span>}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 범례 */}
      <div style={{
        position: 'absolute', bottom: 16, left: 16,
        display: 'flex', flexDirection: 'column', gap: 6,
        background: '#08081488', backdropFilter: 'blur(6px)',
        border: '1px solid #1a1a3a', borderRadius: 8, padding: '8px 12px',
        fontSize: 8.5, fontFamily: "'JetBrains Mono', monospace",
      }}>
        {[
          { color: '#29B6F6', label: '작업중', dash: false },
          { color: '#66BB6A', label: '대기중', dash: true },
        ].map(({ color, label, dash }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="28" height="8">
              <line x1="0" y1="4" x2="28" y2="4"
                stroke={color} strokeWidth="1.5"
                strokeDasharray={dash ? '4,3' : '0'} />
            </svg>
            <span style={{ color }}>{label}</span>
          </div>
        ))}
        <div style={{ color: '#7a8aaa', marginTop: 2, borderTop: '1px solid #2a2a4a', paddingTop: 4 }}>
          <span style={{ color: '#9aaabb' }}>arc</span> = 성공률
        </div>
      </div>

      {/* "?" 단축키 힌트 버튼 */}
      <div
        onClick={() => setShowHelp(v => !v)}
        style={{
          position: 'absolute', bottom: 16, right: 16,
          width: 24, height: 24, borderRadius: '50%',
          background: showHelp ? '#1a1a3a' : '#0a0a18',
          border: `1px solid ${showHelp ? '#29B6F6' : '#1a1a3a'}`,
          color: showHelp ? '#29B6F6' : '#334',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, fontWeight: 700, cursor: 'pointer',
          fontFamily: "'JetBrains Mono', monospace",
          userSelect: 'none',
        }}
        title="단축키 도움말 (?)">?</div>

      {/* 단축키 도움말 오버레이 */}
      {showHelp && (
        <div style={{
          position: 'absolute', bottom: 48, right: 16,
          background: '#08081e', border: '1px solid #1a1a3a',
          borderRadius: 10, padding: '14px 16px',
          fontSize: 8.5, fontFamily: "'JetBrains Mono', monospace",
          color: '#8898aa', minWidth: 220,
          boxShadow: '0 12px 40px #000000cc',
        }}>
          <div style={{ color: '#29B6F6', fontSize: 9, fontWeight: 700, marginBottom: 10, letterSpacing: 1.5 }}>단축키</div>
          {[
            ['스크롤 / 핀치', '줌 인/아웃'],
            ['드래그 (빈 공간)', '패닝'],
            ['노드 클릭', '선택 → 상세 패널'],
            ['Ctrl+클릭 (노드)', '비교 모드 (오렌지 링)'],
            ['빈 공간 클릭', '선택 해제'],
            ['노드 호버', '툴팁 (태스크 현황)'],
            ['?', '이 도움말 토글'],
            ['Esc', '도움말 닫기'],
          ].map(([key, desc]) => (
            <div key={key} style={{ display: 'flex', gap: 10, padding: '3px 0', borderBottom: '1px solid #0d0d1e' }}>
              <span style={{
                color: '#29B6F688', minWidth: 120,
                background: '#0a1929', borderRadius: 3,
                padding: '1px 5px', fontSize: 8,
              }}>{key}</span>
              <span style={{ color: '#8898aa' }}>{desc}</span>
            </div>
          ))}
          <div style={{ marginTop: 10, color: '#6a7a8a', fontSize: 7.5, lineHeight: 1.7 }}>
            노드 크기 = 태스크 수 · arc = 성공률<br/>
            <span style={{ color: '#FFB74D99' }}>오렌지 링 = 비교 대상 · </span>
            <span style={{ color: '#EF535099' }}>✗배지 = 24h 실패</span>
          </div>
        </div>
      )}

      {/* 툴팁 */}
      {hoverNode && (
        <div
          onMouseEnter={() => setHoverId(hoverId)}
          style={{
            position: 'absolute',
            left: hoverPos.x,
            top: hoverPos.y,
            transform: 'translate(-50%, calc(-100% - 58px))',
            background: '#08081e',
            border: `1px solid ${STATUS_COLOR[hoverNode.status] ?? '#334'}66`,
            borderRadius: 10,
            padding: '10px 14px',
            fontSize: 9,
            color: '#bbb',
            zIndex: 200,
            boxShadow: `0 12px 40px #000000cc, 0 0 20px ${STATUS_COLOR[hoverNode.status] ?? '#000'}22`,
            minWidth: 200,
            maxWidth: 280,
            fontFamily: "'JetBrains Mono', monospace",
          }}
        >
          {/* 프로젝트 메시 노드 툴팁 */}
          {hoverNode.id.startsWith('sel-proj:') ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 16 }}>📁</span>
                <div>
                  <div style={{ color: '#FFB74D', fontWeight: 700, fontSize: 11 }}>
                    {hoverNode.label.replace(/^📁\s*/, '')}
                  </div>
                  <div style={{ color: '#6a7a8a', fontSize: 8 }}>PROJECT MESH</div>
                </div>
              </div>
              <div style={{ fontSize: 7.5, color: '#8a9aaa', background: '#100d00', borderRadius: 4, padding: '5px 8px' }}>
                <div>담당: <span style={{ color: '#FFB74Daa' }}>{hoverNode.provider ?? ''}</span></div>
              </div>
            </div>
          ) : hoverNode.nodeType === 'team' ? (
            /* 팀 노드 툴팁 — 멤버 + 워크플로우 단계별 카운트 */
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 14, color: hoverNode.teamColor || '#8b5cf6' }}>▣</span>
                <div>
                  <div style={{ color: hoverNode.teamColor || '#8b5cf6', fontWeight: 700, fontSize: 11 }}>{hoverNode.label}</div>
                  <div style={{ color: '#6a7a8a', fontSize: 8 }}>TEAM {hoverNode.status === 'working' ? '· ▶ working' : '· idle'}</div>
                </div>
              </div>
              <div style={{ fontSize: 8, color: '#8a9aaa', marginBottom: 6 }}>
                멤버: {(hoverNode.teamMembers ?? []).join(', ') || '(없음)'}
              </div>
              {hoverNode.currentTask && (
                <div style={{ fontSize: 8, color: '#22d3eeaa', marginBottom: 6, wordBreak: 'break-all' }}>
                  ▶ {hoverNode.currentTask.slice(0, 80)}
                </div>
              )}
              <table style={{ fontSize: 7.5, color: '#8a9aaa', width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  {TEAM_STAGES.map(stage => {
                    const st = hoverNode.teamWorkflow?.[stage];
                    return (
                      <tr key={stage}>
                        <td style={{ padding: '1px 4px', color: '#aab' }}>{TEAM_STAGE_LABEL[stage]}</td>
                        <td style={{ padding: '1px 4px', color: st && st.running > 0 ? '#22d3ee' : '#556' }}>▶{st?.running ?? 0}</td>
                        <td style={{ padding: '1px 4px', color: st && st.completed > 0 ? '#4CAF50' : '#556' }}>✓{st?.completed ?? 0}</td>
                        <td style={{ padding: '1px 4px', color: st && st.failed > 0 ? '#ef4444' : '#556' }}>✗{st?.failed ?? 0}</td>
                        <td style={{ padding: '1px 4px', color: '#556' }}>⏸{st?.pending ?? 0}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : hoverNode.nodeType === 'org' ? (
            /* 회사(AX그룹) 노드 툴팁 */
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 15, color: '#a78bfa' }}>◉</span>
                <div>
                  <div style={{ color: '#a78bfa', fontWeight: 700, fontSize: 11 }}>{hoverNode.label}</div>
                  <div style={{ color: '#6a7a8a', fontSize: 8 }}>COMPANY · AX GROUP</div>
                </div>
              </div>
              <div style={{ fontSize: 8.5, color: '#8a9aaa' }}>소속 팀 {hoverNode.teamCount ?? 0}개</div>
            </div>
          ) : hoverNode.nodeType === 'task' ? (
            /* 태스크 노드 툴팁 (세포분열 버블) */
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 14 }}>⬡</span>
                <div>
                  <div style={{ color: hoverNode.recentDone ? '#78909C' : '#29B6F6', fontWeight: 700, fontSize: 10 }}>
                    {hoverNode.recentDone ? '✓ 완료' : '▶ 작업중'}
                  </div>
                  <div style={{ color: '#6a7a8a', fontSize: 8 }}>{hoverNode.provider ?? ''}</div>
                </div>
              </div>
              <div style={{ color: '#aaa', fontSize: 8.5, lineHeight: 1.6, wordBreak: 'break-all',
                background: '#0a1020', borderRadius: 5, padding: '6px 8px', maxHeight: 120, overflowY: 'auto' }}>
                {hoverNode.fullPrompt || hoverNode.label || '(프롬프트 없음)'}
              </div>
            </div>
          ) : (hoverNode.nodeType === 'session' || hoverNode.nodeType === 'nco-session') ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 14, color: hoverNode.id.startsWith('host:') ? '#66BB6A' : hoverNode.id.startsWith('fleet:') ? '#29B6F6' : '#CE93D8' }}>
                  {hoverNode.id.startsWith('host:') ? '⌂' : hoverNode.id.startsWith('fleet:') ? '⬡' : '◈'}
                </span>
                <div>
                  <div style={{ color: '#c0d0e0', fontWeight: 700, fontSize: 11 }}>{hoverNode.label}</div>
                  <div style={{ color: '#5a6a7a', fontSize: 8 }}>{hoverNode.host ?? ''}</div>
                </div>
                <div style={{ marginLeft: 'auto', fontSize: 8, color: hoverNode.status === 'online' || hoverNode.status === 'working' ? '#66BB6A' : '#37474F',
                  background: (hoverNode.status === 'online' || hoverNode.status === 'working' ? '#66BB6A' : '#37474F') + '18',
                  borderRadius: 3, padding: '1px 6px' }}>
                  {hoverNode.status}
                </div>
              </div>
              {hoverNode.cwd && (
                <div style={{ fontSize: 7.5, color: '#4a8a9a', background: '#081820', borderRadius: 4, padding: '4px 8px', marginBottom: 5,
                  overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  📁 {hoverNode.cwd}
                </div>
              )}
              {hoverNode.connectedSince && (
                <div style={{ fontSize: 7.5, color: '#5a6a7a', marginBottom: 4 }}>
                  연결: <span style={{ color: '#7a9aaa' }}>{hoverNode.connectedSince}</span>
                </div>
              )}
              {hoverNode.nodeType === 'nco-session' && (
                <div style={{ fontSize: 7.5, color: '#29B6F688', marginTop: 4 }}>NCO 에이전트 세션</div>
              )}
              {/* IS 활동 정보 */}
              {(() => {
                const isKey = hoverNode.label.toLowerCase();
                const isAct = isActivityMap.get(isKey);
                return isAct ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5,
                    background: '#091520', borderRadius: 4, padding: '3px 8px', fontSize: 7.5 }}>
                    <span style={{ color: '#26C6DA' }}>IS</span>
                    <span style={{ color: '#5a8a9a' }}>메시지 {isAct.count}건</span>
                    <span style={{ color: '#4a7a8a', marginLeft: 'auto' }}>
                      {isAct.lastTs ? new Date(parseNcoTs(isAct.lastTs)).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''}
                    </span>
                  </div>
                ) : null;
              })()}
            </div>
          ) : (
          <>
          {/* 헤더 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            {(() => {
              const baseId = hoverNode.id.startsWith('fleet:') ? hoverNode.id.split(':').pop()! : hoverNode.id;
              return PROVIDER_LOGO[baseId]
                ? <img src={PROVIDER_LOGO[baseId]} width={16} height={16} style={{ filter: 'invert(1)', opacity: 0.85 }} />
                : <span style={{ fontSize: 12, fontWeight: 700, color: STATUS_COLOR[hoverNode.status] }}>{ROLE_FALLBACK[hoverNode.role] ?? baseId.slice(0,2).toUpperCase()}</span>;
            })()}
            <div>
              <div style={{ color: STATUS_COLOR[hoverNode.status], fontWeight: 700, fontSize: 11 }}>
                {hoverNode.label}
              </div>
              <div style={{ color: '#6a7a8a', fontSize: 8 }}>{hoverNode.role}</div>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
              <div style={{ color: '#FFD700', fontSize: 13, fontWeight: 800 }}>{hoverNode.score}</div>
              <div style={{ color: '#5a6a7a', fontSize: 7.5 }}>점수</div>
            </div>
          </div>

          {/* 상태 + 성공률 */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <div style={{
              background: STATUS_COLOR[hoverNode.status] + '18',
              border: `1px solid ${STATUS_COLOR[hoverNode.status]}44`,
              borderRadius: 4, padding: '2px 8px', fontSize: 8,
              color: STATUS_COLOR[hoverNode.status],
            }}>
              {hoverNode.status === 'working' ? '▶ 작업중' : hoverNode.status === 'idle' ? '● 대기중' : hoverNode.status === 'error' ? '✗ CB 차단' : '● 온라인'}
            </div>
            <div style={{ color: '#5a6a7a', fontSize: 8, alignSelf: 'center' }}>
              성공률 <span style={{ color: '#66BB6A' }}>{hoverNode.successRate}%</span>
            </div>
            <div style={{ color: '#5a6a7a', fontSize: 8, alignSelf: 'center', marginLeft: 'auto' }}>
              총 <span style={{ color: '#8898aa' }}>{hoverNode.taskCount}</span>건
            </div>
            {hoverNode.failedLast24h > 0 && (
              <div style={{ color: '#EF535088', fontSize: 8, alignSelf: 'center', marginLeft: 6 }}>
                24h실패 <span style={{ color: '#EF5350', fontWeight: 700 }}>{hoverNode.failedLast24h}</span>
              </div>
            )}
          </div>

          {/* 응답시간 지표 */}
          {(hoverNode.avgDurationMs > 0 || hoverNode.p95LatencyMs > 0) && (
            <div style={{ display: 'flex', gap: 10, marginBottom: 8, padding: '4px 6px', background: '#0a0a14', borderRadius: 4, fontSize: 7.5 }}>
              {hoverNode.avgDurationMs > 0 && (
                <span style={{ color: '#5a6a7a' }}>
                  평균 <span style={{ color: '#8898aa', fontFamily: "'JetBrains Mono', monospace" }}>{fmtMs(hoverNode.avgDurationMs)}</span>
                </span>
              )}
              {hoverNode.p95LatencyMs > 0 && (
                <span style={{ color: '#5a6a7a' }}>
                  p95 <span style={{ color: hoverNode.p95LatencyMs > 30000 ? '#FFB74D' : '#8898aa', fontFamily: "'JetBrains Mono', monospace" }}>{fmtMs(hoverNode.p95LatencyMs)}</span>
                </span>
              )}
            </div>
          )}

          {/* CircuitBreaker / 연속 실패 경고 */}
          {(hoverNode.circuitState === 'open' || hoverNode.circuitState === 'half-open' || hoverNode.consecutiveFailures > 0) && (
            <div style={{
              background: '#1a0808', border: `1px solid ${CB_COLOR[hoverNode.circuitState ?? 'closed']}44`,
              borderRadius: 5, padding: '5px 8px', marginBottom: 8,
              fontSize: 7.5, color: CB_COLOR[hoverNode.circuitState ?? 'closed'], lineHeight: 1.6,
            }}>
              <div style={{ fontWeight: 700, marginBottom: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>
                  서킷브레이커: {hoverNode.circuitState === 'open' ? '차단됨' : hoverNode.circuitState === 'half-open' ? '복구중' : '닫힘'}
                </span>
                {hoverNode.consecutiveFailures > 0 && <span style={{ color: '#EF5350' }}>연속 {hoverNode.consecutiveFailures}회 실패</span>}
                {hoverNode.circuitState === 'open' && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      fetch(`/api/agents/${hoverNode.id}/reset-circuit`, { method: 'POST' })
                        .then(r => r.json())
                        .then(d => { if (d.ok) alert(`✓ ${hoverNode.id} 서킷브레이커 리셋 완료`); });
                    }}
                    style={{
                      marginLeft: 'auto', background: '#EF535022', border: '1px solid #EF535055',
                      color: '#EF5350', borderRadius: 3, padding: '1px 6px', fontSize: 7,
                      cursor: 'pointer', fontFamily: "'JetBrains Mono', monospace",
                    }}
                    title="서킷브레이커를 수동으로 리셋합니다"
                  >
                    ↺ 리셋
                  </button>
                )}
              </div>
              <div style={{ color: '#EF535055', fontSize: 7, marginBottom: 3 }}>
                연속 실패 임계값 초과 → 에이전트 격리됨. 정상화 후 리셋 버튼으로 복구.
              </div>
              {hoverNode.lastError && (
                <div style={{ color: '#EF535088', wordBreak: 'break-all' }}>
                  ✗ {hoverNode.lastError.slice(0, 80)}{hoverNode.lastError.length > 80 ? '…' : ''}
                </div>
              )}
            </div>
          )}

          {/* 현재 작업 */}
          {hoverNode.currentTask && (
            <div style={{
              background: '#0a1929', border: '1px solid #29B6F633',
              borderRadius: 5, padding: '5px 8px', marginBottom: 8,
              fontSize: 8, color: '#29B6F6', lineHeight: 1.5,
            }}>
              <span style={{ color: '#29B6F688', marginRight: 4 }}>▶</span>
              {hoverNode.id.startsWith('fleet:') && hoverNode.nodeType === 'provider' ? (
                <span>
                  {getRemoteTaskSummary(hoverNode)}
                </span>
              ) : (
                <span>
                  {hoverNode.currentTask.slice(0, 100)}{hoverNode.currentTask.length > 100 ? '…' : ''}
                </span>
              )}
            </div>
          )}

          {/* 진행 중 태스크 */}
          {hoverTasks.running.length > 0 && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ color: '#2196F3', fontSize: 7.5, marginBottom: 3, letterSpacing: 1 }}>▶ 진행 중</div>
              {hoverTasks.running.map(t => (
                <div key={t.id} style={{ color: '#4fc3f7', fontSize: 7.5, padding: '1px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 대기 태스크 */}
          {hoverTasks.pending.length > 0 && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ color: '#FFB74D', fontSize: 7.5, marginBottom: 3, letterSpacing: 1 }}>⏳ 대기 중</div>
              {hoverTasks.pending.map(t => (
                <div key={t.id} style={{ color: '#FFB74D88', fontSize: 7.5, padding: '1px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 완료 태스크 */}
          {hoverTasks.completed.length > 0 && (
            <div style={{ marginBottom: 4 }}>
              <div style={{ color: '#5a6a7a', fontSize: 7.5, marginBottom: 3, letterSpacing: 1 }}>✓ 최근 완료</div>
              {hoverTasks.completed.map(t => (
                <div key={t.id} style={{ color: '#6a7a8a', fontSize: 7.5, padding: '1px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 실패 태스크 */}
          {hoverTasks.failed.length > 0 && (
            <div>
              <div style={{ color: '#EF535088', fontSize: 7.5, marginBottom: 3, letterSpacing: 1 }}>✗ 최근 실패</div>
              {hoverTasks.failed.map(t => (
                <div key={t.id} style={{ color: '#EF535055', fontSize: 7.5, padding: '1px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 태스크가 전혀 없는 경우 */}
          {hoverTasks.running.length === 0 && hoverTasks.pending.length === 0 &&
           hoverTasks.completed.length === 0 && hoverTasks.failed.length === 0 && (
            <div style={{ color: '#4a5a6a', fontSize: 8, textAlign: 'center', paddingTop: 4 }}>태스크 기록 없음</div>
          )}
          </>
          )}
        </div>
      )}
    </div>
  );
}
