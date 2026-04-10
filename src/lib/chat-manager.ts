/**
import { Map, Save } from 'lucide-react';

 * Chat Manager - Centralized Chat Mode Management
 *
 * Features:
 * - Centralized chat mode state management
 * - Auto mode switching based on context
 * - Timeout handling and stabilization
 * - Chat supervisor agent coordination
 * - Task Master integration
 */

import { ncoClient, type AIProvider, type TaskResult } from './nco-client';

export type ChatMode = 'individual' | 'parallel' | 'discussion';

export interface ChatContext {
  /** Current prompt or topic */
  prompt: string;
  /** Available AI providers */
  availableAIs: AIProvider[];
  /** Rate limited AIs */
  rateLimitedAIs: AIProvider[];
  /** Current workspace */
  workspace?: string;
  /** Selected file */
  selectedFile?: string;
  /** Previous messages count */
  messageCount?: number;
  /** Task complexity estimation */
  complexity?: 'simple' | 'moderate' | 'complex';
}

export interface ChatConfig {
  /** Default timeout for individual chat (ms) */
  individualTimeout: number;
  /** Default timeout for parallel chat (ms) */
  parallelTimeout: number;
  /** Default timeout for discussion round (ms) */
  discussionRoundTimeout: number;
  /** Global deadline for all operations (ms) */
  globalDeadline: number;
  /** Maximum retry attempts */
  maxRetries: number;
  /** Retry delay (ms) */
  retryDelay: number;
  /** Enable auto mode switching */
  autoModeSwitch: boolean;
  /** Minimum AIs for discussion mode */
  minDiscussionAIs: number;
  /** Maximum AIs for parallel mode */
  maxParallelAIs: number;
}

export interface ChatTask {
  id: string;
  mode: ChatMode;
  prompt: string;
  selectedAIs: AIProvider[];
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startTime: number;
  endTime?: number;
  results: Map<AIProvider, TaskResult>;
  errors: Map<AIProvider, string>;
  metadata?: Record<string, unknown>;
}

export interface SupervisorDecision {
  recommendedMode: ChatMode;
  selectedAIs: AIProvider[];
  reasoning: string;
  confidence: number;
}

const DEFAULT_CONFIG: ChatConfig = {
  individualTimeout: 120000,    // 2 minutes
  parallelTimeout: 180000,      // 3 minutes (increased for multiple AIs)
  discussionRoundTimeout: 90000, // 90 seconds per round
  globalDeadline: 300000,       // 5 minutes max
  maxRetries: 2,
  retryDelay: 1000,
  autoModeSwitch: true,
  minDiscussionAIs: 2,
  maxParallelAIs: 6,
};

class ChatManager {
  private config: ChatConfig;
  private currentMode: ChatMode = 'individual';
  private activeTasks: Map<string, ChatTask> = new Map();
  private listeners: Set<(mode: ChatMode) => void> = new Set();
  private abortControllers: Map<string, AbortController> = new Map();

  constructor(config: Partial<ChatConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.loadPersistedMode();
  }

