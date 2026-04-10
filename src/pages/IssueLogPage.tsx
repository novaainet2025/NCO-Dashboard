import { Filter, Search, Text } from 'lucide-react';

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useTranslation } from '@/lib/i18n';
import DOMPurify from 'dompurify';

interface IssueLog {
  id?: string;
  category?: string;
  severity?: string;
  title?: string;
  description?: string;
  reporter?: string;
  status?: string;
  timestamp?: string;
  created_at?: string;
  // Auto-fix fields
  resolution?: string;
  resolved_at?: string;
  resolved_by?: string;
  // File-based fields (legacy)
  filename?: string;
  path?: string;
  size?: number;
  modified?: string;
  date?: string;
}

interface AutoFixResult {
  success: boolean;
  fixed: number;
  results: Array<{
    issueId: string;
    title: string;
    fixedBy: string[];
    duration: number;
  }>;
}

interface IssueLogContent {
  content: string;
  html: string;
}

export default function IssueLogPage() {
  const { t } = useTranslation();
  const [issueLogs, setIssueLogs] = useState<IssueLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<IssueLog | null>(null);
  const [logContent, setLogContent] = useState<IssueLogContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [autoFixing, setAutoFixing] = useState(false);
  const [autoFixResult, setAutoFixResult] = useState<AutoFixResult | null>(null);

  // Filter states
  const [searchText, setSearchText] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterReporter, setFilterReporter] = useState<string>('all');

  const fetchIssueLogs = async () => {
    try {
      // Try Redis-based issues first
      const response = await axios.get('/api/issue-log');
      if (response.data.success && response.data.issues) {
        setIssueLogs(response.data.issues.sort((a: IssueLog, b: IssueLog) => {
          const timeA = new Date(a.timestamp || a.created_at || 0).getTime();
          const timeB = new Date(b.timestamp || b.created_at || 0).getTime();
          return timeB - timeA;
        }));
        setError(null);
      } else {
        setError(response.data.error || 'Failed to fetch issue logs');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  // Helper to format JSON or text content for display
  const formatDescription = (description: string): string => {
    if (!description) return '';

    // Try to parse as JSON array (validation errors)
    try {
      const parsed = JSON.parse(description);
      if (Array.isArray(parsed)) {
        // Format validation errors nicely
        return parsed.map((item: any, _index: number) => {
          const parts: string[] = [];
          if (item.code) parts.push(`<strong>${t('issueLog.code')}:</strong> ${item.code}`);
          if (item.message) parts.push(`<strong>${t('issueLog.message')}:</strong> ${item.message}`);
          if (item.path) parts.push(`<strong>${t('issueLog.path')}:</strong> ${item.path.join(' → ')}`);
          return `<div class="mb-3 p-3 bg-gray-700/50 rounded border-l-4 border-red-500">
            <div class="text-sm space-y-1">${parts.join('<br/>')}</div>
          </div>`;
        }).join('');
      } else if (typeof parsed === 'object') {
        // Format single object
        const parts: string[] = [];
        if (parsed.code) parts.push(`<strong>${t('issueLog.code')}:</strong> ${parsed.code}`);
        if (parsed.message) parts.push(`<strong>${t('issueLog.message')}:</strong> ${parsed.message}`);
        if (parsed.error) parts.push(`<strong>${t('common.error')}:</strong> ${parsed.error}`);
        if (parsed.details) parts.push(`<strong>${t('common.details')}:</strong> ${JSON.stringify(parsed.details, null, 2)}`);
        return `<div class="p-3 bg-gray-700/50 rounded border-l-4 border-yellow-500">
          <div class="text-sm space-y-1">${parts.join('<br/>')}</div>
        </div>`;
      }
    } catch {
      // Not JSON, treat as plain text
    }

    // Regular text with markdown-like formatting
    return description
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="bg-gray-700 px-1 rounded">$1</code>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br/>');
  };

  const fetchLogContent = async (log: IssueLog) => {
    // For Redis-based issues, just show the issue directly
    if (log.id && log.description) {
      setSelectedLog(log);
      // Format description (handles JSON and plain text)
      const htmlContent = formatDescription(log.description);
      setLogContent({
        content: log.description,
        html: `<div>${htmlContent}</div>`
      });
      return;
    }

    // Fallback to file-based fetch
    setContentLoading(true);
    try {
      const response = await axios.get(`/api/issue-log/${log.filename}`);
      if (response.data.success) {
        setLogContent(response.data);
        setSelectedLog(log);
        setError(null);
      } else {
        setError(response.data.error || 'Failed to fetch log content');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setContentLoading(false);
    }
  };

  // Auto-fix all open issues
  const handleAutoFixAll = async () => {
    setAutoFixing(true);
    setAutoFixResult(null);
    try {
      const response = await axios.post('/api/issue-log/auto-fix-all');
      if (response.data.success) {
        setAutoFixResult(response.data);
        // Refresh the issue list
        await fetchIssueLogs();
      } else {
        setError('Auto-fix failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-fix error');
    } finally {
      setAutoFixing(false);
    }
  };

  // Auto-fix single issue
  const handleAutoFixSingle = async (issueId: string) => {
    try {
      const response = await axios.post(`/api/issue-log/auto-fix/${issueId}`);
      if (response.data.success) {
        await fetchIssueLogs();
        // Refresh selected log content
        if (selectedLog?.id === issueId) {
          const updatedIssue = issueLogs.find(i => i.id === issueId);
          if (updatedIssue) {
            fetchLogContent(updatedIssue);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-fix error');
    }
  };

  useEffect(() => {
    fetchIssueLogs();

    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // if (autoRefresh) {
    //   const interval = setInterval(fetchIssueLogs, 10000);
    //   return () => clearInterval(interval);
    // }
  }, [autoRefresh]);

  const getSeverityColor = (severity?: string) => {
    const colors = {
      'P0': 'bg-red-900/50 text-red-300 border-red-700',
      'P1': 'bg-orange-900/50 text-orange-300 border-orange-700',
      'P2': 'bg-yellow-900/50 text-yellow-300 border-yellow-700',
      'P3': 'bg-blue-900/50 text-blue-300 border-blue-700',
      'Critical': 'bg-red-900/50 text-red-300 border-red-700',
      'High': 'bg-orange-900/50 text-orange-300 border-orange-700',
      'Medium': 'bg-yellow-900/50 text-yellow-300 border-yellow-700',
      'Low': 'bg-blue-900/50 text-blue-300 border-blue-700',
    };
    return colors[severity as keyof typeof colors] || 'bg-gray-700 text-gray-300 border-border';
  };

  const getStatusColor = (status?: string) => {
    const colors = {
      'Resolved': 'bg-green-900/50 text-green-300 border-green-700',
      'Fixed': 'bg-green-900/50 text-green-300 border-green-700',
      'In Progress': 'bg-blue-900/50 text-blue-300 border-blue-700',
      'Open': 'bg-yellow-900/50 text-yellow-300 border-yellow-700',
      'Investigating': 'bg-orange-900/50 text-orange-300 border-orange-700',
    };
    return colors[status as keyof typeof colors] || 'bg-gray-700 text-gray-300 border-border';
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Get unique values for filter dropdowns
  const getUniqueValues = (field: keyof IssueLog) => {
    const values = new Set<string>();
    issueLogs.forEach(log => {
      const value = log[field];
      if (value && typeof value === 'string') {
        values.add(value);
      }
    });
    return Array.from(values).sort();
  };

  // Filter issues based on all active filters
  const filteredIssues = issueLogs.filter(log => {
    // Text search (title + description)
    if (searchText) {
      const searchLower = searchText.toLowerCase();
      const titleMatch = log.title?.toLowerCase().includes(searchLower);
      const descMatch = log.description?.toLowerCase().includes(searchLower);
      const filenameMatch = log.filename?.toLowerCase().includes(searchLower);
      if (!titleMatch && !descMatch && !filenameMatch) return false;
    }

    // Category filter
    if (filterCategory !== 'all' && log.category !== filterCategory) {
      return false;
    }

    // Severity filter
    if (filterSeverity !== 'all' && log.severity !== filterSeverity) {
      return false;
    }

    // Status filter
    if (filterStatus !== 'all' && log.status !== filterStatus) {
      return false;
    }

    // Reporter filter
    if (filterReporter !== 'all' && log.reporter !== filterReporter) {
      return false;
    }

    return true;
  });

  // Clear all filters
  const clearFilters = () => {
    setSearchText('');
    setFilterCategory('all');
    setFilterSeverity('all');
    setFilterStatus('all');
    setFilterReporter('all');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-xl text-gray-300">{t('issueLog.loadingIssueLogs')}</div>
      </div>
    );
  }

  if (error && issueLogs.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="text-xl text-red-400">{t('common.error')}: {error}</div>
      </div>
    );
  }

  return (
    <div className="p-6 bg-background min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-card rounded-lg shadow-lg p-6 mb-6 border border-border">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">
                🔧 {t('issues.title')}
              </h1>
              <p className="text-gray-400 text-sm">
                {t('issues.subtitle')}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm text-gray-400">{t('issues.autoRefresh')}</span>
              </label>
              <button
                onClick={handleAutoFixAll}
                disabled={autoFixing || issueLogs.filter(i => i.status === 'Open').length === 0}
                className={`px-4 py-2 rounded transition flex items-center gap-2 ${
                  autoFixing
                    ? 'bg-yellow-600 text-white cursor-wait'
                    : issueLogs.filter(i => i.status === 'Open').length === 0
                    ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                {autoFixing ? (
                  <>
                    <span className="animate-spin">&#x21bb;</span>
                    {t('issueLog.autoFixing')}
                  </>
                ) : (
                  <>
                    <span>&#x1F916;</span>
                    {t('issueLog.autoFixAll')} ({issueLogs.filter(i => i.status === 'Open').length})
                  </>
                )}
              </button>
              <button
                onClick={fetchIssueLogs}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
              >
                {t('issues.refreshNow')}
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-700 rounded p-4 border border-border">
              <div className="text-sm text-gray-400">{t('issues.totalIssues')}</div>
              <div className="text-2xl font-bold text-white">{issueLogs.length}</div>
            </div>
            <div className="bg-red-900/30 rounded p-4 border border-red-700">
              <div className="text-sm text-gray-400">{t('issues.p0Critical')}</div>
              <div className="text-2xl font-bold text-red-400">
                {issueLogs.filter(l => l.severity === 'P0').length}
              </div>
            </div>
            <div className="bg-orange-900/30 rounded p-4 border border-orange-700">
              <div className="text-sm text-gray-400">{t('issues.p1High')}</div>
              <div className="text-2xl font-bold text-orange-400">
                {issueLogs.filter(l => l.severity === 'P1').length}
              </div>
            </div>
            <div className="bg-yellow-900/30 rounded p-4 border border-yellow-700">
              <div className="text-sm text-gray-400">{t('issues.p2Medium')}</div>
              <div className="text-2xl font-bold text-yellow-400">
                {issueLogs.filter(l => l.severity === 'P2').length}
              </div>
            </div>
          </div>
        </div>

        {/* Auto-Fix Result Notification */}
        {autoFixResult && (
          <div className="bg-green-900/30 rounded-lg shadow-lg p-4 mb-6 border border-green-700">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-green-300 mb-2">
                  🎉 {t('issueLog.autoFixComplete')}
                </h3>
                <p className="text-sm text-gray-300 mb-3">
                  {t('issueLog.successfullyFixed', { count: autoFixResult.fixed })}
                </p>
                {autoFixResult.results && autoFixResult.results.length > 0 && (
                  <div className="space-y-2">
                    {autoFixResult.results.map((r, idx) => (
                      <div key={idx} className="bg-card/50 rounded p-2 text-sm">
                        <div className="text-white font-medium">{r.title}</div>
                        <div className="text-gray-400 text-xs">
                          {t('issueLog.fixedBy')}: {r.fixedBy.join(', ')} • {r.duration}ms
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => setAutoFixResult(null)}
                className="text-gray-400 hover:text-white text-xl"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Search and Filters */}
        <div className="bg-card rounded-lg shadow-lg p-4 mb-6 border border-border">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            {/* Text Search */}
            <div className="lg:col-span-2">
              <label className="block text-sm text-gray-400 mb-1">🔍 {t('common.search')}</label>
              <input
                type="text"
                placeholder={t('issueLog.searchPlaceholder')}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-white text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* Category Filter (태그별) */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">🏷️ {t('issues.category')}</label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-white text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="all">{t('issueLog.allCategories')}</option>
                {getUniqueValues('category').map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Severity Filter (상황별) */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">⚡ {t('issues.severity')}</label>
              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-white text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="all">{t('issueLog.allSeverities')}</option>
                {getUniqueValues('severity').map(sev => (
                  <option key={sev} value={sev}>{sev}</option>
                ))}
              </select>
            </div>

            {/* Status Filter (상태별) */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">📊 {t('common.status')}</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-white text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="all">{t('issueLog.allStatuses')}</option>
                {getUniqueValues('status').map(stat => (
                  <option key={stat} value={stat}>{stat}</option>
                ))}
              </select>
            </div>

            {/* Reporter Filter */}
            <div>
              <label className="block text-sm text-gray-400 mb-1">👤 {t('issues.reporter')}</label>
              <select
                value={filterReporter}
                onChange={(e) => setFilterReporter(e.target.value)}
                className="w-full px-3 py-2 bg-gray-700 border border-border rounded text-white text-sm focus:outline-none focus:border-blue-500"
              >
                <option value="all">{t('issueLog.allReporters')}</option>
                {getUniqueValues('reporter').map(rep => (
                  <option key={rep} value={rep}>{rep}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Filter Actions */}
          <div className="flex justify-between items-center mt-4 pt-4 border-t border-border">
            <div className="text-sm text-gray-400">
              {t('issues.showing', { count: filteredIssues.length, total: issueLogs.length })}
            </div>
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition text-sm"
            >
              {t('issues.clearFilters')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Issue List */}
          <div className="bg-card rounded-lg shadow-lg p-6 border border-border h-[calc(100vh-480px)] overflow-y-auto">
            <h2 className="text-xl font-bold mb-4 text-white sticky top-0 bg-card pb-2">
              {t('issueLog.issueLogs')} ({filteredIssues.length})
            </h2>

            {filteredIssues.length === 0 ? (
              <div className="text-center text-gray-400 py-8">
                {issueLogs.length === 0 ? t('issueLog.noIssueLogsFound') : t('issueLog.noIssuesMatchFilters')}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredIssues.map((log) => (
                  <div
                    key={log.id || log.filename}
                    onClick={() => fetchLogContent(log)}
                    className={`border rounded-lg p-4 cursor-pointer transition ${
                      selectedLog?.id === log.id || selectedLog?.filename === log.filename
                        ? 'border-blue-500 bg-blue-900/20'
                        : 'border-border hover:border-border hover:bg-gray-750'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="font-semibold text-white mb-1 text-sm">
                          {log.title || log.filename?.replace('ISSUE-LOG-', '').replace('.md', '')}
                        </h3>
                        <div className="text-xs text-gray-500">
                          {log.timestamp ? formatDate(log.timestamp) : log.modified ? formatDate(log.modified) : ''}
                          {log.reporter && ` • ${log.reporter}`}
                          {log.size && ` • ${formatFileSize(log.size)}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 flex-wrap items-center">
                      {log.category && (
                        <span className="px-2 py-1 rounded text-xs font-semibold border bg-purple-900/50 text-purple-300 border-purple-700">
                          {log.category}
                        </span>
                      )}
                      {log.severity && (
                        <span className={`px-2 py-1 rounded text-xs font-semibold border ${getSeverityColor(log.severity)}`}>
                          {log.severity}
                        </span>
                      )}
                      {log.status && (
                        <span className={`px-2 py-1 rounded text-xs font-semibold border ${getStatusColor(log.status)}`}>
                          {log.status}
                        </span>
                      )}
                      {/* Show resolved_by info */}
                      {log.resolved_by && (
                        <span className="px-2 py-1 rounded text-xs font-semibold border bg-cyan-900/50 text-cyan-300 border-cyan-700">
                          🤖 {log.resolved_by}
                        </span>
                      )}
                      {/* Auto-fix button for open issues */}
                      {log.status === 'Open' && log.id && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAutoFixSingle(log.id!);
                          }}
                          className="ml-auto px-2 py-1 text-xs bg-green-600 hover:bg-green-700 text-white rounded transition"
                        >
                          🔧 {t('issueLog.fix')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Content Viewer */}
          <div className="bg-card rounded-lg shadow-lg p-6 border border-border h-[calc(100vh-480px)] overflow-y-auto">
            {contentLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-gray-400">{t('issueLog.loadingContent')}</div>
              </div>
            ) : selectedLog && logContent ? (
              <div>
                <div className="sticky top-0 bg-card pb-4 mb-4 border-b border-border">
                  <h2 className="text-xl font-bold text-white mb-2">
                    {selectedLog.title || selectedLog.filename?.replace('.md', '') || t('issueLog.issueDetails')}
                  </h2>
                  <div className="flex gap-2">
                    {selectedLog.severity && (
                      <span className={`px-2 py-1 rounded text-xs font-semibold border ${getSeverityColor(selectedLog.severity)}`}>
                        {selectedLog.severity}
                      </span>
                    )}
                    {selectedLog.status && (
                      <span className={`px-2 py-1 rounded text-xs font-semibold border ${getStatusColor(selectedLog.status)}`}>
                        {selectedLog.status}
                      </span>
                    )}
                  </div>
                </div>

                {/* Resolution Info (for auto-fixed issues) */}
                {selectedLog.resolution && (
                  <div className="bg-green-900/20 border border-green-700 rounded-lg p-4 mb-4">
                    <h3 className="text-green-300 font-bold mb-2 flex items-center gap-2">
                      ✅ {t('issueLog.resolution')}
                      {selectedLog.resolved_by && (
                        <span className="text-xs font-normal bg-green-700/50 px-2 py-1 rounded">
                          {t('issueLog.fixedBy')}: {selectedLog.resolved_by}
                        </span>
                      )}
                    </h3>
                    {selectedLog.resolved_at && (
                      <div className="text-xs text-gray-400 mb-2">
                        {t('issueLog.resolvedAt')}: {formatDate(selectedLog.resolved_at)}
                      </div>
                    )}
                    <div
                      className="prose prose-invert prose-sm max-w-none text-gray-300"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(formatDescription(selectedLog.resolution))
                      }}
                    />
                  </div>
                )}

                <div
                  className="prose prose-invert prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(logContent.html) }}
                  style={{
                    color: '#e5e7eb',
                  }}
                />
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400">
                <div className="text-center">
                  <div className="text-4xl mb-4">📋</div>
                  <div>{t('issues.selectToView')}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
