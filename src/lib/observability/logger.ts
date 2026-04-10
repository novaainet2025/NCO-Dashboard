/**
import { Logs, Store } from 'lucide-react';

 * Request/Response Logger with Correlation IDs
 * 
 * Logs all HTTP requests and responses with correlation IDs for tracing.
 * Integrates with performance metrics and error reporting.
 */

import { generateCorrelationId, getCorrelationId, setCorrelationId, extractCorrelationId, getCorrelationIdHeader } from './correlation-id';
import type { PerformanceMetric } from '../performance/metrics';

export interface LogEntry {
  correlationId: string;
  timestamp: number;
  method: string;
  url: string;
  status?: number;
  duration?: number;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
  error?: string;
  requestSize?: number;
  responseSize?: number;
}

export interface LoggerConfig {
  enabled: boolean;
  maxEntries: number;
  logToConsole: boolean;
  logToStorage: boolean;
  storageKey: string;
}

const DEFAULT_CONFIG: LoggerConfig = {
  enabled: true,
  maxEntries: 1000,
  logToConsole: import.meta.env.DEV,
  logToStorage: true,
  storageKey: 'nco-request-logs',
};

class RequestLogger {
  private config: LoggerConfig;
  private logs: LogEntry[] = [];
  private originalFetch: typeof fetch;

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.originalFetch = window.fetch.bind(window);
    this.init();
  }

  private init(): void {
    if (!this.config.enabled || typeof window === 'undefined') return;

    // Intercept fetch requests
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const correlationId = getCorrelationId();
      const startTime = performance.now();
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const method = init?.method || 'GET';

      // Add correlation ID only to internal requests (localhost or same-origin)
      // External APIs (like Figma, GitHub, etc.) may not allow custom headers
      const headers = new Headers(init?.headers);
      const isInternalRequest = url.startsWith('/') ||
        url.includes('localhost') ||
        url.includes('127.0.0.1') ||
        url.includes(window.location.hostname);

      if (isInternalRequest) {
        headers.set(getCorrelationIdHeader(), correlationId);
      }

      // Log request
      const logEntry: LogEntry = {
        correlationId,
        timestamp: Date.now(),
        method,
        url,
        requestHeaders: Object.fromEntries(headers.entries()),
        requestSize: init?.body ? new Blob([init.body as Blob]).size : 0,
      };

      try {
        const response = await this.originalFetch(input, {
          ...init,
          headers,
        });

        const duration = performance.now() - startTime;

        // Extract correlation ID from response if present
        const responseCorrelationId = extractCorrelationId(response.headers) || correlationId;
        if (responseCorrelationId !== correlationId) {
          setCorrelationId(responseCorrelationId);
        }

        // Log response
        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });

        const responseBody = await response.clone().text();
        const responseSize = new Blob([responseBody]).size;

        this.log({
          ...logEntry,
          status: response.status,
          duration: Math.round(duration),
          responseHeaders,
          responseSize,
        });

        return response;
      } catch (error) {
        const duration = performance.now() - startTime;
        this.log({
          ...logEntry,
          duration: Math.round(duration),
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    };
  }

  private log(entry: LogEntry): void {
    if (!this.config.enabled) return;

    this.logs.push(entry);

    // Keep only last N entries
    if (this.logs.length > this.config.maxEntries) {
      this.logs.shift();
    }

    // Log to console in development
    if (this.config.logToConsole) {
      const logMethod = entry.status && entry.status >= 400 ? console.error : console.log;
      logMethod(`[${entry.correlationId}] ${entry.method} ${entry.url}`, {
        status: entry.status,
        duration: entry.duration ? `${entry.duration}ms` : undefined,
        error: entry.error,
      });
    }

    // Store in sessionStorage
    if (this.config.logToStorage && typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(this.config.storageKey);
        const logs = stored ? JSON.parse(stored) : [];
        logs.push(entry);
        
        // Keep only last N entries in storage
        if (logs.length > this.config.maxEntries) {
          logs.splice(0, logs.length - this.config.maxEntries);
        }
        
        sessionStorage.setItem(this.config.storageKey, JSON.stringify(logs));
      } catch {
        // Ignore storage errors
      }
    }
  }

  /**
   * Get all logs
   */
  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * Get logs for a specific correlation ID
   */
  getLogsByCorrelationId(correlationId: string): LogEntry[] {
    return this.logs.filter(log => log.correlationId === correlationId);
  }

  /**
   * Get logs for a specific URL pattern
   */
  getLogsByUrl(pattern: string | RegExp): LogEntry[] {
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    return this.logs.filter(log => regex.test(log.url));
  }

  /**
   * Get logs with errors
   */
  getErrorLogs(): LogEntry[] {
    return this.logs.filter(log => log.error || (log.status && log.status >= 400));
  }

  /**
   * Clear all logs
   */
  clear(): void {
    this.logs = [];
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(this.config.storageKey);
      } catch {
        // Ignore storage errors
      }
    }
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(): {
    totalRequests: number;
    averageDuration: number;
    errorRate: number;
    slowRequests: LogEntry[];
  } {
    const totalRequests = this.logs.length;
    const successfulRequests = this.logs.filter(log => log.duration && (!log.status || log.status < 400));
    const errorRequests = this.logs.filter(log => log.error || (log.status && log.status >= 400));
    
    const totalDuration = successfulRequests.reduce((sum, log) => sum + (log.duration || 0), 0);
    const averageDuration = successfulRequests.length > 0 
      ? Math.round(totalDuration / successfulRequests.length)
      : 0;

    const errorRate = totalRequests > 0 
      ? (errorRequests.length / totalRequests) * 100
      : 0;

    // Slow requests (> 1 second)
    const slowRequests = this.logs.filter(log => log.duration && log.duration > 1000);

    return {
      totalRequests,
      averageDuration,
      errorRate: Math.round(errorRate * 100) / 100,
      slowRequests: slowRequests.slice(-10), // Last 10 slow requests
    };
  }

  /**
   * Restore logs from storage
   */
  restoreFromStorage(): void {
    if (typeof window === 'undefined' || !this.config.logToStorage) return;

    try {
      const stored = sessionStorage.getItem(this.config.storageKey);
      if (stored) {
        this.logs = JSON.parse(stored);
      }
    } catch {
      // Ignore parse errors
    }
  }
}

// Singleton instance
let loggerInstance: RequestLogger | null = null;

/**
 * Initialize request/response logging
 */
export function initRequestLogger(config?: Partial<LoggerConfig>): RequestLogger {
  if (!loggerInstance) {
    loggerInstance = new RequestLogger(config);
    loggerInstance.restoreFromStorage();
  }
  return loggerInstance;
}

/**
 * Get the logger instance
 */
export function getRequestLogger(): RequestLogger | null {
  return loggerInstance;
}

/**
 * Export logger utilities
 */
export { RequestLogger };
