import React, { useState, useEffect } from 'react';
import { IssueLogDetailModal } from './IssueLogDetailModal';

interface IssueLog {
  filename: string;
  title: string;
  severity: string;
  category: string;
  date: string;
  summary: string;
  preview: string;
  size: number;
  modified: string;
}

// Enhanced issue from API
interface EnhancedIssue {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: 'Open' | 'Resolved' | 'Investigating' | 'WontFix';
  reporter: string;
  timestamp: string;
  tags: string[];
  error_message?: string;
  // Enhanced fields (v2)
  root_cause?: string;
  suggested_resolution?: string;
  resolution_steps?: string[];
  needs_action?: boolean;
  investigation_notes?: string;
  impact_analysis?: string;
  priority?: 'P1' | 'P2' | 'P3' | 'P4';
  reproduction_steps?: string;
  resolution_type?: string;
  assigned_ai?: string;
  // Resolution fields
  resolution?: string;
  resolved_by?: string;
  resolved_at?: string;
}

interface RecoveryEvent {
  key: string;
  timestamp: number;
  task_id: string;
  to_ai: string;
  age_seconds: string;
  queue_len: string;
  created_at: string;
  recovered_at: string;
  action: string;
}

interface IssueLogPanelProps {
  workspaceId?: string;
}

// AI Fix result interface
interface AIFixResult {
  success: boolean;
  issueId: string;
  fixedBy: string[];
  solution: string;
  steps: string[];
  duration: number;
  error?: string;
}

