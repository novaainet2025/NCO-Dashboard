/**
 * Unified Provider Router
 *
 * Routes AI provider requests to either NCO native providers
 * or bolt.diy bridge providers based on availability and priority.
 */

import { ncoClient, type TaskInput, type TaskResult } from './nco-client';
import { boltDiyBridge, type BoltDiyProvider, type StreamingOptions } from './bolt-diy-bridge';
import type { AIProvider } from '@/types/ai-provider';

export type ProviderSource = 'nco' | 'bolt-diy';

export interface ProviderRoute {
  provider: string;
  source: ProviderSource;
  priority: number; // Lower = higher priority
  models?: string[];
  supportsVision?: boolean;
}

export interface UnifiedTaskOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeout?: number;
  priority?: number;
  metadata?: Record<string, unknown>;
  // Vision options
  image?: string | File;
}

export class UnifiedProviderRouter {
  private routingTable: Map<string, ProviderRoute> = new Map();
  private initialized = false;

  /**
   * Initialize router and build routing table
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    // Initialize bolt.diy bridge
    await boltDiyBridge.initialize();

    // Build routing table
    this.buildRoutingTable();

    this.initialized = true;
  }

  /**
   * Build routing table from available providers
   */
  private buildRoutingTable(): void {
    // Clear existing routes
    this.routingTable.clear();

    // NCO native providers (priority 1 - highest)
    const ncoProviders: AIProvider[] = [
      'gemini',
      'codex',
      'ollama',
      'claude-code',
      'copilot',
      'cursor-agent',
    ];

    ncoProviders.forEach((provider) => {
      this.routingTable.set(provider, {
        provider,
        source: 'nco',
        priority: 1,
      });
    });

    // bolt.diy providers (priority 2 - fallback/extended)
    const boltProviders = boltDiyBridge.getAvailableProviders();
    boltProviders.forEach((provider) => {
      // Only add if not already in routing table (NCO native takes precedence)
      if (!this.routingTable.has(provider.id)) {
        this.routingTable.set(provider.id, {
          provider: provider.id,
          source: 'bolt-diy',
          priority: 2,
          models: provider.models,
          supportsVision: provider.supportsVision,
        });
      }
    });
  }

  /**
   * Get route for provider
   */
  getRoute(provider: string): ProviderRoute | null {
    return this.routingTable.get(provider) || null;
  }

  /**
   * Get all available providers
   */
  getAllProviders(): ProviderRoute[] {
    return Array.from(this.routingTable.values()).sort((a, b) => a.priority - b.priority);
  }

  /**
   * Get NCO native providers
   */
  getNCOProviders(): ProviderRoute[] {
    return Array.from(this.routingTable.values()).filter((r) => r.source === 'nco');
  }

  /**
   * Get bolt.diy providers
   */
  getBoltDiyProviders(): ProviderRoute[] {
    return Array.from(this.routingTable.values()).filter((r) => r.source === 'bolt-diy');
  }

  /**
   * Get vision-capable providers
   */
  getVisionProviders(): ProviderRoute[] {
    return Array.from(this.routingTable.values()).filter((r) => r.supportsVision);
  }

  /**
   * Get fallback provider for a given provider
   */
  getFallbackProvider(provider: string): ProviderRoute | null {
    const route = this.routingTable.get(provider);
    if (!route) {
      return null;
    }

    // If NCO provider fails, try bolt.diy equivalent
    if (route.source === 'nco') {
      // Try to find bolt.diy equivalent
      const boltProviders = this.getBoltDiyProviders();
      const equivalent = boltProviders.find(
        (p) =>
          p.provider.toLowerCase().includes(route.provider.toLowerCase()) ||
          route.provider.toLowerCase().includes(p.provider.toLowerCase())
      );
      return equivalent || null;
    }

    // If bolt.diy provider fails, try NCO native
    const ncoProviders = this.getNCOProviders();
    const equivalent = ncoProviders.find(
      (p) =>
        p.provider.toLowerCase().includes(route.provider.toLowerCase()) ||
        route.provider.toLowerCase().includes(p.provider.toLowerCase())
    );
    return equivalent || null;
  }

  /**
   * Submit task to unified provider system
   */
  async submitTask(
    provider: string,
    prompt: string,
    options?: UnifiedTaskOptions
  ): Promise<TaskResult> {
    if (!this.initialized) {
      await this.initialize();
    }

    const route = this.routingTable.get(provider);

    if (!route) {
      throw new Error(
        `Provider ${provider} not found. Available providers: ${Array.from(this.routingTable.keys()).join(', ')}`
      );
    }

    try {
      if (route.source === 'nco') {
        return await this.submitToNCO(provider as AIProvider, prompt, options);
      } else {
        return await this.submitToBoltDiy(provider, prompt, options);
      }
    } catch (error) {
      // Try fallback provider
      const fallback = this.getFallbackProvider(provider);
      if (fallback && fallback.provider !== provider) {
        console.warn(
          `[UnifiedProviderRouter] Provider ${provider} failed, trying fallback ${fallback.provider}`
        );
        return this.submitTask(fallback.provider, prompt, options);
      }
      throw error;
    }
  }

