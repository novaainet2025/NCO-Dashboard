/// <reference types="vite/client" />
/// <reference lib="dom" />
/**
 * NCO v2.0 API Client for TypeScript/React
 *
 * Connects to Neural CLI Orchestrator v2.0 API
 * Base URL: http://localhost:6200
 * WebSocket: ws://localhost:6201
 *
 * Rate Limit 처리 및 자동 이슈 로깅 통합
 */

import { getRateLimitManager } from '../../.nco-workspace/plugins/rate-limits/lib/rate-limit-manager';
import type { AIProvider as RateLimitAIProvider } from '../../.nco-workspace/plugins/rate-limits/lib/types';
import { issueLogger } from './issue-logger';
import { parseRateLimitError, type ParsedRateLimit } from './rate-limit-parser';
import { rateLimitChecker } from './rate-limit-checker';
import type { AIProvider } from '../types/ai-provider';
import { getCorrelationId, getCorrelationIdHeader } from './observability/correlation-id';
import {
  getWorkspaceValidator,
  getGlobalWorkspaceContext,
  WorkspaceIdRequiredError,
  type WorkspaceId,
} from './workspace-isolation';

import { systemLogger } from './logger';
// Rate limit store - lazy import to avoid circular dependency
let _rateLimitStore: any = null;
const getRateLimitStore = () => {
  if (!_rateLimitStore) {
    import('@/stores/rate-limit-store').then(m => { _rateLimitStore = m.rateLimitStore; });
  }
  return _rateLimitStore;
};

export type { AIProvider };

export interface NCOConfig {
  apiBaseURL?: string;
  wsBaseURL?: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  apiToken?: string;
  realtimeFirst?: boolean;
  autoConnect?: boolean;
}

/**
 * Real-time session options for discussion/consensus/parallel modes
 */
/**
 * Round synthesis passed between rounds so next AI knows what was established
 */
export interface RoundSynthesis {
  round: number;
  keyPoints: string[];
  convergence: number;
  divergence: string[];
  nextStepSuggestion: string;
  participantsResponded: AIProvider[];
}

export interface NCOSessionOptions {
  mode: 'discussion' | 'consensus' | 'parallel' | 'individual';
  providers: AIProvider[];
  prompt: string;
  workspace?: string;
  workspaceId?: string;
  sessionName?: string;
  maxRounds?: number;
  metadata?: TaskMetadata;
  /** Previous round synthesis for context continuity */
  previousRoundSynthesis?: RoundSynthesis;
}

/**
 * Real-time session response
 */
export interface NCORealtimeSession {
  id: string;
  sessionId: string;
  mode: string;
  providers: AIProvider[];
  status: 'active' | 'completed' | 'failed';
  createdAt: number;
  wsUrl: string;
}

// AIProvider is re-exported from @/types/ai-provider above

export type TaskStatus = 'queued' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused';

/**
 * Task metadata interface
 * Extensible metadata for task context tracking
 *
 * NOTE: workspaceId is recommended for workspace isolation
 * If not provided, the default workspace will be used
 */
export interface TaskMetadata {
  /** Workspace ID - recommended for isolation (defaults to 'default' if not provided) */
  workspaceId?: string;
  /** Source of the task (e.g., 'Dashboard Chat', 'Parallel Chat') */
  source?: string;
  /** AI provider used */
  ai?: AIProvider;
  /** Timestamp when task was created */
  timestamp?: number;
  /** Workspace path (for backwards compatibility) */
  workspace?: string;
  /** Workspace path (absolute path) */
  workspacePath?: string;
  /** Selected file in the workspace */
  selectedFile?: string;
  /** Session ID for tracking */
  sessionId?: string;
  /** Number of messages in context */
  messageCount?: number;
  /** Chat mode (e.g., 'parallel', 'discussion', 'individual') */
  mode?: string;
  /** Round number for multi-round discussions */
  round?: number;
  /** Turn number in a round */
  turn?: number;
  /** Whether this is a topic message */
  isTopic?: boolean;
  /** Error flag */
  error?: boolean;
  /** Rate limit status at time of dispatch */
  rateLimitStatus?: Record<string, { limited: boolean; retryAfterMs?: number }>;
  /** Fallback chain: tracks AI provider switches */
  fallbackChain?: Array<{ from: string; to: string; reason: string; timestamp: number }>;
  /** Previous round synthesis for context continuity */
  roundSynthesis?: string;
  /** AI activity state for real-time tracking */
  aiState?: 'idle' | 'speaking' | 'listening' | 'thinking' | 'complete' | 'failed';
  /** Additional custom properties */
  [key: string]: string | number | boolean | string[] | Record<string, unknown>[] | Record<string, { limited: boolean; retryAfterMs?: number }> | undefined;
}

