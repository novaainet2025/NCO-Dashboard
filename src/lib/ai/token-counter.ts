/**
import { Check } from 'lucide-react';

 * Token Counter - Efficient token counting for multiple AI models
 *
 * Responsibilities:
 * - Count tokens using model-specific algorithms
 * - Support Claude, GPT, Gemini models
 * - Cache token counts for performance
 * - Provide fast estimates without exact tokenizers
 *
 * Token estimation strategies:
 * 1. Character-based approximation (fastest)
 * 2. Word-based estimation (balanced)
 * 3. Regex-based tokenization (accurate)
 */

export type ModelType = 'claude' | 'gpt' | 'gemini' | 'auto';

export interface TokenCountOptions {
  model?: ModelType;
  useCache?: boolean;
  strategy?: 'fast' | 'balanced' | 'accurate';
}

export interface TokenCountResult {
  tokens: number;
  characters: number;
  words: number;
  lines: number;
  cached: boolean;
  strategy: string;
  estimatedCost?: number;
}

export interface ModelConfig {
  name: string;
  contextWindow: number;
  charsPerToken: number;
  costPer1kTokens: number;
}

// Model configurations
export const MODEL_CONFIGS: Record<ModelType, ModelConfig> = {
  claude: {
    name: 'Claude (Anthropic)',
    contextWindow: 200000, // Claude 3.5 Sonnet
    charsPerToken: 3.5,
    costPer1kTokens: 0.003,
  },
  gpt: {
    name: 'GPT-4 (OpenAI)',
    contextWindow: 128000, // GPT-4 Turbo
    charsPerToken: 4.0,
    costPer1kTokens: 0.01,
  },
  gemini: {
    name: 'Gemini (Google)',
    contextWindow: 1000000, // Gemini 1.5 Pro
    charsPerToken: 4.5,
    costPer1kTokens: 0.00125,
  },
  auto: {
    name: 'Auto-detect',
    contextWindow: 128000,
    charsPerToken: 4.0,
    costPer1kTokens: 0.005,
  },
};

// Token count cache
interface CacheEntry {
  tokens: number;
  timestamp: number;
  hash: string;
}

class TokenCache {
  private cache: Map<string, CacheEntry> = new Map();
  private maxSize = 1000;
  private ttl = 5 * 60 * 1000; // 5 minutes

  set(key: string, tokens: number): void {
    // Clean expired entries
    this.cleanup();

    // Enforce max size
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      tokens,
      timestamp: Date.now(),
      hash: this.hashString(key),
    });
  }

  get(key: string): number | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    // Check if expired
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.tokens;
  }

  clear(): void {
    this.cache.clear();
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
      }
    }
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  getStats(): { size: number; maxSize: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
    };
  }
}

// Global cache instance
const tokenCache = new TokenCache();

/**
 * Token Counter - Main class for counting tokens
 */
export class TokenCounter {
  private model: ModelType;
  private useCache: boolean;
  private strategy: 'fast' | 'balanced' | 'accurate';

  constructor(options: TokenCountOptions = {}) {
    this.model = options.model || 'auto';
    this.useCache = options.useCache !== false;
    this.strategy = options.strategy || 'balanced';
  }

  /**
   * Count tokens in text
   */
  count(text: string, options?: Partial<TokenCountOptions>): TokenCountResult {
    const model = options?.model || this.model;
    const useCache = options?.useCache !== false ? this.useCache : options.useCache;
    const strategy = options?.strategy || this.strategy;

    // Check cache first
    const cacheKey = `${model}:${strategy}:${text}`;
    if (useCache) {
      const cached = tokenCache.get(cacheKey);
      if (cached !== null) {
        return {
          tokens: cached,
          characters: text.length,
          words: this.countWords(text),
          lines: this.countLines(text),
          cached: true,
          strategy,
          estimatedCost: this.calculateCost(cached, model),
        };
      }
    }

    // Count tokens using selected strategy
    let tokens: number;
    switch (strategy) {
      case 'fast':
        tokens = this.fastEstimate(text, model);
        break;
      case 'balanced':
        tokens = this.balancedEstimate(text, model);
        break;
      case 'accurate':
        tokens = this.accurateEstimate(text, model);
        break;
    }

    // Cache result
    if (useCache) {
      tokenCache.set(cacheKey, tokens);
    }

    return {
      tokens,
      characters: text.length,
      words: this.countWords(text),
      lines: this.countLines(text),
      cached: false,
      strategy,
      estimatedCost: this.calculateCost(tokens, model),
    };
  }

