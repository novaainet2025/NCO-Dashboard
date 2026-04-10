import { useEffect, useState, useCallback } from 'react';
import {
  Clock, Users, CheckCircle, XCircle, Radio, ChevronRight,
  MessageSquare, Zap, Scale, Send, Crown, FileCheck, Copy, Check,
  Terminal, Globe, Webhook, Bot
} from 'lucide-react';
import type { CollaborationSessionSummary, CollaborationMode } from '@/types/collaboration';
import type { AIName } from '../../types/app';
import type { SessionSource } from '@/lib/chat-session-manager';
import { getAIDisplayName } from '@/lib/utils';

import { componentLogger } from '@/lib/logger';
interface CollaborationSessionListProps {
  onSelectSession?: (sessionId: string) => void;
  workspaceId?: string;
  limit?: number;
}

// AI 색상 매핑 (8개 AI + 시스템 AI)
const AI_COLORS: Record<AIName, string> = {
  'claude-code': 'bg-orange-500',
  'gemini': 'bg-green-500',
  'gemini-api': 'bg-violet-500',
  'codex': 'bg-blue-500',
  'ollama': 'bg-amber-500',
  'copilot': 'bg-pink-500',
  'cursor-agent': 'bg-cyan-500',
  'aider': 'bg-teal-500',
  'opencode': 'bg-purple-500',
  'message-monitor': 'bg-gray-500',
  'task-master': 'bg-purple-500',
};

// 협업 모드별 아이콘, 색상, 라벨
const DEFAULT_MODE_CONFIG = {
  icon: MessageSquare,
  color: 'text-blue-500',
  bgColor: 'bg-blue-500/10 border-blue-500/30',
  label: 'Discussion',
  labelKo: '토론'
};

const MODE_CONFIG: Record<string, { icon: typeof MessageSquare; color: string; bgColor: string; label: string; labelKo: string }> = {
  discussion: {
    icon: MessageSquare,
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10 border-blue-500/30',
    label: 'Discussion',
    labelKo: '토론'
  },
  parallel: {
    icon: Zap,
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-500/10 border-yellow-500/30',
    label: 'Parallel',
    labelKo: '병렬'
  },
  consensus: {
    icon: Scale,
    color: 'text-green-500',
    bgColor: 'bg-green-500/10 border-green-500/30',
    label: 'Consensus',
    labelKo: '합의'
  },
  delegation: {
    icon: Send,
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10 border-purple-500/30',
    label: 'Delegation',
    labelKo: '위임'
  },
  collaboration: {
    icon: MessageSquare,
    color: 'text-pink-500',
    bgColor: 'bg-pink-500/10 border-pink-500/30',
    label: 'Collaboration',
    labelKo: '협업'
  },
  individual: {
    icon: MessageSquare,
    color: 'text-cyan-500',
    bgColor: 'bg-cyan-500/10 border-cyan-500/30',
    label: 'Individual',
    labelKo: '개별'
  },
  agent: {
    icon: MessageSquare,
    color: 'text-indigo-500',
    bgColor: 'bg-indigo-500/10 border-indigo-500/30',
    label: 'Agent',
    labelKo: '에이전트'
  },
  workflow: {
    icon: Zap,
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/10 border-orange-500/30',
    label: 'Workflow',
    labelKo: '워크플로우'
  }
};

// 세션 제목에서 모드 추론
function inferModeFromTitle(title: string): CollaborationMode {
  const lowerTitle = title.toLowerCase();
  if (lowerTitle.includes('합의') || lowerTitle.includes('consensus')) return 'consensus';
  if (lowerTitle.includes('병렬') || lowerTitle.includes('parallel')) return 'parallel';
  if (lowerTitle.includes('위임') || lowerTitle.includes('delegation')) return 'delegation';
  return 'discussion';
}

