/**
import { Check, Filter, Send, Server, Vote } from 'lucide-react';

 * Unified Chat Engine - Orchestration Execution
 *
 * Executes chat orchestration based on auto-orchestrator decisions:
 * 1. Classify input intent
 * 2. Select orchestration mode
 * 3. Dispatch to selected AIs
 * 4. Collect and optionally vote
 * 5. Synthesize final response
 */

import { ncoClient, type AIProvider, type TaskResult } from './nco-client';
import { autoOrchestrator, type OrchestrationDecision, type InputClassification } from './auto-orchestrator';
import { chatSupervisor, type DiscussionAnalysis, type SynthesizedResult } from './chat-supervisor';
import { rateLimitChecker } from './rate-limit-checker';
import { parseRateLimitError } from './rate-limit-parser';
import { ALL_AI_PROVIDERS } from '../types/ai-provider';
import type { OrchestrationMode, OrchestrationPhase, UnifiedMessage, RateLimitState } from '@/stores/unified-chat-store';

// ============================================================================
// Types
// ============================================================================

/** Engine configuration */
export interface EngineConfig {
  /** Timeout for individual AI requests (ms) */
  requestTimeout: number;
  /** Maximum discussion rounds */
  maxDiscussionRounds: number;
  /** Enable synthesis for multi-AI responses */
  enableSynthesis: boolean;
  /** Enable voting for consensus mode */
  enableVoting: boolean;
  /** Supervisor AI for synthesis */
  supervisorAI: AIProvider;
}

/** Execution result */
export interface ExecutionResult {
  success: boolean;
  mode: OrchestrationMode;
  responses: AIResponse[];
  synthesis?: SynthesizedResult;
  discussionAnalysis?: DiscussionAnalysis;
  votes?: Vote[];
  finalResponse: string;
  latency: number;
  error?: string;
}

/** Individual AI response */
export interface AIResponse {
  ai: AIProvider;
  content: string;
  status: 'success' | 'error' | 'timeout' | 'rate_limited';
  latency: number;
  error?: string;
}

/** Vote from AI */
export interface Vote {
  ai: AIProvider;
  choice: 'approve' | 'reject' | 'abstain';
  reason?: string;
}

/** Progress callback */
export type ProgressCallback = (phase: OrchestrationPhase, detail?: string) => void;

/** Streaming callback */
export type StreamCallback = (chunk: string, ai: AIProvider, done: boolean) => void;

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: EngineConfig = {
  requestTimeout: 60000,
  maxDiscussionRounds: 2,
  enableSynthesis: true,
  enableVoting: true,
  supervisorAI: 'gemini',
};

// ============================================================================
// Unified Chat Engine
// ============================================================================

export class UnifiedChatEngine {
  private config: EngineConfig;
  private abortController: AbortController | null = null;
  private rateLimits: Map<AIProvider, RateLimitState> = new Map();
  private enabledProviders: Set<AIProvider> = new Set();

