/**
import { Check, Filter, Import, Logs, Save, User } from 'lucide-react';

 * Command Audit System
 *
 * Logs all executed and blocked commands for security auditing and compliance.
 * Provides query capabilities and export functionality.
 *
 * @module command-audit
 */

import type { InterceptionResult, InterceptionDecision } from './command-interceptor';
import type { RiskLevel } from './destructive-patterns';

/**
 * Audit action types
 */
export const AuditAction = {
  EXECUTED: 'executed',
  BLOCKED: 'blocked',
  CANCELLED: 'cancelled',
  ALLOWED: 'allowed',
  PROMPTED: 'prompted'
} as const;

export type AuditAction = typeof AuditAction[keyof typeof AuditAction];

/**
 * Audit log entry
 */
export interface AuditEntry {
  /** Unique entry ID */
  id: string;
  /** Timestamp of the action */
  timestamp: Date;
  /** The command that was executed or blocked */
  command: string;
  /** The action taken */
  action: AuditAction;
  /** Interception decision */
  decision: InterceptionDecision;
  /** Risk level (if any) */
  riskLevel: RiskLevel | null;
  /** Patterns that matched */
  patterns: Array<{
    id: string;
    name: string;
    riskLevel: RiskLevel;
    category: string;
  }>;
  /** User who executed the command (if available) */
  user?: string;
  /** Session ID (if available) */
  sessionId?: string;
  /** Additional metadata */
  metadata?: Record<string, any>;
  /** Reason for the decision */
  reason: string;
  /** Exit code (for executed commands) */
  exitCode?: number;
  /** Execution duration in ms (for executed commands) */
  duration?: number;
}

/**
 * Audit query filters
 */
export interface AuditQueryFilter {
  /** Filter by action type */
  action?: AuditAction | AuditAction[];
  /** Filter by risk level */
  riskLevel?: RiskLevel | RiskLevel[];
  /** Filter by date range */
  startDate?: Date;
  endDate?: Date;
  /** Filter by command pattern (regex) */
  commandPattern?: string | RegExp;
  /** Filter by user */
  user?: string;
  /** Filter by session */
  sessionId?: string;
  /** Limit number of results */
  limit?: number;
  /** Skip number of results (for pagination) */
  offset?: number;
  /** Sort order */
  sortOrder?: 'asc' | 'desc';
}

/**
 * Audit statistics
 */
export interface AuditStats {
  /** Total number of entries */
  total: number;
  /** Count by action type */
  byAction: Record<AuditAction, number>;
  /** Count by risk level */
  byRiskLevel: Record<string, number>;
  /** Commands executed */
  executed: number;
  /** Commands blocked */
  blocked: number;
  /** Commands cancelled by user */
  cancelled: number;
  /** Date range of entries */
  dateRange: {
    oldest: Date | null;
    newest: Date | null;
  };
  /** Most common patterns */
  topPatterns: Array<{ id: string; name: string; count: number }>;
}

/**
 * Command Audit Logger
 */
export class CommandAuditLogger {
  private entries: AuditEntry[] = [];
  private maxEntries: number;
  private currentSessionId: string;

  constructor(maxEntries: number = 10000) {
    this.maxEntries = maxEntries;
    this.currentSessionId = this.generateSessionId();
    this.loadFromStorage();
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate a unique entry ID
   */
  private generateEntryId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Log a command action
   */
  public log(
    command: string,
    action: AuditAction,
    interceptionResult: InterceptionResult,
    options: {
      user?: string;
      exitCode?: number;
      duration?: number;
      metadata?: Record<string, any>;
    } = {}
  ): AuditEntry {
    const entry: AuditEntry = {
      id: this.generateEntryId(),
      timestamp: new Date(),
      command,
      action,
      decision: interceptionResult.decision,
      riskLevel: interceptionResult.riskLevel,
      patterns: interceptionResult.patterns.map(p => ({
        id: p.id,
        name: p.name,
        riskLevel: p.riskLevel,
        category: p.category
      })),
      sessionId: this.currentSessionId,
      reason: interceptionResult.reason,
      ...options
    };

    this.entries.push(entry);

    // Enforce max entries limit (remove oldest)
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(-this.maxEntries);
    }

    this.saveToStorage();
    return entry;
  }

  /**
   * Log an executed command
   */
  public logExecuted(
    command: string,
    interceptionResult: InterceptionResult,
    exitCode?: number,
    duration?: number,
    metadata?: Record<string, any>
  ): AuditEntry {
    return this.log(command, AuditAction.EXECUTED, interceptionResult, {
      exitCode,
      duration,
      metadata
    });
  }

  /**
   * Log a blocked command
   */
  public logBlocked(
    command: string,
    interceptionResult: InterceptionResult,
    metadata?: Record<string, any>
  ): AuditEntry {
    return this.log(command, AuditAction.BLOCKED, interceptionResult, { metadata });
  }

  /**
   * Log a cancelled command
   */
  public logCancelled(
    command: string,
    interceptionResult: InterceptionResult,
    metadata?: Record<string, any>
  ): AuditEntry {
    return this.log(command, AuditAction.CANCELLED, interceptionResult, { metadata });
  }

