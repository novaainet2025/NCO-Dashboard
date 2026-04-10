import { useEffect, useState, useCallback } from 'react';
import { Clock, CheckCircle, XCircle, Radio, Send } from 'lucide-react';
import type { CollaborationSession } from '@/types/collaboration';
import type { AIName } from '../../types/app';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

interface CollaborationTimelineProps {
  sessionId: string;
}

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

export function CollaborationTimeline({ sessionId }: CollaborationTimelineProps) {
  const [session, setSession] = useState<CollaborationSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSession = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/collaboration/sessions/${sessionId}`);

      if (!response.ok) {
        throw new Error('Failed to fetch session');
      }

      const data = await response.json();
      setSession(data.session);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'started':
        return <Radio className="h-4 w-4 text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'broadcast':
        return <Send className="h-4 w-4 text-purple-500" />;
      case 'progress':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatDuration = (ms: number | null | undefined) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <Clock className="h-8 w-8 animate-spin mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading collaboration session...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
        <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
          <XCircle className="h-5 w-5" />
          <span className="font-semibold">Error loading session</span>
        </div>
        <p className="text-sm text-red-600 dark:text-red-400 mt-2">{error}</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        Session not found
      </div>
    );
  }

  const statusColor = session.status === 'completed' ? 'text-green-600 dark:text-green-400'
    : session.status === 'failed' ? 'text-red-600 dark:text-red-400'
    : 'text-blue-600 dark:text-blue-400';

  return (
    <div className="bg-card border rounded-lg overflow-hidden">
      {/* Session Header */}
      <div className="p-6 border-b bg-muted/30">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-xl font-semibold mb-2">{session.session_name}</h3>
            {session.description && (
              <p className="text-sm text-muted-foreground mb-3">{session.description}</p>
            )}

            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Started:</span>
                <span className="font-medium">{new Date(session.started_at).toLocaleString('ko-KR')}</span>
              </div>

              {session.completed_at && (
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="text-muted-foreground">Completed:</span>
                  <span className="font-medium">{new Date(session.completed_at).toLocaleString('ko-KR')}</span>
                </div>
              )}

              {session.duration_ms && (
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Duration:</span>
                  <span className="font-medium">{formatDuration(session.duration_ms)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className={`px-3 py-1 rounded-full text-sm font-semibold uppercase ${statusColor} bg-current/10`}>
              {session.status}
            </div>
          </div>
        </div>

        {/* Participants */}
        <div className="mt-4 flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Participants:</span>
          <div className="flex gap-2">
            {session.participants.map((ai) => {
              const normalized = normalizeAIName(ai);
              const colors = AI_COLORS[normalized] || { bg: 'bg-gray-50 dark:bg-background/20', text: 'text-gray-700 dark:text-gray-300', border: 'border-gray-300 dark:border-border' };
              const displayName = getAIDisplayName(ai);
              return (
                <span
                  key={ai}
                  className={`px-2 py-1 rounded text-xs font-medium ${colors.bg} ${colors.text} border ${colors.border}`}
                >
                  {displayName}
                </span>
              );
            })}
          </div>
        </div>

        {/* Metrics */}
        <div className="mt-4 grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold">{session.total_tasks}</div>
            <div className="text-xs text-muted-foreground">Total Tasks</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{session.completed_tasks}</div>
            <div className="text-xs text-muted-foreground">Completed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600 dark:text-red-400">{session.failed_tasks}</div>
            <div className="text-xs text-muted-foreground">Failed</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {session.total_tasks > 0 ? Math.round((session.completed_tasks / session.total_tasks) * 100) : 0}%
            </div>
            <div className="text-xs text-muted-foreground">Success Rate</div>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="p-6">
        <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Timeline
        </h4>

        {(!session.timeline || session.timeline.length === 0) ? (
          <div className="text-center py-8 text-muted-foreground">
            No timeline events yet
          </div>
        ) : (
          <div className="space-y-4">
            {session.timeline.map((event, index) => {
              const normalized = normalizeAIName(event.ai_name);
              const colors = AI_COLORS[normalized] || { bg: 'bg-gray-50 dark:bg-background/20', text: 'text-gray-700 dark:text-gray-300', border: 'border-gray-300 dark:border-border' };
              const displayName = getAIDisplayName(event.ai_name);
              const isLast = index === session.timeline.length - 1;

              return (
                <div key={event.event_id} className="relative">
                  {/* Timeline connector line */}
                  {!isLast && (
                    <div className="absolute left-[15px] top-8 bottom-[-16px] w-0.5 bg-border" />
                  )}

                  {/* Event */}
                  <div className="flex gap-3">
                    {/* Icon */}
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-card border-2 border-border flex items-center justify-center z-10">
                      {getEventIcon(event.event_type)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 pb-4">
                      <div className={`p-3 rounded-lg border ${colors.border} ${colors.bg}`}>
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm font-semibold ${colors.text}`}>
                              [{displayName}]
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatTime(event.timestamp)}
                            </span>

                            {/* Task Status Badge */}
                            {event.task_details?.status && (
                              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                                event.task_details.status === 'completed' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                                event.task_details.status === 'failed' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' :
                                event.task_details.status === 'running' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                                'bg-gray-100 text-gray-700 dark:bg-background/30 dark:text-gray-300'
                              }`}>
                                {event.task_details.status === 'completed' ? '✓ 완료' :
                                 event.task_details.status === 'failed' ? '✗ 실패' :
                                 event.task_details.status === 'running' ? '⟳ 실행중' :
                                 event.task_details.status}
                              </span>
                            )}
                          </div>

                          {event.progress !== null && event.progress !== undefined && (
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-500 transition-all"
                                  style={{ width: `${event.progress}%` }}
                                />
                              </div>
                              <span className="text-xs font-medium">{event.progress}%</span>
                            </div>
                          )}
                        </div>

                        {/* Task Name (if available) */}
                        {event.task_details?.task_name && (
                          <h5 className="text-sm font-semibold mb-1">
                            {event.task_details.task_name}
                          </h5>
                        )}

                        {/* Event Message */}
                        <p className="text-sm mb-2">{event.message}</p>

                        {/* Task Description */}
                        {event.task_details?.description && (
                          <div className="mt-2 p-2 bg-muted/50 rounded text-xs">
                            <span className="font-medium text-muted-foreground">작업 설명:</span>
                            <p className="mt-1">{event.task_details.description}</p>
                          </div>
                        )}

                        {/* Task Result (for completed tasks) */}
                        {event.task_details?.status === 'completed' && event.task_details?.result && (
                          <div className="mt-2 p-2 bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800 rounded text-xs">
                            <span className="font-medium text-green-700 dark:text-green-300">작업 결과:</span>
                            <pre className="mt-1 whitespace-pre-wrap font-mono text-xs overflow-x-auto max-h-40">
                              {event.task_details.result}
                            </pre>
                          </div>
                        )}

                        {/* Task Duration */}
                        {event.task_details?.duration_ms && (
                          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            <span>소요 시간: {formatDuration(event.task_details.duration_ms)}</span>
                          </div>
                        )}

                        {/* Task ID */}
                        {event.task_id && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            Task ID: <code className="px-1 py-0.5 bg-muted rounded">{event.task_id}</code>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