  /**
   * Count tokens in multiple texts
   */
  countMultiple(texts: string[], options?: Partial<TokenCountOptions>): TokenCountResult[] {
    return texts.map(text => this.count(text, options));
  }

  /**
   * Get total tokens from multiple counts
   */
  sum(results: TokenCountResult[]): number {
    return results.reduce((sum, result) => sum + result.tokens, 0);
  }

  /**
   * Fast estimation - Character count divided by average
   */
  private fastEstimate(text: string, model: ModelType): number {
    const config = MODEL_CONFIGS[model];
    return Math.ceil(text.length / config.charsPerToken);
  }

  /**
   * Balanced estimation - Word-based with adjustments
   */
  private balancedEstimate(text: string, model: ModelType): number {
    const config = MODEL_CONFIGS[model];
    const words = this.countWords(text);
    const chars = text.length;

    // Mix of word count and character count
    // English: ~1.3 tokens per word on average
    // But adjust based on average word length
    const avgWordLength = words > 0 ? chars / words : 5;
    const tokensPerWord = avgWordLength < 4 ? 1.0 : avgWordLength < 6 ? 1.3 : 1.5;

    return Math.ceil(words * tokensPerWord);
  }

  /**
   * Accurate estimation - Regex-based tokenization
   */
  private accurateEstimate(text: string, model: ModelType): number {
    // Tokenization patterns inspired by tiktoken
    // Matches words, numbers, punctuation, whitespace
    const patterns = [
      // Words (letters and apostrophes)
      /\b[a-zA-Z]+(?:'[a-zA-Z]+)?\b/g,
      // Numbers (including decimals and commas)
      /\d+(?:[.,]\d+)*/g,
      // Punctuation
      /[^\w\s]/g,
      // Whitespace sequences
      /\s+/g,
    ];

    let tokenCount = 0;

    // Apply each pattern
    for (const pattern of patterns) {
      const matches = text.match(pattern);
      if (matches) {
        tokenCount += matches.length;
      }
    }

    // Model-specific adjustments
    const config = MODEL_CONFIGS[model];
    const adjustmentFactor = model === 'claude' ? 0.85 : model === 'gemini' ? 0.9 : 0.95;

    return Math.ceil(tokenCount * adjustmentFactor);
  }

  /**
   * Count words in text
   */
  private countWords(text: string): number {
    return text.split(/\s+/).filter(word => word.length > 0).length;
  }

  /**
   * Count lines in text
   */
  private countLines(text: string): number {
    return text.split('\n').length;
  }

  /**
   * Calculate estimated cost
   */
  private calculateCost(tokens: number, model: ModelType): number {
    const config = MODEL_CONFIGS[model];
    return (tokens / 1000) * config.costPer1kTokens;
  }

  /**
   * Get model configuration
   */
  getModelConfig(model?: ModelType): ModelConfig {
    return MODEL_CONFIGS[model || this.model];
  }

  /**
   * Check if text fits in context window
   */
  fitsInContext(text: string, model?: ModelType): boolean {
    const result = this.count(text, { model });
    const config = this.getModelConfig(model);
    return result.tokens <= config.contextWindow;
  }

  /**
   * Get remaining context space
   */
  getRemainingContext(text: string, model?: ModelType): number {
    const result = this.count(text, { model });
    const config = this.getModelConfig(model);
    return Math.max(0, config.contextWindow - result.tokens);
  }

  /**
   * Clear token cache
   */
  clearCache(): void {
    tokenCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number } {
    return tokenCache.getStats();
  }
}

// Export singleton instances
export const tokenCounter = new TokenCounter();
export const fastTokenCounter = new TokenCounter({ strategy: 'fast' });
export const accurateTokenCounter = new TokenCounter({ strategy: 'accurate' });

// Utility functions
export function countTokens(
  text: string,
  options?: TokenCountOptions
): TokenCountResult {
  return tokenCounter.count(text, options);
}

export function estimateTokens(text: string, model?: ModelType): number {
  return fastTokenCounter.count(text, { model }).tokens;
}

export function fitsInContext(text: string, model?: ModelType): boolean {
  return tokenCounter.fitsInContext(text, model);
}

export function formatTokenCount(tokens: number): string {
  if (tokens < 1000) return `${tokens} tokens`;
  if (tokens < 1000000) return `${(tokens / 1000).toFixed(1)}K tokens`;
  return `${(tokens / 1000000).toFixed(2)}M tokens`;
}

export function formatCost(cost: number): string {
  if (cost < 0.01) return `$${(cost * 100).toFixed(3)}¢`;
  return `$${cost.toFixed(4)}`;
}
