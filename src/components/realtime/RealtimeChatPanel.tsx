import { AlertCircle, Bot, Check, CheckCircle, ChevronDown, ChevronUp, Clock, Component, Copy, Crown, Eye, EyeOff, GitBranch, History, Loader2, MessageSquare, Play, RotateCcw, Scroll, Send, Settings, Sparkles, Target, Trash2, User, Users, X, Zap, ArrowDown } from 'lucide-react';

/**
 * RealtimeChatPanel - NCO Chat with Real-time SSE Streaming
 *
 * CLI NCO AI와 100% 동일한 기능을 제공:
 * - 7가지 채팅 모드 (개별, 병렬, 토론, 합의, 위임, 에이전트, 통합)
 * - 실시간 SSE 스트리밍 응답
 * - AI 선택 + Rate Limit 표시
 * - 감독 모드 (Supervisor)
 * - 컨텍스트 ON/OFF
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { AIProvider } from '@/types/ai-provider';
import { ALL_AI_PROVIDERS } from '@/types/ai-provider';
import { AI_DISPLAY_NAMES } from '@/lib/constants';
import type { ActionPlan } from '@/types/realtime-discussion';

import { wsLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent' | 'unified';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'conclusion';
  content: string;
  ai?: AIProvider;
  timestamp: number;
  mode?: ChatMode;
  isStreaming?: boolean;
  round?: number;
  isConclusion?: boolean;
  commanderName?: string;
}

interface ChatSession {
  id: string;
  title: string;
  workspaceId: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  lastMessage: string | null;
  metadata?: {
    mode?: string;
  };
}

interface AIStatus {
  provider: AIProvider;
  isAvailable: boolean;
  isRateLimited: boolean;
  cooldownSeconds?: number;
  lastUsed?: number;
}

interface SSEMessage {
  sessionId: string;
  messageId?: string;
  ai?: string;
  content?: string;
  chunk?: string;
  accumulated?: string;
  isComplete?: boolean;
  round?: number;
  type?: 'message' | 'thinking' | 'conclusion';
}

// ============================================================================
// Constants
// ============================================================================

const CHAT_MODES: Array<{
  id: ChatMode;
  name: string;
  icon: React.ReactNode;
  description: string;
  minAIs: number;
  maxAIs: number;
}> = [
  { id: 'individual', name: '개별', icon: <User className="w-4 h-4" />, description: '1:1 AI 채팅', minAIs: 1, maxAIs: 1 },
  { id: 'parallel', name: '병렬', icon: <Zap className="w-4 h-4" />, description: '다중 AI 동시', minAIs: 2, maxAIs: 6 },
  { id: 'discussion', name: '토론', icon: <MessageSquare className="w-4 h-4" />, description: 'AI 라운드 토론', minAIs: 2, maxAIs: 8 },
  { id: 'consensus', name: '합의', icon: <Target className="w-4 h-4" />, description: 'AI 투표 합의', minAIs: 3, maxAIs: 6 },
  { id: 'delegation', name: '위임', icon: <GitBranch className="w-4 h-4" />, description: '자동 분배', minAIs: 2, maxAIs: 6 },
  { id: 'agent', name: '에이전트', icon: <Bot className="w-4 h-4" />, description: '자율 코드 에이전트', minAIs: 1, maxAIs: 1 },
  { id: 'unified', name: '통합', icon: <Sparkles className="w-4 h-4" />, description: '자동 모드 감지', minAIs: 1, maxAIs: 9 },
];

const AI_COLORS: Record<AIProvider, { bg: string; border: string; text: string }> = {
  'gemini': { bg: 'bg-blue-500/20', border: 'border-blue-500', text: 'text-blue-400' },
  'gemini-api': { bg: 'bg-teal-500/20', border: 'border-teal-500', text: 'text-teal-400' },
  'codex': { bg: 'bg-green-500/20', border: 'border-green-500', text: 'text-green-400' },
  'claude-code': { bg: 'bg-purple-500/20', border: 'border-purple-500', text: 'text-purple-400' },
  'copilot': { bg: 'bg-cyan-500/20', border: 'border-cyan-500', text: 'text-cyan-400' },
  'cursor-agent': { bg: 'bg-pink-500/20', border: 'border-pink-500', text: 'text-pink-400' },
  'ollama': { bg: 'bg-amber-500/20', border: 'border-amber-500', text: 'text-amber-400' },
  'aider': { bg: 'bg-orange-500/20', border: 'border-orange-500', text: 'text-orange-400' },
  'opencode': { bg: 'bg-gradient-to-r from-purple-500/20 to-blue-500/20', border: 'border-purple-500', text: 'text-purple-400' },
};

// ============================================================================
// Component
// ============================================================================

interface RealtimeChatPanelProps {
  workspaceId?: string;
  workspaceName?: string;
  onSessionCreated?: (sessionId: string) => void;
  className?: string;
}

export function RealtimeChatPanel({
  workspaceId = 'NCO-Dashboard',
  workspaceName = 'NCO-Dashboard',
  onSessionCreated,
  className = '',
}: RealtimeChatPanelProps) {
  // ============================================================================
  // State
  // ============================================================================

  const [mode, setMode] = useState<ChatMode>('parallel');
  const [selectedAIs, setSelectedAIs] = useState<AIProvider[]>(['gemini', 'gemini-api', 'codex', 'ollama']);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [streamingMessages, setStreamingMessages] = useState<Map<string, string>>(new Map());
  const [currentActionPlan, setCurrentActionPlan] = useState<ActionPlan | null>(null);
  const [aiStatuses, setAIStatuses] = useState<AIStatus[]>([]);

  // Session List
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [showSessionList, setShowSessionList] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // Options
  const [supervisorMode, setSupervisorMode] = useState(false);
  const [contextEnabled, setContextEnabled] = useState(false);
  const [rounds, setRounds] = useState(2);
  const [showSettings, setShowSettings] = useState(false);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isAtBottomRef = useRef(true);
  const isUserScrollingRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);

  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showNewMessageButton, setShowNewMessageButton] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedConclusion, setCopiedConclusion] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  // ============================================================================
  // Effects
  // ============================================================================

  // Handle scroll events - detect user intent
  const handleScroll = useCallback(() => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const atBottom = scrollHeight - scrollTop - clientHeight < 80;
    isAtBottomRef.current = atBottom;
    setIsAtBottom(atBottom);
    if (atBottom) {
      setShowNewMessageButton(false);
      isUserScrollingRef.current = false;
    }
  }, []);

  // Detect user scrolling up (manual scroll)
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.deltaY < 0) {
      // User scrolling up - stop auto-scroll
      isUserScrollingRef.current = true;
    }
  }, []);

  // Explicit scroll to bottom (button click)
  const scrollToBottom = useCallback(() => {
    if (!scrollContainerRef.current) return;
    scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    setShowNewMessageButton(false);
    isUserScrollingRef.current = false;
    isAtBottomRef.current = true;
  }, []);

  // Auto-scroll during streaming - uses rAF to batch and avoid layout thrashing
  useEffect(() => {
    // Skip if user manually scrolled up
    if (isUserScrollingRef.current) {
      if (messages.length > 0 || streamingMessages.size > 0) {
        setShowNewMessageButton(true);
      }
      return;
    }

    if (!isAtBottomRef.current) {
      if (messages.length > 0 || streamingMessages.size > 0) {
        setShowNewMessageButton(true);
      }
      return;
    }

    // Use rAF to coalesce rapid streaming updates into a single scroll
    if (scrollRafRef.current) {
      cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      if (scrollContainerRef.current && isAtBottomRef.current && !isUserScrollingRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
      }
      scrollRafRef.current = null;
    });

    return () => {
      if (scrollRafRef.current) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, [messages, streamingMessages]);

  // Load AI statuses
  useEffect(() => {
    loadAIStatuses();
    const interval = setInterval(loadAIStatuses, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  // Cleanup SSE on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  // ============================================================================
  // Functions
  // ============================================================================

  const loadAIStatuses = useCallback(async () => {
    try {
      const response = await fetch('/api/chat/ais');
      if (response.ok) {
        const data = await response.json();
        const statuses: AIStatus[] = ALL_AI_PROVIDERS.map((provider) => {
          const aiInfo = data.ais?.find((a: { id: string }) => a.id === provider);
          return {
            provider,
            isAvailable: aiInfo?.isEnabled !== false,
            isRateLimited: aiInfo?.isRateLimited || false,
            cooldownSeconds: aiInfo?.cooldownSeconds || 0,
            lastUsed: aiInfo?.lastUsed,
          };
        });
        setAIStatuses(statuses);
      }
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to load AI statuses:', error);
    }
  }, []);

  // Load sessions from API
  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const response = await fetch(`/api/chat/sessions?workspace=${encodeURIComponent(workspaceId)}&limit=50`);
      if (response.ok) {
        const data = await response.json();
        if (data.sessions && Array.isArray(data.sessions)) {
          setSessions(data.sessions);
          wsLogger.info(`[RealtimeChatPanel] Loaded ${data.sessions.length} sessions`);
        }
      }
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to load sessions:', error);
    } finally {
      setLoadingSessions(false);
    }
  }, [workspaceId]);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Load messages for a specific session
  const loadSessionMessages = useCallback(async (sessionId: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/chat/sessions/${encodeURIComponent(sessionId)}`);
      if (response.ok) {
        const data = await response.json();
        if (data.session && data.messages) {
          // Convert messages to our format
          const loadedMessages: ChatMessage[] = data.messages.map((m: {
            id: string;
            role: string;
            content: string;
            ai?: string;
            timestamp: number;
            metadata?: { mode?: string };
          }) => ({
            id: m.id,
            role: m.role as 'user' | 'assistant' | 'system',
            content: m.content,
            ai: m.ai as AIProvider | undefined,
            timestamp: m.timestamp,
            mode: m.metadata?.mode as ChatMode | undefined,
          }));
          setMessages(loadedMessages);
          setCurrentSessionId(sessionId);
          setShowSessionList(false);
          wsLogger.info(`[RealtimeChatPanel] Loaded ${loadedMessages.length} messages for session ${sessionId}`);
        }
      }
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to load session messages:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Delete a session
  const deleteSession = useCallback(async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('이 세션을 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/chat/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          setCurrentSessionId(null);
          setMessages([]);
        }
        wsLogger.info(`[RealtimeChatPanel] Deleted session ${sessionId}`);
      }
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to delete session:', error);
    }
  }, [currentSessionId]);

  // Restart a session - re-run discussion with same topic and AIs
  const restartSession = useCallback(async (session: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('이 세션을 재실행하시겠습니까?\n\n같은 주제와 AI로 새 토론이 시작됩니다.')) return;

    try {
      setIsLoading(true);

      // Load original session to get topic and participants
      const sessionResponse = await fetch(`/api/chat/sessions/${encodeURIComponent(session.id)}`);
      if (!sessionResponse.ok) {
        wsLogger.error('[RealtimeChatPanel] Failed to load session for restart');
        return;
      }

      const sessionData = await sessionResponse.json();
      const originalTopic = sessionData.session?.title || session.title || '재시작된 토론';
      const originalMode = session.metadata?.mode || 'discussion';

      // Determine participants from messages or use default
      const participantSet = new Set<string>();
      if (sessionData.messages) {
        sessionData.messages.forEach((m: { ai?: string }) => {
          if (m.ai) participantSet.add(m.ai);
        });
      }
      const participants = participantSet.size >= 2
        ? Array.from(participantSet)
        : ['gemini', 'gemini-api', 'ollama'];

      // Create new session with same topic
      const endpoint = originalMode === 'parallel'
        ? '/api/realtime/parallel'
        : originalMode === 'consensus'
          ? '/api/realtime/consensus'
          : '/api/realtime/discussion';

      const body: Record<string, unknown> = {
        topic: `[재시작] ${originalTopic}`,
        participants,
        workspaceId,
        workspaceName,
      };

      if (originalMode === 'parallel') {
        body.prompt = originalTopic;
        delete body.topic;
      } else if (originalMode === 'consensus') {
        body.maxRounds = 5;
      } else {
        body.rounds = rounds;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        const data = await response.json();
        const newSessionId = data.session?.id || data.sessionId;

        if (newSessionId) {
          setCurrentSessionId(newSessionId);
          setMessages([]);
          setShowSessionList(false);
          wsLogger.info(`[RealtimeChatPanel] Restarted session: ${session.id} -> ${newSessionId}`);

          // Reload sessions list
          setTimeout(loadSessions, 1000);
        }
      }
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to restart session:', error);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, workspaceName, rounds, loadSessions]);

  const toggleAI = useCallback((ai: AIProvider) => {
    setSelectedAIs((prev) => {
      const modeConfig = CHAT_MODES.find((m) => m.id === mode);
      if (!modeConfig) return prev;

      if (prev.includes(ai)) {
        // Remove AI if above minimum
        if (prev.length > modeConfig.minAIs) {
          return prev.filter((a) => a !== ai);
        }
        return prev;
      } else {
        // Add AI if below maximum
        if (prev.length < modeConfig.maxAIs) {
          return [...prev, ai];
        }
        return prev;
      }
    });
  }, [mode]);

  const connectSSE = useCallback((sessionId: string) => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const eventSource = new EventSource('/api/realtime/stream');
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      wsLogger.info('[RealtimeChatPanel] SSE connected');
    };

    eventSource.addEventListener('message_chunk', (event) => {
      try {
        const data: SSEMessage = JSON.parse(event.data);
        if (data.sessionId === sessionId && data.ai) {
          setStreamingMessages((prev) => {
            const newMap = new Map(prev);
            newMap.set(data.ai!, data.accumulated || '');
            return newMap;
          });
        }
      } catch (error) {
        wsLogger.error('[RealtimeChatPanel] Failed to parse SSE chunk:', error);
      }
    });

    eventSource.addEventListener('message_complete', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.sessionId === sessionId && data.message) {
          const msg = data.message;

          // Handle conclusion messages specially
          if (msg.isConclusion || msg.type === 'conclusion') {
            setMessages((prev) => [
              ...prev,
              {
                id: msg.id,
                role: 'conclusion',
                content: msg.content,
                ai: msg.ai as AIProvider,
                timestamp: msg.timestamp,
                mode,
                isConclusion: true,
                commanderName: msg.commanderName,
              },
            ]);
          } else {
            setMessages((prev) => [
              ...prev,
              {
                id: msg.id,
                role: 'assistant',
                content: msg.content,
                ai: msg.ai as AIProvider,
                timestamp: msg.timestamp,
                mode,
                round: msg.round,
              },
            ]);
          }

          // Clear streaming for this AI
          setStreamingMessages((prev) => {
            const newMap = new Map(prev);
            newMap.delete(msg.ai);
            return newMap;
          });
        }
      } catch (error) {
        wsLogger.error('[RealtimeChatPanel] Failed to parse SSE message:', error);
      }
    });

    eventSource.addEventListener('session_completed', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.sessionId === sessionId) {
          setIsLoading(false);
          setStreamingMessages(new Map());

          // Extract structured action plan (from Data Blindness fix)
          if (data.actionPlan) {
            setCurrentActionPlan(data.actionPlan);
          }

          // Add conclusion message if present and not already added via message_complete
          // Backend uses different field names: commanderConclusion (main) or conclusion (WS pipeline)
          const conclusionText = data.commanderConclusion || data.conclusion;
          const commanderName = data.commander?.name || data.commanderName;
          if (conclusionText && commanderName) {
            setMessages((prev) => {
              // Check if conclusion already exists
              const hasConclusion = prev.some(m => m.isConclusion);
              if (hasConclusion) return prev;

              return [
                ...prev,
                {
                  id: `conclusion_${Date.now()}`,
                  role: 'conclusion' as const,
                  content: conclusionText,
                  timestamp: Date.now(),
                  mode,
                  isConclusion: true,
                  commanderName: commanderName,
                },
              ];
            });
          }
        }
      } catch (error) {
        wsLogger.error('[RealtimeChatPanel] Failed to parse session complete:', error);
      }
    });

    eventSource.addEventListener('session_failed', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.sessionId === sessionId) {
          setIsLoading(false);
          setStreamingMessages(new Map());
          setMessages((prev) => [
            ...prev,
            {
              id: `error_${Date.now()}`,
              role: 'system',
              content: `오류 발생: ${data.error || 'Unknown error'}`,
              timestamp: Date.now(),
              mode,
            },
          ]);
        }
      } catch (error) {
        wsLogger.error('[RealtimeChatPanel] Failed to parse session failed:', error);
      }
    });

    eventSource.onerror = () => {
      wsLogger.error('[RealtimeChatPanel] SSE connection error');
    };
  }, [mode]);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: Date.now(),
      mode,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      // Determine API endpoint based on mode
      let endpoint = '/api/realtime/discussion';
      const body: Record<string, unknown> = {
        topic: input.trim(),
        participants: selectedAIs,
        workspaceId,
        workspaceName,
      };

      switch (mode) {
        case 'individual':
          // For individual mode, use direct chat API
          endpoint = '/api/chat/stream';
          break;
        case 'parallel':
          endpoint = '/api/realtime/parallel';
          body.prompt = input.trim();
          delete body.topic;
          break;
        case 'discussion':
          endpoint = '/api/realtime/discussion';
          body.rounds = rounds;
          break;
        case 'consensus':
          endpoint = '/api/realtime/consensus';
          body.maxRounds = 5;
          break;
        case 'delegation':
          endpoint = '/api/realtime/delegation';
          body.task = input.trim();
          body.delegator = selectedAIs[0] || 'claude-code';
          body.delegates = selectedAIs.slice(1);
          body.criteria = 'best_quality';
          delete body.topic;
          break;
        case 'agent':
          // Agent mode - use individual with claude-code
          endpoint = '/api/chat/stream';
          break;
        case 'unified':
          // Auto-detect mode - default to parallel for multiple AIs
          if (selectedAIs.length === 1) {
            endpoint = '/api/chat/stream';
          } else {
            endpoint = '/api/realtime/parallel';
            body.prompt = input.trim();
            delete body.topic;
          }
          break;
      }

      // Handle individual/agent modes with streaming
      if (mode === 'individual' || mode === 'agent' || (mode === 'unified' && selectedAIs.length === 1)) {
        const ai = mode === 'agent' ? 'claude-code' : selectedAIs[0];
        const response = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace: workspaceId,
            message: input.trim(),
            ai,
            metadata: {
              sessionId: currentSessionId || undefined,
              mode,
            },
          }),
        });

        if (!response.ok) throw new Error('Stream request failed');

        const reader = response.body?.getReader();
        if (!reader) throw new Error('No reader available');

        const decoder = new TextDecoder();
        let accumulated = '';
        const msgId = `assistant_${Date.now()}`;
        let receivedSessionId: string | null = null;

        setStreamingMessages((prev) => {
          const newMap = new Map(prev);
          newMap.set(ai, '');
          return newMap;
        });

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.token) {
                  accumulated += data.token;
                  setStreamingMessages((prev) => {
                    const newMap = new Map(prev);
                    newMap.set(ai, accumulated);
                    return newMap;
                  });
                }
                // Capture session ID from start or done event
                if (data.sessionId) {
                  receivedSessionId = data.sessionId;
                }
              } catch {
                // Ignore parse errors for partial data
              }
            }
          }
        }

        // Set session ID if we received one
        if (receivedSessionId && !currentSessionId) {
          setCurrentSessionId(receivedSessionId);
          onSessionCreated?.(receivedSessionId);
          wsLogger.info(`[RealtimeChatPanel] Session created: ${receivedSessionId}`);
        }

        // Finalize message
        setMessages((prev) => [
          ...prev,
          {
            id: msgId,
            role: 'assistant',
            content: accumulated,
            ai,
            timestamp: Date.now(),
            mode,
          },
        ]);
        setStreamingMessages(new Map());
        setIsLoading(false);
        return;
      }

      // Multi-AI modes - use realtime endpoints
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) throw new Error('Request failed');

      const data = await response.json();
      const sessionId = data.session?.id;

      if (sessionId) {
        setCurrentSessionId(sessionId);
        connectSSE(sessionId);
        onSessionCreated?.(sessionId);
      }
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Send error:', error);
      setIsLoading(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `error_${Date.now()}`,
          role: 'system',
          content: `오류: ${error instanceof Error ? error.message : 'Unknown error'}`,
          timestamp: Date.now(),
        },
      ]);
    }
  }, [input, isLoading, mode, selectedAIs, workspaceId, workspaceName, rounds, connectSSE, onSessionCreated]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }, [sendMessage]);

  const clearChat = useCallback(() => {
    setMessages([]);
    setStreamingMessages(new Map());
    setCurrentSessionId(null);
  }, []);

  // Copy all conversations to clipboard
  const copyAllMessages = useCallback(async () => {
    if (messages.length === 0) return;

    const formattedMessages = messages.map((msg) => {
      const timestamp = new Date(msg.timestamp).toLocaleString('ko-KR');
      if (msg.role === 'user') {
        return `[${timestamp}] 👤 사용자:\n${msg.content}`;
      } else if (msg.role === 'conclusion' || msg.isConclusion) {
        return `[${timestamp}] 👑 AI 지휘관 최종 결론${msg.commanderName ? ` (${msg.commanderName})` : ''}:\n${msg.content}`;
      } else if (msg.role === 'assistant' && msg.ai) {
        const round = msg.round ? ` (R${msg.round})` : '';
        return `[${timestamp}] 🤖 ${AI_DISPLAY_NAMES[msg.ai]}${round}:\n${msg.content}`;
      } else if (msg.role === 'system') {
        return `[${timestamp}] ⚙️ 시스템:\n${msg.content}`;
      }
      return `[${timestamp}] ${msg.content}`;
    }).join('\n\n---\n\n');

    const header = `# NCO AI 대화 기록\n\n모드: ${mode}\n참여 AI: ${selectedAIs.map(ai => AI_DISPLAY_NAMES[ai]).join(', ')}\n총 메시지: ${messages.length}개\n내보내기 시간: ${new Date().toLocaleString('ko-KR')}\n\n---\n\n`;

    try {
      await navigator.clipboard.writeText(header + formattedMessages);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to copy all messages:', error);
    }
  }, [messages, mode, selectedAIs]);

  // Copy conclusion to clipboard
  const copyConclusionContent = useCallback(async (content: string, commanderName?: string) => {
    const header = `# AI 지휘관 최종 결론${commanderName ? ` (${commanderName})` : ''}\n\n`;
    const footer = `\n\n---\n생성 시간: ${new Date().toLocaleString('ko-KR')}`;

    try {
      await navigator.clipboard.writeText(header + content + footer);
      setCopiedConclusion(true);
      setTimeout(() => setCopiedConclusion(false), 2000);
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to copy conclusion:', error);
    }
  }, []);

  // Copy single message to clipboard
  const copySingleMessage = useCallback(async (msg: ChatMessage) => {
    const timestamp = new Date(msg.timestamp).toLocaleString('ko-KR');
    let text = '';

    if (msg.role === 'user') {
      text = `[${timestamp}] 사용자:\n${msg.content}`;
    } else if (msg.ai) {
      const round = msg.round ? ` (R${msg.round})` : '';
      text = `[${timestamp}] ${AI_DISPLAY_NAMES[msg.ai]}${round}:\n${msg.content}`;
    } else {
      text = `[${timestamp}] ${msg.content}`;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(msg.id);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (error) {
      wsLogger.error('[RealtimeChatPanel] Failed to copy message:', error);
    }
  }, []);

  // ============================================================================
  // Render
  // ============================================================================

  const modeConfig = CHAT_MODES.find((m) => m.id === mode);
  const availableAIs = aiStatuses.filter((s) => s.isAvailable && !s.isRateLimited);

  return (
    <div className={`flex flex-col h-full bg-background border border-border rounded-lg overflow-hidden ${className}`}>
      {/* Header - Mode Selection */}
      <div className="flex-shrink-0 border-b border-border bg-muted/30">
        <div className="flex items-center gap-1 p-2 overflow-x-auto">
          {CHAT_MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mode === m.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
              title={m.description}
            >
              {m.icon}
              {m.name}
            </button>
          ))}
        </div>

        {/* AI Selection */}
        <div className="px-3 pb-2">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs text-muted-foreground">
              Select AIs ({modeConfig?.minAIs}-{modeConfig?.maxAIs})
            </span>
            <span className="text-xs font-medium text-primary">{selectedAIs.length} selected</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_AI_PROVIDERS.map((ai) => {
              const status = aiStatuses.find((s) => s.provider === ai);
              const isSelected = selectedAIs.includes(ai);
              const isDisabled = status?.isRateLimited || status?.isAvailable === false;
              const colors = AI_COLORS[ai];

              return (
                <button
                  key={ai}
                  onClick={() => !isDisabled && toggleAI(ai)}
                  disabled={isDisabled}
                  className={`relative flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-all border ${
                    isSelected
                      ? `${colors.bg} ${colors.border} ${colors.text}`
                      : isDisabled
                        ? 'bg-muted/50 border-transparent text-muted-foreground/50 cursor-not-allowed'
                        : 'bg-muted/30 border-transparent text-muted-foreground hover:bg-muted'
                  }`}
                  title={
                    isDisabled
                      ? `${AI_DISPLAY_NAMES[ai]} (Rate Limited${status?.cooldownSeconds ? ` - ${status.cooldownSeconds}s` : ''})`
                      : AI_DISPLAY_NAMES[ai]
                  }
                >
                  {isSelected && <Check className="w-3 h-3" />}
                  {AI_DISPLAY_NAMES[ai]}
                  {isDisabled && status?.cooldownSeconds && (
                    <span className="ml-1 text-[10px] text-red-400">{status.cooldownSeconds}s</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Options */}
        <div className="flex items-center gap-3 px-3 pb-2 text-xs">
          <button
            onClick={() => setSupervisorMode(!supervisorMode)}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
              supervisorMode ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Eye className="w-3 h-3" />
            감독 {supervisorMode ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => setContextEnabled(!contextEnabled)}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
              contextEnabled ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {contextEnabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            컨텍스트 {contextEnabled ? 'ON' : 'OFF'}
          </button>
          {(mode === 'discussion') && (
            <div className="flex items-center gap-1">
              <span className="text-muted-foreground">라운드:</span>
              <button
                onClick={() => setRounds((r) => Math.max(1, r - 1))}
                className="p-0.5 hover:bg-muted rounded"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
              <span className="font-medium">{rounds}</span>
              <button
                onClick={() => setRounds((r) => Math.min(5, r + 1))}
                className="p-0.5 hover:bg-muted rounded"
              >
                <ChevronUp className="w-3 h-3" />
              </button>
            </div>
          )}
          <button
            onClick={() => {
              setShowSessionList(!showSessionList);
              if (!showSessionList) loadSessions();
            }}
            className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
              showSessionList ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
            title="세션 목록"
          >
            <History className="w-3 h-3" />
            세션 ({sessions.length})
          </button>
          {messages.length > 0 && (
            <button
              onClick={copyAllMessages}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                copiedAll ? 'bg-green-500/20 text-green-500' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
              title="Copy All Messages"
              aria-label="Copy All"
            >
              {copiedAll ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedAll ? 'Copied!' : 'Copy All'}
            </button>
          )}
          <button
            onClick={clearChat}
            className="ml-auto flex items-center gap-1 px-2 py-1 text-muted-foreground hover:text-foreground rounded transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            초기화
          </button>
        </div>
      </div>

      {/* Session List Panel */}
      <AnimatePresence>
        {showSessionList && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-b border-border bg-muted/20 overflow-hidden"
          >
            <div className="p-3 max-h-60 overflow-y-auto">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium">세션 목록</span>
                <button
                  onClick={() => setShowSessionList(false)}
                  className="p-1 hover:bg-muted rounded"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {loadingSessions ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-4 text-xs text-muted-foreground">
                  저장된 세션이 없습니다
                </div>
              ) : (
                <div className="space-y-1.5">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => loadSessionMessages(session.id)}
                      className={`group flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all ${
                        currentSessionId === session.id
                          ? 'bg-primary/20 border border-primary/40 shadow-sm'
                          : 'hover:bg-muted/60 border border-transparent hover:border-border'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-primary flex-shrink-0" />
                          <span className="text-sm font-medium truncate">
                            {session.title || session.id.slice(0, 8)}
                          </span>
                          {session.metadata?.mode && (
                            <span className="text-[10px] px-2 py-0.5 bg-primary/10 rounded-full text-primary font-medium">
                              {session.metadata.mode}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {new Date(session.updatedAt).toLocaleString('ko-KR', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            • {session.messageCount}개 메시지
                          </span>
                        </div>
                        {session.lastMessage && (
                          <p className="text-xs text-muted-foreground/80 truncate mt-1">
                            {session.lastMessage}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                        {/* Restart Button - Always visible */}
                        <button
                          onClick={(e) => restartSession(session, e)}
                          className="p-1.5 bg-green-500/10 text-green-500 hover:bg-green-500/30 rounded-md transition-all border border-green-500/30"
                          title="이 토론 재실행"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        {/* Delete Button - Always visible */}
                        <button
                          onClick={(e) => deleteSession(session.id, e)}
                          className="p-1.5 bg-destructive/10 text-destructive hover:bg-destructive/30 rounded-md transition-all border border-destructive/30"
                          title="삭제"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        onWheel={handleWheel}
        className="flex-1 overflow-y-auto p-3 space-y-3 relative scroll-stable"
      >
        {messages.length === 0 && streamingMessages.size === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
            <Send className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-sm">{mode === 'parallel' ? '병렬' : mode === 'discussion' ? '토론' : mode} 채팅 대기 중</p>
            <p className="text-xs mt-1">AI를 선택하고 메시지를 전송하세요</p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : msg.role === 'conclusion' || msg.isConclusion ? 'justify-center' : 'justify-start'}`}
          >
            {/* AI Commander Conclusion - Special Styling */}
            {(msg.role === 'conclusion' || msg.isConclusion) ? (
              <div className="w-full max-w-[95%] rounded-xl px-4 py-3 bg-gradient-to-r from-purple-500/20 via-blue-500/20 to-cyan-500/20 border-2 border-purple-500/50 shadow-lg">
                <div className="flex items-center gap-2 mb-2 pb-2 border-b border-purple-500/30">
                  <Crown className="w-5 h-5 text-yellow-500" />
                  <span className="text-sm font-bold text-purple-400">
                    AI 지휘관 최종 결론
                  </span>
                  {msg.commanderName && (
                    <span className="text-xs px-2 py-0.5 bg-purple-500/20 rounded-full text-purple-300">
                      {msg.commanderName}
                    </span>
                  )}
                  <button
                    onClick={() => copyConclusionContent(msg.content, msg.commanderName)}
                    className={`ml-auto flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                      copiedConclusion
                        ? 'bg-green-500/20 text-green-500 border border-green-500/30'
                        : 'bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 border border-purple-500/30'
                    }`}
                    title="최종 결론 복사"
                  >
                    {copiedConclusion ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedConclusion ? '복사됨!' : '결론 복사'}
                  </button>
                </div>
                <div className="text-sm whitespace-pre-wrap text-foreground">{msg.content}</div>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-purple-500/30">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="text-xs text-green-400">토론 완료</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </div>
                </div>

                {/* Action Plan UI - Structured executable actions from conclusion */}
                {currentActionPlan && (
                  <div className="mt-3 pt-3 border-t border-purple-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="w-4 h-4 text-orange-400" />
                      <span className="text-sm font-bold text-orange-400">실행 계획</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        currentActionPlan.confidence === 'high' ? 'bg-green-500/20 text-green-400' :
                        currentActionPlan.confidence === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                        'bg-red-500/20 text-red-400'
                      }`}>
                        {currentActionPlan.confidence === 'high' ? '확신도 높음' :
                         currentActionPlan.confidence === 'medium' ? '확신도 중간' : '확신도 낮음'}
                      </span>
                    </div>

                    {/* Root Cause */}
                    <div className="mb-2 p-2 rounded bg-orange-500/10 border border-orange-500/20">
                      <div className="text-[10px] text-orange-400/70 mb-0.5">근본 원인</div>
                      <div className="text-xs text-foreground">{currentActionPlan.root_cause}</div>
                    </div>

                    {/* Action Items */}
                    <div className="space-y-1.5">
                      {currentActionPlan.action_plan.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2 p-2 rounded bg-background/50 border border-border/50 group/action">
                          <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            item.priority === 'P0' ? 'bg-red-500/20 text-red-400' :
                            item.priority === 'P1' ? 'bg-orange-500/20 text-orange-400' :
                            item.priority === 'P2' ? 'bg-yellow-500/20 text-yellow-400' :
                            'bg-blue-500/20 text-blue-400'
                          }`}>
                            {item.priority}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs text-foreground">{item.action}</div>
                            {item.file && (
                              <div className="text-[10px] text-muted-foreground mt-0.5 font-mono truncate">{item.file}</div>
                            )}
                            {item.command && (
                              <code className="block text-[10px] mt-1 p-1 rounded bg-black/30 text-green-400 font-mono truncate">{item.command}</code>
                            )}
                          </div>
                          {item.command && (
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(item.command!);
                              }}
                              className="shrink-0 opacity-0 group-hover/action:opacity-100 transition-opacity p-1 rounded hover:bg-muted"
                              title="명령어 복사"
                            >
                              <Copy className="w-3 h-3 text-muted-foreground" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Verification */}
                    {currentActionPlan.verification && (
                      <div className="mt-2 p-2 rounded bg-green-500/10 border border-green-500/20">
                        <div className="text-[10px] text-green-400/70 mb-0.5">검증 방법</div>
                        <code className="text-xs text-green-300 font-mono">{currentActionPlan.verification}</code>
                      </div>
                    )}

                    {/* Unresolved */}
                    {currentActionPlan.unresolved && currentActionPlan.unresolved.length > 0 && (
                      <div className="mt-2 p-2 rounded bg-yellow-500/10 border border-yellow-500/20">
                        <div className="text-[10px] text-yellow-400/70 mb-0.5">미해결 사항</div>
                        {currentActionPlan.unresolved.map((item, idx) => (
                          <div key={idx} className="text-xs text-yellow-300">• {item}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="group relative">
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : msg.role === 'system'
                        ? 'bg-muted/50 border border-border'
                        : `${AI_COLORS[msg.ai || 'gemini'].bg} border ${AI_COLORS[msg.ai || 'gemini'].border}`
                  }`}
                >
                  {msg.ai && msg.role === 'assistant' && (
                    <div className={`text-xs font-medium mb-1 ${AI_COLORS[msg.ai].text}`}>
                      {AI_DISPLAY_NAMES[msg.ai]}
                      {msg.round && <span className="ml-1 opacity-70">R{msg.round}</span>}
                    </div>
                  )}
                  <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                  <div className="text-[10px] opacity-50 mt-1">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </div>
                </div>
                {/* Copy button - shown on hover */}
                <button
                  onClick={() => copySingleMessage(msg)}
                  className={`absolute -right-2 top-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded ${
                    copiedMessageId === msg.id
                      ? 'bg-green-500/20 text-green-500'
                      : 'bg-muted/80 text-muted-foreground hover:text-foreground'
                  }`}
                  title="메시지 복사"
                >
                  {copiedMessageId === msg.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            )}
          </div>
        ))}

        {/* Streaming Messages */}
        {Array.from(streamingMessages.entries()).map(([ai, content]) => (
          <div key={`streaming_${ai}`} className="flex justify-start" style={{ overflowAnchor: 'none' }}>
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 ${AI_COLORS[ai as AIProvider]?.bg || 'bg-muted'} border ${AI_COLORS[ai as AIProvider]?.border || 'border-border'}`}
            >
              <div className={`text-xs font-medium mb-1 flex items-center gap-1 ${AI_COLORS[ai as AIProvider]?.text || 'text-foreground'}`}>
                {AI_DISPLAY_NAMES[ai as AIProvider] || ai}
                <Loader2 className="w-3 h-3 animate-spin" />
              </div>
              <div className="text-sm whitespace-pre-wrap break-words">{content || '...'}</div>
            </div>
          </div>
        ))}

        <div ref={messagesEndRef} style={{ overflowAnchor: 'auto' }} />
        
        {/* New Messages Button */}
        {showNewMessageButton && (
          <button
            onClick={scrollToBottom}
            className="sticky bottom-4 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-lg flex items-center gap-2 text-sm font-medium animate-in fade-in slide-in-from-bottom-2 z-10 hover:bg-primary/90 transition-colors"
          >
            <ArrowDown className="w-4 h-4" />
            New messages
          </button>
        )}
      </div>

      {/* Input */}
      <div className="flex-shrink-0 border-t border-border p-3 bg-muted/30">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Ask ${selectedAIs.length > 1 ? `${selectedAIs.length} AIs` : AI_DISPLAY_NAMES[selectedAIs[0]] || 'AI'}...`}
            data-testid="chat-input"
            disabled={isLoading}
            rows={2}
            className="flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={isLoading || !input.trim() || selectedAIs.length === 0}
            className="flex items-center justify-center w-12 h-full rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </div>
        <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
          <span>
            Send to {selectedAIs.length} AI{selectedAIs.length > 1 ? 's' : ''}
          </span>
          <span>Enter to send, Shift+Enter for new line</span>
        </div>
      </div>
    </div>
  );
}

export default RealtimeChatPanel;