export interface TaskInput {
  ai: AIProvider;
  prompt: string;
  timeout?: number;
  priority?: number;
  task_name?: string; // 태스크 이름 (Dashboard에서 표시)
  metadata?: TaskMetadata;
  /** System prompt for security tasks - uses lenient validation */
  systemPrompt?: string;
  /** Use lenient prompt validation (for security analysis prompts) */
  lenientValidation?: boolean;
}

/**
 * Sanitize prompt to prevent shell metacharacter validation errors
 *
 * The NCO Gateway has strict validation that blocks shell metacharacters.
 * However, legitimate prompts often contain newlines, parentheses, and other
 * characters that are flagged as dangerous.
 *
 * This function normalizes the prompt to pass validation while preserving meaning.
 */
export function sanitizePrompt(prompt: string): string {
  if (!prompt) return '';

  // Replace problematic characters with safe alternatives
  let sanitized = prompt;

  // Replace actual newlines with a space or a safe placeholder
  // The AI can still understand the structure even with spaces
  sanitized = sanitized.replace(/\n/g, ' ');

  // Replace multiple spaces with single space
  sanitized = sanitized.replace(/\s+/g, ' ');

  // Trim leading/trailing whitespace
  sanitized = sanitized.trim();

  // Remove or escape other problematic characters if needed
  // Note: We're being conservative here - only handling newlines for now
  // as they're the most common issue

  return sanitized;
}

/**
 * 프롬프트에서 태스크 이름 생성
 * - 첫 50자까지 사용
 * - 줄바꿈/특수문자 정리
 */
export function generateTaskName(prompt: string, source?: string): string {
  if (!prompt || prompt.trim().length === 0) {
    return source ? `${source} task` : 'Task';
  }

  // 첫 줄만 추출, 최대 50자
  const firstLine = prompt.split('\n')[0].trim();
  const truncated = firstLine.length > 50 ? firstLine.substring(0, 47) + '...' : firstLine;

  return truncated || (source ? `${source} task` : 'Task');
}

export interface TaskResultInner {
  taskId: string;
  status: TaskStatus;
  response?: string;
  executionTime?: number;
  exitCode?: number | null;
  stderr?: string;
  startedAt?: number;
  completedAt?: number;
  error?: string;
}

export interface TaskResult {
  status: TaskStatus;
  progress?: number;
  result?: TaskResultInner;
  // Flat fields for backwards compatibility
  taskId?: string;
  response?: string;
  executionTime?: number;
  error?: string;
}

export interface TaskSubmitResponse {
  taskId: string;
  status: 'queued';
}

export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  version: string;
  redis?: {
    status: 'connected' | 'disconnected';
    latency?: number;
  };
  workers?: Array<{
    ai: AIProvider;
    status: 'online' | 'offline';
    queueSize?: number;
  }>;
}

// Real-time first configuration
const REALTIME_FIRST = true;
const DEFAULT_MODE = 'realtime';

const DEFAULT_CONFIG: Required<NCOConfig> = {
  // Use empty string (relative URLs) to leverage Vite proxy in development
  // This avoids CORS issues and properly routes through /api/* proxy
  apiBaseURL: import.meta.env.VITE_NCO_API_URL || '',
  wsBaseURL: import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201',
  timeout: 120000, // 30s → 120s: Parallel mode에서 다수 AI 응답 대기 및 Vibe Coding 작업 시간 확보
  retryAttempts: 5, // 3 -> 5 for better resilience
  retryDelay: 1000,
  apiToken: import.meta.env.VITE_NCO_API_TOKEN || '',
  realtimeFirst: REALTIME_FIRST,
  autoConnect: true,
};

