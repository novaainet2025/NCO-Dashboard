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
import type { GraphNode, GraphEdge, AgentEntry, TaskEntry, InvocationEntry } from '../../types';
import type {
  ActivityRecord,
  OrganizationScoreEntry,
  SessionStatus,
  TeamScoreEntry,
} from '../../hooks/useNCOGraph';
import { parseNcoTs } from '../../hooks/useNCOGraph';
import {
  collectMovedGraphNodeIds,
  consumeOverlayFrame,
  getDragFollowerCascadeDelay,
  getDragOverlayMinIntervalMs,
} from './graphFrameBudget';
import { computeGraphSafeViewport, type GraphFitEdge } from './graphViewport';
import { computeGroupAlignmentLayout } from './groupAlignmentLayout';
import { describeProviderGate } from './providerGateDisplay';
import { providerControlSelectionId } from '../../providerControl';
import {
  collectTeamTaskDetails,
  collectLiveTeamActivity,
  deriveTeamExecutionStatus,
  normalizeTeamNodeId,
  type TeamTaskDetail,
} from './teamLiveStatus';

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
  'grok':         '/logos/grok.svg',      // xAI Grok CLI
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
const SUBAGENT_NODE_R = 10;
const FILE_NODE_R = 4;
const HOST_NODE_R = 26;
// 팀/회사(AX그룹) 노드 크기 — 팀 카드는 제목·상태·5단계 바가 서로
// 겹치지 않도록 각 행의 전용 공간을 확보한다.
const TEAM_NODE_W = 168;
const TEAM_NODE_H = 116;
const ORG_NODE_R = 34;
const TEAM_CARD_LAYOUT = {
  titleY: -36,
  membersY: -22,
  providerY: -9,
  tokenY: 7,
  stageY: 20,
  stageLabelY: 40,
  scheduleY: 65,
} as const;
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

function hexPath(r: number): string {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = Math.PI / 3 * index - Math.PI / 2;
    const point = `${Math.cos(angle) * r},${Math.sin(angle) * r}`;
    return `${index === 0 ? 'M' : 'L'} ${point}`;
  }).join(' ') + ' Z';
}

function subagentVisualStatus(status: string): string {
  if (status === 'starting' || status === 'working') return 'working';
  if (status === 'failed') return 'error';
  if (status === 'completed') return 'online';
  return 'idle';
}

function qualityGradeColor(grade: string): string {
  return grade === 'S' ? '#8b5cf6'
    : grade === 'A' ? '#4ade80'
    : grade === 'B' ? '#22d3ee'
    : grade === 'C' ? '#fbbf24'
    : grade === 'D' ? '#fb923c'
    : grade === 'F' ? '#ef4444'
    : '#94a3b8';
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(tokens >= 10_000_000 ? 0 : 1)}m`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(tokens >= 10_000 ? 0 : 1)}k`;
  return String(Math.max(tokens, 0));
}

function truncateTeamLabel(label: string, maxUnits = 25): string {
  let units = 0;
  let result = '';
  for (const char of Array.from(label)) {
    const nextUnits = /[가-힣ㄱ-ㅎㅏ-ㅣ一-龥]/.test(char) ? 2 : 1;
    if (units + nextUnits > maxUnits) return `${result.trimEnd()}…`;
    units += nextUnits;
    result += char;
  }
  return result;
}

// 밀리초 → 사람이 읽기 쉬운 형식
function fmtMs(ms: number): string {
  if (!ms || ms <= 0) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m${Math.floor((ms % 60000) / 1000)}s`;
}

const TEAM_TASK_STATUS_LABEL: Record<string, string> = {
  running: '실행 중',
  streaming: '응답 생성',
  reviewing: '검토 중',
  assigned: '배정됨',
  queued: '대기열',
  pending: '대기',
};

function teamTaskStatusColor(detail: TeamTaskDetail): string {
  if (detail.isStale) return '#f59e0b';
  if (detail.isExecuting) return '#22d3ee';
  if (detail.status === 'reviewing') return '#a78bfa';
  return '#718198';
}

function formatTaskActivityTime(value: string | null): string {
  if (!value) return '시각 미보고';
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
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

// 리밋 해제 카운트다운: "13:07 해제 ·27m" (해제 시각 + 남은 시간)
function fmtCooldown(until: string | null | undefined): string {
  if (!until) return '';
  const t = Date.parse(until);
  if (Number.isNaN(t)) return '';
  const ms = t - Date.now();
  if (ms <= 0) return '해제 대기'; // cooldown 경과 — 다음 probe에서 풀림
  const d = new Date(t);
  const clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const mins = Math.ceil(ms / 60000);
  const rel = mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h${mins % 60 ? `${mins % 60}m` : ''}`;
  return `${clock} 해제 ·${rel}`;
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

function getHostGroupKey(host: string): string {
  return `host:${host.toLowerCase()}`;
}

function getOrgGroupKey(orgId: string): string {
  return orgId.startsWith('org:') ? orgId : `org:${orgId}`;
}

function getExpansionOffset(nodeId: string): { x: number; y: number } {
  let hash = 0;
  for (let i = 0; i < nodeId.length; i++) hash = ((hash << 5) - hash + nodeId.charCodeAt(i)) | 0;
  const angle = ((Math.abs(hash) % 360) * Math.PI) / 180;
  const radius = 12 + (Math.abs(hash) % 4) * 6;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

function isLocalHostId(host: string | undefined | null): boolean {
  return !host || host === 'nco' || host === 'nova-macstudio';
}

// ── 타입 ─────────────────────────────────────────────────────────
interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  role: string;
  status: string;
  limited?: boolean;   // gate.available===false (statusline과 동일한 차단 단일신호 — 사유는 gateReason)
  cooldownUntil?: string | null; // gate.cooldownUntil — 차단 해제 예정 시각(auth는 null=무기한)
  gateReason?: string | null;    // gate.reason — 'quota'|'rate-limit'(리밋) | 'auth'(인증) | 'generic'(쿨다운)
  score: number;
  enabled: boolean;
  taskCount: number;
  successRate: number;
  avgDurationMs: number;
  p95LatencyMs: number;
  currentTask: string | null;
  pendingCount: number;   // 대기 중 태스크 수
  nodeType: 'provider' | 'session' | 'nco-session' | 'task' | 'subagent' | 'file' | 'team' | 'org' | 'group-badge';
  circuitState?: 'closed' | 'half-open' | 'open'; // CircuitBreaker
  consecutiveFailures: number; // 연속 실패 횟수
  lastError: string | null;    // 마지막 오류 메시지
  host?: string; // 세션 소속 디바이스
  failedLast24h: number; // 24h 실패 수
  recentDone?: boolean; // 최근 완료된 태스크 (잔상 페이드아웃)
  provider?: string;    // 태스크 노드 소속 프로바이더
  fullPrompt?: string;  // 태스크 전체 프롬프트
  subagentStatus?: string;
  subagentSource?: string;
  externalAgentId?: string;
  parentTaskId?: string;
  spawnedByCli?: string;
  invocationTaskId?: string;
  tokenPrompt?: number;
  tokenCompletion?: number;
  tokenTotal?: number;
  tokenTelemetryState?: 'reported' | 'waiting' | 'recent';
  tokenModel?: string;
  tokenUpdatedAt?: string;
  tokenLastReportedTotal?: number;
  tokenLastReportedAt?: string;
  cwd?: string;         // 세션 작업 디렉터리
  connectedSince?: string; // 세션 연결 시각
  homeX?: number;  // 초기 홈 위치 (출렁임 후 복귀용)
  homeY?: number;
  since?: string | null;
  taskId?: string | null;
  isStale?: boolean;
  anchorKnown?: boolean; // 원격 세션: fleet host 앵커 위치를 아는 상태로 심어졌는가 (재앵커 1회 판단용)
  // 팀/회사(AX그룹) 노드 전용
  teamWorkflow?: Record<string, { pending: number; running: number; completed: number; failed: number; skipped?: number }>;
  teamMembers?: string[];
  teamColor?: string | null;
  teamCount?: number;   // org: 소속 팀 수
  orgId?: string | null; // team: 소속 회사
  isAlwaysOn?: boolean;  // 상시임무 — 예약이 없으면 오전/오후 업무보고 마감만 표시
  isActive?: boolean;    // 비활성 팀/회사는 점수 대신 상태를 명시
  schedule?: string | null;  // 실제 실행 예약 cron(5-field)
  workingMemberIds?: string[];
  workingMemberNames?: string[];
  workingTeamLabel?: string | null;
  groupKey?: string;
  groupKind?: 'host' | 'org';
  memberCount?: number;
  workingCount?: number;
  idleCount?: number;
  errorCount?: number;
  qualityGrade?: string;
  qualitySampleSize?: number;
  alignmentTargetX?: number;
  alignmentTargetY?: number;
  alignmentGroupKey?: string;
  alignmentGroupRow?: number;
  alignmentGroupColumn?: number;
  alignmentItemRow?: number;
  alignmentItemColumn?: number;
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  id: string;
  strength: number;
  active: boolean;  // 한쪽이라도 working이면 true
  edgeType?: 'task' | 'subagent' | 'file' | 'session' | 'fleet' | 'ax' | 'team' | 'mesh' | 'broadcast';
  isSessionUse?: boolean;
  label?: string;
  collaborationKind?: 'nco' | 'cli';
}

interface DragSpringDepth1Entry {
  edge: SimLink;
  node: SimNode;
}

// 드래그 중 함께 움직이는 노드의 관계 순서. 화면상 가까운 순서가 아니라
// 실제 그래프의 부모→자식 연결을 기준으로 spring target을 계산한다.
interface DragFollower {
  node: SimNode;
  parentId: string;
  depth: 1 | 2;
  kind: 'hierarchy' | 'host' | 'link';
  /** 링크 종류·활성 상태를 반영한 0~1 관계 강도. 높은 값이 먼저, 더 크게 반응한다. */
  relationStrength: number;
  /** 같은 관계 깊이 안에서의 cascade 순번. 모든 노드를 동시에 이동시키지 않는다. */
  sequence: number;
  offsetX: number;
  offsetY: number;
}

interface HullDatum {
  key: string;
  groupKey: string;
  kind: 'host' | 'org';
  color: string;
  name: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  labelY: number;
  labelText: string;
  isCollapsed: boolean;
  fillOpacity: number;
  strokeWidth: number;
  strokeOpacity: number;
  strokeDasharray: string;
  labelOpacity: number;
  fontWeight: '400' | '700';
  memberCount: number;
  workingCount: number;
  idleCount: number;
  errorCount: number;
}

interface GroupStatusSummary {
  memberCount: number;
  workingCount: number;
  idleCount: number;
  errorCount: number;
  hasWorking: boolean;
  hasError: boolean;
}

function summarizeStatuses(statuses: string[]): GroupStatusSummary {
  const workingCount = statuses.filter(status => status === 'working').length;
  const idleCount = statuses.filter(status => status === 'idle').length;
  const errorCount = statuses.filter(status => status === 'error').length;
  return {
    memberCount: statuses.length,
    workingCount,
    idleCount,
    errorCount,
    hasWorking: workingCount > 0,
    hasError: errorCount > 0,
  };
}

function summarizeGroupStatus(groupNodes: SimNode[]): GroupStatusSummary {
  return summarizeStatuses(groupNodes.map(getEffectiveNodeStatus));
}

function getGroupStatusSuffix(summary: GroupStatusSummary): string {
  if (summary.hasError) return ' ⚠';
  if (summary.hasWorking) return ` ▶${summary.workingCount}`;
  return '';
}

function isEffectivelyWorking(node: Pick<SimNode, 'status'>): boolean {
  return node.status === 'working';
}

function getEffectiveNodeStatus(node: SimNode): string {
  return node.status;
}

interface WorkingTeamMeta {
  workingMemberIds: string[];
  workingMemberNames: string[];
}

function formatWorkingMemberLabel(names: string[]): string {
  if (names.length === 0) return '';
  const visible = names.slice(0, 3).join(',');
  const label = `⚡ ${visible}${names.length > 3 ? '+…' : ''}`;
  return label.length > 20 ? `${label.slice(0, 19)}…` : label;
}

// ── 실행 예약과 업무보고 마감 표시 ─────────────────────────────────
// 우선순위: 엔티티의 실제 schedule(cron) > 상시임무 업무보고 마감(오전11:30·오후18:00 KST).
const pad2 = (n: number) => String(n).padStart(2, '0');

// 상대 시각 라벨 (브라우저 로컬 = 머신 KST 가정). cron/crontab은 로컬 시각 기준.
function formatWhen(target: Date, now = new Date()): { short: string; full: string } {
  const hm = `${pad2(target.getHours())}:${pad2(target.getMinutes())}`;
  const t0 = new Date(target); t0.setHours(0, 0, 0, 0);
  const n0 = new Date(now); n0.setHours(0, 0, 0, 0);
  const days = Math.round((t0.getTime() - n0.getTime()) / 86400000);
  const rel = days <= 0 ? '오늘' : days === 1 ? '내일' : `${pad2(target.getMonth() + 1)}/${pad2(target.getDate())}`;
  return { short: `${rel} ${hm}`, full: `${rel} ${hm} (${pad2(target.getMonth() + 1)}/${pad2(target.getDate())})` };
}

// 5-field cron 매칭 + 다음 실행 계산 (분 단위 스텝, 최대 2일). 로컬 시각 기준.
function cronFieldMatch(value: number, spec: string, min: number): boolean {
  if (spec === '*') return true;
  for (const part of spec.split(',')) {
    if (part.startsWith('*/')) {
      const step = parseInt(part.slice(2), 10);
      if (step > 0 && (value - min) % step === 0) return true;
    } else if (part.includes('-')) {
      const [a, b] = part.split('-').map(Number);
      if (value >= a && value <= b) return true;
    } else if (Number(part) === value) {
      return true;
    }
  }
  return false;
}
function nextCronRun(cron: string, now = new Date()): Date | null {
  const f = cron.trim().split(/\s+/);
  if (f.length !== 5) return null;
  const [mn, hr, dom, mon, dow] = f;
  const t = new Date(now);
  t.setSeconds(0, 0);
  t.setMinutes(t.getMinutes() + 1);
  for (let i = 0; i < 2 * 24 * 60; i++) {
    const jsDow = t.getDay(); // 0=일
    const dowOk = dow === '*' || cronFieldMatch(jsDow, dow.replace(/\b7\b/g, '0'), 0);
    if (
      cronFieldMatch(t.getMinutes(), mn, 0) &&
      cronFieldMatch(t.getHours(), hr, 0) &&
      cronFieldMatch(t.getDate(), dom, 1) &&
      cronFieldMatch(t.getMonth() + 1, mon, 1) &&
      dowOk
    ) {
      return new Date(t);
    }
    t.setMinutes(t.getMinutes() + 1);
  }
  return null;
}
// cron → 사람이 읽는 주기 설명
function describeCron(cron: string): string {
  const f = cron.trim().split(/\s+/);
  if (f.length !== 5) return cron;
  const [mn, hr, dom, mon, dow] = f;
  if (mn.startsWith('*/') && hr === '*') return `${mn.slice(2)}분마다`;
  if (hr.startsWith('*/') && mn === '0') return `${hr.slice(2)}시간마다`;
  if (hr === '*' && /^\d+$/.test(mn)) return `매시 ${mn}분`;
  if (/^\d+$/.test(mn) && /^\d+$/.test(hr) && dom === '*' && mon === '*' && dow === '*') return `매일 ${pad2(+hr)}:${pad2(+mn)}`;
  return cron;
}

interface ScheduleDisplay {
  icon: '⌛' | '📝';
  short: string;
  tooltip: string;
}

// 상시임무 업무보고 마감. 팀 작업 실행 예약이 아니므로 라벨을 명시적으로 구분한다.
const REPORT_SLOTS_KST: Array<[number, number, string]> = [[11, 30, '오전'], [18, 0, '오후']];
function nextReportRun(now = new Date()): ScheduleDisplay {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear(), mo = kst.getUTCMonth(), d = kst.getUTCDate();
  for (const [h, mi, slot] of REPORT_SLOTS_KST) {
    const at = Date.UTC(y, mo, d, h, mi);
    if (at > kst.getTime()) {
      return {
        icon: '📝',
        short: `보고 ${pad2(h)}:${pad2(mi)}`,
        tooltip: `📝 업무보고 마감: 매일 오전 11:30 · 오후 18:00 KST\n다음 마감: 오늘 ${slot} ${pad2(h)}:${pad2(mi)} KST\n팀 작업 실행 예약이 아닙니다.`,
      };
    }
  }
  const [h, mi, slot] = REPORT_SLOTS_KST[0];
  return {
    icon: '📝',
    short: `내일 보고 ${pad2(h)}:${pad2(mi)}`,
    tooltip: `📝 업무보고 마감: 매일 오전 11:30 · 오후 18:00 KST\n다음 마감: 내일 ${slot} ${pad2(h)}:${pad2(mi)} KST\n팀 작업 실행 예약이 아닙니다.`,
  };
}

function scheduleInfo(d: { schedule?: string | null; isAlwaysOn?: boolean }): ScheduleDisplay | null {
  if (d.schedule && d.schedule.trim()) {
    const desc = describeCron(d.schedule);
    const next = nextCronRun(d.schedule);
    if (next) {
      const w = formatWhen(next);
      return {
        icon: '⌛',
        short: w.short,
        tooltip: `⏰ 실제 실행 예약: ${desc} (${d.schedule.trim()})\n다음 실행: ${w.full}`,
      };
    }
    return {
      icon: '⌛',
      short: desc,
      tooltip: `⏰ 실제 실행 예약: ${desc} (${d.schedule.trim()})`,
    };
  }
  if (d.isAlwaysOn) return nextReportRun();
  return null;
}

interface HullSynapseDatum {
  key: string;
  pathD: string;
  color: string;
  width: number;
  opacity: number;
  dasharray: string;
  className: string;
  glow: boolean;
  glowWidth: number;
  glowOpacity: number;
  pulse: boolean;
  pulseX: number;
  pulseY: number;
  pulseR: number;
  pulseOpacity: number;
}

// CircuitBreaker 색상
const CB_COLOR: Record<string, string> = {
  closed: '#66BB6A',
  'half-open': '#FFB74D',
  open: '#EF5350',
};

export interface GraphLayoutControls {
  /** 그룹·세션·링의 물리적 간격. 100은 표준, 낮을수록 overview가 조밀하다. */
  spacing: number;
  /** force와 부유 움직임의 세기. 낮을수록 빨리 정착한다. */
  motion: number;
  /** fit 이후의 뷰 확대 배율. */
  size: number;
}

const DEFAULT_LAYOUT_CONTROLS: GraphLayoutControls = { spacing: 75, motion: 100, size: 100 };
const GRAPH_OVERVIEW_VERSION_KEY = 'nco-graph-overview-v2';
// 접기·펼치기 뒤에는 새 카드와 force가 여러 초 동안 자리를 잡는다. 중간 fit만 하면
// 마지막 이동 뒤에 가장자리가 잘리므로, 요청 시점부터 이 정착 창 끝까지 재보정한다.
const GROUP_LAYOUT_FIT_STAGES_MS = [0, 600, 1_800, 3_800, 7_000] as const;
// overview에서는 관계와 상태가 먼저 읽혀야 한다. 작업 원문 pill은 확대하거나
// 해당 provider를 선택했을 때만 열어, 다수 작업 중 서로의 경로를 가리지 않게 한다.
// compact overview의 최대 자동 fit(1.28)보다 약간 높여, 첫 화면에서 pill이
// 남지 않게 한다. 사용자가 한 번 확대하거나 노드를 선택하면 곧바로 열린다.
const TASK_PILL_ZOOM_THRESHOLD = 1.3;

// 범위 슬라이더는 기본 밀도를 보장하면서도, 넓은 범위에서는 강한 분산을 낸다.
// fit을 강제하지 않으므로 140% 이상은 실제 화면상 거리도 뚜렷하게 벌어진다.
function layoutSpacingScale(value: number): number {
  return Math.max(0.22, Math.min(4.2, Math.pow(value / 100, 1.45)));
}

function layoutMotionScale(value: number): number {
  return Math.max(0.08, Math.min(4.5, Math.pow(value / 100, 1.55)));
}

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
  collapseAllGroupsRef?: React.MutableRefObject<(() => void) | null>;
  expandAllGroupsRef?: React.MutableRefObject<(() => void) | null>;
  liveActivities?: Record<string, ActivityRecord[]>; // 세션별 실시간 도구 활동
  isMessages?: Array<{ id: string; from: string; to: string; text: string; ts: string }>; // IS 메시지
  sessionStatusMap?: Map<string, SessionStatus>; // IS 파싱 세션 상태
  teamScores?: Record<string, TeamScoreEntry>;
  organizationScores?: Record<string, OrganizationScoreEntry>;
  invocations?: InvocationEntry[];
  layoutControls?: GraphLayoutControls;
  /** 회사→팀 카드를 회사별 독립 격자 슬롯에 정렬하는 선택 모드. 기본은 자유 배치다. */
  groupAlignmentEnabled?: boolean;
  /** 전체 그룹 접기/펼치기 뒤 최종 정착 좌표로 다시 맞추는 요청 토큰. */
  groupLayoutFitRequest?: number;
  showLiveActivityFeed?: boolean;
  showGraphLegend?: boolean;
  showInactiveDetailNodes?: boolean;
  hoverInspectorEnabled?: boolean;
}

