/**
 * Plugin Logger - Simplified logger for Vite plugins
 *
 * This file provides a simple logger for Vite plugins that can be imported
 * without relying on the @/ path alias which doesn't work during Vite config loading.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface PluginLoggerType {
  debug: (message: string, data?: Record<string, unknown>) => void;
  info: (message: string, data?: Record<string, unknown>) => void;
  warn: (message: string, data?: Record<string, unknown>) => void;
  error: (message: string, error?: Error | unknown, data?: Record<string, unknown>) => void;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] >= LOG_LEVELS[currentLevel];
}

function formatMessage(context: string, message: string): string {
  return `[${context}] ${message}`;
}

function createPluginLogger(context: string): PluginLoggerType {
  return {
    debug: (message: string, data?: Record<string, unknown>) => {
      if (shouldLog('debug')) {
        console.debug(formatMessage(context, message), data || '');
      }
    },
    info: (message: string, data?: Record<string, unknown>) => {
      if (shouldLog('info')) {
        console.info(formatMessage(context, message), data || '');
      }
    },
    warn: (message: string, data?: Record<string, unknown>) => {
      if (shouldLog('warn')) {
        console.warn(formatMessage(context, message), data || '');
      }
    },
    error: (message: string, error?: Error | unknown, data?: Record<string, unknown>) => {
      if (shouldLog('error')) {
        const errorData = error instanceof Error
          ? { name: error.name, message: error.message, stack: error.stack }
          : error
            ? { message: String(error) }
            : undefined;
        console.error(formatMessage(context, message), { ...data, error: errorData });
      }
    },
  };
}

export const pluginLogger = createPluginLogger('Plugin');
export const chatLogger = createPluginLogger('Chat');
export const apiLogger = createPluginLogger('API');
export const aiLogger = createPluginLogger('AI');
export const taskLogger = createPluginLogger('Task');

export default pluginLogger;
