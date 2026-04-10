/**
 * AllChatsOverview - 모든 채팅 모드의 실시간 대화 및 결과 표시
 *
 * 기능:
 * - 병렬, 토론, 협의, 합의, 위임, 에이전트 등 모든 채팅 모드 표시
 * - 실시간 SSE 스트리밍으로 새 메시지 자동 업데이트
 * - AI 지휘관 결론 및 결과 표시
 * - 세션별 그룹화 및 필터링
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Zap,
  Target,
  GitBranch,
  Bot,
  User,
  Sparkles,
  Users,
  Award,
  Clock,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Filter,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  CheckCircle,
  Loader2,
  Crown,
  AlertCircle,
  ClipboardList,
  ExternalLink,
  CheckSquare,
  Square,
  Combine,
  X,
  Copy,
  Check,
  RotateCcw,
  Hash,
  FileText,
} from 'lucide-react';
import type { AIProvider } from '@/types/ai-provider';
import { AI_DISPLAY_NAMES, AI_ICONS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import MergeDiscussionModal, { type MergeDiscussionConfig } from '@/components/chat/MergeDiscussionModal';
import type { SessionListItem, SessionMode } from '@/lib/chat-session-manager';

import { wsLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent' | 'unified' | 'cli_auto' | 'collaboration';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'conclusion';
  content: string;
  ai?: AIProvider;
  timestamp: number;
  mode?: ChatMode;
  round?: number;
  isConclusion?: boolean;
  commanderName?: string;
}

interface SessionData {
  id: string;
  topic: string;
  mode: ChatMode;
  participants: AIProvider[];
  messages: ChatMessage[];
  conclusion?: string;
  commanderName?: string;
  status: 'active' | 'completed' | 'idle';
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  currentRound?: number;
  totalRounds?: number;
  workspaceId?: string;
}

// ============================================================================
// Constants
// ============================================================================

const MODE_CONFIG: Record<ChatMode, {
  name: string;
  nameKo: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
}> = {
  individual: {
    name: 'Individual',
    nameKo: '개별',
    icon: <User className="w-4 h-4" />,
    color: 'text-slate-400',
    bgColor: 'bg-slate-500/10',
    borderColor: 'border-slate-500/30',
  },
  parallel: {
    name: 'Parallel',
    nameKo: '병렬',
    icon: <Zap className="w-4 h-4" />,
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
  },
  discussion: {
    name: 'Discussion',
    nameKo: '토론',
    icon: <MessageSquare className="w-4 h-4" />,
    color: 'text-green-400',
    bgColor: 'bg-green-500/10',
    borderColor: 'border-green-500/30',
  },
  consensus: {
    name: 'Consensus',
    nameKo: '합의',
    icon: <Target className="w-4 h-4" />,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/30',
  },
  delegation: {
    name: 'Delegation',
    nameKo: '위임',
    icon: <GitBranch className="w-4 h-4" />,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/30',
  },
  agent: {
    name: 'Agent',
    nameKo: '에이전트',
    icon: <Bot className="w-4 h-4" />,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/30',
  },
  unified: {
    name: 'Unified',
    nameKo: '통합',
    icon: <Sparkles className="w-4 h-4" />,
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/10',
    borderColor: 'border-pink-500/30',
  },
  cli_auto: {
    name: 'CLI Auto',
    nameKo: 'CLI 자동',
    icon: <Bot className="w-4 h-4" />,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/30',
  },
  collaboration: {
    name: 'Collaboration',
    nameKo: '협업',
    icon: <Users className="w-4 h-4" />,
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/30',
  },
};

const AI_COLORS: Record<string, string> = {
  'gemini': 'text-blue-400 bg-blue-500/20 border-blue-500/50',
  'gemini-api': 'text-teal-400 bg-teal-500/20 border-teal-500/50',
  'codex': 'text-green-400 bg-green-500/20 border-green-500/50',
  'claude-code': 'text-purple-400 bg-purple-500/20 border-purple-500/50',
  'copilot': 'text-cyan-400 bg-cyan-500/20 border-cyan-500/50',
  'cursor-agent': 'text-pink-400 bg-pink-500/20 border-pink-500/50',
  'ollama': 'text-amber-400 bg-amber-500/20 border-amber-500/50',
  'aider': 'text-orange-400 bg-orange-500/20 border-orange-500/50',
  'opencode': 'text-violet-400 bg-violet-500/20 border-violet-500/50',
};

// ============================================================================
// Component
// ============================================================================

interface AllChatsOverviewProps {
  workspaceId?: string;
  className?: string;
  maxSessions?: number;
  compact?: boolean;
  onSessionClick?: (sessionId: string) => void;
  onCreatePlan?: (sessionId: string) => void;
  onMergeDiscussion?: (config: MergeDiscussionConfig) => void;
  onReDiscuss?: (session: SessionData) => void;
}

export function AllChatsOverview({
  workspaceId = 'NCO-Dashboard',
  className = '',
  maxSessions = 10,
  compact = false,
  onSessionClick,
  onCreatePlan,
  onMergeDiscussion,
  onReDiscuss,
}: AllChatsOverviewProps) {
  // State
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedModes, setSelectedModes] = useState<Set<ChatMode>>(
    new Set(['parallel', 'discussion', 'consensus', 'delegation', 'agent', 'unified'])
  );
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [isAutoRefresh, setIsAutoRefresh] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'timeline'>('cards');

  // Multi-select mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedSessionIds, setSelectedSessionIds] = useState<Set<string>>(new Set());
  const [showMergeModal, setShowMergeModal] = useState(false);

  // SSE ref for real-time updates
  const eventSourceRef = useRef<EventSource | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ============================================================================
  // Data Loading
  // ============================================================================

  const loadSessions = useCallback(async () => {
    try {
      setError(null);

      // Fetch all sessions from realtime API
      const response = await fetch('/api/realtime/sessions?limit=50');
      if (!response.ok) {
        throw new Error(`Failed to fetch sessions: ${response.status}`);
      }

      const data = await response.json();
      const rawSessions = data.sessions || [];

      // Transform to our format
      const transformedSessions: SessionData[] = rawSessions
        .filter((s: any) => s.id && s.topic)
        .map((s: any) => ({
          id: s.id,
          topic: s.topic || 'Untitled',
          mode: (s.mode || s.metadata?.mode || 'discussion') as ChatMode,
          participants: s.participants || [],
          messages: (s.messages || []).map((m: any) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            ai: m.ai,
            timestamp: m.timestamp || Date.now(),
            round: m.round,
            isConclusion: m.isConclusion,
            commanderName: m.commanderName,
          })),
          conclusion: s.conclusion,
          commanderName: s.commanderName,
          status: s.status || (s.messages?.length > 0 ? 'active' : 'idle'),
          createdAt: s.createdAt || Date.now(),
          updatedAt: s.updatedAt || Date.now(),
          messageCount: s.messageCount || s.messages?.length || 0,
          currentRound: s.currentRound,
          totalRounds: s.totalRounds,
          workspaceId: s.workspaceId,
        }))
        .sort((a: SessionData, b: SessionData) => b.updatedAt - a.updatedAt)
        .slice(0, maxSessions);

      setSessions(transformedSessions);

      // Auto-expand first active session
      const activeSession = transformedSessions.find(s => s.status === 'active');
      if (activeSession && expandedSessions.size === 0) {
        setExpandedSessions(new Set([activeSession.id]));
      }
    } catch (err) {
      wsLogger.error('[AllChatsOverview] Failed to load sessions:', err);
      setError(err instanceof Error ? err.message : 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [maxSessions, expandedSessions.size]);

  // Initial load
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Auto-refresh interval
  useEffect(() => {
    if (!isAutoRefresh) return;

    const interval = setInterval(loadSessions, 5000); // Every 5 seconds
    return () => clearInterval(interval);
  }, [isAutoRefresh, loadSessions]);

  // SSE for real-time updates
  useEffect(() => {
    // Connect to SSE stream for live updates
    const eventSource = new EventSource('/api/realtime/stream/all');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'message' && data.sessionId) {
          // Add new message to session
          setSessions(prev => prev.map(session => {
            if (session.id === data.sessionId) {
              const newMessage: ChatMessage = {
                id: data.messageId || `msg-${Date.now()}`,
                role: data.role || 'assistant',
                content: data.content || data.chunk || '',
                ai: data.ai,
                timestamp: Date.now(),
                round: data.round,
                isConclusion: data.isConclusion,
                commanderName: data.commanderName,
              };

              return {
                ...session,
                messages: [...session.messages, newMessage],
                messageCount: session.messageCount + 1,
                updatedAt: Date.now(),
                status: 'active' as const,
              };
            }
            return session;
          }));
        } else if (data.type === 'conclusion' && data.sessionId) {
          // Update session with conclusion
          setSessions(prev => prev.map(session => {
            if (session.id === data.sessionId) {
              return {
                ...session,
                conclusion: data.content,
                commanderName: data.commanderName,
                status: 'completed' as const,
              };
            }
            return session;
          }));
        } else if (data.type === 'session_created') {
          // Reload to get new session
          loadSessions();
        }
      } catch (err) {
        wsLogger.error('[AllChatsOverview] SSE parse error:', err);
      }
    };

    eventSource.onerror = () => {
      wsLogger.warn('[AllChatsOverview] SSE connection error, will retry...');
    };

    return () => {
      eventSource.close();
    };
  }, [loadSessions]);

  // ============================================================================
  // Handlers
  // ============================================================================

  const toggleMode = (mode: ChatMode) => {
    setSelectedModes(prev => {
      const next = new Set(prev);
      if (next.has(mode)) {
        next.delete(mode);
      } else {
        next.add(mode);
      }
      return next;
    });
  };

  const toggleSession = (sessionId: string) => {
    setExpandedSessions(prev => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  };

  const toggleTopicExpand = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedTopics(prev => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  };

  // Multi-select handlers
  const toggleSessionSelection = useCallback((sessionId: string) => {
    setSelectedSessionIds((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedSessionIds(new Set());
    setSelectionMode(false);
  }, []);

  const toggleSelectionMode = useCallback(() => {
    if (selectionMode) {
      clearSelection();
    } else {
      setSelectionMode(true);
    }
  }, [selectionMode, clearSelection]);

  // Convert SessionData to SessionListItem for MergeDiscussionModal
  const selectedSessionsForModal = useMemo((): SessionListItem[] => {
    return sessions
      .filter((s) => selectedSessionIds.has(s.id))
      .map((s) => ({
        id: s.id,
        title: s.topic,
        mode: (s.mode === 'individual' || s.mode === 'parallel' || s.mode === 'discussion' || s.mode === 'agent'
          ? s.mode
          : 'discussion') as SessionMode,
        lastMessage: s.messages[s.messages.length - 1]?.content.slice(0, 100) || '',
        lastActivity: s.updatedAt,
        messageCount: s.messageCount,
        isPinned: false,
        isArchived: false,
        primaryAI: s.participants[0],
      }));
  }, [sessions, selectedSessionIds]);

  const handleMergeStart = useCallback((config: MergeDiscussionConfig) => {
    setShowMergeModal(false);
    clearSelection();
    onMergeDiscussion?.(config);
  }, [onMergeDiscussion, clearSelection]);

  // ============================================================================
  // Computed
  // ============================================================================

  const filteredSessions = useMemo(() => {
    return sessions.filter(s => selectedModes.has(s.mode));
  }, [sessions, selectedModes]);

  const sessionsByMode = useMemo(() => {
    const grouped: Record<ChatMode, SessionData[]> = {
      individual: [],
      parallel: [],
      discussion: [],
      consensus: [],
      delegation: [],
      agent: [],
      unified: [],
      collaboration: [],
      cli_auto: [],
    };

    filteredSessions.forEach(session => {
      if (grouped[session.mode]) {
        grouped[session.mode].push(session);
      }
    });

    return grouped;
  }, [filteredSessions]);

  const stats = useMemo(() => {
    const totalMessages = sessions.reduce((sum, s) => sum + s.messageCount, 0);
    const activeSessions = sessions.filter(s => s.status === 'active').length;
    const completedSessions = sessions.filter(s => s.status === 'completed').length;

    return { totalMessages, activeSessions, completedSessions };
  }, [sessions]);

  // ============================================================================
  // Render
  // ============================================================================

  if (loading && sessions.length === 0) {
    return (
      <div className={cn('flex items-center justify-center h-64', className)}>
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn('space-y-4', className)}>
      {/* Header with Stats */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            모든 AI 대화
          </h3>

          {/* Quick Stats */}
          <div className="flex items-center gap-3 text-sm">
            <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-green-500/10 text-green-400">
              <Loader2 className="w-3 h-3 animate-spin" />
              {stats.activeSessions} 활성
            </span>
            <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-blue-500/10 text-blue-400">
              <CheckCircle className="w-3 h-3" />
              {stats.completedSessions} 완료
            </span>
            <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-muted text-muted-foreground">
              <MessageSquare className="w-3 h-3" />
              {stats.totalMessages} 메시지
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Multi-select Mode Toggle */}
          <button
            onClick={toggleSelectionMode}
            className={cn(
              'p-2 rounded-lg border transition-colors flex items-center gap-1.5',
              selectionMode
                ? 'bg-green-500/20 border-green-500/50 text-green-400'
                : 'bg-muted border-border text-muted-foreground hover:text-foreground'
            )}
            title={selectionMode ? '선택 모드 종료' : '다중 선택 모드'}
          >
            {selectionMode ? <X className="w-4 h-4" /> : <CheckSquare className="w-4 h-4" />}
            {selectionMode && <span className="text-xs font-medium">선택 모드</span>}
          </button>

          {/* Auto Refresh Toggle */}
          <button
            onClick={() => setIsAutoRefresh(!isAutoRefresh)}
            className={cn(
              'p-2 rounded-lg border transition-colors',
              isAutoRefresh
                ? 'bg-primary/10 border-primary/50 text-primary'
                : 'bg-muted border-border text-muted-foreground'
            )}
            title={isAutoRefresh ? '자동 새로고침 켜짐' : '자동 새로고침 꺼짐'}
          >
            <RefreshCw className={cn('w-4 h-4', isAutoRefresh && 'animate-spin')} />
          </button>

          {/* View Mode Toggle */}
          <div className="flex items-center border rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('cards')}
              className={cn(
                'p-2 transition-colors',
                viewMode === 'cards' ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'
              )}
              title="카드 보기"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              className={cn(
                'p-2 transition-colors',
                viewMode === 'timeline' ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'
              )}
              title="타임라인 보기"
            >
              <Clock className="w-4 h-4" />
            </button>
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'p-2 rounded-lg border transition-colors',
              showFilters ? 'bg-primary/10 border-primary/50 text-primary' : 'bg-muted border-border'
            )}
          >
            <Filter className="w-4 h-4" />
          </button>

          {/* Manual Refresh */}
          <button
            onClick={() => loadSessions()}
            disabled={loading}
            className="p-2 rounded-lg bg-muted hover:bg-muted/80 transition-colors"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Mode Filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap gap-2 p-3 bg-muted/30 rounded-lg border">
              <span className="text-sm text-muted-foreground mr-2">필터:</span>
              {Object.entries(MODE_CONFIG).map(([mode, config]) => (
                <button
                  key={mode}
                  onClick={() => toggleMode(mode as ChatMode)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm transition-all',
                    selectedModes.has(mode as ChatMode)
                      ? `${config.bgColor} ${config.borderColor} ${config.color}`
                      : 'bg-muted/50 border-border text-muted-foreground opacity-50'
                  )}
                >
                  {config.icon}
                  {config.nameKo}
                  {selectedModes.has(mode as ChatMode) && (
                    <span className="ml-1 text-xs bg-foreground/10 px-1.5 rounded-full">
                      {sessionsByMode[mode as ChatMode]?.length || 0}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Display */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400">
          <AlertCircle className="w-4 h-4" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Sessions Display */}
      {filteredSessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <MessageSquare className="w-12 h-12 mb-4 opacity-30" />
          <p>활성 세션이 없습니다</p>
          <p className="text-sm">새 세션을 시작하거나 필터를 조정하세요</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          {filteredSessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              isExpanded={expandedSessions.has(session.id)}
              onToggle={() => toggleSession(session.id)}
              onClick={() => onSessionClick?.(session.id)}
              onCreatePlan={onCreatePlan}
              onReDiscuss={onReDiscuss}
              compact={compact}
              selectionMode={selectionMode}
              isSelected={selectedSessionIds.has(session.id)}
              onToggleSelect={() => toggleSessionSelection(session.id)}
              isTopicExpanded={expandedTopics.has(session.id)}
              onToggleTopicExpand={toggleTopicExpand}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredSessions.map((session) => (
            <TimelineItem
              key={session.id}
              session={session}
              isExpanded={expandedSessions.has(session.id)}
              onToggle={() => toggleSession(session.id)}
              onClick={() => onSessionClick?.(session.id)}
              isTopicExpanded={expandedTopics.has(session.id)}
              onToggleTopicExpand={toggleTopicExpand}
            />
          ))}
        </div>
      )}

      {/* Selection Status & Merge Button */}
      <AnimatePresence>
        {selectionMode && selectedSessionIds.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
          >
            <div className="flex items-center gap-4 p-4 bg-card border border-green-500/50 rounded-xl shadow-2xl shadow-green-500/10">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
                <span className="text-sm font-medium text-green-400">
                  {selectedSessionIds.size}개 세션 선택됨
                </span>
              </div>

              <div className="h-6 w-px bg-border" />

              <button
                onClick={clearSelection}
                className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 hover:bg-muted rounded transition-colors"
              >
                선택 취소
              </button>

              <button
                onClick={() => setShowMergeModal(true)}
                disabled={selectedSessionIds.size < 2}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
                  selectedSessionIds.size >= 2
                    ? 'bg-green-500 hover:bg-green-600 text-white shadow-lg shadow-green-500/30'
                    : 'bg-muted text-muted-foreground cursor-not-allowed'
                )}
              >
                <Combine className="h-4 w-4" />
                통합 토론 시작
              </button>

              {selectedSessionIds.size < 2 && (
                <span className="text-xs text-muted-foreground">
                  최소 2개 선택 필요
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Merge Discussion Modal */}
      {showMergeModal && selectedSessionsForModal.length >= 2 && (
        <MergeDiscussionModal
          selectedSessions={selectedSessionsForModal}
          onStart={handleMergeStart}
          onClose={() => setShowMergeModal(false)}
        />
      )}
    </div>
  );
}

