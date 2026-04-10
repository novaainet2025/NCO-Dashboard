/**
import { Download, Group } from 'lucide-react';

 * Audit Log Exporter
 *
 * Export audit logs to various formats (JSON, CSV) with filtering
 * Part of TASK-P6-003 - Audit Log System
 *
 * @module log-exporter
 */

import { AuditLogEntry, AuditAction, AuditSeverity } from './audit-logger';
import type { LogQueryFilter } from './log-storage';
import { getAuditLogStorage } from './log-storage';

/**
 * Export format types
 */
export enum ExportFormat {
  JSON = 'json',
  CSV = 'csv',
  JSON_LINES = 'jsonlines',
}

/**
 * Export options
 */
export interface ExportOptions {
  format: ExportFormat;
  filter?: LogQueryFilter;
  includeHeaders?: boolean; // For CSV
  prettyPrint?: boolean; // For JSON
  filename?: string;
  fields?: string[]; // Specific fields to export
  dateFormat?: 'iso' | 'unix' | 'human';
}

/**
 * Export result
 */
export interface ExportResult {
  content: string;
  filename: string;
  mimeType: string;
  size: number;
  entryCount: number;
}

/**
 * Field configuration for CSV export
 */
interface FieldConfig {
  key: string;
  label: string;
  extract: (entry: AuditLogEntry) => string;
}

/**
 * Default CSV fields
 */
const DEFAULT_CSV_FIELDS: FieldConfig[] = [
  {
    key: 'id',
    label: 'ID',
    extract: (e) => e.id,
  },
  {
    key: 'timestamp',
    label: 'Timestamp',
    extract: (e) => new Date(e.timestamp).toISOString(),
  },
  {
    key: 'action',
    label: 'Action',
    extract: (e) => e.action,
  },
  {
    key: 'severity',
    label: 'Severity',
    extract: (e) => e.severity,
  },
  {
    key: 'user',
    label: 'User',
    extract: (e) => e.user.name,
  },
  {
    key: 'userId',
    label: 'User ID',
    extract: (e) => e.user.id,
  },
  {
    key: 'resource',
    label: 'Resource',
    extract: (e) => e.resource?.path || e.resource?.name || '',
  },
  {
    key: 'message',
    label: 'Message',
    extract: (e) => e.message,
  },
  {
    key: 'success',
    label: 'Success',
    extract: (e) => e.success ? 'true' : 'false',
  },
  {
    key: 'duration',
    label: 'Duration (ms)',
    extract: (e) => e.duration?.toString() || '',
  },
  {
    key: 'sessionId',
    label: 'Session ID',
    extract: (e) => e.context?.sessionId || '',
  },
];

/**
 * Main audit log exporter class
 */
export class AuditLogExporter {
  private storage = getAuditLogStorage();

  /**
   * Export audit logs with given options
   */
  async export(options: ExportOptions): Promise<ExportResult> {
    // Query logs with filter
    const queryResult = await this.storage.query({
      ...options.filter,
      limit: 999999, // Get all matching entries
    });

    const entries = queryResult.entries;

    // Generate content based on format
    let content: string;
    let mimeType: string;

    switch (options.format) {
      case ExportFormat.JSON:
        content = this.exportToJSON(entries, options);
        mimeType = 'application/json';
        break;

      case ExportFormat.CSV:
        content = this.exportToCSV(entries, options);
        mimeType = 'text/csv';
        break;

      case ExportFormat.JSON_LINES:
        content = this.exportToJSONLines(entries, options);
        mimeType = 'application/x-ndjson';
        break;

      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }

    // Generate filename
    const filename = this.generateFilename(options);

    return {
      content,
      filename,
      mimeType,
      size: new Blob([content]).size,
      entryCount: entries.length,
    };
  }

  /**
   * Export to JSON format
   */
  private exportToJSON(entries: AuditLogEntry[], options: ExportOptions): string {
    const data = this.prepareEntriesForExport(entries, options);

    if (options.prettyPrint) {
      return JSON.stringify(data, null, 2);
    }

    return JSON.stringify(data);
  }

  /**
   * Export to JSON Lines format (newline-delimited JSON)
   */
  private exportToJSONLines(entries: AuditLogEntry[], options: ExportOptions): string {
    const data = this.prepareEntriesForExport(entries, options);
    return data.map(entry => JSON.stringify(entry)).join('\n');
  }

  /**
   * Export to CSV format
   */
  private exportToCSV(entries: AuditLogEntry[], options: ExportOptions): string {
    const fields = this.getCSVFields(options);
    const lines: string[] = [];

    // Add headers
    if (options.includeHeaders !== false) {
      lines.push(fields.map(f => this.escapeCSV(f.label)).join(','));
    }

    // Add data rows
    for (const entry of entries) {
      const row = fields.map(field => {
        const value = field.extract(entry);
        return this.escapeCSV(value);
      });
      lines.push(row.join(','));
    }

    return lines.join('\n');
  }

