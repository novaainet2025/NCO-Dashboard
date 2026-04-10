/**
import { Check, Search } from 'lucide-react';

 * Web Handler for @Web symbol
 * Handles web searches via NCO backend
 */

import { ParsedSymbol } from '../symbol-parser';

export interface WebHandlerResult {
  success: boolean;
  results?: WebSearchResult[];
  error?: string;
  cached?: boolean;
}

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  source?: string;
  timestamp?: string;
}

export interface SearchCache {
  query: string;
  results: WebSearchResult[];
  timestamp: number;
}

/**
 * Handle @Web symbol references
 */
export class WebHandler {
  private apiBaseUrl: string;
  private cache: Map<string, SearchCache>;
  private cacheTimeout: number = 5 * 60 * 1000; // 5 minutes

  constructor(apiBaseUrl: string = '/api') {
    this.apiBaseUrl = apiBaseUrl;
    this.cache = new Map();
  }

  /**
   * Process @Web symbol
   */
  async handle(symbol: ParsedSymbol): Promise<WebHandlerResult> {
    const query = symbol.argument;

    if (!query || query.trim().length === 0) {
      return {
        success: false,
        error: '@Web requires a search query (e.g., @Web:TypeScript tutorial)',
      };
    }

    // Check cache first
    const cached = this.getCachedResults(query);
    if (cached) {
      return {
        success: true,
        results: cached.results,
        cached: true,
      };
    }

    // Perform search
    return await this.performSearch(query);
  }

  /**
   * Perform web search via backend
   */
  private async performSearch(query: string): Promise<WebHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/web/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Search failed: ${response.statusText}`,
        };
      }

      const data = await response.json();
      const results = this.formatResults(data.results || []);

      // Cache results
      this.cacheResults(query, results);

      return {
        success: true,
        results,
        cached: false,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error performing search',
      };
    }
  }

  /**
   * Format search results
   */
  private formatResults(rawResults: any[]): WebSearchResult[] {
    return rawResults.map((result) => ({
      title: result.title || 'Untitled',
      url: result.url || result.link || '',
      snippet: result.snippet || result.description || '',
      source: result.source || this.extractDomain(result.url || result.link || ''),
      timestamp: result.timestamp || new Date().toISOString(),
    }));
  }

  /**
   * Extract domain from URL
   */
  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch {
      return 'Unknown';
    }
  }

  /**
   * Get cached search results
   */
  private getCachedResults(query: string): SearchCache | null {
    const normalizedQuery = this.normalizeQuery(query);
    const cached = this.cache.get(normalizedQuery);

    if (!cached) {
      return null;
    }

    // Check if cache is still valid
    const now = Date.now();
    if (now - cached.timestamp > this.cacheTimeout) {
      this.cache.delete(normalizedQuery);
      return null;
    }

    return cached;
  }

  /**
   * Cache search results
   */
  private cacheResults(query: string, results: WebSearchResult[]): void {
    const normalizedQuery = this.normalizeQuery(query);
    this.cache.set(normalizedQuery, {
      query,
      results,
      timestamp: Date.now(),
    });

    // Limit cache size
    if (this.cache.size > 100) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }
  }

  /**
   * Normalize query for cache key
   */
  private normalizeQuery(query: string): string {
    return query.trim().toLowerCase();
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Clear expired cache entries
   */
  clearExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > this.cacheTimeout) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Get cache stats
   */
  getCacheStats(): {
    size: number;
    queries: string[];
    oldestEntry?: number;
    newestEntry?: number;
  } {
    const queries: string[] = [];
    let oldestEntry: number | undefined;
    let newestEntry: number | undefined;

    for (const [key, value] of this.cache.entries()) {
      queries.push(value.query);

      if (!oldestEntry || value.timestamp < oldestEntry) {
        oldestEntry = value.timestamp;
      }

      if (!newestEntry || value.timestamp > newestEntry) {
        newestEntry = value.timestamp;
      }
    }

    return {
      size: this.cache.size,
      queries,
      oldestEntry,
      newestEntry,
    };
  }

  /**
   * Search with custom parameters
   */
  async searchWithParams(params: {
    query: string;
    limit?: number;
    sources?: string[];
    language?: string;
  }): Promise<WebHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/web/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Search failed: ${response.statusText}`,
        };
      }

      const data = await response.json();
      const results = this.formatResults(data.results || []);

      return {
        success: true,
        results,
        cached: false,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error performing search',
      };
    }
  }
}
