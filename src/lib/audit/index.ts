/**
 * Audit System - Main Export
 *
 * Central export point for the audit logging system
 * Part of TASK-P6-003 - Audit Log System
 *
 * @module audit
 */

// Logger exports
export {
  AuditLogger,
  getAuditLogger,
  resetAuditLogger,
  AuditAction,
  AuditSeverity,
  type AuditLogEntry,
  type AuditUser,
  type AuditResource,
  type AuditContext,
  type AuditLoggerConfig,
  type AuditStorageHandler,
} from './audit-logger';

// Storage exports
export {
  AuditLogStorage,
  getAuditLogStorage,
  resetAuditLogStorage,
  type LogStorageConfig,
  type LogQueryFilter,
  type LogQueryResult,
  type StorageStats,
} from './log-storage';

// Exporter exports
export {
  AuditLogExporter,
  getAuditLogExporter,
  ExportFormat,
  type ExportOptions,
  type ExportResult,
} from './log-exporter';
