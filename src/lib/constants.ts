/**
 * NCO Dashboard 중앙화 상수 파일
 * 모든 전역 상수를 이 파일에서 관리합니다.
 *
 * @module constants
 */

import type { AIProvider } from '../types/ai-provider';
import {
  ALL_AI_PROVIDERS,
  AI_PROVIDER_DISPLAY_NAMES as CENTRAL_DISPLAY_NAMES,
  AI_PROVIDER_SHORT_NAMES as CENTRAL_SHORT_NAMES,
  AI_PROVIDER_ICONS as CENTRAL_ICONS
} from '../types/ai-provider';

// ============================================================================
// AI Provider Constants
// ============================================================================

/**
 * 지원되는 AI Provider ID 목록
 * RE-EXPORTED from ai-provider.ts for backwards compatibility
 *
 * @see src/types/ai-provider.ts - Single source of truth
 */
export const AI_PROVIDER_IDS = ALL_AI_PROVIDERS;

/**
 * 비활성화된 AI Provider 목록
 * 실패율이 높거나 안정성 문제가 있는 프로바이더
 */
export const DISABLED_AI_PROVIDERS = [
  // Currently no disabled providers - codex re-enabled 2026-01-07
] as const;

export type AIProviderId = typeof AI_PROVIDER_IDS[number];

/**
 * AI 지능 순위 (높을수록 복잡한 작업에 적합)
 */
export const AI_INTELLIGENCE_RANKING: Record<AIProvider, number> = {
  'gemini': 85,
  'gemini-api': 85,
  'codex': 75, // Re-enabled: code generation specialist
  'ollama': 70,
  'claude-code': 95,
  'copilot': 75,
  'cursor-agent': 78,
  'aider': 82,
  'opencode': 90, // Super provider: 75+ LLMs, antigravity quota rotation, Sisyphus agents
};

/**
 * AI Provider 표시 이름
 * RE-EXPORTED from ai-provider.ts for backwards compatibility
 */
export const AI_DISPLAY_NAMES = CENTRAL_DISPLAY_NAMES;

/**
 * AI Provider 단축 이름 (3글자)
 * RE-EXPORTED from ai-provider.ts for backwards compatibility
 */
export const AI_SHORT_NAMES = CENTRAL_SHORT_NAMES;

/**
 * AI Provider 아이콘/이모지
 * RE-EXPORTED from ai-provider.ts for backwards compatibility
 */
export const AI_ICONS = CENTRAL_ICONS;
export { ALL_AI_PROVIDERS };

/**
 * AI Provider 색상 (bg, border, text 클래스)
 */
export const AI_PROVIDER_COLORS: Record<AIProvider, { bg: string; border: string; text: string }> = {
  'gemini': { bg: 'bg-blue-500/20', border: 'border-blue-500', text: 'text-blue-400' },
  'gemini-api': { bg: 'bg-teal-500/20', border: 'border-teal-500', text: 'text-teal-400' },
  'codex': { bg: 'bg-green-500/20', border: 'border-green-500', text: 'text-green-400' },
  'claude-code': { bg: 'bg-purple-500/20', border: 'border-purple-500', text: 'text-purple-400' },
  'copilot': { bg: 'bg-cyan-500/20', border: 'border-cyan-500', text: 'text-cyan-400' },
  'cursor-agent': { bg: 'bg-pink-500/20', border: 'border-pink-500', text: 'text-pink-400' },
  'ollama': { bg: 'bg-amber-500/20', border: 'border-amber-500', text: 'text-amber-400' },
  'aider': { bg: 'bg-orange-500/20', border: 'border-orange-500', text: 'text-orange-400' },
  'opencode': { bg: 'bg-gradient-to-r from-purple-500/20 to-blue-500/20', border: 'border-purple-500', text: 'text-purple-400' },
};

/**
 * AI Provider Hex 색상 (inline style용)
 */
export const AI_HEX_COLORS: Record<AIProvider, string> = {
  'gemini': '#3B82F6',      // blue-500
  'gemini-api': '#14B8A6',  // teal-500
  'codex': '#22C55E',       // green-500
  'claude-code': '#A855F7', // purple-500
  'copilot': '#06B6D4',     // cyan-500
  'cursor-agent': '#EC4899', // pink-500
  'ollama': '#F59E0B',      // amber-500
  'aider': '#F97316',       // orange-500
  'opencode': '#8B5CF6',    // violet-500
};

// ============================================================================
// Task Status Constants
// ============================================================================

/**
 * 태스크 상태 목록
 */
export const TASK_STATUSES = [
  'queued',
  'active',
  'completed',
  'failed',
  'delayed',
  'paused',
] as const;

export type TaskStatusType = typeof TASK_STATUSES[number];

/**
 * 태스크 상태별 색상 (Tailwind 클래스)
 */