// ============================================================================
// Sub Components
// ============================================================================

interface SessionCardProps {
  session: SessionData;
  isExpanded: boolean;
  onToggle: () => void;
  onClick?: () => void;
  onCreatePlan?: (sessionId: string) => void;
  onReDiscuss?: (session: SessionData) => void;
  compact?: boolean;
  // Multi-select mode props
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
  // Topic expand/collapse
  isTopicExpanded?: boolean;
  onToggleTopicExpand?: (sessionId: string, e: React.MouseEvent) => void;
}

// ============================================================================
// Copy Utility Hook
// ============================================================================

function useCopyToClipboard() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = useCallback(async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      return true;
    } catch (err) {
      wsLogger.error('Copy failed:', err);
      return false;
    }
  }, []);

  return { copiedId, copyToClipboard };
}

// Format session for clipboard
function formatSessionForCopy(session: SessionData): string {
  const lines: string[] = [
    `# ${session.topic}`,
    '',
    `**모드:** ${MODE_CONFIG[session.mode]?.nameKo || session.mode}`,
    `**상태:** ${session.status === 'active' ? '진행중' : session.status === 'completed' ? '완료' : '대기'}`,
    `**참여 AI:** ${session.participants.map(ai => AI_DISPLAY_NAMES[ai] || ai).join(', ')}`,
    `**메시지 수:** ${session.messageCount}`,
    `**생성:** ${new Date(session.createdAt).toLocaleString('ko-KR')}`,
    '',
    '## 대화 내용',
    '',
  ];

  session.messages.forEach((msg) => {
    const sender = msg.role === 'user' ? 'User' : (AI_DISPLAY_NAMES[msg.ai || ''] || msg.ai || 'AI');
    lines.push(`**${sender}${msg.round ? ` (Round ${msg.round})` : ''}:**`);
    lines.push(msg.content);
    lines.push('');
  });

  if (session.conclusion) {
    lines.push('## 지휘관 결론');
    lines.push('');
    lines.push(session.conclusion);
  }

  return lines.join('\n');
}

