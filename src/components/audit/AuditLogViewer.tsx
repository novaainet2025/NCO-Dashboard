/**
 * Audit Log Viewer Component
 *
 * Display and filter audit log entries with search and pagination
 * Part of TASK-P6-003 - Audit Log System
 *
 * @module AuditLogViewer
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  type AuditLogEntry,
  AuditAction,
  AuditSeverity,
} from '@/lib/audit/audit-logger';
import {
  getAuditLogStorage,
  type LogQueryFilter,
  type StorageStats,
} from '@/lib/audit/log-storage';
import {
  getAuditLogExporter,
  ExportFormat,
} from '@/lib/audit/log-exporter';

/**
 * Component props
 */
export interface AuditLogViewerProps {
  className?: string;
  maxHeight?: string;
  autoRefresh?: boolean;
  refreshInterval?: number; // milliseconds
}

/**
 * Severity color mapping
 */
const SEVERITY_COLORS: Record<AuditSeverity, string> = {
  [AuditSeverity.DEBUG]: 'text-gray-500',
  [AuditSeverity.INFO]: 'text-blue-600',
  [AuditSeverity.WARN]: 'text-yellow-600',
  [AuditSeverity.ERROR]: 'text-red-600',
  [AuditSeverity.CRITICAL]: 'text-red-800 font-bold',
};

/**
 * Severity background colors
 */
const SEVERITY_BG_COLORS: Record<AuditSeverity, string> = {
  [AuditSeverity.DEBUG]: 'bg-gray-100',
  [AuditSeverity.INFO]: 'bg-blue-50',
  [AuditSeverity.WARN]: 'bg-yellow-50',
  [AuditSeverity.ERROR]: 'bg-red-50',
  [AuditSeverity.CRITICAL]: 'bg-red-100',
};

/**
 * Main Audit Log Viewer component
 */
