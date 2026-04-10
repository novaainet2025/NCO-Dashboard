import { useState, useEffect, useCallback } from 'react';
import { Activity, RefreshCw, Loader2, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { StatusIndicator } from './StatusIndicator';
import type { RealtimeCollaborationStatus } from '@/types/ai-collaboration';
import type { AIName } from '../../types/app';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

interface RealtimeStatusOverviewProps {
  workspaceId?: string;
}

// 8개 AI Provider
const AI_NAMES: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

// AI 색상 매핑 (8개 AI + 시스템 AI)
const AI_COLORS: Record<AIName, { bg: string; text: string; border: string }> = {
  'claude-code': { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-700' },
  'gemini': { bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-700 dark:text-green-300', border: 'border-green-300 dark:border-green-700' },
  'gemini-api': { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-700 dark:text-violet-300', border: 'border-violet-300 dark:border-violet-700' },
  'codex': { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700' },
  'ollama': { bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-700' },
  'copilot': { bg: 'bg-pink-50 dark:bg-pink-900/20', text: 'text-pink-700 dark:text-pink-300', border: 'border-pink-300 dark:border-pink-700' },
  'cursor-agent': { bg: 'bg-cyan-50 dark:bg-cyan-900/20', text: 'text-cyan-700 dark:text-cyan-300', border: 'border-cyan-300 dark:border-cyan-700' },
  'aider': { bg: 'bg-teal-50 dark:bg-teal-900/20', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-300 dark:border-teal-700' },
  'opencode': { bg: 'bg-gradient-to-r from-purple-500 to-blue-500', text: 'text-white', border: 'border-purple-500' },
  'message-monitor': { bg: 'bg-gray-50 dark:bg-gray-900/20', text: 'text-gray-700 dark:text-gray-300', border: 'border-gray-300 dark:border-gray-700' },
  'task-master': { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
};

export function RealtimeStatusOverview({ workspaceId }: RealtimeStatusOverviewProps) {
  const [status, setStatus] = useState<RealtimeCollaborationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const normalizeStatus = useCallback((raw: RealtimeCollaborationStatus): RealtimeCollaborationStatus => {
      const normalizedAIS = Object.entries(raw.ais ?? {}).reduce((acc, [key, value]) => {
        const normalizedKey = normalizeAIName(key);
        acc[normalizedKey] = value;
        return acc;
      }, {} as RealtimeCollaborationStatus['ais']);

      return {
        ...raw,
        ais: normalizedAIS,
      };
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      setError(null);
      const result = await api.getRealtimeCollaborationStatus(workspaceId);
      if (result.success) {
          const data = result.data as RealtimeCollaborationStatus;
          setStatus(normalizeStatus(data));
      } else {
        setError(result.error.message);
      }
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch status');
      setLoading(false);
    }
  }, [workspaceId, normalizeStatus]);

  useEffect(() => {
    fetchStatus();
    // Auto-refresh every 2 seconds
    const interval = setInterval(fetchStatus, 2000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await fetchStatus();
    setTimeout(() => setRefreshing(false), 500);
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  if (loading && !status) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border rounded-lg overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">실시간 AI 상태</h3>
          </div>
          <div className="flex items-center gap-3">
            {status && (
              <span className="text-xs text-muted-foreground">
                Updated: {formatTime(status.timestamp)}
              </span>
            )}
            <button
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="p-1.5 hover:bg-muted rounded transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      {/* AI Status Grid */}
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {AI_NAMES.map((aiName) => {
            const aiStatus = status?.ais?.[aiName];
            if (!aiStatus) return null;

            const colors = AI_COLORS[aiName];

          return (
            <div
              key={aiName}
              className={`p-4 rounded-lg border ${colors.border} ${colors.bg}`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className={`font-semibold ${colors.text}`}>{getAIDisplayName(aiName)}</span>
                <StatusIndicator
                  status={aiStatus.status}
                  elapsedTime={aiStatus.elapsed_time}
                  errorMessage={aiStatus.error_message}
                />
              </div>

              {/* Current Task */}
              {aiStatus.current_task_id && (
                <div className="mb-2">
                  <div className="text-xs text-muted-foreground mb-1">Current Task:</div>
                  <code className="text-xs px-1.5 py-0.5 bg-muted rounded block truncate">
                    {aiStatus.current_task_id}
                  </code>
                </div>
              )}

              {/* Queue Length */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Queue:</span>
                <span className={`font-medium ${
                  aiStatus.queue_length > 10
                    ? 'text-red-600 dark:text-red-400'
                    : aiStatus.queue_length > 5
                    ? 'text-yellow-600 dark:text-yellow-400'
                    : 'text-green-600 dark:text-green-400'
                }`}>
                  {aiStatus.queue_length} task{aiStatus.queue_length !== 1 ? 's' : ''}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Activities */}
      {status?.recent_activities && status.recent_activities.length > 0 && (
        <div className="p-4 border-t">
          <h4 className="text-sm font-semibold mb-3">Recent Activities</h4>
          <div className="space-y-2">
            {status.recent_activities.slice(0, 5).map((activity, index) => (
              <div
                key={index}
                className="flex items-center gap-2 text-sm p-2 rounded bg-muted/50"
              >
                <span className="text-xs text-muted-foreground">
                  {formatTime(activity.timestamp)}
                </span>
                <span className="text-xs px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                  {activity.type}
                </span>
                <span className="text-xs">{activity.summary}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Delegations */}
      {status?.active_delegations && status.active_delegations.length > 0 && (
        <div className="p-4 border-t">
          <h4 className="text-sm font-semibold mb-3">Active Delegations ({status.active_delegations.length})</h4>
          <div className="space-y-2">
            {status.active_delegations.map((delegation, index) => {
              const fromColors = AI_COLORS[delegation.from as AIName] || AI_COLORS['cursor-agent'];
              const toColors = AI_COLORS[delegation.to as AIName] || AI_COLORS['cursor-agent'];

              return (
                <div
                  key={index}
                  className="flex items-center gap-2 text-sm p-2 rounded bg-muted/50"
                >
                  <span className={`px-2 py-1 rounded text-xs font-medium ${fromColors.bg} ${fromColors.text} border ${fromColors.border}`}>
                    {getAIDisplayName(delegation.from)}
                  </span>
                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  <span className={`px-2 py-1 rounded text-xs font-medium ${toColors.bg} ${toColors.text} border ${toColors.border}`}>
                    {getAIDisplayName(delegation.to)}
                  </span>
                  <code className="text-xs px-1.5 py-0.5 bg-muted rounded">
                    {delegation.task_id}
                  </code>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