  /**
   * Prepare entries for export (apply field selection and date formatting)
   */
  private prepareEntriesForExport(entries: AuditLogEntry[], options: ExportOptions): any[] {
    return entries.map(entry => {
      let exportEntry: any = { ...entry };

      // Format timestamp
      if (options.dateFormat === 'human') {
        exportEntry.timestamp = this.formatHumanDate(entry.timestamp);
      } else if (options.dateFormat === 'iso') {
        exportEntry.timestamp = new Date(entry.timestamp).toISOString();
      }
      // 'unix' keeps the number as-is

      // Select specific fields if requested
      if (options.fields && options.fields.length > 0) {
        const filtered: any = {};
        for (const field of options.fields) {
          const value = this.getNestedValue(exportEntry, field);
          if (value !== undefined) {
            this.setNestedValue(filtered, field, value);
          }
        }
        exportEntry = filtered;
      }

      return exportEntry;
    });
  }

  /**
   * Get CSV field configurations
   */
  private getCSVFields(options: ExportOptions): FieldConfig[] {
    if (options.fields && options.fields.length > 0) {
      // Build custom fields
      return options.fields.map(fieldPath => {
        // Try to find in defaults
        const defaultField = DEFAULT_CSV_FIELDS.find(f => f.key === fieldPath);
        if (defaultField) {
          return defaultField;
        }

        // Create dynamic field
        return {
          key: fieldPath,
          label: this.fieldPathToLabel(fieldPath),
          extract: (e) => {
            const value = this.getNestedValue(e, fieldPath);
            return value !== undefined && value !== null ? String(value) : '';
          },
        };
      });
    }

    return DEFAULT_CSV_FIELDS;
  }

  /**
   * Convert field path to human-readable label
   */
  private fieldPathToLabel(path: string): string {
    return path
      .split('.')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  /**
   * Escape CSV value
   */
  private escapeCSV(value: string): string {
    if (!value) return '';

    // Convert to string if not already
    const str = String(value);

    // If contains comma, quotes, or newlines, wrap in quotes and escape internal quotes
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }

    return str;
  }

  /**
   * Format date in human-readable format
   */
  private formatHumanDate(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }

  /**
   * Get nested value from object using dot notation
   */
  private getNestedValue(obj: any, path: string): any {
    const parts = path.split('.');
    let current = obj;

    for (const part of parts) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = current[part];
    }