// ── 컴포넌트 ──────────────────────────────────────────────────────
export function PhysicsGraph(props: PhysicsGraphProps) {
  const {
    nodes, edges, agents, tasks, selectedId, compareId, onSelect, onCompare,
    searchQuery = '', fitAllRef, liveActivities = {}, isMessages = [],
    collapseAllGroupsRef, expandAllGroupsRef, sessionStatusMap = new Map(),
    teamScores = {}, organizationScores = {}, invocations = [],
    layoutControls = DEFAULT_LAYOUT_CONTROLS,
    groupAlignmentEnabled = false,
    groupLayoutFitRequest = 0,
    showLiveActivityFeed = false, showGraphLegend = false, showInactiveDetailNodes = false,
    hoverInspectorEnabled = true,
  } = props;
  // 점수 배지 재렌더 트리거: 값이 바뀔 때만 변하는 안정 키(30s 폴링마다 동일값이면 재렌더 안 함).
  const scoresKey = useMemo(
    () => [
      ...Object.entries(teamScores).map(([key, value]) => `team:${key}:${value.score}:${value.grade}`),
      ...Object.entries(organizationScores).map(([key, value]) => `org:${key}:${value.score}:${value.grade}`),
    ].sort().join(','),
    [organizationScores, teamScores],
  );
  const invocationTelemetryKey = useMemo(
    () => invocations.map(invocation => [
      invocation.id,
      invocation.status,
      invocation.promptTokens,
      invocation.completionTokens,
      invocation.totalTokens,
    ].join(':')).sort().join(','),
    [invocations],
  );
  const svgRef = useRef<SVGSVGElement>(null);
  const simRef = useRef<d3.Simulation<SimNode, SimLink> | null>(null);
  const gRef = useRef<d3.Selection<SVGGElement, unknown, null, undefined> | null>(null);
  // 사용자의 현재 줌/팬 상태 — init effect가 재실행(노드 churn·teamScore 갱신·리사이즈)될 때마다
  // SVG가 remove() 후 재생성되며 zoom이 리셋되던 버그를 막기 위해 effect 밖(ref)에 보존한다.
  // (2026-07-25 실측: 조작 없이도 teamScoresKey/nodeIdKey 변화로 30~60s마다 zoom이 fit으로 되돌아감)
  const zoomTransformRef = useRef<d3.ZoomTransform | null>(null);
  // zoom 핸들러는 그래프 재초기화 없이 오래 살아 있다. 선택 상태를 closure로 잡으면
  // 이후 선택한 provider의 pill까지 overview에서 숨겨질 수 있어 최신 값은 ref로 읽는다.
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;
  // d3 link/collision/charge는 accessor 결과를 내부 캐시한다. 슬라이더 변경 때 이 함수를 호출해
  // 실제 거리·충돌 반경·반발력을 재계산해야 조절값이 화면에 강하게 반영된다.
  const refreshLayoutForcesRef = useRef<(() => void) | null>(null);
  const freeLayoutPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const groupAlignmentWasEnabledRef = useRef(false);
  // 슬라이더 조작마다 SVG/시뮬레이션을 재생성하지 않는다. force는 ref에서 최신 값을 읽어
  // 긴 실행 중에도 깜빡임이나 zoom reset 없이 즉시 새 간격·움직임을 반영한다.
  const layoutControlsRef = useRef(layoutControls);
  layoutControlsRef.current = layoutControls;
  // 첫 로드는 초기 배치와 정착 시점에만 fit한다. 이후에는 사용자가 만든 화면을 절대 덮지 않는다.
  const initialFitPassRef = useRef(0);
  // 타이머 fit은 마지막 물리 tick보다 먼저 끝날 수 있다. 같은 topology가 자연 정착했을 때
  // 한 번만 다시 맞춰, 첫 화면이 노드 이동 뒤에 다시 퍼져 보이는 일을 막는다.
  const settledInitialFitTopologyRef = useRef<string | null>(null);
  // 실제 graph snapshot은 빈/부분 응답 뒤에 완성된 토폴로지로 한 번 더 교체될 수 있다.
  // 그 경우 이전 작은 bbox로 계산한 fit을 재사용하면 그래프가 좌하단에 머문다.
  const initialFitTopologyRef = useRef<string | null>(null);
  const userViewportChangedRef = useRef(false);
  // 전체 접기·펼치기는 명시적 자동 fit 요청이므로 과거 pan 여부와 무관하게 시작한다.
  // 다만 요청 이후 새로 발생한 pan/zoom은 반드시 존중해 남은 보정을 취소한다.
  const viewportInteractionVersionRef = useRef(0);
  const pendingGroupLayoutFitRef = useRef<{
    token: number;
    requestedAt: number;
    interactionVersion: number;
  } | null>(null);
  const completedGroupLayoutFitRef = useRef(0);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [expandedDetailId, setExpandedDetailId] = useState<string | null>(null);
  const [selectedTeamTaskId, setSelectedTeamTaskId] = useState<string | null>(null);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverInspectorActiveRef = useRef(false);
  const detailScrollRef = useRef<HTMLDivElement>(null);
  const teamTaskReaderRef = useRef<HTMLDivElement>(null);
  const detailDialogRef = useRef<HTMLElement>(null);
  const detailCloseButtonRef = useRef<HTMLButtonElement>(null);
  const detailOpenerRef = useRef<HTMLElement | SVGElement | null>(null);
  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [showHelp, setShowHelp] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => {
    const stored = localStorage.getItem('nco-graph-collapsed');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  });
  const initialOverviewAppliedRef = useRef(localStorage.getItem(GRAPH_OVERVIEW_VERSION_KEY) === '1');
  // 서버 그래프는 편집용 넓은 캔버스 좌표(-1400…3370 등)를 그대로 보낸다. 최초 렌더에
  // 그대로 쓰면 fit 이전까지 노드가 사방으로 퍼진다. 첫 시뮬레이션에서만 현재 viewport의
  // compact overview 범위로 정규화하고, 이후에는 기존 물리 위치를 그대로 보존한다.
  const sourcePositionBounds = useMemo(() => {
    const positions = nodes
      .map(node => node.position)
      .filter((position): position is { x: number; y: number } =>
        !!position && Number.isFinite(position.x) && Number.isFinite(position.y));
    if (positions.length < 2) return null;
    const minX = Math.min(...positions.map(position => position.x));
    const maxX = Math.max(...positions.map(position => position.x));
    const minY = Math.min(...positions.map(position => position.y));
    const maxY = Math.max(...positions.map(position => position.y));
    const width = maxX - minX;
    const height = maxY - minY;
    if (width < 1 || height < 1) return null;
    return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, width, height };
  }, [nodes]);
  const compactInitialSourcePosition = (position: { x: number; y: number } | undefined) => {
    if (!position || !sourcePositionBounds) return position;
    const targetW = Math.max(520, dims.w * 1.15);
    const targetH = Math.max(420, dims.h * 1.15);
    const scale = Math.min(1, targetW / sourcePositionBounds.width, targetH / sourcePositionBounds.height);
    return {
      x: dims.w / 2 + (position.x - sourcePositionBounds.x) * scale,
      y: dims.h / 2 + (position.y - sourcePositionBounds.y) * scale,
    };
  };
  const collapsedGroupCentersRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const expandingGroupCentersRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const collapsibleGroupKeys = useMemo(() => {
    const keys = new Set<string>();

    nodes.forEach(node => {
      if (node.type === 'team') keys.add(node.id);
      if (node.type === 'nova-ax') keys.add(getOrgGroupKey(node.id));

      const isSession = node.type === 'session' || node.type === 'nco-session';
      const canBelongToHostGroup = node.type === 'provider' || isSession;
      const host = typeof node.data.host === 'string' ? node.data.host.trim() : '';
      if (canBelongToHostGroup && host && !['nco', 'cli'].includes(host.toLowerCase())) {
        keys.add(getHostGroupKey(host));
      }

      if (isSession && !node.id.startsWith('host:') && !node.id.startsWith('fleet:')) {
        keys.add(`sess-hull:${node.id}`);
      }
    });

    return keys;
  }, [nodes]);

  // 대형 조직을 매번 80개 카드로 시작하면 통신 경로보다 카드 자체가 먼저 보인다.
  // 첫 overview는 회사 단위로 접고, 펼치기 버튼/개별 헐 클릭은 기존 동작 그대로 유지한다.
  useEffect(() => {
    if (initialOverviewAppliedRef.current || nodes.length === 0) return;
    initialOverviewAppliedRef.current = true;
    const organizationGroups = nodes
      .filter(node => node.type === 'nova-ax')
      .map(node => getOrgGroupKey(node.id));
    if (organizationGroups.length > 0 && nodes.filter(node => node.type === 'team').length >= 24) {
      setCollapsedGroups(previous => new Set([...previous, ...organizationGroups]));
    }
    localStorage.setItem(GRAPH_OVERVIEW_VERSION_KEY, '1');
  }, [nodes]);
  // hull 라벨 hitbox 크기 캐시 — getBBox()는 강제 동기 리플로우를 유발해 비싸므로,
  // 라벨 텍스트가 바뀔 때만 재계산한다(세션 헐 추가로 헐 개수가 늘어 tick당 비용이 커졌었음).
  const hullLabelBBoxCache = useRef<Map<string, { text: string; width: number; height: number; offsetX: number; offsetY: number }>>(new Map());

  const clearHoverClose = useCallback(() => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const scheduleHoverClose = useCallback(() => {
    clearHoverClose();
    hoverCloseTimerRef.current = setTimeout(() => {
      if (!hoverInspectorActiveRef.current) setHoverId(null);
      hoverCloseTimerRef.current = null;
    }, 800);
  }, [clearHoverClose]);

  useEffect(() => {
    if (hoverInspectorEnabled) return;
    hoverInspectorActiveRef.current = false;
    clearHoverClose();
    setHoverId(null);
  }, [clearHoverClose, hoverInspectorEnabled]);

  const closeExpandedDetail = useCallback(() => {
    setExpandedDetailId(null);
  }, []);

  // "?" 키로 단축키 도움말 토글
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) setShowHelp(v => !v);
      if (e.key === 'Escape') {
        setShowHelp(false);
        closeExpandedDetail();
      }
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      clearHoverClose();
    };
  }, [clearHoverClose, closeExpandedDetail]);

  useEffect(() => {
    if (!expandedDetailId) return;
    setSelectedTeamTaskId(null);
    const focusFrame = requestAnimationFrame(() => detailCloseButtonRef.current?.focus());
    return () => {
      cancelAnimationFrame(focusFrame);
      const opener = detailOpenerRef.current;
      requestAnimationFrame(() => {
        if (opener && document.contains(opener)) opener.focus();
      });
    };
  }, [expandedDetailId]);

  useEffect(() => {
    teamTaskReaderRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [selectedTeamTaskId]);

  useEffect(() => {
    const reader = teamTaskReaderRef.current;
    if (!reader) return;
    const handleWheel = (event: WheelEvent) => {
      event.stopPropagation();
      if (event.deltaY === 0) return;
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? reader.clientHeight
          : 1;
      reader.scrollTop += event.deltaY * unit;
    };
    reader.addEventListener('wheel', handleWheel, { passive: false });
    return () => reader.removeEventListener('wheel', handleWheel);
  }, [expandedDetailId, selectedTeamTaskId]);

  const handleDetailDialogKeyDown = useCallback((event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeExpandedDetail();
      return;
    }
    if (event.key !== 'Tab') return;
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    )).filter(element => element.getAttribute('aria-hidden') !== 'true');
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }, [closeExpandedDetail]);

  // 그룹 collapse 상태 저장
  useEffect(() => {
    localStorage.setItem('nco-graph-collapsed', JSON.stringify([...collapsedGroups]));
  }, [collapsedGroups]);

  useEffect(() => {
    const sim = simRef.current;
    if (!sim) return;
    refreshLayoutForcesRef.current?.();
    const motion = layoutMotionScale(layoutControls.motion);
    // 낮은 움직임은 더 빨리 멈추고, 높은 움직임은 관성·재배치가 살아 있도록 한다.
    sim.velocityDecay(Math.max(0.7, Math.min(0.975, 0.98 - motion * 0.13)));
    sim.alpha(Math.max(sim.alpha(), 0.11 * motion)).restart();
  }, [layoutControls.motion, layoutControls.spacing]);

  const rememberExpansionCenter = (groupId: string, fallback?: { x: number; y: number }) => {
    const currentNode = simRef.current?.nodes().find(node =>
      node.id === `grpnode:${groupId}` || node.id === groupId
    );
    const center = currentNode?.x != null && currentNode?.y != null
      ? { x: currentNode.x, y: currentNode.y }
      : fallback ?? collapsedGroupCentersRef.current.get(groupId);
    if (center) expandingGroupCentersRef.current.set(groupId, center);
  };

  // 그룹 토글 함수
  const toggleGroupCollapse = (groupId: string, center?: { x: number; y: number }) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        rememberExpansionCenter(groupId);
        next.delete(groupId);
        collapsedGroupCentersRef.current.delete(groupId);

        if (groupId.startsWith('host:')) {
          const host = groupId.slice('host:'.length).toLowerCase();
          const hostProviderAliases = new Set<string>();
          nodes.forEach(node => {
            if (node.type !== 'provider') return;
            const nodeHost = typeof node.data.host === 'string' ? node.data.host.toLowerCase() : '';
            if (nodeHost !== host) return;
            hostProviderAliases.add(node.id);
            hostProviderAliases.add(rawNodeId(node.id));
          });

          nodes.forEach(node => {
            if (node.type === 'team') {
              const hasHostProvider = ((node.data.members as string[]) ?? []).some(memberId =>
                hostProviderAliases.has(memberId) || hostProviderAliases.has(rawNodeId(memberId))
              );
              if (hasHostProvider && next.has(node.id)) {
                rememberExpansionCenter(node.id);
                next.delete(node.id);
                collapsedGroupCentersRef.current.delete(node.id);
              }
              return;
            }

            if (node.type !== 'session' && node.type !== 'nco-session') return;
            const nodeHost = typeof node.data.host === 'string' ? node.data.host.toLowerCase() : '';
            const sessionGroupKey = `sess-hull:${node.id}`;
            if (nodeHost === host && next.has(sessionGroupKey)) {
              rememberExpansionCenter(sessionGroupKey);
              next.delete(sessionGroupKey);
              collapsedGroupCentersRef.current.delete(sessionGroupKey);
            }
          });
        } else if (groupId.startsWith('team:')) {
          const teamNode = nodes.find(node => node.id === groupId && node.type === 'team');
          ((teamNode?.data.members as string[] | undefined) ?? []).forEach(memberId => {
            const memberNode = nodes.find(node =>
              node.id === memberId || rawNodeId(node.id) === rawNodeId(memberId)
            );
            const host = typeof memberNode?.data.host === 'string' ? memberNode.data.host : '';
            if (!host) return;
            const hostGroupKey = getHostGroupKey(host);
            if (next.has(hostGroupKey)) {
              rememberExpansionCenter(hostGroupKey);
              next.delete(hostGroupKey);
              collapsedGroupCentersRef.current.delete(hostGroupKey);
            }
          });
        }
      } else {
        if (center) collapsedGroupCentersRef.current.set(groupId, center);
        next.add(groupId);
      }
      return next;
    });
  };

  const collapseAllGroups = useCallback(() => {
    collapsedGroupCentersRef.current.clear();
    setCollapsedGroups(new Set(collapsibleGroupKeys));
  }, [collapsibleGroupKeys]);

  const expandAllGroups = useCallback(() => {
    simRef.current?.nodes().forEach(node => {
      const groupKey = node.nodeType === 'group-badge'
        ? node.groupKey
        : node.nodeType === 'team' && collapsedGroups.has(node.id)
          ? node.id
          : null;
      if (groupKey && node.x != null && node.y != null) {
        expandingGroupCentersRef.current.set(groupKey, { x: node.x, y: node.y });
      }
    });
    collapsedGroupCentersRef.current.clear();
    setCollapsedGroups(new Set());
  }, [collapsedGroups]);

  useEffect(() => {
    if (collapseAllGroupsRef) collapseAllGroupsRef.current = collapseAllGroups;
    if (expandAllGroupsRef) expandAllGroupsRef.current = expandAllGroups;

    return () => {
      if (collapseAllGroupsRef?.current === collapseAllGroups) collapseAllGroupsRef.current = null;
      if (expandAllGroupsRef?.current === expandAllGroups) expandAllGroupsRef.current = null;
    };
  }, [collapseAllGroups, collapseAllGroupsRef, expandAllGroups, expandAllGroupsRef]);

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
  // task/subagent는 그래프 스냅샷보다 늦게 도착할 수 있으므로 ID 추가·제거를 topology에
  // 반영해야 한다. 상태/진행률 변화는 아래 key에 없어서 불필요한 리셋을 만들지 않는다.
  // file/선택 상세 노드만 짧게 churn하므로 simulation 재구성 트리거에서 제외한다.
  const VOLATILE_PREFIX = /^(file:|sel-task:|sel-proj:)/;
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

  const rawNodeId = useCallback((id: string) => id.replace(/^(provider|session|nco-session):/, ''), []);

  const workingTeamMeta = useMemo(() => {
    const liveAgentMap = new Map(agents.map(agent => [agent.id, agent]));
    // 팀이 실제로 running/streaming 태스크를 가진 경우에만
    // '작업중'으로 인정한다. team-runner는 로컬 LLM 락으로 순차 실행되므로 실제 동시 작업 팀은
    // 보통 0~2개인데, 멤버 프로바이더(mlx·claude-code 등)가 다른 팀 작업이나 CLI 세션으로
    // working이면 그 프로바이더가 속한 모든 팀이 동시 점등되어 병렬 착시를 만든다.
    const liveTeamActivity = collectLiveTeamActivity(tasks);
    const activeTeamIds = liveTeamActivity.teamIds;
    const effectiveStatusById = new Map<string, string>();
    const labelById = new Map<string, string>();
    const teamLabels = new Map<string, string>();
    const teamMembersById = new Map<string, string[]>();

    nodes.forEach(nd => {
      const fallbackStatus = (nd.data.status as string | undefined) ?? 'online';
      const agentStatus = liveAgentMap.get(nd.id)?.status;
      effectiveStatusById.set(nd.id, agentStatus ?? fallbackStatus);
      effectiveStatusById.set(rawNodeId(nd.id), agentStatus ?? fallbackStatus);
      const label = (nd.data.label as string | undefined) ?? nd.id;
      labelById.set(nd.id, label);
      labelById.set(rawNodeId(nd.id), label);
      if (nd.type === 'team') {
        teamLabels.set(nd.id, label);
        teamMembersById.set(nd.id, ((nd.data.members as string[]) ?? []));
      }
    });

    const byTeamId = new Map<string, WorkingTeamMeta>();
    const byMemberId = new Map<string, string[]>();
    const firstTeamLabelByMemberId = new Map<string, string>();

    teamMembersById.forEach((memberIds, teamId) => {
      const normalizedTeamId = normalizeTeamNodeId(teamId);
      const assignedMemberIds = liveTeamActivity.assignedMemberIdsByTeam.get(normalizedTeamId);
      // 실제 실행 태스크에 배정된 멤버만 팀 작업자로 귀속한다. 팀에 live task가
      // 없거나 다른 작업으로 working인 멤버는 ⚡라벨·org 집계에 포함하지 않는다.
      if (!activeTeamIds.has(normalizedTeamId) || !assignedMemberIds) {
        byTeamId.set(teamId, { workingMemberIds: [], workingMemberNames: [] });
        return;
      }
      const memberEntries = memberIds
        .map(memberId => ({
          id: memberId,
          rawId: rawNodeId(memberId),
          status: effectiveStatusById.get(memberId) ?? effectiveStatusById.get(rawNodeId(memberId)) ?? 'online',
          label: labelById.get(memberId) ?? labelById.get(rawNodeId(memberId)) ?? rawNodeId(memberId),
        }))
        .filter(member => member.status === 'working'
          && (assignedMemberIds.has(member.id) || assignedMemberIds.has(member.rawId)));
      const workingMemberIds = memberEntries.map(member => member.id);
      const workingMemberNames = memberEntries.map(member => member.label);
      byTeamId.set(teamId, { workingMemberIds, workingMemberNames });

      if (workingMemberIds.length === 0) return;
      const teamLabel = teamLabels.get(teamId) ?? teamId;
      memberEntries.forEach(member => {
        const current = byMemberId.get(member.id) ?? byMemberId.get(member.rawId) ?? [];
        const next = [...current, teamId];
        byMemberId.set(member.id, next);
        byMemberId.set(member.rawId, next);
        if (!firstTeamLabelByMemberId.has(member.id)) firstTeamLabelByMemberId.set(member.id, teamLabel);
        if (!firstTeamLabelByMemberId.has(member.rawId)) firstTeamLabelByMemberId.set(member.rawId, teamLabel);
      });
    });

    return { activeTeamIds, byTeamId, byMemberId, firstTeamLabelByMemberId };
  }, [agents, nodes, rawNodeId, tasks]);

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

    // 줌/팬 — 지도식 네비게이션:
    //  · 스크롤(휠/트랙패드 두 손가락) = 확대/축소 (사용자 선호, 2026-07-25 복원)
    //  · ⌘/Ctrl + 스크롤 / 트랙패드 핀치 = 확대/축소 (동일)
    //  · 배경 드래그 = 팬, 노드 드래그 = 노드 이동
    // 이전엔 wheel=팬으로 바꿨으나 사용자가 wheel=줌을 선호 → d3 기본 wheel.zoom으로 원복.
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.05, 5])
      .filter((event: Event) => {
        if (event.type === 'wheel') return true;  // 스크롤 = 확대/축소 (d3 wheel.zoom이 처리)
        return !(event as MouseEvent).button;  // 좌클릭 드래그만 팬 (우/휠클릭 제외)
      })
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
        zoomTransformRef.current = event.transform;  // 현재 줌/팬 보존(재초기화 대비)
        // 첫 overview에서 긴 프롬프트 pill이 연결선보다 먼저 보이는 것을 막는다.
        // 선택한 provider는 축소 상태에서도 문맥을 잃지 않게 한 건만 유지한다.
        g.selectAll<SVGForeignObjectElement, SimNode>('foreignObject.task-pill-fo')
          .style('display', d => event.transform.k >= TASK_PILL_ZOOM_THRESHOLD || d.id === selectedIdRef.current ? 'block' : 'none');
        if (event.sourceEvent) {
          userViewportChangedRef.current = true;
          viewportInteractionVersionRef.current += 1;
        }
      });
    svg.call(zoom);

    const g = svg.append('g');
    gRef.current = g;

    // 재초기화(노드 churn·teamScore 갱신·리사이즈 등)로 SVG가 재생성된 경우,
    // 직전 사용자 줌/팬을 그대로 복원해 화면이 fit으로 튕기지 않게 한다.
    if (zoomTransformRef.current) {
      svg.call(zoom.transform, zoomTransformRef.current);
    }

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

    defs.append('marker')
      .attr('id', 'arrow-sess-use')
      .attr('viewBox', '0 -3 6 6')
      .attr('refX', NODE_R + 7)
      .attr('refY', 0)
      .attr('markerWidth', 4)
      .attr('markerHeight', 4)
      .attr('orient', 'auto')
      .append('path').attr('d', 'M0,-3L6,0L0,3Z').attr('fill', '#29B6F6CC');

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
      /*
       * Pointer-driven geometry must paint as one cheap SVG frame. Blur/glow
       * filters can be composited later than the unfiltered link path, which
       * makes a logically aligned provider and edge look detached while
       * dragging. The drag handlers toggle this class only for the gesture.
       */
      .graph-drag-active * {
        animation: none !important;
        filter: none !important;
        box-shadow: none !important;
      }
      @keyframes dash-flow {
        from { stroke-dashoffset: 12; }
        to   { stroke-dashoffset: 0; }
      }
      @keyframes org-hull-dash-spin {
        from { stroke-dashoffset: 0; }
        to   { stroke-dashoffset: -36; }
      }
      @keyframes pulse-soft {
        0%, 100% { opacity: 0.6; }
        50%      { opacity: 1.0; }
      }
      @keyframes team-stage-working-blink {
        0%, 100% { opacity: 1; }
        50%      { opacity: 0.4; }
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
      .org-hull-working {
        animation: org-hull-dash-spin 2s linear infinite;
      }
      .team-card-working {
        animation: cyan-pulse-glow 1.8s ease-in-out infinite;
      }
      .team-stage-working {
        animation: team-stage-working-blink 1.2s ease-in-out infinite;
      }
      .team-collapse-toggle {
        transition: opacity 0.2s ease;
      }
      .team-collapse-toggle:hover {
        opacity: 0.7;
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
    const expandingGroupCenters = new Map(expandingGroupCentersRef.current);
    expandingGroupCentersRef.current.clear();
    const parentTeamIdsByMemberId = new Map<string, string[]>();
    nodes.forEach(node => {
      if (node.type !== 'team') return;
      ((node.data.members as string[]) ?? []).forEach(memberId => {
        const aliases = [memberId, rawNodeId(memberId)];
        aliases.forEach(alias => {
          const teamIds = parentTeamIdsByMemberId.get(alias) ?? [];
          if (!teamIds.includes(node.id)) teamIds.push(node.id);
          parentTeamIdsByMemberId.set(alias, teamIds);
        });
      });
    });
    const getExpansionCenter = (node: GraphNode): { x: number; y: number } | undefined => {
      if (node.type === 'nova-ax') {
        return expandingGroupCenters.get(getOrgGroupKey(node.id));
      }
      if (node.type === 'team') {
        const orgId = (node.data.organizationId as string | null) ?? null;
        return (orgId ? expandingGroupCenters.get(getOrgGroupKey(orgId)) : undefined)
          ?? expandingGroupCenters.get(node.id);
      }

      const isSession = node.type === 'session' || node.type === 'nco-session';
      if (isSession) {
        const sessionCenter = expandingGroupCenters.get(`sess-hull:${node.id}`);
        if (sessionCenter) return sessionCenter;
      }

      const parentTeamIds = parentTeamIdsByMemberId.get(node.id)
        ?? parentTeamIdsByMemberId.get(rawNodeId(node.id))
        ?? [];
      const teamCenter = parentTeamIds
        .map(teamId => expandingGroupCenters.get(teamId))
        .find((center): center is { x: number; y: number } => !!center);
      if (teamCenter) return teamCenter;

      const host = typeof node.data.host === 'string' ? node.data.host.trim() : '';
      return host ? expandingGroupCenters.get(getHostGroupKey(host)) : undefined;
    };

    const HOST_COLORS = HOST_COLOR_MAP;
    const HOST_STROKE = HOST_COLOR_MAP;

    const invocationByTaskId = new Map<string, InvocationEntry>();
    const activeInvocationByProvider = new Map<string, InvocationEntry>();
    const reportedInvocationByProvider = new Map<string, InvocationEntry>();
    invocations.forEach(invocation => {
      if (invocation.targetTaskId) {
        const previous = invocationByTaskId.get(invocation.targetTaskId);
        if (!previous || (invocation.createdAt ?? '') >= (previous.createdAt ?? '')) {
          invocationByTaskId.set(invocation.targetTaskId, invocation);
        }
      }
      if (invocation.status === 'pending' || invocation.status === 'running') {
        const previous = activeInvocationByProvider.get(invocation.targetAgentId);
        if (!previous || (invocation.createdAt ?? '') >= (previous.createdAt ?? '')) {
          activeInvocationByProvider.set(invocation.targetAgentId, invocation);
        }
      }
      const reportedTotal = Math.max(
        Number(invocation.totalTokens ?? 0),
        Number(invocation.promptTokens ?? 0) + Number(invocation.completionTokens ?? 0),
      );
      if (reportedTotal > 0) {
        const previous = reportedInvocationByProvider.get(invocation.targetAgentId);
        const invocationAt = invocation.completedAt ?? invocation.createdAt ?? '';
        const previousAt = previous?.completedAt ?? previous?.createdAt ?? '';
        if (!previous || invocationAt >= previousAt) {
          reportedInvocationByProvider.set(invocation.targetAgentId, invocation);
        }
      }
    });

    // invocation → task → team → organization 계보 집계.
    // 각 invocation은 정확히 한 task/team에만 귀속하고, 회사 합계는 직속 팀 합계만
    // 더한다. 따라서 같은 provider가 여러 팀의 멤버여도 토큰이 복제되지 않는다.
    type TokenRollup = {
      currentPrompt: number;
      currentCompletion: number;
      currentTotal: number;
      reportedPrompt: number;
      reportedCompletion: number;
      reportedTotal: number;
      currentUpdatedAt?: string;
      reportedUpdatedAt?: string;
    };
    const emptyTokenRollup = (): TokenRollup => ({
      currentPrompt: 0,
      currentCompletion: 0,
      currentTotal: 0,
      reportedPrompt: 0,
      reportedCompletion: 0,
      reportedTotal: 0,
    });
    const mergeTokenRollup = (target: TokenRollup, source: TokenRollup) => {
      target.currentPrompt += source.currentPrompt;
      target.currentCompletion += source.currentCompletion;
      target.currentTotal += source.currentTotal;
      target.reportedPrompt += source.reportedPrompt;
      target.reportedCompletion += source.reportedCompletion;
      target.reportedTotal += source.reportedTotal;
      if ((source.currentUpdatedAt ?? '') > (target.currentUpdatedAt ?? '')) {
        target.currentUpdatedAt = source.currentUpdatedAt;
      }
      if ((source.reportedUpdatedAt ?? '') > (target.reportedUpdatedAt ?? '')) {
        target.reportedUpdatedAt = source.reportedUpdatedAt;
      }
    };

    const teamIdByTaskId = new Map<string, string>();
    const parentTaskIdByTaskId = new Map<string, string>();
    tasks.forEach(task => {
      if (task.team_id) teamIdByTaskId.set(task.id, normalizeTeamNodeId(task.team_id));
      if (task.parent_task_id) parentTaskIdByTaskId.set(task.id, task.parent_task_id);
    });
    // /api/subagents가 task 목록보다 먼저 도착해도 자식 invocation을 부모 팀에 연결한다.
    nodes.forEach(node => {
      if (node.type !== 'subagent') return;
      const childTaskId = typeof node.data.invocationTaskId === 'string'
        ? node.data.invocationTaskId
        : node.id.replace(/^subagent:[^:]+:/, '');
      const parentTaskId = typeof node.data.parentTaskId === 'string' ? node.data.parentTaskId : '';
      if (childTaskId && parentTaskId) parentTaskIdByTaskId.set(childTaskId, parentTaskId);
    });
    for (let pass = 0; pass <= parentTaskIdByTaskId.size; pass += 1) {
      let changed = false;
      parentTaskIdByTaskId.forEach((parentTaskId, taskId) => {
        if (teamIdByTaskId.has(taskId)) return;
        const parentTeamId = teamIdByTaskId.get(parentTaskId);
        if (!parentTeamId) return;
        teamIdByTaskId.set(taskId, parentTeamId);
        changed = true;
      });
      if (!changed) break;
    }

    const teamTokenRollups = new Map<string, TokenRollup>();
    invocations.forEach(invocation => {
      if (!invocation.targetTaskId) return;
      const teamId = teamIdByTaskId.get(invocation.targetTaskId);
      if (!teamId) return;
      const prompt = Math.max(Number(invocation.promptTokens ?? 0), 0);
      const completion = Math.max(Number(invocation.completionTokens ?? 0), 0);
      const total = Math.max(Number(invocation.totalTokens ?? 0), prompt + completion);
      const rollup = teamTokenRollups.get(teamId) ?? emptyTokenRollup();
      const updatedAt = invocation.completedAt ?? invocation.createdAt;
      if (total > 0) {
        rollup.reportedPrompt += prompt;
        rollup.reportedCompletion += completion;
        rollup.reportedTotal += total;
        if ((updatedAt ?? '') > (rollup.reportedUpdatedAt ?? '')) rollup.reportedUpdatedAt = updatedAt;
        if (invocation.status === 'running') {
          rollup.currentPrompt += prompt;
          rollup.currentCompletion += completion;
          rollup.currentTotal += total;
          if ((updatedAt ?? '') > (rollup.currentUpdatedAt ?? '')) rollup.currentUpdatedAt = updatedAt;
        }
      }
      teamTokenRollups.set(teamId, rollup);
    });

    const teamIdsByOrganization = new Map<string, string[]>();
    nodes.forEach(node => {
      if (node.type !== 'team') return;
      const organizationId = typeof node.data.organizationId === 'string' ? node.data.organizationId : '';
      if (!organizationId) return;
      const teamIds = teamIdsByOrganization.get(organizationId) ?? [];
      teamIds.push(normalizeTeamNodeId(node.id));
      teamIdsByOrganization.set(organizationId, teamIds);
    });
    const organizationTokenRollups = new Map<string, TokenRollup>();
    teamIdsByOrganization.forEach((teamIds, organizationId) => {
      const rollup = emptyTokenRollup();
      teamIds.forEach(teamId => {
        const teamRollup = teamTokenRollups.get(teamId);
        if (teamRollup) mergeTokenRollup(rollup, teamRollup);
      });
      organizationTokenRollups.set(organizationId, rollup);
    });

    // 그룹 헐(hull) 레이어 — 노드 아래에 배경으로 렌더
    const hullGroup = g.append('g').attr('class', 'hulls');
    const hullClusterLayer = hullGroup.append('g').attr('class', 'hull-clusters');
    const hullSynapseLayer = hullGroup.append('g').attr('class', 'hull-synapses');

    const simNodes: SimNode[] = nodes.map((n, i) => {
      const existing = existingMap.get(n.id);
      const agent = agentMap.current.get(n.id);
      const isSession = n.type === 'session' || n.type === 'nco-session';
      const isTask = n.type === 'task';
      const isSubagent = n.type === 'subagent';
      const isFile = n.type === 'file';
      const isTeam = n.type === 'team';
      const isOrg = n.type === 'nova-ax';
      const invocationTaskId = typeof n.data.invocationTaskId === 'string'
        ? n.data.invocationTaskId
        : isTask ? n.id.replace(/^task:/, '') : undefined;
      const taskInvocation = invocationTaskId ? invocationByTaskId.get(invocationTaskId) : undefined;
      const activeProviderInvocation = n.type === 'provider' ? activeInvocationByProvider.get(n.id) : undefined;
      const reportedProviderInvocation = n.type === 'provider' ? reportedInvocationByProvider.get(n.id) : undefined;
      // 작업 중 invocation이 아직 usage=0이면 그 상태를 현재값으로 유지하되, provider에는
      // 별도 필드로 직전 양수 보고값을 보인다. active 합계처럼 오인시키지 않는다.
      const invocation = taskInvocation ?? activeProviderInvocation ?? reportedProviderInvocation;
      const isRecentProviderReport = n.type === 'provider'
        && !taskInvocation
        && !activeProviderInvocation
        && !!reportedProviderInvocation;
      const individualTokenTotal = invocation
        ? Math.max(Number(invocation.totalTokens ?? 0), Number(invocation.promptTokens ?? 0) + Number(invocation.completionTokens ?? 0))
        : undefined;
      const providerLastReportedTotal = reportedProviderInvocation
        ? Math.max(
            Number(reportedProviderInvocation.totalTokens ?? 0),
            Number(reportedProviderInvocation.promptTokens ?? 0) + Number(reportedProviderInvocation.completionTokens ?? 0),
          )
        : undefined;
      const normalizedTeamId = isTeam ? normalizeTeamNodeId(n.id) : '';
      const organizationId = isOrg ? n.id.replace(/^org:/, '') : '';
      const groupTokenRollup = isTeam
        ? teamTokenRollups.get(normalizedTeamId)
        : isOrg ? organizationTokenRollups.get(organizationId) : undefined;
      const groupHasLiveWork = isTeam
        ? workingTeamMeta.activeTeamIds.has(normalizedTeamId)
        : isOrg
          ? (teamIdsByOrganization.get(organizationId) ?? [])
              .some(teamId => workingTeamMeta.activeTeamIds.has(teamId))
          : false;
      const groupHasCurrentReport = (groupTokenRollup?.currentTotal ?? 0) > 0;
      const groupHasReportedHistory = (groupTokenRollup?.reportedTotal ?? 0) > 0;
      const groupTokenState: SimNode['tokenTelemetryState'] = groupHasCurrentReport
        ? 'reported'
        : groupHasLiveWork ? 'waiting'
        : groupHasReportedHistory ? 'recent'
        : undefined;
      const tokenTotal = (isTeam || isOrg)
        ? (groupHasCurrentReport ? groupTokenRollup?.currentTotal : groupTokenRollup?.reportedTotal)
        : individualTokenTotal;
      const tokenPrompt = (isTeam || isOrg)
        ? (groupHasCurrentReport ? groupTokenRollup?.currentPrompt : groupTokenRollup?.reportedPrompt)
        : invocation ? Number(invocation.promptTokens ?? 0) : undefined;
      const tokenCompletion = (isTeam || isOrg)
        ? (groupHasCurrentReport ? groupTokenRollup?.currentCompletion : groupTokenRollup?.reportedCompletion)
        : invocation ? Number(invocation.completionTokens ?? 0) : undefined;
      const lastReportedTotal = (isTeam || isOrg)
        ? (groupTokenState === 'waiting' ? groupTokenRollup?.reportedTotal : undefined)
        : (individualTokenTotal && individualTokenTotal > 0 ? undefined : providerLastReportedTotal);
      const tokenUpdatedAt = (isTeam || isOrg)
        ? (groupHasCurrentReport ? groupTokenRollup?.currentUpdatedAt : groupTokenRollup?.reportedUpdatedAt)
        : invocation?.completedAt ?? invocation?.createdAt;
      const tokenLastReportedAt = (isTeam || isOrg)
        ? (groupTokenState === 'waiting' ? groupTokenRollup?.reportedUpdatedAt : undefined)
        : (individualTokenTotal && individualTokenTotal > 0
            ? undefined
            : (reportedProviderInvocation?.completedAt ?? reportedProviderInvocation?.createdAt));
      // 로컬/원격 호스트 판정 + 중앙/링 배치
      const localHost = props.localHost ?? nodes.find(m => m.type === 'nco-session')?.data?.host as string ?? 'nco';
      const isLocalHost = (h: string) => h === localHost || isLocalHostId(h);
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
      } else if (isTask || isSubagent || isFile) {
        angle = (i / nodes.length) * 2 * Math.PI;
        defaultR = 150;
      } else if (isLocal) {
        if (isSession) {
          const idx = localSessionNodes.indexOf(n);
          angle = (idx / Math.max(localSessionNodes.length, 1)) * 2 * Math.PI - Math.PI / 2;
          defaultR = Math.max(140, Math.min(240, 110 + localSessionNodes.length * 20));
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
      const baseStatus = agent?.status ?? (n.data.status as string ?? 'online');
      const workingTeam = isTeam ? workingTeamMeta.byTeamId.get(n.id) : null;
      const teamWorkflow = isTeam ? (n.data.workflow as SimNode['teamWorkflow']) : undefined;
      const effectiveStatus = isTeam
        ? deriveTeamExecutionStatus(
            baseStatus,
            workingTeamMeta.activeTeamIds.has(normalizeTeamNodeId(n.id)),
          )
        : isSubagent ? subagentVisualStatus(baseStatus) : baseStatus;
      // [재앵커 2026-07-12 claude-2] 원격 세션이 fleet host를 모른 채(예: snt fleet report 시작 전)
      // 로컬 중앙 fallback에 심어진 뒤 위치보존(existing?.x)으로 영영 중앙 blob에 매몰되는 문제 —
      // host 앵커가 '처음 알려진' 전이(anchorKnown false→true) 순간 1회만 App seed(host 옆)로 점프.
      const anchorKnown = (n.data.anchorKnown as boolean | undefined) ?? false;
      const reAnchor = isSession && anchorKnown && !!existing && !(existing as SimNode).anchorKnown
        && n.position?.x != null && n.position?.y != null;
      const expansionCenter = existing ? undefined : getExpansionCenter(n);
      const expansionOffset = expansionCenter ? getExpansionOffset(n.id) : null;
      const expansionX = expansionCenter && expansionOffset ? expansionCenter.x + expansionOffset.x : undefined;
      const expansionY = expansionCenter && expansionOffset ? expansionCenter.y + expansionOffset.y : undefined;
      const compactSeed = !existing && !expansionCenter && !reAnchor
        ? compactInitialSourcePosition(n.position)
        : n.position;
      return {
        id: n.id,
        label: n.data.label as string ?? n.id,
        role: (n.data.role as string) ?? (isSession ? 'Session' : isTask ? 'Task' : isSubagent ? 'Subagent' : isFile ? 'File' : isTeam ? 'Team' : isOrg ? 'Company' : 'Agent'),
        status: effectiveStatus,
        limited: ((agent as any)?.gate?.available === false) || (n.data.limited as boolean ?? false),
        cooldownUntil: (agent as any)?.gate?.cooldownUntil ?? (n.data.cooldownUntil as string | null) ?? null,
        gateReason: (agent as any)?.gate?.reason ?? (n.data.gateReason as string | null) ?? null,
        score: (n.data.score as number) ?? 0,
        enabled: n.data.enabled !== false,
        taskCount: (n.data.taskCount as number) ?? 0,
        successRate: (n.data.successRate as number) ?? 0,
        avgDurationMs: agent?.avgDurationMs ?? (n.data.avgDurationMs as number) ?? 0,
        p95LatencyMs: agent?.p95LatencyMs ?? 0,
        currentTask: agent?.currentTask ?? (n.data.currentTask as string | null) ?? null,
        pendingCount,
        nodeType: (n.type === 'nco-session' ? 'nco-session' : isSession ? 'session' : isTask ? 'task' : isSubagent ? 'subagent' : isFile ? 'file' : isTeam ? 'team' : isOrg ? 'org' : 'provider') as SimNode['nodeType'],
        circuitState: health?.circuitState ?? 'closed',
        consecutiveFailures: health?.consecutiveFailures ?? 0,
        lastError: health?.lastError ?? null,
        host: (isTask || isSubagent || isFile || isTeam || isOrg) ? undefined : ((n.data.host as string) || 'nco'),
        failedLast24h: (n.data.failedLast24h as number) ?? agent?.failedLast24h ?? 0,
        recentDone: (isTask || isSubagent) ? !!(n.data.recentDone) : undefined,
        provider: (isTask || isSubagent) ? (n.data.provider as string | undefined) : undefined,
        fullPrompt: (isTask || isSubagent) ? (n.data.fullPrompt as string | undefined) : undefined,
        subagentStatus: isSubagent ? (n.data.status as string | undefined) : undefined,
        subagentSource: isSubagent ? (n.data.source as string | undefined) : undefined,
        externalAgentId: isSubagent ? (n.data.externalAgentId as string | undefined) : undefined,
        parentTaskId: isSubagent ? (n.data.parentTaskId as string | undefined) : undefined,
        spawnedByCli: isSubagent ? (n.data.spawnedByCli as string | undefined) : undefined,
        invocationTaskId,
        tokenPrompt,
        tokenCompletion,
        tokenTotal,
        tokenTelemetryState: (isTeam || isOrg)
          ? groupTokenState
          : invocation
            ? (isRecentProviderReport ? 'recent' : tokenTotal && tokenTotal > 0 ? 'reported' : 'waiting')
            : (effectiveStatus === 'working' && (n.type === 'provider' || isTask || isSubagent) ? 'waiting' : undefined),
        tokenModel: (isTeam || isOrg) ? undefined : invocation?.model,
        tokenUpdatedAt,
        tokenLastReportedTotal: lastReportedTotal,
        tokenLastReportedAt,
        cwd: isSession ? (n.data.cwd as string | undefined) : undefined,
        connectedSince: isSession ? (n.data.connectedSince as string | undefined) : undefined,
        x: expansionX ?? (reAnchor ? n.position.x : (existing?.x ?? compactSeed?.x ?? (Math.cos(angle) * defaultR + w / 2))),
        y: expansionY ?? (reAnchor ? n.position.y : (existing?.y ?? compactSeed?.y ?? (Math.sin(angle) * defaultR + h / 2))),
        vx: expansionCenter || reAnchor ? 0 : (existing?.vx ?? 0),
        vy: expansionCenter || reAnchor ? 0 : (existing?.vy ?? 0),
        fx: undefined,
        fy: undefined,
        homeX: expansionX ?? (reAnchor ? n.position.x : (existing?.homeX ?? compactSeed?.x ?? (Math.cos(angle) * defaultR + w / 2))),
        homeY: expansionY ?? (reAnchor ? n.position.y : (existing?.homeY ?? compactSeed?.y ?? (Math.sin(angle) * defaultR + h / 2))),
        anchorKnown: anchorKnown || !!(existing as SimNode | undefined)?.anchorKnown,
        since: (n.data.since as string | null) ?? null,
        taskId: (n.data.taskId as string | null) ?? null,
        isStale: !!n.data.isStale,
        teamWorkflow,
        teamMembers: isTeam ? ((n.data.members as string[]) ?? []) : undefined,
        teamColor: isTeam ? ((n.data.color as string | null) ?? null) : undefined,
        teamCount: isOrg ? ((n.data.teamCount as number) ?? 0) : undefined,
        isAlwaysOn: (isTeam || isOrg) ? ((n.data.isAlwaysOn as boolean) ?? false) : undefined,
        isActive: (isTeam || isOrg) ? ((n.data.isActive as boolean) ?? true) : undefined,
        schedule: (isTeam || isOrg) ? ((n.data.schedule as string | null) ?? null) : undefined,
        orgId: isTeam ? ((n.data.organizationId as string | null) ?? null) : undefined,
        workingMemberIds: isTeam ? (workingTeam?.workingMemberIds ?? []) : undefined,
        workingMemberNames: isTeam ? (workingTeam?.workingMemberNames ?? []) : undefined,
        workingTeamLabel: !isTeam && !isOrg && !isTask && !isSubagent && !isFile
          ? (workingTeamMeta.firstTeamLabelByMemberId.get(n.id) ?? workingTeamMeta.firstTeamLabelByMemberId.get(rawNodeId(n.id)) ?? null)
          : undefined,
      };
    });
    const hasReusedNodePositions = simNodes.some(n => existingMap.has(n.id));
    const teamMembersById = new Map<string, string[]>();
    const teamIdsByOrg = new Map<string, string[]>();
    nodes.forEach(nd => {
      if (nd.type !== 'team') return;
      const memberIds = ((nd.data.members as string[]) ?? []);
      teamMembersById.set(nd.id, memberIds);
      const orgId = (nd.data.organizationId as string | null) ?? null;
      if (!orgId) return;
      const existing = teamIdsByOrg.get(orgId) ?? [];
      existing.push(nd.id);
      teamIdsByOrg.set(orgId, existing);
    });
    teamIdsByOrg.forEach((teamIds, orgId) => {
      const workingTeamCount = teamIds.filter(teamId => simNodes.find(n => n.id === teamId)?.status === 'working').length;
      if (workingTeamCount === 0) return;
      simNodes.forEach(n => {
        if (n.nodeType === 'org' && (n.id === orgId || n.id === getOrgGroupKey(orgId))) {
          n.status = 'working';
          n.workingCount = workingTeamCount;
        }
      });
    });
    const parentTeamsByMemberId = new Map<string, string[]>();
    teamMembersById.forEach((memberIds, teamId) => {
      memberIds.forEach(memberId => {
        const existing = parentTeamsByMemberId.get(memberId) ?? [];
        existing.push(teamId);
        parentTeamsByMemberId.set(memberId, existing);
      });
    });
    const parentTeamsForNode = (nodeId: string) =>
      parentTeamsByMemberId.get(nodeId) ?? parentTeamsByMemberId.get(rawNodeId(nodeId)) ?? [];
    // provider와 세션 모두 접기(collapse) 대상이지만, 세션의 접기 키는 host 공유 여부에 따라 다르다:
    // host가 그 세션 하나에만 유일하면(원격 피어) provider와 동일한 host: 키를 써서 자신의
    // mirror/fleet 프로바이더와 함께 한 배지로 접히고, host를 여러 세션이 공유하면(로컬 기기)
    // 세션별 고유 키(sess-hull:id)를 써서 다른 세션과 절대 같은 배지로 묶이지 않는다.
    const isCollapsibleNode = (node: SimNode) =>
      node.nodeType === 'provider' || node.nodeType === 'session' || node.nodeType === 'nco-session';
    const sessionHostCounts = new Map<string, number>();
    simNodes.forEach(n => {
      if ((n.nodeType === 'session' || n.nodeType === 'nco-session') && n.host
        && !n.id.startsWith('host:') && !n.id.startsWith('fleet:')) {
        sessionHostCounts.set(n.host, (sessionHostCounts.get(n.host) ?? 0) + 1);
      }
    });
    const collapseKeyOf = (n: SimNode): string | null => {
      if (n.nodeType === 'provider') return n.host ? getHostGroupKey(n.host) : null;
      if (n.id.startsWith('host:') || n.id.startsWith('fleet:')) return n.host ? getHostGroupKey(n.host) : null;
      if (!n.host) return null;
      // [2026-07-12 claude-2] cli 세션은 host 접힘에 삼키지 않고 항상 독립 sess-hull 유닛.
      // 기존 '단일 세션(<=1)은 host 배지로 흡수' 규칙 탓에 snt/subnote처럼 세션이 1개뿐인
      // 원격 host를 접으면 cli 노드가 사라졌음(사용자: 축소해도 cli노드는 표시돼야 한다).
      return `sess-hull:${n.id}`;
    };
    // host를 가진 모든 세션을 원격 피어와 동일한 독립 시각 단위로 취급한다
    // — 프로바이더 허브로 모으지 않고 자기 홈 위치 유지.
    const isSharedHostSession = (n: SimNode) =>
      (n.nodeType === 'session' || n.nodeType === 'nco-session') && !!n.host
      && !n.id.startsWith('host:') && !n.id.startsWith('fleet:')
      && (sessionHostCounts.get(n.host) ?? 0) >= 1;

    const hiddenTeamsByOrg = new Set<string>();
    teamIdsByOrg.forEach((teamIds, orgId) => {
      if (!collapsedGroups.has(getOrgGroupKey(orgId))) return;
      teamIds.forEach(teamId => hiddenTeamsByOrg.add(teamId));
    });

    // 필터링: 축소된 그룹의 멤버 노드 제외 + host/org 접힘은 합성 sim 노드로 치환
    const visibleNodeIds = new Set<string>();
    const allSimNodes = simNodes;  // 원본 reference 저장
    const collapsedGroupNodeIds = new Map<string, Set<string>>();
    const collapsedGroupByNodeId = new Map<string, string>();
    const simNodeById = new Map(allSimNodes.map(n => [n.id, n]));
    const markNodeCollapsedInto = (nodeId: string, groupKey: string) => {
      collapsedGroupByNodeId.set(nodeId, groupKey);
      const rawId = rawNodeId(nodeId);
      collapsedGroupByNodeId.set(rawId, groupKey);
      if (!collapsedGroupNodeIds.has(groupKey)) collapsedGroupNodeIds.set(groupKey, new Set());
      collapsedGroupNodeIds.get(groupKey)!.add(nodeId);
    };

    allSimNodes.forEach(n => {
      const isHistoricalDetailNode = n.nodeType === 'subagent'
        && ['failed', 'completed', 'cancelled'].includes(n.subagentStatus ?? '');
      if (!showInactiveDetailNodes && isHistoricalDetailNode) return;

      if (n.nodeType === 'team') {
        if (hiddenTeamsByOrg.has(n.id)) {
          markNodeCollapsedInto(n.id, getOrgGroupKey(n.orgId ?? ''));
          return;
        }
        visibleNodeIds.add(n.id);
        return;
      }

      if (n.nodeType === 'org') {
        const orgGroupKey = getOrgGroupKey(n.id);
        if (collapsedGroups.has(orgGroupKey)) {
          markNodeCollapsedInto(n.id, orgGroupKey);
          return;
        }
        visibleNodeIds.add(n.id);
        return;
      }

      if (isCollapsibleNode(n)) {
        const key = collapseKeyOf(n);
        if (key && collapsedGroups.has(key)) {
          markNodeCollapsedInto(n.id, key);
          return;
        }
      }

      const parentTeams = parentTeamsForNode(n.id);
      const hiddenByCollapsedTeam = parentTeams.some(teamId => collapsedGroups.has(teamId));
      if (hiddenByCollapsedTeam) {
        return;
      }

      visibleNodeIds.add(n.id);
    });

    const collapsedGroupNodes: SimNode[] = [];
    collapsedGroupNodeIds.forEach((nodeIds, groupKey) => {
      const groupNodes = [...nodeIds]
        .map(nodeId => simNodeById.get(nodeId))
        .filter((node): node is SimNode => !!node);
      if (groupNodes.length === 0) return;

      const existing = existingMap.get(`grpnode:${groupKey}`);
      const storedCenter = collapsedGroupCentersRef.current.get(groupKey);
      const avgX = groupNodes.reduce((sum, node) => sum + (node.x ?? 0), 0) / groupNodes.length;
      const avgY = groupNodes.reduce((sum, node) => sum + (node.y ?? 0), 0) / groupNodes.length;
      const isHostGroup = groupKey.startsWith('host:');
      const isSessionOnlyGroup = groupKey.startsWith('sess-hull:');
      const isOrganizationGroup = !isHostGroup && !isSessionOnlyGroup;
      const groupLabel = isHostGroup
        ? groupKey.replace(/^host:/, '')
        : isSessionOnlyGroup
          ? (groupNodes.find(node => node.nodeType === 'session' || node.nodeType === 'nco-session')?.label ?? groupKey)
          : (groupNodes.find(node => node.nodeType === 'org')?.label ?? groupKey.replace(/^org:/, ''));
      // 회사 배지는 회사 노드나 공유 provider 상태가 아니라 직속 팀 상태만 집계한다.
      // 펼친 팀 카드와 동일한 기준을 써야 접기/펼치기 사이에 "작업중" 수가 바뀌지 않는다.
      const statusNodes = isOrganizationGroup
        ? groupNodes.filter(node => node.nodeType === 'team')
        : groupNodes;
      const groupStatus = summarizeGroupStatus(statusNodes);
      const organizationScore = isOrganizationGroup
        ? (organizationScores[groupKey] ?? organizationScores[groupKey.replace(/^org:/, '')])
        : undefined;
      const organizationNode = isOrganizationGroup
        ? groupNodes.find(node => node.nodeType === 'org')
        : undefined;
      const host = isHostGroup
        ? groupKey.replace(/^host:/, '')
        : isSessionOnlyGroup
          ? groupNodes.find(node => node.nodeType === 'session' || node.nodeType === 'nco-session')?.host
          : undefined;

      collapsedGroupNodes.push({
        id: `grpnode:${groupKey}`,
        label: groupLabel,
        role: isHostGroup ? 'Collapsed Host Group' : isSessionOnlyGroup ? 'Collapsed Session' : 'Collapsed Organization Group',
        status: groupStatus.hasError ? 'error' : groupStatus.hasWorking ? 'working' : 'online',
        score: organizationScore?.score ?? 0,
        enabled: true,
        taskCount: 0,
        successRate: 0,
        avgDurationMs: 0,
        p95LatencyMs: 0,
        currentTask: null,
        pendingCount: 0,
        nodeType: 'group-badge',
        consecutiveFailures: 0,
        lastError: null,
        host,
        failedLast24h: 0,
        x: existing?.x ?? storedCenter?.x ?? avgX,
        y: existing?.y ?? storedCenter?.y ?? avgY,
        vx: existing?.vx ?? 0,
        vy: existing?.vy ?? 0,
        fx: undefined,
        fy: undefined,
        homeX: existing?.homeX ?? storedCenter?.x ?? avgX,
        homeY: existing?.homeY ?? storedCenter?.y ?? avgY,
        groupKey,
        groupKind: isOrganizationGroup ? 'org' : 'host',
        memberCount: groupStatus.memberCount,
        workingCount: groupStatus.workingCount,
        idleCount: groupStatus.idleCount,
        errorCount: groupStatus.errorCount,
        qualityGrade: organizationScore?.grade,
        qualitySampleSize: organizationScore?.teams,
        tokenPrompt: organizationNode?.tokenPrompt,
        tokenCompletion: organizationNode?.tokenCompletion,
        tokenTotal: organizationNode?.tokenTotal,
        tokenTelemetryState: organizationNode?.tokenTelemetryState,
        tokenUpdatedAt: organizationNode?.tokenUpdatedAt,
        tokenLastReportedTotal: organizationNode?.tokenLastReportedTotal,
        tokenLastReportedAt: organizationNode?.tokenLastReportedAt,
        teamColor: isHostGroup || isSessionOnlyGroup ? (HOST_COLOR_MAP[(host ?? groupLabel).toLowerCase()] ?? '#29B6F6') : '#a78bfa',
      });
    });

    // 표시할 노드만 필터링 + 접힌 host/org 그룹 합성 노드 추가
    const filteredSimNodes = simNodes.filter(n => visibleNodeIds.has(n.id));
    filteredSimNodes.push(...collapsedGroupNodes);

    // 정렬 진입 직전의 자유 좌표를 한 번만 보관한다. 정렬 도중 telemetry polling으로
    // effect가 재생성돼도 snapshot을 덮지 않고, OFF 전환 시 사용자가 보던 자유 배치로
    // 정확히 되돌린다. 새로 생긴 노드는 snapshot이 없으므로 현재 좌표에서 자연 정착한다.
    if (groupAlignmentEnabled && !groupAlignmentWasEnabledRef.current) {
      freeLayoutPositionsRef.current = new Map(filteredSimNodes.map(node => [
        node.id,
        { x: node.x ?? w / 2, y: node.y ?? h / 2 },
      ]));
    } else if (!groupAlignmentEnabled && groupAlignmentWasEnabledRef.current) {
      filteredSimNodes.forEach(node => {
        const freePosition = freeLayoutPositionsRef.current.get(node.id);
        if (!freePosition) return;
        node.x = freePosition.x;
        node.y = freePosition.y;
        node.vx = node.vy = 0;
      });
      freeLayoutPositionsRef.current.clear();
    }
    groupAlignmentWasEnabledRef.current = groupAlignmentEnabled;

    const groupAlignmentLayout = groupAlignmentEnabled
      ? computeGroupAlignmentLayout(filteredSimNodes, {
          centerX: w / 2,
          centerY: h / 2,
          viewportAspect: w / Math.max(h, 1),
          spacing: Math.max(1, layoutSpacingScale(layoutControlsRef.current.spacing)),
          teamWidth: TEAM_NODE_W,
          teamHeight: TEAM_NODE_H,
          orgRadius: ORG_NODE_R,
        })
      : null;
    const groupAlignmentBoundsByKey = new Map(
      (groupAlignmentLayout?.groups ?? []).map(bounds => [bounds.groupKey, bounds]),
    );
    filteredSimNodes.forEach(node => {
      const target = groupAlignmentLayout?.targets.get(node.id);
      node.alignmentTargetX = target?.x;
      node.alignmentTargetY = target?.y;
      node.alignmentGroupKey = target?.groupKey;
      node.alignmentGroupRow = target?.groupRow;
      node.alignmentGroupColumn = target?.groupColumn;
      node.alignmentItemRow = target?.itemRow;
      node.alignmentItemColumn = target?.itemColumn;
      if (!target) return;
      // 좌표를 즉시 안정된 matrix seed로 옮긴 뒤 fit transition이 화면 전환을 담당한다.
      // 이후 force는 링크/충돌이 슬롯을 밀어도 같은 target으로 복귀시킨다.
      node.x = target.x;
      node.y = target.y;
      node.vx = node.vy = 0;
    });
    const nodeById = new Map(filteredSimNodes.map(n => [n.id, n]));

    const edgeTypePriority: Record<NonNullable<SimLink['edgeType']>, number> = {
      subagent: 9,
      task: 8,
      file: 7,
      team: 6,
      mesh: 5,
      broadcast: 4,
      ax: 3,
      session: 2,
      fleet: 1,
    };
    const reroutedLinkMap = new Map<string, SimLink>();
    edges.forEach(e => {
      const mappedSource = collapsedGroupByNodeId.get(e.source) ? `grpnode:${collapsedGroupByNodeId.get(e.source)}` : e.source;
      const mappedTarget = collapsedGroupByNodeId.get(e.target) ? `grpnode:${collapsedGroupByNodeId.get(e.target)}` : e.target;
      if (mappedSource === mappedTarget) return;
      if (!nodeById.has(mappedSource) || !nodeById.has(mappedTarget)) return;

      const src = nodeById.get(mappedSource);
      const tgt = nodeById.get(mappedTarget);
      const et = e.data?.type as string | undefined;
      const edgeLabel = typeof e.data?.label === 'string' ? e.data.label : undefined;
      const collaborationKind = e.data?.collaborationKind === 'nco' || e.data?.collaborationKind === 'cli'
        ? e.data.collaborationKind
        : undefined;
      const isSessionUse = et === 'session-use' || e.id.startsWith('e-sess-use:');
      const isSelEdge = e.id.startsWith('sel-task-e:') || e.id.startsWith('sel-proj-e:');
      const isTaskEdge = src?.nodeType === 'task' || tgt?.nodeType === 'task' ||
        src?.nodeType === 'subagent' || tgt?.nodeType === 'subagent';
      let nextEdgeType = (et === 'task' || et === 'subagent' || et === 'file' || et === 'session' || et === 'fleet' || et === 'ax' || et === 'team')
        ? et as SimLink['edgeType']
        : (src?.nodeType === 'subagent' || tgt?.nodeType === 'subagent' ? 'subagent'
          : src?.nodeType === 'task' || tgt?.nodeType === 'task' ? 'task'
          : src?.nodeType === 'file' || tgt?.nodeType === 'file' ? 'file'
          : undefined);
      if (et === 'session' && e.id.startsWith('is-e:')) {
        nextEdgeType = (e.data as any)?.isBroadcast ? 'broadcast' : 'mesh';
      }
      const nextStrength = isSelEdge ? 0.6 : isTaskEdge ? 0.4
        : (et === 'ax') ? 0.35
        : (et === 'team') ? 0.02
        : (src?.nodeType === 'nco-session' || tgt?.nodeType === 'nco-session') ? 0.8
        : (src?.nodeType === 'session' || tgt?.nodeType === 'session') ? 0.5
        : Math.min((e.style?.strokeWidth ?? 1) / 5, 0.5);
      const isWorkingTeamEdge = nextEdgeType === 'team' && !!src && !!tgt && (() => {
        const teamNode = src.nodeType === 'team' ? src : tgt.nodeType === 'team' ? tgt : null;
        const memberNode = teamNode === src ? tgt : teamNode === tgt ? src : null;
        if (!teamNode || !memberNode) return false;
        const teamWorkingMembers = teamNode.workingMemberIds ?? [];
        const memberRawId = rawNodeId(memberNode.id);
        return isEffectivelyWorking(teamNode) && (
          teamWorkingMembers.includes(memberNode.id) ||
          teamWorkingMembers.includes(memberRawId)
        );
      })();
      // 착시 제거(2026-07-12): 팀 멤버십 엣지는 프로바이더 끝점이 '다른 팀' 작업으로 working이어도
      // 밝아지면 안 된다(idle 팀으로 빛이 뻗는 엣지-레벨 착시). 그 팀이 실제로 그 멤버와 작업 중인
      // 경우(isWorkingTeamEdge, active 태스크 게이트됨)만 활성. 세션·태스크 엣지는 끝점 working 유지.
      const isActiveLink = nextEdgeType === 'team'
        ? isWorkingTeamEdge
        : (src?.status === 'working' || tgt?.status === 'working');

      const dedupeKey = [mappedSource, mappedTarget].sort().join('::');
      const existing = reroutedLinkMap.get(dedupeKey);
      if (!existing) {
        reroutedLinkMap.set(dedupeKey, {
          id: `agg:${dedupeKey}`,
          source: mappedSource,
          target: mappedTarget,
          strength: nextStrength,
          active: isActiveLink,
          edgeType: nextEdgeType,
          isSessionUse,
          label: edgeLabel,
          collaborationKind,
        });
        return;
      }

      existing.active = existing.active || isActiveLink;
      existing.strength = Math.max(existing.strength, nextStrength);
      existing.isSessionUse = existing.isSessionUse || isSessionUse;
      if (!existing.label && edgeLabel) existing.label = edgeLabel;
      if (!existing.collaborationKind && collaborationKind) existing.collaborationKind = collaborationKind;
      if (nextEdgeType && (!existing.edgeType || edgeTypePriority[nextEdgeType] > edgeTypePriority[existing.edgeType])) {
        existing.edgeType = nextEdgeType;
      }
    });
    const simLinks: SimLink[] = [...reroutedLinkMap.values()];

    // ── d3 force 시뮬레이션 ──────────────────────────────────────
    simRef.current?.stop();
    let sepTick = 0;

    // 클러스터(host) 간 반발력 — 동적 반경 기반으로 클러스터 겹침 방지
    const isLocalHost = (h: string | undefined) => isLocalHostId(h);
    const clusterSeparation = () => {
      // 드래그 재가열 중의 전역 클러스터 분리는 관련 노드의 spring과 경쟁할 뿐 아니라,
      // 서로 겹친 centroid를 한 tick에 반대편까지 밀어내 그래프를 찢을 수 있다.
      // 드래그 동안은 연결·팔로워 물리만 남겨 사용자가 준 방향으로만 반응시킨다.
      if (dragLeader.active) return;
      const alpha = sim.alpha();
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const motion = layoutMotionScale(layoutControlsRef.current.motion);
      const lowAlphaMode = alpha < 0.005;
      if (lowAlphaMode && ++sepTick % 5 !== 0) return;
      // 호스트별 무게중심 + 동적 반경 계산 (모든 노드 포함)
      // org 그룹(회사+팀)도 클러스터로 편입 — 그룹 영역끼리 겹침 방지 (가독성)
      // 세션의 host가 그 세션 하나만의 고유값(원격 피어: host===자기 세션명)이면 host를 그대로 키로 써서
      // mirror:/fleet: 프로바이더 사본과 같은 클러스터로 묶여 헐 안에 함께 들어온다.
      // [2026-07-12 claude-2] 모든 cli 세션은 자기 `sess:id` 클러스터 — host 클러스터에 흡수하지 않아
      // 분리력이 세션을 host 배지 밖으로 밀어내 접힘 상태에서도 항상 보인다 (collapseKeyOf와 동일 원칙).
      const clusterKeyOf = (n: SimNode): string | null =>
        (n.nodeType === 'session' || n.nodeType === 'nco-session')
          ? `sess:${n.id}`
        : n.host ? n.host
        : n.nodeType === 'group-badge' && n.groupKind === 'org' ? `orggrp:${n.groupKey?.replace(/^org:/, '') ?? 'none'}`
        : n.nodeType === 'org' ? `orggrp:${n.id.replace(/^org:/, '')}`
        : n.nodeType === 'team' ? `orggrp:${n.orgId ?? 'none'}`
        : null;
      const hostCentroids = new Map<string, { x: number; y: number; count: number; nodes: SimNode[]; radius: number }>();
      filteredSimNodes.forEach(n => {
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
      hostCentroids.forEach((cluster, key) => {
        let maxR = 0;
        cluster.nodes.forEach(n => {
          const dx = (n.x ?? 0) - cluster.x;
          const dy = (n.y ?? 0) - cluster.y;
          const r = Math.sqrt(dx * dx + dy * dy);
          if (r > maxR) maxR = r;
        });
        // 초기 overview에서는 "분리"보다 한 화면에서 흐름을 읽는 것이 우선이다.
        // 큰 pad/minR가 세션 헐을 서로 멀리 밀어내 graph fit 뒤에도 산개한 인상을 만들었다.
        let pad = 30 * spacing;
        let minR = 52 * spacing;
        if (key.startsWith('orggrp:')) {
          // 접힌 회사 배지는 긴 카드 대신 한 개의 요약 노드가 되므로, 이웃 회사와
          // 라벨이 겹치지 않을 만큼 더 넓은 slot을 확보한다.
          pad = 58 * spacing;
          minR = 104 * spacing;
        } else if (key.startsWith('sess:')) {
          pad = (cluster.nodes.length > 6 ? 14 : 20) * spacing;
          minR = 34 * spacing;
        }
        cluster.radius = Math.max(maxR + pad, minR);
      });

      // 클러스터 중심 간 반발 — 동적 minDist = radiusA + radiusB + padding
      const PADDING = 28 * spacing;  // 반경에 렌더 pad 포함됨 — 접힌 회사 라벨 간 충돌 방지
      const hosts = [...hostCentroids.keys()];
      for (let i = 0; i < hosts.length; i++) {
        for (let j = i + 1; j < hosts.length; j++) {
          // 정렬 모드의 회사 슬롯은 이미 비겹침 geometry를 갖는다. 전역 클러스터
          // 반발이 그 matrix를 다시 흐트러뜨리지 않도록 회사가 낀 pair만 건너뛴다.
          if (groupAlignmentEnabled
            && (hosts[i].startsWith('orggrp:') || hosts[j].startsWith('orggrp:'))) continue;
          const ha = hostCentroids.get(hosts[i])!;
          const hb = hostCentroids.get(hosts[j])!;
          const minDist = ha.radius + hb.radius + PADDING;
          let dx = hb.x - ha.x;
          let dy = hb.y - ha.y;
          let dist = Math.hypot(dx, dy);
          if (dist < 1e-3) {
            // 완전 겹침은 화면 축에 임의로 고정하지 않고 안정적인 key hash 방향으로
            // 아주 작게 분리한다. 이전의 /dist 식은 여기서 무한대가 됐다.
            const pairKey = `${hosts[i]}:${hosts[j]}`;
            const hash = [...pairKey].reduce((sum, char) => ((sum * 31) + char.charCodeAt(0)) >>> 0, 7);
            const angle = (hash % 360) * Math.PI / 180;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            dist = 1;
          }
          if (dist < minDist) {
            const overlap = Math.min(1, (minDist - dist) / minDist);
            // 반발량은 거리의 역수가 아니라 겹침 비율로 계산하고 절대 상한을 둔다.
            // 따라서 0에 가까운 중심거리도 유한하며, 많은 provider가 한꺼번에
            // 대각선으로 도망가는 현상이 다시 생기지 않는다.
            const strength = (0.12 + overlap * 0.28) * (lowAlphaMode ? 0.12 : Math.min(alpha * 10, 1)) * motion;
            const force = Math.min(0.72 * motion, overlap * strength);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            ha.nodes.forEach(n => { n.vx = (n.vx ?? 0) - fx; n.vy = (n.vy ?? 0) - fy; });
            hb.nodes.forEach(n => { n.vx = (n.vx ?? 0) + fx; n.vy = (n.vy ?? 0) + fy; });
          }
          // 최대 거리 제한: 클러스터 간 거리가 maxDist 초과 시 서로 끌어당김
          const MAX_DIST = Math.max(minDist * 1.35, 220 * spacing);
          if (!lowAlphaMode && !dragLeader.active && dist > MAX_DIST) {
            const pull = (dist - MAX_DIST) / dist * 0.09 * Math.min(alpha * 10, 1) * motion;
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
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const srcId = typeof d.source === 'string' ? d.source : (d.source as SimNode).id;
      const tgtId = typeof d.target === 'string' ? d.target : (d.target as SimNode).id;
      const srcN = nodeById.get(srcId);
      const tgtN = nodeById.get(tgtId);
      if (srcN?.nodeType === 'subagent' || tgtN?.nodeType === 'subagent') return 48 * spacing;
      if (srcN?.nodeType === 'task' || tgtN?.nodeType === 'task') return 55 * spacing;
      if (srcN?.nodeType === 'file' || tgtN?.nodeType === 'file') return 40 * spacing;
      // 회사 ↔ 팀: 조직 계층 간격 / 팀 ↔ 멤버: 서로 다른 클러스터이므로 거리를 늘려 겹침 방지
      if (d.edgeType === 'ax') return 110 * spacing;
      if (d.edgeType === 'team') return 190 * spacing;
      if (srcId.startsWith('fleet:') || tgtId.startsWith('fleet:')) return 55 * spacing;
      // session ↔ provider: 중간 거리 (세션이 클러스터 중심에 위치하도록).
      // 공유 host 세션(로컬 claude-N)은 허브에 붙지 않도록 길게 늘린다.
      if (srcN?.nodeType === 'session' || tgtN?.nodeType === 'session') {
        const sess = srcN?.nodeType === 'session' ? srcN : tgtN!;
        return (isSharedHostSession(sess) ? 170 : 60) * spacing;
      }
      return 140 * spacing; // provider ↔ provider: overview에서 한 화면에 읽히는 간격
    };
    const linkStrengthFn = (d: SimLink) => {
      const sourceId = typeof d.source === 'object' ? d.source.id : String(d.source);
      const targetId = typeof d.target === 'object' ? d.target.id : String(d.target);
      const leaderBoost = dragLeader.active && dragLeader.leaderId
        && (sourceId === dragLeader.leaderId || targetId === dragLeader.leaderId)
        ? 0.14
        : 0;
      return d.strength + 0.08 + leaderBoost;
    };
    const nodeChargeStrength = (node: SimNode) => {
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const strengthScale = 0.45 + spacing * 0.85;
      const base = node.nodeType === 'subagent' ? -65
        : node.nodeType === 'task' ? -80 : node.nodeType === 'file' ? -50
        : node.nodeType === 'session' ? -10
        : node.nodeType === 'group-badge' ? -260
        : node.nodeType === 'team' ? -240 : node.nodeType === 'org' ? -300 : -180;
      return base * strengthScale;
    };
    const nodeCollisionRadius = (node: SimNode) => {
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const padding = 2 + Math.max(0, spacing - 0.2) * 13;
      const base = node.nodeType === 'subagent' ? SUBAGENT_NODE_R
        : node.nodeType === 'task' ? TASK_NODE_R : node.nodeType === 'file' ? FILE_NODE_R
        : node.nodeType === 'session' ? SESSION_NODE_R
        : node.nodeType === 'group-badge' ? HOST_NODE_R
        : node.nodeType === 'team' ? Math.max(TEAM_NODE_W, TEAM_NODE_H) / 2
        : node.nodeType === 'org' ? ORG_NODE_R
        : node.id.startsWith('mirror:') ? NODE_R * 0.7 : NODE_R;
      return base + padding;
    };

    // 경계 제한 force — 노드가 중심에서 maxRadius 이상 벗어나면 선형 복귀력 적용
    const boundaryForce = () => {
      const cx = w / 2, cy = h / 2;
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const motion = layoutMotionScale(layoutControlsRef.current.motion);
      // 팀 카드는 원형 점보다 훨씬 넓다. 고정 반경만 쓰면 80개 이상의 팀이 중앙에서
      // 충돌하므로, 표시 팀 수의 제곱근에 비례한 최소 반경을 보장하고 fit이 전체를 담는다.
      const teamCount = filteredSimNodes.filter(node => node.nodeType === 'team').length;
      const teamDensityRadius = Math.sqrt(teamCount) * TEAM_NODE_W * 0.75 * spacing;
      const overviewRadius = Math.min(w, h) * Math.min(0.62, 0.34 + spacing * 0.16);
      const maxRadius = Math.max(overviewRadius, teamDensityRadius);
      filteredSimNodes.forEach(n => {
        if (groupAlignmentEnabled && n.alignmentTargetX != null && n.alignmentTargetY != null) return;
        if (dragLeader.hostGroupKey && n.host?.toLowerCase() === dragLeader.hostGroupKey) return;
        const dx = (n.x ?? cx) - cx;
        const dy = (n.y ?? cy) - cy;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > maxRadius) {
          // alpha 무관 상시 복귀력 — 무한 확산 방지의 핵심 안전장치
          const pull = (dist - maxRadius) * 0.02 * motion;
          n.vx = (n.vx ?? 0) - (dx / dist) * pull;
          n.vy = (n.vy ?? 0) - (dy / dist) * pull;
        }
      });
    };

    // 드래그 체인 팔로우용 공유 상태. 대상은 화면상 거리순이 아니라
    // 그래프 관계(회사 → 팀 → 멤버 / 직접 연결 → 2차 연결) 순으로 만든다.
    let dragGroup: DragFollower[] = [];
    let dragFollowerTicks = 0;
    const dragFollowerIds = new Set<string>();
    const dragLeader = {
      active: false,
      x: 0,
      y: 0,
      leaderId: null as string | null,
      // host:/fleet: 허브를 끌 때만 provider 묶음을 하나의 질량으로 취급한다.
      hostGroupKey: null as string | null,
    };
    const dragSpringDepth1 = new Map<string, DragSpringDepth1Entry>();

    const resolveLinkNodes = (link: SimLink): { source: SimNode | undefined; target: SimNode | undefined } => {
      const source = typeof link.source === 'object' ? link.source : nodeById.get(String(link.source));
      const target = typeof link.target === 'object' ? link.target : nodeById.get(String(link.target));
      return { source, target };
    };

    const buildDragAdjacency = () => {
      const adjacency = new Map<string, Array<{ edge: SimLink; other: SimNode }>>();
      simLinks.forEach(link => {
        const { source, target } = resolveLinkNodes(link);
        if (!source || !target) return;
        const sourceAdj = adjacency.get(source.id);
        if (sourceAdj) sourceAdj.push({ edge: link, other: target });
        else adjacency.set(source.id, [{ edge: link, other: target }]);
        const targetAdj = adjacency.get(target.id);
        if (targetAdj) targetAdj.push({ edge: link, other: source });
        else adjacency.set(target.id, [{ edge: link, other: source }]);
      });
      return adjacency;
    };

    const compareRelatedNodes = (a: SimNode, b: SimNode) => {
      const typeOrder: Record<SimNode['nodeType'], number> = {
        org: 0, team: 1, provider: 2, session: 3, 'nco-session': 3,
        subagent: 4, task: 5, file: 6, 'group-badge': 7,
      };
      return typeOrder[a.nodeType] - typeOrder[b.nodeType]
        || a.label.localeCompare(b.label, 'ko')
        || a.id.localeCompare(b.id);
    };

    const dragRelationStrength = (edge: SimLink) => {
      const base = edge.edgeType === 'ax' ? 1
        : edge.edgeType === 'team' ? 0.96
        : edge.edgeType === 'session' ? 0.86
        : edge.edgeType === 'subagent' ? 0.8
        : edge.edgeType === 'task' ? 0.72
        : edge.edgeType === 'broadcast' ? 0.38
        : 0.62;
      return Math.min(1, Math.max(0.3, base + (edge.active ? 0.06 : 0)));
    };

    const rebuildDragSpringMaps = (leaderId: string) => {
      dragSpringDepth1.clear();

      const adjacency = buildDragAdjacency();

      const leaderEdges = adjacency.get(leaderId) ?? [];
      leaderEdges.forEach(({ edge, other }) => {
        if (other.id === leaderId) return;
        dragSpringDepth1.set(edge.id, { edge, node: other });
      });
    };

    const buildOrderedDragFollowers = (leader: SimNode): DragFollower[] => {
      const candidates = new Map<string, DragFollower>();
      const addFollower = (
        node: SimNode,
        parentId: string,
        depth: 1 | 2,
        relationStrength: number,
        kind: DragFollower['kind'] = 'hierarchy',
      ) => {
        if (node.id === leader.id) return;
        const existing = candidates.get(node.id);
        if (existing && (existing.depth < depth || (existing.depth === depth && existing.relationStrength >= relationStrength))) return;
        const parent = parentId === leader.id ? leader : nodeById.get(parentId);
        if (!parent) return;
        candidates.set(node.id, {
          node,
          parentId,
          depth,
          kind,
          relationStrength,
          sequence: 0,
          offsetX: (node.x ?? 0) - (parent.x ?? 0),
          offsetY: (node.y ?? 0) - (parent.y ?? 0),
        });
      };
      const memberNodes = (team: SimNode) => {
        const memberIds = new Set(team.teamMembers ?? []);
        return filteredSimNodes.filter(node => {
          const rawId = node.id.replace(/^(provider|session|nco-session):/, '');
          return memberIds.has(node.id) || memberIds.has(rawId);
        }).sort(compareRelatedNodes);
      };

      // host:/fleet:는 같은 host의 provider를 대표하는 허브다. 드래그 중에는
      // provider의 초기 상대 위치를 spring target으로 유지해 한 방향 쏠림을 막는다.
      if (dragLeader.hostGroupKey) {
        filteredSimNodes
          .filter(node => node.id !== leader.id
            && node.nodeType === 'provider'
            && node.host?.toLowerCase() === dragLeader.hostGroupKey)
          .sort(compareRelatedNodes)
          .forEach(provider => addFollower(provider, leader.id, 1, 1, 'host'));
      }

      // 회사 드래그는 회사 → 소속 팀 → 팀 멤버 순서를 명시한다.
      if (leader.nodeType === 'org') {
        const orgRawId = leader.id.replace(/^org:/, '');
        const teams = filteredSimNodes
          .filter(node => node.nodeType === 'team' && node.orgId === orgRawId)
          .sort(compareRelatedNodes);
        teams.forEach(team => addFollower(team, leader.id, 1, 1));
        teams.forEach(team => memberNodes(team).forEach(member => addFollower(member, team.id, 2, 0.76)));
      }

      // 팀 드래그는 팀의 직접 멤버와 소속 회사를 같은 1차 관계로 다룬다.
      if (leader.nodeType === 'team') {
        const parentOrg = leader.orgId ? nodeById.get(`org:${leader.orgId}`) : undefined;
        if (parentOrg) addFollower(parentOrg, leader.id, 1, 0.94);
        memberNodes(leader).forEach(member => addFollower(member, leader.id, 1, 0.88));
      }

      // 일반 provider/session은 직접 연결된 이웃만 물리적으로 견인한다.
      // 2-hop 전체 순회는 관계가 없는 host까지 동시에 끌어 이전의 대각선 확산을
      // 만들었으므로, 표시에 실제 존재하는 한 단계 edge까지만 허용한다.
      const directEdges = [...(buildDragAdjacency().get(leader.id) ?? [])]
        .sort((a, b) => compareRelatedNodes(a.other, b.other));
      directEdges.forEach(({ edge, other }) => {
        addFollower(other, leader.id, 1, dragRelationStrength(edge), 'link');
      });

      const ordered = [...candidates.values()].sort((a, b) =>
        a.depth - b.depth
        || b.relationStrength - a.relationStrength
        || compareRelatedNodes(a.node, b.node)
      );
      const sequenceByDepth: Record<DragFollower['depth'], number> = { 1: 0, 2: 0 };
      return ordered.map(follower => ({
        ...follower,
        sequence: sequenceByDepth[follower.depth]++,
      }));
    };

    const dragSpringForce = () => {
      if (!dragLeader.active || !dragLeader.leaderId) return;

      const applySpring = (
        anchorX: number,
        anchorY: number,
        node: SimNode,
        rest: number,
        coefficient: number,
        cap: number,
      ) => {
        if (node.fx != null) return;
        const dx = anchorX - (node.x ?? anchorX);
        const dy = anchorY - (node.y ?? anchorY);
        const len = Math.hypot(dx, dy) || 1;
        if (len <= rest) return;
        const pull = Math.min((len - rest) * coefficient, cap);
        node.vx = (node.vx ?? 0) + (dx / len) * pull;
        node.vy = (node.vy ?? 0) + (dy / len) * pull;
      };

      dragSpringDepth1.forEach(({ edge, node }) => {
        if (dragFollowerIds.has(node.id)) return;
        const rest = linkDistanceFn(edge) * 1.0;
        applySpring(dragLeader.x, dragLeader.y, node, rest, 0.18, 4.5);
      });

    };

    // ── 부유 출렁임 force (brownian drift) ─────────────────────────
    // 각 노드에 sin/cos 기반 미세 속도를 주입하여 물 위를 떠다니는 느낌
    // 탄성: velocity에 가산 → D3 physics가 자연스러운 탄성 + velocityDecay가 감쇠
    const floatForce = () => {
      // 정착(냉각) 중 물흐르듯 부드러운 부유. alphaTarget(0)로 sim이 rest에서 멈추면 자동으로 정지(떨림 없음).
      const t = performance.now() / 1000;
      const motion = layoutMotionScale(layoutControlsRef.current.motion);
      const dragGroupIds = dragLeader.active ? new Set(dragGroup.map(follower => follower.node.id)) : null;
      filteredSimNodes.forEach((n, i) => {
        if (n.fx != null) return; // 드래그 중 스킵
        const isWorking = n.status === 'working';
        const baseAmp = (isWorking ? 0.10 : 0.015) * motion; // 미세한 출렁임 (2026-07-12: idle 떨림 축소 0.06→0.015, working 0.18→0.10 — 은은한 float 유지)
        const spd = (isWorking ? 1.2 : 0.35) * motion;      // working: 빠른 출렁임
        const ph = i * 1.618;                     // 황금비 위상차
        // 팔로워에는 cascade 외의 부유 속도를 주입하지 않는다. 작은 sin/cos라도
        // 순차 시작 직전의 정지 노드를 흔들어 관계 순서가 흐려지는 것을 막는다.
        const amp = dragLeader.active
          ? (dragGroupIds?.has(n.id) ? 0 : baseAmp * 0.5)
          : baseAmp;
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
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const motion = layoutMotionScale(layoutControlsRef.current.motion);
      // ── 1) 호스트별 프로바이더-only 무게중심 + 전체 무게중심 ──
      const hostProvCenters = new Map<string, { x: number; y: number; count: number; ringRadius: number }>();
      const hostAllCenters = new Map<string, { x: number; y: number; count: number }>();
      filteredSimNodes.forEach(n => {
        if (!n.host) return;
        // 전체 무게중심
        const all = hostAllCenters.get(n.host);
        if (all) { all.x += (n.x ?? 0); all.y += (n.y ?? 0); all.count++; }
        else hostAllCenters.set(n.host, { x: n.x ?? 0, y: n.y ?? 0, count: 1 });
        // 프로바이더-only 무게중심 (세션 중심 배치용)
        if (n.nodeType === 'provider') {
          const prov = hostProvCenters.get(n.host);
          if (prov) { prov.x += (n.x ?? 0); prov.y += (n.y ?? 0); prov.count++; }
          else hostProvCenters.set(n.host, { x: n.x ?? 0, y: n.y ?? 0, count: 1, ringRadius: 0 });
        }
      });
      hostProvCenters.forEach(v => { v.x /= v.count; v.y /= v.count; });
      filteredSimNodes.forEach(n => {
        if (!n.host || n.nodeType !== 'provider') return;
        const prov = hostProvCenters.get(n.host);
        if (!prov) return;
        const dx = (n.x ?? 0) - prov.x;
        const dy = (n.y ?? 0) - prov.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > prov.ringRadius) prov.ringRadius = dist;
      });
      hostAllCenters.forEach(v => { v.x /= v.count; v.y /= v.count; });

      // ── 2) 세션 → 프로바이더 무게중심으로 강한 인력 (세션이 클러스터 중앙에 위치) ──
      filteredSimNodes.forEach(n => {
        if (dragLeader.active && (dragFollowerIds.has(n.id) || n.host?.toLowerCase() === dragLeader.hostGroupKey)) return;
        if (!n.host) return;
        if (n.nodeType === 'session') {
          if (isSharedHostSession(n)) {
            // 로컬 멀티세션(claude-N 공유 host): 프로바이더 허브로 모으지 않고
            // 링 배치 홈 위치로 복귀 — 세션별 가이드 원이 겹치지 않게 유지
            const hx = n.homeX ?? (n.x ?? 0);
            const hy = n.homeY ?? (n.y ?? 0);
            const dx = hx - (n.x ?? 0);
            const dy = hy - (n.y ?? 0);
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            if (dist > 8) {
              const f = Math.min(dist * 0.03 * motion, 2.5 * motion);
              n.vx = (n.vx ?? 0) + (dx / dist) * f;
              n.vy = (n.vy ?? 0) + (dy / dist) * f;
            }
            return;
          }
          // 세션 → 같은 호스트 프로바이더들의 무게중심으로 이동
          const provCenter = hostProvCenters.get(n.host);
          if (provCenter && provCenter.count > 0) {
            const curX = n.x ?? 0;
            const curY = n.y ?? 0;
            let dirX = curX - provCenter.x;
            let dirY = curY - provCenter.y;
            let dirDist = Math.sqrt(dirX * dirX + dirY * dirY);
            if (dirDist < 1e-3) {
              dirX = 1;
              dirY = 0;
              dirDist = 1;
            }
            const effectiveRing = Math.max(provCenter.ringRadius, 40);
            const targetDist = effectiveRing + SESSION_NODE_R + 24;
            const targetX = provCenter.x + (dirX / dirDist) * targetDist;
            const targetY = provCenter.y + (dirY / dirDist) * targetDist;
            const dx = targetX - curX;
            const dy = targetY - curY;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            if (dist > 2) {
              // 링 외곽 목표점으로 유도하되, 이미 바깥이면 미세 조정만 유지
              const outsideAlready = dirDist >= targetDist;
              const gain = outsideAlready ? 0.02 : 0.08;
              const maxForce = outsideAlready ? 1.2 : 6.0;
              const f = Math.min(dist * gain * motion, maxForce * motion);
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
                  const f = Math.min(dist * 0.04 * motion, 3.0 * motion);
                  n.vx = (n.vx ?? 0) + (dx / dist) * f;
                  n.vy = (n.vy ?? 0) + (dy / dist) * f;
                }
              }
            }
          }
        }
      });

      // ── 3) 클러스터 응집: 같은 host 노드 → 클러스터 전체 무게중심 ──
      // 공유 host 세션은 제외 — 허브 방향 응집이 세션 분리를 되돌리기 때문
      filteredSimNodes.forEach(n => {
        if (dragLeader.active && (dragFollowerIds.has(n.id) || n.host?.toLowerCase() === dragLeader.hostGroupKey)) return;
        if (!n.host || isSharedHostSession(n)) return;
        const cc = hostAllCenters.get(n.host);
        if (!cc) return;
        const dx = cc.x - (n.x ?? 0);
        const dy = cc.y - (n.y ?? 0);
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > 20) {
          const f = Math.min(dist * 0.008 * motion, 0.8 * motion);
          n.vx = (n.vx ?? 0) + (dx / dist) * f;
          n.vy = (n.vy ?? 0) + (dy / dist) * f;
        }
      });

      // ── 3b) org(회사) 클러스터 응집: team 노드 → orgId별 무게중심 (2026-07-12) ──
      // team 노드는 host가 없어 위 host-기반 gravity(2·3)가 전부 건너뛴다 → 다수 팀이 charge
      // 반발만 받아 수평으로 과확산(관측: 26팀 x폭 2800px). 그 거대 반경이 clusterSeparation을
      // 통해 세션 등 다른 그룹을 멀리 밀어내 "그룹이 멀리 생성" 증상을 만든다.
      // orgId별 centroid로 팀 수 비례 반경(~팀많을수록 넉넉) 안에 모아 org 클러스터를 컴팩트화.
      const orgCentroids = new Map<string, { x: number; y: number; count: number }>();
      filteredSimNodes.forEach(n => {
        const oid = n.nodeType === 'team' ? (n.orgId ?? null)
          : n.nodeType === 'org' ? n.id.replace(/^org:/, '')
          : null;
        if (!oid) return;
        const c = orgCentroids.get(oid);
        if (c) { c.x += (n.x ?? 0); c.y += (n.y ?? 0); c.count++; }
        else orgCentroids.set(oid, { x: n.x ?? 0, y: n.y ?? 0, count: 1 });
      });
      orgCentroids.forEach(v => { v.x /= v.count; v.y /= v.count; });
      filteredSimNodes.forEach(n => {
        if (dragLeader.active && dragFollowerIds.has(n.id)) return;
        if (n.nodeType !== 'team' || !n.orgId) return;  // org 노드는 중심 역할, team만 응집
        if (groupAlignmentEnabled && n.alignmentTargetX != null && n.alignmentTargetY != null) return;
        const c = orgCentroids.get(n.orgId);
        if (!c) return;
        // 목표 반경: 팀 수에 비례하되 overview를 벗어나지 않게 컴팩트하게 유지.
        const teamClusterR = Math.max(110, (72 + c.count * 13) * Math.max(0.65, spacing));
        const dx = c.x - (n.x ?? 0);
        const dy = c.y - (n.y ?? 0);
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        if (dist > teamClusterR) {
          const f = Math.min((dist - teamClusterR) * 0.05 * motion, 3.0 * motion);
          n.vx = (n.vx ?? 0) + (dx / dist) * f;
          n.vy = (n.vy ?? 0) + (dy / dist) * f;
        }
      });

      // ── 4) (제거) 멀티세션 호스트 세션 간 응집 — 세션은 항상 개별 그룹 원으로
      // 분리 표시하므로 뭉치는 힘을 주지 않는다. 반발은 clusterSeparation의
      // sess:별 클러스터가 담당한다.

    };

    // 로컬→중앙, 원격→링 유지 force (alpha 비례 감쇠 → 안정 시 떨림 방지)
    const centerRingForce = () => {
      const alpha = sim.alpha();
      if (alpha < 0.002) return; // 거의 정지 시 force 비활성 (유휴 alphaTarget 0 대응)
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const motion = layoutMotionScale(layoutControlsRef.current.motion);
      const cx = w / 2, cy = h / 2;
      const ringR = Math.min(w, h) * 0.22 * spacing;
      const remoteHostList = [...new Set(
        filteredSimNodes.filter(nd => nd.host && !['nco', 'nova-macstudio', ''].includes(nd.host))
          .map(nd => nd.host!)
      )].sort();

      // 원격 호스트별 노드 수 계산 → 각도를 노드 수에 비례 배분
      const hostNodeCounts = new Map<string, number>();
      remoteHostList.forEach(host => {
        hostNodeCounts.set(host, filteredSimNodes.filter(n => n.host === host).length);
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

      filteredSimNodes.forEach(nd => {
        if (dragLeader.hostGroupKey && nd.host?.toLowerCase() === dragLeader.hostGroupKey) return;
        const isLocalN = !nd.host || nd.host === 'nco' || nd.host === 'nova-macstudio';
        if (isLocalN) {
          const dx = cx - (nd.x ?? 0);
          const dy = cy - (nd.y ?? 0);
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const f = Math.min(dist * 0.0002, 0.06) * alpha * motion;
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
          const f = Math.min(dist * 0.0004, 0.08) * alpha * motion;
          nd.vx = (nd.vx ?? 0) + dx * f;
          nd.vy = (nd.vy ?? 0) + dy * f;
        }
      });
    };

    const localSessionSeparationForce = () => {
      if (dragLeader.active) return; // 드래그 중엔 슬롯 복귀력이 리더 이동과 경합하지 않도록 정지
      const alpha = sim.alpha();
      if (alpha < 0.002) return;
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      const motion = layoutMotionScale(layoutControlsRef.current.motion);

      const cx = w / 2;
      const cy = h / 2;
      const localSessions = filteredSimNodes.filter(
        (nd): nd is SimNode =>
          (nd.nodeType === 'session' || nd.nodeType === 'nco-session') && isLocalHostId(nd.host)
      );
      if (localSessions.length < 2) return;

      const slotRadius = Math.max(
        64,
        Math.min(Math.min(w, h) * 0.17 * spacing, (72 + localSessions.length * 9) * spacing)
      );
      const minDist = 82 * spacing;

      localSessions.forEach((node, idx) => {
        const angle = (idx / localSessions.length) * 2 * Math.PI - Math.PI / 2;
        const targetX = cx + Math.cos(angle) * slotRadius;
        const targetY = cy + Math.sin(angle) * slotRadius;
        const dx = targetX - (node.x ?? cx);
        const dy = targetY - (node.y ?? cy);
        const dist = Math.hypot(dx, dy) || 1;
        const pull = Math.min(dist * 0.0012, 0.18) * Math.min(alpha * 8, 1) * motion;
        node.vx = (node.vx ?? 0) + dx * pull;
        node.vy = (node.vy ?? 0) + dy * pull;
      });

      for (let i = 0; i < localSessions.length; i++) {
        for (let j = i + 1; j < localSessions.length; j++) {
          const a = localSessions[i];
          const b = localSessions[j];
          const dx = (b.x ?? cx) - (a.x ?? cx);
          const dy = (b.y ?? cy) - (a.y ?? cy);
          const dist = Math.hypot(dx, dy) || 1;
          if (dist >= minDist) continue;
          const overlap = minDist - dist;
          const push = (overlap / dist) * 0.08 * Math.min(alpha * 10, 1) * motion;
          const fx = dx * push;
          const fy = dy * push;
          a.vx = (a.vx ?? 0) - fx;
          a.vy = (a.vy ?? 0) - fy;
          b.vx = (b.vx ?? 0) + fx;
          b.vy = (b.vy ?? 0) + fy;
        }
      }
    };

    // 정착 dead-zone (2026-07-12): 거의 멈춘 노드의 잔여 속도를 0으로 스냅.
    // 저알파에서 boundary/overlap/cluster 힘이 균형점을 왕복하는 미세 진동(=한계진동,
    // 줌 확대 시 증폭)을 제거한다. "움직일 땐 안 떨리고 멈출 때 떨린다" 증상의 근본 해법.
    // 드래그 중엔 완전 비활성 → 물리 전파 100% 보존. 큰 속도(이동/드래그)는 건드리지 않음.
    // 한계진동(limit-cycle) 제거: collision(0.7)·boundary 등 alpha-무관 힘이 평형점을
    // 오버슈트→방향반전→왕복하며 떨림을 만든다. directed 이동(드래그 팔로우/레이아웃)은
    // 방향이 일관되고, 진동은 매 tick 방향이 반전된다 → 반전+저속을 감지해 정지 스냅.
    // 드래그 중에도 작동(리더 노드만 제외) → "드래그 중 속도 낮아지면 떨림"까지 해결.
    // 속도 저역통과(EMA) 필터 — 떨림 제거 + 부드러운 흐름 보존의 표준 신호처리 공식.
    // 고주파 떨림(collision/boundary가 매 tick ±로 왕복)은 이동평균에서 상쇄되어 사라지고,
    // 저주파 흐름/커브(floatForce·정착·드래그 팔로우)는 그대로 통과(부드러운 지연만).
    // 속도를 0으로 끊지 않으므로 덜컹거림(뚝뚝뚝) 없음. sim은 계속 돌아 드래그 정상.
    const smoothVel = new Map<string, { vx: number; vy: number }>();
    const SMOOTH_A = 0.08; // 저역통과 계수(0~1). 작을수록 더 부드럽고 떨림 억제 강함
    const velLowPass = () => {
      filteredSimNodes.forEach(n => {
        const rvx = n.vx ?? 0, rvy = n.vy ?? 0;
        // 드래그 리더와 위계 팔로워는 별도 spring-damper가 담당한다. 여기서 다시
        // EMA를 걸면 탄성 신호가 매 tick 지워져 좌표 보간처럼 굳어 버린다.
        if (n.fx != null || (dragLeader.active && (
          dragFollowerIds.has(n.id) || n.host?.toLowerCase() === dragLeader.hostGroupKey
        ))) {
          smoothVel.set(n.id, { vx: rvx, vy: rvy });
          return;
        }
        const s = smoothVel.get(n.id);
        if (!s) { smoothVel.set(n.id, { vx: rvx, vy: rvy }); return; }
        const sx = SMOOTH_A * rvx + (1 - SMOOTH_A) * s.vx;
        const sy = SMOOTH_A * rvy + (1 - SMOOTH_A) * s.vy;
        smoothVel.set(n.id, { vx: sx, vy: sy });
        n.vx = sx; n.vy = sy;
      });
    };

    // 옵시디언 Graph View 같은 감각은 목표 좌표에 노드를 붙이는 것이 아니라, 연결된
    // 질량이 속도와 감쇠를 가진 채 따라오는 데서 나온다. 아래 force는 그 spring-damper를
    // 사용하되 가속도·속도 상한을 둬 긴 드래그에서도 반대편으로 무한히 늘어나지 않는다.
    const dragFollowerForce = () => {
      if (!dragLeader.active || dragGroup.length === 0) return;
      dragFollowerTicks += 1;
      dragGroup.forEach(follower => {
        const { node, depth, kind, relationStrength, sequence, offsetX, offsetY, parentId } = follower;
        const parentIsLeader = parentId === dragLeader.leaderId;
        const parentNode = parentIsLeader ? undefined : nodeById.get(parentId);
        if (!parentIsLeader && !parentNode) return;
        const parent = parentNode ?? { x: dragLeader.x, y: dragLeader.y };

        // 가까운 위계가 먼저 움직이고, 멤버는 부모 팀의 관성을 받은 뒤 출발한다.
        // 대기 중에도 기존 속도를 지우지 않아 힘이 끊긴 듯한 정지가 생기지 않는다.
        const cascadeDelay = getDragFollowerCascadeDelay(kind, depth, sequence);
        if (dragFollowerTicks <= cascadeDelay) {
          return;
        }

        const targetX = (parent.x ?? dragLeader.x) + offsetX;
        const targetY = (parent.y ?? dragLeader.y) + offsetY;
        const dx = targetX - (node.x ?? targetX);
        const dy = targetY - (node.y ?? targetY);
        const distance = Math.hypot(dx, dy);
        if (distance < 0.01) return;

        const strengthScale = 0.35 + relationStrength * 0.65;
        const unitX = dx / distance;
        const unitY = dy / distance;
        const stiffness = (depth === 1 ? 0.13 : 0.075) * strengthScale;
        const maxAcceleration = (depth === 1 ? 12 : 8) * strengthScale;
        const acceleration = Math.min(maxAcceleration, distance * stiffness);
        const parentVx = parentNode?.vx ?? 0;
        const parentVy = parentNode?.vy ?? 0;
        const currentVx = node.vx ?? 0;
        const currentVy = node.vy ?? 0;
        const velocityHandoff = (depth === 1 ? 0.18 : 0.12) * strengthScale;

        node.vx = currentVx + unitX * acceleration + (parentVx - currentVx) * velocityHandoff;
        node.vy = currentVy + unitY * acceleration + (parentVy - currentVy) * velocityHandoff;

        // 목표에 가까워질수록 현재 진행 속도를 제동한다. 이 항은 target 반대 방향의
        // 가속을 만들지 않으므로 이전 구현의 반대편 폭주를 재도입하지 않는다.
        const towardTarget = node.vx * unitX + node.vy * unitY;
        const safeClosingSpeed = Math.max(1.5, distance * 0.28);
        if (towardTarget > safeClosingSpeed) {
          const brake = Math.min(towardTarget - safeClosingSpeed, depth === 1 ? 4.5 : 3);
          node.vx -= unitX * brake;
          node.vy -= unitY * brake;
        }

        const maxSpeed = (depth === 1 ? 18 : 12) * strengthScale;
        const speed = Math.hypot(node.vx, node.vy);
        if (speed > maxSpeed) {
          node.vx = (node.vx / speed) * maxSpeed;
          node.vy = (node.vy / speed) * maxSpeed;
        }
      });
    };

    // 선택형 회사 matrix force. 드래그 중에는 완전히 멈춰 기존 관계 기반 follower가
    // 단독으로 선·노드를 이동시키고, 드롭 뒤에만 원래 슬롯으로 부드럽게 복귀한다.
    const groupAlignmentForce = () => {
      if (!groupAlignmentEnabled || dragLeader.active) return;
      filteredSimNodes.forEach(node => {
        if (node.alignmentTargetX == null || node.alignmentTargetY == null) return;
        // 링크·collision은 먼저 계산되지만 이 force가 마지막 슬롯 좌표를 확정한다.
        // 드래그 중에는 위 early return으로 해제되므로 선/팔로워 물리는 그대로 살아 있다.
        node.x = node.alignmentTargetX;
        node.y = node.alignmentTargetY;
        node.vx = node.vy = 0;
      });
    };

    const sim = d3.forceSimulation<SimNode, SimLink>(filteredSimNodes)
      .force('link', d3.forceLink<SimNode, SimLink>(simLinks)
        .id(d => d.id).distance(linkDistanceFn).strength(linkStrengthFn))
      .force('charge', d3.forceManyBody<SimNode>().strength(nodeChargeStrength).distanceMax(250))
      // forceCenter 제거: clusterGravity + centerRing + boundary가 배치 담당
      // forceCenter는 매 틱마다 전체 노드 중심을 이동시켜 클릭 시 몰림 유발
      .force('collision', d3.forceCollide<SimNode>(nodeCollisionRadius).strength(0.3))  // 0.7→0.3: 밀집 노드 간 collision 오버슈트(떨림 주범) 완화 (2026-07-12)
      .force('float', floatForce)
      .force('clusterSep', clusterSeparation)
      .force('clusterGravity', clusterGravity)
      .force('centerRing', centerRingForce)
      .force('localSessionSeparation', localSessionSeparationForce)
      .force('boundary', boundaryForce)
      .force('z-group-alignment', groupAlignmentEnabled ? groupAlignmentForce : null)
      .force('zz-drag-spring', dragSpringForce)
      .force('zzz-lowpass', velLowPass)
      .force('zzzz-drag-followers', dragFollowerForce) // 마지막: 다른 힘 이후 spring-damper로 순차 견인.
      .alphaDecay(0.015)       // 느린 감쇠 → 물흐르듯 부드럽게 정착
      .alphaTarget(0)          // 유휴 시 tick 종료. 드래그·레이아웃 조절·데이터 갱신은 각각 simulation을 재가열한다.
      .velocityDecay(0.9);  // 과감쇠(over-damped): 오버슈트 없이 물처럼 부드럽게 정착 → 떨림(underdamped 진동) 제거 (2026-07-12: 0.7→0.9)
    const refreshLayoutForces = () => {
      const spacing = layoutSpacingScale(layoutControlsRef.current.spacing);
      (sim.force('link') as d3.ForceLink<SimNode, SimLink> | undefined)?.distance(linkDistanceFn);
      (sim.force('charge') as d3.ForceManyBody<SimNode> | undefined)
        ?.strength(nodeChargeStrength)
        .distanceMax(Math.max(180, 250 * spacing));
      (sim.force('collision') as d3.ForceCollide<SimNode> | undefined)?.radius(nodeCollisionRadius);
    };
    refreshLayoutForcesRef.current = refreshLayoutForces;
    refreshLayoutForces();
    if (hasReusedNodePositions) {
      sim.alpha(0.06);
    }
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
        d.edgeType === 'subagent' ? (d.collaborationKind === 'nco' ? '#a78bfacc' : '#22d3eecc') :
        d.edgeType === 'task' ? '#29B6F699' :
        d.edgeType === 'file' ? '#4CAF5077' :
        d.edgeType === 'ax' ? '#a78bfa77' :
        d.edgeType === 'mesh' ? '#26C6DAaa' :
        d.edgeType === 'broadcast' ? '#FBBF2466' :
        d.edgeType === 'team' ? (d.active ? '#22d3eecc' : '#8b5cf655') :
        d.active ? '#29B6F6aa' : '#283848'
      )
      .attr('stroke-width', d =>
        d.edgeType === 'subagent' ? (d.active ? 1.6 : 0.8) :
        d.edgeType === 'task' ? 1.2 :
        d.edgeType === 'file' ? 0.8 :
        d.edgeType === 'ax' ? 2 :
        d.edgeType === 'mesh' ? 1.5 :
        d.edgeType === 'broadcast' ? 0.8 :
        d.edgeType === 'team' ? (d.active ? 2.1 : 1.4) :
        d.active ? (d.strength * 5 + 2) : Math.max(d.strength * 3 + 0.7, 0.8)
      )
      .attr('stroke-dasharray', d =>
        d.edgeType === 'subagent' ? (d.collaborationKind === 'nco' ? '7,3' : '3,3') :
        d.edgeType === 'task' ? '5,3' :
        d.edgeType === 'file' ? '2,4' :
        d.edgeType === 'ax' ? 'none' :
        d.edgeType === 'mesh' ? '6,4' :
        d.edgeType === 'broadcast' ? '2,6' :
        d.edgeType === 'team' ? (d.active ? '6,3' : '2,3') :
        d.active ? '6,4' : '3,5'
      )
      .attr('marker-end', d =>
        d.isSessionUse ? 'url(#arrow-sess-use)' :
        d.edgeType === 'task' || d.edgeType === 'file' || d.edgeType === 'ax' || d.edgeType === 'team' ? 'none' :
        d.active ? 'url(#arrow-active)' : 'url(#arrow-idle)'
      )
      .attr('stroke-opacity', d => d.active ? 1 : 0.25)
      .attr('class', d =>
        d.edgeType === 'task' || d.edgeType === 'file' ? 'edge-active' :
        d.edgeType === 'subagent' && d.active ? `edge-active subagent-edge-${d.collaborationKind ?? 'cli'}` :
        d.edgeType === 'team' && d.active ? 'edge-active comm-active' :
        d.active && d.edgeType !== 'ax' && d.edgeType !== 'team' ? 'edge-active comm-active' : ''
      );
    // simulation이 유휴로 정지한 뒤에도 드래그 중에는 노드와 모든 연결선이 같은 프레임에
    // 움직여야 한다. tick 전용으로 두면 멈춘 graph에서 path가 이전 좌표에 남아 끊어진다.
    const renderLinkPath = (d: SimLink) => {
      const sx = (d.source as SimNode).x ?? 0;
      const sy = (d.source as SimNode).y ?? 0;
      const tx = (d.target as SimNode).x ?? 0;
      const ty = (d.target as SimNode).y ?? 0;
      if (d.edgeType === 'task' || d.edgeType === 'subagent' || d.edgeType === 'file') {
        const mx = (sx + tx) / 2;
        const my = (sy + ty) / 2;
        const dx = tx - sx;
        const dy = ty - sy;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const bulge = Math.min(dist * 0.2, 25);
        const nx = -dy / dist * bulge;
        const ny = dx / dist * bulge;
        return `M ${sx} ${sy} Q ${mx + nx} ${my + ny} ${tx} ${ty}`;
      }
      return `M ${sx} ${sy} L ${tx} ${ty}`;
    };
    const sessionUseLabelSel = g.append('g').attr('class', 'session-use-edge-labels')
      .attr('pointer-events', 'none')
      .selectAll<SVGTextElement, SimLink>('text')
      .data(simLinks.filter(link => link.isSessionUse && !!link.label), d => d.id)
      .join('text')
      .attr('text-anchor', 'middle')
      .attr('dominant-baseline', 'middle')
      .attr('font-size', '9px')
      .attr('font-family', "'JetBrains Mono', monospace")
      .attr('fill', '#29B6F6')
      .attr('opacity', 0.75)
      .style('pointer-events', 'none')
      .text(d => d.label ?? '');

    // ── 노드 그룹 ────────────────────────────────────────────────
    const nodeSel = g.append('g').attr('class', 'nodes')
      .selectAll<SVGGElement, SimNode>('g')
      .data(filteredSimNodes, d => d.id)
      .join('g')
      .attr('cursor', 'pointer')
      .attr('data-node-id', d => d.id)
      .attr('data-node-type', d => d.nodeType)
      .attr('data-organization-id', d => d.orgId ?? (d.nodeType === 'org' ? d.id.replace(/^org:/, '') : null))
      .attr('data-alignment-group', d => d.alignmentGroupKey ?? null)
      .attr('data-alignment-group-row', d => d.alignmentGroupRow ?? null)
      .attr('data-alignment-group-column', d => d.alignmentGroupColumn ?? null)
      .attr('data-alignment-item-row', d => d.alignmentItemRow ?? null)
      .attr('data-alignment-item-column', d => d.alignmentItemColumn ?? null)
      .on('click', (event, d) => {
        event.stopPropagation();
        // 클릭 시 팝콘 버스트
        const sc = STATUS_COLOR[d.status] ?? '#29B6F6';
        emitBurst(d.x ?? 0, d.y ?? 0, 8, sc);
        const selectionId = providerControlSelectionId(d);
        if (event.ctrlKey || event.metaKey) {
          onCompare?.(selectionId === compareId ? null : selectionId);
        } else {
          onSelect(selectionId === selectedId ? null : selectionId);
        }
      })
      .on('mouseenter', (event, d) => {
        hoverInspectorActiveRef.current = false;
        clearHoverClose();
        const transform = d3.zoomTransform(svgRef.current!);
        const sx = transform.applyX(d.x ?? 0);
        const sy = transform.applyY(d.y ?? 0);
        setHoverId(d.id);
        setHoverPos({ x: sx, y: sy });
      })
      .on('mouseleave', scheduleHoverClose);

    // 드래그 — 리더 즉시 이동 + 그룹 노드 순차 체인 팔로우
    let dragStarted = false; // 실제 이동이 발생했는지 (클릭과 드래그 구분)
    const dragRenderedNodePositions = new Map<string, { x: number; y: number }>();
    const dragFrameMovedNodeIds = new Set<string>();
    let dragLeaderNodeSelection: d3.Selection<SVGGElement, SimNode, SVGGElement, unknown> | null = null;
    let dragLeaderLinkSelection: d3.Selection<SVGPathElement, SimLink, SVGGElement, unknown> | null = null;
    let dragLeaderSessionLabelSelection: d3.Selection<SVGTextElement, SimLink, SVGGElement, unknown> | null = null;
    const linkTouchesNodeIds = (link: SimLink, nodeIds: ReadonlySet<string>) => {
      const sourceId = typeof link.source === 'object' ? link.source.id : String(link.source);
      const targetId = typeof link.target === 'object' ? link.target.id : String(link.target);
      return nodeIds.has(sourceId) || nodeIds.has(targetId);
    };
    const drag = d3.drag<SVGGElement, SimNode>()
      .on('start', (event, d) => {
        // 클릭 시 alpha spike 방지: fx/fy 핀 + alphaTarget 부스트를 실제 drag 이동 시로 지연
        dragStarted = false;
        // d.fx/fy는 실제 드래그 시작 시 설정 (클릭만으로 핀→해제 사이클 방지)
        dragLeader.active = true;
        dragLeader.x = d.x ?? 0;
        dragLeader.y = d.y ?? 0;
        dragLeader.leaderId = d.id;
        svg
          .classed('graph-drag-active', true)
          .attr('data-node-drag-active', 'true');
        dragLeader.hostGroupKey = (d.id.startsWith('host:') || d.id.startsWith('fleet:'))
          ? (d.host ?? d.label).toLowerCase()
          : null;
        dragFollowerTicks = 0;
        
        dragGroup = buildOrderedDragFollowers(d);
        dragFollowerIds.clear();
        dragGroup.forEach(follower => {
          dragFollowerIds.add(follower.node.id);
          // 팔로워는 pin하지 않는다. 제한된 spring velocity로만 따라와 관성이 유지된다.
          follower.node.fx = null;
          follower.node.fy = null;
        });
        dragRenderedNodePositions.clear();
        filteredSimNodes.forEach(node => {
          dragRenderedNodePositions.set(node.id, {
            x: Number.isFinite(node.x) ? node.x! : 0,
            y: Number.isFinite(node.y) ? node.y! : 0,
          });
        });
        dragLeaderNodeSelection = nodeSel.filter(node => node.id === d.id);
        // Provider hover owns the same outer transform as the physics renderer.
        // Cancel its in-flight tween before pointer frames start writing geometry.
        dragLeaderNodeSelection.interrupt();
        const linkTouchesLeader = (link: SimLink) => {
          const sourceId = typeof link.source === 'object' ? link.source.id : String(link.source);
          const targetId = typeof link.target === 'object' ? link.target.id : String(link.target);
          return sourceId === d.id || targetId === d.id;
        };
        dragLeaderLinkSelection = linkSel.filter(linkTouchesLeader);
        dragLeaderSessionLabelSelection = sessionUseLabelSel.filter(linkTouchesLeader);
      })
      .on('drag', (event, d) => {
        // 첫 실제 이동 시에만 alpha 부스트 (클릭은 여기 도달 안 함)
        if (!dragStarted) {
          dragStarted = true;
          d.fx = d.x; d.fy = d.y; // 첫 이동 시 현재 위치에 핀
          rebuildDragSpringMaps(d.id);
          (sim.force('link') as d3.ForceLink<SimNode, SimLink>).strength(linkStrengthFn);
          // 유휴 sim은 alpha가 min 이하라 다음 tick이 예약되지 않을 수 있다. event.active
          // 여부와 무관하게 첫 실제 이동에서 즉시 재가열해 링크·헐도 다시 계산한다.
          sim.alpha(Math.max(sim.alpha(), 0.18)).alphaTarget(0.12).restart();
          // 0.9는 속도를 거의 한 tick만에 제거한다. 드래그 중에는 관성이 남도록
          // 제한된 감쇠를 사용하고, 종료 후에는 현재 레이아웃 제어값으로 복귀한다.
          sim.velocityDecay(0.72);
        }
        d.fx = event.x; d.fy = event.y;
        d.x = event.x; d.y = event.y;
        // 리더 위치 갱신 → 마지막 dragFollowerForce가 관계 순서대로 나머지를 보간한다.
        dragLeader.x = event.x;
        dragLeader.y = event.y;
        dragLeaderNodeSelection?.interrupt().attr('transform', `translate(${event.x},${event.y})`);
        // tick을 기다리지 않고 path와 session-use label을 즉시 따라가게 한다.
        // Pointer events only move the pinned leader. Followers move on the D3
        // tick, so redrawing all follower links here duplicates the next frame.
        dragLeaderLinkSelection?.attr('d', renderLinkPath);
        dragLeaderSessionLabelSelection
          ?.attr('x', link => (((link.source as SimNode).x ?? 0) + ((link.target as SimNode).x ?? 0)) / 2)
          .attr('y', link => ((((link.source as SimNode).y ?? 0) + ((link.target as SimNode).y ?? 0)) / 2) - 6);
        // 드래그 스파크 파티클 (5프레임마다 1회)
        if (Math.random() < 0.2) {
          const sc = STATUS_COLOR[d.status] ?? '#29B6F6';
          emitDragSpark(event.x, event.y, sc);
        }
      })
      .on('end', (event, d) => {
        dragLeader.active = false;
        dragLeader.leaderId = null;
        dragLeader.hostGroupKey = null;
        svg
          .classed('graph-drag-active', false)
          .attr('data-node-drag-active', null);
        dragSpringDepth1.clear();
        (sim.force('link') as d3.ForceLink<SimNode, SimLink>).strength(linkStrengthFn);
        // 드롭 시 팝콘 버스트 (실제 드래그했을 때만)
        if (dragStarted) {
          const sc = STATUS_COLOR[d.status] ?? '#29B6F6';
          emitBurst(event.x, event.y, 12, sc);
        }
        if (!event.active && dragStarted) {
          const motion = layoutMotionScale(layoutControlsRef.current.motion);
          sim.velocityDecay(Math.max(0.7, Math.min(0.975, 0.98 - motion * 0.13)));
          sim.alphaTarget(0);      // 드래그 종료 → 감쇠 후 유휴 tick 종료 (다음 드래그가 즉시 재가열)
        }
        if (dragStarted) {
          d.fx = null; d.fy = null; // 실제 드래그했을 때만 핀 해제
          // End can arrive between D3 timer frames. Guarantee one final full tick
          // so links, nodes, hulls, and synapses cannot remain at throttled geometry.
          forceOverlayFrame = true;
          sim.restart();
        }
        dragGroup.forEach(follower => smoothVel.set(follower.node.id, { vx: 0, vy: 0 }));
        dragGroup = [];
        dragFollowerTicks = 0;
        dragFollowerIds.clear();
        dragRenderedNodePositions.clear();
        dragFrameMovedNodeIds.clear();
        dragLeaderNodeSelection = null;
        dragLeaderLinkSelection = null;
        dragLeaderSessionLabelSelection = null;
        dragStarted = false;
      });
    nodeSel.call(drag as any);

    // ── 노드 요소들 ──────────────────────────────────────────────

    // 세션 노드: 마름모 모양 (provider와 분리)
    const sessionSel = nodeSel.filter(d => d.nodeType === 'session');
    const ncoSessionSel = nodeSel.filter(d => d.nodeType === 'nco-session');
    const providerSel = nodeSel.filter(d => d.nodeType === 'provider');
    const taskSel = nodeSel.filter(d => d.nodeType === 'task');
    const subagentSel = nodeSel.filter(d => d.nodeType === 'subagent');
    const fileSel = nodeSel.filter(d => d.nodeType === 'file');
    const teamSel = nodeSel.filter(d => d.nodeType === 'team');
    const orgSel = nodeSel.filter(d => d.nodeType === 'org');
    const groupBadgeSel = nodeSel.filter(d => d.nodeType === 'group-badge');

    const measureTelemetryText = (value: string, size: number) => Array.from(value).reduce(
      (width, char) => width + (/[가-힣]/.test(char) ? size : size * 0.62),
      0,
    );
    const tokenSummaryLabel = (d: SimNode) => {
      const total = Math.max(d.tokenTotal ?? 0, 0);
      const lastReported = Math.max(d.tokenLastReportedTotal ?? 0, 0);
      if (d.tokenTelemetryState === 'reported') return `TOK ${formatCompactTokens(total)}`;
      if (d.tokenTelemetryState === 'recent') return `TOK 최근 ${formatCompactTokens(total)}`;
      if (d.tokenTelemetryState === 'waiting') {
        const waitingLabel = d.nodeType === 'subagent'
          && ['queued', 'starting'].includes(d.subagentStatus ?? '')
          ? 'TOK 대기'
          : 'TOK 측정 중';
        return lastReported > 0 ? `${waitingLabel} · 최근 ${formatCompactTokens(lastReported)}` : waitingLabel;
      }
      return 'TOK 기록 없음';
    };
    const renderGroupTokenTelemetry = (
      el: d3.Selection<SVGGElement, unknown, null, undefined>,
      d: SimNode,
      y: number,
      maxWidth: number,
    ) => {
      const label = tokenSummaryLabel(d);
      const state = d.tokenTelemetryState ?? 'empty';
      const color = state === 'reported' ? '#22d3ee'
        : state === 'recent' ? '#a78bfa'
        : state === 'waiting' ? '#fbbf24' : '#64748b';
      const rowWidth = Math.min(maxWidth, Math.max(66, measureTelemetryText(label, 9) + 18));
      const total = Math.max(d.tokenTotal ?? 0, 0);
      const lastReported = Math.max(d.tokenLastReportedTotal ?? 0, 0);
      const title = state === 'empty'
        ? '연결된 invocation에 확정 token usage가 없습니다. · source=/api/invocations'
        : `${label} · 입력 ${(d.tokenPrompt ?? 0).toLocaleString()} · 출력 ${(d.tokenCompletion ?? 0).toLocaleString()}${d.tokenUpdatedAt ? ` · ${d.tokenUpdatedAt}` : ''} · source=/api/invocations`;
      el.attr('data-token-state', state)
        .attr('data-token-total', total)
        .attr('data-token-last-reported', lastReported > 0 ? lastReported : null);
      const row = el.append('g')
        .attr('class', `group-token-telemetry is-${state}`)
        .attr('data-token-label', label);
      row.append('rect')
        .attr('x', -rowWidth / 2).attr('y', y - 8)
        .attr('width', rowWidth).attr('height', 16).attr('rx', 5)
        .attr('fill', '#090d18').attr('fill-opacity', 0.94)
        .attr('stroke', color).attr('stroke-width', 0.9)
        .append('title').text(title);
      row.append('circle')
        .attr('cx', -rowWidth / 2 + 8).attr('cy', y)
        .attr('r', 2).attr('fill', color);
      row.append('text')
        .attr('class', 'group-token-label')
        .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('x', 4).attr('y', y + 0.5)
        .attr('font-size', '9px').attr('font-weight', '800')
        .attr('fill', color)
        .attr('font-family', "'JetBrains Mono', 'Noto Sans KR', monospace")
        .text(label)
        .append('title').text(title);
    };

    const renderTokenTelemetry = (
      el: d3.Selection<SVGGElement, unknown, null, undefined>,
      d: SimNode,
      radius: number,
    ) => {
      if (!d.tokenTelemetryState) return;
      const ringR = radius + 5;
      const circumference = 2 * Math.PI * ringR;
      const total = Math.max(d.tokenTotal ?? 0, 0);
      const prompt = Math.max(d.tokenPrompt ?? 0, 0);
      const completion = Math.max(d.tokenCompletion ?? 0, 0);
      const lastReported = Math.max(d.tokenLastReportedTotal ?? 0, 0);
      const title = d.tokenTelemetryState === 'reported'
        ? `보고 토큰 ${total.toLocaleString()} · 입력 ${prompt.toLocaleString()} · 출력 ${completion.toLocaleString()}${d.tokenModel ? ` · ${d.tokenModel}` : ''}${d.tokenUpdatedAt ? ` · reportedAt=${d.tokenUpdatedAt}` : ''} · source=/api/invocations`
        : d.tokenTelemetryState === 'recent'
          ? `최근 완료 보고 토큰 ${total.toLocaleString()} · 입력 ${prompt.toLocaleString()} · 출력 ${completion.toLocaleString()}${d.tokenModel ? ` · ${d.tokenModel}` : ''}${d.tokenUpdatedAt ? ` · reportedAt=${d.tokenUpdatedAt}` : ''} · 현재 작업 사용량 아님 · source=/api/invocations`
        : `현재 토큰 측정 중 · provider가 usage를 보고하면 갱신${lastReported > 0 ? ` · 최근 양수 보고 ${lastReported.toLocaleString()}${d.tokenLastReportedAt ? ` · lastReportedAt=${d.tokenLastReportedAt}` : ''}` : ''} · source=/api/invocations`;

      el.attr('data-token-state', d.tokenTelemetryState)
        .attr('data-token-total', total)
        .attr('data-token-last-reported', lastReported > 0 ? lastReported : null);
      el.append('circle')
        .attr('class', `work-telemetry-ring ${d.tokenTelemetryState === 'waiting' ? 'is-waiting' : 'is-reported'}`)
        .attr('r', ringR)
        .attr('fill', 'none')
        .attr('stroke', d.tokenTelemetryState === 'waiting' ? '#64748b' : '#334155')
        .attr('stroke-width', 1.4)
        .attr('stroke-dasharray', d.tokenTelemetryState === 'waiting' ? '2,3' : null)
        .attr('stroke-opacity', d.tokenTelemetryState === 'waiting' ? 0.65 : 0.8)
        .append('title').text(title);

      if (d.tokenTelemetryState !== 'waiting' && total > 0) {
        const promptLength = circumference * Math.min(prompt / total, 1);
        const completionLength = circumference * Math.min(completion / total, Math.max(1 - prompt / total, 0));
        if (promptLength > 0.5) {
          el.append('circle')
            .attr('class', 'work-telemetry-ring-prompt')
            .attr('r', ringR).attr('fill', 'none')
            .attr('stroke', '#22d3ee').attr('stroke-width', 2)
            .attr('stroke-dasharray', `${promptLength.toFixed(2)} ${(circumference - promptLength).toFixed(2)}`)
            .attr('transform', 'rotate(-90)')
            .append('title').text(title);
        }
        if (completionLength > 0.5) {
          el.append('circle')
            .attr('class', 'work-telemetry-ring-completion')
            .attr('r', ringR).attr('fill', 'none')
            .attr('stroke', '#a78bfa').attr('stroke-width', 2)
            .attr('stroke-dasharray', `${completionLength.toFixed(2)} ${(circumference - completionLength).toFixed(2)}`)
            .attr('stroke-dashoffset', (-promptLength).toFixed(2))
            .attr('transform', 'rotate(-90)')
            .append('title').text(title);
        }
      }

      // 작은 task/subagent의 미보고 칩을 전부 펼치면 중앙 계보가 텍스트로 덮인다.
      // provider는 현재 상태를 항상 명시하고, detail 노드는 실제 양수 usage가 있을 때만
      // 상시 칩을 보인다. 미보고 detail 노드는 링 + hover 상세로 확인한다.
      const showChip = d.nodeType === 'provider'
        || d.nodeType === 'subagent'
        || d.tokenTelemetryState !== 'waiting';
      if (!showChip) return;
      const primary = d.tokenTelemetryState === 'reported'
        ? `TOK ${formatCompactTokens(total)}`
        : d.tokenTelemetryState === 'recent'
          ? `TOK 최근 ${formatCompactTokens(total)}`
        : d.nodeType === 'subagent' && ['queued', 'starting'].includes(d.subagentStatus ?? '')
          ? 'TOK 대기'
          : 'TOK 측정 중';
      const secondary = d.tokenTelemetryState === 'waiting' && lastReported > 0
        ? `최근 ${formatCompactTokens(lastReported)}`
        : '';
      const chipWidth = Math.max(58, measureTelemetryText(primary, 9) + 16, secondary ? measureTelemetryText(secondary, 7.5) + 16 : 0);
      const chipHeight = secondary ? 28 : 20;
      const chipX = radius + 7;
      const chipY = -chipHeight / 2;
      const chipColor = d.tokenTelemetryState === 'reported' ? '#22d3ee'
        : d.tokenTelemetryState === 'recent' ? '#a78bfa' : '#fbbf24';
      const chip = el.append('g')
        .attr('class', `work-telemetry-chip is-${d.tokenTelemetryState}`)
        .attr('data-token-chip-label', primary);
      chip.append('rect')
        .attr('x', chipX).attr('y', chipY)
        .attr('width', chipWidth).attr('height', chipHeight)
        .attr('rx', 6)
        .attr('fill', '#090d18').attr('fill-opacity', 0.96)
        .attr('stroke', chipColor).attr('stroke-width', 1.2)
        .append('title').text(title);
      chip.append('circle')
        .attr('cx', chipX + 8).attr('cy', secondary ? -4 : 0)
        .attr('r', 2.2).attr('fill', chipColor);
      chip.append('text')
        .attr('class', 'work-telemetry-label')
        .attr('x', chipX + 14).attr('y', secondary ? -1 : 3.2)
        .attr('font-size', '9px').attr('font-weight', '800')
        .attr('fill', d.tokenTelemetryState === 'reported' ? '#a5f3fc'
          : d.tokenTelemetryState === 'recent' ? '#ddd6fe' : '#fde68a')
        .attr('font-family', "'JetBrains Mono', 'Noto Sans KR', monospace")
        .text(primary)
        .append('title').text(title);
      if (secondary) {
        chip.append('text')
          .attr('class', 'work-telemetry-last-reported')
          .attr('x', chipX + 14).attr('y', 9.5)
          .attr('font-size', '7.5px').attr('font-weight', '700')
          .attr('fill', '#94a3b8')
          .attr('font-family', "'JetBrains Mono', 'Noto Sans KR', monospace")
          .text(secondary)
          .append('title').text(title);
      }
    };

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
      el.append('circle').attr('class', 'node-body').attr('r', r)
        .attr('fill', '#0a0a18')
        .attr('stroke', c + (isDone ? '55' : 'cc'))
        .attr('stroke-width', isDone ? 0.5 : 1);
      renderTokenTelemetry(el, d, r);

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

    // CLI 서브에이전트: 태스크 원과 구분되는 육각형. 테두리/점은 실제 lifecycle 상태.
    subagentSel.each(function(d) {
      const el = d3.select(this);
      const rawStatus = d.subagentStatus ?? 'working';
      const active = rawStatus === 'starting' || rawStatus === 'working';
      const color = rawStatus === 'failed' ? '#EF5350'
        : rawStatus === 'completed' ? '#78909C'
        : rawStatus === 'cancelled' ? '#5a6472'
        : rawStatus === 'queued' ? '#64748b'
        : rawStatus === 'starting' ? '#FFB74D'
        : '#22d3ee';
      el.attr('opacity', active ? 1 : 0.55);
      if (active) {
        el.append('circle').attr('class', 'pulse-ring')
          .attr('r', SUBAGENT_NODE_R + 4).attr('fill', 'none')
          .attr('stroke', color).attr('stroke-width', 0.9);
      }
      el.append('path').attr('class', 'node-body')
        .attr('d', hexPath(SUBAGENT_NODE_R))
        .attr('fill', '#100b20')
        .attr('stroke', color)
        .attr('stroke-width', active ? 1.4 : 0.7);
      renderTokenTelemetry(el, d, SUBAGENT_NODE_R);
      el.append('circle').attr('r', 2.2)
        .attr('fill', color)
        .attr('opacity', active ? 1 : 0.65);
      el.append('text').attr('text-anchor', 'middle')
        .attr('dy', SUBAGENT_NODE_R + 12).attr('font-size', '9px')
        .attr('fill', color + 'cc').attr('font-family', "'JetBrains Mono', monospace")
        .text((d.label || 'subagent').slice(0, 14));
      el.append('text').attr('text-anchor', 'middle')
        .attr('dy', -SUBAGENT_NODE_R - 7).attr('font-size', '9px')
        .attr('fill', color + '99').attr('font-family', "'JetBrains Mono', monospace")
        .text(`${d.subagentSource === 'nco-task' ? 'NCO' : 'CLI'} · ${rawStatus}`);
      if (active && !existingMap.has(d.id)) {
        setTimeout(() => emitBurst(d.x ?? 0, d.y ?? 0, 10, color), 150);
      }
    });

    // ── v3: File 노드 — 미세 점 ─────────────────────────────────────
    fileSel.each(function(d) {
      d3.select(this).append('circle')
        .attr('class', 'node-body')
        .attr('r', FILE_NODE_R)
        .attr('fill', '#4CAF5099')
        .attr('stroke', '#4CAF5044').attr('stroke-width', 0.3);
    });

    // ── 팀 노드 — 라운드 사각형 + 워크플로우 5단계 스테이지 바 ──────────
    teamSel.each(function(d) {
      const el = d3.select(this);
      const c = d.teamColor || '#8b5cf6';
      const working = isEffectivelyWorking(d);
      const isSel = selectedId === d.id;
      const hw = TEAM_NODE_W / 2, hh = TEAM_NODE_H / 2;
      const isCollapsed = collapsedGroups.has(d.id);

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
      el.attr('filter', working ? 'url(#glow-working)' : null);
      // 본체
      el.append('rect')
        .attr('class', working ? 'node-body team-card-working node-working' : 'node-body')
        .attr('x', -hw).attr('y', -hh)
        .attr('width', TEAM_NODE_W).attr('height', TEAM_NODE_H)
        .attr('rx', 7)
        .attr('fill', '#0d0d20')
        .attr('stroke', working ? '#FFD54F' : c + '88')
        .attr('stroke-width', working ? 2.5 : 1.2);
      if (working) {
        el.append('text').attr('class', 'team-working-micro-label')
          .attr('text-anchor', 'middle')
          .attr('y', -hh - 8)
          .attr('font-size', '9px')
          .attr('font-weight', '700')
          .attr('fill', '#22d3ee')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text('▶ 작업중');
        el.append('text').attr('class', 'team-provider-micro-label')
          .attr('text-anchor', 'middle')
          .attr('y', TEAM_CARD_LAYOUT.providerY)
          .attr('font-size', '9px')
          .attr('fill', '#22d3ee')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(formatWorkingMemberLabel(d.workingMemberNames ?? []));
      }
      // 제목은 중앙 전용 슬롯만 사용한다. 좌측 접기/우측 상세 control은
      // interaction layer에서 별도 18×18 슬롯으로 렌더해 긴 팀명과 겹치지 않는다.
      const teamTitle = el.append('text').attr('text-anchor', 'middle')
        .attr('y', TEAM_CARD_LAYOUT.titleY).attr('font-size', '9px').attr('font-weight', '800')
        .attr('fill', c + 'ee').attr('font-family', "'JetBrains Mono', monospace")
        .attr('class', 'team-card-title')
        .text(truncateTeamLabel(d.label, 12));
      teamTitle.append('title').text(d.label);
      // 멤버 수
      el.append('text').attr('text-anchor', 'middle')
        .attr('y', TEAM_CARD_LAYOUT.membersY).attr('font-size', '9px')
        .attr('fill', '#8899aa99').attr('font-family', "'JetBrains Mono', monospace")
        .text(`👥 ${d.teamMembers?.length ?? 0} members`);
      renderGroupTokenTelemetry(el, d, TEAM_CARD_LAYOUT.tokenY, TEAM_NODE_W - 18);
      // 실제 실행 예약(⌛)과 업무보고 마감(📝)을 구분한다.
      const sched = scheduleInfo(d);
      if (sched) {
        el.append('text')
          .attr('class', 'team-schedule-label')
          .attr('x', -hw + 10).attr('y', TEAM_CARD_LAYOUT.scheduleY)
          .attr('text-anchor', 'start').attr('font-size', '9px')
          .attr('fill', '#FBBF2499').attr('font-family', "'JetBrains Mono', monospace")
          .text(`${sched.icon} ${sched.short}`)
          .append('title').text(sched.tooltip);
      }
      // 워크플로우 스테이지 바 (5칸: 토론→설계→구현→리뷰→검증)
      const segW = (TEAM_NODE_W - 14) / TEAM_STAGES.length;
      const segY = TEAM_CARD_LAYOUT.stageY;
      TEAM_STAGES.forEach((stage, si) => {
        const st = d.teamWorkflow?.[stage];
        // 색 규칙: 진행중=시안 > 실패만=적색 > 성공+실패 혼재=주황 > 성공=녹색
        const segColor = !st ? '#33415566'
          : st.running > 0 ? '#22d3ee'
          : st.failed > 0 && st.completed === 0 ? '#ef4444'
          : st.failed > 0 && st.completed > 0 ? '#FFB74D'
          : st.completed > 0 ? '#4CAF50'
          : (st.skipped ?? 0) > 0 ? '#94a3b8'
          : '#33415588';
        const segX = -hw + 7 + si * segW;
        const seg = el.append('rect')
          .attr('class', st && st.running > 0 ? 'team-stage-working' : null)
          .attr('x', segX).attr('y', segY)
          .attr('width', segW - 2).attr('height', 5)
          .attr('rx', 1.5)
          .attr('fill', segColor)
          .attr('opacity', st && st.running > 0 ? 1 : 0.75);
        seg.append('title').text(
          `${TEAM_STAGE_LABEL[stage]} · 진행 ${st?.running ?? 0} · 완료 ${st?.completed ?? 0} · 실패 ${st?.failed ?? 0} · 대기 ${st?.pending ?? 0} · 스킵 ${st?.skipped ?? 0}`,
        );
        // 단계 라벨
        el.append('text')
          .attr('class', 'team-stage-label')
          .attr('x', segX + (segW - 2) / 2).attr('y', TEAM_CARD_LAYOUT.stageLabelY)
          .attr('text-anchor', 'middle').attr('font-size', '9px')
          .attr('fill', st && (st.running + st.completed + st.failed + st.pending + (st.skipped ?? 0)) > 0 ? segColor : '#556')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(TEAM_STAGE_LABEL[stage]);
      });
      // 점수 배지
      const scoreData = teamScores[d.id] || teamScores[d.id.replace(/^team:/, '')];
      if (scoreData && typeof scoreData.score === 'number') {
        const { score, grade } = scoreData;
        const scoreTitle = `팀 운영 품질점수 ${score}점(${grade}) · 완료율 ${scoreData.completion}% × 90% + 표본량 × 10% · ${scoreData.sample ?? 'all'} 표본 n=${scoreData.n ?? 0}`;
        const isWarning = score < 90;
        const gradeColor = grade === 'S' ? '#7C4DFF' :
                           grade === 'A' ? '#4CAF50' :
                           grade === 'B' ? '#29B6F6' :
                           grade === 'C' ? '#FFB74D' :
                           grade === 'D' ? '#F57C00' :
                           grade === 'F' ? '#EF5350' : '#8899aa';
        const badgeX = hw - 10;
        const badgeY = -hh - 4;

        if (isWarning) {
          el.append('rect').attr('class', 'pulse-ring error-blink-anim')
            .attr('x', badgeX - 12).attr('y', badgeY - 5)
            .attr('width', 24).attr('height', 10)
            .attr('rx', 3).attr('fill', 'none')
            .attr('stroke', '#EF5350').attr('stroke-width', 1.5);
        }

        el.append('rect')
          .attr('x', badgeX - 12).attr('y', badgeY - 5)
          .attr('width', 24).attr('height', 10)
          .attr('rx', 3)
          .attr('fill', '#0d0d20')
          .attr('stroke', isWarning ? '#EF5350' : gradeColor)
          .attr('stroke-width', 1)
          .append('title').text(scoreTitle);

        el.append('text').attr('text-anchor', 'middle')
          .attr('x', badgeX).attr('y', badgeY + 2.5)
          .attr('font-size', '5.5px').attr('font-weight', '700')
          .attr('fill', gradeColor).attr('font-family', "'JetBrains Mono', monospace")
          .text(`${grade} ${score}`)
          .append('title').text(scoreTitle);
      } else if (d.isActive === false) {
        const badgeX = hw - 12;
        const badgeY = -hh - 4;
        el.append('rect')
          .attr('x', badgeX - 13).attr('y', badgeY - 5)
          .attr('width', 26).attr('height', 10)
          .attr('rx', 3).attr('fill', '#151522')
          .attr('stroke', '#667085').attr('stroke-width', 0.8)
          .append('title').text('비활성 팀은 운영 품질점수 집계 대상이 아닙니다.');
        el.append('text').attr('text-anchor', 'middle')
          .attr('x', badgeX).attr('y', badgeY + 2.5)
          .attr('font-size', '5px').attr('font-weight', '700')
          .attr('fill', '#8a94a6').attr('font-family', "'JetBrains Mono', monospace")
          .text('비활성');
      }
      // 진행 중 태스크 (하단 외부)
      if (d.currentTask) {
        const t = d.currentTask.trim().replace(/\s+/g, ' ');
        el.append('text').attr('class', 'task-text')
          .attr('text-anchor', 'middle').attr('y', hh + 9)
          .attr('font-size', '9px').attr('fill', '#22d3ee99')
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
      const working = isEffectivelyWorking(d);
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
      el.attr('filter', working ? 'url(#glow-working)' : null);
      // working 시 시안 펄스 링 — 회사 단위 작업을 확실하게 표시
      if (working) {
        el.append('circle').attr('class', 'pulse-ring')
          .attr('r', ORG_NODE_R + 7).attr('fill', 'none')
          .attr('stroke', STATUS_COLOR.working).attr('stroke-width', 2);
      }
      el.append('circle').attr('class', 'node-body')
        .classed('node-working', working)
        .attr('r', ORG_NODE_R)
        .attr('fill', '#100a24')
        .attr('stroke', working ? STATUS_COLOR.working : c + 'aa').attr('stroke-width', working ? 3 : 1.6);
      // working 시 상단 "▶ N팀 작업중" 배지
      if (working) {
        el.append('text').attr('class', 'org-working-label')
          .attr('text-anchor', 'middle')
          .attr('y', -ORG_NODE_R - 8)
          .attr('font-size', '9px').attr('font-weight', '700')
          .attr('fill', STATUS_COLOR.working)
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(`▶ ${d.workingCount ?? 0}팀 작업중`);
      }
      // 회사명
      el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('dy', -7).attr('font-size', '9px').attr('font-weight', '800')
        .attr('fill', c + 'ee').attr('font-family', "'JetBrains Mono', monospace")
        .text(d.label.length > 10 ? d.label.slice(0, 9) + '…' : d.label);
      // 팀 수 뱃지
      el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('dy', 7).attr('font-size', '9px')
        .attr('fill', '#8899aacc').attr('font-family', "'JetBrains Mono', monospace")
        .text(`${d.teamCount ?? 0} teams`);
      renderGroupTokenTelemetry(el, d, ORG_NODE_R + 13, 112);
      // 회사 점수 = 활성 직속 팀 점수의 산술평균. 팀 점수와 같은 API
      // 스냅샷을 함께 폴링해 회사/팀 배지의 시점이 어긋나지 않게 한다.
      const organizationScore = organizationScores[d.id] || organizationScores[d.id.replace(/^org:/, '')];
      if (organizationScore && typeof organizationScore.score === 'number') {
        const gradeColor = organizationScore.grade === 'S' ? '#7C4DFF'
          : organizationScore.grade === 'A' ? '#4CAF50'
          : organizationScore.grade === 'B' ? '#29B6F6'
          : organizationScore.grade === 'C' ? '#FFB74D'
          : organizationScore.grade === 'D' ? '#F57C00'
          : '#EF5350';
        const title = `회사 점수 ${organizationScore.score}점(${organizationScore.grade}) · 활성 직속 팀 ${organizationScore.teams}개 점수의 산술평균`;
        el.append('rect')
          .attr('x', ORG_NODE_R - 13).attr('y', -ORG_NODE_R - 8)
          .attr('width', 27).attr('height', 10).attr('rx', 3)
          .attr('fill', '#0d0d20').attr('stroke', gradeColor).attr('stroke-width', 1)
          .append('title').text(title);
        el.append('text').attr('text-anchor', 'middle')
          .attr('x', ORG_NODE_R + 0.5).attr('y', -ORG_NODE_R - 0.5)
          .attr('font-size', '5.5px').attr('font-weight', '700')
          .attr('fill', gradeColor).attr('font-family', "'JetBrains Mono', monospace")
          .text(`${organizationScore.grade} ${organizationScore.score}`)
          .append('title').text(title);
      } else if (d.isActive === false) {
        el.append('text').attr('text-anchor', 'middle')
          .attr('y', -ORG_NODE_R - 7).attr('font-size', '5px')
          .attr('fill', '#8a94a6').attr('font-family', "'JetBrains Mono', monospace")
          .text('비활성 회사');
      }
      // 실제 실행 예약(⌛)과 업무보고 마감(📝)을 구분한다.
      const sched = scheduleInfo(d);
      if (sched) {
        el.append('text').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('class', 'org-schedule-label')
          .attr('y', ORG_NODE_R + 31).attr('font-size', '9px')
          .attr('fill', '#FBBF24').attr('font-family', "'JetBrains Mono', monospace")
          .attr('cursor', 'help').style('pointer-events', 'auto')
          .text(`${sched.icon} ${sched.short}`)
          .append('title').text(sched.tooltip);
      }
      // 신규 등장 버스트
      if (!existingMap.has(d.id)) {
        setTimeout(() => emitBurst(d.x ?? 0, d.y ?? 0, 16, c), 150);
      }
    });

    groupBadgeSel.each(function(d) {
      const el = d3.select(this);
      const c = d.teamColor || '#5c6bc0';
      const isSel = selectedId === d.id;
      const hasError = (d.errorCount ?? 0) > 0;
      const hasWorking = (d.workingCount ?? 0) > 0;
      const memberUnit = d.groupKind === 'org' ? '팀' : '노드';
      const isCompactOrganization = d.groupKind === 'org';
      const compactLabel = isCompactOrganization ? truncateTeamLabel(d.label, 16) : d.label;
      const badgeText = `${isCompactOrganization ? '▸' : '▶'} ${compactLabel} ·${d.memberCount ?? 0}${memberUnit}${isCompactOrganization ? '' : getGroupStatusSuffix({
        memberCount: d.memberCount ?? 0,
        workingCount: d.workingCount ?? 0,
        idleCount: d.idleCount ?? 0,
        errorCount: d.errorCount ?? 0,
        hasWorking,
        hasError,
      })}`;
      const secondaryText = hasWorking
        ? `작업중 ${d.workingCount ?? 0}${memberUnit}`
        : `대기 ${d.idleCount ?? 0}${memberUnit}`;
      const secondaryColor = hasWorking ? STATUS_COLOR.working : '#8899aa99';
      // 에러여도 body 전체를 빨강으로 칠하지 않는다 — 에러 비중은 비례 링이 표시. body는 파랑.
      const strokeColor = hasError ? '#3b82f6' : hasWorking ? STATUS_COLOR.working : c;
      const hasQualityScore = d.groupKind === 'org' && !!d.qualityGrade && Number.isFinite(d.score);
      if (hasQualityScore) {
        el.attr('data-quality-score', d.score).attr('data-quality-grade', d.qualityGrade ?? '');
      }

      if (isSel) {
        el.append('circle').attr('class', 'select-ring')
          .attr('r', HOST_NODE_R + 6).attr('fill', 'none')
          .attr('stroke', SELECT_COLOR).attr('stroke-width', 2)
          .attr('stroke-opacity', 0.8).attr('filter', 'url(#glow-strong)');
      }

      if (hasWorking && !hasError) {
        el.append('circle').attr('class', 'group-badge-pulse pulse-ring')
          .attr('r', HOST_NODE_R + 7)
          .attr('fill', 'none')
          .attr('stroke', STATUS_COLOR.working)
          .attr('stroke-width', 1.2);
      }

      {
        // 비례 링 상시화(2026-07-12 claude-2): 기존엔 hasError일 때만 그려 '에러 없는 host(snt/subnote)는
        // 단일 링, kangnote만 이중 링'으로 보이는 비대칭 발생(사용자 지적). 모든 host가 프로바이더
        // 상태 비율 링을 상시 표시한다 — 빨강=에러, 시안=작업중, 파랑=정상(대기) 비율.
        const ringR = HOST_NODE_R + 4;
        const circ = 2 * Math.PI * ringR;
        const total = Math.max(
          d.memberCount ?? 0,
          (d.errorCount ?? 0) + (d.workingCount ?? 0) + (d.idleCount ?? 0),
          1,
        );
        const errFrac = Math.min((d.errorCount ?? 0) / total, 1);
        const workFrac = Math.min((d.workingCount ?? 0) / total, Math.max(1 - errFrac, 0));
        const redLen = circ * errFrac;
        const cyanLen = circ * workFrac;
        // 파랑 베이스 링(정상/대기 비율)
        el.append('circle').attr('class', 'group-badge-ring')
          .attr('r', ringR).attr('fill', 'none')
          .attr('stroke', '#3b82f6').attr('stroke-width', 2).attr('stroke-opacity', hasError ? 0.7 : 0.55);
        // 시안 작업중 비율 아크(에러 아크 다음 위치에서 시작)
        if (cyanLen > 0.5) {
          el.append('circle').attr('class', 'group-badge-ring-working')
            .attr('r', ringR).attr('fill', 'none')
            .attr('stroke', STATUS_COLOR.working).attr('stroke-width', 2.5)
            .attr('stroke-dasharray', `${cyanLen.toFixed(2)} ${(circ - cyanLen).toFixed(2)}`)
            .attr('stroke-dashoffset', (-redLen).toFixed(2))
            .attr('transform', 'rotate(-90)');
        }
        // 빨강 에러 비율 아크(12시 시작, 시계방향)
        if (redLen > 0.5) {
          el.append('circle').attr('class', 'group-badge-ring-error')
            .attr('r', ringR).attr('fill', 'none')
            .attr('stroke', STATUS_COLOR.error).attr('stroke-width', 2.5)
            .attr('stroke-dasharray', `${redLen.toFixed(2)} ${(circ - redLen).toFixed(2)}`)
            .attr('transform', 'rotate(-90)');
        }
      }

      el.append('circle').attr('class', 'node-body')
        .attr('r', HOST_NODE_R)
        .attr('fill', c)
        .attr('fill-opacity', 0.15)
        .attr('stroke', strokeColor)
        .attr('stroke-width', hasError ? 2.5 : hasWorking ? 2.2 : 1.5)
        .classed('node-working', hasWorking && !hasError)
        .classed('node-error', false); // body 전체 빨강 blink 금지 — 비례 링이 에러 표시

      el.append('text')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'middle')
        .attr('dy', -2)
        .attr('font-size', isCompactOrganization ? '7.5px' : '9px')
        .attr('fill', c)
        .attr('font-family', "'JetBrains Mono', monospace")
        .attr('class', 'group-badge-toggle')
        .text(badgeText);

      el.append('text')
        .attr('text-anchor', 'middle')
        .attr('y', HOST_NODE_R + 11)
        .attr('font-size', '9px')
        .attr('fill', secondaryColor)
        .attr('font-family', "'JetBrains Mono', monospace")
        .attr('class', 'group-badge-subtext')
        .text(secondaryText);

      if (isCompactOrganization) {
        renderGroupTokenTelemetry(el, d, HOST_NODE_R + 27, 112);
      }

      if (hasQualityScore) {
        const grade = d.qualityGrade ?? '—';
        const gradeColor = qualityGradeColor(grade);
        const sealX = HOST_NODE_R - 1;
        const sealY = -HOST_NODE_R + 2;
        const title = `회사 운영 품질점수 ${d.score}점(${grade}) · 활성 직속 팀 ${d.qualitySampleSize ?? 0}개 평균 · source=/api/org/scores`;
        el.append('rect')
          .attr('class', 'group-quality-seal')
          .attr('x', sealX - 17).attr('y', sealY - 6)
          .attr('width', 34).attr('height', 12).attr('rx', 6)
          .attr('fill', '#0b0d18')
          .attr('stroke', gradeColor).attr('stroke-width', 1.4)
          .append('title').text(title);
        el.append('text')
          .attr('class', 'group-quality-grade')
          .attr('x', sealX).attr('y', sealY + 2.2)
          .attr('text-anchor', 'middle')
          .attr('font-size', '6.2px').attr('font-weight', '800')
          .attr('fill', gradeColor).attr('font-family', "'JetBrains Mono', monospace")
          .text(`${grade} ${d.score}`)
          .append('title').text(title);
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
      renderTokenTelemetry(el, d, nodeR);

      // 리밋 마커: gate.available===false인데 error(빨강)로 안 잡히는 프로바이더(idle-but-gated)에
      // 앰버 점선 링 — statusline ⛔와 동일 집합. error 노드는 이미 빨강이라 중복 표시 안 함.
      if (d.limited && d.status !== 'error') {
        el.append('circle').attr('class', 'limited-ring')
          .attr('r', nodeR + 2).attr('fill', 'none')
          .attr('stroke', '#FFA726').attr('stroke-width', 1.2)
          .attr('stroke-dasharray', '2,2').attr('stroke-opacity', 0.85);
      }
      // 리밋 해제 카운트다운 배지는 update effect에서 그린다 (agents 폴링마다 남은 시간 갱신 필요)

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
      if (d.status === 'working' && d.workingTeamLabel) {
        el.append('text').attr('class', 'provider-team-micro-label')
          .attr('text-anchor', 'middle')
          .attr('dy', nodeR + (isMirror ? 18 : 28))
          .attr('font-size', '4.5px')
          .attr('fill', '#22d3ee')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(`→ ${d.workingTeamLabel}`);
      }
    });

    // SVG는 DOM 순서가 곧 z-order다. 뒤에 생성된 회사/서브에이전트가 provider 토큰
    // 칩을 덮지 않도록, 상시 칩이 있는 핵심 노드만 최상단으로 올린다.
    nodeSel.filter(d => !!d.tokenTelemetryState
      && (d.nodeType === 'provider' || d.tokenTelemetryState === 'reported')).raise();

    // Interaction geometry is intentionally smaller than each rendered label.
    // SVG text/foreignObject bounding boxes used to intercept pointerdown for a
    // different node, and later team/task groups could fully cover nodes below.
    // Only the compact body hit target receives generic select/drag events.
    nodeSel.selectAll<SVGElement, unknown>('*').style('pointer-events', 'none');
    // Preserve deliberate score/schedule/stage tooltips. These elements live
    // inside the compact body and still bubble pointerdown to the parent drag.
    nodeSel.selectAll<SVGElement, unknown>('*')
      .filter(function() {
        if (this.closest('.work-telemetry-chip, .group-token-telemetry')) return false;
        return this.getAttribute('cursor') === 'help'
          || (!this.classList.contains('team-card-title') && !!this.querySelector(':scope > title'));
      })
      .classed('node-tooltip-target', true)
      .style('pointer-events', 'all');
    const nodeInteractionRadius = (node: SimNode) => {
      if (node.nodeType === 'org') return ORG_NODE_R;
      if (node.nodeType === 'group-badge') return HOST_NODE_R;
      if (node.nodeType === 'provider') return Math.max(8, node.id.startsWith('mirror:') ? NODE_R * 0.7 : NODE_R);
      if (node.nodeType === 'session') {
        return node.id.startsWith('fleet:') || node.id.startsWith('host:') ? HOST_NODE_R : SESSION_NODE_R;
      }
      if (node.nodeType === 'nco-session') return SESSION_NODE_R;
      if (node.nodeType === 'subagent') return SUBAGENT_NODE_R;
      if (node.nodeType === 'task') return node.label.startsWith('📁') ? 10 : TASK_NODE_R;
      return Math.max(FILE_NODE_R, 7);
    };
    const nodeInteractionArea = (node: SimNode) => node.nodeType === 'team'
      ? TEAM_NODE_W * TEAM_NODE_H
      : Math.PI * nodeInteractionRadius(node) ** 2;

    nodeSel.each(function(node) {
      const el = d3.select(this);
      if (node.nodeType === 'team') {
        el.insert('rect', ':first-child')
          .attr('class', 'node-hit-target')
          .attr('x', -TEAM_NODE_W / 2).attr('y', -TEAM_NODE_H / 2)
          .attr('width', TEAM_NODE_W).attr('height', TEAM_NODE_H)
          .attr('rx', 7).attr('fill', 'transparent')
          .style('pointer-events', 'all');
        const collapseTeam = (event: Event) => {
          event.preventDefault();
          event.stopPropagation();
          toggleGroupCollapse(node.id);
        };
        const openTeamDetail = (event: Event) => {
          event.preventDefault();
          event.stopPropagation();
          detailOpenerRef.current = event.currentTarget as SVGElement;
          clearHoverClose();
          setHoverId(null);
          setExpandedDetailId(node.id);
        };
        const handleControlKey = (action: (event: Event) => void) => (event: KeyboardEvent) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          action(event);
        };

        const collapseButton = el.append('g')
          .attr('class', 'team-card-control team-collapse-control')
          .attr('role', 'switch')
          .attr('aria-checked', collapsedGroups.has(node.id) ? 'false' : 'true')
          .attr('aria-label', `${node.label} 하위 노드 표시`)
          .attr('tabindex', 0)
          .attr('transform', `translate(${-TEAM_NODE_W / 2 + 5}, ${-TEAM_NODE_H / 2 + 5})`)
          .on('pointerdown', event => {
            event.preventDefault();
            event.stopPropagation();
          })
          .on('keydown', handleControlKey(collapseTeam));
        collapseButton.append('rect')
          .attr('class', 'node-collapse-hit-target team-card-control-hit')
          .attr('x', -5).attr('y', -5)
          .attr('width', 28).attr('height', 28).attr('rx', 7)
          .attr('fill', 'transparent')
          .attr('cursor', 'pointer')
          .style('pointer-events', 'all')
          .on('click', collapseTeam);
        collapseButton.append('rect')
          .attr('class', 'team-card-control-surface')
          .attr('width', 18).attr('height', 18).attr('rx', 4)
          .attr('fill', '#12162a')
          .attr('stroke', `${node.teamColor || '#8b5cf6'}99`)
          .attr('stroke-width', 0.8);
        collapseButton.append('text')
          .attr('x', 9).attr('y', 12.5)
          .attr('text-anchor', 'middle')
          .attr('font-size', '7px').attr('font-weight', '700')
          .attr('fill', node.teamColor || '#a78bfa')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(collapsedGroups.has(node.id) ? '▶' : '▼');
        collapseButton.append('title').text(collapsedGroups.has(node.id) ? '팀 펼치기' : '팀 접기');

        const detailButton = el.append('g')
          .attr('class', 'team-card-control team-detail-control')
          .attr('role', 'button')
          .attr('aria-label', `${node.label} 전체 작업 보기`)
          .attr('tabindex', 0)
          .attr('transform', `translate(${TEAM_NODE_W / 2 - 23}, ${-TEAM_NODE_H / 2 + 5})`)
          .attr('cursor', 'pointer')
          .on('pointerdown', event => {
            event.preventDefault();
            event.stopPropagation();
          })
          .on('keydown', handleControlKey(openTeamDetail));
        detailButton.append('rect')
          .attr('class', 'team-detail-hit-target team-card-control-hit')
          .attr('data-open-team-detail', node.id)
          .attr('x', -5).attr('y', -5)
          .attr('width', 28).attr('height', 28).attr('rx', 7)
          .attr('fill', 'transparent')
          .attr('cursor', 'pointer')
          .style('pointer-events', 'all')
          .on('click', openTeamDetail);
        detailButton.append('rect')
          .attr('class', 'team-card-control-surface')
          .attr('width', 18).attr('height', 18).attr('rx', 4)
          .attr('fill', '#101b31')
          .attr('stroke', '#67e8f9')
          .attr('stroke-width', 0.8);
        detailButton.append('text')
          .attr('x', 9).attr('y', 12.5)
          .attr('text-anchor', 'middle')
          .attr('font-size', '8px').attr('font-weight', '700')
          .attr('fill', '#67e8f9')
          .attr('font-family', "'JetBrains Mono', monospace")
          .text('↗');
        detailButton.append('title').text('전체 작업 보기');
        return;
      }
      el.insert('circle', ':first-child')
        .attr('class', 'node-hit-target')
        .attr('r', nodeInteractionRadius(node))
        .attr('fill', 'transparent')
        .style('pointer-events', 'all');
      if (node.nodeType === 'group-badge' && node.groupKey) {
        el.append('rect')
          .attr('class', 'node-collapse-hit-target')
          .attr('x', -20).attr('y', -9)
          .attr('width', 40).attr('height', 14).attr('rx', 3)
          .attr('fill', 'transparent').attr('cursor', 'pointer')
          .style('pointer-events', 'all')
          .on('click', event => {
            event.preventDefault();
            event.stopPropagation();
            toggleGroupCollapse(node.groupKey!, { x: node.x ?? 0, y: node.y ?? 0 });
          });
      }
    });
    // Large cards/circles paint first; compact task/file/session targets remain
    // reachable when force settling temporarily overlaps their bounding boxes.
    nodeSel.sort((a, b) => nodeInteractionArea(b) - nodeInteractionArea(a) || a.id.localeCompare(b.id));

    // Dense snapshots can still put several legitimate bodies over the same
    // pixels before collision settling completes. Pointer movement bubbles to
    // the SVG even when a different node is currently on top. Raise the body
    // whose own geometry is closest to the pointer, so its following pointerdown
    // starts the intended drag. This is synchronous and does not touch physics.
    let pointerRaisedNodeId: string | null = null;
    svg.on('pointermove.node-hit-order', event => {
      if (dragLeader.active) return;
      const graphNode = g.node();
      if (!graphNode) return;
      const [pointerX, pointerY] = d3.pointer(event, graphNode);
      let bestElement: SVGGElement | null = null;
      let bestNodeId: string | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      nodeSel.each(function(node) {
        const dx = pointerX - (Number.isFinite(node.x) ? node.x! : 0);
        const dy = pointerY - (Number.isFinite(node.y) ? node.y! : 0);
        let score: number;
        if (node.nodeType === 'team') {
          const nx = Math.abs(dx) / (TEAM_NODE_W / 2);
          const ny = Math.abs(dy) / (TEAM_NODE_H / 2);
          if (nx > 1 || ny > 1) return;
          score = nx * nx + ny * ny;
        } else {
          const radius = nodeInteractionRadius(node);
          score = (dx * dx + dy * dy) / (radius * radius);
          if (score > 1) return;
        }
        if (score >= bestScore) return;
        bestScore = score;
        bestElement = this;
        bestNodeId = node.id;
      });
      if (!bestElement || bestNodeId === pointerRaisedNodeId) return;
      d3.select(bestElement).raise();
      pointerRaisedNodeId = bestNodeId;
    });

    // 호버 시 확대 (부드러운 스케일)
    providerSel
      .on('mouseover.hover', function(_event, d) {
        if (dragLeader.active) return;
        d3.select(this).transition().duration(150)
          .attr('transform', `translate(${(d as SimNode).x ?? 0},${(d as SimNode).y ?? 0}) scale(1.3)`);
      })
      .on('mouseout.hover', function(_event, d) {
        if (dragLeader.active) return;
        d3.select(this).transition().duration(150)
          .attr('transform', `translate(${(d as SimNode).x ?? 0},${(d as SimNode).y ?? 0})`);
      });

    // ── 세션 사용중 프로바이더 미니 배지 (B안 시각 보완) ─────────────
    // data.type==='session-use' 엣지(source=session:<이름>, target=<프로바이더id>)를
    // 세션 노드 우하단의 로고 미니 아이콘으로 표시한다. sim 노드가 아닌 순수 렌더
    // 장식이라 물리에 영향이 없고, tick에서 세션 위치를 따라 이동한다.
    interface SessionUseBadgeDatum {
      key: string;
      sessionId: string;
      logo: string | null;
      fallback: string;
      index: number;
    }
    const sessionUseBySession = new Map<string, string[]>();
    edges.forEach(e => {
      const isSessionUse = (e.data?.type as string | undefined) === 'session-use' || e.id.startsWith('e-sess-use:');
      if (!isSessionUse) return;
      const list = sessionUseBySession.get(e.source) ?? [];
      if (!list.includes(e.target)) list.push(e.target);
      sessionUseBySession.set(e.source, list);
    });
    const sessionUseBadges: SessionUseBadgeDatum[] = [];
    sessionUseBySession.forEach((providerIds, sessionId) => {
      const sessNode = nodeById.get(sessionId);
      if (!sessNode || (sessNode.nodeType !== 'session' && sessNode.nodeType !== 'nco-session')) return;
      providerIds.forEach((pid, i) => {
        const baseId = pid.startsWith('fleet:') ? pid.split(':').pop()! : pid.replace(/^provider:/, '');
        sessionUseBadges.push({
          key: `${sessionId}::${pid}`,
          sessionId,
          logo: PROVIDER_LOGO[baseId] ?? null,
          fallback: baseId.slice(0, 2).toUpperCase(),
          index: i,
        });
      });
    });
    // 세션 반경 바깥 우하단(약 13px)에 첫 배지, 여러 개면 가로로 나란히
    const SESS_USE_BADGE_DX = 16;
    const SESS_USE_BADGE_DY = 16;
    const SESS_USE_BADGE_STEP = 12; // 지름 11px + 간격 1px
    const sessionUseBadgeSel = g.append('g').attr('class', 'session-use-badges')
      .attr('pointer-events', 'none')
      .selectAll<SVGGElement, SessionUseBadgeDatum>('g.session-use-badge')
      .data(sessionUseBadges, d => d.key)
      .join(enter => {
        const el = enter.append('g').attr('class', 'session-use-badge');
        el.append('circle')
          .attr('r', 5.5)
          .attr('fill', '#0d1520')
          .attr('stroke', '#29B6F655')
          .attr('stroke-width', 0.8);
        el.each(function (d) {
          const badge = d3.select(this);
          if (d.logo) {
            badge.append('image')
              .attr('href', d.logo)
              .attr('width', 9).attr('height', 9)
              .attr('x', -4.5).attr('y', -4.5)
              .style('filter', 'invert(1) opacity(0.85)');
          } else {
            badge.append('text')
              .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
              .attr('font-size', '5px').attr('font-weight', '700')
              .attr('fill', '#9fc3dd').attr('font-family', "'JetBrains Mono', monospace")
              .text(d.fallback);
          }
        });
        return el;
      });
    const updateSessionUseBadges = (movingNodeIds?: Set<string>) => {
      const selection = movingNodeIds
        ? sessionUseBadgeSel.filter(d => movingNodeIds.has(d.sessionId))
        : sessionUseBadgeSel;
      selection.attr('transform', d => {
        const sess = nodeById.get(d.sessionId);
        const sx = sess && Number.isFinite(sess.x) ? sess.x! : 0;
        const sy = sess && Number.isFinite(sess.y) ? sess.y! : 0;
        return `translate(${sx + SESS_USE_BADGE_DX + d.index * SESS_USE_BADGE_STEP},${sy + SESS_USE_BADGE_DY})`;
      });
    };
    updateSessionUseBadges();

    // ── tick ────────────────────────────────────────────────────
    const overlayFrameBudget = { lastOverlayAt: Number.NEGATIVE_INFINITY };
    const dragOverlayMinIntervalMs = getDragOverlayMinIntervalMs(
      filteredSimNodes.length,
      simLinks.length,
    );
    let forceOverlayFrame = false;
    sim.on('tick', () => {
      // 엣지 path: task/file은 커브, 나머지는 직선. drag 중 즉시 호출하는 렌더러와
      // 동일한 함수를 써 두 경로가 서로 다른 좌표를 그리지 않게 한다.
      if (dragLeader.active) {
        // Followers are known up front, but the restarted simulation can also move
        // unrelated nodes through collision/charge/boundary forces. Compare the
        // simulation coordinates with the last painted coordinates each tick so
        // no physically moving node appears frozen on screen.
        collectMovedGraphNodeIds(
          filteredSimNodes,
          dragRenderedNodePositions,
          dragFrameMovedNodeIds,
        );
      }
      const activeLinkSelection = dragLeader.active
        ? linkSel.filter(link => linkTouchesNodeIds(link, dragFrameMovedNodeIds))
        : linkSel;
      const activeNodeSelection = dragLeader.active
        ? nodeSel.filter(node => dragFrameMovedNodeIds.has(node.id))
        : nodeSel;
      const activeSessionLabelSelection = dragLeader.active
        ? sessionUseLabelSel.filter(link => linkTouchesNodeIds(link, dragFrameMovedNodeIds))
        : sessionUseLabelSel;
      activeLinkSelection.attr('d', renderLinkPath);
      activeSessionLabelSelection
        .attr('x', d => (((d.source as SimNode).x ?? 0) + ((d.target as SimNode).x ?? 0)) / 2)
        .attr('y', d => ((((d.source as SimNode).y ?? 0) + ((d.target as SimNode).y ?? 0)) / 2) - 6);
      activeNodeSelection.attr('transform', d => {
        const x = Number.isFinite(d.x) ? d.x! : 0;
        const y = Number.isFinite(d.y) ? d.y! : 0;
        if (dragLeader.active) dragRenderedNodePositions.set(d.id, { x, y });
        return `translate(${x},${y})`;
      });
      updateSessionUseBadges(dragLeader.active ? dragFrameMovedNodeIds : undefined);

      // Hull membership, bounding boxes, and remote-host synapse joins are the
      // dominant DOM/array cost. During drag they run at <=12.5Hz; ordinary
      // settling frames remain exact. Drag end sets forceOverlayFrame so the
      // final geometry is never left at the throttled intermediate position.
      const overlayNow = performance.now();
      const renderOverlay = consumeOverlayFrame(
        overlayFrameBudget,
        overlayNow,
        dragLeader.active,
        forceOverlayFrame,
        dragOverlayMinIntervalMs,
      );
      forceOverlayFrame = false;
      if (!renderOverlay) return;

      // 디바이스 그룹 헐 업데이트
      // 세션(session/nco-session)은 host 헐(경계)에도 포함하지 않는다 — 항상 개별 노드로 표시.
      const isSessionNode = (n: SimNode) => n.nodeType === 'session' || n.nodeType === 'nco-session';
      const hostGroups = new Map<string, SimNode[]>();
      allSimNodes.forEach(n => {
        if (!n.host || isSessionNode(n)) return;
        const key = n.host.toLowerCase();
        if (!hostGroups.has(key)) hostGroups.set(key, []);
        hostGroups.get(key)!.push(n);
      });
      const visibleHullNodes = sim.nodes().filter(n => n.nodeType !== 'group-badge');
      const visibleHostGroups = new Map<string, SimNode[]>();
      visibleHullNodes.forEach(n => {
        if (!n.host || isSessionNode(n)) return;
        const key = n.host.toLowerCase();
        if (!visibleHostGroups.has(key)) visibleHostGroups.set(key, []);
        visibleHostGroups.get(key)!.push(n);
      });
      const orgGroups = new Map<string, SimNode[]>();
      const simNodeById = new Map(allSimNodes.map(n => [n.id, n]));
      allSimNodes.forEach(n => {
        if (n.nodeType === 'org') {
          orgGroups.set(n.id, [n]);
          return;
        }
        if (n.nodeType === 'team' && n.orgId) {
          const orgKey = getOrgGroupKey(n.orgId);
          const current = orgGroups.get(orgKey) ?? [];
          current.push(n);
          orgGroups.set(orgKey, current);
          return;
        }
        const parentTeams = parentTeamsForNode(n.id);
        parentTeams.forEach(teamId => {
          const teamNode = simNodeById.get(teamId);
          const orgId = teamNode?.orgId;
          if (!orgId) return;
          const orgKey = getOrgGroupKey(orgId);
          const current = orgGroups.get(orgKey) ?? [];
          if (!current.some(node => node.id === n.id)) current.push(n);
          orgGroups.set(orgKey, current);
        });
      });
      const visibleOrgGroups = new Map<string, SimNode[]>();
      visibleHullNodes.forEach(n => {
        if (n.nodeType === 'org') {
          visibleOrgGroups.set(n.id, [n]);
          return;
        }
        if (n.nodeType === 'team' && n.orgId) {
          const orgKey = getOrgGroupKey(n.orgId);
          const current = visibleOrgGroups.get(orgKey) ?? [];
          current.push(n);
          visibleOrgGroups.set(orgKey, current);
          return;
        }
        const parentTeams = parentTeamsForNode(n.id);
        parentTeams.forEach(teamId => {
          const teamNode = simNodeById.get(teamId);
          const orgId = teamNode?.orgId;
          if (!orgId) return;
          const orgKey = getOrgGroupKey(orgId);
          const current = visibleOrgGroups.get(orgKey) ?? [];
          if (!current.some(node => node.id === n.id)) current.push(n);
          visibleOrgGroups.set(orgKey, current);
        });
      });
      // IS-연결 호스트 Set — isMessages 변경 시 useEffect에서 갱신됨 (tick마다 재계산 불필요)
      const isConnectedHosts = isConnectedHostsRef.current;

      // v3.1: 연한 반투명 배경 원 + 호스트 라벨 + cross-PC 연결선
      const validHullKeys = [...hostGroups.keys()].filter(k => k && k !== 'nco' && k !== 'cli');
      const hullCentroids = new Map<string, { x: number; y: number }>();
      const hullData: HullDatum[] = [];

      hostGroups.forEach((groupNodes, hostName) => {
        if (groupNodes.length < 1 || hostName === 'nco' || hostName === 'cli') return;
        const groupKey = getHostGroupKey(hostName);
        const isCollapsed = collapsedGroups.has(groupKey);
        const collapsedNode = nodeById.get(`grpnode:${groupKey}`);
        const visibleGroupNodes = visibleHostGroups.get(hostName) ?? [];
        const groupStatuses = groupNodes.map(n => getEffectiveNodeStatus(n));
        const { memberCount, workingCount, idleCount, errorCount, hasWorking, hasError } = summarizeStatuses(groupStatuses);
        if (isCollapsed && collapsedNode) {
          hullCentroids.set(hostName, { x: collapsedNode.x ?? 0, y: collapsedNode.y ?? 0 });
        } else if (visibleGroupNodes.length > 0) {
          const xs = visibleGroupNodes.map(n => n.x ?? 0);
          const ys = visibleGroupNodes.map(n => n.y ?? 0);
          const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
          const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
          hullCentroids.set(hostName, { x: cx, y: cy });
          const pad = 55;
          const rx = Math.max(...xs.map(x => Math.abs(x - cx))) + pad;
          const ry = Math.max(...ys.map(y => Math.abs(y - cy))) + pad;
          const minR = 80;
          hullData.push({
            key: groupKey,
            groupKey,
            kind: 'host',
            color: HOST_COLOR_MAP[hostName] ?? '#29B6F6',
            name: hostName,
            cx,
            cy,
            rx: Math.max(rx, minR),
            ry: Math.max(ry, minR),
            labelY: cy - Math.max(ry, minR) - 6,
            labelText: `▼ ${hostName} ·${memberCount}`,
            isCollapsed,
            fillOpacity: 0.03,
            strokeWidth: 1,
            strokeOpacity: 0.22,
            strokeDasharray: '10,6',
            labelOpacity: hasError ? 0.82 : hasWorking ? 0.78 : 0.72,
            fontWeight: hasWorking ? '700' : '400',
            memberCount,
            workingCount,
            idleCount,
            errorCount,
          });
        }
      });

      // ── 세션별 개별 그룹 원 — 세션 하나당 정확히 1개, 다른 세션과 절대 공유하지 않는다.
      // org/team 헐과 동일한 방식: 세션 노드 + 그 세션에 속한 멤버(원격이면 mirror:/fleet:
      // 프로바이더 사본, 로컬이면 file: 활동 노드)의 바운딩 박스로 반경을 계산해
      // 멤버 아이콘들이 원 안에 실제로 들어오게 한다. host:/fleet: 앵커 자체는 세션이 아니므로 제외.
      // tick마다 도는 함수이므로 세션×전체노드 O(n²) 스캔을 피하고 한 번의 순회로 미리 인덱싱한다.
      const nodesByHostLower = new Map<string, SimNode[]>();
      const fileNodesBySessionKey = new Map<string, SimNode[]>();
      visibleHullNodes.forEach(n => {
        if (n.host) {
          const hk = n.host.toLowerCase();
          if (!nodesByHostLower.has(hk)) nodesByHostLower.set(hk, []);
          nodesByHostLower.get(hk)!.push(n);
        }
        if (n.nodeType === 'file') {
          const rest = n.id.slice('file:'.length);
          const idx = rest.indexOf(':');
          if (idx !== -1) {
            const sessKey = rest.slice(0, idx);
            if (!fileNodesBySessionKey.has(sessKey)) fileNodesBySessionKey.set(sessKey, []);
            fileNodesBySessionKey.get(sessKey)!.push(n);
          }
        }
      });
      // 세션 헐 groupKey는 collapseKeyOf와 동일하게 항상 sess-hull:<id> — host 접힘과 독립 (2026-07-12 claude-2)
      visibleHullNodes
        .filter(n => isSessionNode(n) && !n.id.startsWith('host:') && !n.id.startsWith('fleet:'))
        .forEach(sessionNode => {
          const rawId = sessionNode.id.replace(/^session:/, '');
          const label = sessionNode.label.toLowerCase();
          const hostMembers = (nodesByHostLower.get(label) ?? []).filter(n => n.id !== sessionNode.id);
          const fileMembers = fileNodesBySessionKey.get(rawId) ?? fileNodesBySessionKey.get(sessionNode.label) ?? [];
          const memberNodes = [sessionNode, ...hostMembers, ...fileMembers];
          const collapseGroupKey = `sess-hull:${sessionNode.id}`;
          const xs = memberNodes.map(n => n.x ?? 0);
          const ys = memberNodes.map(n => n.y ?? 0);
          const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
          const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
          const pad = memberNodes.length > 6 ? 30 : 45;
          const rx = Math.max(...xs.map(x => Math.abs(x - cx))) + pad;
          const ry = Math.max(...ys.map(y => Math.abs(y - cy))) + pad;
          const minR = 52;
          const hasWorking = memberNodes.some(n => n.status === 'working');
          const hasError = memberNodes.some(n => n.status === 'error');
          const workingCount = memberNodes.filter(n => n.status === 'working').length;
          const idleCount = memberNodes.filter(n => n.status === 'idle' || n.status === 'online').length;
          const errorCount = memberNodes.filter(n => n.status === 'error').length;
          hullData.push({
            key: collapseGroupKey,
            groupKey: collapseGroupKey,
            kind: 'host',
            color: HOST_COLOR_MAP[(sessionNode.host ?? '').toLowerCase()] ?? '#29B6F6',
            name: sessionNode.label,
            cx,
            cy,
            rx: Math.max(rx, minR),
            ry: Math.max(ry, minR),
            labelY: cy - Math.max(ry, minR) - 6,
            labelText: `○ ${sessionNode.label} ·${memberNodes.length}`,
            isCollapsed: false,
            fillOpacity: hasWorking ? 0.08 : 0.06,
            strokeWidth: hasWorking ? 1.2 : 0.8,
            strokeOpacity: hasError ? 0.5 : hasWorking ? 0.45 : 0.3,
            strokeDasharray: hasWorking ? '0' : '4,4',
            labelOpacity: 0.7,
            fontWeight: hasWorking ? '700' : '400',
            memberCount: memberNodes.length,
            workingCount,
            idleCount,
            errorCount,
          });
        });

      // ── 회사(AX그룹) 그룹 영역 — 호스트 헐과 동일한 원형 영역으로 org+팀 묶음 표시 ──
      const orgNodes = allSimNodes.filter(n => n.nodeType === 'org');
      orgNodes.forEach(orgNode => {
        const groupKey = getOrgGroupKey(orgNode.id);
        const alignedBounds = groupAlignmentEnabled
          ? groupAlignmentBoundsByKey.get(groupKey)
          : undefined;
        const groupNodes = orgGroups.get(groupKey) ?? [orgNode];
        const visibleGroupNodes = visibleOrgGroups.get(groupKey) ?? [];
        const isCollapsed = collapsedGroups.has(groupKey);
        const color = '#a78bfa';
        const teamNodes = groupNodes.filter((node): node is SimNode => node.nodeType === 'team');
        const workingCount = teamNodes.filter(node => getEffectiveNodeStatus(node) === 'working').length;
        const hasWorking = workingCount > 0;
        const idleCount = groupNodes.filter(n => n.status === 'idle' || n.status === 'online').length;
        const errorCount = groupNodes.filter(n => n.status === 'error').length;
        if (visibleGroupNodes.length < 1) return;
        const xs = visibleGroupNodes.map(n => n.x ?? 0);
        const ys = visibleGroupNodes.map(n => n.y ?? 0);
        const cx = alignedBounds
          ? alignedBounds.x + alignedBounds.width / 2
          : xs.reduce((a, b) => a + b, 0) / xs.length;
        const cy = alignedBounds
          ? alignedBounds.y + alignedBounds.height / 2
          : ys.reduce((a, b) => a + b, 0) / ys.length;
        const pad = 70;
        const rx = alignedBounds
          ? alignedBounds.width / 2
          : Math.max(...xs.map(x => Math.abs(x - cx))) + pad;
        const ry = alignedBounds
          ? alignedBounds.height / 2
          : Math.max(...ys.map(y => Math.abs(y - cy))) + pad;
        const minR = 90;
        hullData.push({
          key: groupKey,
          groupKey,
          kind: 'org',
          color,
          name: orgNode.label,
          cx,
          cy,
          rx: alignedBounds ? rx : Math.max(rx, minR),
          ry: alignedBounds ? ry : Math.max(ry, minR),
          labelY: alignedBounds
            ? alignedBounds.y + 17
            : cy - Math.max(ry, minR) - (workingCount > 0 ? 14 : 6),
          labelText: `▼ ${orgNode.label} ·${groupNodes.length}${workingCount > 0 ? ` ▶${workingCount}` : ''}`,
          isCollapsed,
          fillOpacity: hasWorking ? 0.07 : 0.04,
          strokeWidth: hasWorking ? 1.2 : 0.7,
          strokeOpacity: hasWorking ? 0.6 : 0.2,
          strokeDasharray: hasWorking ? '12,6' : '6,4',
          labelOpacity: 0.8,
          fontWeight: hasWorking ? '700' : '400',
          memberCount: groupNodes.length,
          workingCount,
          idleCount,
          errorCount,
        });
      });

      const hullSelection = hullClusterLayer.selectAll<SVGGElement, HullDatum>('g.hull-item')
        .data(hullData, d => d.key)
        .join(
          enter => {
            const hullEnter = enter.append('g').attr('class', 'hull-item');
            // Hulls are visual grouping only. Their large painted area must never
            // steal clicks or drags from the cards and nodes rendered inside it.
            hullEnter.append('ellipse')
              .attr('class', 'hull-ellipse')
              .style('pointer-events', 'none');
            hullEnter.append('rect')
              .attr('class', 'hull-panel')
              .attr('rx', 12)
              .attr('ry', 12)
              .style('pointer-events', 'none');
            hullEnter.append('rect')
              .attr('class', 'hull-label-hitbox')
              .attr('fill', 'transparent')
              .attr('rx', 4)
              .attr('ry', 4)
              .attr('cursor', 'pointer')
              .style('pointer-events', 'all')
              .on('pointerdown', (event, d) => {
                event.preventDefault();
                event.stopPropagation();
                toggleGroupCollapse(d.groupKey, { x: d.cx, y: d.cy });
              });
            hullEnter.append('text')
              .attr('class', 'hull-label')
              .attr('text-anchor', 'middle')
              .attr('font-size', '9px')
              .attr('font-family', "'JetBrains Mono', monospace")
              .attr('cursor', 'pointer')
              .style('pointer-events', 'auto')
              .on('pointerdown', (event, d) => {
                event.preventDefault();
                event.stopPropagation();
                toggleGroupCollapse(d.groupKey, { x: d.cx, y: d.cy });
              });
            hullEnter.append('text')
              .attr('class', 'hull-working-label')
              .attr('text-anchor', 'middle')
              .attr('font-size', '9px')
              .attr('font-family', "'JetBrains Mono', monospace")
              .attr('fill', '#22d3ee')
              .style('pointer-events', 'none');
            return hullEnter;
          },
          update => update,
          exit => exit.remove(),
        );

      hullSelection.each(function(d) {
        const hull = d3.select(this);
        const labelVisible = !d.isCollapsed;
        const rectangularCompanyPanel = groupAlignmentEnabled && d.kind === 'org';
        hull
          .attr('data-hull-shape', rectangularCompanyPanel ? 'rect' : 'ellipse')
          .attr('data-hull-group', d.groupKey);

        hull.select<SVGEllipseElement>('ellipse.hull-ellipse')
          .attr('cx', d.cx)
          .attr('cy', d.cy)
          .attr('rx', d.rx)
          .attr('ry', d.ry)
          .attr('fill', d.color)
          .attr('fill-opacity', d.fillOpacity)
          .attr('stroke', d.color)
          .attr('stroke-width', d.strokeWidth)
          .attr('stroke-opacity', d.strokeOpacity)
          .attr('stroke-dasharray', d.strokeDasharray)
          .attr('stroke-dashoffset', 0)
          .classed('org-hull-working', d.kind === 'org' && d.workingCount > 0)
          .style('display', labelVisible && !rectangularCompanyPanel ? 'inline' : 'none');

        hull.select<SVGRectElement>('rect.hull-panel')
          .attr('x', d.cx - d.rx)
          .attr('y', d.cy - d.ry)
          .attr('width', d.rx * 2)
          .attr('height', d.ry * 2)
          .attr('fill', d.color)
          .attr('fill-opacity', Math.min(d.fillOpacity, 0.055))
          .attr('stroke', d.color)
          .attr('stroke-width', d.strokeWidth)
          .attr('stroke-opacity', Math.max(d.strokeOpacity, 0.28))
          .attr('stroke-dasharray', d.workingCount > 0 ? '0' : '8,5')
          .attr('stroke-dashoffset', 0)
          .classed('org-hull-working', d.kind === 'org' && d.workingCount > 0)
          .style('display', labelVisible && rectangularCompanyPanel ? 'inline' : 'none');

        const label = hull.select<SVGTextElement>('text.hull-label')
          .attr('x', d.cx)
          .attr('y', d.labelY)
          .attr('fill', d.color)
          .attr('font-weight', d.fontWeight)
          .attr('opacity', d.labelOpacity)
          .text(d.labelText)
          .style('display', labelVisible ? 'inline' : 'none');

        hull.select<SVGTextElement>('text.hull-working-label')
          .attr('x', d.cx)
          .attr('y', d.labelY + 11)
          .text(d.kind === 'org' && d.workingCount > 0 ? `⚡작업중 ${d.workingCount}팀` : '')
          .style('display', labelVisible && d.kind === 'org' && d.workingCount > 0 ? 'inline' : 'none');

        const labelRect = hull.select<SVGRectElement>('rect.hull-label-hitbox')
          .style('display', labelVisible ? 'inline' : 'none');

        if (labelVisible) {
          // getBBox()는 강제 리플로우를 유발 — 라벨 텍스트가 이전 tick과 동일하면
          // 캐시된 크기/오프셋을 현재 cx/labelY에 재적용해 재계산을 건너뛴다.
          const cached = hullLabelBBoxCache.current.get(d.key);
          let width: number, height: number, offsetX: number, offsetY: number;
          if (cached && cached.text === d.labelText) {
            ({ width, height, offsetX, offsetY } = cached);
          } else {
            const labelNode = label.node();
            const bbox = labelNode ? labelNode.getBBox() : { x: 0, y: 0, width: 0, height: 0 };
            width = bbox.width;
            height = bbox.height;
            offsetX = bbox.x - d.cx;
            offsetY = bbox.y - d.labelY;
            hullLabelBBoxCache.current.set(d.key, { text: d.labelText, width, height, offsetX, offsetY });
          }
          const padX = 8;
          const padY = 6;
          labelRect
            .attr('x', d.cx + offsetX - padX)
            .attr('y', d.labelY + offsetY - padY)
            .attr('width', width + padX * 2)
            .attr('height', height + padY * 2);
        }
      });

      // 신경망 시냅스 연결: 로컬 ↔ 원격 호스트 간 데이터 통신 시각화
      const localCenter = hullCentroids.get('nova-macstudio') ?? hullCentroids.get('nco')
        ?? { x: w / 2, y: h / 2 };
      // 로컬 센터가 없으면 nco 그룹 중심 사용
      if (!hullCentroids.has('nova-macstudio') && !hullCentroids.has('nco')) {
        const ncoNodes = filteredSimNodes.filter(n => !n.host || n.host === 'nco' || n.host === 'nova-macstudio');
        if (ncoNodes.length > 0) {
          localCenter.x = ncoNodes.reduce((s, n) => s + (n.x ?? 0), 0) / ncoNodes.length;
          localCenter.y = ncoNodes.reduce((s, n) => s + (n.y ?? 0), 0) / ncoNodes.length;
        }
      }

      // 각 원격 호스트 → 로컬 중심 간 시냅스 연결
      const synapseData: HullSynapseDatum[] = [];
      validHullKeys.forEach(hostName => {
        if (hostName === 'nova-macstudio' || hostName === 'nco') return;
        const rc = hullCentroids.get(hostName);
        if (!rc) return;
        const isConn = isConnectedHosts.has(hostName);
        const remoteProvs = filteredSimNodes.filter(n => n.host === hostName && n.nodeType === 'provider');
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
        const pulseX = (localCenter.x + rc.x) / 2 + nx * 0.5;
        const pulseY = (localCenter.y + rc.y) / 2 + ny * 0.5;
        synapseData.push({
          key: `local:${hostName}`,
          pathD,
          color: synapseColor,
          width: synapseWidth,
          opacity: synapseOpacity,
          dasharray: hasWorking ? '8,4' : isConn ? '6,6' : '3,8',
          className: hasWorking ? 'comm-active' : isConn ? 'edge-active' : '',
          glow: hasWorking || isConn,
          glowWidth: synapseWidth + 3,
          glowOpacity: 0.08,
          pulse: isConn,
          pulseX,
          pulseY,
          pulseR: hasWorking ? 3 : 2,
          pulseOpacity: hasWorking ? 0.8 : 0.4,
        });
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
          synapseData.push({
            key: `remote:${ka}:${kb}`,
            pathD,
            color,
            width: sw,
            opacity: op,
            dasharray: bothConn ? '6,4' : '3,6',
            className: bothConn ? 'edge-active' : '',
            glow: bothConn,
            glowWidth: sw + 2,
            glowOpacity: 0.06,
            pulse: false,
            pulseX: 0,
            pulseY: 0,
            pulseR: 0,
            pulseOpacity: 0,
          });
        }
      }

      const synapseSelection = hullSynapseLayer.selectAll<SVGGElement, HullSynapseDatum>('g.hull-synapse')
        .data(synapseData, d => d.key)
        .join(
          enter => {
            const synapseEnter = enter.append('g').attr('class', 'hull-synapse');
            synapseEnter.append('path').attr('class', 'synapse-main');
            synapseEnter.append('path').attr('class', 'synapse-glow');
            synapseEnter.append('circle').attr('class', 'synapse-pulse');
            return synapseEnter;
          },
          update => update,
          exit => exit.remove(),
        );

      synapseSelection.each(function(d) {
        const synapse = d3.select(this);
        synapse.select<SVGPathElement>('path.synapse-main')
          .attr('class', d.className ? `synapse-main ${d.className}` : 'synapse-main')
          .attr('d', d.pathD)
          .attr('fill', 'none')
          .attr('stroke', d.color)
          .attr('stroke-width', d.width)
          .attr('stroke-opacity', d.opacity)
          .attr('stroke-dasharray', d.dasharray);

        synapse.select<SVGPathElement>('path.synapse-glow')
          .attr('d', d.pathD)
          .attr('fill', 'none')
          .attr('stroke', d.color)
          .attr('stroke-width', d.glowWidth)
          .attr('stroke-opacity', d.glowOpacity)
          .attr('filter', 'url(#glow-working)')
          .style('display', d.glow ? 'inline' : 'none');

        synapse.select<SVGCircleElement>('circle.synapse-pulse')
          .attr('class', d.pulse ? 'synapse-pulse pulse-soft' : 'synapse-pulse')
          .attr('cx', d.pulseX)
          .attr('cy', d.pulseY)
          .attr('r', d.pulseR)
          .attr('fill', d.color)
          .attr('opacity', d.pulseOpacity)
          .style('display', d.pulse ? 'inline' : 'none');
      });
    });

    // fitAll 함수 — 외부에서도 호출 가능
    const doFitAll = () => {
      requestAnimationFrame(() => {
        if (!svgRef.current) return;
        const bbox = (svgRef.current.querySelector('.nodes') as SVGGElement)?.getBBox();
        if (!bbox || bbox.width === 0) return;
        // 초기 ResizeObserver보다 먼저 실행될 수 있으므로, 상태의 기본값(800×600)이 아니라
        // 실제 SVG viewport를 기준으로 맞춘다. 이를 써야 첫 프레임도 전체가 밀도 있게 보인다.
        const rect = svgRef.current.getBoundingClientRect();
        const viewportW = rect.width || w;
        const viewportH = rect.height || h;
        const graphWrap = svgRef.current.closest('.graph-wrap');
        const fitObstacles = graphWrap
          ? Array.from(graphWrap.querySelectorAll<HTMLElement>('[data-graph-fit-edge]')).flatMap(element => {
            const edge = element.dataset.graphFitEdge as GraphFitEdge | undefined;
            const obstacleRect = element.getBoundingClientRect();
            if (!edge || obstacleRect.width <= 0 || obstacleRect.height <= 0) return [];
            return [{
              edge,
              left: obstacleRect.left - rect.left,
              top: obstacleRect.top - rect.top,
              right: obstacleRect.right - rect.left,
              bottom: obstacleRect.bottom - rect.top,
            }];
          })
          : [];
        const safeViewport = computeGraphSafeViewport(viewportW, viewportH, fitObstacles);
        const pad = Math.max(30, Math.min(safeViewport.width, safeViewport.height) * 0.045);
        const size = Math.max(0.6, Math.min(1.6, layoutControlsRef.current.size / 100));
        const compactOverview = filteredSimNodes.some(node => node.nodeType === 'group-badge' && node.groupKind === 'org')
          && !filteredSimNodes.some(node => node.nodeType === 'team');
        // compact overview는 팀 카드를 접어 bbox가 작아진다. 0.9 cap이면 첫 화면에
        // 불필요한 여백이 남아 "퍼져 보이는" 인상을 주므로, 읽기 가능한 밀도로 채운다.
        const maxFitScale = compactOverview ? 1.28 : 1.5;
        const scale = Math.min(
          safeViewport.width / (bbox.width + pad * 2),
          safeViewport.height / (bbox.height + pad * 2),
          maxFitScale,
        ) * size;
        const tx = safeViewport.x + safeViewport.width / 2 - (bbox.x + bbox.width / 2) * scale;
        const ty = safeViewport.y + safeViewport.height / 2 - (bbox.y + bbox.height / 2) * scale;
        svg.transition().duration(600).call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
      });
    };

    if (fitAllRef) fitAllRef.current = doFitAll;

    // 전체 접기·펼치기 뒤에는 카드 생성과 물리력이 아직 진행 중이라 한 번의 bbox fit이
    // 곧바로 낡는다. 요청 시점 기준으로 보정 단계를 재개하고 마지막 단계에서 완료한다.
    // 실시간 snapshot으로 effect가 재생성돼도 requestedAt을 ref에 보존해 창을 처음부터
    // 무한 연장하지 않는다. 사용자가 그 사이 직접 뷰를 움직이면 모든 예약 보정을 취소한다.
    if (groupLayoutFitRequest > completedGroupLayoutFitRef.current
      && pendingGroupLayoutFitRef.current?.token !== groupLayoutFitRequest) {
      pendingGroupLayoutFitRef.current = {
        token: groupLayoutFitRequest,
        requestedAt: Date.now(),
        interactionVersion: viewportInteractionVersionRef.current,
      };
    }
    const pendingGroupLayoutFit = pendingGroupLayoutFitRef.current;
    const groupFitTimers: ReturnType<typeof setTimeout>[] = [];
    const lastGroupLayoutFitStage = GROUP_LAYOUT_FIT_STAGES_MS[GROUP_LAYOUT_FIT_STAGES_MS.length - 1];
    const runPendingGroupLayoutFit = () => {
      const request = pendingGroupLayoutFitRef.current;
      if (!request || request.token !== groupLayoutFitRequest) return;
      if (viewportInteractionVersionRef.current !== request.interactionVersion) {
        completedGroupLayoutFitRef.current = request.token;
        pendingGroupLayoutFitRef.current = null;
        return;
      }
      doFitAll();
    };
    if (pendingGroupLayoutFit?.token === groupLayoutFitRequest) {
      const elapsed = Date.now() - pendingGroupLayoutFit.requestedAt;
      const remainingStages = GROUP_LAYOUT_FIT_STAGES_MS.filter(stage => stage >= elapsed);
      if (remainingStages.length === 0) {
        runPendingGroupLayoutFit();
        if (pendingGroupLayoutFitRef.current?.token === groupLayoutFitRequest) {
          completedGroupLayoutFitRef.current = groupLayoutFitRequest;
          pendingGroupLayoutFitRef.current = null;
        }
      } else {
        remainingStages.forEach(stage => groupFitTimers.push(setTimeout(() => {
          runPendingGroupLayoutFit();
          if (stage === lastGroupLayoutFitStage && pendingGroupLayoutFitRef.current?.token === groupLayoutFitRequest) {
            completedGroupLayoutFitRef.current = groupLayoutFitRequest;
            pendingGroupLayoutFitRef.current = null;
          }
        }, Math.max(0, stage - elapsed))));
      }
      sim.on('end.group-layout-fit', runPendingGroupLayoutFit);
    }

    // 초기 fitView — source 좌표 정규화 뒤의 초기/정착/완료 단계에서 다시 맞춘다.
    // 사용자 줌/팬(sourceEvent)이 한 번이라도 있으면 이후 보정은 즉시 취소한다.
    const initialFitTimers: ReturnType<typeof setTimeout>[] = [];
    const runInitialFit = () => {
      if (userViewportChangedRef.current || initialFitPassRef.current >= 4) return;
      initialFitPassRef.current += 1;
      doFitAll();
    };
    const initialFitTopologyKey = `${nodeIdKey}|${[...collapsedGroups].sort().join(',')}|${showInactiveDetailNodes ? 'history' : 'flow'}|${groupAlignmentEnabled ? 'aligned' : 'free'}`;
    if (!userViewportChangedRef.current && initialFitTopologyRef.current !== initialFitTopologyKey) {
      initialFitTopologyRef.current = initialFitTopologyKey;
      // 부분 응답·상세 전환 뒤에도 초기/정착 fit을 다시 수행하되, 사용자가 팬/줌한 화면은 건드리지 않는다.
      initialFitPassRef.current = 0;
      settledInitialFitTopologyRef.current = null;
    }
    if (filteredSimNodes.length > 0 && !userViewportChangedRef.current && initialFitPassRef.current < 4) {
      const delays = initialFitPassRef.current === 0 ? [420, 1_300, 2_900, 5_200] : [900, 2_400];
      delays.forEach(delay => initialFitTimers.push(setTimeout(runInitialFit, delay)));
    }
    // D3는 alpha가 충분히 식은 뒤에도 마지막 위치 보정을 수행한다. 위 시간 기반 보정만으로는
    // 그 뒤의 bbox 변화가 반영되지 않아, 첫 로드가 끝난 순간에 노드가 산개해 보일 수 있다.
    // 자연 정착마다가 아니라 topology당 한 번이고, 실제 사용자 pan/zoom 뒤에는 절대 실행하지 않는다.
    const fitAfterInitialSettlement = () => {
      if (userViewportChangedRef.current || settledInitialFitTopologyRef.current === initialFitTopologyKey) return;
      settledInitialFitTopologyRef.current = initialFitTopologyKey;
      doFitAll();
    };
    sim.on('end.initial-overview-fit', fitAfterInitialSettlement);

    return () => {
      sim.stop();
      sim.on('end.initial-overview-fit', null);
      sim.on('end.group-layout-fit', null);
      initialFitTimers.forEach(clearTimeout);
      groupFitTimers.forEach(clearTimeout);
      if (refreshLayoutForcesRef.current === refreshLayoutForces) refreshLayoutForcesRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeIdKey, dims.w, dims.h, collapsedGroups, scoresKey, invocationTelemetryKey, showInactiveDetailNodes, groupAlignmentEnabled, groupLayoutFitRequest]);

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
        const gate = (agent as any).gate;
        n.limited = gate?.available === false;
        n.cooldownUntil = gate?.cooldownUntil ?? null;
        n.gateReason = gate?.reason ?? null;
        n.avgDurationMs = agent.avgDurationMs ?? n.avgDurationMs;
        n.p95LatencyMs = agent.p95LatencyMs ?? n.p95LatencyMs;
        const agentTasks = tasksByAgent.get(n.id) ?? [];
        n.pendingCount = agentTasks.filter(t => t.status === 'pending').length;
      } else {
        // fleet 노드 / 세션 노드: nodes prop에서 최신 상태 반영
        const nd = nodeDataMap.get(n.id);
        if (nd) {
          if (nd.status) {
            if (n.nodeType === 'subagent') {
              n.subagentStatus = nd.status as string;
              n.status = subagentVisualStatus(nd.status as string);
            } else {
              n.status = nd.status as string;
            }
          }
          if (nd.currentTask !== undefined) n.currentTask = nd.currentTask as string | null;
          if (nd.taskCount !== undefined) n.taskCount = nd.taskCount as number;
          if (nd.since !== undefined) n.since = nd.since as string | null;
          if (nd.taskId !== undefined) n.taskId = nd.taskId as string | null;
          if (nd.isStale !== undefined) n.isStale = nd.isStale as boolean;
          if (nd.limited !== undefined) n.limited = nd.limited as boolean;
          if (nd.cooldownUntil !== undefined) n.cooldownUntil = nd.cooldownUntil as string | null;
          if (nd.gateReason !== undefined) n.gateReason = nd.gateReason as string | null;
        }
      }

      if (n.nodeType === 'team') {
        n.workingMemberIds = workingTeamMeta.byTeamId.get(n.id)?.workingMemberIds ?? [];
        n.workingMemberNames = workingTeamMeta.byTeamId.get(n.id)?.workingMemberNames ?? [];
        const teamData = nodeDataMap.get(n.id);
        const baseStatus = agentMap.current.get(n.id)?.status
          ?? (teamData?.status as string | undefined)
          ?? n.status;
        n.status = deriveTeamExecutionStatus(
          baseStatus,
          workingTeamMeta.activeTeamIds.has(normalizeTeamNodeId(n.id)),
        );
      } else if (n.nodeType === 'provider' || n.nodeType === 'session' || n.nodeType === 'nco-session') {
        n.workingTeamLabel = workingTeamMeta.firstTeamLabelByMemberId.get(n.id)
          ?? workingTeamMeta.firstTeamLabelByMemberId.get(rawNodeId(n.id))
          ?? null;
      }
    });
    const teamIdsByOrg = new Map<string, string[]>();
    nodes.forEach(nd => {
      if (nd.type !== 'team') return;
      const orgId = (nd.data.organizationId as string | null) ?? null;
      if (!orgId) return;
      const existing = teamIdsByOrg.get(orgId) ?? [];
      existing.push(nd.id);
      teamIdsByOrg.set(orgId, existing);
    });
    sim.nodes().forEach(n => {
      if (n.nodeType !== 'org') return;
      const orgId = n.id.startsWith('org:') ? n.id.slice(4) : n.id;
      const workingTeamCount = (teamIdsByOrg.get(orgId) ?? [])
        .filter(teamId => sim.nodes().find(teamNode => teamNode.id === teamId)?.status === 'working').length;
      n.status = workingTeamCount > 0 ? 'working' : (agentMap.current.get(n.id)?.status ?? 'online');
      n.workingCount = workingTeamCount;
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

    gRef.current.selectAll<SVGGElement, SimNode>('.nodes g[data-node-id]').each(function(d) {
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
      const taskPillVisible = (zoomTransformRef.current?.k ?? 1) >= TASK_PILL_ZOOM_THRESHOLD || d.id === selectedId;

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
          .style('display', taskPillVisible ? 'block' : 'none')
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

      // 차단(gated) 프로바이더 배지 — 차단 사유 + 해제 시각을 노드 위에 상시 표시.
      // agents 폴링마다 재계산되어 남은 시간이 자동 갱신.
      // 사유별 표기(2026-07-29 수정): 이전에는 gate.available===false면 사유와 무관하게 전부
      // "리밋"으로 찍어, 인증 차단(auth)·품질 쿨다운(generic)까지 사용량 리밋으로 오독됐다
      // (실측: claude-code gate.reason='auth'인데 배지가 '⛔ 리밋'). 이제 gate.reason을 그대로 표기한다.
      el.selectAll('.cooldown-badge').remove();
      if (isProv && d.limited) {
        const cd = fmtCooldown(d.cooldownUntil);
        const gateDisplay = describeProviderGate(d.gateReason, d.lastError);
        const badgeText = cd ? `⛔ ${gateDisplay.badgeLabel} ${cd}` : `⛔ ${gateDisplay.badgeLabel}`;
        const bc = gateDisplay.hardBlock ? '#ef4444' : '#FFA726';
        const bw = Array.from(badgeText).reduce((w, ch) => w + (/[가-힣⛔]/.test(ch) ? 7.2 : 4.2), 0) + 12;
        const bNodeR = d.id.startsWith('mirror:') ? NODE_R * 0.7 : NODE_R;
        const by = -bNodeR - 14;
        const badge = el.append('g')
          .attr('class', 'cooldown-badge')
          .attr('data-gate-kind', gateDisplay.kind);
        badge.append('title').text(gateDisplay.detail);
        badge.append('rect')
          .attr('x', -bw / 2).attr('y', by - 7)
          .attr('width', bw).attr('height', 14)
          .attr('rx', 7)
          .attr('fill', '#0a0a18').attr('fill-opacity', 0.92)
          .attr('stroke', bc).attr('stroke-width', 1.2)
          .attr('filter', 'url(#glow-strong)');
        badge.append('text')
          .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
          .attr('y', by + 0.5)
          .attr('font-size', '6.5px').attr('font-weight', '700')
          .attr('fill', bc)
          .attr('font-family', "'JetBrains Mono', monospace")
          .text(badgeText);
      }

      if (d.nodeType === 'team') {
        const providerText = formatWorkingMemberLabel(d.workingMemberNames ?? []);
        const teamWorking = isEffectivelyWorking(d);
        el.attr('filter', teamWorking ? 'url(#glow-working)' : null);
        el.select<SVGRectElement>('rect.node-body')
          .attr('class', teamWorking ? 'node-body team-card-working node-working' : 'node-body')
          .attr('stroke', teamWorking ? '#FFD54F' : `${d.teamColor || '#8b5cf6'}88`)
          .attr('stroke-width', teamWorking ? 2.5 : 1.2);
        el.selectAll('.pulse-ring').attr('stroke', teamWorking ? (d.teamColor || '#8b5cf6') : 'none');
        let workingLabel = el.select<SVGTextElement>('text.team-working-micro-label');
        if (teamWorking) {
          if (workingLabel.empty()) {
            workingLabel = el.append('text').attr('class', 'team-working-micro-label')
              .attr('text-anchor', 'middle')
              .attr('y', -(TEAM_NODE_H / 2) - 8)
              .attr('font-size', '9px')
              .attr('font-weight', '700')
              .attr('fill', '#22d3ee')
              .attr('font-family', "'JetBrains Mono', monospace");
          }
          workingLabel.text('▶ 작업중').style('display', 'block');
        } else {
          workingLabel.remove();
        }
        let providerLabel = el.select<SVGTextElement>('text.team-provider-micro-label');
        if (teamWorking && providerText) {
          if (providerLabel.empty()) {
            providerLabel = el.append('text').attr('class', 'team-provider-micro-label')
              .attr('text-anchor', 'middle')
              .attr('y', TEAM_CARD_LAYOUT.providerY)
              .attr('font-size', '9px')
              .attr('fill', '#22d3ee')
              .attr('font-family', "'JetBrains Mono', monospace");
          }
          providerLabel.text(providerText).style('display', 'block');
        } else {
          providerLabel.remove();
        }
      }

      if (d.nodeType === 'org') {
        const orgWorking = isEffectivelyWorking(d);
        el.attr('filter', orgWorking ? 'url(#glow-working)' : null);
        el.select<SVGCircleElement>('circle.node-body')
          .classed('node-working', orgWorking)
          .attr('stroke', orgWorking ? STATUS_COLOR.working : '#a78bfa' + 'aa')
          .attr('stroke-width', orgWorking ? 3 : 1.6);
        // 시안 펄스 링 — 회사 단위 작업 표시
        let orgPulse = el.select<SVGCircleElement>('circle.org-working-pulse');
        if (orgWorking) {
          if (orgPulse.empty()) {
            el.append('circle').attr('class', 'pulse-ring org-working-pulse')
              .attr('r', ORG_NODE_R + 7).attr('fill', 'none')
              .attr('stroke', STATUS_COLOR.working).attr('stroke-width', 2);
          }
        } else {
          orgPulse.remove();
        }
        // "▶ N팀 작업중" 배지
        let orgLabel = el.select<SVGTextElement>('text.org-working-label');
        if (orgWorking) {
          if (orgLabel.empty()) {
            orgLabel = el.append('text').attr('class', 'org-working-label')
              .attr('text-anchor', 'middle')
              .attr('y', -ORG_NODE_R - 8)
              .attr('font-size', '9px').attr('font-weight', '700')
              .attr('fill', STATUS_COLOR.working)
              .attr('font-family', "'JetBrains Mono', monospace");
          }
          orgLabel.text(`▶ ${d.workingCount ?? 0}팀 작업중`).style('display', 'block');
        } else {
          orgLabel.remove();
        }
      }

      if (isProv) {
        let teamLabel = el.select<SVGTextElement>('text.provider-team-micro-label');
        if (d.status === 'working' && d.workingTeamLabel) {
          if (teamLabel.empty()) {
            const nodeR = d.id.startsWith('mirror:') ? NODE_R * 0.7 : NODE_R;
            teamLabel = el.append('text').attr('class', 'provider-team-micro-label')
              .attr('text-anchor', 'middle')
              .attr('dy', nodeR + (d.id.startsWith('mirror:') ? 18 : 28))
              .attr('font-size', '4.5px')
              .attr('fill', '#22d3ee')
              .attr('font-family', "'JetBrains Mono', monospace");
          }
          teamLabel.text(`→ ${d.workingTeamLabel}`).style('display', 'block');
        } else {
          teamLabel.remove();
        }
      }

      // 선택/비교 링
      el.select<SVGCircleElement>('circle.select-ring')
        .attr('stroke', isSelected ? SELECT_COLOR : 'none')
        .attr('filter', isSelected ? 'url(#glow-strong)' : '');
      el.select<SVGCircleElement>('circle.compare-ring')
        .attr('stroke', compareId === d.id ? '#FFB74D' : 'none');
    });

    const effectiveStatusById = new Map<string, string>();
    nodes.forEach(nd => {
      const agent = agentMap.current.get(nd.id);
      const fallbackStatus = (nd.data.status as string | undefined) ?? 'online';
      const effectiveStatus = nd.type === 'team'
        ? deriveTeamExecutionStatus(
            agent?.status ?? fallbackStatus,
            workingTeamMeta.activeTeamIds.has(normalizeTeamNodeId(nd.id)),
          )
        : agent?.status ?? fallbackStatus;
      effectiveStatusById.set(nd.id, effectiveStatus);
      effectiveStatusById.set(rawNodeId(nd.id), effectiveStatus);
    });

    nodes.forEach(nd => {
      if (nd.type !== 'team') return;
      const orgId = (nd.data.organizationId as string | null) ?? null;
      if (!orgId) return;
      if (effectiveStatusById.get(nd.id) === 'working') {
        effectiveStatusById.set(getOrgGroupKey(orgId), 'working');
        effectiveStatusById.set(orgId, 'working');
      }
    });

    // 세션은 항상 세션별 sess-hull: 배지로 집계 — host 배지에 흡수하지 않음 (collapseKeyOf와 동일 규칙, 2026-07-12 claude-2)
    const hostMemberIdsByGroup = new Map<string, string[]>();
    nodes.forEach(nd => {
      const host = (nd.data.host as string | undefined)?.toLowerCase();
      if (!host) return;
      const groupKey = (nd.type === 'session' || nd.type === 'nco-session')
        ? `sess-hull:${nd.id}`
        : getHostGroupKey(host);
      const current = hostMemberIdsByGroup.get(groupKey) ?? [];
      current.push(nd.id);
      hostMemberIdsByGroup.set(groupKey, current);
    });

    const orgMemberIdsByGroup = new Map<string, Set<string>>();
    nodes.forEach(nd => {
      if (nd.type === 'nova-ax') {
        const groupKey = getOrgGroupKey(nd.id);
        if (!orgMemberIdsByGroup.has(groupKey)) orgMemberIdsByGroup.set(groupKey, new Set<string>());
        return;
      }

      if (nd.type !== 'team') return;
      const orgId = (nd.data.organizationId as string | null) ?? null;
      if (!orgId) return;
      const groupKey = getOrgGroupKey(orgId);
      const current = orgMemberIdsByGroup.get(groupKey) ?? new Set<string>();
      current.add(nd.id);
      orgMemberIdsByGroup.set(groupKey, current);
    });

    gRef.current.selectAll<SVGGElement, SimNode>('.nodes g[data-node-id]').filter(d => d.nodeType === 'group-badge').each(function(d) {
      const el = d3.select(this);
      const c = d.teamColor || '#5c6bc0';
      const memberIds = d.groupKind === 'host'
        ? (hostMemberIdsByGroup.get(d.groupKey ?? '') ?? [])
        : [...(orgMemberIdsByGroup.get(d.groupKey ?? '') ?? new Set<string>())];
      const summary = summarizeStatuses(memberIds.map(id => effectiveStatusById.get(id) ?? 'online'));
      const hasError = summary.hasError;
      const hasWorking = summary.hasWorking;
      const memberUnit = d.groupKind === 'org' ? '팀' : '노드';
      const strokeColor = hasError ? '#3b82f6' : hasWorking ? STATUS_COLOR.working : c; // 에러여도 body 파랑(비례 링이 에러 표시)
      const badgeText = `▶ ${d.label} ·${summary.memberCount}${memberUnit}${getGroupStatusSuffix(summary)}`;
      const secondaryText = hasWorking
        ? `작업중 ${summary.workingCount}${memberUnit}`
        : `대기 ${summary.idleCount}${memberUnit}`;

      d.memberCount = summary.memberCount;
      d.workingCount = summary.workingCount;
      d.idleCount = summary.idleCount;
      d.errorCount = summary.errorCount;
      d.status = hasError ? 'error' : hasWorking ? 'working' : 'online';

      el.select('.node-body')
        .attr('stroke', strokeColor)
        .attr('stroke-width', hasError ? 2.5 : hasWorking ? 2.2 : 1.5)
        .classed('node-working', hasWorking && !hasError)
        .classed('node-error', false); // body 전체 빨강 blink 금지

      let pulseRing = el.select<SVGCircleElement>('.group-badge-pulse');
      if (hasWorking && !hasError) {
        if (pulseRing.empty()) {
          el.insert('circle', '.node-body')
            .attr('class', 'group-badge-pulse pulse-ring')
            .attr('r', HOST_NODE_R + 4)
            .attr('fill', 'none')
            .attr('stroke-width', 1.2);
          pulseRing = el.select<SVGCircleElement>('.group-badge-pulse');
        }
        pulseRing.attr('stroke', STATUS_COLOR.working);
      } else {
        pulseRing.remove();
      }

      // 비례 링 상시화(2026-07-12 claude-2): 갱신 패스도 create 패스와 동일 —
      // 모든 host가 프로바이더 상태 비율 링을 상시 표시(빨강=에러, 시안=작업중, 파랑=정상).
      // 기존엔 hasError일 때만 그려 에러 없는 host(snt/subnote)가 링 없이 비대칭으로 보였음(사용자 지적).
      el.select('.group-badge-ring').remove();
      el.select('.group-badge-ring-working').remove();
      el.select('.group-badge-ring-error').remove();
      {
        const ringR = HOST_NODE_R + 4;
        const circ = 2 * Math.PI * ringR;
        const total = Math.max(summary.memberCount, summary.errorCount + summary.workingCount + summary.idleCount, 1);
        const errFrac = Math.min(summary.errorCount / total, 1);
        const workFrac = Math.min(summary.workingCount / total, Math.max(1 - errFrac, 0));
        const redLen = circ * errFrac;
        const cyanLen = circ * workFrac;
        el.insert('circle', '.node-body').attr('class', 'group-badge-ring')
          .attr('r', ringR).attr('fill', 'none')
          .attr('stroke', '#3b82f6').attr('stroke-width', 2).attr('stroke-opacity', hasError ? 0.7 : 0.55);
        if (cyanLen > 0.5) {
          el.insert('circle', '.node-body').attr('class', 'group-badge-ring-working')
            .attr('r', ringR).attr('fill', 'none')
            .attr('stroke', STATUS_COLOR.working).attr('stroke-width', 2.5)
            .attr('stroke-dasharray', `${cyanLen.toFixed(2)} ${(circ - cyanLen).toFixed(2)}`)
            .attr('stroke-dashoffset', (-redLen).toFixed(2))
            .attr('transform', 'rotate(-90)');
        }
        if (redLen > 0.5) {
          el.insert('circle', '.node-body').attr('class', 'group-badge-ring-error')
            .attr('r', ringR).attr('fill', 'none')
            .attr('stroke', STATUS_COLOR.error).attr('stroke-width', 2.5)
            .attr('stroke-dasharray', `${redLen.toFixed(2)} ${(circ - redLen).toFixed(2)}`)
            .attr('transform', 'rotate(-90)');
        }
      }

      el.select<SVGTextElement>('text.group-badge-toggle').text(badgeText);
      el.select<SVGTextElement>('text.group-badge-subtext')
        .text(secondaryText)
        .attr('fill', hasWorking ? STATUS_COLOR.working : '#8899aa99');
    });

    // Session node status dot + IS active badge update
    const isNow = Date.now();
    const isActs = isMessagesRef.current;
    const recentWindow = 24 * 60 * 60 * 1000; // 그래프 통신선 보존 창과 맞춘 최근 24시간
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
    gRef.current.selectAll<SVGGElement, SimNode>('.nodes g[data-node-id]').each(function(d) {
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

    // Status polling may append fresh badges/rings after the initial interaction
    // layer was built. Reassert the same compact hit-test contract so those
    // decorations never become accidental drag blockers.
    const interactiveNodes = gRef.current.selectAll<SVGGElement, SimNode>('.nodes g[data-node-id]');
    interactiveNodes.selectAll<SVGElement, unknown>('*').style('pointer-events', 'none');
    interactiveNodes
      .selectAll<SVGElement, unknown>('.node-hit-target, .node-collapse-hit-target, .node-tooltip-target, .team-detail-hit-target')
      .style('pointer-events', 'all');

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
      const et = (d as any).edgeType;
      const teamNode = (d.source as SimNode).nodeType === 'team' ? d.source as SimNode
        : (d.target as SimNode).nodeType === 'team' ? d.target as SimNode
        : null;
      const memberNode = teamNode === d.source ? d.target as SimNode
        : teamNode === d.target ? d.source as SimNode
        : null;
      const teamEdgeForcedActive = et === 'team' && !!teamNode && !!memberNode && (
        (teamNode.workingMemberIds ?? []).includes(memberNode.id) ||
        (teamNode.workingMemberIds ?? []).includes(rawNodeId(memberNode.id))
      );
      // 착시 제거(2026-07-12): 팀 엣지는 그 팀이 실제로 그 멤버와 작업 중일 때만 활성.
      // 프로바이더 끝점이 다른 팀 작업으로 working인 것으로는 밝히지 않는다(구성부 line 1125와 동일).
      const active = et === 'team'
        ? teamEdgeForcedActive
        : (srcWorking || tgtWorking);
      // task/file 엣지는 상태 업데이트 스킵
      if (et === 'task' || et === 'file') return;
      const isSelectedEdge = selectedId && (srcId === selectedId || tgtId === selectedId);
      const isSessionProvEdge = d.id.startsWith('sess-prov-e:');
      const isISEdge = d.id.startsWith('is-e:');
      const edgeFade = selectedId && !isSelectedEdge ? 0.06 : 1;

      // IS 통신 엣지: 최근 통신은 펄스, 과거 24시간 통신도 전용 색으로 관찰 가능하게 유지
      if (isISEdge) {
        const srcLabel = (d.source as SimNode).label?.toLowerCase() ?? '';
        const tgtLabel = (d.target as SimNode).label?.toLowerCase() ?? '';
        // 직접 통신 쌍 OR 양쪽 중 하나라도 최근 메시지 발신 = 통신 활성
        const isDirectComm = recentCommPairs.has([srcLabel, tgtLabel].sort().join('↔'));
        const isActiveSender = recentCommSenders.has(srcLabel) || recentCommSenders.has(tgtLabel);
        const isRecentComm = isDirectComm || isActiveSender;
        const isBroadcast = et === 'broadcast';
        const communicationColor = isBroadcast ? '#FBBF24' : '#26C6DA';
        d3.select(this)
          .attr('stroke', communicationColor)
          .attr('stroke-width', isRecentComm ? 2.0 : isBroadcast ? 1.1 : 1.3)
          .attr('stroke-dasharray', isRecentComm ? '6,3' : isBroadcast ? '2,6' : '5,4')
          .attr('stroke-opacity', Math.max(edgeFade * (isRecentComm ? 0.9 : isBroadcast ? 0.52 : 0.68), 0.28))
          .classed('comm-active', isRecentComm)
          .classed('edge-active', false);
        return;
      }

      // 세션↔프로바이더 엣지
      if (isSessionProvEdge) {
        d3.select(this)
          .attr('stroke', active ? '#29B6F6cc' : '#ffffff33')
          .attr('stroke-width', active ? 1.5 : 0.8)
          .attr('stroke-dasharray', active ? '4,3' : '3,5')
          .attr('stroke-opacity', Math.max(edgeFade, 0.25))
          .classed('comm-active', active)
          .classed('edge-active', false);
        return;
      }

      if (et === 'team') {
        d3.select(this)
          .attr('stroke', active ? '#22d3eecc' : '#8b5cf655')
          .attr('stroke-width', active ? 2.1 : 1.4)
          .attr('stroke-dasharray', active ? '6,3' : '2,3')
          .attr('stroke-opacity', Math.max(edgeFade, active ? 1 : 0.35))
          .classed('edge-active', active)
          .classed('comm-active', active);
        return;
      }

      if (et === 'subagent') {
        const subagentNode = (d.source as SimNode).nodeType === 'subagent' ? d.source as SimNode
          : (d.target as SimNode).nodeType === 'subagent' ? d.target as SimNode
          : null;
        const subagentActive = subagentNode?.status === 'working';
        const collaborationColor = d.collaborationKind === 'nco' ? '#a78bfa' : '#22d3ee';
        d3.select(this)
          .attr('stroke', collaborationColor)
          .attr('stroke-width', subagentActive ? 1.6 : 0.8)
          .attr('stroke-dasharray', d.collaborationKind === 'nco' ? '7,3' : '3,3')
          .attr('stroke-opacity', Math.max(edgeFade, subagentActive ? 0.95 : 0.3))
          .attr('marker-end', subagentActive ? 'url(#arrow-active)' : 'url(#arrow-idle)')
          .classed('edge-active', subagentActive)
          // subagent flow는 단일 packet + dash만 사용한다. blur/glow 필터는 밀집 그래프 비용이 크다.
          .classed('comm-active', false);
        return;
      }

      // 일반 엣지
      const c = isSelectedEdge ? SELECT_COLOR + 'cc' : active ? '#29B6F6cc' : '#ffffff22';
      const sw = isSelectedEdge ? 1.5 : active ? 1.0 : 0.8;
      d3.select(this)
        .attr('stroke', c)
        .attr('stroke-width', sw)
        .attr('stroke-dasharray', active ? '4,3' : isSelectedEdge ? '0' : '2,4')
        .attr('stroke-opacity', Math.max(edgeFade, 0.25))
        .attr('marker-end', 'none')
        .classed('edge-active', active)
        .classed('comm-active', active);
    });

    // ── 파티클 플로우 (호스트→working 프로바이더 엣지) ──
    const allowParticleMotion = typeof window === 'undefined'
      || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const activeFleetLinks = allowParticleMotion
      ? sim.force<d3.ForceLink<SimNode, SimLink>>('link')?.links().filter(l => {
      const src = l.source as SimNode;
      const tgt = l.target as SimNode;
      const srcStatus = nodeStatusMap.get(src.id) ?? src.status;
      const tgtStatus = nodeStatusMap.get(tgt.id) ?? tgt.status;
      // fleet-e:(호스트→원격 미러) + sess-prov-e:(세션→로컬 프로바이더): target이 working이면 파티클
      // e-task-(working 프로바이더→태스크 노드): source가 working이면 파티클
      // — 기존엔 fleet-e:만 허용해 로컬 프로바이더 작업 시 파티클이 전혀 안 나오는 버그
      if (!tgt) return false;
      if (l.id.startsWith('fleet-e:') || l.id.startsWith('sess-prov-e:')) return tgtStatus === 'working';
      if (l.id.startsWith('e-task-')) {
        return srcStatus === 'working';
      }
      if (l.edgeType === 'subagent') {
        const subagentNode = src.nodeType === 'subagent' ? src : tgt.nodeType === 'subagent' ? tgt : null;
        return subagentNode?.status === 'working';
      }
      if (l.edgeType === 'team') {
        const teamNode = src.nodeType === 'team' ? src : tgt.nodeType === 'team' ? tgt : null;
        const memberNode = teamNode === src ? tgt : teamNode === tgt ? src : null;
        return !!teamNode && !!memberNode && isEffectivelyWorking(teamNode) && (
          (teamNode.workingMemberIds ?? []).includes(memberNode.id) ||
          (teamNode.workingMemberIds ?? []).includes(rawNodeId(memberNode.id))
        );
      }
      return false;
      }) ?? []
      : [];

    const particleData: Array<{ id: string; linkId: string; begin: string; color: string; lowCost: boolean }> = [];
    activeFleetLinks.forEach(l => {
      const isSubagentFlow = l.edgeType === 'subagent';
      const color = isSubagentFlow && l.collaborationKind === 'nco' ? '#a78bfa' : '#22d3ee';
      particleData.push({ id: `${l.id}-p-0`, linkId: l.id, begin: '0s', color, lowCost: isSubagentFlow });
      if (!isSubagentFlow) {
        particleData.push({ id: `${l.id}-p-1`, linkId: l.id, begin: '0.6s', color, lowCost: false });
        particleData.push({ id: `${l.id}-p-2`, linkId: l.id, begin: '1.2s', color, lowCost: false });
      }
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
      .attr('fill', d => d.color)
      .attr('filter', d => d.lowCost ? null : 'url(#glow-working)');

    particlesEnter.append('animateMotion')
      .attr('dur', '1.8s')
      .attr('repeatCount', 'indefinite')
      .attr('begin', d => d.begin)
      .append('mpath')
      .attr('href', d => `#path-${d.linkId}`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, collapsedGroups, compareId, edges, nodeDataMap, nodes, rawNodeId, selectedId, tasksByAgent, workingTeamMeta]);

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
  const hoverNode = hoverInspectorEnabled && hoverId
    ? simRef.current?.nodes().find(n => n.id === hoverId)
    : null;
  const hoverGateDisplay = hoverNode?.nodeType === 'provider' && hoverNode.limited
    ? describeProviderGate(hoverNode.gateReason, hoverNode.lastError)
    : null;
  const hoverTeamScore = hoverNode?.nodeType === 'team'
    ? (teamScores[hoverNode.id] || teamScores[hoverNode.id.replace(/^team:/, '')])
    : undefined;
  const hoverOrganizationScore = hoverNode?.nodeType === 'org'
    ? (organizationScores[hoverNode.id] || organizationScores[hoverNode.id.replace(/^org:/, '')])
    : undefined;
  const renderHoverTokenTelemetry = (node: SimNode) => {
    if (!node.tokenTelemetryState) return null;
    const reported = node.tokenTelemetryState === 'reported';
    const recent = node.tokenTelemetryState === 'recent';
    return (
      <div style={{
        marginTop: 6, paddingTop: 6, borderTop: '1px solid #263244',
        color: reported ? '#67e8f9' : recent ? '#c4b5fd' : '#94a3b8', fontSize: 11,
        fontFamily: 'var(--nco-font-mono)',
      }}>
        TOKENS · {reported
          ? `${(node.tokenTotal ?? 0).toLocaleString()} 실측`
          : recent
            ? `최근 완료 ${(node.tokenTotal ?? 0).toLocaleString()}`
            : '현재 측정 중'}
        {(reported || recent) && <span style={{ color: '#64748b' }}> · in {(node.tokenPrompt ?? 0).toLocaleString()} / out {(node.tokenCompletion ?? 0).toLocaleString()}</span>}
        {(reported || recent) && node.tokenUpdatedAt && <span style={{ color: '#64748b' }}> · {formatTaskActivityTime(node.tokenUpdatedAt)}</span>}
        {!reported && !recent && (node.tokenLastReportedTotal ?? 0) > 0 && (
          <span style={{ color: '#fbbf24' }}>
            {' '}· 최근 보고 {(node.tokenLastReportedTotal ?? 0).toLocaleString()}
            {node.tokenLastReportedAt ? ` · ${formatTaskActivityTime(node.tokenLastReportedAt)}` : ''}
          </span>
        )}
      </div>
    );
  };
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
  const hoverTeamTasks = useMemo(
    () => hoverId ? collectTeamTaskDetails(hoverId, tasks) : [],
    [hoverId, tasks],
  );
  const expandedDetailNode = expandedDetailId
    ? simRef.current?.nodes().find(node => node.id === expandedDetailId) ?? null
    : null;
  const expandedTeamTasks = useMemo(
    () => expandedDetailId ? collectTeamTaskDetails(expandedDetailId, tasks) : [],
    [expandedDetailId, tasks],
  );
  const expandedTeamScore = expandedDetailNode?.nodeType === 'team'
    ? (teamScores[expandedDetailNode.id] || teamScores[expandedDetailNode.id.replace(/^team:/, '')])
    : undefined;

  const handleScrollableKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    const page = Math.max(120, element.clientHeight * 0.8);
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (event.key === 'PageDown') {
      event.preventDefault();
      element.scrollBy({ top: page, behavior });
    } else if (event.key === 'PageUp') {
      event.preventDefault();
      element.scrollBy({ top: -page, behavior });
    } else if (event.key === 'Home') {
      event.preventDefault();
      element.scrollTo({ top: 0, behavior });
    } else if (event.key === 'End') {
      event.preventDefault();
      element.scrollTo({ top: element.scrollHeight, behavior });
    }
  }, []);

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

  const renderCompactTeamTaskRows = (details: TeamTaskDetail[]) => {
    if (details.length === 0) {
      return <div className="team-hover-empty">현재 실행·대기 태스크 없음</div>;
    }
    const visibleDetails = details.slice(0, 2);
    return (
      <div className="team-hover-task-list">
        {visibleDetails.map(detail => {
          const accent = teamTaskStatusColor(detail);
          return (
            <div
              key={detail.id}
              data-team-task-provider={detail.provider}
              className="team-hover-task-row"
              title={`${detail.provider} · ${detail.prompt}`}
            >
              <span className="team-hover-task-dot" style={{ background: accent }} aria-hidden="true" />
              <strong>{detail.provider}</strong>
              <span className="team-hover-task-status" style={{ color: accent }}>
                {detail.isStale ? 'stale' : TEAM_TASK_STATUS_LABEL[detail.status] ?? detail.status}
              </span>
              <span className="team-hover-task-summary">{detail.prompt.replace(/\s+/g, ' ')}</span>
              <span className="team-hover-task-progress">
                {detail.progress == null ? '—' : `${detail.progress}%`}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const renderExpandedTeamTaskRows = (details: TeamTaskDetail[]) => {
    if (details.length === 0) {
      return <div className="team-detail-empty">현재 실행·대기 태스크가 없습니다.</div>;
    }
    const selectedDetail = details.find(detail => detail.id === selectedTeamTaskId) ?? details[0];
    const selectedAccent = teamTaskStatusColor(selectedDetail);
    const selectedStatus = selectedDetail.isStale
      ? 'stale'
      : TEAM_TASK_STATUS_LABEL[selectedDetail.status] ?? selectedDetail.status;
    return (
      <div className="team-task-navigator-layout">
        <nav className="team-task-navigator" aria-label="프로바이더 작업 선택">
          {details.map(detail => {
            const accent = teamTaskStatusColor(detail);
            const isSelected = detail.id === selectedDetail.id;
            const statusLabel = detail.isStale ? 'stale' : TEAM_TASK_STATUS_LABEL[detail.status] ?? detail.status;
            return (
              <button
                key={detail.id}
                type="button"
                data-team-task-id={detail.id}
                data-team-task-provider={detail.provider}
                className="team-task-nav-item"
                aria-selected={isSelected}
                aria-controls="team-task-reader"
                onClick={() => setSelectedTeamTaskId(detail.id)}
                style={{ '--team-task-accent': accent } as React.CSSProperties}
              >
                <span className="team-task-nav-dot" style={{ background: accent }} aria-hidden="true" />
                <strong>{detail.provider}</strong>
                <span style={{ color: accent }}>{statusLabel}</span>
                <span>{detail.prompt.replace(/\s+/g, ' ')}</span>
                <small>{detail.progress == null ? '—' : `${detail.progress}%`}</small>
              </button>
            );
          })}
        </nav>
        <div
          ref={teamTaskReaderRef}
          id="team-task-reader"
          className="team-task-reader"
          data-selected-team-task={selectedDetail.id}
          tabIndex={0}
          onKeyDown={handleScrollableKeyDown}
        >
          <header className="team-task-reader-header" style={{ borderTopColor: selectedAccent }}>
            <div>
              <strong>{selectedDetail.provider}</strong>
              <span style={{ color: selectedAccent }}>{selectedStatus}</span>
              {selectedDetail.workflowStage && <span>{selectedDetail.workflowStage}</span>}
            </div>
            <span className="team-task-reader-progress">
              {selectedDetail.progress == null ? '진행률 —' : `${selectedDetail.progress}%`}
            </span>
          </header>
          <div className="team-task-reader-body">
            {selectedDetail.progress != null && (
              <div className="team-task-progress-track" aria-label={`실제 진행률 ${selectedDetail.progress}%`}>
                <div style={{ width: `${selectedDetail.progress}%`, background: selectedAccent }} />
              </div>
            )}
            <dl className="team-task-metadata">
              <div><dt>상태</dt><dd style={{ color: selectedAccent }}>{selectedStatus}</dd></div>
              {selectedDetail.workflowStage && <div><dt>단계</dt><dd>{selectedDetail.workflowStage}</dd></div>}
              <div><dt>최근 활동</dt><dd>{formatTaskActivityTime(selectedDetail.updatedAt)}</dd></div>
              <div><dt>태스크 ID</dt><dd>{selectedDetail.id}</dd></div>
            </dl>
            {selectedDetail.currentStep && (
              <div className="team-task-current-step"><span>현재 단계</span>{selectedDetail.currentStep}</div>
            )}
            {selectedDetail.evidence && (
              <div className={`team-task-evidence${selectedDetail.evidence.startsWith('오류') ? ' is-error' : ''}`}>
                <span>실행 근거</span>{selectedDetail.evidence}
              </div>
            )}
            <div className="team-task-copy-label">전체 작업 내용</div>
            <pre className="team-task-detail-copy">{selectedDetail.prompt}</pre>
          </div>
        </div>
      </div>
    );
  };

  // TEAM hover는 고정된 compact 크기이므로 transform 기반 추정 대신 실제 패널 크기로
  // 좌표를 clamp한다. 노드가 시뮬레이션 중 움직여도 네 모서리가 viewport 밖으로 빠지지 않는다.
  const teamHoverPanel = { width: 272, height: 132, gap: 46, gutter: 12 } as const;
  const teamHoverLeft = Math.max(
    teamHoverPanel.gutter,
    Math.min(
      hoverPos.x - teamHoverPanel.width / 2,
      dims.w - teamHoverPanel.width - teamHoverPanel.gutter,
    ),
  );
  const teamHoverPreferredTop = hoverPos.y + teamHoverPanel.gap + teamHoverPanel.height
    <= dims.h - teamHoverPanel.gutter
    ? hoverPos.y + teamHoverPanel.gap
    : hoverPos.y - teamHoverPanel.gap - teamHoverPanel.height;
  const teamHoverTop = Math.max(
    teamHoverPanel.gutter,
    Math.min(teamHoverPreferredTop, dims.h - teamHoverPanel.height - teamHoverPanel.gutter),
  );

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        data-group-alignment={groupAlignmentEnabled ? 'on' : 'off'}
        style={{ background: 'transparent', display: 'block' }}
        onMouseMove={handleSvgMouseMove}
      />

      {/* 실시간 활동 스트림 오버레이 (좌상단). HUD와 겹치지 않도록 상위 도크에서 명시적으로 연다. */}
      {showLiveActivityFeed && Object.keys(liveActivities).length > 0 && (
        <div className="graph-live-activity-feed" data-graph-fit-edge="left" style={{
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

      {/* 범례 — App HUD와 중복·겹침을 피하기 위해 필요할 때만 표시 */}
      {showGraphLegend && <div style={{
        position: 'absolute', bottom: 16, left: 16,
        display: 'flex', flexDirection: 'column', gap: 6,
        background: '#08081488', backdropFilter: 'blur(6px)',
        border: '1px solid #1a1a3a', borderRadius: 8, padding: '8px 12px',
        fontSize: 8.5, fontFamily: "'JetBrains Mono', monospace",
      }}>
        {/* 실제 엣지 렌더와 일치(2026-07-12): 연결선은 모두 점선이며, 활성=밝은 시안(opacity 1),
            대기=흐린 회색(opacity 0.25)으로 '밝기'로 구분된다. 이전 범례(작업중=실선, 대기=초록)는
            실제와 불일치였다. */}
        {[
          { color: '#29B6F6', label: '작업중 연결', dash: true, opacity: 1 },
          { color: '#5a6a80', label: '대기 연결', dash: true, opacity: 0.35 },
          { color: '#26C6DA', label: 'inter-session', dash: true, opacity: 0.8 },
          { color: '#FBBF24', label: '브로드캐스트', dash: true, opacity: 0.4 },
        ].map(({ color, label, dash, opacity }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="28" height="8">
              <line x1="0" y1="4" x2="28" y2="4"
                stroke={color} strokeWidth="1.5" strokeOpacity={opacity}
                strokeDasharray={dash ? '4,3' : '0'} />
            </svg>
            <span style={{ color, opacity }}>{label}</span>
          </div>
        ))}
        <div style={{ color: '#7a8aaa', marginTop: 2, borderTop: '1px solid #2a2a4a', paddingTop: 4 }}>
          <span style={{ color: '#9aaabb' }}>arc</span> = 성공률
        </div>
      </div>}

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
          className="graph-node-inspector"
          data-node-inspector={hoverNode.nodeType}
          role="region"
          aria-label={`${hoverNode.label} 작업 상세`}
          aria-hidden={hoverNode.nodeType === 'team' ? true : undefined}
          tabIndex={hoverNode.nodeType === 'team' ? -1 : 0}
          onMouseEnter={() => {
            hoverInspectorActiveRef.current = true;
            clearHoverClose();
          }}
          onMouseLeave={() => {
            hoverInspectorActiveRef.current = false;
            scheduleHoverClose();
          }}
          onPointerEnter={() => {
            hoverInspectorActiveRef.current = true;
            clearHoverClose();
          }}
          onPointerLeave={() => {
            hoverInspectorActiveRef.current = false;
            scheduleHoverClose();
          }}
          onFocusCapture={() => {
            hoverInspectorActiveRef.current = true;
            clearHoverClose();
          }}
          onBlurCapture={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              hoverInspectorActiveRef.current = false;
              scheduleHoverClose();
            }
          }}
          onWheel={event => event.stopPropagation()}
          onKeyDown={handleScrollableKeyDown}
          style={{
            position: 'absolute',
            left: hoverNode.nodeType === 'team'
              ? teamHoverLeft
              : Math.max(10, Math.min(hoverPos.x, dims.w - 10)),
            top: hoverNode.nodeType === 'team'
              ? teamHoverTop
              : Math.max(10, Math.min(hoverPos.y, dims.h - 10)),
            transform: hoverNode.nodeType === 'team'
              ? 'none'
              : hoverPos.x < 220
                ? 'translate(0, calc(-100% - 58px))'
                : hoverPos.x > dims.w - 220
                  ? 'translate(-100%, calc(-100% - 58px))'
                  : 'translate(-50%, calc(-100% - 58px))',
            background: '#08081e',
            border: `1px solid ${STATUS_COLOR[hoverNode.status] ?? '#334'}66`,
            borderRadius: 10,
            padding: hoverNode.nodeType === 'team' ? '8px 10px' : '10px 14px',
            fontSize: 'var(--nco-type-body)',
            color: '#bbb',
            zIndex: 200,
            boxShadow: `0 12px 40px #000000cc, 0 0 20px ${STATUS_COLOR[hoverNode.status] ?? '#000'}22`,
            minWidth: 220,
            width: hoverNode.nodeType === 'team' ? 'min(272px, calc(100vw - 28px))' : undefined,
            maxWidth: hoverNode.nodeType === 'team' ? 272 : 320,
            maxHeight: hoverNode.nodeType === 'team' ? 132 : 'min(72vh, 560px)',
            overflowY: hoverNode.nodeType === 'team' ? 'hidden' : 'auto',
            overscrollBehavior: 'contain',
            scrollbarGutter: 'stable',
            pointerEvents: hoverNode.nodeType === 'team' ? 'none' : 'auto',
            outline: 'none',
            fontFamily: 'var(--nco-font-ui)',
          }}
        >
          {/* 프로젝트 메시 노드 툴팁 */}
          {hoverNode.id.startsWith('sel-proj:') ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 16 }}>📁</span>
                <div>
                  <div style={{ color: '#FFB74D', fontWeight: 700, fontSize: 12 }}>
                    {hoverNode.label.replace(/^📁\s*/, '')}
                  </div>
                  <div style={{ color: '#6a7a8a', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>PROJECT MESH</div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#8a9aaa', background: '#100d00', borderRadius: 4, padding: '5px 8px' }}>
                <div>담당: <span style={{ color: '#FFB74Daa' }}>{hoverNode.provider ?? ''}</span></div>
              </div>
            </div>
          ) : hoverNode.nodeType === 'group-badge' ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 15, color: hoverNode.teamColor || '#5c6bc0' }}>◉</span>
                <div>
                  <div style={{ color: hoverNode.teamColor || '#5c6bc0', fontWeight: 700, fontSize: 12 }}>{hoverNode.label}</div>
                  <div style={{ color: '#6a7a8a', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>
                    {hoverNode.groupKind === 'host' ? 'COLLAPSED HOST GROUP' : 'COLLAPSED ORG GROUP'}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#8a9aaa' }}>
                멤버 {hoverNode.memberCount ?? 0}개{(hoverNode.workingCount ?? 0) > 0 ? ` · working ${(hoverNode.workingCount ?? 0)}개` : ''}
              </div>
              {hoverNode.groupKind === 'org' && hoverNode.qualityGrade && (
                <div style={{ fontSize: 11, color: qualityGradeColor(hoverNode.qualityGrade), marginTop: 4, fontFamily: 'var(--nco-font-mono)' }}>
                  품질 {hoverNode.qualityGrade} {hoverNode.score} · 직속 팀 {hoverNode.qualitySampleSize ?? 0}개 평균
                </div>
              )}
            </div>
          ) : hoverNode.nodeType === 'team' ? (
            /* 팀 노드 호버 — 그래프를 가리지 않는 짧은 상태 미리보기 */
            <div className="team-hover-preview">
              <div className="team-hover-heading">
                <span className="team-hover-mark" style={{ color: hoverNode.teamColor || '#8b5cf6' }}>▣</span>
                <div className="team-hover-title-wrap">
                  <div className="team-hover-title" style={{ color: hoverNode.teamColor || '#8b5cf6' }}>{hoverNode.label}</div>
                  <div className="team-hover-state">TEAM {hoverNode.status === 'working' ? '· 실행 중' : '· 대기'}</div>
                </div>
              </div>
              <div className="team-hover-live">
                <div className="team-hover-summary">
                  <span>실시간 작업</span>
                  <span>
                    실행 {hoverTeamTasks.filter(task => task.isExecuting && !task.isStale).length} · 대기/검토 {hoverTeamTasks.filter(task => !task.isExecuting).length} · 멤버 {(hoverNode.teamMembers ?? []).length}
                  </span>
                </div>
                {renderCompactTeamTaskRows(hoverTeamTasks)}
              </div>
            </div>
          ) : hoverNode.nodeType === 'org' ? (
            /* 회사(AX그룹) 노드 툴팁 */
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ fontSize: 15, color: '#a78bfa' }}>◉</span>
                <div>
                  <div style={{ color: '#a78bfa', fontWeight: 700, fontSize: 12 }}>{hoverNode.label}</div>
                  <div style={{ color: '#6a7a8a', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>COMPANY · AX GROUP</div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#8a9aaa' }}>소속 팀 {hoverNode.teamCount ?? 0}개</div>
              {hoverOrganizationScore ? (
                <div style={{ fontSize: 11, color: '#8a9aaa', marginTop: 4 }}>
                  회사 점수 <span style={{ color: '#e6e8f0' }}>{hoverOrganizationScore.grade} {hoverOrganizationScore.score}</span>
                  {' '}· 활성 직속 팀 {hoverOrganizationScore.teams}개 평균
                  {!!hoverOrganizationScore.belowTarget?.length && (
                    <div style={{ color: '#FFB74D', marginTop: 2 }}>90점 미만 {hoverOrganizationScore.belowTarget.length}팀</div>
                  )}
                </div>
              ) : hoverNode.isActive === false ? (
                <div style={{ fontSize: 11, color: '#8a94a6', marginTop: 4 }}>비활성 회사 · 점수 집계 제외</div>
              ) : null}
            </div>
          ) : hoverNode.nodeType === 'subagent' ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
                <span style={{ fontSize: 15, color: hoverNode.status === 'error' ? '#EF5350' : '#22d3ee' }}>⬢</span>
                <div>
                  <div style={{ color: '#c4b5fd', fontWeight: 700, fontSize: 12 }}>{hoverNode.label}</div>
                  <div style={{ color: '#6a7a8a', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>
                    SUBAGENT · {hoverNode.subagentSource ?? 'native'} · {hoverNode.subagentStatus ?? hoverNode.status}
                  </div>
                </div>
              </div>
              <div style={{ color: '#8a9aaa', fontSize: 11, lineHeight: 1.6 }}>
                <div>부모 태스크: <span style={{ color: '#aab4c0' }}>{hoverNode.parentTaskId ?? '-'}</span></div>
                <div>실행 주체: <span style={{ color: '#aab4c0' }}>{hoverNode.provider ?? '-'}</span></div>
                <div>협업 경로: <span style={{ color: hoverNode.subagentSource === 'nco-task' ? '#c4b5fd' : '#67e8f9' }}>{hoverNode.subagentSource === 'nco-task' ? 'NCO task 계보' : `CLI spawn · ${hoverNode.spawnedByCli || hoverNode.provider || '-'}`}</span></div>
                {hoverNode.externalAgentId && <div>CLI ID: <span style={{ color: '#aab4c0' }}>{hoverNode.externalAgentId}</span></div>}
              </div>
              {renderHoverTokenTelemetry(hoverNode)}
              {hoverNode.fullPrompt && (
                <div style={{ color: '#aaa', fontSize: 11, lineHeight: 1.6, wordBreak: 'break-all',
                  background: '#100b20', borderRadius: 5, padding: '6px 8px', marginTop: 7 }}>
                  {hoverNode.fullPrompt}
                </div>
              )}
            </div>
          ) : hoverNode.nodeType === 'task' ? (
            /* 태스크 노드 툴팁 (세포분열 버블) */
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 14 }}>⬡</span>
                <div>
                  <div style={{ color: hoverNode.recentDone ? '#78909C' : '#29B6F6', fontWeight: 700, fontSize: 12 }}>
                    {hoverNode.recentDone ? '✓ 완료' : '▶ 작업중'}
                  </div>
                  <div style={{ color: '#6a7a8a', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>{hoverNode.provider ?? ''}</div>
                </div>
              </div>
              <div style={{ color: '#aaa', fontSize: 11, lineHeight: 1.6, wordBreak: 'break-all',
                background: '#0a1020', borderRadius: 5, padding: '6px 8px', maxHeight: 120, overflowY: 'auto' }}>
                {hoverNode.fullPrompt || hoverNode.label || '(프롬프트 없음)'}
              </div>
              {renderHoverTokenTelemetry(hoverNode)}
            </div>
          ) : (hoverNode.nodeType === 'session' || hoverNode.nodeType === 'nco-session') ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span style={{ fontSize: 14, color: hoverNode.id.startsWith('host:') ? '#66BB6A' : hoverNode.id.startsWith('fleet:') ? '#29B6F6' : '#CE93D8' }}>
                  {hoverNode.id.startsWith('host:') ? '⌂' : hoverNode.id.startsWith('fleet:') ? '⬡' : '◈'}
                </span>
                <div>
                  <div style={{ color: '#c0d0e0', fontWeight: 700, fontSize: 12 }}>{hoverNode.label}</div>
                  <div style={{ color: '#5a6a7a', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>{hoverNode.host ?? ''}</div>
                </div>
                <div style={{ marginLeft: 'auto', fontSize: 10, fontFamily: 'var(--nco-font-mono)', color: hoverNode.status === 'online' || hoverNode.status === 'working' ? '#66BB6A' : '#37474F',
                  background: (hoverNode.status === 'online' || hoverNode.status === 'working' ? '#66BB6A' : '#37474F') + '18',
                  borderRadius: 3, padding: '1px 6px' }}>
                  {hoverNode.status}
                </div>
              </div>
              {hoverNode.cwd && (
                <div style={{ fontSize: 10, fontFamily: 'var(--nco-font-mono)', color: '#4a8a9a', background: '#081820', borderRadius: 4, padding: '4px 8px', marginBottom: 5,
                  overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  📁 {hoverNode.cwd}
                </div>
              )}
              {hoverNode.connectedSince && (
                <div style={{ fontSize: 10, color: '#5a6a7a', marginBottom: 4 }}>
                  연결: <span style={{ color: '#7a9aaa' }}>{hoverNode.connectedSince}</span>
                </div>
              )}
              {hoverNode.nodeType === 'nco-session' && (
                <div style={{ fontSize: 10, color: '#29B6F688', marginTop: 4 }}>NCO 에이전트 세션</div>
              )}
              {/* IS 활동 정보 */}
              {(() => {
                const isKey = hoverNode.label.toLowerCase();
                const isAct = isActivityMap.get(isKey);
                return isAct ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5,
                    background: '#091520', borderRadius: 4, padding: '3px 8px', fontSize: 10, fontFamily: 'var(--nco-font-mono)' }}>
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
              <div style={{ color: STATUS_COLOR[hoverNode.status], fontWeight: 700, fontSize: 12 }}>
                {hoverNode.label}
              </div>
              <div style={{ color: '#6a7a8a', fontSize: 10 }}>{hoverNode.role}</div>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
              <div style={{ color: '#FFD700', fontSize: 14, fontWeight: 800, fontFamily: 'var(--nco-font-mono)' }}>{hoverNode.score}</div>
              <div style={{ color: '#5a6a7a', fontSize: 10 }}>점수</div>
            </div>
          </div>

          {/* 상태 + 성공률 */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <div style={{
              background: STATUS_COLOR[hoverNode.status] + '18',
              border: `1px solid ${STATUS_COLOR[hoverNode.status]}44`,
              borderRadius: 4, padding: '2px 8px', fontSize: 10, fontFamily: 'var(--nco-font-mono)',
              color: STATUS_COLOR[hoverNode.status],
            }}>
              {hoverNode.status === 'working' ? '▶ 작업중' : hoverNode.status === 'idle' ? '● 대기중' : hoverNode.status === 'error' ? '✗ CB 차단' : '● 온라인'}
            </div>
            <div style={{ color: '#5a6a7a', fontSize: 10, alignSelf: 'center' }}>
              성공률 <span style={{ color: '#66BB6A' }}>{hoverNode.successRate}%</span>
            </div>
            <div style={{ color: '#5a6a7a', fontSize: 10, alignSelf: 'center', marginLeft: 'auto' }}>
              총 <span style={{ color: '#8898aa' }}>{hoverNode.taskCount}</span>건
            </div>
            {hoverNode.failedLast24h > 0 && (
              <div style={{ color: '#EF535088', fontSize: 10, alignSelf: 'center', marginLeft: 6 }}>
                24h실패 <span style={{ color: '#EF5350', fontWeight: 700 }}>{hoverNode.failedLast24h}</span>
              </div>
            )}
          </div>
          {renderHoverTokenTelemetry(hoverNode)}

          {/* 응답시간 지표 */}
          {(hoverNode.avgDurationMs > 0 || hoverNode.p95LatencyMs > 0) && (
            <div style={{ display: 'flex', gap: 10, marginBottom: 8, padding: '4px 6px', background: '#0a0a14', borderRadius: 4, fontSize: 10 }}>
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
              fontSize: 10, color: CB_COLOR[hoverNode.circuitState ?? 'closed'], lineHeight: 1.6,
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
                      color: '#EF5350', borderRadius: 3, padding: '2px 7px', fontSize: 10,
                      cursor: 'pointer', fontFamily: 'var(--nco-font-mono)',
                    }}
                    title="서킷브레이커를 수동으로 리셋합니다"
                  >
                    ↺ 리셋
                  </button>
                )}
              </div>
              <div style={{ color: '#EF535055', fontSize: 10, marginBottom: 3 }}>
                연속 실패 임계값 초과 → 에이전트 격리됨. 정상화 후 리셋 버튼으로 복구.
              </div>
              {hoverGateDisplay && (
                <div
                  data-gate-kind={hoverGateDisplay.kind}
                  style={{ color: hoverGateDisplay.hardBlock ? '#EF5350aa' : '#FFB74D', fontSize: 10, marginBottom: 3 }}
                >
                  게이트 분류: {hoverGateDisplay.badgeLabel} · {hoverGateDisplay.detail}
                </div>
              )}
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
              fontSize: 11, color: '#29B6F6', lineHeight: 1.6,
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
              <div style={{ color: '#2196F3', fontSize: 10, marginBottom: 3, letterSpacing: .5 }}>▶ 진행 중</div>
              {hoverTasks.running.map(t => (
                <div key={t.id} style={{ color: '#4fc3f7', fontSize: 11, padding: '2px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 대기 태스크 */}
          {hoverTasks.pending.length > 0 && (
            <div style={{ marginBottom: 6 }}>
              <div style={{ color: '#FFB74D', fontSize: 10, marginBottom: 3, letterSpacing: .5 }}>⏳ 대기 중</div>
              {hoverTasks.pending.map(t => (
                <div key={t.id} style={{ color: '#FFB74D88', fontSize: 11, padding: '2px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 완료 태스크 */}
          {hoverTasks.completed.length > 0 && (
            <div style={{ marginBottom: 4 }}>
              <div style={{ color: '#5a6a7a', fontSize: 10, marginBottom: 3, letterSpacing: .5 }}>✓ 최근 완료</div>
              {hoverTasks.completed.map(t => (
                <div key={t.id} style={{ color: '#6a7a8a', fontSize: 11, padding: '2px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 실패 태스크 */}
          {hoverTasks.failed.length > 0 && (
            <div>
              <div style={{ color: '#EF535088', fontSize: 10, marginBottom: 3, letterSpacing: .5 }}>✗ 최근 실패</div>
              {hoverTasks.failed.map(t => (
                <div key={t.id} style={{ color: '#EF535055', fontSize: 11, padding: '2px 0', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                  · {t.prompt?.slice(0, 50)}
                </div>
              ))}
            </div>
          )}

          {/* 태스크가 전혀 없는 경우 */}
          {hoverTasks.running.length === 0 && hoverTasks.pending.length === 0 &&
           hoverTasks.completed.length === 0 && hoverTasks.failed.length === 0 && (
            <div style={{ color: '#4a5a6a', fontSize: 11, textAlign: 'center', paddingTop: 4 }}>태스크 기록 없음</div>
          )}
          </>
          )}
          {(hoverNode.nodeType === 'task'
            || hoverNode.nodeType === 'subagent'
            || !!hoverNode.fullPrompt
            || !!hoverNode.currentTask) && (
            <button
              type="button"
              data-open-node-detail
              onClick={event => {
                event.stopPropagation();
                detailOpenerRef.current = event.currentTarget;
                clearHoverClose();
                setExpandedDetailId(hoverNode.id);
              }}
              style={{
                width: '100%', marginTop: 8, border: '1px solid #22d3ee55', borderRadius: 4,
                background: '#0a1929', color: '#67e8f9', padding: '5px 8px', cursor: 'pointer',
                font: "10px/1.3 var(--nco-font-mono)", letterSpacing: 0.3,
              }}
            >
              ↗ 전체 내용 보기
            </button>
          )}
        </div>
      )}

      {expandedDetailNode && (
        <div
          data-node-detail-overlay
          className="graph-detail-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeExpandedDetail();
          }}
        >
          <section
            ref={detailDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="graph-node-detail-title"
            aria-describedby="graph-node-detail-help"
            className="graph-detail-drawer"
            onMouseDown={event => event.stopPropagation()}
            onWheel={event => event.stopPropagation()}
            onKeyDown={handleDetailDialogKeyDown}
          >
            <header className="graph-detail-header">
              <span className="graph-detail-mark" style={{ color: expandedDetailNode.nodeType === 'team' ? '#a78bfa' : '#22d3ee' }}>
                {expandedDetailNode.nodeType === 'team' ? '▣' : '◈'}
              </span>
              <div className="graph-detail-heading">
                <h2 id="graph-node-detail-title">
                  {expandedDetailNode.label}
                </h2>
                <div>
                  {expandedDetailNode.nodeType === 'team'
                    ? 'TEAM · 작업 현황'
                    : `${expandedDetailNode.nodeType.toUpperCase()} · ${expandedDetailNode.provider || expandedDetailNode.role || '작업 상세'}`}
                </div>
              </div>
              <span className="graph-detail-status" style={{ color: STATUS_COLOR[expandedDetailNode.status] ?? '#94a3b8' }}>
                {expandedDetailNode.status}
              </span>
              <button
                ref={detailCloseButtonRef}
                type="button"
                aria-label="전체 내용 닫기"
                className="graph-detail-close"
                onClick={closeExpandedDetail}
              >
                ×
              </button>
            </header>

            <div
              ref={detailScrollRef}
              data-node-detail-scroll
              tabIndex={0}
              onKeyDown={handleScrollableKeyDown}
              className="graph-detail-body"
            >
              {expandedDetailNode.nodeType === 'team' ? (
                <div className="team-detail-content">
                  <div className="team-detail-summary" aria-label="팀 태스크 요약">
                    <span><small>실행</small><strong style={{ color: '#22d3ee' }}>{expandedTeamTasks.filter(task => task.isExecuting && !task.isStale).length}</strong></span>
                    <span><small>검토/대기</small><strong style={{ color: '#a78bfa' }}>{expandedTeamTasks.filter(task => !task.isExecuting).length}</strong></span>
                    <span><small>stale</small><strong style={{ color: '#f59e0b' }}>{expandedTeamTasks.filter(task => task.isStale).length}</strong></span>
                  </div>
                  {expandedTeamScore ? (
                    <div className="team-detail-score">
                      운영 품질점수 <strong style={{ color: '#e2e8f0' }}>{expandedTeamScore.grade} {expandedTeamScore.score}</strong>
                      {' '}· 완료율 {expandedTeamScore.completion}% · {expandedTeamScore.sample ?? 'all'} n={expandedTeamScore.n ?? 0}
                    </div>
                  ) : expandedDetailNode.isActive === false ? (
                    <div className="team-detail-inactive">비활성 팀 · 점수 집계 제외</div>
                  ) : null}
                  <div className="team-detail-workflow" aria-label="워크플로우 단계 현황">
                    {TEAM_STAGES.map(stage => {
                      const value = expandedDetailNode.teamWorkflow?.[stage];
                      return (
                        <div key={stage} className="team-detail-stage">
                          <div>{TEAM_STAGE_LABEL[stage]}</div>
                          <div>
                            <span style={{ color: value?.running ? '#22d3ee' : undefined }}>▶{value?.running ?? 0}</span>
                            {' '}<span style={{ color: value?.completed ? '#4CAF50' : undefined }}>✓{value?.completed ?? 0}</span>
                            {' '}<span style={{ color: value?.failed ? '#ef4444' : undefined }}>✗{value?.failed ?? 0}</span>
                            {' '}⏸{value?.pending ?? 0}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="team-detail-section-heading">
                    <span>프로바이더 작업</span>
                    <small>작업을 선택하면 원문과 실행 근거를 확인합니다</small>
                  </div>
                  {renderExpandedTeamTaskRows(expandedTeamTasks)}
                </div>
              ) : (
                <div className="graph-detail-copy-wrap">
                  <div className="graph-detail-copy-label">전체 작업 내용</div>
                  <pre className="graph-detail-copy">
                    {expandedDetailNode.fullPrompt || expandedDetailNode.currentTask || expandedDetailNode.label || '(내용 없음)'}
                  </pre>
                  {(expandedDetailNode.taskId || expandedDetailNode.parentTaskId) && (
                    <div className="graph-detail-task-id">
                      task · {expandedDetailNode.taskId || expandedDetailNode.parentTaskId}
                    </div>
                  )}
                </div>
              )}
            </div>

            <footer id="graph-node-detail-help" className="graph-detail-footer">
              휠/트랙패드 · PageUp/PageDown · Home/End로 이동 · Esc로 닫기
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
