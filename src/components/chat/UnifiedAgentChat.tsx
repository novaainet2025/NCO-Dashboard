/**
 * Unified Agent Chat - Main Container Component
 *
 * Single intelligent agent interface that consolidates all chat modes.
 * Provides ChatGPT/Claude-like UX with automatic AI collaboration.
 */

import { useState, useEffect, useCallback, useRef, useMemo, useDeferredValue, useTransition, memo } from 'react';
import { List } from 'react-window';
import type { RowComponentProps } from 'react-window';
import type { CSSProperties, ReactElement } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  Send,
  Loader2,
  AlertCircle,
  Plus,
  PanelLeftClose,
  PanelLeft,
  Sparkles,
  Bot,
  Zap,
  Users,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  ChevronDown,
  ChevronUp,
  Crown,
  Terminal,
  FileCode,
  Wrench,
  Brain,
} from 'lucide-react';

import { UnifiedChatProvider, useUnifiedChatStore, type UnifiedMessage, type AITaskResult } from '@/stores/unified-chat-store';
import { useUnifiedChatEngine, resultToMessages } from '@/lib/unified-chat-engine';
import { useAutoOrchestrator, getIntentDisplayName, getModeDisplayName, selectSupervisorAI, AI_INTELLIGENCE_RANKING, AI_CAPABILITIES } from '@/lib/auto-orchestrator';
import { useCentralRateLimits, formatTimeRemaining } from '@/hooks/useCentralRateLimits';
import { useDaemonStore } from '@/hooks/useDaemonStore';
import { useNCOAIStatus } from '@/hooks/useNCOAIStatus';
import { ALL_AI_PROVIDERS, AI_PROVIDER_SHORT_NAMES } from '@/types/ai-provider';
import type { AIProvider } from '@/lib/nco-client';
import {
  generateSystemContext,
  detectRealtimeInfoNeed,
  getCommanderHierarchyText,
  DEFAULT_SYSTEM_PROMPT,
} from '@/lib/nco-system-context';

// ============================================================================
// Sub-Components
// ============================================================================

