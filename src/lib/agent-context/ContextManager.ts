/**
 * Context Manager
 *
 * Manages the agent's context window: tracks file access, estimates token usage,
 * and triggers summarization when context is running low.
 * Design Reference: docs/02-design/cline-nco-integration-design.md Section 2.4
 */

import { v4 as uuidv4 } from 'uuid';
import type { ContextState, ContextSummary } from './types';
import { FileContextTracker } from './FileContextTracker';
import { TokenCounter } from './TokenCounter';
import type { AIProvider } from '../../types/ai-provider';
import type { LLMMessage } from '../agent-loop/types';

const SUMMARIZATION_THRESHOLD = 0.8; // 80% usage triggers summarization

export class ContextManager {
  private fileTracker: FileContextTracker;
  private tokenCounter: TokenCounter;
  private maxTokens: number;
  private currentMessageTokens = 0;
  private summaryHistory: ContextSummary[] = [];

  constructor(maxTokens: number) {
    this.maxTokens = maxTokens;
    this.tokenCounter = new TokenCounter();
    this.fileTracker = new FileContextTracker(this.tokenCounter);
  }

  /**
   * Track a file access event.
   */
  trackFileAccess(path: string, action: 'read' | 'write' | 'patch', content?: string): void {
    this.fileTracker.trackAccess(path, action, content);
  }

  /**
   * Get the current context state.
   */
  getState(): ContextState {
    const totalTokens = this.currentMessageTokens + this.fileTracker.getTotalTokens();
    const usagePercent = this.maxTokens > 0 ? totalTokens / this.maxTokens : 0;

    return {
      totalTokens,
      maxTokens: this.maxTokens,
      usagePercent,
      filesInContext: this.fileTracker.getEntries(),
      summaryHistory: [...this.summaryHistory],
      needsSummarization: usagePercent > SUMMARIZATION_THRESHOLD,
    };
  }

  /**
   * Check if context summarization is needed.
   */
  needsSummarization(): boolean {
    return this.getState().needsSummarization;
  }

  /**
   * Estimate tokens for a text string.
   */
  estimateTokens(text: string): number {
    return this.tokenCounter.estimate(text);
  }

  /**
   * Get remaining tokens before hitting the limit.
   */
  getRemainingTokens(): number {
    const state = this.getState();
    return Math.max(0, this.maxTokens - state.totalTokens);
  }

  /**
   * Update the token count based on current messages.
   */
  updateMessageTokens(messages: LLMMessage[]): void {
    this.currentMessageTokens = this.tokenCounter.estimateMessages(messages);
  }

  /**
   * Summarize conversation history to reclaim context space.
   * Returns the summary text and a condensed message array.
   *
   * Phase 4: This will call an LLM to generate the summary.
   * For now, provides a simple truncation-based approach.
   */
  async summarize(
    messages: LLMMessage[],
    _provider: AIProvider,
  ): Promise<{ summary: string; newMessages: LLMMessage[] }> {
    if (messages.length <= 2) {
      return { summary: '', newMessages: messages };
    }

    // Keep the first message (system context) and last N messages
    const keepCount = Math.max(2, Math.floor(messages.length * 0.3));
    const oldMessages = messages.slice(0, messages.length - keepCount);
    const keptMessages = messages.slice(messages.length - keepCount);

    // Build summary from old messages
    const summaryParts: string[] = [];
    let tokensRecovered = 0;

    for (const msg of oldMessages) {
      for (const content of msg.content) {
        if (content.type === 'text' && content.text) {
          const text = content.text;
          // Truncate long text blocks in summary
          const truncated = text.length > 200 ? text.substring(0, 200) + '...' : text;
          summaryParts.push(`[${msg.role}]: ${truncated}`);
          tokensRecovered += this.tokenCounter.estimate(text);
        }
      }
    }

    const summary = `Previous conversation summary (${oldMessages.length} messages):\n${summaryParts.join('\n')}`;
    const summaryTokens = this.tokenCounter.estimate(summary);
    tokensRecovered -= summaryTokens;

    // Record this summarization
    const record: ContextSummary = {
      id: uuidv4(),
      summary,
      tokensRecovered: Math.max(0, tokensRecovered),
      iterationRange: [0, oldMessages.length - 1],
      timestamp: Date.now(),
    };
    this.summaryHistory.push(record);

    // Prepend summary as a user message
    const summaryMessage: LLMMessage = {
      role: 'user',
      content: [{ type: 'text', text: summary }],
    };

    return {
      summary,
      newMessages: [summaryMessage, ...keptMessages],
    };
  }

  /**
   * Get the file context tracker (for ToolContext integration).
   */
  getFileTracker(): FileContextTracker {
    return this.fileTracker;
  }
}
