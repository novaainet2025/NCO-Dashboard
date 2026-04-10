/**
import { Check, File, User } from 'lucide-react';

 * Audit Logger System
 *
 * Comprehensive audit logging for all file operations and AI agent actions
 * Part of TASK-P6-003 - Audit Log System
 *
 * @module audit-logger
 */

import { nanoid } from 'nanoid';

/**
 * Audit log entry action types
 */
export enum AuditAction {
  // File Operations
  FILE_CREATE = 'file.create',
  FILE_MODIFY = 'file.modify',
  FILE_DELETE = 'file.delete',
  FILE_RENAME = 'file.rename',
  FILE_MOVE = 'file.move',
  FILE_READ = 'file.read',

  // Directory Operations
  DIR_CREATE = 'dir.create',
  DIR_DELETE = 'dir.delete',
  DIR_RENAME = 'dir.rename',
  DIR_MOVE = 'dir.move',

  // AI Agent Actions
  AI_TASK_START = 'ai.task.start',
  AI_TASK_COMPLETE = 'ai.task.complete',
  AI_TASK_FAIL = 'ai.task.fail',
  AI_TASK_CANCEL = 'ai.task.cancel',
  AI_CODE_GENERATE = 'ai.code.generate',
  AI_CODE_REFACTOR = 'ai.code.refactor',
  AI_CODE_REVIEW = 'ai.code.review',
  AI_ANALYSIS = 'ai.analysis',
  AI_SUGGESTION = 'ai.suggestion',

  // User Actions
  USER_LOGIN = 'user.login',
  USER_LOGOUT = 'user.logout',
  USER_SETTINGS_CHANGE = 'user.settings.change',

  // System Actions
  SYSTEM_START = 'system.start',
  SYSTEM_STOP = 'system.stop',
  SYSTEM_ERROR = 'system.error',
  SYSTEM_CONFIG_CHANGE = 'system.config.change',

  // Security Actions
  SECURITY_ACCESS_DENIED = 'security.access.denied',
  SECURITY_PERMISSION_CHANGE = 'security.permission.change',
  SECURITY_VIOLATION = 'security.violation',
}

/**
 * Audit log severity levels
 */
export enum AuditSeverity {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  CRITICAL = 'critical',
}

/**
 * User context for audit logs
 */
export interface AuditUser {
  id: string;
  name: string;
  role?: string;
  agent?: string; // AI agent identifier
}

/**
 * Resource affected by the action
 */
export interface AuditResource {
  type: 'file' | 'directory' | 'task' | 'system' | 'config' | 'user';
  id: string;
  path?: string;
  name?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Context information for the audit event
 */
export interface AuditContext {
  workspaceId?: string;
  projectId?: string;
  sessionId?: string;
  requestId?: string;
  source?: string; // e.g., 'ui', 'api', 'cli', 'agent'
  environment?: string; // e.g., 'development', 'production'
  ipAddress?: string;
  userAgent?: string;
  parentEventId?: string; // For tracking related events
}

/**
 * Complete audit log entry
 */
export interface AuditLogEntry {
  id: string;
  timestamp: number;
  action: AuditAction;
  severity: AuditSeverity;
  user: AuditUser;
  resource?: AuditResource;
  context?: AuditContext;
  message: string;
  details?: Record<string, unknown>;
  changes?: {
    before?: unknown;
    after?: unknown;
    diff?: string;
  };
  duration?: number; // milliseconds
  success: boolean;
  error?: {
    code: string;
    message: string;
    stack?: string;
  };
  tags?: string[];
}

/**
 * Audit logger configuration
 */
export interface AuditLoggerConfig {
  enabled: boolean;
  logLevel: AuditSeverity;
  includeStackTraces: boolean;
  maxEntrySize: number; // bytes
  batchSize: number;
  flushInterval: number; // milliseconds
  sensitiveFields: string[]; // Fields to redact
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: AuditLoggerConfig = {
  enabled: true,
  logLevel: AuditSeverity.INFO,
  includeStackTraces: false,
  maxEntrySize: 100 * 1024, // 100 KB
  batchSize: 50,
  flushInterval: 5000, // 5 seconds
  sensitiveFields: ['password', 'token', 'secret', 'apiKey', 'credential'],
};

/**
 * Storage handler interface
 */
export interface AuditStorageHandler {
  store(entries: AuditLogEntry[]): Promise<void>;
  flush(): Promise<void>;
}

/**
 * Main Audit Logger class
 */
export class AuditLogger {
  private config: AuditLoggerConfig;
  private buffer: AuditLogEntry[] = [];
  private storageHandler: AuditStorageHandler | null = null;
  private flushTimer: NodeJS.Timeout | number | null = null;
  private sessionId: string;

  constructor(config?: Partial<AuditLoggerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.sessionId = nanoid();

    // Start auto-flush timer
    if (this.config.enabled && this.config.flushInterval > 0) {
      this.startAutoFlush();
    }
  }

  /**
   * Set storage handler for persisting audit logs
   */
  setStorageHandler(handler: AuditStorageHandler): void {
    this.storageHandler = handler;
  }