/** Session Sidebar */
function SessionSidebar() {
  const {
    sessions,
    activeSessionId,
    createSession,
    switchSession,
    deleteSession,
    isSidebarOpen,
  } = useUnifiedChatStore();

  if (!isSidebarOpen) return null;

  const groupedSessions = groupSessionsByDate(sessions);

  return (
    <aside className="w-64 bg-background border-r border-gray-800 flex flex-col h-full">
      {/* New Chat Button */}
      <div className="p-3 border-b border-gray-800">
        <button
          onClick={() => createSession()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 transition-colors text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto py-2">
        {Object.entries(groupedSessions).map(([group, groupSessions]) => (
          <div key={group} className="mb-4">
            <div className="px-3 py-1 text-xs text-gray-500 uppercase tracking-wider">
              {group}
            </div>
            {groupSessions.map((session) => (
              <button
                key={session.id}
                onClick={() => switchSession(session.id)}
                className={`w-full px-3 py-2 text-left text-sm truncate hover:bg-card transition-colors ${
                  session.id === activeSessionId
                    ? 'bg-card text-white'
                    : 'text-gray-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate">{session.title}</span>
                </div>
              </button>
            ))}
          </div>
        ))}

        {sessions.length === 0 && (
          <div className="px-3 py-4 text-sm text-gray-500 text-center">
            No conversations yet
          </div>
        )}
      </div>
    </aside>
  );
}

/** Orchestration Status Bar — Claude Code CLI format (API WS [Cla Gem ... Cur ...] X/9) */
function OrchestrationStatusBar() {
  const { orchestrationPhase, orchestrationMode, activeAIs, isProcessing } = useUnifiedChatStore();
  const { hasAllLimited, nextAvailableIn, availableAIs } = useCentralRateLimits();
  const { gatewayStatus, websocketStatus } = useDaemonStore();
  const { providers: aiProvidersList } = useNCOAIStatus({ enablePolling: true, sortByPriority: false });

  const supervisorAI = selectSupervisorAI(availableAIs as AIProvider[]);

  const workerByProvider = useMemo(() => {
    const m = new Map<AIProvider, (typeof aiProvidersList)[0]>();
    aiProvidersList.forEach((p: (typeof aiProvidersList)[0]) => m.set(p.provider as AIProvider, p));
    return m;
  }, [aiProvidersList]);

  const workerCounts = useMemo(() => {
    const total = aiProvidersList.length;
    const online = aiProvidersList.filter(
      (p: (typeof aiProvidersList)[0]) => p.status !== 'offline' && p.status !== 'error'
    ).length;
    return { total, online };
  }, [aiProvidersList]);

  /** CLI colors (match nco-statusline.sh): Green=ready, Red=working, Yellow=rate-limited, Gray=offline */
  const getCLIColor = (worker: (typeof aiProvidersList)[0] | undefined) => {
    if (!worker) return 'text-gray-500';
    if (worker.status === 'rate_limited' || (worker as { isRateLimited?: boolean }).isRateLimited) return 'text-yellow-500';
    if (worker.status === 'working') return 'text-red-500';
    if (worker.status === 'offline' || worker.status === 'error') return 'text-gray-500';
    return 'text-green-500';
  };

  const getPhaseText = () => {
    switch (orchestrationPhase) {
      case 'classifying': return '분석 중...';
      case 'dispatching': return 'AI 배정 중...';
      case 'collecting': return '응답 수집 중...';
      case 'voting': return '투표 중...';
      case 'synthesizing': return '종합 중...';
      default: return null;
    }
  };

  const getModeIcon = () => {
    switch (orchestrationMode) {
      case 'individual': return <Bot className="w-4 h-4" />;
      case 'parallel': return <Zap className="w-4 h-4" />;
      case 'discussion': return <Users className="w-4 h-4" />;
      case 'consensus': return <Sparkles className="w-4 h-4" />;
      default: return <Bot className="w-4 h-4" />;
    }
  };

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-background/50 border-b border-gray-800 text-sm font-mono">
      {/* Claude Code CLI-style one-liner: [Opn] API:✓ WS:✓ [Cla Gem GmA Cdx Oll Cop Cur Aid Opn] X/9 */}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-cyan-500 dark:text-cyan-400">[Opn]</span>
        <span className="text-muted-foreground">
          API:{gatewayStatus === 'online' ? <span className="text-green-500">✓</span> : <span className="text-gray-500">✗</span>}
        </span>
        <span className="text-muted-foreground">
          WS:{websocketStatus === 'connected' ? <span className="text-green-500">✓</span> : <span className="text-gray-500">✗</span>}
        </span>
        <span className="text-muted-foreground">[</span>
        {ALL_AI_PROVIDERS.map((provider) => {
          const worker = workerByProvider.get(provider);
          const shortName = AI_PROVIDER_SHORT_NAMES[provider];
          const color = getCLIColor(worker);
          return (
            <span
              key={provider}
              className={`${color} ${worker?.status === 'working' ? 'animate-pulse' : ''}`}
              title={worker ? `${provider}: ${worker.status}` : `${provider}: offline`}
            >
              {shortName}{' '}
            </span>
          );
        })}
        <span className="text-muted-foreground">]</span>
        <span className="text-muted-foreground">{workerCounts.online}/{workerCounts.total}</span>
        {hasAllLimited && (
          <span className="text-orange-400 ml-1">
            대기{nextAvailableIn != null ? ` ${formatTimeRemaining(nextAvailableIn)}` : ''}
          </span>
        )}
        {supervisorAI && (
          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 text-[10px]">
            👑 {supervisorAI}
          </span>
        )}
      </div>

      {/* Processing Status (right side) */}
      <div className="flex items-center gap-3">
        {isProcessing && orchestrationMode && (
          <div className="flex items-center gap-2 text-blue-400">
            {getModeIcon()}
            <span>{getModeDisplayName(orchestrationMode)}</span>
            {activeAIs.length > 0 && <span className="text-gray-500">({activeAIs.length})</span>}
          </div>
        )}
        {isProcessing && getPhaseText() && (
          <div className="flex items-center gap-2 text-gray-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{getPhaseText()}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Memoized message row to prevent unnecessary re-renders in virtual list */
const VirtualMessageRow = memo(function VirtualMessageRow({
  message,
}: {
  message: UnifiedMessage;
}) {
  return message.isGroupMessage && message.taskResults ? (
    <GroupMessageCard message={message} />
  ) : (
    <MessageBubble message={message} />
  );
});

/** Row height for virtualized messages */
const MESSAGE_ROW_HEIGHT = 120;
/** Threshold: only virtualize when message count exceeds this */
const VIRTUALIZE_THRESHOLD = 50;

/** Row renderer for virtualized message list */
function MessageRow({ index, style, messages, streamingContent }: RowComponentProps<{ messages: UnifiedMessage[]; streamingContent: string | null }>) {
  // Last row is streaming content when active
  if (streamingContent && index === messages.length) {
    return (
      <div style={style}>
        <div className="max-w-4xl mx-auto px-4 py-2">
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 bg-card rounded-lg p-4">
              <p className="text-foreground whitespace-pre-wrap">{streamingContent}</p>
              <span className="inline-block w-2 h-4 bg-blue-500 animate-pulse ml-1" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const message = messages[index];
  if (!message) return <div style={style} />;

  return (
    <div style={style}>
      <div className="max-w-4xl mx-auto px-4 py-2">
        <VirtualMessageRow message={message} />
      </div>
    </div>
  );
}

/** Message List - virtualized with react-window for large message counts */
function MessageList() {
  const { messages, streamingContent } = useUnifiedChatStore();
  const deferredMessages = useDeferredValue(messages);
  const isStale = deferredMessages !== messages;
  const containerRef = useRef<HTMLDivElement>(null);
  const [listHeight, setListHeight] = useState(600);

  // Measure container height
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setListHeight(entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rowCount = deferredMessages.length + (streamingContent ? 1 : 0);

  // Auto-scroll: scroll container to bottom when messages change
  useEffect(() => {
    if (containerRef.current && deferredMessages.length < VIRTUALIZE_THRESHOLD) {
      const el = containerRef.current;
      el.scrollTop = el.scrollHeight;
    }
  }, [deferredMessages, streamingContent]);

  if (deferredMessages.length === 0 && messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center text-gray-500">
          <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-medium mb-2">AI와 대화를 시작하세요</h3>
          <p className="text-sm">
            질문하면 자동으로 최적의 AI가 답변합니다
          </p>
        </div>
      </div>
    );
  }

  // For small message counts, render directly without virtualization overhead
  if (deferredMessages.length < VIRTUALIZE_THRESHOLD) {
    return (
      <div className="flex-1 overflow-y-auto py-4" style={isStale ? { opacity: 0.92 } : undefined} ref={containerRef}>
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          {deferredMessages.map((message) => (
            <VirtualMessageRow key={message.id} message={message} />
          ))}
          {streamingContent && (
            <div className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 bg-card rounded-lg p-4">
                <p className="text-foreground whitespace-pre-wrap">{streamingContent}</p>
                <span className="inline-block w-2 h-4 bg-blue-500 animate-pulse ml-1" />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1" style={isStale ? { opacity: 0.92 } : undefined} ref={containerRef}>
      <List
        defaultHeight={listHeight}
        rowCount={rowCount}
        rowHeight={MESSAGE_ROW_HEIGHT}
        overscanCount={5}
        rowComponent={MessageRow}
        rowProps={{ messages: deferredMessages, streamingContent }}
      />
    </div>
  );
}

/** Group Message Card - For multi-AI responses */
function GroupMessageCard({ message }: { message: UnifiedMessage }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const tasks = message.taskResults || [];
  const completedCount = tasks.filter(t => t.status === 'completed').length;
  const isParallel = message.groupType === 'parallel';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-4"
    >
      {/* Group Header */}
      <div className="flex items-center justify-between px-2 py-2 mb-2">
        <div className="flex items-center gap-3">
          {/* Type indicator */}
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs ${
            isParallel
              ? 'bg-purple-900/30 text-purple-400 border border-purple-500/30'
              : 'bg-blue-900/30 text-blue-400 border border-blue-500/30'
          }`}>
            <Zap className="w-3 h-3" />
            {isParallel ? '병렬 처리' : '순차 처리'}
          </div>

          {/* Progress */}
          <span className="text-xs text-gray-500">
            {completedCount}/{tasks.length} 완료
            {message.latency && ` • ${(message.latency / 1000).toFixed(1)}s`}
          </span>

          {/* Supervisor badge */}
          {message.supervisorAI && (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600/20 text-amber-400 text-xs border border-amber-500/30">
              <Crown className="w-3 h-3" />
              {message.supervisorAI} 지휘
            </span>
          )}
        </div>

        {/* Collapse/Expand */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 hover:bg-gray-700 rounded transition-colors"
        >
          {isCollapsed ? (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          )}
        </button>
      </div>

      {/* Task Cards */}
      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className={isParallel ? 'grid grid-cols-1 md:grid-cols-2 gap-3' : 'space-y-3'}
          >
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                isSupervisor={task.ai === message.supervisorAI}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed Summary */}
      {isCollapsed && (
        <div className="px-4 py-3 bg-card/30 rounded-lg text-sm text-gray-400">
          {tasks.length}개 AI 응답 •{' '}
          {completedCount === tasks.length ? (
            <span className="text-green-400">모두 완료</span>
          ) : tasks.some(t => t.status === 'error') ? (
            <span className="text-red-400">일부 오류</span>
          ) : (
            <span className="text-blue-400">처리 중...</span>
          )}
        </div>
      )}
    </motion.div>
  );
}

/** Single Task Card within a Group */
function TaskCard({ task, isSupervisor }: { task: AITaskResult; isSupervisor: boolean }) {
  const [isCardCollapsed, setIsCardCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);

  const isLongContent = task.content.length > 500;
  const COLLAPSE_THRESHOLD = 300;
  const displayedContent = isCardCollapsed && isLongContent
    ? task.content.slice(0, COLLAPSE_THRESHOLD) + '...'
    : task.content;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(task.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  };

  const handleFeedback = async (type: 'like' | 'dislike') => {
    const newFeedback = feedback === type ? null : type;
    setFeedback(newFeedback);
    try {
      await fetch('/api/chat/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: task.id, feedback: newFeedback }),
      });
    } catch (error) {
      // [REMOVED] console.error('Failed to save feedback:', error);
    }
  };

  const capabilities = AI_CAPABILITIES[task.ai];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-lg border ${
        isSupervisor
          ? 'bg-amber-900/20 border-amber-500/30'
          : task.status === 'error'
          ? 'bg-red-900/20 border-red-500/30'
          : 'bg-card/50 border-border'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/50">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center ${
            isSupervisor ? 'bg-amber-500' : 'bg-blue-600'
          }`}>
            {isSupervisor ? (
              <Crown className="w-4 h-4 text-white" />
            ) : (
              <Bot className="w-4 h-4 text-white" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`font-medium text-sm ${isSupervisor ? 'text-amber-300' : 'text-white'}`}>
                {task.ai}
              </span>
              {isSupervisor && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-amber-600/30 text-amber-400">지휘자</span>
              )}
            </div>
            {task.taskName && <span className="text-xs text-gray-500">{task.taskName}</span>}
          </div>
        </div>

        {/* Status */}
        <div className="flex items-center gap-2 text-xs">
          {task.status === 'streaming' && (
            <span className="flex items-center gap-1 text-blue-400">
              <Loader2 className="w-3 h-3 animate-spin" /> 응답 중...
            </span>
          )}
          {task.status === 'completed' && task.latency && (
            <span className="flex items-center gap-1 text-green-400">
              <Check className="w-3 h-3" /> {(task.latency / 1000).toFixed(1)}s
            </span>
          )}
          {task.status === 'error' && (
            <span className="flex items-center gap-1 text-red-400">
              <AlertCircle className="w-3 h-3" /> 실패
            </span>
          )}
          {task.status === 'pending' && (
            <span className="flex items-center gap-1 text-gray-500">
              <Loader2 className="w-3 h-3" /> 대기
            </span>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="px-4 py-3">
        {task.status === 'streaming' && task.streamingContent ? (
          <>
            <p className="text-foreground whitespace-pre-wrap text-sm">{task.streamingContent}</p>
            <span className="inline-block w-2 h-4 bg-blue-500 animate-pulse ml-1" />
          </>
        ) : (
          <>
            <p className="text-foreground whitespace-pre-wrap text-sm">{displayedContent}</p>
            {isLongContent && (
              <button
                onClick={() => setIsCardCollapsed(!isCardCollapsed)}
                className="mt-2 flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
              >
                {isCardCollapsed ? (
                  <><ChevronDown className="w-3 h-3" /> 더 보기 ({task.content.length}자)</>
                ) : (
                  <><ChevronUp className="w-3 h-3" /> 접기</>
                )}
              </button>
            )}
          </>
        )}

        {task.error && (
          <div className="mt-2 p-2 rounded bg-red-900/30 text-red-400 text-xs">{task.error}</div>
        )}

        {/* Tool capabilities */}
        {capabilities && (
          <div className="flex items-center gap-2 mt-3 text-xs text-gray-500">
            {capabilities.canExecuteCLI && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <Terminal className="w-3 h-3" /> CLI
              </span>
            )}
            {capabilities.canReadFiles && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <FileCode className="w-3 h-3" /> 파일
              </span>
            )}
            {capabilities.canUseMCP && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <Wrench className="w-3 h-3" /> MCP
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer */}
      {task.status === 'completed' && (
        <div className="flex items-center gap-1 px-4 py-2 border-t border-border/50">
          <button onClick={handleCopy} className="p-1.5 hover:bg-gray-700 rounded transition-colors" title="복사">
            {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-gray-400" />}
          </button>
          <button
            onClick={() => handleFeedback('like')}
            className={`p-1.5 rounded transition-colors ${feedback === 'like' ? 'bg-green-900/50 text-green-400' : 'hover:bg-gray-700 text-gray-400'}`}
            title="좋아요"
          >
            <ThumbsUp className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleFeedback('dislike')}
            className={`p-1.5 rounded transition-colors ${feedback === 'dislike' ? 'bg-red-900/50 text-red-400' : 'hover:bg-gray-700 text-gray-400'}`}
            title="싫어요"
          >
            <ThumbsDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </motion.div>
  );
}

/** Message Bubble with collapsible content */
function MessageBubble({ message }: { message: UnifiedMessage }) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Auto-collapse long messages (> 500 chars)
  const isLongMessage = message.content.length > 500;
  const COLLAPSE_THRESHOLD = 300;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  };

  const handleFeedback = async (type: 'like' | 'dislike') => {
    const newFeedback = feedback === type ? null : type;
    setFeedback(newFeedback);
    try {
      await fetch('/api/chat/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: message.id, feedback: newFeedback }),
      });
    } catch (error) {
      // [REMOVED] console.error('Failed to save feedback:', error);
    }
  };

  // Get displayed content (collapsed or full)
  const displayedContent = isCollapsed && isLongMessage
    ? message.content.slice(0, COLLAPSE_THRESHOLD) + '...'
    : message.content;

  // Check if this AI is the supervisor
  const isSupervisor = message.aiSource && AI_INTELLIGENCE_RANKING[message.aiSource as AIProvider] >= 95;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {/* Avatar */}
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 relative ${
          isUser ? 'bg-gray-600' : isSupervisor ? 'bg-amber-500' : 'bg-blue-600'
        }`}
      >
        {isUser ? (
          <span className="text-sm font-medium text-white">U</span>
        ) : isSupervisor ? (
          <Crown className="w-5 h-5 text-white" />
        ) : (
          <Bot className="w-5 h-5 text-white" />
        )}
        {/* Supervisor badge */}
        {isSupervisor && (
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-amber-400 rounded-full flex items-center justify-center">
            <Brain className="w-2.5 h-2.5 text-amber-900" />
          </div>
        )}
      </div>

      {/* Content */}
      <div
        className={`flex-1 max-w-[80%] rounded-lg p-4 ${
          isUser
            ? 'bg-blue-600 text-white ml-auto'
            : isSupervisor
            ? 'bg-amber-900/30 text-foreground border border-amber-500/30'
            : 'bg-card text-foreground'
        }`}
      >
        {/* AI Source Badge */}
        {!isUser && message.aiSource && (
          <div className="flex items-center gap-2 mb-2 text-xs text-gray-400">
            <span className={`px-2 py-0.5 rounded ${isSupervisor ? 'bg-amber-600/30 text-amber-300' : 'bg-gray-700'}`}>
              {isSupervisor && <Crown className="w-3 h-3 inline mr-1" />}
              {message.aiSource}
              {isSupervisor && ' (지휘자)'}
            </span>
            {message.contributingAIs && message.contributingAIs.length > 1 && (
              <span>+ {message.contributingAIs.length - 1} more</span>
            )}
            {message.latency && (
              <span>{(message.latency / 1000).toFixed(1)}s</span>
            )}
          </div>
        )}

        {/* Message Content (collapsible) */}
        <div className="relative">
          <p className="whitespace-pre-wrap">{displayedContent}</p>

          {/* Collapse/Expand button for long messages */}
          {isLongMessage && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="mt-2 flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              {isCollapsed ? (
                <>
                  <ChevronDown className="w-3 h-3" />
                  더 보기 ({message.content.length} 자)
                </>
              ) : (
                <>
                  <ChevronUp className="w-3 h-3" />
                  접기
                </>
              )}
            </button>
          )}
        </div>

        {/* Tool Usage Indicators */}
        {message.aiSource && AI_CAPABILITIES[message.aiSource as AIProvider]?.canUseTools && (
          <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
            {AI_CAPABILITIES[message.aiSource as AIProvider]?.canExecuteCLI && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <Terminal className="w-3 h-3" /> CLI
              </span>
            )}
            {AI_CAPABILITIES[message.aiSource as AIProvider]?.canReadFiles && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <FileCode className="w-3 h-3" /> 파일
              </span>
            )}
            {AI_CAPABILITIES[message.aiSource as AIProvider]?.canUseMCP && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700/50 rounded">
                <Wrench className="w-3 h-3" /> MCP
              </span>
            )}
          </div>
        )}

        {/* Error */}
        {message.isError && message.errorMessage && (
          <div className="mt-2 p-2 bg-red-900/30 rounded text-red-400 text-sm">
            {message.errorMessage}
          </div>
        )}

        {/* Votes */}
        {message.votes && message.votes.length > 0 && (
          <div className="mt-2 pt-2 border-t border-border">
            <div className="text-xs text-gray-400 mb-1">투표 결과:</div>
            <div className="flex flex-wrap gap-1">
              {message.votes.map((vote, i) => (
                <span
                  key={i}
                  className={`px-2 py-0.5 rounded text-xs ${
                    vote.vote === 'approve'
                      ? 'bg-green-900/50 text-green-400'
                      : 'bg-red-900/50 text-red-400'
                  }`}
                >
                  {vote.aiId}: {vote.vote === 'approve' ? '찬성' : '반대'}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Action Buttons - Copy, Like, Dislike, Collapse */}
        {!isUser && (
          <div className="flex items-center gap-1 mt-3 pt-2 border-t border-border">
            <button
              onClick={handleCopy}
              className="p-1.5 hover:bg-gray-700 rounded transition-colors"
              title="복사"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-400" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
            <button
              onClick={() => handleFeedback('like')}
              className={`p-1.5 rounded transition-colors ${
                feedback === 'like'
                  ? 'bg-green-900/50 text-green-400'
                  : 'hover:bg-gray-700 text-gray-400'
              }`}
              title="좋아요"
            >
              <ThumbsUp className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleFeedback('dislike')}
              className={`p-1.5 rounded transition-colors ${
                feedback === 'dislike'
                  ? 'bg-red-900/50 text-red-400'
                  : 'hover:bg-gray-700 text-gray-400'
              }`}
              title="싫어요"
            >
              <ThumbsDown className="w-4 h-4" />
            </button>

            {/* Collapse toggle for long messages */}
            {isLongMessage && (
              <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-1.5 hover:bg-gray-700 rounded transition-colors ml-auto"
                title={isCollapsed ? '펼치기' : '접기'}
              >
                {isCollapsed ? (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

/** Smart Input Area */
function SmartInputArea() {
  const {
    inputValue,
    setInputValue,
    addMessage,
    activeSessionId,
    createSession,
    setIsProcessing,
    setOrchestrationPhase,
    setOrchestrationMode,
    setActiveAIs,
    isProcessing,
    setStreamingContent,
  } = useUnifiedChatStore();

  const { execute } = useUnifiedChatEngine();
  const { classify, lastClassification } = useAutoOrchestrator();
  const { availableAIs, getRateLimitMap, getEnabledProviders } = useCentralRateLimits();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [useStreaming, setUseStreaming] = useState(true);
  const [realtimeSkillNeeded, setRealtimeSkillNeeded] = useState<string | null>(null);

  // Defer classification so typing remains responsive
  const deferredInputValue = useDeferredValue(inputValue);

  // Live intent classification uses deferred value to avoid blocking keystrokes
  useEffect(() => {
    if (deferredInputValue.trim().length > 5) {
      classify(deferredInputValue);
      // Check if realtime info is needed
      const skill = detectRealtimeInfoNeed(deferredInputValue);
      setRealtimeSkillNeeded(skill);
    } else {
      setRealtimeSkillNeeded(null);
    }
  }, [deferredInputValue, classify]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [inputValue]);

  // Generate system context for API calls
  const getSystemContext = useCallback(() => {
    return generateSystemContext({
      includeAIInfo: true,
      includeModes: true,
      includeCommands: true,
      includeRealtimeSkills: true,
      currentTime: true,
    });
  }, []);

  // SSE Streaming function
  const sendWithStreaming = useCallback(async (
    message: string,
    ai: string,
    sessionId: string,
    needsRealtimeInfo: string | null = null
  ): Promise<{ content: string; latency: number }> => {
    return new Promise((resolve, reject) => {
      setStreamingContent('');
      setOrchestrationPhase('collecting');

      const startTime = Date.now();
      let fullContent = '';

      // Include system context and realtime info flag
      const systemContext = getSystemContext();
      const requestBody: Record<string, unknown> = {
        workspace: sessionId,
        message,
        ai,
        systemContext: DEFAULT_SYSTEM_PROMPT,
        ncoContext: systemContext,
      };

      // Add realtime skill trigger if needed
      if (needsRealtimeInfo && needsRealtimeInfo !== 'web-search-recommended') {
        requestBody.triggerSkill = needsRealtimeInfo;
      }
      if (needsRealtimeInfo === 'web-search-recommended') {
        requestBody.requireLatestInfo = true;
      }

      fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      }).then(response => {
        if (!response.ok) throw new Error('Stream request failed');
        if (!response.body) throw new Error('No response body');

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        const processStream = async () => {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');

            for (const line of lines) {
              if (line.startsWith('data:')) {
                try {
                  const data = JSON.parse(line.slice(5).trim());
                  if (data.content) {
                    fullContent = data.content;
                    setStreamingContent(fullContent);
                  }
                  if (data.done) {
                    setStreamingContent('');
                    resolve({
                      content: fullContent,
                      latency: Date.now() - startTime,
                    });
                    return;
                  }
                } catch {
                  // Ignore parse errors for incomplete chunks
                }
              }
            }
          }
          // Stream ended without done signal
          setStreamingContent('');
          resolve({
            content: fullContent,
            latency: Date.now() - startTime,
          });
        };

        processStream().catch(reject);
      }).catch(err => {
        setStreamingContent('');
        reject(err);
      });
    });
  }, [setStreamingContent, setOrchestrationPhase]);

  const handleSubmit = useCallback(async () => {
    if (!inputValue.trim() || isProcessing) return;

    const content = inputValue.trim();
    setInputValue('');

    // Ensure we have a session
    let sessionId = activeSessionId;
    if (!sessionId) {
      sessionId = createSession();
    }

    // /nco-commander: 인자 없으면 계층 구조 표시, 있으면 커맨더 모드(토론)로 진행
    const commanderMatch = content.match(/^\/nco-commander(?:\s+(.+))?$/);
    if (commanderMatch) {
      const task = commanderMatch[1]?.trim();
      if (!task) {
        addMessage({
          id: `${Date.now()}-user`,
          sessionId,
          role: 'user',
          content,
          timestamp: Date.now(),
        });
        addMessage({
          id: `${Date.now()}-commander`,
          sessionId,
          role: 'assistant',
          content: getCommanderHierarchyText(),
          timestamp: Date.now(),
        });
        return;
      }
      addMessage({
        id: `${Date.now()}-user`,
        sessionId,
        role: 'user',
        content,
        timestamp: Date.now(),
      });
      setIsProcessing(true);
      try {
        const result = await execute(task, sessionId, {
          onProgress: (phase) => setOrchestrationPhase(phase),
        });
        setOrchestrationMode(result.mode);
        setActiveAIs(result.responses.map(r => r.ai));
        const responseMessages = resultToMessages(result, sessionId);
        responseMessages.forEach(msg => addMessage(msg));
      } catch (error) {
        const errMsg: UnifiedMessage = {
          id: `${Date.now()}-error`,
          sessionId,
          role: 'assistant',
          content: '오류가 발생했습니다. 다시 시도해주세요.',
          timestamp: Date.now(),
          isError: true,
          errorMessage: error instanceof Error ? error.message : String(error),
        };
        addMessage(errMsg);
      } finally {
        setIsProcessing(false);
        setOrchestrationPhase('idle');
      }
      return;
    }

    // /nco-parallel: 여러 AI에 병렬 전송 (기본: gemini, claude-code, cursor-agent)
    const parallelMatch = content.match(/^\/nco-parallel\s*(.*)$/s);
    if (parallelMatch) {
      const message = parallelMatch[1]?.trim() ?? '';
      addMessage({
        id: `${Date.now()}-user`,
        sessionId,
        role: 'user',
        content,
        timestamp: Date.now(),
      });
      if (!message) {
        addMessage({
          id: `${Date.now()}-parallel-usage`,
          sessionId,
          role: 'assistant',
          content: '**/nco-parallel 사용법**\n\n`/nco-parallel "메시지"` — 여러 AI가 동시에 같은 질문에 답변합니다.\n\n예: `/nco-parallel "이 함수의 시간 복잡도를 분석해줘"`\n\n기본 AI: gemini, claude-code, cursor-agent',
          timestamp: Date.now(),
        });
        return;
      }
      const defaultParallelAIs: AIProvider[] = ['gemini', 'claude-code', 'cursor-agent'];
      setIsProcessing(true);
      try {
        const result = await execute(message, sessionId, {
          forceMode: 'parallel',
          forceAIs: defaultParallelAIs,
          onProgress: (phase) => setOrchestrationPhase(phase),
        });
        setOrchestrationMode(result.mode);
        setActiveAIs(result.responses.map(r => r.ai));
        const responseMessages = resultToMessages(result, sessionId);
        responseMessages.forEach(msg => addMessage(msg));
      } catch (error) {
        addMessage({
          id: `${Date.now()}-error`,
          sessionId,
          role: 'assistant',
          content: '오류가 발생했습니다. 다시 시도해주세요.',
          timestamp: Date.now(),
          isError: true,
          errorMessage: error instanceof Error ? error.message : String(error),
        });
      } finally {
        setIsProcessing(false);
        setOrchestrationPhase('idle');
      }
      return;
    }

    // Add user message
    const userMessage: UnifiedMessage = {
      id: `${Date.now()}-user`,
      sessionId,
      role: 'user',
      content,
      timestamp: Date.now(),
    };
    addMessage(userMessage);

    // Execute with engine
    setIsProcessing(true);

    try {
      // Use streaming for individual mode
      if (useStreaming && availableAIs.length > 0) {
        const selectedAI = availableAIs[0];
        setOrchestrationMode('individual');
        setActiveAIs([selectedAI]);

        const { content: responseContent, latency } = await sendWithStreaming(
          content,
          selectedAI,
          sessionId,
          realtimeSkillNeeded  // Pass realtime info requirement
        );

        const responseMessage: UnifiedMessage = {
          id: `${Date.now()}-response`,
          sessionId,
          role: 'assistant',
          content: responseContent,
          timestamp: Date.now(),
          aiSource: selectedAI,
          latency,
        };
        addMessage(responseMessage);
      } else {
        // Fallback to standard execution
        const result = await execute(content, sessionId, {
          onProgress: (phase) => {
            setOrchestrationPhase(phase);
          },
        });

        // Update mode and AIs
        setOrchestrationMode(result.mode);
        setActiveAIs(result.responses.map(r => r.ai));

        // Add response messages
        const responseMessages = resultToMessages(result, sessionId);
        responseMessages.forEach(msg => addMessage(msg));
      }
    } catch (error) {
      const errorMessage: UnifiedMessage = {
        id: `${Date.now()}-error`,
        sessionId,
        role: 'assistant',
        content: '오류가 발생했습니다. 다시 시도해주세요.',
        timestamp: Date.now(),
        isError: true,
        errorMessage: error instanceof Error ? error.message : String(error),
      };
      addMessage(errorMessage);
    } finally {
      setIsProcessing(false);
      setOrchestrationPhase('idle');
    }
  }, [
    inputValue,
    isProcessing,
    activeSessionId,
    createSession,
    addMessage,
    setInputValue,
    setIsProcessing,
    setOrchestrationPhase,
    setOrchestrationMode,
    setActiveAIs,
    execute,
    useStreaming,
    availableAIs,
    sendWithStreaming,
    realtimeSkillNeeded,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="border-t border-gray-800 bg-background/50 p-4">
      <div className="max-w-3xl mx-auto">
        {/* Intent Badge + Realtime Info Detection */}
        {(lastClassification || realtimeSkillNeeded) && inputValue.trim().length > 5 && (
          <div className="mb-2 flex items-center gap-2 text-xs text-gray-400 flex-wrap">
            {lastClassification && (
              <>
                <span className="px-2 py-0.5 rounded bg-card">
                  {getIntentDisplayName(lastClassification.intent)}
                </span>
                {lastClassification.complexity !== 'moderate' && (
                  <span className={`px-2 py-0.5 rounded ${
                    lastClassification.complexity === 'simple' ? 'bg-green-900/50 text-green-400' :
                    lastClassification.complexity === 'complex' ? 'bg-orange-900/50 text-orange-400' :
                    'bg-red-900/50 text-red-400'
                  }`}>
                    {lastClassification.complexity}
                  </span>
                )}
              </>
            )}
            {/* Realtime skill indicator */}
            {realtimeSkillNeeded && (
              <span className="px-2 py-0.5 rounded bg-purple-900/50 text-purple-400 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                {realtimeSkillNeeded === 'web-search-recommended'
                  ? '최신 정보 추천'
                  : `스킬: ${realtimeSkillNeeded}`}
              </span>
            )}
          </div>
        )}

        {/* Input */}
        <div className="relative flex items-end gap-2 bg-card rounded-lg p-2">
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="메시지를 입력하세요... (Shift+Enter로 줄바꿈)"
            className="flex-1 bg-transparent resize-none outline-none text-white placeholder-gray-500 px-2 py-1 max-h-[200px]"
            rows={1}
            disabled={isProcessing}
          />

          <button
            onClick={handleSubmit}
            disabled={!inputValue.trim() || isProcessing}
            className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessing ? (
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            ) : (
              <Send className="w-5 h-5 text-white" />
            )}
          </button>
        </div>

        {/* Streaming toggle and AI indicator */}
        <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
          <button
            onClick={() => setUseStreaming(!useStreaming)}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
              useStreaming
                ? 'bg-blue-600/20 text-blue-400'
                : 'hover:bg-gray-700 text-gray-500'
            }`}
            title={useStreaming ? '스트리밍 모드 (실시간 응답)' : '일반 모드'}
          >
            <Zap className={`w-3 h-3 ${useStreaming ? 'animate-pulse' : ''}`} />
            {useStreaming ? '스트리밍 ON' : '스트리밍 OFF'}
          </button>
          <span>{availableAIs.length}개 AI 사용 가능</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

function UnifiedAgentChatInner() {
  const { isSidebarOpen, toggleSidebar } = useUnifiedChatStore();
  const { updateRateLimits, updateEnabledProviders } = useUnifiedChatEngine();
  const rateLimits = useCentralRateLimits();

  // Sync rate limits to engine
  useEffect(() => {
    updateRateLimits(rateLimits.getRateLimitMap());
    updateEnabledProviders(rateLimits.getEnabledProviders());
  }, [rateLimits, updateRateLimits, updateEnabledProviders]);

  return (
    <div className="flex h-full bg-gray-950 text-white">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <SessionSidebar />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-gray-800">
          <button
            onClick={toggleSidebar}
            className="p-2 rounded-lg hover:bg-card transition-colors"
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="w-5 h-5 text-gray-400" />
            ) : (
              <PanelLeft className="w-5 h-5 text-gray-400" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <h1 className="font-semibold">NCO Agent</h1>
          </div>
        </header>

        {/* Status Bar */}
        <OrchestrationStatusBar />

        {/* Messages */}
        <MessageList />

        {/* Input */}
        <SmartInputArea />
      </div>
    </div>
  );
}

// Wrap with provider
export function UnifiedAgentChat() {
  return (
    <UnifiedChatProvider>
      <UnifiedAgentChatInner />
    </UnifiedChatProvider>
  );
}

export default UnifiedAgentChat;

// ============================================================================
// Utility Functions
// ============================================================================

function groupSessionsByDate(sessions: Array<{ id: string; title: string; createdAt: number }>) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const lastWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

  const groups: Record<string, typeof sessions> = {
    'Today': [],
    'Yesterday': [],
    'This Week': [],
    'Older': [],
  };

  sessions.forEach(session => {
    const date = new Date(session.createdAt);
    if (date >= today) {
      groups['Today'].push(session);
    } else if (date >= yesterday) {
      groups['Yesterday'].push(session);
    } else if (date >= lastWeek) {
      groups['This Week'].push(session);
    } else {
      groups['Older'].push(session);
    }
  });

  // Remove empty groups
  Object.keys(groups).forEach(key => {
    if (groups[key].length === 0) {
      delete groups[key];
    }
  });

  return groups;
}
