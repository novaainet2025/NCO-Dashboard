/**
import { Check, Store } from 'lucide-react';

 * Score Collector
 *
 * Singleton collector that captures AI work events and calculates scores.
 * Follows the pattern of DataCollector in the Learning System.
 *
 * @module realtime-scoring/score-collector
 */

import type { AIProvider } from '../../types/ai-provider';
import type {
  AIWorkScore,
  TaskScoreInput,
  ChatScoreInput,
  ScoreUpdateInput,
  ScoreEvent,
  ScoreEventListener,
  WorkType,
  TaskType,
} from './types';
import { ruleComplianceChecker } from './rule-compliance-checker';
import { qualityScorer } from './quality-scorer';
import { scoreAggregator } from './score-aggregator';

import { logger } from '../logger';
// ============================================================================
// Score Collector Class
// ============================================================================

export class ScoreCollector {
  private listeners = new Set<ScoreEventListener>();
  private scoreCache = new Map<string, AIWorkScore>();

  // ============================================================================
  // Event System
  // ============================================================================

  /**
   * Add event listener for score updates
   * Returns unsubscribe function
   */
  addEventListener(listener: ScoreEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Emit score event to all listeners
   */
  private emitEvent(event: ScoreEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (e) {
        logger.error('[ScoreCollector] Event listener error:', e);
      }
    }
  }

  // ============================================================================
  // Task Scoring
  // ============================================================================

  /**
   * Collect score for a task
   */
  async collectTaskScore(input: TaskScoreInput): Promise<AIWorkScore> {
    const taskType = ruleComplianceChecker.inferTaskType(input.title, input.prompt);

    // Check rule compliance
    const ruleCompliance = ruleComplianceChecker.checkCompliance({
      title: input.title,
      workspace: input.workspace,
      ai: input.ai,
      status: input.status,
      previousStatus: input.previousStatus,
      taskType,
      workType: 'task',
    });

    // Calculate quality score
    const workQuality = qualityScorer.scoreWork({
      prompt: input.prompt,
      response: input.response,
      latencyMs: input.latencyMs,
    });

    // Create combined score
    const score = scoreAggregator.createWorkScore({
      id: this.generateId('score'),
      workId: input.taskId,
      workType: 'task',
      providerId: input.ai || ('unknown' as AIProvider),
      ruleCompliance,
      workQuality,
      metadata: {
        sessionId: input.sessionId,
        workspace: input.workspace,
        taskType,
        latencyMs: input.latencyMs,
        tokenCount: input.tokenCount,
        promptPreview: input.prompt?.substring(0, 200),
        responsePreview: input.response?.substring(0, 200),
      },
    });

    // Cache for potential updates
    this.scoreCache.set(input.taskId, score);

    // Emit event
    this.emitEvent({
      type: 'score_created',
      score,
      timestamp: new Date(),
    });

    // Store score (async, don't wait)
    this.storeScore(score).catch((e) => logger.error('[ScoreCollector] Store error:', e));

    return score;
  }

  /**
   * Update an existing task score (e.g., when task completes)
   */
  async updateTaskScore(input: ScoreUpdateInput): Promise<AIWorkScore | null> {
    const existingScore = this.scoreCache.get(input.workId);

    if (!existingScore) {
      logger.warn(`[ScoreCollector] No cached score for work ${input.workId}`);
      return null;
    }

    // Recalculate quality score with new response data
    const workQuality = qualityScorer.scoreWork({
      prompt: existingScore.metadata.promptPreview,
      response: input.response,
      latencyMs: input.latencyMs || existingScore.metadata.latencyMs,
    });

    // Update rule compliance if status changed
    const ruleCompliance = input.status
      ? ruleComplianceChecker.checkCompliance({
          title: existingScore.metadata.promptPreview, // Use title from cache if available
          workspace: existingScore.metadata.workspace,
          ai: existingScore.providerId,
          status: input.status,
          previousStatus: undefined, // Would need to track previous
          taskType: existingScore.metadata.taskType,
          workType: existingScore.workType,
        })
      : existingScore.ruleCompliance;

    // Create updated score
    const updatedScore: AIWorkScore = {
      ...existingScore,
      ruleCompliance,
      workQuality,
      totalScore: scoreAggregator.aggregate(ruleCompliance, workQuality),
      timestamp: new Date(),
      metadata: {
        ...existingScore.metadata,
        latencyMs: input.latencyMs || existingScore.metadata.latencyMs,
        tokenCount: input.tokenCount || existingScore.metadata.tokenCount,
        responsePreview: input.response?.substring(0, 200),
      },
    };

    // Update cache
    this.scoreCache.set(input.workId, updatedScore);

    // Emit event
    this.emitEvent({
      type: 'score_updated',
      score: updatedScore,
      timestamp: new Date(),
    });

    // Update in storage
    this.updateStoredScore(updatedScore).catch((e) =>
      logger.error('[ScoreCollector] Update error:', e)
    );

    return updatedScore;
  }

  // ============================================================================
  // Chat Scoring
  // ============================================================================

