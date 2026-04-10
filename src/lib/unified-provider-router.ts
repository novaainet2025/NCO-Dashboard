/**
 * Unified Provider Router
 *
 * Routes AI provider requests to either NCO native providers
 * or OpenCode super provider based on availability and priority.
 */

import { ncoClient, type TaskInput, type TaskResult } from './nco-client';
import { openCodeProvider, type OpenCodeStreamOptions } from './providers/opencode-provider';
import type { AIProvider } from '../types/ai-provider';
import { PROVIDER_FALLBACK_MAP, SUPER_PROVIDER_CONFIG } from '../types/ai-provider';

import { logger } from './logger';
// Stub type for backward compatibility
type StreamingOptions = {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  image?: string | File;
};

export type ProviderSource = 'nco' | 'opencode';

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
    // NOTE: 'codex' re-enabled 2026-01-07 with proper NCO integration
    const ncoProviders: AIProvider[] = [
      'gemini',
      'codex', // Re-enabled 2026-01-07
      'ollama',
      'claude-code',
      'copilot',
      'cursor-agent',
      'aider',
      'gemini-api',
    ];

    ncoProviders.forEach(provider => {
      this.routingTable.set(provider, {
        provider,
        source: 'nco',
        priority: 1,
      });
    });

    // OpenCode super provider (priority 1.5 - secondary to NCO native)
    // 75+ LLMs, antigravity quota rotation, Sisyphus agents
    this.routingTable.set('opencode', {
      provider: 'opencode',
      source: 'opencode',
      priority: 1.5,
      models: SUPER_PROVIDER_CONFIG.opencodeModels,
      supportsVision: true, // OpenCode supports vision through various models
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
    return Array.from(this.routingTable.values()).filter(r => r.source === 'nco');
  }

  /**
   * Get vision-capable providers
   */
  getVisionProviders(): ProviderRoute[] {
    return Array.from(this.routingTable.values()).filter(r => r.supportsVision);
  }

  /**
   * Get OpenCode providers
   */
  getOpenCodeProviders(): ProviderRoute[] {
    return Array.from(this.routingTable.values()).filter(r => r.source === 'opencode');
  }

  /**
   * Get fallback provider for a given provider
   * Uses PROVIDER_FALLBACK_MAP for structured fallback strategy
   */
  getFallbackProvider(provider: string): ProviderRoute | null {
    const route = this.routingTable.get(provider);
    if (!route) {
      return null;
    }

    // Use the defined fallback map if available
    const fallbackProvider = PROVIDER_FALLBACK_MAP[provider as AIProvider];
    if (fallbackProvider) {
      const fallbackRoute = this.routingTable.get(fallbackProvider);
      if (fallbackRoute) {
        return fallbackRoute;
      }
    }

    // If NCO provider fails, try OpenCode
    if (route.source === 'nco') {
      const openCodeRoute = this.routingTable.get('opencode');
      if (openCodeRoute) {
        return openCodeRoute;
      }
      return null;
    }

    // If OpenCode fails, try NCO native
    const ncoProviders = this.getNCOProviders();
    const equivalent = ncoProviders.find(p =>
      p.provider.toLowerCase().includes(route.provider.toLowerCase()) ||
      route.provider.toLowerCase().includes(p.provider.toLowerCase())
    );
    return equivalent || ncoProviders[0] || null;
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
      throw new Error(`Provider ${provider} not found. Available providers: ${Array.from(this.routingTable.keys()).join(', ')}`);
    }

    try {
      if (route.source === 'nco') {
        return await this.submitToNCO(provider as AIProvider, prompt, options);
      } else {
        return await this.submitToOpenCode(prompt, options);
      }
    } catch (error) {
      // Try fallback provider
      const fallback = this.getFallbackProvider(provider);
      if (fallback && fallback.provider !== provider) {
        logger.warn(`[UnifiedProviderRouter] Provider ${provider} failed, trying fallback ${fallback.provider}`);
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
   * Submit task to OpenCode provider
   */
  private async submitToOpenCode(
    prompt: string,
    options?: UnifiedTaskOptions
  ): Promise<TaskResult> {
    await openCodeProvider.initialize();

    const openCodeOptions: OpenCodeStreamOptions = {
      model: options?.model,
      temperature: options?.temperature,
      maxTokens: options?.maxTokens,
    };

    const result = await openCodeProvider.execute(prompt, openCodeOptions);

    if (result.success) {
      return {
        status: 'completed',
        result: {
          taskId: `opencode-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          status: 'completed',
          response: result.response || '',
          executionTime: result.executionTime || 0,
        },
        response: result.response || '',
      };
    } else {
      throw new Error(result.error || 'OpenCode task failed');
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
      // Use OpenCode streaming
      return this.streamFromOpenCode(prompt, options, onChunk);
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
   * Stream from OpenCode
   */
  private async streamFromOpenCode(
    prompt: string,
    options?: UnifiedTaskOptions,
    onChunk?: (chunk: string) => void
  ): Promise<string> {
    await openCodeProvider.initialize();

    return new Promise((resolve, reject) => {
      let fullResponse = '';

      openCodeProvider.stream(
        prompt,
        {
          model: options?.model,
          temperature: options?.temperature,
          maxTokens: options?.maxTokens,
        },
        (chunk) => {
          fullResponse += chunk;
          onChunk?.(chunk);
        },
        (result) => {
          if (result.success) {
            resolve(result.response || fullResponse);
          } else {
            reject(new Error(result.error || 'OpenCode streaming failed'));
          }
        },
        (error) => {
          reject(error);
        }
      );
    });
  }
}

/**
 * Singleton instance
 */
export const unifiedProviderRouter = new UnifiedProviderRouter();
