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

export const IssueLogPanel: React.FC<IssueLogPanelProps> = () => {
  const [issueLogs, setIssueLogs] = useState<IssueLog[]>([]);
  const [recoveryEvents, setRecoveryEvents] = useState<RecoveryEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFilename, setSelectedFilename] = useState<string | null>(null);
  const [showRecoveryEvents, setShowRecoveryEvents] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch issue logs
  const fetchIssueLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/issue-logs');
      if (!response.ok) {
        throw new Error(`Failed to fetch issue logs: ${response.statusText}`);
      }
      const data = await response.json();
      setIssueLogs(data.logs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch recovery events
  const fetchRecoveryEvents = async () => {
    try {
      const response = await fetch('/api/issues/recovery-events?limit=50');
      if (!response.ok) {
        throw new Error(`Failed to fetch recovery events: ${response.statusText}`);
      }
      const data = await response.json();
      setRecoveryEvents(data.events || []);
    } catch (err) {
      console.error('Failed to fetch recovery events:', err);
    }
  };

  // Initial load
  useEffect(() => {
    fetchIssueLogs();
    fetchRecoveryEvents();

    // Auto-refresh every 30 seconds
    const interval = setInterval(() => {
      fetchRecoveryEvents();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'CRITICAL': return 'text-red-400 bg-red-900/30 border-red-700';
      case 'HIGH': return 'text-orange-400 bg-orange-900/30 border-orange-700';
      case 'MEDIUM': return 'text-yellow-400 bg-yellow-900/30 border-yellow-700';
      case 'LOW': return 'text-blue-400 bg-blue-900/30 border-blue-700';
      default: return 'text-gray-400 bg-gray-800 border-gray-700';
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

  return (
    <div className="issue-log-panel p-6 bg-gray-900 min-h-screen">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-100">📋 이슈 로그</h2>
        <button
          onClick={fetchIssueLogs}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
          disabled={loading}
        >
          {loading ? '로딩 중...' : '새로고침'}
        </button>
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="이슈 검색 (제목, 요약, 카테고리)..."
          className="w-full px-4 py-3 bg-gray-800 border border-gray-700 text-gray-100 placeholder-gray-400 rounded focus:outline-none focus:border-blue-500"
        />
      </div>

      {/* Recovery Events Section */}
      {showRecoveryEvents && recoveryEvents.length > 0 && (
        <div className="mb-6 p-4 bg-gray-800 border border-gray-700 rounded">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
              <span className="text-yellow-400">⚠️</span>
              자동 복구 이벤트
              <span className="text-sm text-gray-400 font-normal">
                (Redis monitor:recovery:*)
              </span>
            </h3>
            <button
              onClick={() => setShowRecoveryEvents(false)}
              className="text-xs text-gray-400 hover:text-gray-200"
            >
              숨기기
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-left p-2 text-gray-300">시간</th>
                  <th className="text-left p-2 text-gray-300">AI</th>
                  <th className="text-left p-2 text-gray-300">작업 ID</th>
                  <th className="text-left p-2 text-gray-300">액션</th>
                  <th className="text-left p-2 text-gray-300">대기 시간</th>
                </tr>
              </thead>
              <tbody>
                {recoveryEvents.slice(0, 10).map((event, idx) => (
                  <tr key={event.key} className={`border-b border-gray-700 ${idx % 2 === 0 ? 'bg-gray-900/30' : ''}`}>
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

      {/* Loading */}
      {loading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          <p className="mt-4 text-gray-400">로딩 중...</p>
        </div>
      )}

      {/* Issue Logs List */}
      {!loading && (
        <div className="space-y-4">
          {filteredLogs.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              {searchQuery ? '검색 결과가 없습니다' : '이슈 로그가 없습니다'}
            </div>
          )}

          {filteredLogs.map((log) => (
            <div
              key={log.filename}
              className="bg-gray-800 border border-gray-700 rounded-lg p-5 hover:border-blue-600 transition-colors cursor-pointer"
              onClick={() => setSelectedFilename(log.filename)}
            >
              <div className="flex justify-between items-start mb-3">
                <h3 className="text-xl font-semibold text-gray-100 flex-1">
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
                  <span className="px-2 py-1 text-xs bg-gray-700 text-gray-300 border border-gray-600 rounded">
                    📅 {log.date}
                  </span>
                )}
                <span className="px-2 py-1 text-xs bg-gray-700 text-gray-400 border border-gray-600 rounded">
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

      {/* Detail Modal */}
      {selectedFilename && (
        <IssueLogDetailModal
          filename={selectedFilename}
          onClose={() => setSelectedFilename(null)}
        />
      )}
    </div>
  );
};