  constructor(config: Partial<EngineConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Update rate limit states
   */
  setRateLimits(limits: Map<AIProvider, RateLimitState>): void {
    this.rateLimits = limits;
    autoOrchestrator.setRateLimits(limits);
  }

  /**
   * Update enabled providers
   */
  setEnabledProviders(providers: AIProvider[]): void {
    this.enabledProviders = new Set(providers);
    autoOrchestrator.setEnabledProviders(providers);
  }

  /**
   * Execute a chat request with auto-orchestration
   */
  async execute(
    input: string,
    sessionId: string,
    options: {
      onProgress?: ProgressCallback;
      onStream?: StreamCallback;
      forceMode?: OrchestrationMode;
      forceAIs?: AIProvider[];
    } = {}
  ): Promise<ExecutionResult> {
    const startTime = Date.now();
    this.abortController = new AbortController();

    try {
      // Phase 1: Classify
      options.onProgress?.('classifying');
      const classification = autoOrchestrator.classify(input);

      // Phase 2: Decide
      options.onProgress?.('dispatching');
      let decision: OrchestrationDecision;

      // Check if we have forced mode and non-empty AIs array
      if (options.forceMode && options.forceAIs && options.forceAIs.length > 0) {
        decision = {
          mode: options.forceMode,
          selectedAIs: options.forceAIs,
          reasoning: '수동 선택',
          confidence: 1.0,
          estimatedLatency: 'medium',
        };
      } else {
        decision = autoOrchestrator.decide(input);
      }

      // Fallback to all providers if no AIs selected
      if (decision.selectedAIs.length === 0) {
        // Try to use enabled providers from engine
        // Use centralized provider list from types/ai-provider.ts
        const fallbackAIs = this.enabledProviders.size > 0
          ? Array.from(this.enabledProviders)
          : [...ALL_AI_PROVIDERS];

        if (fallbackAIs.length > 0) {
          decision = {
            ...decision,
            selectedAIs: fallbackAIs.slice(0, 1), // Use first available AI
            reasoning: '기본 AI 사용',
          };
        } else {
          return {
            success: false,
            mode: decision.mode,
            responses: [],
            finalResponse: '사용 가능한 AI가 없습니다. 잠시 후 다시 시도해주세요.',
            latency: Date.now() - startTime,
            error: 'No available AIs',
          };
        }
      }

      // Phase 3: Execute based on mode
      let result: ExecutionResult;

      // 🔥 For broadcast/parallel mode, use server-side broadcast with auto-synthesis
      // This leverages vite-chat-plugin's optimized broadcast + synthesis
      const isBroadcastIntent = classification.intent === 'broadcast' ||
        classification.intent === 'multi_ai_discuss' ||
        decision.mode === 'parallel';

      if (isBroadcastIntent && decision.selectedAIs.length >= 2) {
        result = await this.executeServerBroadcast(input, options);
        result.mode = decision.mode;
      } else {
        switch (decision.mode) {
          case 'individual':
            result = await this.executeIndividual(
              input,
              decision.selectedAIs[0],
              options
            );
            break;

          case 'parallel':
            result = await this.executeParallel(
              input,
              decision.selectedAIs,
              options
            );
            break;

        case 'discussion':
          result = await this.executeDiscussion(
            input,
            decision.selectedAIs,
            options
          );
          break;

        case 'consensus':
          result = await this.executeConsensus(
            input,
            decision.selectedAIs,
            options
          );
          break;

          default:
            result = await this.executeIndividual(
              input,
              decision.selectedAIs[0],
              options
            );
        }
      }

      result.mode = decision.mode;
      result.latency = Date.now() - startTime;

      options.onProgress?.('complete');
      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      return {
        success: false,
        mode: 'individual',
        responses: [],
        finalResponse: `오류가 발생했습니다: ${errorMessage}`,
        latency: Date.now() - startTime,
        error: errorMessage,
      };
    }
  }

  /**
   * Execute individual mode (single AI) with auto-fallback
   */
  private async executeIndividual(
    input: string,
    ai: AIProvider,
    options: { onProgress?: ProgressCallback; onStream?: StreamCallback }
  ): Promise<ExecutionResult> {
    options.onProgress?.('collecting');

    const startTime = Date.now();
    const allResponses: AIResponse[] = [];

    // Get available AIs for fallback (exclude rate limited ones)
    const availableAIs = this.getAvailableAIs();

    // Try primary AI first
    let response = await this.sendToAI(input, ai);
    allResponses.push(response);

    // If failed (rate limited, empty, or error), try fallback AIs
    if (response.status !== 'success') {
      // [REMOVED] console.log(`[UnifiedChatEngine] Primary AI ${ai} failed: ${response.error}, trying fallback...`);

      // Mark as rate limited if empty response
      if (response.error?.includes('Empty response') || response.status === 'rate_limited') {
        this.markAIAsRateLimited(ai, response.error || 'Rate limited');
      }

      // Try other available AIs
      const fallbackAIs = availableAIs.filter(a => a !== ai);

      for (const fallbackAI of fallbackAIs) {
        // [REMOVED] console.log(`[UnifiedChatEngine] Trying fallback AI: ${fallbackAI}`);
        response = await this.sendToAI(input, fallbackAI);
        allResponses.push(response);

        if (response.status === 'success') {
          // [REMOVED] console.log(`[UnifiedChatEngine] Fallback AI ${fallbackAI} succeeded`);
          break;
        } else {
          // Mark failed AI as rate limited
          if (response.error?.includes('Empty response') || response.status === 'rate_limited') {
            this.markAIAsRateLimited(fallbackAI, response.error || 'Rate limited');
          }
        }
      }
    }

    const successResponse = allResponses.find(r => r.status === 'success');

    return {
      success: !!successResponse,
      mode: 'individual',
      responses: allResponses,
      finalResponse: successResponse?.content || response.error || '모든 AI가 응답할 수 없습니다. 잠시 후 다시 시도해주세요.',
      latency: Date.now() - startTime,
      error: successResponse ? undefined : response.error,
    };
  }

  /**
   * 🔥 Execute server-side broadcast with auto-synthesis
   * Uses vite-chat-plugin's optimized broadcast + synthesis feature
   */
  private async executeServerBroadcast(
    input: string,
    options: { onProgress?: ProgressCallback; onStream?: StreamCallback }
  ): Promise<ExecutionResult> {
    options.onProgress?.('collecting');
    const startTime = Date.now();

    try {
      // [REMOVED] console.log('[UnifiedChatEngine] Using server-side broadcast with auto-synthesis');

      // Make a single API call - vite-chat-plugin will detect broadcast intent
      // and handle all AIs + synthesis automatically
      const response = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: 'unified-broadcast',
          message: input,
          ai: 'gemini', // Fallback AI (ignored when broadcast is detected)
          metadata: { source: 'UnifiedChatEngine', mode: 'broadcast' },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Broadcast request failed');
      }

      // Parse response from vite-chat-plugin
      const responses: AIResponse[] = [];
      const successCount = data.successCount || 0;
      const totalCount = data.totalCount || 1;

      // Create response entries from individual results if available
      if (data.results && Array.isArray(data.results)) {
        data.results.forEach((r: { ai: string; response: string; success: boolean }) => {
          responses.push({
            ai: r.ai as AIProvider,
            content: r.response,
            status: r.success ? 'success' : 'error',
            latency: 0,
            error: r.success ? undefined : r.response,
          });
        });
      }

      options.onProgress?.('complete');

      return {
        success: successCount > 0,
        mode: 'parallel',
        responses,
        synthesis: data.synthesis ? {
          analysis: `브로드캐스트 완료: ${successCount}/${totalCount} 성공`,
          summary: data.synthesis,
          recommendations: [],
          confidence: successCount / totalCount,
        } : undefined,
        finalResponse: data.response || '응답 없음',
        latency: Date.now() - startTime,
      };
    } catch (error) {
      // [REMOVED] console.error('[UnifiedChatEngine] Server broadcast failed:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);

      return {
        success: false,
        mode: 'parallel',
        responses: [],
        finalResponse: `브로드캐스트 실패: ${errorMessage}`,
        latency: Date.now() - startTime,
        error: errorMessage,
      };
    }
  }