  /**
   * Log an allowed command
   */
  public logAllowed(
    command: string,
    interceptionResult: InterceptionResult,
    metadata?: Record<string, any>
  ): AuditEntry {
    return this.log(command, AuditAction.ALLOWED, interceptionResult, { metadata });
  }

  /**
   * Query audit log with filters
   */
  public query(filter: AuditQueryFilter = {}): AuditEntry[] {
    let results = [...this.entries];

    // Filter by action
    if (filter.action) {
      const actions = Array.isArray(filter.action) ? filter.action : [filter.action];
      results = results.filter(e => actions.includes(e.action));
    }

    // Filter by risk level
    if (filter.riskLevel) {
      const riskLevels = Array.isArray(filter.riskLevel) ? filter.riskLevel : [filter.riskLevel];
      results = results.filter(e => e.riskLevel && riskLevels.includes(e.riskLevel));
    }

    // Filter by date range
    if (filter.startDate) {
      results = results.filter(e => e.timestamp >= filter.startDate!);
    }
    if (filter.endDate) {
      results = results.filter(e => e.timestamp <= filter.endDate!);
    }

    // Filter by command pattern
    if (filter.commandPattern) {
      const pattern = typeof filter.commandPattern === 'string'
        ? new RegExp(filter.commandPattern, 'i')
        : filter.commandPattern;
      results = results.filter(e => pattern.test(e.command));
    }

    // Filter by user
    if (filter.user) {
      results = results.filter(e => e.user === filter.user);
    }

    // Filter by session
    if (filter.sessionId) {
      results = results.filter(e => e.sessionId === filter.sessionId);
    }

    // Sort
    const sortOrder = filter.sortOrder || 'desc';
    results.sort((a, b) => {
      const timeA = a.timestamp.getTime();
      const timeB = b.timestamp.getTime();
      return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });

    // Pagination
    const offset = filter.offset || 0;
    const limit = filter.limit || results.length;
    results = results.slice(offset, offset + limit);

    return results;
  }

  /**
   * Get recent entries
   */
  public getRecent(count: number = 100): AuditEntry[] {
    return this.query({ limit: count, sortOrder: 'desc' });
  }

  /**
   * Get entries by session
   */
  public getBySession(sessionId: string): AuditEntry[] {
    return this.query({ sessionId, sortOrder: 'asc' });
  }

  /**
   * Get current session entries
   */
  public getCurrentSession(): AuditEntry[] {
    return this.getBySession(this.currentSessionId);
  }

