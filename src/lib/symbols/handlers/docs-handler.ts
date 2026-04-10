/**
import { Search } from 'lucide-react';

 * Docs Handler for @Docs symbol
 * Handles documentation searches for MDN, TypeScript, React, etc.
 */

import { ParsedSymbol } from '../symbol-parser';

export interface DocsHandlerResult {
  success: boolean;
  results?: DocsSearchResult[];
  error?: string;
  source?: string;
}

export interface DocsSearchResult {
  title: string;
  url: string;
  excerpt: string;
  category?: string;
  source: DocsSource;
  relevance?: number;
}

export enum DocsSource {
  MDN = 'MDN',
  TYPESCRIPT = 'TypeScript',
  REACT = 'React',
  NODE = 'Node.js',
  NEXT = 'Next.js',
  VUE = 'Vue',
  ANGULAR = 'Angular',
  GENERIC = 'Generic',
}

/**
 * Handle @Docs symbol references
 */
export class DocsHandler {
  private apiBaseUrl: string;
  private sourceUrls: Map<DocsSource, string>;

  constructor(apiBaseUrl: string = '/api') {
    this.apiBaseUrl = apiBaseUrl;
    this.sourceUrls = this.initializeSourceUrls();
  }

  /**
   * Initialize documentation source URLs
   */
  private initializeSourceUrls(): Map<DocsSource, string> {
    return new Map([
      [DocsSource.MDN, 'https://developer.mozilla.org'],
      [DocsSource.TYPESCRIPT, 'https://www.typescriptlang.org/docs'],
      [DocsSource.REACT, 'https://react.dev'],
      [DocsSource.NODE, 'https://nodejs.org/docs'],
      [DocsSource.NEXT, 'https://nextjs.org/docs'],
      [DocsSource.VUE, 'https://vuejs.org'],
      [DocsSource.ANGULAR, 'https://angular.io/docs'],
    ]);
  }

  /**
   * Process @Docs symbol
   */
  async handle(symbol: ParsedSymbol): Promise<DocsHandlerResult> {
    const topic = symbol.argument;

    if (!topic || topic.trim().length === 0) {
      return {
        success: false,
        error: '@Docs requires a topic (e.g., @Docs:Array.map or @Docs:react:hooks)',
      };
    }

    // Parse topic to extract source and query
    const { source, query } = this.parseTopic(topic);

    // Search documentation
    if (source) {
      return await this.searchSpecificSource(source, query);
    }

    return await this.searchAllSources(query);
  }

  /**
   * Parse topic to extract source and query
   * Format: "source:query" or just "query"
   */
  private parseTopic(topic: string): {
    source?: DocsSource;
    query: string;
  } {
    const parts = topic.split(':');

    if (parts.length >= 2) {
      const sourceStr = parts[0].trim().toLowerCase();
      const query = parts.slice(1).join(':').trim();

      // Try to match source
      for (const [key, value] of Object.entries(DocsSource)) {
        if (value.toLowerCase() === sourceStr || key.toLowerCase() === sourceStr) {
          return { source: value as DocsSource, query };
        }
      }
    }

    return { query: topic.trim() };
  }

  /**
   * Search specific documentation source
   */
  private async searchSpecificSource(
    source: DocsSource,
    query: string
  ): Promise<DocsHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/docs/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source,
          query,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Failed to search ${source} docs: ${response.statusText}`,
          source,
        };
      }

      const data = await response.json();
      const results = this.formatResults(data.results || [], source);

      return {
        success: true,
        results,
        source,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error searching docs',
        source,
      };
    }
  }

  /**
   * Search all documentation sources
   */
  private async searchAllSources(query: string): Promise<DocsHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/docs/search-all`, {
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
          error: errorData.error || `Failed to search docs: ${response.statusText}`,
        };
      }

      const data = await response.json();
      const results = this.formatResultsFromMultipleSources(data.results || []);

      return {
        success: true,
        results,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error searching docs',
      };
    }
  }

  /**
   * Format search results from a single source
   */
  private formatResults(rawResults: any[], source: DocsSource): DocsSearchResult[] {
    return rawResults.map((result) => ({
      title: result.title || 'Untitled',
      url: result.url || this.buildDocUrl(source, result.slug || ''),
      excerpt: result.excerpt || result.description || '',
      category: result.category,
      source,
      relevance: result.relevance || result.score,
    }));
  }

  /**
   * Format search results from multiple sources
   */
  private formatResultsFromMultipleSources(rawResults: any[]): DocsSearchResult[] {
    return rawResults
      .map((result) => {
        const source = this.parseSourceFromResult(result);
        return {
          title: result.title || 'Untitled',
          url: result.url || '',
          excerpt: result.excerpt || result.description || '',
          category: result.category,
          source,
          relevance: result.relevance || result.score,
        };
      })
      .sort((a, b) => (b.relevance || 0) - (a.relevance || 0));
  }

  /**
   * Parse source from result
   */
  private parseSourceFromResult(result: any): DocsSource {
    const sourceStr = result.source?.toLowerCase() || '';

    for (const [key, value] of Object.entries(DocsSource)) {
      if (value.toLowerCase() === sourceStr || key.toLowerCase() === sourceStr) {
        return value as DocsSource;
      }
    }

    return DocsSource.GENERIC;
  }

  /**
   * Build documentation URL
   */
  private buildDocUrl(source: DocsSource, slug: string): string {
    const baseUrl = this.sourceUrls.get(source);
    if (!baseUrl) {
      return slug;
    }

    return `${baseUrl}/${slug}`;
  }

  /**
   * Get supported documentation sources
   */
  getSupportedSources(): DocsSource[] {
    return Object.values(DocsSource);
  }

  /**
   * Get quick reference for a topic
   */
  async getQuickReference(topic: string): Promise<DocsHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/docs/quick-ref`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ topic }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Failed to get quick reference: ${response.statusText}`,
        };
      }

      const data = await response.json();

      return {
        success: true,
        results: [
          {
            title: data.title || topic,
            url: data.url || '',
            excerpt: data.content || '',
            source: this.parseSourceFromResult(data),
          },
        ],
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error getting quick reference',
      };
    }
  }

  /**
   * Get API reference for a specific method/function
   */
  async getApiReference(
    source: DocsSource,
    apiPath: string
  ): Promise<DocsHandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/docs/api-ref`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source,
          path: apiPath,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errorData.error || `Failed to get API reference: ${response.statusText}`,
          source,
        };
      }

      const data = await response.json();

      return {
        success: true,
        results: [
          {
            title: data.title || apiPath,
            url: data.url || '',
            excerpt: data.content || '',
            category: data.category,
            source,
          },
        ],
        source,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error getting API reference',
        source,
      };
    }
  }
}
