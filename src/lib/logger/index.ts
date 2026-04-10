/**
 * NCO Centralized Logger
 *
 * Provides environment-aware logging with:
 * - Production-safe output (errors and warnings only)
 * - Development verbose logging
 * - Structured log format with timestamps
 * - Log level filtering
 * - Performance timing utilities
 * - Error tracking integration
 *
 * Replaces direct console.* calls for better control and security.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogCategory =
  | 'api'
  | 'websocket'
  | 'task'
  | 'chat'
  | 'ai'
  | 'store'
  | 'component'
  | 'vibe'
  | 'plugin'
  | 'system'
  | 'performance'
  | 'general';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  category: LogCategory;
  message: string;
  data?: unknown;
  error?: Error;
  duration?: number;
}

export interface LoggerConfig {
  enabled: boolean;
  minLevel: LogLevel;
  enabledCategories: LogCategory[] | 'all';
  includeTimestamp: boolean;
  includeCategory: boolean;
  maxLogHistory: number;
}

// Log level priorities (lower = more verbose)
const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

// Default configuration
const DEFAULT_CONFIG: LoggerConfig = {
  enabled: true,
  minLevel: (typeof import.meta !== 'undefined' && import.meta.env?.PROD) ? 'warn' : 'debug',
  enabledCategories: 'all',
  includeTimestamp: true,
  includeCategory: true,
  maxLogHistory: 1000,
};

// In-memory log history for debugging
const logHistory: LogEntry[] = [];

// Current configuration
let config: LoggerConfig = { ...DEFAULT_CONFIG };

/**
 * Configure the logger
 */
export function configureLogger(options: Partial<LoggerConfig>): void {
  config = { ...config, ...options };
}

/**
 * Check if logging is enabled for a level and category
 */
function shouldLog(level: LogLevel, category: LogCategory): boolean {
  if (!config.enabled) return false;

  // Check level
  if (LOG_LEVEL_PRIORITY[level] < LOG_LEVEL_PRIORITY[config.minLevel]) {
    return false;
  }

  // Check category
  if (config.enabledCategories !== 'all') {
    if (!config.enabledCategories.includes(category)) {
      return false;
    }
  }

  return true;
}

/**
 * Format log prefix
 */
function formatPrefix(level: LogLevel, category: LogCategory): string {
  const parts: string[] = [];

  if (config.includeTimestamp) {
    const now = new Date();
    parts.push(`[${now.toISOString().slice(11, 23)}]`);
  }

  parts.push(`[${level.toUpperCase()}]`);

  if (config.includeCategory) {
    parts.push(`[${category}]`);
  }

  return parts.join(' ');
}

/**
 * Add entry to history
 */
function addToHistory(entry: LogEntry): void {
  logHistory.push(entry);
  if (logHistory.length > config.maxLogHistory) {
    logHistory.shift();
  }
}

/**
 * Core logging function
 */
function log(
  level: LogLevel,
  category: LogCategory,
  message: string,
  data?: unknown,
  error?: Error
): void {
  if (!shouldLog(level, category)) return;

  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    data,
    error,
  };

  addToHistory(entry);

  const prefix = formatPrefix(level, category);
  const fullMessage = `${prefix} ${message}`;

  // Output to console based on level
  switch (level) {
    case 'debug':
      if (data !== undefined) {
        console.debug(fullMessage, data);
      } else {
        console.debug(fullMessage);
      }
      break;
    case 'info':
      if (data !== undefined) {
        console.info(fullMessage, data);
      } else {
        console.info(fullMessage);
      }
      break;
    case 'warn':
      if (data !== undefined) {
        console.warn(fullMessage, data);
      } else {
        console.warn(fullMessage);
      }
      break;
    case 'error':
      if (error) {
        console.error(fullMessage, error, data);
      } else if (data !== undefined) {
        console.error(fullMessage, data);
      } else {
        console.error(fullMessage);
      }
      break;
  }
}

/**
 * Create a category-scoped logger
 */
