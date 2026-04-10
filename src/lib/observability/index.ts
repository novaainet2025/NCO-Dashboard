/**
 * Observability Module
 * 
 * Centralized observability features:
 * - Performance metrics collection
 * - Request/response logging with correlation IDs
 * - Error reporting and tracking
 * - Health check endpoints integration
 */

export * from './correlation-id';
export * from './logger';
export * from './error-reporter';

import { initRequestLogger } from './logger';
import { initErrorReporter } from './error-reporter';

/**
 * Initialize all observability features
 */
export function initObservability(options?: {
  logger?: {
    enabled?: boolean;
    maxEntries?: number;
    logToConsole?: boolean;
  };
  errorReporter?: {
    enabled?: boolean;
    endpoint?: string;
    logToConsole?: boolean;
  };
}): void {
  // Initialize request logger
  initRequestLogger({
    enabled: options?.logger?.enabled !== false,
    maxEntries: options?.logger?.maxEntries || 1000,
    logToConsole: options?.logger?.logToConsole ?? import.meta.env.DEV,
  });

  // Initialize error reporter
  initErrorReporter({
    enabled: options?.errorReporter?.enabled !== false,
    endpoint: options?.errorReporter?.endpoint || '/api/observability/errors',
    logToConsole: options?.errorReporter?.logToConsole ?? import.meta.env.DEV,
  });
}