export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({
  className = '',
  maxHeight = '600px',
  autoRefresh = false,
  refreshInterval = 5000,
}) => {
  const storage = getAuditLogStorage();
  const exporter = getAuditLogExporter();

  // State
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [totalEntries, setTotalEntries] = useState(0);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  // Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedActions, setSelectedActions] = useState<AuditAction[]>([]);
  const [selectedSeverities, setSelectedSeverities] = useState<AuditSeverity[]>([]);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedUser, setSelectedUser] = useState('');

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Load logs
  const loadLogs = async () => {
    setLoading(true);

    try {
      const filter: LogQueryFilter = {
        limit: pageSize,
        offset: (page - 1) * pageSize,
        searchTerm: searchTerm || undefined,
        actions: selectedActions.length > 0 ? selectedActions : undefined,
        severities: selectedSeverities.length > 0 ? selectedSeverities : undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        userIds: selectedUser ? [selectedUser] : undefined,
      };

      const result = await storage.query(filter);
      setEntries(result.entries);
      setTotalEntries(result.total);

      // Load stats
      const storageStats = await storage.getStats();
      setStats(storageStats);
    } catch (error) {
      // [REMOVED] console.error('Failed to load audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load on mount and when filters change
  useEffect(() => {
    loadLogs();
  }, [page, pageSize, searchTerm, selectedActions, selectedSeverities, startDate, endDate, selectedUser]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(loadLogs, refreshInterval);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval]);

  // Unique users for filter
  const uniqueUsers = useMemo(() => {
    const users = new Set<string>();
    entries.forEach(entry => users.add(entry.user.id));
    return Array.from(users);
  }, [entries]);

  // Pagination info
  const totalPages = Math.ceil(totalEntries / pageSize);
  const hasMore = page < totalPages;

  // Export handlers
  const handleExportJSON = async () => {
    await exporter.exportAndDownload({
      format: ExportFormat.JSON,
      filter: {
        searchTerm: searchTerm || undefined,
        actions: selectedActions.length > 0 ? selectedActions : undefined,
        severities: selectedSeverities.length > 0 ? selectedSeverities : undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
      },
      prettyPrint: true,
      dateFormat: 'iso',
    });
  };

  const handleExportCSV = async () => {
    await exporter.exportAndDownload({
      format: ExportFormat.CSV,
      filter: {
        searchTerm: searchTerm || undefined,
        actions: selectedActions.length > 0 ? selectedActions : undefined,
        severities: selectedSeverities.length > 0 ? selectedSeverities : undefined,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
      },
      includeHeaders: true,
      dateFormat: 'human',
    });
  };

  // Clear filters
  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedActions([]);
    setSelectedSeverities([]);
    setStartDate('');
    setEndDate('');
    setSelectedUser('');
    setPage(1);
  };

  return (
    <div className={`audit-log-viewer ${className}`}>
      {/* Header */}
      <div className="mb-4 border-b border-gray-200 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Audit Logs</h2>
            {stats && (
              <p className="text-sm text-gray-600 mt-1">
                Total: {stats.totalEntries.toLocaleString()} entries
                {stats.oldestEntry && stats.newestEntry && (
                  <> · Range: {new Date(stats.oldestEntry).toLocaleDateString()} - {new Date(stats.newestEntry).toLocaleDateString()}</>
                )}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadLogs}
              className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
            >
              Refresh
            </button>
            <button
              onClick={handleExportJSON}
              className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
            >
              Export JSON
            </button>
            <button
              onClick={handleExportCSV}
              className="px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
            >
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search logs..."
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            />
          </div>

          {/* Date Range */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date
            </label>
            <input
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date
            </label>
            <input
              type="datetime-local"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
            />
          </div>

          {/* Action Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Action Type
            </label>
            <select
              multiple
              value={selectedActions}
              onChange={(e) => {
                const values = Array.from(e.target.selectedOptions, option => option.value as AuditAction);
                setSelectedActions(values);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
              size={3}
            >
              {Object.values(AuditAction).map(action => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </div>

          {/* Severity Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Severity
            </label>
            <select
              multiple
              value={selectedSeverities}
              onChange={(e) => {
                const values = Array.from(e.target.selectedOptions, option => option.value as AuditSeverity);
                setSelectedSeverities(values);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
              size={3}
            >
              {Object.values(AuditSeverity).map(severity => (
                <option key={severity} value={severity}>
                  {severity.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {/* Clear Filters */}
          <div className="flex items-end">
            <button
              onClick={handleClearFilters}
              className="w-full px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Log Entries */}
      <div
        className="border border-gray-200 rounded-lg overflow-hidden"
        style={{ maxHeight }}
      >
        <div className="overflow-auto" style={{ maxHeight }}>
          {loading ? (
            <div className="p-8 text-center text-gray-500">
              Loading audit logs...
            </div>
          ) : entries.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No audit logs found
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-100 border-b border-gray-200 sticky top-0">
                <tr>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Time</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Severity</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Action</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">User</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Resource</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Message</th>
                  <th className="px-4 py-2 text-left font-semibold text-gray-700">Status</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    onClick={() => setSelectedEntry(entry)}
                    className={`border-b border-gray-100 hover:bg-gray-50 cursor-pointer ${SEVERITY_BG_COLORS[entry.severity]}`}
                  >
                    <td className="px-4 py-2 text-gray-600 whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className={`px-4 py-2 ${SEVERITY_COLORS[entry.severity]} font-medium`}>
                      {entry.severity.toUpperCase()}
                    </td>
                    <td className="px-4 py-2 text-gray-700 font-mono text-xs">
                      {entry.action}
                    </td>
                    <td className="px-4 py-2 text-gray-700">
                      {entry.user.name}
                    </td>
                    <td className="px-4 py-2 text-gray-600 truncate max-w-xs">
                      {entry.resource?.path || entry.resource?.name || '-'}
                    </td>
                    <td className="px-4 py-2 text-gray-800 truncate max-w-md">
                      {entry.message}
                    </td>
                    <td className="px-4 py-2">
                      {entry.success ? (
                        <span className="text-green-600 font-medium">Success</span>
                      ) : (
                        <span className="text-red-600 font-medium">Failed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between">
        <div className="text-sm text-gray-600">
          Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, totalEntries)} of {totalEntries}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-3 py-2 border border-gray-300 rounded text-sm"
          >
            <option value={25}>25 per page</option>
            <option value={50}>50 per page</option>
            <option value={100}>100 per page</option>
            <option value={200}>200 per page</option>
          </select>

          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
          >
            Previous
          </button>

          <span className="px-3 py-2 text-sm text-gray-700">
            Page {page} of {totalPages}
          </span>

          <button
            onClick={() => setPage(p => p + 1)}
            disabled={!hasMore}
            className="px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
          >
            Next
          </button>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedEntry && (
        <AuditLogDetailModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
        />
      )}
    </div>
  );
};

/**
 * Detail modal component
 */
interface AuditLogDetailModalProps {
  entry: AuditLogEntry;
  onClose: () => void;
}

const AuditLogDetailModal: React.FC<AuditLogDetailModalProps> = ({ entry, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900">
            Audit Log Details
          </h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 overflow-auto max-h-[calc(90vh-8rem)]">
          <div className="space-y-4">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">ID</label>
                <p className="text-sm text-gray-900 font-mono">{entry.id}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Timestamp</label>
                <p className="text-sm text-gray-900">{new Date(entry.timestamp).toLocaleString()}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Action</label>
                <p className="text-sm text-gray-900 font-mono">{entry.action}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Severity</label>
                <p className={`text-sm font-medium ${SEVERITY_COLORS[entry.severity]}`}>
                  {entry.severity.toUpperCase()}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Success</label>
                <p className="text-sm">
                  {entry.success ? (
                    <span className="text-green-600 font-medium">Yes</span>
                  ) : (
                    <span className="text-red-600 font-medium">No</span>
                  )}
                </p>
              </div>
              {entry.duration && (
                <div>
                  <label className="block text-sm font-medium text-gray-700">Duration</label>
                  <p className="text-sm text-gray-900">{entry.duration}ms</p>
                </div>
              )}
            </div>

            {/* Message */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
              <p className="text-sm text-gray-900 bg-gray-50 p-3 rounded">{entry.message}</p>
            </div>

            {/* User */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">User</label>
              <div className="bg-gray-50 p-3 rounded">
                <p className="text-sm"><strong>Name:</strong> {entry.user.name}</p>
                <p className="text-sm"><strong>ID:</strong> {entry.user.id}</p>
                {entry.user.role && <p className="text-sm"><strong>Role:</strong> {entry.user.role}</p>}
                {entry.user.agent && <p className="text-sm"><strong>Agent:</strong> {entry.user.agent}</p>}
              </div>
            </div>

            {/* Resource */}
            {entry.resource && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Resource</label>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-sm"><strong>Type:</strong> {entry.resource.type}</p>
                  <p className="text-sm"><strong>ID:</strong> {entry.resource.id}</p>
                  {entry.resource.path && <p className="text-sm"><strong>Path:</strong> {entry.resource.path}</p>}
                  {entry.resource.name && <p className="text-sm"><strong>Name:</strong> {entry.resource.name}</p>}
                </div>
              </div>
            )}

            {/* Context */}
            {entry.context && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Context</label>
                <pre className="text-xs bg-gray-50 p-3 rounded overflow-auto">
                  {JSON.stringify(entry.context, null, 2)}
                </pre>
              </div>
            )}

            {/* Details */}
            {entry.details && Object.keys(entry.details).length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Details</label>
                <pre className="text-xs bg-gray-50 p-3 rounded overflow-auto">
                  {JSON.stringify(entry.details, null, 2)}
                </pre>
              </div>
            )}

            {/* Changes */}
            {entry.changes && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Changes</label>
                <pre className="text-xs bg-gray-50 p-3 rounded overflow-auto">
                  {JSON.stringify(entry.changes, null, 2)}
                </pre>
              </div>
            )}

            {/* Error */}
            {entry.error && (
              <div>
                <label className="block text-sm font-medium text-red-700 mb-1">Error</label>
                <div className="bg-red-50 p-3 rounded">
                  <p className="text-sm"><strong>Code:</strong> {entry.error.code}</p>
                  <p className="text-sm"><strong>Message:</strong> {entry.error.message}</p>
                  {entry.error.stack && (
                    <pre className="text-xs mt-2 overflow-auto">{entry.error.stack}</pre>
                  )}
                </div>
              </div>
            )}

            {/* Tags */}
            {entry.tags && entry.tags.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
                <div className="flex flex-wrap gap-2">
                  {entry.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuditLogViewer;
