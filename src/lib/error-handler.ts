/**
import { Check, Logs, Network } from 'lucide-react';

 * Centralized Error Handler
 *
 * Provides unified error handling across the NCO Dashboard.
 * Consolidates error classification, parsing, and response handling.
 *
 * @module error-handler
 */

import { parseRateLimitError, formatRetryTime } from './rate-limit-parser';
import { issueLogger } from './issue-logger';
import type { AIProvider } from './nco-client';

// ==================================================
// Error Types
// ==================================================

/**
 * Error category for classification
 */
export type ErrorCategory =
  | 'rate_limit'
  | 'network'
  | 'auth'
  | 'validation'
  | 'timeout'
  | 'daemon'
  | 'task'
  | 'unknown';

/**
 * Error severity levels
 */
export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Structured error information
 */
export interface NCOError {
  category: ErrorCategory;
  severity: ErrorSeverity;
  message: string;
  originalError?: Error;
  retryable: boolean;
  retryAfterMs?: number;
  context?: Record<string, unknown>;
}

/**
 * Error handler options
 */
export interface ErrorHandlerOptions {
  /** Whether to auto-log to issue logger */
  autoLog?: boolean;
  /** Whether to show console output */
  consoleLog?: boolean;
  /** AI provider context (for rate limit handling) */
  ai?: AIProvider;
  /** Additional context for logging */
  context?: Record<string, unknown>;
  /** Source component/function name */
  source?: string;
}

// ==================================================
// Error Detection Patterns
// ==================================================

const ERROR_PATTERNS = {
  // Rate limit patterns
  rateLimit: [
    'quota_exceeded',
    'quota exceeded',
    'rate limit',
    'rate_limit',
    'too many requests',
    '429',
    'resource_exhausted',
    'limit reached',
    'exceeded your limit',
    'no quota',
    'quota will reset',
    'exhausted your capacity',
  ],

  // Network error patterns
  network: [
    'network error',
    'failed to fetch',
    'connection refused',
    'econnrefused',
    'enotfound',
    'etimedout',
    'socket hang up',
    'net::err',
    'cors',
    'connection reset',
    '5',  // 5xx errors (500, 502, 503, etc)
  ],

  // Auth error patterns
  auth: [
    'unauthorized',
    '401',
    '403',
    'forbidden',
    'invalid token',
    'expired token',
    'authentication failed',
    'not authenticated',
    'invalid api key',
    'api key',
  ],

  // Validation error patterns
  validation: [
    'validation error',
    'invalid',
    'required field',
    'missing field',
    'bad request',
    '400',
    'malformed',
    'schema',
    'type error',
  ],

  // Timeout patterns
  timeout: [
    'timeout',
    'timed out',
    'deadline exceeded',
    'request took too long',
    'operation timed out',
    'etimedout',
  ],

  // Daemon/worker patterns
  daemon: [
    'daemon',
    'worker',
    'process died',
    'sigkill',
    'sigterm',
    'not running',
    'offline',
    'no workers available',
  ],

  // Task failure patterns
  task: [
    'task failed',
    'task error',
    'execution failed',
    'job failed',
    'processing error',
  ],
};

// ==================================================
// Core Functions
// ==================================================

/**
 * Classify error into category
 */
export function classifyError(error: Error | string): ErrorCategory {
  const message = typeof error === 'string' ? error : error.message;
  const lowerMessage = message.toLowerCase();

  // Check patterns in priority order
  for (const pattern of ERROR_PATTERNS.rateLimit) {
    if (lowerMessage.includes(pattern)) return 'rate_limit';
  }

  for (const pattern of ERROR_PATTERNS.auth) {
    if (lowerMessage.includes(pattern)) return 'auth';
  }

  for (const pattern of ERROR_PATTERNS.timeout) {
    if (lowerMessage.includes(pattern)) return 'timeout';
  }

  for (const pattern of ERROR_PATTERNS.validation) {
    if (lowerMessage.includes(pattern)) return 'validation';
  }

  for (const pattern of ERROR_PATTERNS.daemon) {
    if (lowerMessage.includes(pattern)) return 'daemon';
  }

  for (const pattern of ERROR_PATTERNS.task) {
    if (lowerMessage.includes(pattern)) return 'task';
  }

  for (const pattern of ERROR_PATTERNS.network) {
    if (lowerMessage.includes(pattern)) return 'network';
  }

  return 'unknown';
}

/**
 * Determine error severity based on category
 */
export function getSeverity(category: ErrorCategory): ErrorSeverity {
  switch (category) {
    case 'rate_limit':
      return 'medium';
    case 'network':
      return 'high';
    case 'auth':
      return 'high';
    case 'validation':
      return 'low';
    case 'timeout':
      return 'medium';
    case 'daemon':
      return 'critical';
    case 'task':
      return 'medium';
    default:
      return 'medium';
  }
}

/**
 * Check if error is retryable
 */
export function isRetryable(category: ErrorCategory): boolean {
  switch (category) {
    case 'rate_limit':
      return true; // After cooldown
    case 'network':
      return true; // Temporary issue
    case 'timeout':
      return true;
    case 'auth':
      return false; // Needs credential fix
    case 'validation':
      return false; // Needs input fix
    case 'daemon':
      return true; // May recover
    case 'task':
      return false; // Task-specific issue
    default:
      return false;
  }
}