  /**
   * Log a file creation event
   */
  async logFileCreate(
    user: AuditUser,
    filePath: string,
    content: string,
    context?: Partial<AuditContext>
  ): Promise<string> {
    return this.log({
      action: AuditAction.FILE_CREATE,
      severity: AuditSeverity.INFO,
      user,
      resource: {
        type: 'file',
        id: filePath,
        path: filePath,
        name: filePath.split('/').pop() || filePath,
        metadata: {
          size: content.length,
          mimeType: this.getMimeType(filePath),
        },
      },
      context,
      message: `File created: ${filePath}`,
      details: {
        contentLength: content.length,
        lineCount: content.split('\n').length,
      },
      success: true,
    });
  }

  /**
   * Log a file modification event
   */
  async logFileModify(
    user: AuditUser,
    filePath: string,
    oldContent: string,
    newContent: string,
    context?: Partial<AuditContext>
  ): Promise<string> {
    const diff = this.generateDiff(oldContent, newContent);

    return this.log({
      action: AuditAction.FILE_MODIFY,
      severity: AuditSeverity.INFO,
      user,
      resource: {
        type: 'file',
        id: filePath,
        path: filePath,
        name: filePath.split('/').pop() || filePath,
      },
      context,
      message: `File modified: ${filePath}`,
      changes: {
        before: { size: oldContent.length, lines: oldContent.split('\n').length },
        after: { size: newContent.length, lines: newContent.split('\n').length },
        diff,
      },
      success: true,
    });
  }

  /**
   * Log a file deletion event
   */
  async logFileDelete(
    user: AuditUser,
    filePath: string,
    context?: Partial<AuditContext>
  ): Promise<string> {
    return this.log({
      action: AuditAction.FILE_DELETE,
      severity: AuditSeverity.WARN,
      user,
      resource: {
        type: 'file',
        id: filePath,
        path: filePath,
        name: filePath.split('/').pop() || filePath,
      },
      context,
      message: `File deleted: ${filePath}`,
      success: true,
    });
  }

  /**
   * Log an AI agent task event
   */
  async logAITask(
    user: AuditUser,
    action: AuditAction.AI_TASK_START | AuditAction.AI_TASK_COMPLETE | AuditAction.AI_TASK_FAIL | AuditAction.AI_TASK_CANCEL,
    taskId: string,
    taskDescription: string,
    details?: Record<string, unknown>,
    context?: Partial<AuditContext>,
    duration?: number
  ): Promise<string> {
    const severityMap = {
      [AuditAction.AI_TASK_START]: AuditSeverity.INFO,
      [AuditAction.AI_TASK_COMPLETE]: AuditSeverity.INFO,
      [AuditAction.AI_TASK_FAIL]: AuditSeverity.ERROR,
      [AuditAction.AI_TASK_CANCEL]: AuditSeverity.WARN,
    };

    return this.log({
      action,
      severity: severityMap[action],
      user,
      resource: {
        type: 'task',
        id: taskId,
        name: taskDescription,
        metadata: details,
      },
      context,
      message: `AI Task ${action.split('.').pop()}: ${taskDescription}`,
      details,
      duration,
      success: action === AuditAction.AI_TASK_COMPLETE,
    });
  }

  /**
   * Log an AI code generation event
   */
  async logAICodeGeneration(
    user: AuditUser,
    filePath: string,
    prompt: string,
    generatedCode: string,
    context?: Partial<AuditContext>
  ): Promise<string> {
    return this.log({
      action: AuditAction.AI_CODE_GENERATE,
      severity: AuditSeverity.INFO,
      user,
      resource: {
        type: 'file',
        id: filePath,
        path: filePath,
        name: filePath.split('/').pop() || filePath,
      },
      context,
      message: `AI generated code for: ${filePath}`,
      details: {
        prompt: prompt.substring(0, 200), // Truncate for storage
        codeLength: generatedCode.length,
        lineCount: generatedCode.split('\n').length,
      },
      success: true,
    });
  }

  /**
   * Log a security event
   */
  async logSecurityEvent(
    user: AuditUser,
    action: AuditAction,
    resource: AuditResource,
    message: string,
    details?: Record<string, unknown>,
    context?: Partial<AuditContext>
  ): Promise<string> {
    return this.log({
      action,
      severity: AuditSeverity.CRITICAL,
      user,
      resource,
      context,
      message,
      details,
      success: false,
      tags: ['security', 'alert'],
    });
  }

