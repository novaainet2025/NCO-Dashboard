import { useEffect, useState, useCallback } from 'react';
import { Clock, Users, CheckCircle, XCircle, Radio, ChevronRight } from 'lucide-react';
import type { CollaborationSessionSummary } from '@/types/collaboration';
import type { AIName } from '../../types/app';
import { getAIDisplayName } from '@/lib/utils';

interface CollaborationSessionListProps {
  onSelectSession?: (sessionId: string) => void;
  workspaceId?: string;
  limit?: number;
}

// AI 색상 매핑
const AI_COLORS: Record<AIName, string> = {
  'gemini': 'bg-blue-500',
  'codex': 'bg-green-500',
  'ollama': 'bg-yellow-500',
  'claude-code': 'bg-orange-500',
  'cursor-agent': 'bg-gray-500',
  'copilot': 'bg-indigo-500',
  'message-monitor': 'bg-pink-500',
  'task-master': '#9333ea',
};

export function CollaborationSessionList({
  onSelectSession,
  workspaceId,
  limit = 20
}: CollaborationSessionListProps) {
  const [sessions, setSessions] = useState<CollaborationSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (workspaceId) params.append('workspace_id', workspaceId);
      params.append('limit', limit.toString());

      const response = await fetch(`/api/collaboration/sessions?${params}`);

      if (!response.ok) {
        throw new Error('Failed to fetch sessions');
      }

      const data = await response.json();
      setSessions(data.sessions);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [workspaceId, limit]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const formatDuration = (ms: number | null | undefined) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatRelativeTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return `${Math.floor(diffMins / 1440)}d ago`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <Clock className="h-8 w-8 animate-spin mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading sessions...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
        <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
          <XCircle className="h-5 w-5" />
          <span className="font-semibold">Error loading sessions</span>
        </div>
        <p className="text-sm text-red-600 dark:text-red-400 mt-2">{error}</p>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="p-8 text-center border rounded-lg bg-muted/30">
        <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
        <p className="text-lg font-medium mb-1">No collaboration sessions yet</p>
        <p className="text-sm text-muted-foreground">
          Collaboration sessions will appear here when AI agents work together
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sessions.map(session => {
        const statusIcon = session.status === 'completed' ? (
          <CheckCircle className="h-5 w-5 text-green-500" />
        ) : session.status === 'failed' ? (
          <XCircle className="h-5 w-5 text-red-500" />
        ) : (
          <Radio className="h-5 w-5 text-blue-500 animate-pulse" />
        );

        const statusColor = session.status === 'completed' ? 'text-green-600 dark:text-green-400'
          : session.status === 'failed' ? 'text-red-600 dark:text-red-400'
          : 'text-blue-600 dark:text-blue-400';

        return (
          <button
            key={session.session_id}
            onClick={() => onSelectSession?.(session.session_id)}
            className="w-full p-4 border rounded-lg hover:bg-muted/50 transition-colors text-left group"
          >
            <div className="flex items-start gap-3">
              {/* Status Icon */}
              <div className="flex-shrink-0 mt-1">
                {statusIcon}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                    {session.session_name}
                  </h4>
                  <ChevronRight className="h-5 w-5 flex-shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    <span>{formatRelativeTime(session.started_at)}</span>
                  </div>

                  {session.duration_ms && (
                    <div className="flex items-center gap-1.5">
                      <span className="opacity-50">•</span>
                      <span>Duration: {formatDuration(session.duration_ms)}</span>
                    </div>
                  )}

                  <div className={`ml-auto px-2 py-0.5 rounded text-xs font-semibold uppercase ${statusColor} bg-current/10`}>
                    {session.status}
                  </div>
                </div>

                {/* Participants */}
                <div className="flex items-center gap-2 mb-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div className="flex gap-1">
                      {session.participants.map(ai => {
                      const displayName = getAIDisplayName(ai);
                      return (
                        <div
                          key={ai}
                            className={`w-6 h-6 rounded-full ${(AI_COLORS[ai as AIName] || 'bg-gray-500')} flex items-center justify-center text-white text-xs font-bold`}
                          title={displayName}
                        >
                          {displayName.charAt(0).toUpperCase()}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Metrics */}
                <div className="flex items-center gap-3 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="text-muted-foreground">Total:</span>
                    <span className="font-medium">{session.total_tasks}</span>
                  </div>
                  <span className="text-muted-foreground opacity-50">•</span>
                  <div className="flex items-center gap-1">
                    <span className="text-muted-foreground">Completed:</span>
                    <span className="font-medium text-green-600 dark:text-green-400">{session.completed_tasks}</span>
                  </div>
                  {session.total_tasks > 0 && (
                    <>
                      <span className="text-muted-foreground opacity-50">•</span>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Success:</span>
                        <span className="font-medium">
                          {Math.round((session.completed_tasks / session.total_tasks) * 100)}%
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