  /**
   * Load persisted mode from localStorage
   */
  private loadPersistedMode(): void {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('chat_mode');
      if (saved && ['individual', 'parallel', 'discussion'].includes(saved)) {
        this.currentMode = saved as ChatMode;
      }
    }
  }

  /**
   * Save mode to localStorage
   */
  private persistMode(mode: ChatMode): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem('chat_mode', mode);
    }
  }

  /**
   * Get current chat mode
   */
  getMode(): ChatMode {
    return this.currentMode;
  }

  /**
   * Set chat mode
   */
  setMode(mode: ChatMode): void {
    if (mode !== this.currentMode) {
      this.currentMode = mode;
      this.persistMode(mode);
      this.notifyListeners();
    }
  }

  /**
   * Subscribe to mode changes
   */
  subscribe(listener: (mode: ChatMode) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of mode change
   */
  private notifyListeners(): void {
    this.listeners.forEach(listener => listener(this.currentMode));
  }

  /**
   * Auto-detect best mode based on context
   */
  detectOptimalMode(context: ChatContext): SupervisorDecision {
    const { prompt, availableAIs, rateLimitedAIs, complexity } = context;
    const healthyAIs = availableAIs.filter(ai => !rateLimitedAIs.includes(ai));

    // Keywords that suggest discussion mode
    const discussionKeywords = [
      'debate', 'discuss', 'compare', 'pros and cons', 'different perspectives',
      'argue', 'opinion', 'viewpoint', 'analyze from multiple angles',
      'what do you think', 'consensus', 'disagreement'
    ];

    // Keywords that suggest parallel mode
    const parallelKeywords = [
      'compare responses', 'all ais', 'every ai', 'multiple answers',
      'different solutions', 'best answer', 'vote', 'aggregate'
    ];

    const promptLower = prompt.toLowerCase();
    const suggestsDiscussion = discussionKeywords.some(kw => promptLower.includes(kw));
    const suggestsParallel = parallelKeywords.some(kw => promptLower.includes(kw));

    let recommendedMode: ChatMode = 'individual';
    let selectedAIs: AIProvider[] = [];
    let reasoning = '';
    let confidence = 0.8;

    // Decision logic
    if (healthyAIs.length < 2) {
      // Only one AI available - individual mode
      recommendedMode = 'individual';
      selectedAIs = healthyAIs.slice(0, 1);
      reasoning = 'Only one healthy AI available';
      confidence = 1.0;
    } else if (suggestsDiscussion && healthyAIs.length >= this.config.minDiscussionAIs) {
      // Discussion mode indicated
      recommendedMode = 'discussion';
      selectedAIs = healthyAIs.slice(0, 4); // Max 4 for discussion
      reasoning = 'Prompt suggests multi-AI discussion/debate';
      confidence = 0.85;
    } else if (suggestsParallel) {
      // Parallel mode indicated
      recommendedMode = 'parallel';
      selectedAIs = healthyAIs.slice(0, this.config.maxParallelAIs);
      reasoning = 'Prompt suggests parallel responses from multiple AIs';
      confidence = 0.85;
    } else if (complexity === 'complex' && healthyAIs.length >= 2) {
      // Complex task might benefit from multiple perspectives
      recommendedMode = 'parallel';
      selectedAIs = healthyAIs.slice(0, 3);
      reasoning = 'Complex task benefits from multiple AI perspectives';
      confidence = 0.7;
    } else {
      // Default to individual mode
      recommendedMode = 'individual';
      selectedAIs = healthyAIs.slice(0, 1);
      reasoning = 'Standard query - individual mode is efficient';
      confidence = 0.9;
    }

    return { recommendedMode, selectedAIs, reasoning, confidence };
  }

  /**
   * Get timeout for current mode
   */
  getTimeout(mode: ChatMode = this.currentMode): number {
    switch (mode) {
      case 'individual':
        return this.config.individualTimeout;
      case 'parallel':
        return this.config.parallelTimeout;
      case 'discussion':
        return this.config.discussionRoundTimeout;
      default:
        return this.config.individualTimeout;
    }
  }

  /**
   * Execute chat with timeout and retry handling
   */
  async executeWithTimeout<T>(
    operation: (signal: AbortSignal) => Promise<T>,
    taskId: string,
    timeout?: number
  ): Promise<T> {
    const controller = new AbortController();
    this.abortControllers.set(taskId, controller);

    const effectiveTimeout = timeout || this.getTimeout();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, effectiveTimeout);

    try {
      const result = await operation(controller.signal);
      return result;
    } finally {
      clearTimeout(timeoutId);
      this.abortControllers.delete(taskId);
    }
  }

  /**
   * Cancel a running task
   */
  cancelTask(taskId: string): void {
    const controller = this.abortControllers.get(taskId);
    if (controller) {
      controller.abort();
      this.abortControllers.delete(taskId);
    }

    const task = this.activeTasks.get(taskId);
    if (task) {
      task.status = 'cancelled';
      task.endTime = Date.now();
    }
  }

  /**
   * Execute individual chat
   */
  async executeIndividual(
    prompt: string,
    ai: AIProvider,
    options: { timeout?: number; metadata?: Record<string, unknown> } = {}
  ): Promise<TaskResult> {
    const taskId = `individual_${Date.now()}`;
    const task: ChatTask = {
      id: taskId,
      mode: 'individual',
      prompt,
      selectedAIs: [ai],
      status: 'running',
      startTime: Date.now(),
      results: new Map(),
      errors: new Map(),
      metadata: options.metadata,
    };
    this.activeTasks.set(taskId, task);

    try {
      const result = await this.executeWithTimeout(
        async (signal) => {
          const submitResponse = await ncoClient.submitTask({
            ai,
            prompt,
            timeout: options.timeout || this.config.individualTimeout,
            metadata: {
              source: 'Chat Manager',
              mode: 'individual',
              ai,
              timestamp: Date.now(),
              ...options.metadata,
            },
          });

          return await ncoClient.waitForTask(submitResponse.taskId, ai, {
            pollInterval: 500,
            maxWaitTime: options.timeout || this.config.individualTimeout,
          });
        },
        taskId,
        options.timeout
      );

      task.results.set(ai, result);
      task.status = 'completed';
      task.endTime = Date.now();
      return result;
    } catch (error) {
      task.errors.set(ai, error instanceof Error ? error.message : 'Unknown error');
      task.status = 'failed';
      task.endTime = Date.now();
      throw error;
    }
  }

  /**
   * Execute parallel chat with Promise.allSettled
   */
  async executeParallel(
    prompt: string,
    ais: AIProvider[],
    options: { timeout?: number; metadata?: Record<string, unknown> } = {}
  ): Promise<Map<AIProvider, TaskResult | Error>> {
    const taskId = `parallel_${Date.now()}`;
    const task: ChatTask = {
      id: taskId,
      mode: 'parallel',
      prompt,
      selectedAIs: ais,
      status: 'running',
      startTime: Date.now(),
      results: new Map(),
      errors: new Map(),
      metadata: options.metadata,
    };
    this.activeTasks.set(taskId, task);

    const results = new Map<AIProvider, TaskResult | Error>();

    try {
      const promises = ais.map(async (ai) => {
        try {
          const submitResponse = await ncoClient.submitTask({
            ai,
            prompt,
            timeout: options.timeout || this.config.parallelTimeout,
            metadata: {
              source: 'Chat Manager',
              mode: 'parallel',
              ai,
              timestamp: Date.now(),
              ...options.metadata,
            },
          });

          const result = await ncoClient.waitForTask(submitResponse.taskId, ai, {
            pollInterval: 500,
            maxWaitTime: options.timeout || this.config.parallelTimeout,
          });

          return { ai, result };
        } catch (error) {
          return { ai, error };
        }
      });

      // Use Promise.allSettled for resilience
      const settled = await Promise.allSettled(promises);

      settled.forEach((outcome) => {
        if (outcome.status === 'fulfilled') {
          const { ai, result, error } = outcome.value;
          if (error) {
            results.set(ai, error as Error);
            task.errors.set(ai, (error as Error).message);
          } else if (result) {
            results.set(ai, result);
            task.results.set(ai, result);
          }
        }
      });

      task.status = task.errors.size === ais.length ? 'failed' : 'completed';
      task.endTime = Date.now();
      return results;
    } catch (error) {
      task.status = 'failed';
      task.endTime = Date.now();
      throw error;
    }
  }

  /**
   * Get configuration
   */
  getConfig(): ChatConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<ChatConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get active tasks
   */
  getActiveTasks(): ChatTask[] {
    return Array.from(this.activeTasks.values()).filter(
      task => task.status === 'running' || task.status === 'pending'
    );
  }

  /**
   * Get task history
   */
  getTaskHistory(limit: number = 50): ChatTask[] {
    return Array.from(this.activeTasks.values())
      .sort((a, b) => b.startTime - a.startTime)
      .slice(0, limit);
  }

  /**
   * Clear completed tasks from memory
   */
  clearCompletedTasks(): void {
    for (const [id, task] of this.activeTasks) {
      if (task.status === 'completed' || task.status === 'failed' || task.status === 'cancelled') {
        this.activeTasks.delete(id);
      }
    }
  }
}

// Singleton instance
export const chatManager = new ChatManager();

// React hook for using chat manager
export function useChatManager() {
  return chatManager;
}
