/**
 * AI Provider Types
 *
 * Central definition for AI provider types to avoid circular dependencies.
 */

export type AIProvider = 'gemini' | 'gemini-api' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent' | 'aider' | 'opencode';

/**
 * ALL_AI_PROVIDERS in canonical display order
 *
 * Order matches CLI statusline (nco-statusline.sh):
 * 1. Commander (claude-code) - Primary decision maker
 * 2. Supervisors (gemini, gemini-api) - Task supervision
 * 3. Workers (codex, ollama, copilot, aider) - Task execution
 * 4. Analyst (cursor-agent) - Code analysis
 * 5. Super Provider (opencode) - Fallback with 75+ LLMs
 */
export const ALL_AI_PROVIDERS: AIProvider[] = [
  'claude-code',   // Commander
  'gemini',        // Supervisor
  'gemini-api',    // Supervisor
  'codex',         // Worker
  'ollama',        // Worker
  'copilot',       // Worker
  'cursor-agent',  // Analyst
  'aider',         // Worker
  'opencode',      // Super Provider
];

/**
 * AI Provider Display Names (CENTRALIZED)
 */
export const AI_PROVIDER_DISPLAY_NAMES: Record<AIProvider, string> = {
  'gemini': 'Gemini',
  'gemini-api': 'Gemini API',
  'codex': 'Codex',
  'ollama': 'Ollama',
  'claude-code': 'Claude Code',
  'copilot': 'GitHub Copilot',
  'cursor-agent': 'Cursor Agent',
  'aider': 'Aider',
  'opencode': 'OpenCode',
};

/**
 * AI Provider Short Names (CENTRALIZED)
 * 3-character abbreviations for compact display
 * MUST match CLI statusline (nco-statusline.sh)
 */
export const AI_PROVIDER_SHORT_NAMES: Record<AIProvider, string> = {
  'gemini': 'Gem',
  'gemini-api': 'GmA',
  'codex': 'Cdx',
  'ollama': 'Oll',
  'claude-code': 'Cla',
  'copilot': 'Cop',
  'cursor-agent': 'Cur',
  'aider': 'Aid',
  'opencode': 'Opn',
};

/**
 * AI Provider Icons (CENTRALIZED)
 * Emoji icons for visual identification
 */
export const AI_PROVIDER_ICONS: Record<AIProvider, string> = {
  'gemini': '💎',
  'gemini-api': '💎',
  'codex': '🤖',
  'ollama': '🦙',
  'claude-code': '🧠',
  'copilot': '✈️',
  'cursor-agent': '🖱️',
  'aider': '🔧',
  'opencode': '🚀',
};

/**
 * AI Provider Priority for task assignment
 * Higher number = higher priority for task assignment
 */
export const AI_PROVIDER_PRIORITY: Record<AIProvider, number> = {
  'claude-code': 95,   // Primary - highest intelligence
  'opencode': 90,      // Super provider fallback
  'gemini': 85,        // High capability
  'gemini-api': 85,    // High capability
  'codex': 83,         // Code generation
  'aider': 82,         // Code editing
  'cursor-agent': 78,  // IDE integration
  'copilot': 75,       // Completion-focused
  'ollama': 70,        // Local model
};

/**
 * Primary/Fallback 프로바이더 전략
 * Claude Code (primary) + OpenCode (fallback)
 */
export const PROVIDER_FALLBACK_MAP: Record<AIProvider, AIProvider | null> = {
  'claude-code': 'opencode',  // Claude 실패시 OpenCode로 폴백
  'gemini': 'opencode',       // Gemini 실패시 OpenCode로 폴백
  'gemini-api': 'opencode',
  'codex': 'opencode',
  'ollama': null,             // 로컬 모델은 폴백 없음
  'copilot': 'opencode',
  'cursor-agent': 'opencode',
  'aider': 'opencode',
  'opencode': null,           // OpenCode는 최종 폴백 (추가 폴백 없음)
};

/**
 * 슈퍼 프로바이더 설정
 */
export const SUPER_PROVIDER_CONFIG = {
  primary: 'claude-code' as AIProvider,
  fallback: 'opencode' as AIProvider,
  // OpenCode가 지원하는 모델들 (antigravity + oh-my-opencode)
  opencodeModels: [
    'antigravity-claude-opus-4-5-thinking',
    'antigravity-claude-sonnet-4-5-thinking',
    'antigravity-gemini-3-pro',
    'antigravity-gemini-3-flash',
    'gemini-2.5-flash-preview',
    'gemini-2.5-pro-preview',
    'gemini-3-flash-preview',
    'gemini-3-pro-preview',
  ],
};

// ============================================================================
// CENTRALIZED AI STATUS SYSTEM (v2.0)
// Single source of truth for all AI provider status
// ============================================================================

/**
 * Canonical AI Provider Status (SINGLE SOURCE OF TRUTH)
 *
 * ALL components MUST use these status values.
 * Do NOT create local status types.
 */
export type AIProviderStatusType =
  | 'idle'          // Connected but not working
  | 'working'       // Actively processing a task
  | 'rate_limited'  // Rate limited (cooldown active)
  | 'offline'       // Not available / daemon not running
  | 'error'         // Error state
  | 'connecting';   // Attempting to connect

/**
 * Status priority for sorting (higher = more important to show)
 */
export const AI_STATUS_PRIORITY: Record<AIProviderStatusType, number> = {
  working: 6,       // Show working AIs first
  error: 5,         // Errors need attention
  rate_limited: 4,  // Rate limited needs awareness
  connecting: 3,    // Transitional state
  idle: 2,          // Ready to work
  offline: 1,       // Not available
};