  /**
   * Get list of available (non-rate-limited) AIs
   */
  private getAvailableAIs(): AIProvider[] {
    // Use centralized provider list from types/ai-provider.ts
    const allAIs: AIProvider[] = [...ALL_AI_PROVIDERS];
    const now = Date.now();

    return allAIs.filter(ai => {
      // Check if in enabled providers
      if (this.enabledProviders.size > 0 && !this.enabledProviders.has(ai)) {
        return false;
      }
      // 중앙화된 Rate Limit 체크 (모든 소스 통합)
      return rateLimitChecker.isAvailable(ai);
    });
  }

  /**
   * Mark an AI as rate limited
   */
  private markAIAsRateLimited(ai: AIProvider, reason: string): void {
    const resetTime = Date.now() + 60 * 60 * 1000; // 1 hour
    this.rateLimits.set(ai, {
      isLimited: true,
      resetTime,
      reason,
    });
    // [REMOVED] console.log(`[UnifiedChatEngine] Marked ${ai} as rate limited until ${new Date(resetTime).toLocaleTimeString()}`);
  }

  /**
   * Execute parallel mode (multiple AIs simultaneously)
   */
  private async executeParallel(
    input: string,
    ais: AIProvider[],
    options: { onProgress?: ProgressCallback; onStream?: StreamCallback }
  ): Promise<ExecutionResult> {
    options.onProgress?.('collecting');

    const startTime = Date.now();

    // Send to all AIs in parallel
    const promises = ais.map(ai => this.sendToAI(input, ai));
    const responses = await Promise.all(promises);

    // Filter successful responses
    const successfulResponses = responses.filter(r => r.status === 'success');

    // Phase 4: Synthesize
    let synthesis: SynthesizedResult | undefined;
    let finalResponse: string;

    if (this.config.enableSynthesis && successfulResponses.length >= 2) {
      options.onProgress?.('synthesizing');

      const resultsMap = new Map<AIProvider, TaskResult | Error>();
      responses.forEach(r => {
        if (r.status === 'success') {
          resultsMap.set(r.ai, { status: 'completed', response: r.content });
        } else {
          resultsMap.set(r.ai, new Error(r.error || 'Failed'));
        }
      });

      synthesis = await chatSupervisor.synthesizeParallelResults(input, resultsMap);
      finalResponse = synthesis.summary || successfulResponses[0]?.content || '응답 없음';
    } else {
      finalResponse = successfulResponses[0]?.content || '모든 AI 응답 실패';
    }

    return {
      success: successfulResponses.length > 0,
      mode: 'parallel',
      responses,
      synthesis,
      finalResponse,
      latency: Date.now() - startTime,
    };
  }