export function CollaborationSessionList({
  onSelectSession,
  workspaceId,
  limit = 20
}: CollaborationSessionListProps) {
  const [sessions, setSessions] = useState<CollaborationSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSessionId, setCopiedSessionId] = useState<string | null>(null);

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
      // API 응답 형식을 컴포넌트가 기대하는 형식으로 변환
      // API: {id, title, description, created_at, ...}
      // 컴포넌트: {session_id, session_name, started_at, ...}
      const transformedSessions = (data.sessions || []).map((session: any) => ({
        session_id: session.id || session.session_id,
        session_name: session.title || session.session_name || session.description || 'Untitled Session',
        status: session.status || 'active',
        mode: session.mode || 'discussion',
        participants: session.participants || [],
        initiator: session.initiator,
        started_at: session.created_at || session.started_at || new Date().toISOString(),
        duration_ms: session.duration_ms,
        total_tasks: session.total_tasks || 0,
        completed_tasks: session.completed_tasks || 0,
        has_conclusion: session.has_conclusion || false,
        source: session.source || session.trigger_source || undefined,
        trigger_command: session.trigger_command || session.command || undefined,
      }));
      setSessions(transformedSessions);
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

  const handleCopySessionId = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation(); // 세션 선택 이벤트 전파 방지
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopiedSessionId(sessionId);
      setTimeout(() => setCopiedSessionId(null), 2000);
    } catch (err) {
      componentLogger.error('Failed to copy session ID:', err);
    }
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

  // 출처 배지 렌더링
  const renderSourceBadge = (session: any) => {
    const source = session.source as SessionSource | undefined;
    const triggerCommand = session.trigger_command as string | undefined;

    if (!source && !triggerCommand) return null;

    // source 객체가 있는 경우
    if (source) {
      const config: Record<SessionSource['type'], { icon: React.ElementType; label: string; className: string }> = {
        cli: { icon: Terminal, label: source.detail || 'CLI', className: 'bg-green-500/10 text-green-500 border-green-500/30' },
        slash_command: { icon: Zap, label: source.detail || '슬래시', className: 'bg-blue-500/10 text-blue-500 border-blue-500/30' },
        api: { icon: Globe, label: 'API', className: 'bg-purple-500/10 text-purple-500 border-purple-500/30' },
        hook: { icon: Webhook, label: source.detail || 'Hook', className: 'bg-orange-500/10 text-orange-500 border-orange-500/30' },
        auto_trigger: { icon: Bot, label: 'Auto', className: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30' },
        dashboard: { icon: MessageSquare, label: 'Dashboard', className: 'bg-gray-500/10 text-gray-500 border-gray-500/30' },
      };

      const { icon: Icon, label, className } = config[source.type] || config.dashboard;
      return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border ${className}`}>
          <Icon className="h-3 w-3" />
          {label}
        </span>
      );
    }

    // trigger_command만 있는 경우 (레거시 지원)
    if (triggerCommand) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border bg-green-500/10 text-green-500 border-green-500/30">
          <Terminal className="h-3 w-3" />
          {triggerCommand.length > 20 ? triggerCommand.slice(0, 20) + '...' : triggerCommand}
        </span>
      );
    }

    return null;
  };

  return (
    <div className="space-y-3">
      {sessions.map(session => {
        // 모드 결정: API 응답의 mode 또는 제목에서 추론
        const mode = (session.mode as CollaborationMode) || inferModeFromTitle(session.session_name);
        const modeConfig = MODE_CONFIG[mode] || DEFAULT_MODE_CONFIG;
        const ModeIcon = modeConfig.icon;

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
              {/* Mode Icon (좌측 상단) */}
              <div className={`flex-shrink-0 mt-1 p-2 rounded-lg border ${modeConfig.bgColor}`}>
                <ModeIcon className={`h-5 w-5 ${modeConfig.color}`} />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {/* 출처 배지 */}
                      {renderSourceBadge(session)}
                      {/* 모드 배지 */}
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${modeConfig.bgColor} ${modeConfig.color}`}>
                        {modeConfig.labelKo}
                      </span>
                      {/* 상태 배지 */}
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${statusColor} bg-current/10`}>
                        {session.status}
                      </span>
                      {/* 결론 여부 */}
                      {session.has_conclusion && (
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 flex items-center gap-1">
                          <FileCheck className="h-3 w-3" />
                          결론
                        </span>
                      )}
                    </div>
                    <h4 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                      {session.session_name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* 세션 ID 복사 버튼 - 항상 표시 */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopySessionId(e, session.session_id);
                      }}
                      className="p-1.5 rounded-md hover:bg-muted transition-colors group/copy flex-shrink-0"
                      title={copiedSessionId === session.session_id ? 'Copied!' : `Copy Session ID: ${session.session_id}`}
                      onMouseDown={(e) => e.stopPropagation()}
                    >
                      {copiedSessionId === session.session_id ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4 text-muted-foreground group-hover/copy:text-primary transition-colors" />
                      )}
                    </button>
                    {statusIcon}
                    <ChevronRight className="h-5 w-5 flex-shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                  {/* 시작 AI (Initiator) */}
                  {session.initiator && (
                    <div className="flex items-center gap-1.5">
                      <Crown className="h-4 w-4 text-amber-500" />
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        {getAIDisplayName(session.initiator)}
                      </span>
                    </div>
                  )}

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
                </div>

                {/* Participants */}
                <div className="flex items-center gap-2 mb-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <div className="flex gap-1">
                    {session.participants.map(ai => {
                      const displayName = getAIDisplayName(ai);
                      const isInitiator = ai === session.initiator;
                      return (
                        <div
                          key={ai}
                          className={`w-6 h-6 rounded-full ${(AI_COLORS[ai as AIName] || 'bg-gray-500')} flex items-center justify-center text-white text-xs font-bold ${isInitiator ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-background' : ''}`}
                          title={`${displayName}${isInitiator ? ' (지휘관)' : ''}`}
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
