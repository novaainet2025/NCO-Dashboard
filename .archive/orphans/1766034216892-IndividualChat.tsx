/**
 * IndividualChat - 1:1 Chat Mode
 * Migrated from ChatSidebar functionality
 *
 * Rate Limit 상태 표시 및 처리 통합
 * SSE Streaming for real-time response display
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, AlertCircle, Clock, XCircle, Zap } from 'lucide-react';
import { MessageBubble } from '../shared/MessageBubble';
import type { AIProvider } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { useRateLimitStore } from '@/stores/rate-limit-store';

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

// 🔥 세션 스토리지 키
const INDIVIDUAL_MESSAGES_KEY = 'nco-individual-messages';

// 메시지 저장
function saveIndividualMessages(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(INDIVIDUAL_MESSAGES_KEY, JSON.stringify(messages.slice(-50))); // 최근 50개만
  } catch (e) {
    console.warn('[IndividualChat] Failed to save messages:', e);
  }
}

// 메시지 로드
function loadIndividualMessages(): ChatMessage[] {
  try {
    const saved = sessionStorage.getItem(INDIVIDUAL_MESSAGES_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export const IndividualChat: React.FC<IndividualChatProps> = ({
  selectedAI,
  availableAIs,
  onAIChange
}) => {
  // 🔥 세션 스토리지에서 메시지 로드
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadIndividualMessages());
  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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

  // 🔥 메시지 변경 시 세션 스토리지에 저장
  useEffect(() => {
    if (messages.length > 0) {
      saveIndividualMessages(messages);
    }
  }, [messages]);

  // Focus input on mount and when AI selection changes
  useEffect(() => {
    if (availableForChat.length > 0) {
      inputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAI, availableForChat.length]);

  // Re-focus input after message is sent and loading completes
  useEffect(() => {
    if (!isLoading && availableForChat.length > 0) {
      inputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, availableForChat.length]);

  // 🔥 Rate limited AI가 선택되어 있으면 자동으로 사용 가능한 AI로 전환
  useEffect(() => {
    if (isCurrentAIRateLimited && availableForChat.length > 0) {
      console.log(`[IndividualChat] ${selectedAI} is rate limited, switching to ${availableForChat[0].id}`);
      onAIChange(availableForChat[0].id as AIProvider);
    } else if (availableForChat.length === 0 && availableAIs.length > 0) {
      // 모든 AI가 rate limited인 경우, 첫 번째 AI로 설정하되 사용 불가 상태 유지
      console.warn(`[IndividualChat] All AIs are rate limited`);
    }
  }, [isCurrentAIRateLimited, availableForChat, selectedAI, onAIChange, availableAIs]);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      workspaceId: 'default',
      role: 'user',
      content: inputMessage.trim(),
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);
    setError(null);
    setStreamingContent('');
    setThinkingAI(null);

    // Create abort controller for cancellation
    abortControllerRef.current = new AbortController();

    try {
      if (useStreaming) {
        // 🚀 Use streaming API for real-time response
        let finalContent = '';
        let finalAI = selectedAI;

        await streamingChatAPI.sendMessageStream(
          userMessage.content,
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
              workspaceId: 'default',
              role: 'assistant',
              content: finalContent,
              timestamp: Date.now(),
              ai: finalAI,
              metadata: { latency: result.latency },
            };
            setMessages(prev => [...prev, aiMessage]);
            setStreamingContent('');
            setThinkingAI(null);
            setIsLoading(false);
          },
          // onError
          (errorMsg) => {
            setError(new Error(errorMsg));
            const errorMessage: ChatMessage = {
              id: `msg_${Date.now()}_error`,
              workspaceId: 'default',
              role: 'assistant',
              content: `Error: ${errorMsg}`,
              timestamp: Date.now(),
              ai: selectedAI,
              metadata: { isError: true },
            };
            setMessages(prev => [...prev, errorMessage]);
            setStreamingContent('');
            setThinkingAI(null);
            setIsLoading(false);
          }
        );
      } else {
        // Fallback: non-streaming API
        const result = await streamingChatAPI.sendMessage(userMessage.content, selectedAI);

        const aiMessage: ChatMessage = {
          id: result.id || `msg_${Date.now()}_ai`,
          workspaceId: 'default',
          role: 'assistant',
          content: result.response,
          timestamp: Date.now(),
          ai: selectedAI,
        };
        setMessages(prev => [...prev, aiMessage]);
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
        workspaceId: 'default',
        role: 'assistant',
        content: `Error: ${errorObj.message}`,
        timestamp: Date.now(),
        ai: selectedAI,
        metadata: { isError: true },
      };
      setMessages(prev => [...prev, errorMessage]);
      setIsLoading(false);
    } finally {
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* AI Selector */}
      <div className="p-3 border-b bg-muted/20">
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
        {/* Streaming toggle */}
        <div className="flex items-center justify-between mb-2">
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
          {isLoading && streamingContent && (
            <span className="text-xs text-muted-foreground">
              {streamingContent.length} 자 수신 중...
            </span>
          )}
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