  /**
   * Submit task to NCO native provider
   */
  private async submitToNCO(
    provider: AIProvider,
    prompt: string,
    options?: UnifiedTaskOptions
  ): Promise<TaskResult> {
    const taskInput: TaskInput = {
      ai: provider,
      prompt,
      timeout: options?.timeout,
      priority: options?.priority,
      metadata: options?.metadata as any,
    };

    const response = await ncoClient.submitTask(taskInput);
    return await ncoClient.waitForTask(response.taskId, provider, {
      pollInterval: 500,
      maxWaitTime: options?.timeout || 120000,
    });
  }

  /**
   * Submit task to bolt.diy provider
   */
  private async submitToBoltDiy(
    provider: string,
    prompt: string,
    options?: UnifiedTaskOptions
  ): Promise<TaskResult> {
    const route = this.routingTable.get(provider);
    if (!route) {
      throw new Error(`Provider ${provider} not found`);
    }

    const model = options?.model || route.models?.[0] || 'default';

    const streamingOptions: StreamingOptions = {
      model,
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
      image: options?.image,
    };

    // Stream from bolt.diy and convert to TaskResult format
    const stream = await boltDiyBridge.streamText(provider, model, prompt, streamingOptions);
    const reader = stream.getReader();
    const decoder = new TextDecoder();

    let fullResponse = '';
    const taskId = `bolt-diy-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        if (value.content) {
          fullResponse += value.content;
        }
      }

      return {
        status: 'completed',
        result: {
          taskId,
          status: 'completed',
          response: fullResponse,
          executionTime: Date.now(),
        },
        response: fullResponse,
      };
    } catch (error) {
      return {
        status: 'failed',
        error: error instanceof Error ? error.message : String(error),
        result: {
          taskId,
          status: 'failed',
          error: error instanceof Error ? error.message : String(error),
        },
      };
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Stream task from unified provider system
   */
  async streamTask(
    provider: string,
    prompt: string,
    options?: UnifiedTaskOptions,
    onChunk?: (chunk: string) => void
  ): Promise<string> {
    if (!this.initialized) {
      await this.initialize();
    }

    const route = this.routingTable.get(provider);

    if (!route) {
      throw new Error(`Provider ${provider} not found`);
    }

    if (route.source === 'nco') {
      // Use NCO WebSocket for streaming
      return this.streamFromNCO(provider as AIProvider, prompt, options, onChunk);
    } else {
      // Use bolt.diy streaming
      return this.streamFromBoltDiy(provider, prompt, options, onChunk);
    }
  }

  /**
   * Stream from NCO WebSocket
   */
  private async streamFromNCO(
    provider: AIProvider,
    prompt: string,
    options?: UnifiedTaskOptions,
    onChunk?: (chunk: string) => void
  ): Promise<string> {
    const response = await ncoClient.submitTask({
      ai: provider,
      prompt,
      timeout: options?.timeout,
      priority: options?.priority,
      metadata: options?.metadata as any,
    });

    // Use NCO WebSocket for real-time updates
    const { ncoWebSocket } = await import('./nco-websocket');
    let fullResponse = '';

    return new Promise((resolve, reject) => {
      const unsubscribe = ncoWebSocket.on('task_chunk', (event) => {
        if (event.taskId === response.taskId && event.chunk) {
          fullResponse += event.chunk;
          onChunk?.(event.chunk);
        }
      });

      ncoWebSocket.on('task_complete', (event) => {
        if (event.taskId === response.taskId) {
          unsubscribe();
          resolve(fullResponse);
        }
      });

      ncoWebSocket.on('task_failed', (event) => {
        if (event.taskId === response.taskId) {
          unsubscribe();
          reject(new Error(event.error || 'Task failed'));
        }
      });

      ncoWebSocket.subscribeToTask(response.taskId, provider);
    });
  }

  /**
   * Stream from bolt.diy
   */
  private async streamFromBoltDiy(
    provider: string,
    prompt: string,
    options?: UnifiedTaskOptions,
    onChunk?: (chunk: string) => void
  ): Promise<string> {
    const route = this.routingTable.get(provider);
    if (!route) {
      throw new Error(`Provider ${provider} not found`);
    }

    const model = options?.model || route.models?.[0] || 'default';

    const streamingOptions: StreamingOptions = {
      model,
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
      image: options?.image,
    };

    const stream = await boltDiyBridge.streamText(provider, model, prompt, streamingOptions);
    const reader = stream.getReader();
    let fullResponse = '';

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        if (value.content) {
          fullResponse += value.content;
          onChunk?.(value.content);
        }
      }

      return fullResponse;
    } finally {
      reader.releaseLock();
    }
  }
}

/**
 * Singleton instance
 */
export const unifiedProviderRouter = new UnifiedProviderRouter();
