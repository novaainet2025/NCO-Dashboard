/**
import { Send, Store } from 'lucide-react';

 * Error Reporter with Correlation IDs
 * 
 * Centralized error reporting system that captures errors with correlation IDs
 * for tracing and debugging. Integrates with error boundaries and unhandled errors.
 */

import { getCorrelationId } from './correlation-id';
import { getRequestLogger } from './logger';

import { systemLogger } from '../logger';
export interface ErrorReport {
  correlationId: string;
  timestamp: number;
  error: {
    name: string;
    message: string;
    stack?: string;
  };
  context: {
    url: string;
    userAgent: string;
    componentStack?: string;
    errorBoundary?: string;
    route?: string;
    userId?: string;
  };
  severity: 'low' | 'medium' | 'high' | 'critical';
  tags: string[];
  metadata?: Record<string, unknown>;
}

export interface ErrorReporterConfig {
  enabled: boolean;
  endpoint?: string;
  logToConsole: boolean;
  logToStorage: boolean;
  storageKey: string;
  maxReports: number;
}

const DEFAULT_CONFIG: ErrorReporterConfig = {
  enabled: true,
  endpoint: '/api/observability/errors',
  logToConsole: import.meta.env.DEV,
  logToStorage: true,
  storageKey: 'nco-error-reports',
  maxReports: 500,
};

class ErrorReporter {
  private config: ErrorReporterConfig;
  private reports: ErrorReport[] = [];

  constructor(config: Partial<ErrorReporterConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.init();
  }

  private init(): void {
    if (!this.config.enabled || typeof window === 'undefined') return;

    // Restore reports from storage
    this.restoreFromStorage();

    // Capture unhandled errors
    window.addEventListener('error', (event) => {
      this.report({
        error: event.error || new Error(event.message),
        context: {
          url: window.location.href,
          userAgent: navigator.userAgent,
        },
        severity: 'high',
        tags: ['unhandled-error'],
        metadata: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
        },
      });
    });

    // Capture unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      const error = event.reason instanceof Error 
        ? event.reason 
        : new Error(String(event.reason));

      this.report({
        error,
        context: {
          url: window.location.href,
          userAgent: navigator.userAgent,
        },
        severity: 'high',
        tags: ['unhandled-rejection'],
      });
    });
  }

  /**
   * Report an error
   */
  report(options: {
    error: Error;
    context?: Partial<ErrorReport['context']>;
    severity?: ErrorReport['severity'];
    tags?: string[];
    metadata?: Record<string, unknown>;
  }): void {
    if (!this.config.enabled) return;

    const correlationId = getCorrelationId();
    const report: ErrorReport = {
      correlationId,
      timestamp: Date.now(),
      error: {
        name: options.error.name,
        message: options.error.message,
        stack: options.error.stack,
      },
      context: {
        url: window.location.href,
        userAgent: navigator.userAgent,
        ...options.context,
      },
      severity: options.severity || 'medium',
      tags: options.tags || [],
      metadata: options.metadata,
    };

    this.reports.push(report);

    // Keep only last N reports
    if (this.reports.length > this.config.maxReports) {
      this.reports.shift();
    }

    // Log to console in development
    if (this.config.logToConsole) {
      systemLogger.error(`[Error Report] ${report.error.name}: ${report.error.message}`, {
        correlationId: report.correlationId,
        severity: report.severity,
        tags: report.tags,
        context: report.context,
        metadata: report.metadata,
      });
    }

    // Store in sessionStorage
    if (this.config.logToStorage && typeof window !== 'undefined') {
      try {
        const stored = sessionStorage.getItem(this.config.storageKey);
        const reports = stored ? JSON.parse(stored) : [];
        reports.push(report);
        
        // Keep only last N reports in storage
        if (reports.length > this.config.maxReports) {
          reports.splice(0, reports.length - this.config.maxReports);
        }
        
        sessionStorage.setItem(this.config.storageKey, JSON.stringify(reports));
      } catch {
        // Ignore storage errors
      }
    }

    // Send to endpoint if configured
    if (this.config.endpoint) {
      this.sendToEndpoint(report).catch(() => {
        // Silently fail - error reporting should not break the app
      });
    }
  }

  /**
   * Send error report to endpoint
   */
  private async sendToEndpoint(report: ErrorReport): Promise<void> {
    if (!this.config.endpoint) return;

    try {
      await fetch(this.config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(report),
      });
    } catch {
      // Silently fail - error reporting should not break the app
    }
  }

  /**
   * Get all error reports
   */
  getReports(): ErrorReport[] {
    return [...this.reports];
  }

  /**
   * Get reports by correlation ID
   */
  getReportsByCorrelationId(correlationId: string): ErrorReport[] {
    return this.reports.filter(report => report.correlationId === correlationId);
  }

  /**
   * Get reports by severity
   */
  getReportsBySeverity(severity: ErrorReport['severity']): ErrorReport[] {
    return this.reports.filter(report => report.severity === severity);
  }

  /**
   * Get critical reports
   */
  getCriticalReports(): ErrorReport[] {
    return this.reports.filter(report => report.severity === 'critical');
  }

  /**
   * Clear all reports
   */
  clear(): void {
    this.reports = [];
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem(this.config.storageKey);
      } catch {
        // Ignore storage errors
      }
    }
  }

  /**
   * Restore reports from storage
   */
  restoreFromStorage(): void {
    if (typeof window === 'undefined' || !this.config.logToStorage) return;

    try {
      const stored = sessionStorage.getItem(this.config.storageKey);
      if (stored) {
        this.reports = JSON.parse(stored);
      }
    } catch {
      // Ignore parse errors
    }
  }

  /**
   * Get error statistics
   */
  getStatistics(): {
    total: number;
    bySeverity: Record<string, number>;
    byTag: Record<string, number>;
    recentErrors: ErrorReport[];
  } {
    const bySeverity: Record<string, number> = {};
    const byTag: Record<string, number> = {};

    this.reports.forEach(report => {
      bySeverity[report.severity] = (bySeverity[report.severity] || 0) + 1;
      report.tags.forEach(tag => {
        byTag[tag] = (byTag[tag] || 0) + 1;
      });
    });

    // Get last 24 hours of errors
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recentErrors = this.reports
      .filter(report => report.timestamp > oneDayAgo)
      .slice(-50); // Last 50 errors

    return {
      total: this.reports.length,
      bySeverity,
      byTag,
      recentErrors,
    };
  }
}

// Singleton instance
let reporterInstance: ErrorReporter | null = null;

/**
 * Initialize error reporter
 */
export function initErrorReporter(config?: Partial<ErrorReporterConfig>): ErrorReporter {
  if (!reporterInstance) {
    reporterInstance = new ErrorReporter(config);
  }
  return reporterInstance;
}

/**
 * Get the error reporter instance
 */
export function getErrorReporter(): ErrorReporter | null {
  return reporterInstance;
}

/**
 * Convenience function to report an error
 */
export function reportError(
  error: Error,
  options?: {
    context?: Partial<ErrorReport['context']>;
    severity?: ErrorReport['severity'];
    tags?: string[];
    metadata?: Record<string, unknown>;
  }
): void {
  const reporter = getErrorReporter();
  if (reporter) {
    reporter.report({
      error,
      ...options,
    });
  }
}

export { ErrorReporter };