  /**
   * Execute discussion mode (AIs discuss and build on each other)
   */
  private async executeDiscussion(
    input: string,
    ais: AIProvider[],
    options: { onProgress?: ProgressCallback; onStream?: StreamCallback }
  ): Promise<ExecutionResult> {
    const startTime = Date.now();
    const allResponses: AIResponse[] = [];
    const discussionMessages: Array<{ ai: AIProvider; content: string }> = [];

    // Run discussion rounds
    for (let round = 0; round < this.config.maxDiscussionRounds; round++) {
      options.onProgress?.('collecting', `라운드 ${round + 1}/${this.config.maxDiscussionRounds}`);

      const roundPrompt = round === 0
        ? input
        : this.buildDiscussionPrompt(input, discussionMessages);

      // Each AI responds in turn
      for (const ai of ais) {
        const response = await this.sendToAI(roundPrompt, ai);
        allResponses.push(response);

        if (response.status === 'success') {
          discussionMessages.push({ ai, content: response.content });
        }
      }
    }

    // Analyze discussion
    options.onProgress?.('synthesizing');
    const discussionAnalysis = await chatSupervisor.analyzeDiscussion(input, discussionMessages);

    // Create final response
    const finalResponse = discussionAnalysis.conclusion ||
      discussionMessages[discussionMessages.length - 1]?.content ||
      '토론 완료';

    return {
      success: discussionMessages.length > 0,
      mode: 'discussion',
      responses: allResponses,
      discussionAnalysis,
      finalResponse,
      latency: Date.now() - startTime,
    };
  }

  /**
   * Execute consensus mode (AIs vote on best response)
   */
  private async executeConsensus(
    input: string,
    ais: AIProvider[],
    options: { onProgress?: ProgressCallback; onStream?: StreamCallback }
  ): Promise<ExecutionResult> {
    const startTime = Date.now();

    // Step 1: Get initial responses from all AIs
    options.onProgress?.('collecting');
    const promises = ais.map(ai => this.sendToAI(input, ai));
    const responses = await Promise.all(promises);

    const successfulResponses = responses.filter(r => r.status === 'success');

    if (successfulResponses.length < 2) {
      return {
        success: false,
        mode: 'consensus',
        responses,
        finalResponse: '합의에 필요한 충분한 응답이 없습니다',
        latency: Date.now() - startTime,
        error: 'Insufficient responses for consensus',
      };
    }

    // Step 2: Voting phase
    let votes: Vote[] = [];

    if (this.config.enableVoting) {
      options.onProgress?.('voting');
      votes = await this.runVoting(input, successfulResponses);
    }

    // Step 3: Synthesize final response
    options.onProgress?.('synthesizing');

    const resultsMap = new Map<AIProvider, TaskResult | Error>();
    responses.forEach(r => {
      if (r.status === 'success') {
        resultsMap.set(r.ai, { status: 'completed', response: r.content });
      } else {
        resultsMap.set(r.ai, new Error(r.error || 'Failed'));
      }
    });

    const synthesis = await chatSupervisor.synthesizeParallelResults(input, resultsMap);

    // Determine final response based on votes if available
    let finalResponse: string;
    if (votes.length > 0) {
      const approvedResponses = successfulResponses.filter(r =>
        votes.find(v => v.ai === r.ai && v.choice === 'approve')
      );
      finalResponse = approvedResponses[0]?.content || synthesis?.summary || successfulResponses[0]?.content;
    } else {
      finalResponse = synthesis?.summary || successfulResponses[0]?.content;
    }

    return {
      success: true,
      mode: 'consensus',
      responses,
      synthesis,
      votes,
      finalResponse,
      latency: Date.now() - startTime,
    };
  }