  /**
   * Get statistics
   */
  public getStats(filter?: AuditQueryFilter): AuditStats {
    const entries = filter ? this.query(filter) : this.entries;

    const stats: AuditStats = {
      total: entries.length,
      byAction: {
        [AuditAction.EXECUTED]: 0,
        [AuditAction.BLOCKED]: 0,
        [AuditAction.CANCELLED]: 0,
        [AuditAction.ALLOWED]: 0,
        [AuditAction.PROMPTED]: 0
      },
      byRiskLevel: {},
      executed: 0,
      blocked: 0,
      cancelled: 0,
      dateRange: {
        oldest: null,
        newest: null
      },
      topPatterns: []
    };

    const patternCounts = new Map<string, { id: string; name: string; count: number }>();

    for (const entry of entries) {
      // Count by action
      stats.byAction[entry.action]++;

      // Count specific actions
      if (entry.action === AuditAction.EXECUTED) stats.executed++;
      if (entry.action === AuditAction.BLOCKED) stats.blocked++;
      if (entry.action === AuditAction.CANCELLED) stats.cancelled++;

      // Count by risk level
      if (entry.riskLevel) {
        stats.byRiskLevel[entry.riskLevel] = (stats.byRiskLevel[entry.riskLevel] || 0) + 1;
      }

      // Track date range
      if (!stats.dateRange.oldest || entry.timestamp < stats.dateRange.oldest) {
        stats.dateRange.oldest = entry.timestamp;
      }
      if (!stats.dateRange.newest || entry.timestamp > stats.dateRange.newest) {
        stats.dateRange.newest = entry.timestamp;
      }

      // Count patterns
      for (const pattern of entry.patterns) {
        const existing = patternCounts.get(pattern.id);
        if (existing) {
          existing.count++;
        } else {
          patternCounts.set(pattern.id, {
            id: pattern.id,
            name: pattern.name,
            count: 1
          });
        }
      }
    }

    // Get top patterns
    stats.topPatterns = Array.from(patternCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return stats;
  }

  /**
   * Clear all audit entries
   */
  public clear(): void {
    this.entries = [];
    this.saveToStorage();
  }

  /**
   * Clear entries older than a date
   */
  public clearBefore(date: Date): number {
    const beforeCount = this.entries.length;
    this.entries = this.entries.filter(e => e.timestamp >= date);
    this.saveToStorage();
    return beforeCount - this.entries.length;
  }

  /**
   * Export audit log as JSON
   */
  public exportJSON(): string {
    return JSON.stringify({
      exportDate: new Date().toISOString(),
      sessionId: this.currentSessionId,
      entryCount: this.entries.length,
      entries: this.entries
    }, null, 2);
  }

  /**
   * Export audit log as CSV
   */
  public exportCSV(): string {
    const headers = [
      'ID',
      'Timestamp',
      'Command',
      'Action',
      'Decision',
      'Risk Level',
      'Patterns',
      'Reason',
      'User',
      'Session ID',
      'Exit Code',
      'Duration (ms)'
    ];

    const rows = this.entries.map(entry => [
      entry.id,
      entry.timestamp.toISOString(),
      `"${entry.command.replace(/"/g, '""')}"`,
      entry.action,
      entry.decision,
      entry.riskLevel || '',
      entry.patterns.map(p => p.name).join('; '),
      `"${entry.reason.replace(/"/g, '""')}"`,
      entry.user || '',
      entry.sessionId || '',
      entry.exitCode !== undefined ? entry.exitCode.toString() : '',
      entry.duration !== undefined ? entry.duration.toString() : ''
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  /**
   * Import audit log from JSON
   */
  public importJSON(json: string): number {
    try {
      const data = JSON.parse(json);
      if (!data.entries || !Array.isArray(data.entries)) {
        throw new Error('Invalid audit log format');
      }

      // Convert timestamp strings back to Date objects
      const importedEntries = data.entries.map((entry: any) => ({
        ...entry,
        timestamp: new Date(entry.timestamp)
      }));

      this.entries.push(...importedEntries);

      // Enforce max entries limit
      if (this.entries.length > this.maxEntries) {
        this.entries = this.entries.slice(-this.maxEntries);
      }

      // Sort by timestamp
      this.entries.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

      this.saveToStorage();
      return importedEntries.length;
    } catch (error) {
      throw new Error(`Failed to import audit log: ${error}`);
    }
  }

  /**
   * Get total number of entries
   */
  public getCount(): number {
    return this.entries.length;
  }

  /**
   * Get all entries (use with caution for large logs)
   */
  public getAll(): AuditEntry[] {
    return [...this.entries];
  }

  /**
   * Find entry by ID
   */
  public findById(id: string): AuditEntry | null {
    return this.entries.find(e => e.id === id) || null;
  }

  /**
   * Check if a command was recently executed
   */
  public wasRecentlyExecuted(command: string, withinMs: number = 60000): boolean {
    const cutoff = Date.now() - withinMs;
    return this.entries.some(
      e => e.command === command &&
           e.action === AuditAction.EXECUTED &&
           e.timestamp.getTime() >= cutoff
    );
  }

  /**
   * Save to local storage
   */
  private saveToStorage(): void {
    try {
      const data = {
        sessionId: this.currentSessionId,
        entries: this.entries.map(e => ({
          ...e,
          timestamp: e.timestamp.toISOString()
        }))
      };
      localStorage.setItem('nco_command_audit', JSON.stringify(data));
    } catch (error) {
      // [REMOVED] console.error('Failed to save audit log to storage:', error);
    }
  }

  /**
   * Load from local storage
   */
  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem('nco_command_audit');
      if (!stored) return;

      const data = JSON.parse(stored);
      if (data.entries && Array.isArray(data.entries)) {
        this.entries = data.entries.map((e: any) => ({
          ...e,
          timestamp: new Date(e.timestamp)
        }));
      }
    } catch (error) {
      // [REMOVED] console.error('Failed to load audit log from storage:', error);
      this.entries = [];
    }
  }

  /**
   * Start a new session
   */
  public startNewSession(): string {
    this.currentSessionId = this.generateSessionId();
    return this.currentSessionId;
  }

  /**
   * Get current session ID
   */
  public getSessionId(): string {
    return this.currentSessionId;
  }
}

/**
 * Global singleton instance
 */
let globalAuditLogger: CommandAuditLogger | null = null;

/**
 * Get the global audit logger instance
 */
export function getAuditLogger(maxEntries?: number): CommandAuditLogger {
  if (!globalAuditLogger) {
    globalAuditLogger = new CommandAuditLogger(maxEntries);
  }
  return globalAuditLogger;
}

/**
 * Reset the global audit logger (useful for testing)
 */
export function resetAuditLogger(): void {
  globalAuditLogger = null;
}

/**
 * Quick log functions for convenience
 */
export function logCommandExecuted(
  command: string,
  interceptionResult: InterceptionResult,
  exitCode?: number,
  duration?: number
): AuditEntry {
  return getAuditLogger().logExecuted(command, interceptionResult, exitCode, duration);
}

export function logCommandBlocked(
  command: string,
  interceptionResult: InterceptionResult
): AuditEntry {
  return getAuditLogger().logBlocked(command, interceptionResult);
}

export function logCommandCancelled(
  command: string,
  interceptionResult: InterceptionResult
): AuditEntry {
  return getAuditLogger().logCancelled(command, interceptionResult);
}