/**
 * Parse error into structured NCOError
 */
export function parseError(
  error: Error | string,
  options: ErrorHandlerOptions = {}
): NCOError {
  const message = typeof error === 'string' ? error : error.message;
  const originalError = typeof error === 'string' ? undefined : error;
  const category = classifyError(error);
  const severity = getSeverity(category);
  const retryable = isRetryable(category);

  let retryAfterMs: number | undefined;

  // Special handling for rate limits
  if (category === 'rate_limit') {
    const parsed = parseRateLimitError(message);
    if (parsed.retryAfterMs > 0) {
      retryAfterMs = parsed.retryAfterMs;
    }
  }

  return {
    category,
    severity,
    message,
    originalError,
    retryable,
    retryAfterMs,
    context: options.context,
  };
}

/**
 * Handle error with unified processing
 * - Classifies error
 * - Logs to issue logger if appropriate
 * - Returns structured error info
 */
export function handleError(
  error: Error | string,
  options: ErrorHandlerOptions = {}
): NCOError {
  const {
    autoLog = true,
    consoleLog = true,
    ai,
    context,
    source = 'Unknown',
  } = options;

  const ncoError = parseError(error, { context });

  // Console logging
  if (consoleLog) {
    const prefix = `[${source}]`;
    if (ncoError.severity === 'critical') {
      // [REMOVED] console.error(prefix, 'CRITICAL:', ncoError.message);
    } else if (ncoError.severity === 'high') {
      // [REMOVED] console.error(prefix, 'ERROR:', ncoError.message);
    } else {
      // [REMOVED] console.warn(prefix, 'Warning:', ncoError.message);
    }
  }

  // Auto-log to issue logger
  if (autoLog) {
    const title = `[${ncoError.category}] ${ncoError.message.substring(0, 100)}`;

    switch (ncoError.category) {
      case 'rate_limit':
        if (ai) {
          const retryText = ncoError.retryAfterMs
            ? formatRetryTime(ncoError.retryAfterMs)
            : 'unknown';
          issueLogger.logRateLimit(ai, {
            retryAfter: ncoError.retryAfterMs
              ? Math.floor(ncoError.retryAfterMs / 1000)
              : 300,
            reason: `Rate limit on ${ai}. Retry after ${retryText}`,
          });
        }
        break;

      case 'daemon':
        issueLogger.logCritical(title, ncoError.message);
        break;

      case 'network':
        issueLogger.log(title, {
          severity: 'high',
          category: 'network',
          description: ncoError.message,
        });
        break;

      case 'auth':
        issueLogger.log(title, {
          severity: 'high',
          category: 'authentication',
          description: ncoError.message,
        });
        break;

      case 'task':
        if (context?.taskName) {
          issueLogger.logTaskFailure(
            String(context.taskName),
            ncoError.message,
            { ai, source }
          );
        }
        break;

      default:
        // Only log unknown errors if they're high severity
        if (ncoError.severity !== 'low') {
          issueLogger.log(title, {
            severity: ncoError.severity,
            category: 'general',
            description: ncoError.message,
          });
        }
    }
  }

  return ncoError;
}

// ==================================================
// Utility Functions
// ==================================================

/**
 * Create user-friendly error message
 */
export function getUserMessage(ncoError: NCOError): string {
  switch (ncoError.category) {
    case 'rate_limit':
      const retryText = ncoError.retryAfterMs
        ? formatRetryTime(ncoError.retryAfterMs)
        : 'a few minutes';
      return `Rate limit reached. Please try again in ${retryText}.`;

    case 'network':
      return 'Network error. Please check your connection and try again.';

    case 'auth':
      return 'Authentication failed. Please check your credentials.';

    case 'validation':
      return 'Invalid input. Please check your data and try again.';

    case 'timeout':
      return 'Request timed out. Please try again.';

    case 'daemon':
      return 'Service is temporarily unavailable. Please try again later.';

    case 'task':
      return 'Task execution failed. Please try again or contact support.';

    default:
      return 'An unexpected error occurred. Please try again.';
  }
}

/**
 * Wrap async function with error handling
 */
export function withErrorHandling<T>(
  fn: () => Promise<T>,
  options: ErrorHandlerOptions = {}
): Promise<{ data?: T; error?: NCOError }> {
  return fn()
    .then((data) => ({ data }))
    .catch((error) => ({
      error: handleError(error, options),
    }));
}

/**
 * Create error boundary handler for React components
 */
export function createErrorBoundaryHandler(componentName: string) {
  return (error: Error, errorInfo: { componentStack: string }) => {
    handleError(error, {
      source: `ErrorBoundary:${componentName}`,
      context: {
        componentStack: errorInfo.componentStack,
      },
    });
  };
}

// ==================================================
// Export Type Guards
// ==================================================

/**
 * Check if error is an NCOError
 */
export function isNCOError(error: unknown): error is NCOError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'category' in error &&
    'severity' in error &&
    'message' in error
  );
}

/**
 * Check if error is rate limit error
 */
export function isRateLimitError(error: NCOError | Error | string): boolean {
  if (isNCOError(error)) {
    return error.category === 'rate_limit';
  }
  return classifyError(error) === 'rate_limit';
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: NCOError | Error | string): boolean {
  if (isNCOError(error)) {
    return error.retryable;
  }
  return isRetryable(classifyError(error));
}
