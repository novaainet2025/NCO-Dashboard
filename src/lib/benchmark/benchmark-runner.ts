/**
import { Check, Vote } from 'lucide-react';

 * BenchmarkRunner - Execute real benchmark tests against AI providers
 *
 * IMPORTANT: NO Mock Data - This module sends actual prompts to AI providers
 * and measures real performance metrics.
 *
 * @module benchmark-runner
 */

import type { AIProvider } from '@/types/ai-provider';
import type {
  BenchmarkTestCase,
  BenchmarkResult,
  BenchmarkScores,
  BenchmarkRunnerConfig,
  BenchmarkResultStatus,
  CollaborationMode,
  EvaluationCriteria,
  DEFAULT_RUNNER_CONFIG,
} from './types';

import { logger } from '../logger';
// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_CONFIG: BenchmarkRunnerConfig = {
  parallelExecutions: 3,
  retryOnTimeout: true,
  maxRetries: 2,
  defaultTimeoutMs: 60000,
  recordToLearningSystem: true,
};

// ============================================================================
// BenchmarkRunner Class
// ============================================================================

export class BenchmarkRunner {
  private config: BenchmarkRunnerConfig;
  private onProgress?: (progress: number, message: string) => void;
  private abortController?: AbortController;

  constructor(config: Partial<BenchmarkRunnerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Set progress callback for real-time updates
   */
  setProgressCallback(callback: (progress: number, message: string) => void): void {
    this.onProgress = callback;
  }

  /**
   * Cancel running benchmark
   */
  cancel(): void {
    this.abortController?.abort();
  }

  /**
   * Run a single test case against a provider
   * REAL execution - sends actual prompt to AI and measures response
   */
  async runTestCase(
    testCase: BenchmarkTestCase,
    provider: AIProvider
  ): Promise<BenchmarkResult> {
    const startTime = Date.now();
    let firstTokenTime: number | undefined;
    let response = '';
    let tokenCount = 0;
    let status: BenchmarkResultStatus = 'success';
    let errorMessage: string | undefined;

    this.abortController = new AbortController();

    try {
      // Report progress
      this.onProgress?.(0, `Testing ${provider} with "${testCase.name}"...`);

      // Submit task to NCO API via Vite proxy
      const submitResponse = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: 'NCO-Dashboard',
          message: testCase.systemPrompt
            ? `[System: ${testCase.systemPrompt}]\n\n${testCase.prompt}`
            : testCase.prompt,
          ai: provider,
          metadata: {
            source: 'Benchmark',
            benchmarkTestId: testCase.id,
            category: testCase.category,
            difficulty: testCase.difficulty,
            workspaceId: 'NCO-Dashboard',
          },
        }),
        signal: this.abortController.signal,
      });

      if (!submitResponse.ok) {
        const errorData = await submitResponse.json().catch(() => ({}));

        if (submitResponse.status === 429) {
          status = 'rate_limited';
          errorMessage = errorData.error || 'Rate limit exceeded';
        } else {
          status = 'error';
          errorMessage = errorData.error || `HTTP ${submitResponse.status}`;
        }
      } else {
        const result = await submitResponse.json();

        // Track first token time
        if (!firstTokenTime && result.response) {
          firstTokenTime = Date.now() - startTime;
        }

        response = result.response || '';
        tokenCount = this.estimateTokenCount(response);

        // Check for empty response (possible rate limit)
        if (!response || response.trim().length === 0) {
          status = 'failure';
          errorMessage = 'Empty response received';
        }
      }
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          status = 'timeout';
          errorMessage = `Timeout after ${testCase.timeoutMs}ms`;
        } else if (error.message.includes('rate limit') || error.message.includes('429')) {
          status = 'rate_limited';
          errorMessage = error.message;
        } else {
          status = 'error';
          errorMessage = error.message;
        }
      } else {
        status = 'error';
        errorMessage = String(error);
      }
    }

    const latencyMs = Date.now() - startTime;

    // Calculate scores based on response
    const scores = this.evaluateResponse(testCase, response, latencyMs);

    // Create result object
    const benchmarkResult: BenchmarkResult = {
      id: `br-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      runId: '', // Set by caller
      testCaseId: testCase.id,
      providerId: provider,
      status,
      response: response.substring(0, 10000), // Limit storage size
      errorMessage,
      latencyMs,
      firstTokenMs: firstTokenTime,
      tokenCount,
      scores,
      evaluatedBy: 'auto',
      createdAt: new Date(),
    };

    // Optionally record to learning system
    if (this.config.recordToLearningSystem) {
      await this.recordToLearningSystem(benchmarkResult, testCase);
    }

    return benchmarkResult;
  }

  /**
   * Run multiple test cases against multiple providers
   */
  async runBatch(
    testCases: BenchmarkTestCase[],
    providers: AIProvider[],
    onResult?: (result: BenchmarkResult, index: number, total: number) => void
  ): Promise<BenchmarkResult[]> {
    const results: BenchmarkResult[] = [];
    const total = testCases.length * providers.length;
    let completed = 0;

    for (const testCase of testCases) {
      for (const provider of providers) {
        try {
          const result = await this.runTestCase(testCase, provider);
          results.push(result);
          completed++;

          this.onProgress?.(
            Math.round((completed / total) * 100),
            `Completed ${completed}/${total}: ${provider} - ${testCase.name}`
          );

          onResult?.(result, completed, total);
        } catch (error) {
          logger.error(`[BenchmarkRunner] Failed: ${testCase.id} / ${provider}`, error);
          completed++;
        }

        // Small delay between requests to avoid overwhelming the system
        await this.delay(500);
      }
    }

    return results;
  }

  /**
   * Run collaboration benchmark (Parallel/Discussion/Consensus)
   */
  async runCollaborationTest(
    testCase: BenchmarkTestCase,
    providers: AIProvider[],
    mode: CollaborationMode
  ): Promise<BenchmarkResult[]> {
    const results: BenchmarkResult[] = [];
    const startTime = Date.now();

    this.onProgress?.(0, `Starting ${mode} collaboration benchmark with ${providers.length} AIs...`);

    try {
      // Start collaboration session
      await fetch('/api/collaboration/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Benchmark: ${testCase.name}`,
          description: `${mode} mode benchmark test`,
          participants: providers,
          workspace_id: 'NCO-Dashboard',
          metadata: {
            mode,
            source: 'benchmark-runner',
            testCaseId: testCase.id,
          },
        }),
      });

      if (mode === 'parallel') {
        // Execute all providers in parallel
        const promises = providers.map((p) => this.runTestCase(testCase, p));
        const parallelResults = await Promise.allSettled(promises);

        for (const result of parallelResults) {
          if (result.status === 'fulfilled') {
            results.push(result.value);
          }
        }
      } else if (mode === 'discussion') {
        // Sequential execution with context passing
        let context = testCase.prompt;

        for (let i = 0; i < providers.length; i++) {
          const provider = providers[i];
          const round = Math.floor(i / providers.length) + 1;

          const enhancedTestCase: BenchmarkTestCase = {
            ...testCase,
            prompt: i === 0
              ? context
              : `${context}\n\n[Previous discussion - please build upon it]\n\nNow provide your perspective:`,
          };

          const result = await this.runTestCase(enhancedTestCase, provider);
          results.push(result);

          // Add response to context for next AI
          if (result.response) {
            context += `\n\n[${provider} - Round ${round}]:\n${result.response.substring(0, 2000)}`;
          }

          this.onProgress?.(
            Math.round(((i + 1) / providers.length) * 100),
            `Discussion round ${round}: ${provider} completed`
          );
        }
      } else if (mode === 'consensus') {
        // Phase 1: Collect proposals in parallel
        const proposalTestCase: BenchmarkTestCase = {
          ...testCase,
          prompt: `[Consensus Phase 1: Proposal]\n\n${testCase.prompt}\n\nProvide your proposed solution with clear reasoning.`,
        };

        const proposalPromises = providers.map((p) =>
          this.runTestCase(proposalTestCase, p)
        );
        const proposalResults = await Promise.allSettled(proposalPromises);

        const proposals: Array<{ provider: AIProvider; proposal: string }> = [];
        for (let i = 0; i < proposalResults.length; i++) {
          const result = proposalResults[i];
          if (result.status === 'fulfilled') {
            results.push(result.value);
            proposals.push({
              provider: providers[i],
              proposal: result.value.response || '',
            });
          }
        }

        this.onProgress?.(50, 'Phase 1 complete. Starting voting phase...');

        // Phase 2: Vote on proposals
        if (proposals.length > 1) {
          const proposalSummary = proposals
            .map((p, i) => `[Proposal ${i + 1} by ${p.provider}]:\n${p.proposal.substring(0, 1000)}`)
            .join('\n\n');

          const votingTestCase: BenchmarkTestCase = {
            ...testCase,
            prompt: `[Consensus Phase 2: Voting]\n\nReview these proposals and vote for the best one:\n\n${proposalSummary}\n\nRespond with "APPROVE [number]" for your chosen proposal and briefly explain why.`,
          };

          const votingPromises = providers.map((p) =>
            this.runTestCase(votingTestCase, p)
          );
          const votingResults = await Promise.allSettled(votingPromises);

          for (const result of votingResults) {
            if (result.status === 'fulfilled') {
              results.push(result.value);
            }
          }
        }
      }

      // Complete collaboration session
      const duration = Date.now() - startTime;
      await fetch('/api/collaboration/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: `${mode} benchmark completed with ${results.length} results in ${duration}ms`,
        }),
      }).catch(() => {
        // Ignore completion errors
      });
    } catch (error) {
      logger.error('[BenchmarkRunner] Collaboration test failed:', error);
    }

    this.onProgress?.(100, `Collaboration benchmark complete`);
    return results;
  }

  // ============================================================================
  // Evaluation Methods
  // ============================================================================

  /**
   * Evaluate response quality and calculate scores
   */
  private evaluateResponse(
    testCase: BenchmarkTestCase,
    response: string,
    latencyMs: number
  ): BenchmarkScores {
    const criteria = testCase.evaluationCriteria;

    // Calculate individual scores
    const quality = this.evaluateQuality(response, criteria.rubric);
    const accuracy = this.evaluateAccuracy(response, testCase.expectedKeywords || []);
    const completeness = this.evaluateCompleteness(response, criteria.rubric);
    const format = this.evaluateFormat(response, testCase.expectedFormat);
    const speed = this.evaluateSpeed(latencyMs, testCase.timeoutMs);

    // Calculate weighted total
    const total =
      quality * criteria.qualityWeight +
      accuracy * criteria.accuracyWeight +
      completeness * criteria.completenessWeight +
      format * criteria.formatWeight +
      speed * criteria.speedWeight;

    return {
      quality,
      accuracy,
      completeness,
      format,
      speed,
      total: Math.round(total * 100) / 100,
    };
  }

  /**
   * Evaluate output quality (0-100)
   */
  private evaluateQuality(response: string, rubric: string[]): number {
    if (!response || response.length < 10) return 0;

    let score = 0;

    // Length-based scoring (longer = more detailed, up to a point)
    const lengthScore = Math.min(30, (response.length / 500) * 30);
    score += lengthScore;

    // Structure scoring
    if (response.includes('\n')) score += 10; // Has line breaks
    if (/```[\s\S]*?```/.test(response)) score += 15; // Has code blocks
    if (/^[\s]*[-*•]|\n[-*•]/m.test(response)) score += 10; // Has bullet points
    if (/\d+\.\s/.test(response)) score += 10; // Has numbered list

    // Rubric matching
    if (rubric.length > 0) {
      const rubricMatches = rubric.filter((item) =>
        response.toLowerCase().includes(item.toLowerCase())
      ).length;
      const rubricScore = (rubricMatches / rubric.length) * 25;
      score += rubricScore;
    }

    return Math.min(100, Math.round(score));
  }

  /**
   * Evaluate accuracy based on expected keywords (0-100)
   */
  private evaluateAccuracy(response: string, keywords: string[]): number {
    if (keywords.length === 0) return 75; // Neutral if no keywords defined

    const matches = keywords.filter((kw) =>
      response.toLowerCase().includes(kw.toLowerCase())
    ).length;

    return Math.round((matches / keywords.length) * 100);
  }

  /**
   * Evaluate completeness of response (0-100)
   */
  private evaluateCompleteness(response: string, rubric: string[]): number {
    if (!response) return 0;

    let score = 0;

    // Basic completeness checks
    const hasIntro = response.length > 50;
    const hasBody = response.length > 200;
    const hasDetail = response.length > 500;
    const hasConclusion = response.length > 300 && /conclusion|summary|therefore|thus/i.test(response);

    if (hasIntro) score += 25;
    if (hasBody) score += 25;
    if (hasDetail) score += 25;
    if (hasConclusion) score += 25;

    return Math.min(100, score);
  }

  /**
   * Evaluate format adherence (0-100)
   */
  private evaluateFormat(
    response: string,
    expectedFormat?: Record<string, unknown>
  ): number {
    if (!expectedFormat) return 80; // Default good format if none specified

    let score = 80;

    // Check for code blocks if expected
    if (expectedFormat.hasCode) {
      const hasCode = /```[\s\S]*?```/.test(response);
      if (!hasCode) score -= 30;
    }

    // Check for structured output
    if (expectedFormat.structured) {
      const hasStructure = /\n[-*•]|\n\d+\./.test(response);
      if (!hasStructure) score -= 20;
    }

    // Check for JSON if expected
    if (expectedFormat.json) {
      try {
        const jsonMatch = response.match(/```json\s*([\s\S]*?)```/);
        if (jsonMatch) {
          JSON.parse(jsonMatch[1]);
        } else {
          score -= 30;
        }
      } catch {
        score -= 30;
      }
    }

    return Math.max(0, score);
  }

  /**
   * Evaluate speed/latency (0-100)
   */
  private evaluateSpeed(latencyMs: number, timeoutMs: number): number {
    // Fast threshold: 25% of timeout = 100 points
    // Slow threshold: 100% of timeout = 0 points
    const fastThreshold = timeoutMs * 0.25;
    const slowThreshold = timeoutMs;

    if (latencyMs <= fastThreshold) return 100;
    if (latencyMs >= slowThreshold) return 0;

    // Linear interpolation between thresholds
    const ratio = (latencyMs - fastThreshold) / (slowThreshold - fastThreshold);
    return Math.round(100 * (1 - ratio));
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Estimate token count from response text
   */
  private estimateTokenCount(text: string): number {
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  /**
   * Record result to learning system
   */
  private async recordToLearningSystem(
    result: BenchmarkResult,
    testCase: BenchmarkTestCase
  ): Promise<void> {
    try {
      await fetch('/api/learning/task-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: result.id,
          task_id: result.id,
          ai_provider: result.providerId,
          task_type: testCase.category,
          prompt_fingerprint: testCase.id,
          status: result.status === 'success' ? 'success' : 'failure',
          duration_ms: result.latencyMs,
          token_count: result.tokenCount,
          error_message: result.errorMessage,
          session_id: result.runId,
          workspace_id: 'NCO-Dashboard',
          metadata: JSON.stringify({
            source: 'benchmark',
            category: testCase.category,
            difficulty: testCase.difficulty,
            scores: result.scores,
          }),
        }),
      });
    } catch (error) {
      logger.warn('[BenchmarkRunner] Failed to record to learning system:', error);
    }
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const benchmarkRunner = new BenchmarkRunner();

/**
 * Create a new benchmark runner with custom config
 */
export function createBenchmarkRunner(
  config?: Partial<BenchmarkRunnerConfig>
): BenchmarkRunner {
  return new BenchmarkRunner(config);
}