  /**
   * Send request to individual AI
   */
  private async sendToAI(prompt: string, ai: AIProvider): Promise<AIResponse> {
    const startTime = Date.now();

    try {
      // 중앙화된 Rate Limit 체크 (모든 소스 통합)
      if (!rateLimitChecker.isAvailable(ai)) {
        const info = rateLimitChecker.getInfo(ai);
        return {
          ai,
          content: '',
          status: 'rate_limited',
          latency: 0,
          error: `${info.reason || 'Rate limited'} (retry in ${info.retryAfterFormatted})`,
        };
      }

      // Submit task to NCO
      const submitResponse = await ncoClient.submitTask({
        ai,
        prompt,
        timeout: this.config.requestTimeout,
        task_name: `Unified Chat: ${prompt.substring(0, 40)}...`,
        metadata: {
          source: 'UnifiedChatEngine',
          timestamp: Date.now(),
        },
      });

      // Wait for result
      const result = await ncoClient.waitForTask(
        submitResponse.taskId,
        ai,
        { maxWaitTime: this.config.requestTimeout }
      );

      const response = result.result?.response || result.response || '';

      // Check for empty response (possible rate limit)
      if (!response || response.trim() === '') {
        return {
          ai,
          content: '',
          status: 'error',
          latency: Date.now() - startTime,
          error: 'Empty response (possible rate limit)',
        };
      }

      // Check response field for rate limit messages
      const parsed = parseRateLimitError(response);
      if (parsed.isRateLimit) {
        // Mark AI as rate limited
        this.markAIAsRateLimited(ai, parsed.originalMessage);
        
        return {
          ai,
          content: '',
          status: 'rate_limited',
          latency: Date.now() - startTime,
          error: parsed.parsedTime 
            ? `Rate limited: ${parsed.originalMessage} (retry in ${parsed.parsedTime})`
            : `Rate limited: ${parsed.originalMessage}`,
        };
      }

      return {
        ai,
        content: response,
        status: 'success',
        latency: Date.now() - startTime,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const isTimeout = errorMessage.includes('timeout') || errorMessage.includes('Timeout');
      const isRateLimit = errorMessage.includes('rate') || errorMessage.includes('429') || errorMessage.includes('quota');

      return {
        ai,
        content: '',
        status: isRateLimit ? 'rate_limited' : (isTimeout ? 'timeout' : 'error'),
        latency: Date.now() - startTime,
        error: errorMessage,
      };
    }
  }

  /**
   * Build discussion prompt with previous messages
   */
  private buildDiscussionPrompt(
    originalInput: string,
    messages: Array<{ ai: AIProvider; content: string }>
  ): string {
    const history = messages
      .slice(-6) // Last 6 messages
      .map(m => `[${m.ai}]: ${m.content.substring(0, 500)}`)
      .join('\n\n');

    return `원래 질문: ${originalInput}

이전 토론 내용:
${history}

위 토론을 바탕으로 당신의 의견을 추가하거나, 다른 AI의 의견에 대해 동의/반박해주세요.`;
  }

  /**
   * Run voting phase for consensus mode
   */
  private async runVoting(
    input: string,
    responses: AIResponse[]
  ): Promise<Vote[]> {
    const votes: Vote[] = [];

    // Each AI votes on the other responses
    for (const voter of responses) {
      const otherResponses = responses.filter(r => r.ai !== voter.ai);

      const votingPrompt = `다음 질문에 대한 다른 AI들의 응답을 평가해주세요.

질문: ${input}

응답들:
${otherResponses.map(r => `[${r.ai}]: ${r.content.substring(0, 500)}`).join('\n\n')}

가장 좋은 응답을 선택하고 이유를 JSON으로 답변해주세요:
{
  "choice": "approve|reject|abstain",
  "bestAI": "ai_name",
  "reason": "선택 이유"
}`;

      try {
        const voteResponse = await this.sendToAI(votingPrompt, voter.ai);

        if (voteResponse.status === 'success') {
          const jsonMatch = voteResponse.content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            votes.push({
              ai: voter.ai,
              choice: parsed.choice || 'abstain',
              reason: parsed.reason,
            });
          }
        }
      } catch {
        votes.push({
          ai: voter.ai,
          choice: 'abstain',
          reason: '투표 실패',
        });
      }
    }

    return votes;
  }