/**
 * Status colors for UI consistency
 *
 * Color scheme matches CLI statusline (nco-statusline.sh):
 * - GREEN = working (actively processing)
 * - CYAN = idle/ready (available for tasks)
 * - YELLOW = rate-limited (cooldown active)
 * - GRAY = offline/unavailable
 * - RED = error (needs attention)
 *
 * Colors are unified with CLI statusline for consistency.
 */
export const AI_STATUS_COLORS: Record<AIProviderStatusType, { bg: string; text: string; border: string; dot: string }> = {
  working: { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/50', dot: 'bg-green-500' },
  idle: { bg: 'bg-cyan-500/20', text: 'text-cyan-400', border: 'border-cyan-500/50', dot: 'bg-cyan-500' },
  rate_limited: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/50', dot: 'bg-yellow-500' },
  connecting: { bg: 'bg-cyan-500/20', text: 'text-cyan-400', border: 'border-cyan-500/50', dot: 'bg-cyan-500' },
  error: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/50', dot: 'bg-red-500' },
  offline: { bg: 'bg-gray-500/20', text: 'text-gray-400', border: 'border-gray-500/50', dot: 'bg-gray-500' },
};

/**
 * Status labels for display
 */
export const AI_STATUS_LABELS: Record<AIProviderStatusType, { en: string; ko: string }> = {
  working: { en: 'Working', ko: '작업 중' },
  idle: { en: 'Idle', ko: '대기 중' },
  rate_limited: { en: 'Rate Limited', ko: '제한됨' },
  connecting: { en: 'Connecting', ko: '연결 중' },
  error: { en: 'Error', ko: '오류' },
  offline: { en: 'Offline', ko: '오프라인' },
};

/**
 * Active task information
 */
export interface ActiveTaskInfo {
  taskId: string;
  taskName: string;
  startedAt: string;
  durationMs?: number;
  progress?: number;    // 0-100
  prompt?: string;      // Truncated prompt preview
}

/**
 * Centralized AI Provider Status Information
 *
 * This is the CANONICAL format for AI status.
 * All components should transform their data to this format.
 */
export interface AIProviderStatusInfo {
  provider: AIProvider;
  status: AIProviderStatusType;

  // Connection info
  isConnected: boolean;
  lastSeen?: string;          // ISO timestamp
  heartbeatMs?: number;       // Latency

  // Task info
  activeTask?: ActiveTaskInfo;
  queueLength: number;
  completedTasks: number;

  // Rate limit info
  isRateLimited: boolean;
  rateLimitEndsAt?: string;   // ISO timestamp
  rateLimitReason?: string;

  // Performance metrics
  avgResponseTimeMs?: number;
  successRate?: number;       // 0-100

  // Error info
  lastError?: string;
  errorCount?: number;

  // Metadata
  updatedAt: string;          // ISO timestamp
}

/**
 * Summary of all AI providers status (for dashboard)
 */
export interface AIStatusSummary {
  total: number;
  working: number;
  idle: number;
  rateLimited: number;
  offline: number;
  error: number;
  connecting: number;
  totalQueueLength: number;
  totalCompletedTasks: number;
}

/**
 * Calculate status summary from provider list
 */
export function calculateAIStatusSummary(providers: AIProviderStatusInfo[]): AIStatusSummary {
  return providers.reduce(
    (acc, p) => {
      acc.total++;
      // Map status to summary property (rate_limited -> rateLimited)
      switch (p.status) {
        case 'working':
          acc.working++;
          break;
        case 'idle':
          acc.idle++;
          break;
        case 'rate_limited':
          acc.rateLimited++;
          break;
        case 'offline':
          acc.offline++;
          break;
        case 'error':
          acc.error++;
          break;
        case 'connecting':
          acc.connecting++;
          break;
      }
      acc.totalQueueLength += p.queueLength;
      acc.totalCompletedTasks += p.completedTasks;
      return acc;
    },
    {
      total: 0,
      working: 0,
      idle: 0,
      rateLimited: 0,
      offline: 0,
      error: 0,
      connecting: 0,
      totalQueueLength: 0,
      totalCompletedTasks: 0,
    } as AIStatusSummary
  );
}

/**
 * Determine provider status from various data sources
 * This is the CANONICAL status determination logic.
 *
 * IMPORTANT: Default to 'idle' (not 'offline') when isDaemonRunning is undefined.
 * This prevents UI flickering during page navigation when status is unknown.
 * Only return 'offline' when we EXPLICITLY know daemon is not running (isDaemonRunning === false).
 */
export function determineProviderStatus(options: {
  isDaemonRunning?: boolean;
  isRateLimited?: boolean;
  hasActiveTask?: boolean;
  hasError?: boolean;
  isConnecting?: boolean;
  lastSeenMs?: number;  // Time since last heartbeat
}): AIProviderStatusType {
  const { isDaemonRunning, isRateLimited, hasActiveTask, hasError, isConnecting, lastSeenMs } = options;

  // Priority order: error > rate_limited > working > connecting > idle > offline
  if (hasError) return 'error';
  if (isRateLimited) return 'rate_limited';
  if (hasActiveTask) return 'working';
  if (isConnecting) return 'connecting';

  // Check if daemon is offline (not seen for >30s)
  // BUT only if we have explicit lastSeenMs data (not undefined)
  if (lastSeenMs !== undefined && lastSeenMs > 30000) return 'offline';

  // EXPLICIT false = we know daemon is not running
  if (isDaemonRunning === false) return 'offline';

  // isDaemonRunning === true OR undefined (unknown) = assume idle
  // This prevents flickering during page navigation when status is temporarily unknown
  // "Unknown" is treated as "available" to provide better UX
  return 'idle';
}