  /**
   * Collect score for a chat message
   */
  async collectChatScore(input: ChatScoreInput): Promise<AIWorkScore> {
    const taskType = ruleComplianceChecker.inferTaskType(undefined, input.prompt);

    // Check rule compliance (chat has fewer rules to check)
    const ruleCompliance = ruleComplianceChecker.checkCompliance({
      workspace: input.workspace,
      ai: input.providerId,
      taskType,
      workType: input.mode,
    });

    // Calculate quality score
    const workQuality = qualityScorer.scoreWork({
      prompt: input.prompt,
      response: input.response,
      latencyMs: input.latencyMs,
    });

    // Create combined score
    const score = scoreAggregator.createWorkScore({
      id: this.generateId('score'),
      workId: input.messageId,
      workType: input.mode,
      providerId: input.providerId,
      ruleCompliance,
      workQuality,
      metadata: {
        sessionId: input.sessionId,
        workspace: input.workspace,
        taskType,
        latencyMs: input.latencyMs,
        tokenCount: input.tokenCount,
        promptPreview: input.prompt?.substring(0, 200),
        responsePreview: input.response?.substring(0, 200),
      },
    });

    // Emit event
    this.emitEvent({
      type: 'score_created',
      score,
      timestamp: new Date(),
    });

    // Store score
    this.storeScore(score).catch((e) => logger.error('[ScoreCollector] Store error:', e));

    return score;
  }

  // ============================================================================
  // Collaboration Mode Scoring
  // ============================================================================

  /**
   * Collect scores for parallel mode (multiple AIs)
   */
  async collectParallelScores(
    results: Array<{
      providerId: AIProvider;
      messageId: string;
      prompt: string;
      response?: string;
      latencyMs?: number;
      success: boolean;
    }>,
    sessionId?: string,
    workspace?: string
  ): Promise<AIWorkScore[]> {
    const scores: AIWorkScore[] = [];

    for (const result of results) {
      const score = await this.collectChatScore({
        messageId: result.messageId,
        providerId: result.providerId,
        prompt: result.prompt,
        response: result.response,
        mode: 'parallel',
        latencyMs: result.latencyMs,
        sessionId,
        workspace,
      });
      scores.push(score);
    }

    return scores;
  }

  /**
   * Collect scores for discussion mode
   */
  async collectDiscussionScores(
    turns: Array<{
      providerId: AIProvider;
      messageId: string;
      prompt: string;
      response?: string;
      latencyMs?: number;
      turnNumber: number;
    }>,
    sessionId?: string,
    workspace?: string
  ): Promise<AIWorkScore[]> {
    const scores: AIWorkScore[] = [];

    for (const turn of turns) {
      const score = await this.collectChatScore({
        messageId: turn.messageId,
        providerId: turn.providerId,
        prompt: turn.prompt,
        response: turn.response,
        mode: 'discussion',
        latencyMs: turn.latencyMs,
        sessionId,
        workspace,
      });
      scores.push(score);
    }

    return scores;
  }

  /**
   * Collect scores for consensus mode
   */
  async collectConsensusScores(
    results: Array<{
      providerId: AIProvider;
      messageId: string;
      prompt: string;
      response?: string;
      latencyMs?: number;
      agreedWithConsensus: boolean;
    }>,
    sessionId?: string,
    workspace?: string
  ): Promise<AIWorkScore[]> {
    const participantCount = results.length;
    const scores: AIWorkScore[] = [];

    for (const result of results) {
      // Enhanced rule checking for consensus
      const ruleCompliance = ruleComplianceChecker.checkCompliance({
        workspace,
        ai: result.providerId,
        taskType: 'collaboration',
        workType: 'consensus',
        participantCount,
      });

      const workQuality = qualityScorer.scoreWork({
        prompt: result.prompt,
        response: result.response,
        latencyMs: result.latencyMs,
      });

      const score = scoreAggregator.createWorkScore({
        id: this.generateId('score'),
        workId: result.messageId,
        workType: 'consensus',
        providerId: result.providerId,
        ruleCompliance,
        workQuality,
        metadata: {
          sessionId,
          workspace,
          taskType: 'collaboration',
          latencyMs: result.latencyMs,
          promptPreview: result.prompt?.substring(0, 200),
          responsePreview: result.response?.substring(0, 200),
        },
      });

      scores.push(score);

      // Emit individual score event
      this.emitEvent({
        type: 'score_created',
        score,
        timestamp: new Date(),
      });

      // Store
      this.storeScore(score).catch((e) => logger.error('[ScoreCollector] Store error:', e));
    }

    return scores;
  }

  // ============================================================================
  // Storage Methods (API calls to plugin)
  // ============================================================================

  private async storeScore(score: AIWorkScore): Promise<void> {
    try {
      await fetch('/api/scores/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(score),
      });
    } catch (e) {
      logger.error('[ScoreCollector] Failed to store score:', e);
    }
  }

  private async updateStoredScore(score: AIWorkScore): Promise<void> {
    try {
      await fetch(`/api/scores/record/${score.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(score),
      });
    } catch (e) {
      logger.error('[ScoreCollector] Failed to update score:', e);
    }
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  private generateId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Clear cached scores (for testing)
   */
  clearCache(): void {
    this.scoreCache.clear();
  }

  /**
   * Get cached score by work ID
   */
  getCachedScore(workId: string): AIWorkScore | undefined {
    return this.scoreCache.get(workId);
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const scoreCollector = new ScoreCollector();