// Format message for clipboard
function formatMessageForCopy(message: ChatMessage): string {
  const sender = message.role === 'user' ? 'User' : (AI_DISPLAY_NAMES[message.ai || ''] || message.ai || 'AI');
  return `**${sender}${message.round ? ` (Round ${message.round})` : ''}:**\n${message.content}`;
}

function SessionCard({ session, isExpanded, onToggle, onClick, onCreatePlan, onReDiscuss, compact, selectionMode, isSelected, onToggleSelect, isTopicExpanded, onToggleTopicExpand }: SessionCardProps) {
  const modeConfig = MODE_CONFIG[session.mode] || MODE_CONFIG.discussion;
  const recentMessages = session.messages.slice(-5);
  const { copiedId, copyToClipboard } = useCopyToClipboard();

  // Determine actual status based on data
  const hasConclusion = !!session.conclusion;
  const actualStatus = hasConclusion ? 'completed' : session.status;

  const handleClick = () => {
    if (selectionMode && onToggleSelect) {
      onToggleSelect();
    } else {
      onToggle();
    }
  };

  // Copy handlers
  const handleCopySession = (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = formatSessionForCopy(session);
    copyToClipboard(text, `session-${session.id}`);
  };

  const handleCopyConclusion = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (session.conclusion) {
      copyToClipboard(session.conclusion, `conclusion-${session.id}`);
    }
  };

  // Copy session ID (AI can fetch full content via API)
  const handleCopySessionId = (e: React.MouseEvent) => {
    e.stopPropagation();
    const idText = `[NCO Discussion ID: ${session.id}]\nAPI: GET /api/realtime/sessions/${session.id}/messages\nTopic: ${session.topic}`;
    copyToClipboard(idText, `id-${session.id}`);
  };

  // Copy result only (conclusion + summary, no full messages)
  const handleCopyResult = (e: React.MouseEvent) => {
    e.stopPropagation();
    const lines: string[] = [
      `# ${session.topic} - 결과`,
      '',
      `**모드:** ${modeConfig.nameKo || session.mode}`,
      `**참여 AI:** ${session.participants.map(ai => AI_DISPLAY_NAMES[ai] || ai).join(', ')}`,
      `**메시지 수:** ${session.messageCount}`,
      '',
    ];
    if (session.conclusion) {
      lines.push('## 결론');
      lines.push('');
      lines.push(session.conclusion);
    } else {
      // No conclusion - show last 3 messages as summary
      const lastMsgs = session.messages.slice(-3);
      lines.push('## 최근 메시지 (결론 없음)');
      lines.push('');
      lastMsgs.forEach(msg => {
        const sender = msg.role === 'user' ? 'User' : (AI_DISPLAY_NAMES[msg.ai || ''] || msg.ai || 'AI');
        lines.push(`**${sender}:** ${msg.content.slice(0, 200)}${msg.content.length > 200 ? '...' : ''}`);
        lines.push('');
      });
    }
    copyToClipboard(lines.join('\n'), `result-${session.id}`);
  };

  const handleReDiscuss = (e: React.MouseEvent) => {
    e.stopPropagation();
    onReDiscuss?.(session);
  };

  return (
    <motion.div
      layout
      className={cn(
        'rounded-xl border overflow-hidden transition-all',
        actualStatus === 'active' && !selectionMode && 'ring-2 ring-green-500/50 shadow-green-500/20 shadow-lg',
        actualStatus === 'completed' && hasConclusion && !selectionMode && 'ring-1 ring-amber-500/30',
        isSelected && 'ring-2 ring-green-500 bg-green-500/5',
        modeConfig.borderColor,
        'bg-card hover:shadow-lg'
      )}
    >
      {/* Header */}
      <div
        className={cn(
          'flex items-center gap-3 p-4 cursor-pointer',
          modeConfig.bgColor,
          isSelected && 'bg-green-500/10'
        )}
        onClick={handleClick}
      >
        {/* Selection Checkbox (multi-select mode) */}
        {selectionMode && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.();
            }}
            className="shrink-0 cursor-pointer"
          >
            {isSelected ? (
              <CheckSquare className="h-5 w-5 text-green-500" />
            ) : (
              <Square className="h-5 w-5 text-muted-foreground hover:text-foreground" />
            )}
          </div>
        )}

        <div className={cn('p-2 rounded-lg', modeConfig.bgColor, modeConfig.color)}>
          {modeConfig.icon}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full', modeConfig.bgColor, modeConfig.color)}>
              {modeConfig.nameKo}
            </span>
            {/* Status Badge - More Prominent */}
            {actualStatus === 'active' && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-green-400 bg-green-500/20 px-2 py-1 rounded-full border border-green-500/40">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                진행중
              </span>
            )}
            {actualStatus === 'completed' && !hasConclusion && (
              <span className="flex items-center gap-1 text-xs text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                <CheckCircle className="w-3 h-3" />
                완료
              </span>
            )}
            {hasConclusion && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 bg-amber-500/20 px-2 py-1 rounded-full border border-amber-500/40">
                <Crown className="w-3 h-3" />
                결론 있음
              </span>
            )}
            {actualStatus === 'idle' && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                <Clock className="w-3 h-3" />
                대기중
              </span>
            )}
          </div>
          <h4 className="font-semibold text-sm mt-1" title={session.topic}>
            {(session.topic || '').length > 50 ? (
              isTopicExpanded ? (
                <>
                  <span className="break-words">{session.topic}</span>
                  <button
                    onClick={(e) => onToggleTopicExpand?.(session.id, e)}
                    className="text-blue-400 hover:text-blue-300 ml-1.5 text-xs font-normal inline-flex items-center gap-0.5"
                  >
                    <ChevronUp className="w-3 h-3" />
                    접기
                  </button>
                </>
              ) : (
                <>
                  <span className="truncate">{session.topic.substring(0, 50)}…</span>
                  <button
                    onClick={(e) => onToggleTopicExpand?.(session.id, e)}
                    className="text-blue-400 hover:text-blue-300 ml-1.5 text-xs font-normal inline-flex items-center gap-0.5"
                  >
                    <ChevronDown className="w-3 h-3" />
                    펼치기
                  </button>
                </>
              )
            ) : (
              <span>{session.topic}</span>
            )}
          </h4>
        </div>

        <div className="flex items-center gap-2">
          {/* Action Buttons */}
          {/* Copy Session ID Button - AI can fetch full content */}
          <button
            onClick={handleCopySessionId}
            className="p-1.5 rounded-md bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 hover:scale-110 transition-all"
            title="세션 ID 복사 (AI가 전체 내용 조회 가능)"
          >
            {copiedId === `id-${session.id}` ? (
              <Check className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <Hash className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Copy Result Only Button */}
          <button
            onClick={handleCopyResult}
            className="p-1.5 rounded-md bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 hover:scale-110 transition-all"
            title="결과만 복사"
          >
            {copiedId === `result-${session.id}` ? (
              <Check className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Copy Full Session Button */}
          <button
            onClick={handleCopySession}
            className="p-1.5 rounded-md bg-slate-500/20 text-slate-400 hover:bg-slate-500/30 hover:scale-110 transition-all"
            title="전체 토론 내용 복사"
          >
            {copiedId === `session-${session.id}` ? (
              <Check className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Re-Discuss Button */}
          {onReDiscuss && (
            <button
              onClick={handleReDiscuss}
              className="p-1.5 rounded-md bg-green-500/20 text-green-400 hover:bg-green-500/30 hover:scale-110 transition-all"
              title="이 주제로 재토론"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Create Plan Button */}
          {onCreatePlan && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onCreatePlan(session.id);
              }}
              className="p-1.5 rounded-md bg-violet-500/20 text-violet-400 hover:bg-violet-500/30 hover:scale-110 transition-all"
              title="Plan으로 만들기"
            >
              <ClipboardList className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="text-xs text-muted-foreground">
            {session.messageCount} 메시지
          </span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Participants */}
      {session.participants.length > 0 && (
        <div className="flex items-center gap-1 px-4 py-2 border-t border-border/50 bg-muted/20">
          <span className="text-xs text-muted-foreground mr-2">참여:</span>
          {session.participants.map(ai => (
            <span
              key={ai}
              className={cn(
                'px-2 py-0.5 rounded text-xs font-medium border',
                AI_COLORS[ai] || 'bg-muted'
              )}
            >
              {AI_DISPLAY_NAMES[ai] || ai}
            </span>
          ))}
        </div>
      )}

      {/* Conclusion Preview (always visible when exists) */}
      {session.conclusion && !isExpanded && (
        <div className="px-4 py-3 border-t border-amber-500/20 bg-gradient-to-r from-amber-500/5 to-transparent">
          <div className="flex items-start gap-2">
            <Crown className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-400">
                  {session.commanderName || 'AI 지휘관'} 결론:
                </span>
                <button
                  onClick={handleCopyConclusion}
                  className="p-1 rounded hover:bg-amber-500/20 transition-colors"
                  title="결론 복사"
                >
                  {copiedId === `conclusion-${session.id}` ? (
                    <Check className="w-3 h-3 text-green-500" />
                  ) : (
                    <Copy className="w-3 h-3 text-amber-400" />
                  )}
                </button>
              </div>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                {session.conclusion.replace(/^#+\s*\[.*?\].*?\n*/g, '').slice(0, 150)}...
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            {/* Messages */}
            <div className="max-h-[300px] overflow-y-auto p-4 space-y-3 border-t border-border/50">
              {recentMessages.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  메시지가 없습니다
                </p>
              ) : (
                recentMessages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))
              )}
            </div>

            {/* Conclusion */}
            {session.conclusion && (
              <div className="p-4 border-t border-amber-500/30 bg-amber-500/5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-semibold text-amber-400">
                      {session.commanderName || 'AI 지휘관'} 최종 결론
                    </span>
                  </div>
                  <button
                    onClick={handleCopyConclusion}
                    className="flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 transition-colors"
                    title="결론 복사"
                  >
                    {copiedId === `conclusion-${session.id}` ? (
                      <>
                        <Check className="w-3 h-3" />
                        복사됨
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        복사
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm text-foreground/90 whitespace-pre-wrap">
                  {session.conclusion}
                </p>
              </div>
            )}

            {/* View Full Button */}
            {onClick && (
              <div className="p-3 border-t border-border/50 bg-muted/20">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onClick();
                  }}
                  className="w-full py-2 text-sm font-medium text-primary hover:bg-primary/10 rounded-lg transition-colors"
                >
                  전체 보기 →
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface TimelineItemProps {
  session: SessionData;
  isExpanded: boolean;
  onToggle: () => void;
  onClick?: () => void;
  isTopicExpanded?: boolean;
  onToggleTopicExpand?: (sessionId: string, e: React.MouseEvent) => void;
}

function TimelineItem({ session, isExpanded, onToggle, onClick, isTopicExpanded, onToggleTopicExpand }: TimelineItemProps) {
  const modeConfig = MODE_CONFIG[session.mode] || MODE_CONFIG.discussion;
  const lastMessage = session.messages[session.messages.length - 1];

  return (
    <div className={cn('relative pl-8', session.status === 'active' && 'animate-pulse-subtle')}>
      {/* Timeline Dot */}
      <div className={cn(
        'absolute left-0 top-4 w-6 h-6 rounded-full flex items-center justify-center border-2',
        modeConfig.bgColor,
        modeConfig.borderColor,
        session.status === 'active' && 'ring-2 ring-green-500/50 ring-offset-2 ring-offset-background'
      )}>
        {modeConfig.icon}
      </div>

      {/* Content */}
      <div
        className={cn(
          'p-3 rounded-lg border transition-all cursor-pointer',
          modeConfig.borderColor,
          'hover:bg-muted/50'
        )}
        onClick={onToggle}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={cn('text-xs font-medium', modeConfig.color)}>{modeConfig.nameKo}</span>
            <span className="text-sm font-medium" title={session.topic}>
              {(session.topic || '').length > 50 ? (
                isTopicExpanded ? (
                  <>
                    <span className="break-words">{session.topic}</span>
                    <button
                      onClick={(e) => onToggleTopicExpand?.(session.id, e)}
                      className="text-blue-400 hover:text-blue-300 ml-1.5 text-xs font-normal inline-flex items-center gap-0.5"
                    >
                      <ChevronUp className="w-3 h-3" />
                      접기
                    </button>
                  </>
                ) : (
                  <>
                    {session.topic.substring(0, 50)}…
                    <button
                      onClick={(e) => onToggleTopicExpand?.(session.id, e)}
                      className="text-blue-400 hover:text-blue-300 ml-1.5 text-xs font-normal inline-flex items-center gap-0.5"
                    >
                      <ChevronDown className="w-3 h-3" />
                      펼치기
                    </button>
                  </>
                )
              ) : (
                session.topic
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{session.messageCount} 메시지</span>
            <span>•</span>
            <span>{new Date(session.updatedAt).toLocaleTimeString()}</span>
          </div>
        </div>

        {/* Last Message Preview */}
        {lastMessage && !isExpanded && (
          <div className="mt-2 text-sm text-muted-foreground truncate">
            <span className={cn('font-medium', AI_COLORS[lastMessage.ai || '']?.split(' ')[0])}>
              {lastMessage.ai ? AI_DISPLAY_NAMES[lastMessage.ai] : 'User'}:
            </span>{' '}
            {lastMessage.content.slice(0, 100)}...
          </div>
        )}

        {/* Expanded Messages */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 space-y-2"
            >
              {session.messages.slice(-5).map(msg => (
                <MessageBubble key={msg.id} message={msg} compact />
              ))}

              {session.conclusion && (
                <div className="mt-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                  <div className="flex items-center gap-2 mb-1">
                    <Award className="w-3 h-3 text-amber-500" />
                    <span className="text-xs font-semibold text-amber-400">결론</span>
                  </div>
                  <p className="text-sm">{session.conclusion}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

interface MessageBubbleProps {
  message: ChatMessage;
  compact?: boolean;
}

function MessageBubble({ message, compact }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const isConclusion = message.role === 'conclusion' || message.isConclusion;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const text = formatMessageForCopy(message);
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      wsLogger.error('Copy failed:', err);
    }
  };

  if (isConclusion) {
    return (
      <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 group relative">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-semibold text-amber-400">
              {message.commanderName || 'AI 지휘관'} 결론
            </span>
          </div>
          <button
            onClick={handleCopy}
            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-amber-500/20 transition-all"
            title="결론 복사"
          >
            {copied ? (
              <Check className="w-3 h-3 text-green-500" />
            ) : (
              <Copy className="w-3 h-3 text-amber-400" />
            )}
          </button>
        </div>
        <p className={cn('text-sm whitespace-pre-wrap', compact && 'line-clamp-3')}>
          {message.content}
        </p>
      </div>
    );
  }

  return (
    <div className={cn('flex gap-2 group', isUser && 'flex-row-reverse')}>
      {/* Avatar */}
      <div className={cn(
        'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
        isUser
          ? 'bg-primary text-primary-foreground'
          : AI_COLORS[message.ai || ''] || 'bg-muted'
      )}>
        {isUser ? 'U' : (message.ai?.slice(0, 2).toUpperCase() || 'AI')}
      </div>

      {/* Content */}
      <div className={cn(
        'flex-1 min-w-0 p-2 rounded-lg relative',
        isUser ? 'bg-primary/10' : 'bg-muted/50'
      )}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            {!isUser && message.ai && (
              <div className="text-xs font-medium text-muted-foreground mb-1">
                {AI_DISPLAY_NAMES[message.ai] || message.ai}
                {message.round && <span className="ml-2 opacity-60">Round {message.round}</span>}
              </div>
            )}
            <p className={cn('text-sm whitespace-pre-wrap', compact && 'line-clamp-3')}>
              {message.content}
            </p>
          </div>
          {/* Copy Button - appears on hover */}
          <button
            onClick={handleCopy}
            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-foreground/10 transition-all shrink-0"
            title="메시지 복사"
          >
            {copied ? (
              <Check className="w-3 h-3 text-green-500" />
            ) : (
              <Copy className="w-3 h-3 text-muted-foreground" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AllChatsOverview;