export function createLogger(category: LogCategory) {
  // Helper to normalize error parameter
  const normalizeError = (err: unknown): Error | undefined => {
    if (!err) return undefined;
    if (err instanceof Error) return err;
    if (typeof err === 'string') return new Error(err);
    return new Error(String(err));
  };

  // Helper to combine multiple args into data object
  const combineArgs = (...args: unknown[]): unknown => {
    if (args.length === 0) return undefined;
    if (args.length === 1) return args[0];
    return { args };
  };

  return {
    debug: (message: string, ...args: unknown[]) => log('debug', category, message, combineArgs(...args)),
    info: (message: string, ...args: unknown[]) => log('info', category, message, combineArgs(...args)),
    warn: (message: string, ...args: unknown[]) => log('warn', category, message, combineArgs(...args)),
    error: (message: string, ...args: unknown[]) => {
      // First arg could be an Error or additional data
      const firstArg = args[0];
      const rest = args.slice(1);
      if (firstArg instanceof Error || (firstArg && typeof firstArg === 'object' && 'stack' in (firstArg as object))) {
        log('error', category, message, combineArgs(...rest), normalizeError(firstArg));
      } else {
        log('error', category, message, combineArgs(...args));
      }
    },

    /**
     * Time a function and log the duration
     */
    time: async <T>(label: string, fn: () => Promise<T>): Promise<T> => {
      const start = performance.now();
      try {
        const result = await fn();
        const duration = performance.now() - start;
        log('debug', category, `${label} completed`, { duration: `${duration.toFixed(2)}ms` });
        return result;
      } catch (error) {
        const duration = performance.now() - start;
        log('error', category, `${label} failed`, { duration: `${duration.toFixed(2)}ms` }, error as Error);
        throw error;
      }
    },

    /**
     * Time a sync function and log the duration
     */
    timeSync: <T>(label: string, fn: () => T): T => {
      const start = performance.now();
      try {
        const result = fn();
        const duration = performance.now() - start;
        log('debug', category, `${label} completed`, { duration: `${duration.toFixed(2)}ms` });
        return result;
      } catch (error) {
        const duration = performance.now() - start;
        log('error', category, `${label} failed`, { duration: `${duration.toFixed(2)}ms` }, error as Error);
        throw error;
      }
    },

    /**
     * Log with structured data
     */
    structured: (level: LogLevel, message: string, data: Record<string, unknown>) => {
      log(level, category, message, data);
    },

    /**
     * Create a child logger with a sub-category prefix
     */
    child: (subCategory: string) => {
      return {
        debug: (message: string, ...args: unknown[]) => log('debug', category, `[${subCategory}] ${message}`, combineArgs(...args)),
        info: (message: string, ...args: unknown[]) => log('info', category, `[${subCategory}] ${message}`, combineArgs(...args)),
        warn: (message: string, ...args: unknown[]) => log('warn', category, `[${subCategory}] ${message}`, combineArgs(...args)),
        error: (message: string, ...args: unknown[]) => {
          const firstArg = args[0];
          const rest = args.slice(1);
          if (firstArg instanceof Error || (firstArg && typeof firstArg === 'object' && 'stack' in (firstArg as object))) {
            log('error', category, `[${subCategory}] ${message}`, combineArgs(...rest), normalizeError(firstArg));
          } else {
            log('error', category, `[${subCategory}] ${message}`, combineArgs(...args));
          }
        },
      };
    },
  };
}

/**
 * Get log history
 */
export function getLogHistory(): LogEntry[] {
  return [...logHistory];
}

/**
 * Clear log history
 */
export function clearLogHistory(): void {
  logHistory.length = 0;
}

/**
 * Get logs filtered by level and/or category
 */
export function filterLogs(options: {
  level?: LogLevel;
  category?: LogCategory;
  since?: Date;
}): LogEntry[] {
  return logHistory.filter(entry => {
    if (options.level && entry.level !== options.level) return false;
    if (options.category && entry.category !== options.category) return false;
    if (options.since && new Date(entry.timestamp) < options.since) return false;
    return true;
  });
}

/**
 * Export logs as JSON
 */
export function exportLogs(): string {
  return JSON.stringify(logHistory, null, 2);
}

// Pre-configured loggers for common categories
export const apiLogger = createLogger('api');
export const wsLogger = createLogger('websocket');
export const taskLogger = createLogger('task');
export const chatLogger = createLogger('chat');
export const aiLogger = createLogger('ai');
export const storeLogger = createLogger('store');
export const componentLogger = createLogger('component');
export const vibeLogger = createLogger('vibe');
export const pluginLogger = createLogger('plugin');
export const systemLogger = createLogger('system');
export const perfLogger = createLogger('performance');

// Aliased exports for Zustand stores
export { storeLogger as zustandLogger };

// Default logger for general use
export const logger = createLogger('general');

// Export the core log function for direct use (for nco-core.ts re-export)
export { log };

export default logger;
