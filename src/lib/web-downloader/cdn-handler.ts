/**
import { Check, Download, Map } from 'lucide-react';

 * CDN Handler - Advanced CDN-aware downloader with retry strategies
 * Handles rate limiting, fallbacks, caching, and performance optimization
 */

import {
  detectCDN,
  getDownloadStrategy,
  getRateLimitInfo,
  batchUrlsByCDN,
  parseCDNUrl,
  CDNDownloadStrategy,
  CDNName,
  CDN_REGISTRY,
} from './cdn-registry';

export interface CDNDownloadOptions {
  /** URL to download */
  url: string;
  /** Maximum retries */
  maxRetries?: number;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Custom headers */
  headers?: Record<string, string>;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
  /** Progress callback */
  onProgress?: (progress: CDNDownloadProgress) => void;
}

export interface CDNDownloadProgress {
  /** Current URL being downloaded */
  url: string;
  /** Total bytes to download (if known) */
  totalBytes?: number;
  /** Bytes downloaded so far */
  downloadedBytes: number;
  /** Progress percentage */
  percentage: number;
  /** Current attempt number */
  attempt: number;
  /** CDN being used */
  cdn: CDNName;
  /** Status message */
  status: string;
  /** Time elapsed in milliseconds */
  elapsed: number;
  /** Estimated time remaining */
  etaMs?: number;
}

export interface CDNDownloadResult {
  /** Download success */
  success: boolean;
  /** Final URL that succeeded */
  finalUrl: string;
  /** CDN that succeeded */
  cdn: CDNName;
  /** Downloaded data */
  data?: ArrayBuffer | string;
  /** Content type */
  contentType?: string;
  /** Total size in bytes */
  size: number;
  /** Total attempts made */
  attempts: number;
  /** Time taken in milliseconds */
  duration: number;
  /** Errors encountered during attempts */
  errors: Array<{
    url: string;
    error: string;
    attempt: number;
  }>;
}

interface RateLimitState {
  cdn: CDNName;
  lastRequestTime: number;
  requestCount: number;
  isRateLimited: boolean;
  resetTime?: number;
}

/**
 * CDN Download Manager
 */
export class CDNDownloadManager {
  private rateLimitStates: Map<CDNName, RateLimitState> = new Map();
  private concurrentRequests: Map<CDNName, number> = new Map();
  private requestQueue: Array<{
    url: string;
    options: CDNDownloadOptions;
    resolve: (result: CDNDownloadResult) => void;
    reject: (error: Error) => void;
  }> = [];

  constructor() {
    // Initialize rate limit states
    Object.keys(CDN_REGISTRY).forEach((cdnName) => {
      this.rateLimitStates.set(cdnName as CDNName, {
        cdn: cdnName as CDNName,
        lastRequestTime: 0,
        requestCount: 0,
        isRateLimited: false,
      });
      this.concurrentRequests.set(cdnName as CDNName, 0);
    });
  }

  /**
   * Download from a CDN URL with automatic fallbacks
   */
  async download(options: CDNDownloadOptions): Promise<CDNDownloadResult> {
    const startTime = Date.now();
    const errors: CDNDownloadResult['errors'] = [];
    const strategy = getDownloadStrategy(options.url);
    const urls = [strategy.primaryUrl, ...strategy.fallbackUrls];

    for (let attempt = 1; attempt <= (options.maxRetries ?? 3); attempt++) {
      for (const url of urls) {
        try {
          const result = await this.downloadSingle(url, options, attempt, startTime);

          return result;
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          errors.push({
            url,
            error: errorMsg,
            attempt,
          });

          // Notify progress
          const cdnName = detectCDN(url);
          options.onProgress?.({
            url,
            downloadedBytes: 0,
            percentage: 0,
            attempt,
            cdn: cdnName,
            status: `Failed: ${errorMsg}`,
            elapsed: Date.now() - startTime,
          });

          // Check if we should continue
          if (options.signal?.aborted) {
            throw new Error('Download cancelled');
          }
        }
      }

      // Exponential backoff before retry
      if (attempt < (options.maxRetries ?? 3)) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
        await this.sleep(delay);
      }
    }