  /**
   * Abort current execution
   */
  abort(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<EngineConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get current configuration
   */
  getConfig(): EngineConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Singleton & Hook
// ============================================================================

// Singleton instance
export const unifiedChatEngine = new UnifiedChatEngine();

// React hook
import { useCallback, useState } from 'react';

export function useUnifiedChatEngine() {
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<OrchestrationPhase>('idle');
  const [lastResult, setLastResult] = useState<ExecutionResult | null>(null);

  const execute = useCallback(async (
    input: string,
    sessionId: string,
    options?: {
      forceMode?: OrchestrationMode;
      forceAIs?: AIProvider[];
      onProgress?: ProgressCallback;
    }
  ) => {
    setIsExecuting(true);
    setCurrentPhase('idle');

    try {
      const result = await unifiedChatEngine.execute(input, sessionId, {
        ...options,
        onProgress: (phase, detail) => {
          setCurrentPhase(phase);
          options?.onProgress?.(phase, detail);
        },
      });

      setLastResult(result);
      return result;
    } finally {
      setIsExecuting(false);
      setCurrentPhase('idle');
    }
  }, []);

  const abort = useCallback(() => {
    unifiedChatEngine.abort();
    setIsExecuting(false);
    setCurrentPhase('idle');
  }, []);

  const updateRateLimits = useCallback((limits: Map<AIProvider, RateLimitState>) => {
    unifiedChatEngine.setRateLimits(limits);
  }, []);

  const updateEnabledProviders = useCallback((providers: AIProvider[]) => {
    unifiedChatEngine.setEnabledProviders(providers);
  }, []);

  return {
    execute,
    abort,
    isExecuting,
    currentPhase,
    lastResult,
    updateRateLimits,
    updateEnabledProviders,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert ExecutionResult to UnifiedMessage
 */
export function resultToMessages(
  result: ExecutionResult,
  sessionId: string
): UnifiedMessage[] {
  const messages: UnifiedMessage[] = [];
  const timestamp = Date.now();

  // Main response message
  const mainMessage: UnifiedMessage = {
    id: `${timestamp}-main`,
    sessionId,
    role: 'assistant',
    content: result.finalResponse,
    timestamp,
    orchestrationMode: result.mode,
    orchestrationPhase: 'complete',
    latency: result.latency,
    isError: !result.success,
    errorMessage: result.error,
  };

  // Add contributing AIs info
  if (result.responses.length > 1) {
    mainMessage.contributingAIs = result.responses
      .filter(r => r.status === 'success')
      .map(r => r.ai);
    mainMessage.isConsensus = result.mode === 'consensus';
  } else if (result.responses.length === 1) {
    mainMessage.aiSource = result.responses[0].ai;
  }

  // Add votes if present
  if (result.votes && result.votes.length > 0) {
    mainMessage.votes = result.votes.map(v => ({
      aiId: v.ai,
      vote: v.choice === 'approve' ? 'approve' : 'reject',
      reason: v.reason,
    }));
  }

  messages.push(mainMessage);

  return messages;
}