export const TASK_STATUS_COLORS: Record<TaskStatusType, string> = {
  queued: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',
  active: 'bg-blue-500/20 text-blue-400 border-blue-500/50',
  completed: 'bg-green-500/20 text-green-400 border-green-500/50',
  failed: 'bg-red-500/20 text-red-400 border-red-500/50',
  delayed: 'bg-orange-500/20 text-orange-400 border-orange-500/50',
  paused: 'bg-gray-500/20 text-gray-400 border-gray-500/50',
};

/**
 * 우선순위 레벨
 */
export const PRIORITY_LEVELS = ['low', 'normal', 'high', 'urgent'] as const;
export type PriorityLevel = typeof PRIORITY_LEVELS[number];

/**
 * 우선순위별 가중치
 */
export const PRIORITY_WEIGHTS: Record<PriorityLevel, number> = {
  low: 1,
  normal: 5,
  high: 10,
  urgent: 20,
};

// ============================================================================
// API Constants
// ============================================================================

/**
 * API 기본 URL
 */
export const API_BASE_URL = '/api';

/**
 * NCO Gateway URL
 */
export const NCO_GATEWAY_URL = 'http://localhost:6200';

/**
 * NCO WebSocket URL
 */
export const NCO_WEBSOCKET_URL = 'ws://localhost:6201';

/**
 * Dashboard URL
 */
export const DASHBOARD_URL = 'http://localhost:6260';

/**
 * API 타임아웃 (ms)
 */
export const API_TIMEOUTS = {
  default: 30000,
  long: 60000,
  streaming: 120000,
  upload: 300000,
} as const;

/**
 * API 재시도 설정
 */
export const API_RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
} as const;

// ============================================================================
// Rate Limit Constants
// ============================================================================

/**
 * Rate Limit 쿨다운 시간 (ms)
 */
export const RATE_LIMIT_COOLDOWNS = {
  quota_exceeded: 10 * 60 * 1000, // 10분
  resource_exhausted: 1 * 60 * 1000, // 1분
  too_many_requests: 1 * 60 * 1000, // 1분
  default: 5 * 60 * 1000, // 5분
} as const;

/**
 * Rate Limit 감지 패턴
 */
export const RATE_LIMIT_PATTERNS = [
  'quota_exceeded',
  'rate_limit',
  '429',
  'too many requests',
  'limit reached',
  'resource_exhausted',
  'rpm exceeded',
  'tokens per minute',
  'requests per minute',
] as const;

// ============================================================================
// Chat Constants
// ============================================================================

/**
 * 채팅 모드 목록
 */
export const CHAT_MODES = [
  'individual',
  'parallel',
  'discussion',
  'consensus',
  'delegation',
  'agent',
] as const;

export type ChatMode = typeof CHAT_MODES[number];

/**
 * 채팅 모드별 설명
 */
export const CHAT_MODE_DESCRIPTIONS: Record<ChatMode, { title: string; description: string }> = {
  individual: {
    title: 'Individual',
    description: 'Chat with a single AI',
  },
  parallel: {
    title: 'Parallel',
    description: 'Send to multiple AIs simultaneously',
  },
  discussion: {
    title: 'Discussion',
    description: 'Multi-AI discussion with turns',
  },
  consensus: {
    title: 'Consensus',
    description: 'AIs reach agreement on topic',
  },
  delegation: {
    title: 'Delegation',
    description: 'Smart router delegates to best AI',
  },
  agent: {
    title: 'Agent',
    description: 'Autonomous agent mode',
  },
};

/**
 * 최대 메시지 길이
 */
export const MAX_MESSAGE_LENGTH = 100000;

/**
 * 기본 채팅 설정
 */
export const DEFAULT_CHAT_SETTINGS = {
  temperature: 0.7,
  maxTokens: 4096,
  topP: 1,
  frequencyPenalty: 0,
  presencePenalty: 0,
} as const;

// ============================================================================
// UI Constants
// ============================================================================

/**
 * 폴링 간격 (ms)
 */
export const POLLING_INTERVALS = {
  fast: 1000,
  normal: 5000,
  slow: 10000,
  veryFast: 500,
} as const;

/**
 * 애니메이션 지속 시간 (ms)
 */
export const ANIMATION_DURATIONS = {
  fast: 150,
  normal: 300,
  slow: 500,
} as const;

/**
 * 토스트 지속 시간 (ms)
 */
export const TOAST_DURATIONS = {
  success: 3000,
  error: 5000,
  warning: 4000,
  info: 3000,
} as const;

/**
 * 페이지네이션 기본값
 */
export const PAGINATION_DEFAULTS = {
  pageSize: 20,
  pageSizeOptions: [10, 20, 50, 100],
} as const;

/**
 * 브레이크포인트 (px)
 */
export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

// ============================================================================
// Storage Keys
// ============================================================================

/**
 * LocalStorage 키
 */