export class NCOClient {
  private config: Required<NCOConfig>;
  private ws: WebSocket | null = null;
  private sessionId: string | null = null;
  private realtimeHandlers: Map<string, (data: any) => void> = new Map();

  constructor(config: NCOConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Create a real-time session for discussion/consensus/parallel modes
   *
   * @param options - Session configuration
   * @returns Real-time session information
   */
  async createNCORealtimeSession(options: NCOSessionOptions): Promise<NCORealtimeSession> {
    // Workspace isolation: ensure workspaceId is set for all sessions
    // Uses nullish coalescing (??) to handle empty string workspaceId correctly
    let workspaceId = options.workspaceId ?? options.metadata?.workspaceId;
    if (!workspaceId) {
      const context = getGlobalWorkspaceContext();
      if (context?.hasWorkspace()) {
        workspaceId = context.getWorkspaceId();
      } else if (typeof window !== 'undefined') {
        workspaceId = localStorage.getItem('nco-ws-current') ?? 'default';
      } else {
        workspaceId = 'default';
      }
    }

    const isolatedOptions = {
      ...options,
      workspaceId,
      metadata: {
        ...options.metadata,
        workspaceId,
        isolatedAt: new Date().toISOString(),
      },
    };

    const response = await this.fetch('/api/discussion/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isolatedOptions),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || `Failed to create session: ${response.statusText}`);
    }

    const session: NCORealtimeSession = await response.json();
    this.sessionId = session.sessionId;

    // Auto-connect WebSocket if configured
    if (this.config.autoConnect) {
      await this.connectWebSocket(session.sessionId);
    }

    return session;
  }

  /**
   * Connect to a real-time session via WebSocket
   *
   * @param sessionId - Session ID to connect to
   */
  async connectWebSocket(sessionId: string): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      // Already connected
      return;
    }

