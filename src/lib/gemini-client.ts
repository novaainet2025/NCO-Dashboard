/**
import { Check, Send } from 'lucide-react';

 * Gemini API Client with Automatic Key Rotation
 *
 * This client uses the backend proxy (/api/gemini-api/generate) which handles:
 * - Automatic key rotation on rate limit
 * - Automatic retry with next available key
 * - Auto-wait when all keys are limited
 *
 * Usage:
 *   import { geminiClient } from './gemini-client';
 *   const response = await geminiClient.chat('Hello!');
 *   const response = await geminiClient.generate({ contents: [...] });
 */

export interface GeminiMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface GeminiChatOptions {
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface GeminiGenerateOptions {
  model?: string;
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
    topP?: number;
    topK?: number;
  };
  safetySettings?: Array<{
    category: string;
    threshold: string;
  }>;
  systemInstruction?: {
    parts: Array<{ text: string }>;
  };
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface GeminiResponse {
  success: boolean;
  text?: string;
  data?: any;
  error?: string;
  meta?: {
    keyUsed?: number;
    retryCount?: number;
    model?: string;
    allKeysExhausted?: boolean;
  };
}

export interface GeminiKeyStats {
  totalKeys: number;
  availableKeys: number;
  rateLimitedKeys: number;
  totalRequests: number;
  totalErrors: number;
  totalRetries: number;
  totalAutoRotations: number;
  healthStatus: 'healthy' | 'degraded';
  availablePercent: number;
}

class GeminiClient {
  private baseUrl = '/api/gemini-api';
  private defaultModel = 'gemini-2.0-flash-exp';

  /**
   * Send a simple chat message and get a response
   */
  async chat(
    message: string,
    options: GeminiChatOptions = {}
  ): Promise<GeminiResponse> {
    return this.chatWithHistory([{ role: 'user', content: message }], options);
  }

  /**
   * Send chat with message history
   */
  async chatWithHistory(
    messages: GeminiMessage[],
    options: GeminiChatOptions = {}
  ): Promise<GeminiResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: options.model || this.defaultModel,
          messages: messages.map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content,
          })),
          systemPrompt: options.systemPrompt,
          temperature: options.temperature,
          maxTokens: options.maxTokens,
        }),
      });

      const data = await response.json();

      if (data.success) {
        return {
          success: true,
          text: data.text,
          data: data.fullResponse,
          meta: data.meta,
        };
      } else {
        return {
          success: false,
          error: data.error || 'Unknown error',
          meta: data.meta,
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Generate content using the raw Gemini API format
   */
  async generate(
    contents: GeminiContent[],
    options: GeminiGenerateOptions = {}
  ): Promise<GeminiResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: options.model || this.defaultModel,
          contents,
          generationConfig: options.generationConfig,
          safetySettings: options.safetySettings,
          systemInstruction: options.systemInstruction,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // Extract text from response
        const text = data.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return {
          success: true,
          text,
          data: data.data,
          meta: data.meta,
        };
      } else {
        return {
          success: false,
          error: data.error || 'Unknown error',
          meta: data.meta,
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Get current API key statistics
   */
  async getStats(): Promise<GeminiKeyStats | null> {
    try {
      const response = await fetch(`${this.baseUrl}/stats`);
      const data = await response.json();

      if (data.success) {
        return data.stats as GeminiKeyStats;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Check if the Gemini API is healthy (has available keys)
   */
  async isHealthy(): Promise<boolean> {
    const stats = await this.getStats();
    return stats !== null && stats.availableKeys > 0;
  }

  /**
   * Force reload keys from backend
   */
  async reloadKeys(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/reload`, { method: 'POST' });
      const data = await response.json();
      return data.success === true;
    } catch {
      return false;
    }
  }

  /**
   * Set default model for all requests
   */
  setDefaultModel(model: string): void {
    this.defaultModel = model;
  }

  /**
   * Get available Gemini models
   */
  getAvailableModels(): string[] {
    return [
      'gemini-2.0-flash-exp',
      'gemini-2.0-flash-thinking-exp',
      'gemini-1.5-pro',
      'gemini-1.5-flash',
      'gemini-1.5-flash-8b',
    ];
  }
}

// Singleton instance
export const geminiClient = new GeminiClient();

// Default export
export default geminiClient;