export const STORAGE_KEYS = {
  language: 'nco-dashboard-language',
  theme: 'nco-dashboard-theme',
  sidebarCollapsed: 'nco-sidebar-collapsed',
  chatHistory: 'nco-chat-history',
  preferences: 'nco-preferences',
  recentWorkspaces: 'nco-recent-workspaces',
  rateLimitState: 'nco-rate-limit-state',
} as const;

// ============================================================================
// P0 Integration Feature Flags
// ============================================================================

/**
 * P0 Open-Source Integration feature flag keys
 * Corresponds to .nco-workspace/feature-flags.json → pdca_p0_integration
 */
export const P0_FEATURE_FLAGS = {
  MILLION_JS: 'pdca_p0_integration.millionJs.enabled',
  QDRANT: 'pdca_p0_integration.qdrant.enabled',
  OTEL: 'pdca_p0_integration.opentelemetry.enabled',
} as const;

// ============================================================================
// Severity Constants
// ============================================================================

/**
 * 심각도 레벨
 */
export const SEVERITY_LEVELS = ['low', 'medium', 'high', 'critical'] as const;
export type SeverityLevel = typeof SEVERITY_LEVELS[number];

/**
 * 심각도별 색상
 */
export const SEVERITY_COLORS: Record<SeverityLevel, string> = {
  low: 'bg-green-600/20 text-green-300',
  medium: 'bg-yellow-600/20 text-yellow-300',
  high: 'bg-orange-600/20 text-orange-300',
  critical: 'bg-red-600/20 text-red-300',
};

/**
 * 이슈 우선순위
 */
export const ISSUE_PRIORITIES = ['P0', 'P1', 'P2', 'P3'] as const;
export type IssuePriority = typeof ISSUE_PRIORITIES[number];

// ============================================================================
// File Types
// ============================================================================

/**
 * 지원 언어 확장자
 */
export const LANGUAGE_EXTENSIONS: Record<string, string> = {
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.json': 'json',
  '.md': 'markdown',
  '.css': 'css',
  '.scss': 'scss',
  '.html': 'html',
  '.py': 'python',
  '.go': 'go',
  '.rs': 'rust',
  '.java': 'java',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.xml': 'xml',
  '.sql': 'sql',
  '.sh': 'shell',
  '.bash': 'shell',
};

/**
 * 이미지 확장자
 */
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico'] as const;

/**
 * 바이너리 확장자 (읽기 불가)
 */
export const BINARY_EXTENSIONS = [
  '.exe', '.dll', '.so', '.dylib',
  '.zip', '.tar', '.gz', '.rar',
  '.pdf', '.doc', '.docx',
  '.woff', '.woff2', '.ttf', '.otf',
] as const;

// ============================================================================
// Realtime Discussion Constants
// ============================================================================

/**
 * 기본 모드 설정 (realtime discussion first)
 */
export const DEFAULT_MODE = 'realtime';
export const REALTIME_FIRST = true;

/**
 * 기본 페이지 (실시간 토론 로비)
 */
export const DEFAULT_PAGE = 'discussion-lobby';

/**
 * 실시간 토론 설정
 */
export const REALTIME_CONFIG = {
  autoConnect: true,
  autoCreateSession: false, // User manually starts discussion
  defaultParticipants: ['gemini', 'claude-code'] as AIProvider[],
  enableAnalysis: true,
  minParticipants: 2,
  maxParticipants: 9, // All AI providers
  defaultRounds: 3,
  defaultTimeLimit: 30, // minutes
  defaultTokenBudget: 10000,
} as const;

// ============================================================================
// Default Export
// ============================================================================

export default {
  AI_PROVIDER_IDS,
  AI_INTELLIGENCE_RANKING,
  AI_DISPLAY_NAMES,
  AI_ICONS,
  TASK_STATUSES,
  TASK_STATUS_COLORS,
  PRIORITY_LEVELS,
  PRIORITY_WEIGHTS,
  API_BASE_URL,
  NCO_GATEWAY_URL,
  NCO_WEBSOCKET_URL,
  API_TIMEOUTS,
  API_RETRY_CONFIG,
  RATE_LIMIT_COOLDOWNS,
  RATE_LIMIT_PATTERNS,
  CHAT_MODES,
  CHAT_MODE_DESCRIPTIONS,
  MAX_MESSAGE_LENGTH,
  DEFAULT_CHAT_SETTINGS,
  POLLING_INTERVALS,
  ANIMATION_DURATIONS,
  TOAST_DURATIONS,
  PAGINATION_DEFAULTS,
  BREAKPOINTS,
  STORAGE_KEYS,
  SEVERITY_LEVELS,
  SEVERITY_COLORS,
  ISSUE_PRIORITIES,
  LANGUAGE_EXTENSIONS,
  IMAGE_EXTENSIONS,
  BINARY_EXTENSIONS,
  DEFAULT_MODE,
  REALTIME_FIRST,
  DEFAULT_PAGE,
  REALTIME_CONFIG,
};
// HMR Test - Sun Jan 25 19:40:45 KST 2026