    throw new Error(
      `Failed to download after ${options.maxRetries ?? 3} attempts: ${errors.map((e) => e.error).join('; ')}`
    );
  }

  /**
   * Download from a single URL
   */
  private async downloadSingle(
    url: string,
    options: CDNDownloadOptions,
    attempt: number,
    startTime: number
  ): Promise<CDNDownloadResult> {
    const cdnName = detectCDN(url);

    // Check rate limits
    await this.checkRateLimit(cdnName);

    const startDownload = Date.now();

    try {
      options.onProgress?.({
        url,
        downloadedBytes: 0,
        percentage: 0,
        attempt,
        cdn: cdnName,
        status: 'Connecting...',
        elapsed: Date.now() - startTime,
      });

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), options.timeout ?? 30000);

      const response = await fetch(url, {
        headers: {
          ...getDownloadStrategy(url).headers,
          ...options.headers,
        },
        signal: options.signal ?? controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Track content length
      const contentLength = response.headers.get('content-length');
      const totalBytes = contentLength ? parseInt(contentLength, 10) : undefined;

      options.onProgress?.({
        url,
        downloadedBytes: 0,
        percentage: 0,
        totalBytes,
        attempt,
        cdn: cdnName,
        status: 'Downloading...',
        elapsed: Date.now() - startTime,
      });

      // Read response with progress tracking
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let downloadedBytes = 0;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();

          if (done) break;

          chunks.push(value);
          downloadedBytes += value.length;

          const percentage = totalBytes ? Math.round((downloadedBytes / totalBytes) * 100) : 0;

          options.onProgress?.({
            url,
            downloadedBytes,
            percentage,
            totalBytes,
            attempt,
            cdn: cdnName,
            status: 'Downloading...',
            elapsed: Date.now() - startTime,
            etaMs: totalBytes
              ? (totalBytes - downloadedBytes) / (downloadedBytes / (Date.now() - startDownload))
              : undefined,
          });

          // Check abort signal
          if (options.signal?.aborted) {
            reader.cancel();
            throw new Error('Download cancelled');
          }
        }
      } else {
        // Fallback to arrayBuffer
        const data = await response.arrayBuffer();
        downloadedBytes = data.byteLength;
      }

      const duration = Date.now() - startTime;

      return {
        success: true,
        finalUrl: url,
        cdn: cdnName,
        data:
          chunks.length > 0
            ? new Uint8Array(chunks.reduce((acc, chunk) => [...acc, ...chunk], [] as number[]))
                .buffer
            : await response.arrayBuffer(),
        contentType: response.headers.get('content-type') ?? undefined,
        size: downloadedBytes,
        attempts: attempt,
        duration,
        errors: [],
      };
    } finally {
      this.recordRequest(cdnName);
    }
  }

  /**
   * Batch download multiple URLs, optimized by CDN
   */
  async batchDownload(
    urls: string[],
    options: Omit<CDNDownloadOptions, 'url'>
  ): Promise<Map<string, CDNDownloadResult>> {
    const results = new Map<string, CDNDownloadResult>();
    const batches = batchUrlsByCDN(urls);

    // Download in batches respecting CDN rate limits
    for (const [cdnName, cdnUrls] of Object.entries(batches)) {
      const pattern = CDN_REGISTRY[cdnName as CDNName];
      const rateLimit = getRateLimitInfo(cdnName as CDNName);
      const concurrency = rateLimit.concurrentRequests;

      // Process with concurrency limit
      for (let i = 0; i < cdnUrls.length; i += concurrency) {
        const chunk = cdnUrls.slice(i, i + concurrency);

        const promises = chunk.map((url) =>
          this.download({
            url,
            ...options,
          })
            .then((result) => results.set(url, result))
            .catch((error) => {
              results.set(url, {
                success: false,
                finalUrl: url,
                cdn: cdnName as CDNName,
                size: 0,
                attempts: 0,
                duration: 0,
                errors: [
                  {
                    url,
                    error: error instanceof Error ? error.message : String(error),
                    attempt: 1,
                  },
                ],
              });
            })
        );

        await Promise.all(promises);

        // Respect rate limits between batches
        if (i + concurrency < cdnUrls.length) {
          const delay = (1000 / rateLimit.requestsPerSecond) * concurrency;
          await this.sleep(delay);
        }
      }
    }

    return results;
  }

  /**
   * Check and enforce rate limiting for a CDN
   */
  private async checkRateLimit(cdnName: CDNName): Promise<void> {
    const state = this.rateLimitStates.get(cdnName);
    if (!state) return;

    // Check if rate limited
    if (state.isRateLimited && state.resetTime) {
      const now = Date.now();
      if (now < state.resetTime) {
        const waitTime = state.resetTime - now;
        await this.sleep(waitTime);
      } else {
        state.isRateLimited = false;
        state.requestCount = 0;
      }
    }

    // Apply rate limiting
    const rateLimit = getRateLimitInfo(cdnName);
    const now = Date.now();
    const timeSinceLastRequest = now - state.lastRequestTime;
    const minInterval = 1000 / rateLimit.requestsPerSecond;

    if (timeSinceLastRequest < minInterval) {
      await this.sleep(minInterval - timeSinceLastRequest);
    }

    // Check concurrent request limit
    const concurrent = this.concurrentRequests.get(cdnName) ?? 0;
    while (concurrent >= rateLimit.concurrentRequests) {
      await this.sleep(100);
    }

    this.concurrentRequests.set(cdnName, concurrent + 1);
  }

  /**
   * Record a request for rate limiting
   */
  private recordRequest(cdnName: CDNName): void {
    const state = this.rateLimitStates.get(cdnName);
    if (!state) return;

    state.lastRequestTime = Date.now();
    state.requestCount++;

    const concurrent = this.concurrentRequests.get(cdnName) ?? 1;
    this.concurrentRequests.set(cdnName, Math.max(0, concurrent - 1));
  }

  /**
   * Helper: sleep for milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get current rate limit state
   */
  getRateLimitState(cdnName: CDNName): RateLimitState | undefined {
    return this.rateLimitStates.get(cdnName);
  }

  /**
   * Reset rate limit state for a CDN
   */
  resetRateLimit(cdnName: CDNName): void {
    const state = this.rateLimitStates.get(cdnName);
    if (state) {
      state.isRateLimited = false;
      state.requestCount = 0;
      state.resetTime = undefined;
    }
  }

  /**
   * Get statistics
   */
  getStats(): Record<
    CDNName,
    {
      lastRequestTime: number;
      isRateLimited: boolean;
      concurrentRequests: number;
    }
  > {
    const stats: Record<
      string,
      {
        lastRequestTime: number;
        isRateLimited: boolean;
        concurrentRequests: number;
      }
    > = {};

    this.rateLimitStates.forEach((state, cdnName) => {
      stats[cdnName] = {
        lastRequestTime: state.lastRequestTime,
        isRateLimited: state.isRateLimited,
        concurrentRequests: this.concurrentRequests.get(cdnName) ?? 0,
      };
    });

    return stats as Record<
      CDNName,
      {
        lastRequestTime: number;
        isRateLimited: boolean;
        concurrentRequests: number;
      }
    >;
  }
}

/**
 * Global CDN download manager instance
 */
let globalManager: CDNDownloadManager | null = null;

export function getGlobalCDNManager(): CDNDownloadManager {
  if (!globalManager) {
    globalManager = new CDNDownloadManager();
  }
  return globalManager;
}

/**
 * Convenience function for single downloads
 */
export async function downloadFromCDN(options: CDNDownloadOptions): Promise<CDNDownloadResult> {
  const manager = getGlobalCDNManager();
  return manager.download(options);
}

/**
 * Convenience function for batch downloads
 */
export async function batchDownloadFromCDN(
  urls: string[],
  options?: Omit<CDNDownloadOptions, 'url'>
): Promise<Map<string, CDNDownloadResult>> {
  const manager = getGlobalCDNManager();
  return manager.batchDownload(urls, options ?? {});
}