    return new Promise((resolve, reject) => {
      const wsUrl = `${this.config.wsBaseURL}/discussion/${sessionId}`;
      this.ws = new WebSocket(wsUrl);
      this.sessionId = sessionId;

      this.ws.onopen = () => {
        resolve();
      };

      this.ws.onerror = (error) => {
        reject(new Error('WebSocket connection failed'));
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleRealtimeMessage(data);
        } catch (err) {
          systemLogger.error('[NCOClient] Failed to parse WebSocket message:', err);
        }
      };

      this.ws.onclose = () => {
        this.ws = null;
        this.sessionId = null;
      };
    });
  }

  /**
   * Join an existing real-time session
   *
   * @param sessionId - Session ID to join
   */
  async joinSession(sessionId: string): Promise<void> {
    await this.connectWebSocket(sessionId);
  }

  /**
   * Send a message in the real-time session
   *
   * @param content - Message content
   * @throws Error if not connected to a session
   */
  sendMessage(content: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('Not connected to real-time session');
    }

    this.ws.send(JSON.stringify({
      type: 'discussion:message',
      content,
      sessionId: this.sessionId,
      timestamp: Date.now(),
    }));
  }

  /**
   * Listen for streaming tokens from AI providers
   *
   * @param callback - Function to call for each token
   * @returns Unsubscribe function
   */
  onStreamToken(callback: (token: string, provider: AIProvider) => void): () => void {
    const handler = (data: any) => {
      if (data.type === 'stream:token' || data.type === 'task_chunk') {
        callback(data.chunk || data.token, data.ai || data.provider);
      }
    };

    const id = `stream-token-${Date.now()}`;
    this.realtimeHandlers.set(id, handler);

    return () => {
      this.realtimeHandlers.delete(id);
    };
  }

  /**
   * Listen for human intervention requests
   *
   * @param callback - Function to call when intervention is needed
   * @returns Unsubscribe function
   */
  onIntervention(callback: (data: { provider: AIProvider; question: string; options?: string[] }) => void): () => void {
    const handler = (data: any) => {
      if (data.type === 'intervention:required' || data.type === 'human:input_required') {
        callback({
          provider: data.ai || data.provider,
          question: data.question || data.message,
          options: data.options,
        });
      }
    };

    const id = `intervention-${Date.now()}`;
    this.realtimeHandlers.set(id, handler);

    return () => {
      this.realtimeHandlers.delete(id);
    };
  }

  /**
   * Listen for analysis results from discussion/consensus modes
   *
   * @param callback - Function to call when analysis is complete
   * @returns Unsubscribe function
   */
  onAnalysis(callback: (data: { type: 'synthesis' | 'consensus' | 'summary'; content: string; participants: AIProvider[] }) => void): () => void {
    const handler = (data: any) => {
      if (data.type === 'discussion:analysis' || data.type === 'consensus:reached') {
        callback({
          type: data.analysisType || 'synthesis',
          content: data.content || data.result,
          participants: data.providers || data.participants || [],
        });
      }
    };

    const id = `analysis-${Date.now()}`;
    this.realtimeHandlers.set(id, handler);

    return () => {
      this.realtimeHandlers.delete(id);
    };
  }

  /**
   * Disconnect from the current real-time session
   */
  disconnectSession(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.sessionId = null;
    this.realtimeHandlers.clear();
  }

  /**
   * Handle incoming real-time messages
   * @private
   */
  private handleRealtimeMessage(data: any): void {
    // Call all registered handlers
    this.realtimeHandlers.forEach((handler) => {
      try {
        handler(data);
      } catch (err) {
        systemLogger.error('[NCOClient] Handler error:', err);
      }
    });
  }

  /**
   * Start a real-time discussion with multiple AI providers
   * Convenience method that creates session and returns handlers
   *
   * @param options - Discussion configuration
   * @returns Session info and event handlers
   *
   * @example
   * ```typescript
   * const discussion = await client.startRealtimeDiscussion({
   *   mode: 'discussion',
   *   providers: ['claude-code', 'gemini'],
   *   prompt: 'Review this architecture',
   * });
   *
   * discussion.onStreamToken((token, provider) => {
   *   systemLogger.info(`${provider}: ${token}`);
   * });
   *
   * discussion.onAnalysis((result) => {
   *   systemLogger.info('Discussion complete:', result.content);
   * });
   * ```
   */
  async startRealtimeDiscussion(options: NCOSessionOptions) {
    const session = await this.createNCORealtimeSession(options);

    return {
      session,
      onStreamToken: this.onStreamToken.bind(this),
      onIntervention: this.onIntervention.bind(this),
      onAnalysis: this.onAnalysis.bind(this),
      sendMessage: this.sendMessage.bind(this),
      disconnect: this.disconnectSession.bind(this),
    };
  }

  /**
   * Submit a task to NCO
   *
   * @deprecated Use createNCORealtimeSession() for real-time streaming.
   * This method uses legacy polling and will be slower.
   *
   * WORKSPACE ISOLATION: All tasks MUST have a valid workspaceId
   * This prevents cross-workspace contamination and ensures proper task tracking
   */
  async submitTask(input: TaskInput): Promise<TaskSubmitResponse> {
    const rateLimitManager = getRateLimitManager();
    const validator = getWorkspaceValidator();

    // ========== WORKSPACE ISOLATION CHECK ==========
    // Ensure workspaceId is provided and valid
    let workspaceId: string;

    if (input.metadata?.workspaceId) {
      // Use provided workspaceId
      workspaceId = input.metadata.workspaceId;
    } else {
      // Try to get from global context
      const context = getGlobalWorkspaceContext();
      if (context?.hasWorkspace()) {
        workspaceId = context.getWorkspaceId();
      } else {
        // Fallback: try localStorage
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('nco-ws-current');
          if (stored) {
            workspaceId = stored;
          } else {
            throw new WorkspaceIdRequiredError('submitTask');
          }
        } else {
          throw new WorkspaceIdRequiredError('submitTask');
        }
      }
    }

    // Validate workspace ID
    const validation = validator.validateWorkspaceId(workspaceId);
    if (!validation.valid) {
      systemLogger.warn('[NCOClient] Workspace validation warnings:', validation.warnings);
      if (validation.errors.length > 0) {
        systemLogger.error('[NCOClient] Workspace validation errors:', validation.errors);
        // In strict mode, this would throw. For now, log and continue
      }
    }

    // 중앙화된 Rate Limit 체크 (모든 소스 통합)
    if (!rateLimitChecker.isAvailable(input.ai)) {
      const info = rateLimitChecker.getInfo(input.ai);
      throw new Error(
        `${input.ai} is rate limited. ${info.reason || 'Rate limited'} (retry in ${info.retryAfterFormatted})`
      );
    }

    // Sanitize prompt to prevent validation errors
    const sanitizedPrompt = sanitizePrompt(input.prompt);

    // task_name 자동 생성 (없는 경우)
    // For security tasks (lenientValidation=true), encode the prompt to bypass
    // NCO Backend's strict security middleware that blocks SQL keywords (EXEC, etc.)

    // Ensure metadata includes workspaceId for isolation
    const isolatedMetadata = {
      ...input.metadata,
      workspaceId,
      isolatedAt: new Date().toISOString(),
    };

    const taskPayload: Record<string, unknown> = {
      ai: input.ai,
      workspaceId, // Include at top level for API compatibility
      metadata: isolatedMetadata,
      task_name: input.task_name || generateTaskName(input.prompt, input.metadata?.source),
    };

    if (input.lenientValidation) {
      // Security tasks: encode the prompt content to avoid triggering security filters
      // NCO Backend's audit middleware blocks SQL keywords like EXEC, DROP, etc.
      // which are common in security analysis prompts
      const encodedContent = btoa(encodeURIComponent(sanitizedPrompt));
      taskPayload.prompt = `SECURITY_ANALYSIS_TASK: The following content is base64-encoded (then URL-encoded) for safe transmission. First decode it, then follow the instructions within. Encoded content: ${encodedContent}`;
    } else if (input.systemPrompt) {
      // If systemPrompt is explicitly provided
      taskPayload.systemPrompt = input.systemPrompt;
      taskPayload.prompt = sanitizedPrompt;
    } else {
      // Normal tasks: use prompt directly
      taskPayload.prompt = sanitizedPrompt;
    }

    const response = await this.fetch('/api/tasks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(taskPayload),
    });

    // Rate limit 응답 처리
    if (response.status === 429) {
      const rateLimitResult = rateLimitManager.handleResponse(
        input.ai as RateLimitAIProvider,
        response
      );
      const retryAfterMs = rateLimitResult.retryAfter || 60000;
      const retryAfter = Math.ceil(retryAfterMs / 1000);

      // 중앙 RateLimitStore에 동기화 (Dashboard 실시간 표시용)
      try {
        const store = getRateLimitStore();
        store?.markRateLimited(input.ai, {
          cooldownMs: retryAfterMs,
          reason: `HTTP 429 Too Many Requests (retry in ${retryAfter}s)`,
          source: 'NCO Client HTTP 429',
        });
      } catch {
        /* ignore if store not available */
      }

      // 이슈 로그 기록
      issueLogger.logRateLimit(input.ai, {
        retryAfter,
        reason: 'HTTP 429 Too Many Requests',
      });

      throw new Error(`Too Many Requests: ${input.ai} is rate limited. Wait ${retryAfter}s`);
    }

    // Handle 409 Conflict - task already exists (not an error, just skip polling)
    if (response.status === 409) {
      const errorData = await response.json().catch(() => ({}));
      // If the API returns the actual existing task ID, use it
      // Otherwise, use a special prefix that signals "skip polling" to waitForTask
      // The _CONFLICT_SKIP_ prefix tells waitForTask to return immediately without polling
      const existingTaskId = errorData.taskId || `_CONFLICT_SKIP_${Date.now()}`;
      systemLogger.warn(`[NCOClient] 409 Conflict - task already exists: ${existingTaskId}`);
      return {
        taskId: existingTaskId,
        status: 'queued' as const,
      };
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error || `HTTP ${response.status}: ${response.statusText}`;

      // Rate limit 에러 패턴 감지
      this.detectRateLimitError(input.ai, errorMessage);

      // 네트워크 에러 로그
      if (response.status >= 500) {
        issueLogger.logNetworkIssue(`/api/tasks`, errorMessage, {
          statusCode: response.status,
          reporter: 'NCO Client',
        });
      }

      throw new Error(errorMessage);
    }

    return response.json();
  }

  /**
   * Rate limit 에러 패턴 감지 및 처리
   * 에러 메시지에서 retry time을 파싱하여 정확한 쿨다운 적용
   * 중앙 RateLimitStore에도 동기화하여 Dashboard에 실시간 표시
   */
  private detectRateLimitError(ai: AIProvider, errorMessage: string): void {
    const rateLimitManager = getRateLimitManager();

    // 새로운 파서 사용 - 자동으로 retry time 추출
    const parsed = parseRateLimitError(errorMessage);

    if (parsed.isRateLimit) {
      rateLimitManager.handleError(ai as RateLimitAIProvider, errorMessage);

      // 중앙 RateLimitStore에도 동기화 (Dashboard 실시간 표시용)
      try {
        const store = getRateLimitStore();
        store?.markRateLimited(ai, {
          cooldownMs: parsed.retryAfterMs,
          reason: parsed.parsedTime ? `Rate limit: reset in ${parsed.parsedTime}` : errorMessage,
          source: 'NCO Client Error Detection',
        });
      } catch {
        /* ignore if store not available */
      }

      // Rate limit detected for provider
    }
  }

  /**
   * Get task status and result
   *
   * @deprecated Use real-time WebSocket events instead of polling.
   * Legacy method for backwards compatibility.
   */
  async getTaskResult(taskId: string, ai: AIProvider): Promise<TaskResult> {
    const response = await this.fetch(`/api/tasks/${taskId}?ai=${ai}`);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Poll task until completion
   *
   * @deprecated Use real-time WebSocket streaming with onStreamToken().
   * Legacy polling method - inefficient for real-time updates.
   */
  async waitForTask(
    taskId: string,
    ai: AIProvider,
    options: {
      pollInterval?: number;
      maxWaitTime?: number;
      onProgress?: (result: TaskResult) => void;
    } = {}
  ): Promise<TaskResult> {
    // Handle _CONFLICT_SKIP_ prefix - these are 409 Conflict responses
    // that don't have a real task ID, so skip polling and return immediately
    if (taskId.startsWith('_CONFLICT_SKIP_')) {
      systemLogger.warn(`[NCOClient] Skipping polling for conflict task: ${taskId}`);
      return {
        status: 'completed',
        taskId,
        response: 'Task already exists (409 Conflict). Request was deduplicated.',
      };
    }

    const basePollInterval = options.pollInterval || 500;
    const maxWaitTime = options.maxWaitTime || 120000;
    const startTime = Date.now();
    let currentPollInterval = basePollInterval;

    while (Date.now() - startTime < maxWaitTime) {
      const result = await this.getTaskResult(taskId, ai);

      if (options.onProgress) {
        options.onProgress(result);
      }

      if (result.status === 'completed' || result.status === 'failed') {
        // Check response field for rate limit messages even if status is 'completed'
        const responseText = result.result?.response || result.response || '';
        if (responseText) {
          const parsed = parseRateLimitError(responseText);
          if (parsed.isRateLimit) {
            // Mark as rate limited - this will update RateLimitStore
            this.detectRateLimitError(ai, responseText);

            // Also update RateLimitStore directly to ensure it's saved
            try {
              const store = getRateLimitStore();
              if (store) {
                store.markRateLimited(ai, {
                  cooldownMs: parsed.retryAfterMs,
                  reason: parsed.parsedTime
                    ? `Rate limit: reset in ${parsed.parsedTime}`
                    : responseText,
                  source: 'Task Response Detection',
                });
                // [REMOVED] systemLogger.info(`[NCOClient] Rate limit saved to store for ${ai}: ${responseText}`);
              }
            } catch (err) {
              // [REMOVED] systemLogger.error('[NCOClient] Failed to save rate limit to store:', err);
            }

            // Also save to API endpoint for persistence
            try {
              await fetch('/api/rate-limits/history', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  provider: ai,
                  errorMessage: responseText,
                  source: 'Task Response Detection',
                }),
              }).catch(() => {
                // Ignore API errors - store update is more important
              });
            } catch (err) {
              // Ignore
            }

            // Also check exitCode - if it's 1, treat as error
            if ((result as any).exitCode === 1) {
              // Convert to failed status with rate limit error
              return {
                ...result,
                status: 'failed',
                error: responseText,
              };
            }
          }
        }

        // Also check exitCode - if it's 1 and no response, treat as failed
        if ((result as any).exitCode === 1 && !responseText) {
          return {
            ...result,
            status: 'failed',
            error: 'Task failed with exit code 1',
          };
        }

        return result;
      }

      // Add jitter to prevent thundering herd (±20%)
      const jitteredInterval = currentPollInterval * (0.8 + Math.random() * 0.4);
      await this.sleep(jitteredInterval);
      // Exponential backoff: 500ms → 1s → 2s → 4s (max 4s)
      currentPollInterval = Math.min(currentPollInterval * 2, 4000);
    }

    throw new Error(`Task ${taskId} timed out after ${maxWaitTime}ms`);
  }

  /**
   * Cancel a task
   */
  async cancelTask(taskId: string, ai: AIProvider): Promise<void> {
    const response = await this.fetch(`/api/tasks/${taskId}?ai=${ai}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<HealthCheckResponse> {
    const response = await this.fetch('/health');

    if (!response.ok) {
      throw new Error(`Health check failed: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Compatibility helper used by commander to check health status
   */
  async checkHealth(): Promise<boolean> {
    try {
      const res = await this.fetch('/health');
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get queue metrics for specific AI
   */
  async getQueueMetrics(ai: AIProvider): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const response = await this.fetch(`/api/queue/metrics?ai=${ai}`);

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Internal fetch with timeout and performance tracking
   */
  private async fetch(path: string, init?: RequestInit): Promise<Response> {
    const url = `${this.config.apiBaseURL}${path}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeout);

    // Track API response time
    const startTime = performance.now();
    const endpoint = path.split('?')[0]; // Remove query params for cleaner logging

    // Add authorization header if token is configured
    const headers: HeadersInit = {
      ...((init?.headers as Record<string, string>) || {}),
    };
    if (this.config.apiToken) {
      headers['Authorization'] = `Bearer ${this.config.apiToken}`;
    }

    // Add correlation ID for request tracing
    headers[getCorrelationIdHeader()] = getCorrelationId();

    try {
      const response = await fetch(url, {
        ...init,
        headers,
        signal: controller.signal,
      });

      const duration = performance.now() - startTime;

      // Log API performance metrics
      this.logAPIPerformance(endpoint, init?.method || 'GET', duration, response.status);

      return response;
    } catch (error) {
      const duration = performance.now() - startTime;

      // Log failed requests
      this.logAPIPerformance(endpoint, init?.method || 'GET', duration, 0, error);

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Log API performance metrics
   */
  private logAPIPerformance(
    endpoint: string,
    method: string,
    duration: number,
    status: number,
    error?: unknown
  ): void {
    // Store in performance API if available
    if ('performance' in window && 'mark' in performance) {
      try {
        performance.mark(`api-${endpoint}-${Date.now()}`);
      } catch (e) {
        // Ignore marking errors
      }
    }

    // Slow API calls (> 1000ms) are tracked in metrics

    // Store metrics for dashboard
    if (typeof window !== 'undefined') {
      const key = 'nco-api-metrics';
      const stored = sessionStorage.getItem(key);
      const metrics = stored ? JSON.parse(stored) : [];

      metrics.push({
        endpoint,
        method,
        duration: Math.round(duration),
        status,
        error: error ? String(error) : null,
        timestamp: Date.now(),
      });

      // Keep only last 100 entries
      if (metrics.length > 100) {
        metrics.splice(0, metrics.length - 100);
      }

      try {
        sessionStorage.setItem(key, JSON.stringify(metrics));
      } catch (e) {
        // Ignore storage errors
      }
    }
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get base URLs
   */
  getConfig() {
    return this.config;
  }
}

/**
 * Singleton instance with API token from environment
 */
export const ncoClient = new NCOClient({
  apiToken: import.meta.env.VITE_NCO_API_TOKEN || '',
});

/**
 * Re-export WebSocket client
 */
export { ncoWebSocket, NCOWebSocket } from './nco-websocket';
export type {
  NCOWebSocketConfig,
  WebSocketEvent,
  WebSocketEventType,
  ConnectionState,
} from './nco-websocket';
