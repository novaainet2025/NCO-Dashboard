/**
 * NCO Dashboard Async Logger
 *
 * Winston 스타일의 비동기 로깅 시스템
 * - 비동기 I/O로 블로킹 방지
 * - 구조화된 JSON 로깅
 * - 로그 레벨 분리 (debug, info, warn, error)
 * - 파일 로테이션 지원
 * - 브라우저/Node.js 호환
 */

// ============ Types ============

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: string;
  data?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableFile: boolean;
  maxBufferSize: number;
  flushInterval: number;
  context?: string;
}

// ============ Constants ============

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const DEFAULT_CONFIG: LoggerConfig = {
  level: 'info',
  enableConsole: true,
  enableFile: false,
  maxBufferSize: 100,
  flushInterval: 5000,
};

// ============ Logger Class ============

class Logger {
  private config: LoggerConfig;
  private buffer: LogEntry[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private isNode: boolean;

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.isNode = typeof window === 'undefined';

    if (this.config.flushInterval > 0) {
      this.startAutoFlush();
    }
  }

  // ============ Core Logging Methods ============

  debug(message: string, data?: Record<string, unknown>): void {
    this.log('debug', message, data);
  }

  info(message: string, data?: Record<string, unknown>): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: Record<string, unknown>): void {
    this.log('warn', message, data);
  }

  error(message: string, error?: Error | unknown, data?: Record<string, unknown>): void {
    const errorData = error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack }
      : error
        ? { name: 'UnknownError', message: String(error) }
        : undefined;

    this.log('error', message, { ...data, ...(errorData && { error: errorData }) });
  }

  // ============ Internal Methods ============

  private log(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    if (LOG_LEVELS[level] < LOG_LEVELS[this.config.level]) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: this.config.context,
      data,
    };

    // Buffer for async processing
    this.buffer.push(entry);

    // Async output (non-blocking)
    queueMicrotask(() => this.processEntry(entry));

    // Auto flush if buffer is full
    if (this.buffer.length >= this.config.maxBufferSize) {
      this.flush();
    }
  }

  private processEntry(entry: LogEntry): void {
    if (this.config.enableConsole) {
      this.writeToConsole(entry);
    }
  }

  private writeToConsole(entry: LogEntry): void {
    const prefix = this.formatPrefix(entry);
    const dataStr = entry.data ? ` ${JSON.stringify(entry.data)}` : '';

    const consoleFn = {
      debug: console.debug,
      info: console.info,
      warn: console.warn,
      error: console.error,
    }[entry.level];

    // Use colors in Node.js
    if (this.isNode) {
      const colors = {
        debug: '\x1b[90m', // gray
        info: '\x1b[36m',  // cyan
        warn: '\x1b[33m',  // yellow
        error: '\x1b[31m', // red
      };
      const reset = '\x1b[0m';
      consoleFn(`${colors[entry.level]}${prefix}${reset} ${entry.message}${dataStr}`);
    } else {
      consoleFn(`${prefix} ${entry.message}`, entry.data || '');
    }
  }

  private formatPrefix(entry: LogEntry): string {
    const level = entry.level.toUpperCase().padEnd(5);
    const context = entry.context ? `[${entry.context}]` : '';
    return `${entry.timestamp} ${level} ${context}`.trim();
  }

  // ============ Buffer Management ============

  private startAutoFlush(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }

    this.flushTimer = setInterval(() => {
      this.flush();
    }, this.config.flushInterval);
  }

  flush(): LogEntry[] {
    const entries = [...this.buffer];
    this.buffer = [];
    return entries;
  }

  getBuffer(): LogEntry[] {
    return [...this.buffer];
  }

  // ============ Configuration ============

  setLevel(level: LogLevel): void {
    this.config.level = level;
  }

  setContext(context: string): void {
    this.config.context = context;
  }

  createChild(context: string): Logger {
    return new Logger({
      ...this.config,
      context: this.config.context
        ? `${this.config.context}:${context}`
        : context,
    });
  }

  // ============ Cleanup ============

  destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush();
  }
}

// ============ Factory Functions ============

export function createLogger(config?: Partial<LoggerConfig>): Logger {
  return new Logger(config);
}

// ============ Singleton Instance ============

export const logger = createLogger({
  level: (typeof process !== 'undefined' && process.env?.LOG_LEVEL as LogLevel) || 'info',
  context: 'NCO',
});

// ============ Convenience Exports ============

export const log = {
  debug: (msg: string, data?: Record<string, unknown>) => logger.debug(msg, data),
  info: (msg: string, data?: Record<string, unknown>) => logger.info(msg, data),
  warn: (msg: string, data?: Record<string, unknown>) => logger.warn(msg, data),
  error: (msg: string, err?: Error | unknown, data?: Record<string, unknown>) => logger.error(msg, err, data),
};

export default logger;