export const IssueLogPanel: React.FC<IssueLogPanelProps> = () => {
  const [issueLogs, setIssueLogs] = useState<IssueLog[]>([]);
  const [enhancedIssues, setEnhancedIssues] = useState<EnhancedIssue[]>([]);
  const [recoveryEvents, setRecoveryEvents] = useState<RecoveryEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFilename, setSelectedFilename] = useState<string | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<EnhancedIssue | null>(null);
  const [showRecoveryEvents, setShowRecoveryEvents] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [viewMode, setViewMode] = useState<'enhanced' | 'legacy'>('enhanced');

  // AI Fix states
  const [fixingIssueId, setFixingIssueId] = useState<string | null>(null);
  const [fixResult, setFixResult] = useState<AIFixResult | null>(null);
  const [showFixResult, setShowFixResult] = useState(false);

  // Fetch issue logs (legacy markdown files)
  const fetchIssueLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/issue-logs');
      if (!response.ok) {
        // Skip error for legacy endpoint - it may not exist
        setIssueLogs([]);
        return;
      }
      const text = await response.text();
      // Check if response is JSON before parsing
      if (text.startsWith('{') || text.startsWith('[')) {
        const data = JSON.parse(text);
        setIssueLogs(data.logs || []);
      } else {
        // Not JSON, skip silently
        setIssueLogs([]);
      }
    } catch {
      // Silently handle errors for legacy endpoint
      setIssueLogs([]);
    } finally {
      setLoading(false);
    }
  };

  // Filter out meaningless noise issues (event-monitor health checks, etc.)
  const filterMeaningfulIssues = (issues: EnhancedIssue[]): EnhancedIssue[] => {
    return issues.filter(issue => {
      // Filter out real-time event issues (evt_ prefix) - these are temporary health check events
      if (issue.id?.startsWith('evt_')) {
        return false;
      }
      // Filter out event-monitor health check noise
      if (issue.reporter === 'event-monitor') {
        // These are just health status updates, not real issues
        if (issue.title?.includes('is unhealthy') ||
            issue.title?.includes('is healthy') ||
            issue.description?.includes('score:')) {
          return false;
        }
      }
      // Filter out empty "제목 없음" issues
      if (issue.title === '제목 없음' && !issue.description) {
        return false;
      }
      return true;
    });
  };

  // Fetch enhanced issues from issue-log.json
  const fetchEnhancedIssues = async () => {
    try {
      const response = await fetch('/api/issue-log');
      if (!response.ok) {
        return;
      }
      const text = await response.text();
      // Check if response is JSON before parsing
      if (text.startsWith('{') || text.startsWith('[')) {
        const data = JSON.parse(text);
        // Filter out meaningless noise issues
        const meaningfulIssues = filterMeaningfulIssues(data.issues || []);
        setEnhancedIssues(meaningfulIssues);
      }
    } catch {
      // Fallback to empty array
    }
  };

  // Fetch recovery events
  const fetchRecoveryEvents = async () => {
    try {
      const response = await fetch('/api/issues/recovery-events?limit=50');
      if (!response.ok) {
        setRecoveryEvents([]);
        return;
      }
      const text = await response.text();
      // Check if response is JSON before parsing
      if (text.startsWith('{') || text.startsWith('[')) {
        const data = JSON.parse(text);
        setRecoveryEvents(data.events || []);
      } else {
        setRecoveryEvents([]);
      }
    } catch {
      // Silently handle errors
      setRecoveryEvents([]);
    }
  };

  // AI Auto-Fix function
  const handleAIFix = async (issueId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening detail modal
    setFixingIssueId(issueId);
    setFixResult(null);

    try {
      const response = await fetch(`/api/issue-log/auto-fix/${issueId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const result = await response.json();

      if (result.success) {
        setFixResult(result);
        setShowFixResult(true);

        // Update the issue in local state
        setEnhancedIssues(prev => prev.map(issue => {
          if (issue.id === issueId) {
            return {
              ...issue,
              status: 'Resolved',
              resolution: result.solution,
              resolved_at: new Date().toISOString(),
              resolved_by: result.fixedBy.join(', '),
            };
          }
          return issue;
        }));

        // Auto-hide result after 10 seconds
        setTimeout(() => setShowFixResult(false), 10000);
      } else {
        setFixResult({ ...result, success: false, error: result.error || 'Unknown error' });
        setShowFixResult(true);
      }
    } catch (err) {
      setFixResult({
        success: false,
        issueId,
        fixedBy: [],
        solution: '',
        steps: [],
        duration: 0,
        error: err instanceof Error ? err.message : 'Network error',
      });
      setShowFixResult(true);
    } finally {
      setFixingIssueId(null);
    }
  };

  // Initial load
  useEffect(() => {
    fetchIssueLogs();
    fetchEnhancedIssues();
    fetchRecoveryEvents();

    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      fetchEnhancedIssues();
      fetchRecoveryEvents();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const getSeverityColor = (severity: string) => {
    const s = severity?.toUpperCase();
    switch (s) {
      case 'CRITICAL': case 'P1': return 'text-red-400 bg-red-900/30 border-red-700';
      case 'HIGH': case 'P2': return 'text-orange-400 bg-orange-900/30 border-orange-700';
      case 'MEDIUM': case 'P3': return 'text-yellow-400 bg-yellow-900/30 border-yellow-700';
      case 'LOW': case 'P4': return 'text-blue-400 bg-blue-900/30 border-blue-700';
      default: return 'text-gray-400 bg-card border-border';
    }
  };

  const getStatusColor = (status: string) => {
    const s = status?.toLowerCase();
    switch (s) {
      case 'open': return 'text-red-300 bg-red-900/50 border-red-600';
      case 'resolved': return 'text-green-300 bg-green-900/50 border-green-600';
      case 'investigating': return 'text-yellow-300 bg-yellow-900/50 border-yellow-600';
      case 'wontfix': return 'text-gray-400 bg-gray-700/50 border-gray-500';
      default: return 'text-gray-400 bg-card border-border';
    }
  };

  const getPriorityLabel = (priority?: string) => {
    switch (priority) {
      case 'P1': return '🔴 P1 긴급';
      case 'P2': return '🟠 P2 높음';
      case 'P3': return '🟡 P3 보통';
      case 'P4': return '🟢 P4 낮음';
      default: return null;
    }
  };

  const filteredLogs = issueLogs.filter(log => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      log.title.toLowerCase().includes(query) ||
      log.summary.toLowerCase().includes(query) ||
      log.category.toLowerCase().includes(query)
    );
  });

  // Filter enhanced issues
  const filteredEnhancedIssues = enhancedIssues.filter(issue => {
    // Status filter
    if (statusFilter === 'open' && issue.status?.toLowerCase() !== 'open') return false;
    if (statusFilter === 'resolved' && issue.status?.toLowerCase() !== 'resolved') return false;

    // Search filter
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      issue.title?.toLowerCase().includes(query) ||
      issue.description?.toLowerCase().includes(query) ||
      issue.category?.toLowerCase().includes(query) ||
      issue.root_cause?.toLowerCase().includes(query) ||
      issue.suggested_resolution?.toLowerCase().includes(query)
    );
  }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // Count issues by status
  const openCount = enhancedIssues.filter(i => i.status?.toLowerCase() === 'open').length;
  const resolvedCount = enhancedIssues.filter(i => i.status?.toLowerCase() === 'resolved').length;
  const needsActionCount = enhancedIssues.filter(i => i.needs_action === true && i.status?.toLowerCase() === 'open').length;

  return (
    <div className="issue-log-panel p-6 bg-background min-h-screen">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">📋 이슈 로그</h2>
          <p className="text-sm text-gray-400 mt-1">
            총 {enhancedIssues.length}개 이슈 |
            <span className="text-red-400 ml-2">⚠️ 미해결 {openCount}개</span> |
            <span className="text-green-400 ml-2">✅ 해결됨 {resolvedCount}개</span>
            {needsActionCount > 0 && (
              <span className="text-orange-400 ml-2">🔧 조치필요 {needsActionCount}개</span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode(viewMode === 'enhanced' ? 'legacy' : 'enhanced')}
            className="px-3 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors text-sm"
          >
            {viewMode === 'enhanced' ? '📁 레거시 보기' : '✨ 상세 보기'}
          </button>
          <button
            onClick={() => { fetchIssueLogs(); fetchEnhancedIssues(); }}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            disabled={loading}
          >
            {loading ? '로딩 중...' : '새로고침'}
          </button>
        </div>
      </div>

      {/* Search Bar & Filters */}
      <div className="mb-6 flex gap-4">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="이슈 검색 (제목, 원인, 해결방법...)..."
          className="flex-1 px-4 py-3 bg-card border border-border text-foreground placeholder-gray-400 rounded focus:outline-none focus:border-blue-500"
        />
        {viewMode === 'enhanced' && (
          <div className="flex gap-2">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-2 rounded text-sm font-medium transition-colors ${
                statusFilter === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              전체
            </button>
            <button
              onClick={() => setStatusFilter('open')}
              className={`px-3 py-2 rounded text-sm font-medium transition-colors ${
                statusFilter === 'open' ? 'bg-red-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              미해결
            </button>
            <button
              onClick={() => setStatusFilter('resolved')}
              className={`px-3 py-2 rounded text-sm font-medium transition-colors ${
                statusFilter === 'resolved' ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              해결됨
            </button>
          </div>
        )}
      </div>

      {/* Recovery Events Section */}
      {showRecoveryEvents && recoveryEvents.length > 0 && (
        <div className="mb-6 p-4 bg-card border border-border rounded">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <span className="text-yellow-400">⚠️</span>
              자동 복구 이벤트
              <span className="text-sm text-gray-400 font-normal">
                (Redis monitor:recovery:*)
              </span>
            </h3>
            <button
              onClick={() => setShowRecoveryEvents(false)}
              className="text-xs text-gray-400 hover:text-foreground"
            >
              숨기기
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-2 text-gray-300">시간</th>
                  <th className="text-left p-2 text-gray-300">AI</th>
                  <th className="text-left p-2 text-gray-300">작업 ID</th>
                  <th className="text-left p-2 text-gray-300">액션</th>
                  <th className="text-left p-2 text-gray-300">대기 시간</th>
                </tr>
              </thead>
              <tbody>
                {recoveryEvents.slice(0, 10).map((event, idx) => (
                  <tr key={event.key} className={`border-b border-border ${idx % 2 === 0 ? 'bg-background/30' : ''}`}>
                    <td className="p-2 text-gray-300 font-mono text-xs">
                      {event.recovered_at}
                    </td>
                    <td className="p-2">
                      <span className="px-2 py-1 bg-blue-900/30 text-blue-300 rounded text-xs font-medium">
                        {event.to_ai}
                      </span>
                    </td>
                    <td className="p-2 text-gray-400 font-mono text-xs">
                      {event.task_id}
                    </td>
                    <td className="p-2 text-yellow-300 text-xs">
                      {event.action.replace(/_/g, ' ')}
                    </td>
                    <td className="p-2 text-gray-400 text-xs">
                      {event.age_seconds}초
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 text-xs text-gray-500">
            총 {recoveryEvents.length}개 이벤트 (최근 10개 표시)
          </div>
        </div>
      )}

      {!showRecoveryEvents && recoveryEvents.length > 0 && (
        <button
          onClick={() => setShowRecoveryEvents(true)}
          className="mb-4 text-sm text-blue-400 hover:text-blue-300 flex items-center gap-2"
        >
          <span>⚠️</span> 자동 복구 이벤트 {recoveryEvents.length}개 보기
        </button>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-4 bg-red-900/50 border border-red-700 text-red-200 rounded">
          {error}
        </div>
      )}

      {/* AI Fix Result Notification */}
      {showFixResult && fixResult && (
        <div className={`mb-4 p-4 border rounded-lg transition-all ${
          fixResult.success
            ? 'bg-green-900/30 border-green-600'
            : 'bg-red-900/30 border-red-600'
        }`}>
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h4 className={`font-semibold mb-2 flex items-center gap-2 ${
                fixResult.success ? 'text-green-400' : 'text-red-400'
              }`}>
                {fixResult.success ? '✅ AI 자동 수정 완료!' : '❌ AI 수정 실패'}
              </h4>
              {fixResult.success ? (
                <div className="space-y-2">
                  <p className="text-sm text-gray-300">
                    <span className="text-purple-400 font-medium">🤖 참여 AI:</span>{' '}
                    {fixResult.fixedBy.join(' → ')}
                  </p>
                  <p className="text-sm text-gray-300">
                    <span className="text-blue-400 font-medium">⏱️ 소요 시간:</span>{' '}
                    {fixResult.duration}ms
                  </p>
                  <div className="mt-3 p-3 bg-card/50 rounded">
                    <p className="text-xs text-green-400 font-medium mb-2">📋 해결 단계:</p>
                    <ul className="space-y-1">
                      {fixResult.steps.map((step, idx) => (
                        <li key={idx} className="text-xs text-gray-300 flex items-start gap-2">
                          <span className="text-green-500">✓</span>
                          {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-red-300">{fixResult.error}</p>
              )}
            </div>
            <button
              onClick={() => setShowFixResult(false)}
              className="text-gray-400 hover:text-foreground text-xl ml-4"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <p className="mt-4 text-gray-400">로딩 중...</p>
        </div>
      )}

      {/* Enhanced Issues View */}
      {viewMode === 'enhanced' && !loading && (
        <div className="space-y-4 mb-8">
          {filteredEnhancedIssues.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              {searchQuery ? '검색 결과가 없습니다' : '이슈가 없습니다'}
            </div>
          )}

          {filteredEnhancedIssues.map((issue) => (
            <div
              key={issue.id}
              className={`bg-card border rounded-lg p-5 hover:border-blue-500 transition-all cursor-pointer ${
                issue.needs_action && issue.status?.toLowerCase() === 'open'
                  ? 'border-orange-600/50 bg-orange-900/10'
                  : issue.status?.toLowerCase() === 'open'
                  ? 'border-red-700/50'
                  : 'border-border'
              }`}
              onClick={() => setSelectedIssue(issue)}
            >
              {/* Header Row */}
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {issue.needs_action && issue.status?.toLowerCase() === 'open' && (
                      <span className="text-orange-400 animate-pulse">🔧</span>
                    )}
                    <h3 className="text-lg font-semibold text-foreground">
                      {issue.title}
                    </h3>
                  </div>
                  <p className="text-xs text-gray-500">
                    {new Date(issue.timestamp).toLocaleString('ko-KR')} · {issue.reporter}
                    {issue.assigned_ai && ` · 담당: ${issue.assigned_ai}`}
                  </p>
                </div>
                <div className="flex gap-2 ml-4 items-center">
                  {/* AI Fix Button - only show for open issues */}
                  {issue.status?.toLowerCase() === 'open' && (
                    <button
                      onClick={(e) => handleAIFix(issue.id, e)}
                      disabled={fixingIssueId === issue.id}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-all flex items-center gap-1.5 ${
                        fixingIssueId === issue.id
                          ? 'bg-purple-900/50 text-purple-300 cursor-wait'
                          : 'bg-purple-600 hover:bg-purple-500 text-white'
                      }`}
                    >
                      {fixingIssueId === issue.id ? (
                        <>
                          <span className="animate-spin">⚙️</span>
                          AI 해결 중...
                        </>
                      ) : (
                        <>
                          🤖 AI로 해결
                        </>
                      )}
                    </button>
                  )}
                  <span className={`px-2 py-1 text-xs font-medium border rounded ${getStatusColor(issue.status)}`}>
                    {issue.status}
                  </span>
                  {issue.priority && (
                    <span className={`px-2 py-1 text-xs font-medium border rounded ${getSeverityColor(issue.priority)}`}>
                      {issue.priority}
                    </span>
                  )}
                </div>
              </div>

              {/* Root Cause */}
              {issue.root_cause && (
                <div className="mb-3 p-3 bg-background/50 rounded border-l-4 border-red-500">
                  <p className="text-xs text-red-400 font-medium mb-1">🔍 원인 분석</p>
                  <p className="text-sm text-gray-300">{issue.root_cause}</p>
                </div>
              )}

              {/* Suggested Resolution */}
              {issue.suggested_resolution && (
                <div className="mb-3 p-3 bg-background/50 rounded border-l-4 border-green-500">
                  <p className="text-xs text-green-400 font-medium mb-1">💡 권장 해결 방법</p>
                  <p className="text-sm text-gray-300">{issue.suggested_resolution}</p>
                </div>
              )}

              {/* Resolution Steps (collapsed) */}
              {issue.resolution_steps && issue.resolution_steps.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs text-blue-400 font-medium mb-2">📋 해결 단계</p>
                  <div className="flex flex-wrap gap-2">
                    {issue.resolution_steps.slice(0, 3).map((step, idx) => (
                      <span key={idx} className="text-xs bg-blue-900/30 text-blue-300 px-2 py-1 rounded">
                        {idx + 1}. {step.length > 40 ? step.substring(0, 40) + '...' : step}
                      </span>
                    ))}
                    {issue.resolution_steps.length > 3 && (
                      <span className="text-xs text-gray-500">+{issue.resolution_steps.length - 3}개 더...</span>
                    )}
                  </div>
                </div>
              )}

              {/* Tags and Category */}
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="px-2 py-1 text-xs bg-gray-700 text-gray-300 border border-border rounded">
                  📦 {issue.category}
                </span>
                {issue.tags?.slice(0, 3).map((tag, idx) => (
                  <span key={idx} className="px-2 py-1 text-xs bg-gray-700/50 text-gray-400 rounded">
                    #{tag}
                  </span>
                ))}
              </div>

              {/* Resolution Info for Resolved Issues */}
              {issue.status?.toLowerCase() === 'resolved' && issue.resolution && (
                <div className="mt-3 p-3 bg-green-900/20 rounded border border-green-700/50">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-green-400">✅</span>
                    <span className="text-xs text-green-400 font-medium">해결됨</span>
                    {issue.resolved_by && (
                      <span className="text-xs text-gray-400">
                        by {issue.resolved_by}
                      </span>
                    )}
                    {issue.resolved_at && (
                      <span className="text-xs text-gray-500">
                        ({new Date(issue.resolved_at).toLocaleString('ko-KR')})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-300 whitespace-pre-wrap line-clamp-3">
                    {issue.resolution.substring(0, 200)}
                    {issue.resolution.length > 200 && '...'}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Legacy Issue Logs List */}
      {viewMode === 'legacy' && !loading && (
        <div className="space-y-4">
          {filteredLogs.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              {searchQuery ? '검색 결과가 없습니다' : '이슈 로그가 없습니다'}
            </div>
          )}

          {filteredLogs.map((log) => (
            <div
              key={log.filename}
              className="bg-card border border-border rounded-lg p-5 hover:border-blue-600 transition-colors cursor-pointer"
              onClick={() => setSelectedFilename(log.filename)}
            >
              <div className="flex justify-between items-start mb-3">
                <h3 className="text-xl font-semibold text-foreground flex-1">
                  {log.title}
                </h3>
                <div className="flex gap-2 ml-4">
                  {log.severity && log.severity !== 'N/A' && (
                    <span className={`px-2 py-1 text-xs font-medium border rounded ${getSeverityColor(log.severity)}`}>
                      {log.severity}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-3">
                {log.category && log.category !== 'N/A' && (
                  <span className="px-2 py-1 text-xs bg-blue-900/30 text-blue-300 border border-blue-700 rounded">
                    📦 {log.category}
                  </span>
                )}
                {log.date && log.date !== 'N/A' && (
                  <span className="px-2 py-1 text-xs bg-gray-700 text-gray-300 border border-border rounded">
                    📅 {log.date}
                  </span>
                )}
                <span className="px-2 py-1 text-xs bg-gray-700 text-gray-400 border border-border rounded">
                  📄 {(log.size / 1024).toFixed(1)} KB
                </span>
              </div>

              {log.summary && (
                <p className="text-gray-300 mb-2 line-clamp-2">
                  {log.summary}
                </p>
              )}

              <button
                className="text-sm text-blue-400 hover:text-blue-300 font-medium"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFilename(log.filename);
                }}
              >
                자세히 보기 →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Legacy Detail Modal */}
      {selectedFilename && (
        <IssueLogDetailModal
          filename={selectedFilename}
          onClose={() => setSelectedFilename(null)}
        />
      )}

      {/* Enhanced Issue Detail Modal */}
      {selectedIssue && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex justify-between items-start p-6 border-b border-border">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <span className={`px-3 py-1 text-sm font-medium border rounded ${getStatusColor(selectedIssue.status)}`}>
                    {selectedIssue.status}
                  </span>
                  {selectedIssue.priority && (
                    <span className={`px-3 py-1 text-sm font-medium border rounded ${getSeverityColor(selectedIssue.priority)}`}>
                      {getPriorityLabel(selectedIssue.priority)}
                    </span>
                  )}
                  {selectedIssue.needs_action && selectedIssue.status?.toLowerCase() === 'open' && (
                    <span className="px-3 py-1 text-sm font-medium bg-orange-900/50 text-orange-300 border border-orange-600 rounded">
                      🔧 조치 필요
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-bold text-foreground">{selectedIssue.title}</h2>
                <p className="text-sm text-gray-400 mt-2">
                  {new Date(selectedIssue.timestamp).toLocaleString('ko-KR')} · {selectedIssue.reporter}
                  {selectedIssue.assigned_ai && ` · 담당 AI: ${selectedIssue.assigned_ai}`}
                </p>
              </div>
              <button
                onClick={() => setSelectedIssue(null)}
                className="ml-4 text-gray-400 hover:text-foreground text-2xl"
              >
                ×
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Description */}
              {selectedIssue.description && (
                <div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">📝 설명</h3>
                  <p className="text-gray-300 whitespace-pre-wrap">{selectedIssue.description}</p>
                </div>
              )}

              {/* Error Message */}
              {selectedIssue.error_message && (
                <div className="p-4 bg-red-900/30 border border-red-700 rounded">
                  <h3 className="text-sm font-semibold text-red-400 mb-2">❌ 에러 메시지</h3>
                  <pre className="text-sm text-red-200 whitespace-pre-wrap font-mono">{selectedIssue.error_message}</pre>
                </div>
              )}

              {/* Root Cause Analysis */}
              {selectedIssue.root_cause && (
                <div className="p-4 bg-card border-l-4 border-red-500 rounded">
                  <h3 className="text-lg font-semibold text-red-400 mb-2">🔍 원인 분석</h3>
                  <p className="text-gray-300">{selectedIssue.root_cause}</p>
                </div>
              )}

              {/* Impact Analysis */}
              {selectedIssue.impact_analysis && (
                <div className="p-4 bg-card border-l-4 border-yellow-500 rounded">
                  <h3 className="text-lg font-semibold text-yellow-400 mb-2">⚠️ 영향 분석</h3>
                  <p className="text-gray-300">{selectedIssue.impact_analysis}</p>
                </div>
              )}

              {/* Suggested Resolution */}
              {selectedIssue.suggested_resolution && (
                <div className="p-4 bg-card border-l-4 border-green-500 rounded">
                  <h3 className="text-lg font-semibold text-green-400 mb-2">💡 권장 해결 방법</h3>
                  <p className="text-gray-300">{selectedIssue.suggested_resolution}</p>
                </div>
              )}

              {/* Resolution Steps */}
              {selectedIssue.resolution_steps && selectedIssue.resolution_steps.length > 0 && (
                <div className="p-4 bg-card border-l-4 border-blue-500 rounded">
                  <h3 className="text-lg font-semibold text-blue-400 mb-3">📋 해결 단계</h3>
                  <ol className="space-y-2">
                    {selectedIssue.resolution_steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-medium">
                          {idx + 1}
                        </span>
                        <span className="text-gray-300">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Investigation Notes */}
              {selectedIssue.investigation_notes && (
                <div className="p-4 bg-card rounded">
                  <h3 className="text-lg font-semibold text-gray-300 mb-2">📓 조사 노트</h3>
                  <p className="text-gray-400 whitespace-pre-wrap">{selectedIssue.investigation_notes}</p>
                </div>
              )}

              {/* Tags */}
              {selectedIssue.tags && selectedIssue.tags.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-400 mb-2">🏷️ 태그</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedIssue.tags.map((tag, idx) => (
                      <span key={idx} className="px-2 py-1 text-xs bg-gray-700 text-gray-300 rounded">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border flex justify-between">
              <div className="text-sm text-gray-500">
                카테고리: {selectedIssue.category} · ID: {selectedIssue.id?.substring(0, 20)}...
              </div>
              <button
                onClick={() => setSelectedIssue(null)}
                className="px-6 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