  /**
   * Generic log method
   */
  async log(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<string> {
    if (!this.config.enabled) {
      return '';
    }

    // Check log level
    if (!this.shouldLog(entry.severity)) {
      return '';
    }

    // Create complete log entry
    const logEntry: AuditLogEntry = {
      id: nanoid(),
      timestamp: Date.now(),
      ...entry,
      context: {
        ...entry.context,
        sessionId: this.sessionId,
        source: entry.context?.source || 'dashboard',
        environment: entry.context?.environment || 'browser',
      },
    };

    // Redact sensitive fields
    this.redactSensitiveData(logEntry);

    // Enforce max entry size
    this.enforceMaxSize(logEntry);

    // Add to buffer
    this.buffer.push(logEntry);

    // Check if we should flush
    if (this.buffer.length >= this.config.batchSize) {
      await this.flush();
    }

    return logEntry.id;
  }

  /**
   * Force flush buffered entries
   */
  async flush(): Promise<void> {
    if (this.buffer.length === 0 || !this.storageHandler) {
      return;
    }

    const entries = [...this.buffer];
    this.buffer = [];

    try {
      await this.storageHandler.store(entries);
    } catch (error) {
      // [REMOVED] console.error('Failed to store audit logs:', error);
      // Re-add to buffer on failure
      this.buffer.unshift(...entries);
    }
  }

  /**
   * Start auto-flush timer
   */
  private startAutoFlush(): void {
    this.flushTimer = setInterval(() => {
      this.flush().catch(() => { /* flush error ignored */ });
    }, this.config.flushInterval);
  }

  /**
   * Stop auto-flush timer
   */
  private stopAutoFlush(): void {
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  /**
   * Check if severity level should be logged
   */
  private shouldLog(severity: AuditSeverity): boolean {
    const levels = [
      AuditSeverity.DEBUG,
      AuditSeverity.INFO,
      AuditSeverity.WARN,
      AuditSeverity.ERROR,
      AuditSeverity.CRITICAL,
    ];
    const currentLevelIndex = levels.indexOf(this.config.logLevel);
    const entrySeverityIndex = levels.indexOf(severity);
    return entrySeverityIndex >= currentLevelIndex;
  }

  /**
   * Redact sensitive data from log entry
   */
  private redactSensitiveData(entry: AuditLogEntry): void {
    const redact = (obj: any): any => {
      if (!obj || typeof obj !== 'object') return obj;

      for (const key in obj) {
        if (this.config.sensitiveFields.some(field =>
          key.toLowerCase().includes(field.toLowerCase())
        )) {
          obj[key] = '[REDACTED]';
        } else if (typeof obj[key] === 'object') {
          redact(obj[key]);
        }
      }
    };

    redact(entry.details);
    redact(entry.changes);
  }

  /**
   * Enforce maximum entry size
   */
  private enforceMaxSize(entry: AuditLogEntry): void {
    const size = JSON.stringify(entry).length;
    if (size > this.config.maxEntrySize) {
      // Truncate large fields
      if (entry.details) {
        entry.details = { truncated: true, originalSize: size };
      }
      if (entry.changes?.diff) {
        entry.changes.diff = entry.changes.diff.substring(0, 1000) + '... [truncated]';
      }
    }
  }

  /**
   * Generate simple diff string
   */
  private generateDiff(oldContent: string, newContent: string): string {
    const oldLines = oldContent.split('\n');
    const newLines = newContent.split('\n');
    const maxLines = Math.min(10, Math.max(oldLines.length, newLines.length));

    let diff = '';
    for (let i = 0; i < maxLines; i++) {
      if (oldLines[i] !== newLines[i]) {
        if (oldLines[i]) diff += `- ${oldLines[i]}\n`;
        if (newLines[i]) diff += `+ ${newLines[i]}\n`;
      }
    }

    return diff || 'No changes detected';
  }

  /**
   * Get MIME type from file path
   */
  private getMimeType(filePath: string): string {
    const ext = filePath.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      'ts': 'text/typescript',
      'tsx': 'text/typescript',
      'js': 'text/javascript',
      'jsx': 'text/javascript',
      'json': 'application/json',
      'md': 'text/markdown',
      'txt': 'text/plain',
      'html': 'text/html',
      'css': 'text/css',
    };
    return mimeTypes[ext || ''] || 'application/octet-stream';
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<AuditLoggerConfig>): void {
    this.config = { ...this.config, ...config };

    // Restart auto-flush if interval changed
    if (config.flushInterval !== undefined) {
      this.stopAutoFlush();
      if (this.config.enabled && this.config.flushInterval > 0) {
        this.startAutoFlush();
      }
    }
  }

  /**
   * Get current buffer size
   */
  getBufferSize(): number {
    return this.buffer.length;
  }

  /**
   * Clear buffer (use with caution)
   */
  clearBuffer(): void {
    this.buffer = [];
  }

  /**
   * Cleanup and shutdown
   */
  async shutdown(): Promise<void> {
    this.stopAutoFlush();
    await this.flush();
    if (this.storageHandler) {
      await this.storageHandler.flush();
    }
  }
}

/**
 * Singleton instance
 */
let auditLoggerInstance: AuditLogger | null = null;

/**
 * Get or create audit logger instance
 */
export function getAuditLogger(config?: Partial<AuditLoggerConfig>): AuditLogger {
  if (!auditLoggerInstance) {
    auditLoggerInstance = new AuditLogger(config);
  }
  return auditLoggerInstance;
}

/**
 * Reset audit logger (mainly for testing)
 */
export function resetAuditLogger(): void {
  if (auditLoggerInstance) {
    auditLoggerInstance.shutdown().catch(() => { /* shutdown error ignored */ });
    auditLoggerInstance = null;
  }
}