    return current;
  }

  /**
   * Set nested value in object using dot notation
   */
  private setNestedValue(obj: any, path: string, value: any): void {
    const parts = path.split('.');
    const lastPart = parts.pop()!;
    let current = obj;

    for (const part of parts) {
      if (!(part in current)) {
        current[part] = {};
      }
      current = current[part];
    }

    current[lastPart] = value;
  }

  /**
   * Generate filename based on options
   */
  private generateFilename(options: ExportOptions): string {
    if (options.filename) {
      return options.filename;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const extension = options.format === ExportFormat.JSON_LINES ? 'jsonl' : options.format;

    return `audit-logs-${timestamp}.${extension}`;
  }

  /**
   * Download export as file
   */
  async exportAndDownload(options: ExportOptions): Promise<void> {
    const result = await this.export(options);
    this.downloadFile(result);
  }

  /**
   * Download file in browser
   */
  private downloadFile(result: ExportResult): void {
    const blob = new Blob([result.content], { type: result.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }

  /**
   * Export date range
   */
  async exportDateRange(
    startDate: Date,
    endDate: Date,
    format: ExportFormat = ExportFormat.JSON
  ): Promise<ExportResult> {
    return this.export({
      format,
      filter: {
        startDate,
        endDate,
      },
      prettyPrint: true,
      dateFormat: 'iso',
    });
  }

  /**
   * Export by action type
   */
  async exportByAction(
    actions: AuditAction[],
    format: ExportFormat = ExportFormat.CSV
  ): Promise<ExportResult> {
    return this.export({
      format,
      filter: {
        actions,
      },
      includeHeaders: true,
      dateFormat: 'human',
    });
  }

  /**
   * Export by severity
   */
  async exportBySeverity(
    severities: AuditSeverity[],
    format: ExportFormat = ExportFormat.JSON
  ): Promise<ExportResult> {
    return this.export({
      format,
      filter: {
        severities,
      },
      prettyPrint: true,
      dateFormat: 'iso',
    });
  }

  /**
   * Export errors only
   */
  async exportErrors(format: ExportFormat = ExportFormat.CSV): Promise<ExportResult> {
    return this.exportBySeverity(
      [AuditSeverity.ERROR, AuditSeverity.CRITICAL],
      format
    );
  }

  /**
   * Export for specific user
   */
  async exportByUser(
    userId: string,
    format: ExportFormat = ExportFormat.JSON
  ): Promise<ExportResult> {
    return this.export({
      format,
      filter: {
        userIds: [userId],
      },
      prettyPrint: true,
      dateFormat: 'human',
    });
  }

  /**
   * Export recent logs (last N hours)
   */
  async exportRecent(
    hours: number = 24,
    format: ExportFormat = ExportFormat.JSON
  ): Promise<ExportResult> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - hours * 60 * 60 * 1000);

    return this.exportDateRange(startDate, endDate, format);
  }

  /**
   * Create summary report
   */
  async createSummaryReport(filter: LogQueryFilter = {}): Promise<string> {
    const queryResult = await this.storage.query({
      ...filter,
      limit: 999999,
    });

    const entries = queryResult.entries;

    // Calculate statistics
    const stats = {
      totalEntries: entries.length,
      dateRange: {
        start: entries.length > 0 ? new Date(Math.min(...entries.map(e => e.timestamp))) : null,
        end: entries.length > 0 ? new Date(Math.max(...entries.map(e => e.timestamp))) : null,
      },
      byAction: this.groupBy(entries, e => e.action),
      bySeverity: this.groupBy(entries, e => e.severity),
      byUser: this.groupBy(entries, e => e.user.name),
      successRate: entries.length > 0
        ? (entries.filter(e => e.success).length / entries.length * 100).toFixed(2)
        : '0',
      topErrors: this.getTopErrors(entries, 10),
      avgDuration: this.calculateAverageDuration(entries),
    };

    // Generate markdown report
    let report = '# Audit Log Summary Report\n\n';
    report += `Generated: ${new Date().toISOString()}\n\n`;

    report += '## Overview\n\n';
    report += `- Total Entries: ${stats.totalEntries}\n`;
    report += `- Date Range: ${stats.dateRange.start?.toISOString() || 'N/A'} to ${stats.dateRange.end?.toISOString() || 'N/A'}\n`;
    report += `- Success Rate: ${stats.successRate}%\n`;
    report += `- Average Duration: ${stats.avgDuration}ms\n\n`;

    report += '## By Action\n\n';
    for (const [action, count] of Object.entries(stats.byAction).sort((a, b) => b[1] - a[1])) {
      report += `- ${action}: ${count}\n`;
    }
    report += '\n';

    report += '## By Severity\n\n';
    for (const [severity, count] of Object.entries(stats.bySeverity).sort((a, b) => b[1] - a[1])) {
      report += `- ${severity}: ${count}\n`;
    }
    report += '\n';

    report += '## Top Users\n\n';
    const topUsers = Object.entries(stats.byUser)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    for (const [user, count] of topUsers) {
      report += `- ${user}: ${count}\n`;
    }
    report += '\n';

    if (stats.topErrors.length > 0) {
      report += '## Top Errors\n\n';
      for (const error of stats.topErrors) {
        report += `- ${error.message} (${error.count} occurrences)\n`;
      }
      report += '\n';
    }

    return report;
  }

  /**
   * Group entries by key function
   */
  private groupBy(entries: AuditLogEntry[], keyFn: (e: AuditLogEntry) => string): Record<string, number> {
    const groups: Record<string, number> = {};
    for (const entry of entries) {
      const key = keyFn(entry);
      groups[key] = (groups[key] || 0) + 1;
    }
    return groups;
  }

  /**
   * Get top errors
   */
  private getTopErrors(entries: AuditLogEntry[], limit: number): Array<{ message: string; count: number }> {
    const errorMessages: Record<string, number> = {};

    for (const entry of entries) {
      if (entry.error) {
        const msg = entry.error.message;
        errorMessages[msg] = (errorMessages[msg] || 0) + 1;
      }
    }

    return Object.entries(errorMessages)
      .map(([message, count]) => ({ message, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  /**
   * Calculate average duration
   */
  private calculateAverageDuration(entries: AuditLogEntry[]): number {
    const withDuration = entries.filter(e => e.duration !== undefined);
    if (withDuration.length === 0) return 0;

    const total = withDuration.reduce((sum, e) => sum + (e.duration || 0), 0);
    return Math.round(total / withDuration.length);
  }
}

/**
 * Singleton instance
 */
let exporterInstance: AuditLogExporter | null = null;

/**
 * Get or create exporter instance
 */
export function getAuditLogExporter(): AuditLogExporter {
  if (!exporterInstance) {
    exporterInstance = new AuditLogExporter();
  }
  return exporterInstance;
}
