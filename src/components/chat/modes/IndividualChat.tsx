/**
 * IndividualChat - 1:1 Chat Mode
 * Migrated from ChatSidebar functionality
 *
 * Rate Limit 상태 표시 및 처리 통합
 * SSE Streaming for real-time response display
 * Self-Healing & Session Memory Integration (v2.0)
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Send, Loader2, AlertCircle, Clock, XCircle, Zap, BookOpen, Info, RefreshCw, Database } from 'lucide-react';
import { MessageBubble } from '../shared/MessageBubble';
import type { AIProvider } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { useRateLimitStore } from '@/stores/rate-limit-store';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useRAGContext, shouldUseRAG, formatRAGContextForDisplay } from '@/hooks/useRAGContext';
import { useChatMemory } from '@/hooks/useChatMemory';
import { useResilientNCOTask } from '@/hooks/useResilientNCOTask';

// Streaming Chat API client
const streamingChatAPI = {
  async sendMessageStream(
    message: string,
    ai: string,
    workspace = 'default',
    onToken: (token: string, fullContent: string) => void,
    onThinking: (ai: string, content: string) => void,
    onDone: (result: { messageId: string; ai: string; latency: number }) => void,
    onError: (error: string) => void
  ): Promise<void> {
    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace, message, ai }),
    });

    if (!response.ok) {
      throw new Error(`Stream API error: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      // 🔥 이미 처리된 data 라인 인덱스 추적
      const processedDataIndices = new Set<number>();

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (line.startsWith('event: ')) {
          const eventType = line.slice(7).trim();
          const dataLine = lines[i + 1];
          if (dataLine?.startsWith('data: ')) {
            processedDataIndices.add(i + 1); // 다음 data 라인 처리됨으로 표시
            try {
              const data = JSON.parse(dataLine.slice(6));
              switch (eventType) {
                case 'token':
                  onToken(data.token, data.content);
                  break;
                case 'thinking':
                  onThinking(data.ai, data.content);
                  break;
                case 'done':
                  onDone({ messageId: data.messageId, ai: data.ai, latency: data.latency });
                  break;
                case 'error':
                  onError(data.error);
                  break;
              }
            } catch {
              // Parse error - skip
            }
          }
        } else if (line.startsWith('data: ') && !processedDataIndices.has(i)) {
          // 🔥 이벤트와 함께 처리되지 않은 data-only 라인만 처리
          try {
            const data = JSON.parse(line.slice(6));
            if (data.token) onToken(data.token, data.content || '');
            if (data.error) onError(data.error);
            if (data.messageId && data.latency !== undefined) {
              onDone({ messageId: data.messageId, ai: data.ai, latency: data.latency });
            }
          } catch {
            // Parse error - skip
          }
        }
      }
    }
  },

  // Fallback non-streaming API
  async sendMessage(message: string, ai: string, workspace = 'default'): Promise<{ id: string; response: string; latency: number }> {
    const res = await fetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace, message, ai }),
    });
    if (!res.ok) throw new Error(`Chat API error: ${res.status}`);
    return res.json();
  },
};

interface IndividualChatProps {
  selectedAI: AIProvider;
  availableAIs: AIInfo[];
  onAIChange: (ai: AIProvider) => void;
}

// 🔥 세션 스토리지 키 (Legacy fallback)
const INDIVIDUAL_MESSAGES_KEY = 'nco-individual-messages';

// Legacy: 메시지 저장 (Session Memory 실패 시 fallback)
function saveIndividualMessagesLegacy(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(INDIVIDUAL_MESSAGES_KEY, JSON.stringify(messages.slice(-50)));
  } catch {
    // Silent fail
  }
}

// Legacy: 메시지 로드 (Session Memory 실패 시 fallback)
function loadIndividualMessagesLegacy(): ChatMessage[] {
  try {
    const saved = sessionStorage.getItem(INDIVIDUAL_MESSAGES_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

// Session ID 생성 (workspace + ai 기반)
function generateSessionId(workspaceId: string, ai: AIProvider): string {
  return `individual_${workspaceId}_${ai}`;
}

export const IndividualChat: React.FC<IndividualChatProps> = ({
  selectedAI,
  availableAIs,
  onAIChange
}) => {
  // 🔥 워크스페이스 연동
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.name || 'NCO-Dashboard';

  // 🔥 Session ID 생성 (workspace + AI 기반)
  const sessionId = useMemo(
    () => generateSessionId(workspaceId, selectedAI),
    [workspaceId, selectedAI]
  );

  // 🔥 Session Memory Hook - Redis 기반 메시지 영속화
  const {
    messages: memoryMessages,
    addUserMessage,
    addAssistantMessage,
    clearSession,
    getContextForPrompt,
    stats: memoryStats,
    isLoading: isMemoryLoading,
    error: memoryError,
  } = useChatMemory(sessionId, {
    autoLoad: true,
    maxMessages: 50,
  });

  // 🔥 Self-Healing Hook - 비스트리밍 모드용 fallback
  const {
    activeProvider,
    recoveryAttempts,
    isFallbackActive,
    lastRecoveryError,
  } = useResilientNCOTask(selectedAI, {
    enableSelfHealing: true,
    fallbackProviders: ['gemini', 'opencode', 'ollama'],
    maxRetries: 3,
    onProviderFallback: (from, to) => {
      // Self-healing 프로바이더 전환 알림
      const switchNotice: ChatMessage = {
        id: `msg_${Date.now()}_switch`,
        workspaceId,
        role: 'assistant',
        content: `⚠️ ${from} 실패, ${to}로 자동 전환됨`,
        timestamp: Date.now(),
        metadata: { isSystemNotice: true, fallback: true },
      };
      setLocalMessages(prev => [...prev, switchNotice]);
    },
  });

  // Local messages state (for streaming, synced with memory)
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync local messages with memory messages
  useEffect(() => {
    if (memoryMessages.length > 0 && !isMemoryLoading) {
      // Convert session-memory ChatMessage to sse-events ChatMessage format
      const convertedMessages: ChatMessage[] = memoryMessages.map(msg => ({
        id: msg.id,
        workspaceId: workspaceId,
        role: msg.role === 'system' ? 'assistant' : msg.role,
        content: msg.content,
        ai: msg.provider || null,
        timestamp: msg.timestamp,
        metadata: msg.metadata,
      }));
      setLocalMessages(convertedMessages);
    } else if (memoryError) {
      // Fallback to sessionStorage if Redis unavailable
      setLocalMessages(loadIndividualMessagesLegacy());
    }
  }, [memoryMessages, isMemoryLoading, memoryError, workspaceId]);

  // Combined messages for display
  const messages = localMessages;

  // 중앙화된 rate limit 체크
  const { isProviderLimited } = useRateLimitStore();
  
  // Calculate available AIs early for use in effects
  // Rate limit 체크: AIInfo의 isRateLimited + 중앙화된 store 체크
  const runningAIs = availableAIs.filter(ai => ai.isRunning && ai.id !== 'auto');
  const availableForChat = runningAIs.filter(ai => {
    const providerId = ai.id as AIProvider;
    // AIInfo의 isRateLimited와 중앙화된 store 체크 모두 확인
    return !ai.isRateLimited && !isProviderLimited(providerId);
  });
  const rateLimitedAIs = runningAIs.filter(ai => {
    const providerId = ai.id as AIProvider;
    return ai.isRateLimited || isProviderLimited(providerId);
  });
  const currentAI = availableAIs.find(ai => ai.id === selectedAI);
  const isCurrentAIRateLimited = (currentAI?.isRateLimited ?? false) || (currentAI ? isProviderLimited(currentAI.id as AIProvider) : false);

  // Rate limit cooldown time format
  const formatCooldown = (info: AIInfo['rateLimitInfo']) => {
    if (!info) return '';
    const seconds = info.resetIn ?? (info.resetTime ? Math.ceil((info.resetTime - Date.now()) / 1000) : 0);
    if (seconds <= 0) return 'soon';
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.ceil(seconds / 60);
    return `${minutes}m`;
  };

  // State for chat operations
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [streamingContent, setStreamingContent] = useState('');
  const [thinkingAI, setThinkingAI] = useState<string | null>(null);
  const [useStreaming, setUseStreaming] = useState(true); // Toggle for streaming mode
  const abortControllerRef = useRef<AbortController | null>(null);

  // 🔥 RAG Context Integration
  const [useRAG, setUseRAG] = useState(true); // RAG enhancement toggle
  const [showRAGInfo, setShowRAGInfo] = useState(false); // RAG context popup
  const {
    enhancePrompt,
    isSearching: isRAGSearching,
    lastContext,
    isAvailable: isRAGAvailable,
    checkAvailability: checkRAGAvailability
  } = useRAGContext({ enabled: useRAG });

  // Check RAG availability on mount
  useEffect(() => {
    checkRAGAvailability();
  }, [checkRAGAvailability]);

  // Cancel function
  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 🔥 메시지 변경 시 Legacy fallback 저장 (Redis 실패 시 대비)
  useEffect(() => {
    if (localMessages.length > 0) {
      saveIndividualMessagesLegacy(localMessages);
    }
  }, [localMessages]);

  // Focus input on mount and when AI selection changes
  useEffect(() => {
    if (availableForChat.length > 0) {
      inputRef.current?.focus();
    }
     
  }, [selectedAI, availableForChat.length]);

  // Re-focus input after message is sent and loading completes
  useEffect(() => {
    if (!isLoading && availableForChat.length > 0) {
      inputRef.current?.focus();
    }
     
  }, [isLoading, availableForChat.length]);

  // 🔥 Rate limited AI가 선택되어 있으면 자동으로 사용 가능한 AI로 전환
  useEffect(() => {
    if (isCurrentAIRateLimited && availableForChat.length > 0) {
      // [REMOVED] console.log(`[IndividualChat] ${selectedAI} is rate limited, switching to ${availableForChat[0].id}`);
      onAIChange(availableForChat[0].id as AIProvider);
    } else if (availableForChat.length === 0 && availableAIs.length > 0) {
      // 모든 AI가 rate limited인 경우, 첫 번째 AI로 설정하되 사용 불가 상태 유지
      // [REMOVED] console.warn(`[IndividualChat] All AIs are rate limited`);
    }
  }, [isCurrentAIRateLimited, availableForChat, selectedAI, onAIChange, availableAIs]);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const originalContent = inputMessage.trim();

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      workspaceId,
      role: 'user',
      content: originalContent,
      timestamp: Date.now(),
    };

    // 🔥 Local state update for immediate UI feedback
    setLocalMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);
    setError(null);
    setStreamingContent('');
    setThinkingAI(null);

    // 🔥 Session Memory에 사용자 메시지 저장 (비동기)
    addUserMessage(originalContent, { ragEnhanced: false }).catch(() => {
      // Silent fail - local messages still work
    });

    // Create abort controller for cancellation
    abortControllerRef.current = new AbortController();

    try {
      // 🔥 RAG Enhancement: Check if message should use RAG context
      let messageToSend = originalContent;
      if (useRAG && isRAGAvailable && shouldUseRAG(originalContent)) {
        const enhancedMessage = await enhancePrompt(originalContent);
        if (enhancedMessage !== originalContent) {
          messageToSend = enhancedMessage;
          // Update user message metadata for RAG usage
          userMessage.metadata = { ...userMessage.metadata, ragEnhanced: true };
        }
      }

      // 🔥 Session Context Enhancement: 이전 대화 컨텍스트 추가
      if (memoryStats.hasContext) {
        const sessionContext = getContextForPrompt(300);
        if (sessionContext) {
          messageToSend = `[이전 대화 컨텍스트]\n${sessionContext}\n\n[현재 질문]\n${messageToSend}`;
        }
      }

      if (useStreaming) {
        // 🚀 Use streaming API for real-time response
        let finalContent = '';
        let finalAI = selectedAI;

        await streamingChatAPI.sendMessageStream(
          messageToSend,
          selectedAI,
          'default',
          // onToken - update streaming content progressively
          (token, fullContent) => {
            finalContent = fullContent;
            setStreamingContent(fullContent);
          },
          // onThinking - show which AI is processing
          (ai, _content) => {
            setThinkingAI(ai);
          },
          // onDone - finalize the message
          (result) => {
            finalAI = result.ai as typeof finalAI;
            const aiMessage: ChatMessage = {
              id: result.messageId || `msg_${Date.now()}_ai`,
              workspaceId,
              role: 'assistant',
              content: finalContent,
              timestamp: Date.now(),
              ai: finalAI,
              metadata: { latency: result.latency },
            };
            setLocalMessages(prev => [...prev, aiMessage]);

            // 🔥 Session Memory에 AI 응답 저장 (비동기)
            addAssistantMessage(finalContent, finalAI, { latency: result.latency }).catch(() => {
              // Silent fail - local messages still work
            });

            setStreamingContent('');
            setThinkingAI(null);
            setIsLoading(false);
          },
          // onError
          (errorMsg) => {
            setError(new Error(errorMsg));
            const errorMessage: ChatMessage = {
              id: `msg_${Date.now()}_error`,
              workspaceId,
              role: 'assistant',
              content: `Error: ${errorMsg}`,
              timestamp: Date.now(),
              ai: selectedAI,
              metadata: { isError: true },
            };
            setLocalMessages(prev => [...prev, errorMessage]);
            setStreamingContent('');
            setThinkingAI(null);
            setIsLoading(false);
          }
        );
      } else {
        // Fallback: non-streaming API
        const result = await streamingChatAPI.sendMessage(messageToSend, selectedAI);

        const aiMessage: ChatMessage = {
          id: result.id || `msg_${Date.now()}_ai`,
          workspaceId,
          role: 'assistant',
          content: result.response,
          timestamp: Date.now(),
          ai: selectedAI,
        };
        setLocalMessages(prev => [...prev, aiMessage]);

        // 🔥 Session Memory에 AI 응답 저장 (비동기)
        addAssistantMessage(result.response, selectedAI, { latency: result.latency }).catch(() => {
          // Silent fail
        });

        setIsLoading(false);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        // Request was cancelled
        return;
      }
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj);

      const errorMessage: ChatMessage = {
        id: `msg_${Date.now()}_error`,
        workspaceId,
        role: 'assistant',
        content: `Error: ${errorObj.message}`,
        timestamp: Date.now(),
        ai: selectedAI,
        metadata: { isError: true },
      };
      setLocalMessages(prev => [...prev, errorMessage]);
      setIsLoading(false);
    } finally {
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="flex flex-col h-full" data-testid="individual-chat">
      {/* AI Selector */}
      <div className="p-3 border-b bg-muted/20" data-testid="ai-selector">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">Select AI</span>
          {rateLimitedAIs.length > 0 && (
            <span className="text-xs text-amber-500 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {rateLimitedAIs.length} rate limited
            </span>
          )}
        </div>

        {/* Available AIs */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {availableForChat.map(ai => (
              <button
                key={ai.id}
                onClick={() => onAIChange(ai.id as AIProvider)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  selectedAI === ai.id
                    ? `${ai.color} text-white shadow-md`
                    : 'bg-muted hover:bg-muted/80'
                }`}
              >
                {ai.name}
                {ai.queueSize > 0 && (
                  <span className="ml-1 text-xs opacity-75">({ai.queueSize})</span>
                )}
              </button>
            ))}
          </div>

          {/* Rate Limited AIs - 시각적으로 표시 */}
          {rateLimitedAIs.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-border/50">
              <span className="text-xs text-muted-foreground w-full mb-1">
                Rate Limited:
              </span>
              {rateLimitedAIs.map(ai => (
                <div
                  key={ai.id}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium bg-red-500/20 text-red-400 cursor-not-allowed flex items-center gap-1"
                  title={`Rate limited. Retry in ${formatCooldown(ai.rateLimitInfo)}`}
                >
                  <Clock className="w-3 h-3" />
                  {ai.name}
                  <span className="text-xs opacity-75">
                    ({formatCooldown(ai.rateLimitInfo)})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Warning if current AI is rate limited */}
        {isCurrentAIRateLimited && (
          <div className="mt-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>
              {currentAI?.name} is rate limited. Please select another AI.
            </span>
          </div>
        )}

        {/* No available AIs warning */}
        {availableForChat.length === 0 && (
          <div className="mt-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>All AIs are rate limited. Please wait or check daemon status.</span>
          </div>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {/* Streaming content - real-time display */}
        {isLoading && streamingContent && (
          <div className="flex justify-start animate-fade-in">
            <div className="max-w-[75%] rounded-2xl px-4 py-2 bg-muted border-l-2 border-primary">
              <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground">
                <Zap className="w-3 h-3 text-primary animate-pulse" />
                <span>{thinkingAI || selectedAI} 스트리밍 중...</span>
              </div>
              <div className="text-sm whitespace-pre-wrap break-words">
                {streamingContent}
                <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
              </div>
            </div>
          </div>
        )}

        {/* Thinking indicator - before streaming starts */}
        {isLoading && !streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[75%] rounded-2xl px-4 py-2 bg-muted">
              <div className="flex items-center gap-2 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{thinkingAI || selectedAI}가 생각 중...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 border-t bg-muted/30">
        {/* Self-Healing & Session Memory Status Bar */}
        {(isFallbackActive || recoveryAttempts > 0 || memoryStats.isRedisAvailable) && (
          <div className="flex items-center gap-3 mb-2 text-xs">
            {/* Self-Healing Status */}
            {isFallbackActive && (
              <div className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>Fallback: {activeProvider}</span>
              </div>
            )}
            {recoveryAttempts > 0 && !isFallbackActive && (
              <div className="flex items-center gap-1 px-2 py-1 rounded bg-blue-500/20 text-blue-400">
                <RefreshCw className="w-3 h-3" />
                <span>복구 {recoveryAttempts}회</span>
              </div>
            )}

            {/* Session Memory Status */}
            <div className={`flex items-center gap-1 px-2 py-1 rounded ${
              memoryStats.isRedisAvailable
                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                : 'bg-muted text-muted-foreground'
            }`}>
              <Database className="w-3 h-3" />
              <span>{memoryStats.messageCount}개 저장</span>
              {memoryStats.isRedisAvailable && <span className="opacity-60">• Redis</span>}
            </div>

            {/* Clear Session Button */}
            {memoryStats.messageCount > 0 && (
              <button
                onClick={() => {
                  clearSession();
                  setLocalMessages([]);
                }}
                className="text-xs text-muted-foreground hover:text-red-400 transition-colors"
                title="세션 초기화"
              >
                초기화
              </button>
            )}
          </div>
        )}

        {/* Mode toggles: Streaming + RAG */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {/* Streaming toggle */}
            <button
              onClick={() => setUseStreaming(!useStreaming)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs transition-colors ${
                useStreaming
                  ? 'bg-primary/20 text-primary border border-primary/30'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
              title={useStreaming ? '스트리밍 모드 (실시간 응답)' : '일반 모드 (전체 응답 대기)'}
            >
              <Zap className={`w-3 h-3 ${useStreaming ? 'text-primary' : ''}`} />
              <span>스트리밍 {useStreaming ? 'ON' : 'OFF'}</span>
            </button>

            {/* RAG Context toggle */}
            <div className="relative">
              <button
                onClick={() => setUseRAG(!useRAG)}
                disabled={!isRAGAvailable}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs transition-colors ${
                  useRAG && isRAGAvailable
                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                } ${!isRAGAvailable ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={
                  !isRAGAvailable
                    ? 'RAG 서비스 연결 안됨'
                    : useRAG
                    ? 'RAG 컨텍스트 활성화 (지식 기반 검색)'
                    : 'RAG 컨텍스트 비활성화'
                }
              >
                <BookOpen className={`w-3 h-3 ${useRAG && isRAGAvailable ? 'text-green-400' : ''}`} />
                <span>RAG {useRAG && isRAGAvailable ? 'ON' : 'OFF'}</span>
              </button>

              {/* RAG Info button */}
              {useRAG && isRAGAvailable && lastContext && (
                <button
                  onClick={() => setShowRAGInfo(!showRAGInfo)}
                  className="absolute -right-6 top-0 p-1 text-muted-foreground hover:text-primary"
                  title="RAG 컨텍스트 정보"
                >
                  <Info className="w-3 h-3" />
                </button>
              )}

              {/* RAG Context Info Popup */}
              {showRAGInfo && lastContext && (
                <div className="absolute bottom-full left-0 mb-2 w-64 p-3 bg-background border rounded-lg shadow-lg z-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium">RAG 컨텍스트</span>
                    <button onClick={() => setShowRAGInfo(false)} className="text-muted-foreground hover:text-foreground">
                      <XCircle className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {formatRAGContextForDisplay(lastContext)}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* RAG searching indicator */}
            {isRAGSearching && (
              <span className="text-xs text-green-400 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                RAG 검색 중...
              </span>
            )}
            {isLoading && streamingContent && (
              <span className="text-xs text-muted-foreground">
                {streamingContent.length} 자 수신 중...
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              availableForChat.length === 0
                ? 'No AI available (all rate limited)'
                : `Message ${selectedAI}...`
            }
            className="flex-1 px-4 py-2 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isLoading || availableForChat.length === 0 || isCurrentAIRateLimited}
            autoFocus
            data-testid="chat-input"
            aria-label="Chat message input"
          />
          {isLoading ? (
            <button
              onClick={cancel}
              className="bg-red-500 hover:bg-red-600 text-white rounded-lg px-4 py-2 flex items-center gap-2 transition-colors"
              title="Cancel request"
            >
              <XCircle className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={sendMessage}
              disabled={!inputMessage.trim() || availableForChat.length === 0 || isCurrentAIRateLimited}
              className="bg-primary hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground text-primary-foreground rounded-lg px-4 py-2 flex items-center gap-2 transition-colors"
              data-testid="chat-send-button"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>

        {error && (
          <div className="mt-2 text-xs text-red-400">
            Error: {error.message}
          </div>
        )}
      </div>
    </div>
  );
};
