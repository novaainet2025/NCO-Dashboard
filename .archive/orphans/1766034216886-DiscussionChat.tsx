/**
 * DiscussionChat - AI Discussion Mode (Stabilized)
 * AIs debate and discuss a topic in turns
 *
 * Features:
 * - Rate Limited AI 제외 및 시각적 표시
 * - Chat Supervisor 통합 (품질 분석, 결과 합성)
 * - Task Master 연동 (태스크 생성)
 * - 자동 합의점 도출
 * - AbortController 기반 타임아웃 처리
 * - 에러 복구 및 재시도 로직
 * - AI 상태 실시간 체크
 * - 안정적인 컨텍스트 빌딩 (useRef 사용)
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Loader2, Play, Pause, MessageSquare, AlertCircle, Clock, Sparkles, CheckCircle2, ClipboardList, RefreshCw, XCircle, Shield } from 'lucide-react';
import { MessageBubble } from '../shared/MessageBubble';
import { AIAvatar } from '../shared/AIAvatar';
import { chatSupervisor, type DiscussionAnalysis, type TaskMasterTask } from '@/lib/chat-supervisor';
import type { AIProvider } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { getSystemPrompt } from '@/lib/chat-config';
import { useRateLimitStore } from '@/stores/rate-limit-store';

// Mock Chat API client for development
const mockChatAPI = {
  async sendMessage(message: string, ai: string): Promise<{ id: string; response: string; latency: number }> {
    const res = await fetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace: 'default', message, ai }),
    });
    if (!res.ok) throw new Error(`Chat API error: ${res.status}`);
    return res.json();
  },
};


// Discussion health status
interface DiscussionHealth {
  totalTurns: number;
  successfulTurns: number;
  failedTurns: number;
  retriedTurns: number;
  skippedAIs: AIProvider[];
  averageResponseTime: number;
}

// Error types for better handling
type DiscussionErrorType = 'timeout' | 'rate_limit' | 'network' | 'unknown';

interface DiscussionError {
  type: DiscussionErrorType;
  ai: AIProvider;
  message: string;
  retryable: boolean;
}

interface DiscussionChatProps {
  availableAIs: AIInfo[];
}

export const DiscussionChat: React.FC<DiscussionChatProps> = ({ availableAIs }) => {
  const [selectedAIs, setSelectedAIs] = useState<AIProvider[]>([]);
  const [topic, setTopic] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isDiscussing, setIsDiscussing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [currentAI, setCurrentAI] = useState<AIProvider | null>(null);
  const [roundsCompleted, setRoundsCompleted] = useState(0);
  const [maxRounds, setMaxRounds] = useState(3);
  const [discussionAnalysis, setDiscussionAnalysis] = useState<DiscussionAnalysis | null>(null);
  const [taskMasterTask, setTaskMasterTask] = useState<TaskMasterTask | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [enableSupervisor, setEnableSupervisor] = useState(true);
  const [discussionHealth, setDiscussionHealth] = useState<DiscussionHealth | null>(null);
  const [lastError, setLastError] = useState<DiscussionError | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Refs for stable access in async functions
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const isPausedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const healthRef = useRef<DiscussionHealth>({
    totalTurns: 0,
    successfulTurns: 0,
    failedTurns: 0,
    retriedTurns: 0,
    skippedAIs: [],
    averageResponseTime: 0,
  });

  // Keep refs in sync with state
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // 중앙화된 rate limit 체크
  const { isProviderLimited } = useRateLimitStore();
  
  // 모든 실행 중인 AI (rate limited 포함)
  const allRunningAIs = availableAIs.filter(ai => ai.isRunning && ai.id !== 'auto');
  // Rate limited 제외한 사용 가능 AI (중앙화된 체크 포함)
  const runningAIs = allRunningAIs.filter(ai => {
    const providerId = ai.id as AIProvider;
    return !ai.isRateLimited && !isProviderLimited(providerId);
  });
  // Rate limited AI만 (중앙화된 체크 포함)
  const rateLimitedAIs = allRunningAIs.filter(ai => {
    const providerId = ai.id as AIProvider;
    return ai.isRateLimited || isProviderLimited(providerId);
  });

  // Rate limit 쿨다운 시간 포맷 (API format: retry_at, Legacy format: resetIn/resetTime)
  const formatCooldown = (info: AIInfo['rateLimitInfo']): string => {
    if (!info) return '';
    let seconds = 0;

    // Check API format first (retry_at is in seconds from backend)
    if (info.retry_at) {
      // retry_at is Unix timestamp in seconds
      seconds = Math.ceil(info.retry_at - Date.now() / 1000);
    } else if (info.resetIn) {
      // Legacy format: resetIn is seconds
      seconds = info.resetIn;
    } else if (info.resetTime) {
      // Legacy format: resetTime is milliseconds timestamp
      seconds = Math.ceil((info.resetTime - Date.now()) / 1000);
    }

    if (seconds <= 0) return 'soon';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) {
      const minutes = Math.ceil(seconds / 60);
      return `${minutes}m`;
    }
    const hours = Math.ceil(seconds / 3600);
    return `${hours}h`;
  };

  // 초기 AI 선택 (컴포넌트 마운트 시 또는 runningAIs 변경 시)
  useEffect(() => {
    // 선택된 AI가 없고 실행 중인 AI가 2개 이상이면 기본 선택
    if (selectedAIs.length === 0 && runningAIs.length >= 2) {
      const defaultAIs = runningAIs.slice(0, Math.min(4, runningAIs.length));
      setSelectedAIs(defaultAIs.map(ai => ai.id as AIProvider));
    }
  }, [runningAIs.length]); // selectedAIs 제거하여 무한 루프 방지

  // Rate limited된 AI 제거 (별도 effect)
  useEffect(() => {
    const validSelected = selectedAIs.filter(aiId =>
      runningAIs.some(ai => ai.id === aiId)
    );
    if (validSelected.length !== selectedAIs.length) {
      console.log(`[DiscussionChat] Filtered out rate-limited AIs: ${selectedAIs.length} → ${validSelected.length}`);
      if (validSelected.length >= 2) {
        setSelectedAIs(validSelected);
      } else if (runningAIs.length >= 2) {
        // If filtered selection is less than 2, auto-select first 2-4 available AIs
        const defaultAIs = runningAIs.slice(0, Math.min(4, runningAIs.length));
        setSelectedAIs(defaultAIs.map(ai => ai.id as AIProvider));
      } else {
        // Keep valid selection even if less than 2 (will show warning)
        setSelectedAIs(validSelected);
      }
    }
  }, [runningAIs.map(ai => ai.id).join(',')]); // runningAIs ID 변화만 감지

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const toggleAI = (aiId: AIProvider) => {
    setSelectedAIs(prev => {
      if (prev.includes(aiId)) {
        return prev.filter(id => id !== aiId);
      }
      // 모든 AI 선택 가능 (제한 없음)
      return [...prev, aiId];
    });
  };

  const startDiscussion = async () => {
    if (!topic.trim() || isDiscussing || selectedAIs.length < 2) return;

    setIsDiscussing(true);
    setIsPaused(false);
    setMessages([]);
    setCurrentTurn(0);
    setRoundsCompleted(0);

    // Add topic message
    const topicMsg: ChatMessage = {
      id: `topic_${Date.now()}`,
      workspaceId: 'default',
      role: 'assistant',
      content: `Discussion Topic: ${topic}`,
      timestamp: Date.now(),
      metadata: { isTopic: true }
    };
    setMessages([topicMsg]);

    // Reset analysis state
    setDiscussionAnalysis(null);
    setTaskMasterTask(null);

    // Start discussion rounds
    await runDiscussionRounds();
  };

  // Analyze discussion with Supervisor
  const analyzeDiscussionResults = async (discussionMessages: ChatMessage[]) => {
    if (!enableSupervisor) return;

    setIsAnalyzing(true);
    try {
      const messagesForAnalysis = discussionMessages
        .filter(m => !m.metadata?.isTopic && m.ai)
        .map(m => ({ ai: m.ai as AIProvider, content: m.content }));

      if (messagesForAnalysis.length >= 2) {
        const analysis = await chatSupervisor.analyzeDiscussion(topic, messagesForAnalysis);
        setDiscussionAnalysis(analysis);
      }
    } catch (error) {
      console.error('[DiscussionChat] Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Create Task Master task from discussion
  const createTaskFromDiscussion = () => {
    if (!discussionAnalysis) return;

    const task = chatSupervisor.createTaskMasterTask(
      `Discussion: ${topic.substring(0, 50)}`,
      discussionAnalysis.conclusion || topic,
      discussionAnalysis,
      discussionAnalysis.qualityScore >= 0.7 ? 'medium' : 'high'
    );
    setTaskMasterTask(task);
  };

  // Classify error type for better handling
  const classifyError = useCallback((error: unknown, aiId: AIProvider): DiscussionError => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const lowerMessage = errorMessage.toLowerCase();

    if (lowerMessage.includes('timeout') || lowerMessage.includes('aborted')) {
      return { type: 'timeout', ai: aiId, message: errorMessage, retryable: true };
    }
    if (lowerMessage.includes('rate') || lowerMessage.includes('429') || lowerMessage.includes('quota')) {
      return { type: 'rate_limit', ai: aiId, message: errorMessage, retryable: false };
    }
    if (lowerMessage.includes('network') || lowerMessage.includes('connection') || lowerMessage.includes('fetch')) {
      return { type: 'network', ai: aiId, message: errorMessage, retryable: true };
    }
    return { type: 'unknown', ai: aiId, message: errorMessage, retryable: true };
  }, []);

  // Check if AI is still healthy (not rate limited)
  const isAIHealthy = useCallback((aiId: AIProvider): boolean => {
    const aiInfo = availableAIs.find(ai => ai.id === aiId);
    return aiInfo ? aiInfo.isRunning && !aiInfo.isRateLimited : false;
  }, [availableAIs]);

  // Get healthy AIs from selection
  const getHealthySelectedAIs = useCallback((): AIProvider[] => {
    return selectedAIs.filter(aiId => isAIHealthy(aiId));
  }, [selectedAIs, isAIHealthy]);

  // Execute single AI turn with timeout and retry
  const executeAITurn = useCallback(async (
    aiId: AIProvider,
    prompt: string,
    round: number,
    turn: number,
    maxRetries: number = 2
  ): Promise<{ success: boolean; response?: string; error?: DiscussionError }> => {
    const startTime = Date.now();

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Check if paused or aborted
      if (isPausedRef.current || abortControllerRef.current?.signal.aborted) {
        return { success: false, error: { type: 'unknown', ai: aiId, message: 'Discussion paused', retryable: false } };
      }

      // Check AI health before each attempt
      if (!isAIHealthy(aiId)) {
        console.warn(`[DiscussionChat] ${aiId} is no longer healthy, skipping`);
        healthRef.current.skippedAIs.push(aiId);
        return { success: false, error: { type: 'rate_limit', ai: aiId, message: 'AI became rate limited', retryable: false } };
      }

      try {
        if (attempt > 0) {
          console.log(`[DiscussionChat] Retry ${attempt}/${maxRetries} for ${aiId}`);
          healthRef.current.retriedTurns++;
          setRetryCount(prev => prev + 1);
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Backoff
        }

        // Use mock API
        const result = await mockChatAPI.sendMessage(prompt, aiId);
        const responseText = result.response || '';

        if (!responseText) {
          throw new Error('Empty response from AI');
        }

        // Update health stats
        const responseTime = Date.now() - startTime;
        healthRef.current.successfulTurns++;
        healthRef.current.averageResponseTime =
          (healthRef.current.averageResponseTime * (healthRef.current.successfulTurns - 1) + responseTime) /
          healthRef.current.successfulTurns;

        return { success: true, response: responseText };

      } catch (error) {
        const classifiedError = classifyError(error, aiId);
        console.error(`[DiscussionChat] Error from ${aiId} (attempt ${attempt + 1}):`, classifiedError);

        // Don't retry rate limits
        if (!classifiedError.retryable || attempt === maxRetries) {
          healthRef.current.failedTurns++;
          return { success: false, error: classifiedError };
        }
      }
    }

    return { success: false, error: { type: 'unknown', ai: aiId, message: 'Max retries exceeded', retryable: false } };
  }, [isAIHealthy, classifyError]);

  // Main discussion loop with stability improvements
  const runDiscussionRounds = useCallback(async () => {
    // Reset health tracking
    healthRef.current = {
      totalTurns: 0,
      successfulTurns: 0,
      failedTurns: 0,
      retriedTurns: 0,
      skippedAIs: [],
      averageResponseTime: 0,
    };

    // Create abort controller for this discussion
    abortControllerRef.current = new AbortController();

    try {
      for (let round = 0; round < maxRounds; round++) {
        // Check if should stop
        if (isPausedRef.current || abortControllerRef.current?.signal.aborted) {
          console.log('[DiscussionChat] Discussion paused/aborted at round', round);
          break;
        }

        setRoundsCompleted(round);

        // Get currently healthy AIs
        const healthyAIs = getHealthySelectedAIs();
        if (healthyAIs.length < 2) {
          console.warn('[DiscussionChat] Less than 2 healthy AIs, stopping discussion');
          setLastError({
            type: 'rate_limit',
            ai: 'gemini' as AIProvider,
            message: 'Not enough healthy AIs to continue discussion',
            retryable: false
          });
          break;
        }

        for (let i = 0; i < selectedAIs.length; i++) {
          // Check if should stop
          if (isPausedRef.current || abortControllerRef.current?.signal.aborted) {
            break;
          }

          const aiId = selectedAIs[i];
          setCurrentTurn(i);
          setCurrentAI(aiId);
          healthRef.current.totalTurns++;

          // Skip if AI is no longer healthy
          if (!isAIHealthy(aiId)) {
            console.warn(`[DiscussionChat] Skipping ${aiId} - not healthy`);
            healthRef.current.skippedAIs.push(aiId);
            continue;
          }

          // Build context from CURRENT messages (using ref for fresh data)
          const currentMessages = messagesRef.current;
          const context = currentMessages
            .filter(m => !m.metadata?.isTopic)
            .slice(-10) // Last 10 messages for context limit
            .map(m => `${m.ai || 'User'}: ${m.content}`)
            .join('\n\n');

          // Build prompt with Korean system prompt
          const systemPrompt = getSystemPrompt('discussion');
          const userPrompt = round === 0 && i === 0
            ? `[토론 주제]\n${topic}\n\n초기 의견을 간결하게 제시해주세요.`
            : `[토론 주제]\n${topic}\n\n[이전 토론 내용]\n${context}\n\n응답 또는 반론을 간결하게 제시해주세요.`;
          const prompt = `${systemPrompt}\n\n${userPrompt}`;

          // Execute turn with retry
          const result = await executeAITurn(aiId, prompt, round, i);

          if (result.success && result.response) {
            const aiMessage: ChatMessage = {
              id: `msg_${Date.now()}_${aiId}_r${round}_t${i}`,
              workspaceId: 'default',
              role: 'assistant',
              content: result.response,
              timestamp: Date.now(),
              ai: aiId,
              metadata: { round, turn: i, responseTime: healthRef.current.averageResponseTime }
            };
            setMessages(prev => [...prev, aiMessage]);
            setLastError(null);
          } else if (result.error) {
            setLastError(result.error);

            // Add error message if not rate limited (rate limited AIs are silently skipped)
            if (result.error.type !== 'rate_limit') {
              const errorMsg: ChatMessage = {
                id: `error_${Date.now()}_${aiId}`,
                workspaceId: 'default',
                role: 'assistant',
                content: `[${result.error.type}: ${aiId} - ${result.error.message}]`,
                timestamp: Date.now(),
                ai: aiId,
                metadata: { error: true, errorType: result.error.type }
              };
              setMessages(prev => [...prev, errorMsg]);
            }
          }

          // Small delay between AI turns for stability
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }

      // Update health state
      setDiscussionHealth({ ...healthRef.current });

      // Analyze results with Supervisor using ref for current messages
      if (enableSupervisor && messagesRef.current.length > 1) {
        await analyzeDiscussionResults(messagesRef.current);
      }

    } catch (error) {
      console.error('[DiscussionChat] Unexpected error in discussion:', error);
      setLastError({
        type: 'unknown',
        ai: 'gemini' as AIProvider,
        message: error instanceof Error ? error.message : 'Unknown error',
        retryable: false
      });
    } finally {
      // Always cleanup
      setIsDiscussing(false);
      setIsPaused(false);
      setCurrentAI(null);
      abortControllerRef.current = null;
    }
  }, [maxRounds, selectedAIs, topic, enableSupervisor, getHealthySelectedAIs, isAIHealthy, executeAITurn, analyzeDiscussionResults]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Re-analyze when discussion ends and messages are updated (with debounce)
  // Memoize message count to prevent infinite loops
  const messageCount = messages.length;
  useEffect(() => {
    if (!isDiscussing && messageCount > 1 && enableSupervisor && !discussionAnalysis && !isAnalyzing) {
      const timeoutId = setTimeout(() => {
        analyzeDiscussionResults(messagesRef.current);
      }, 500);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDiscussing, messageCount, enableSupervisor, discussionAnalysis, isAnalyzing]);

  const togglePause = () => {
    setIsPaused(!isPaused);
  };

  // Stop discussion completely
  const stopDiscussion = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsDiscussing(false);
    setIsPaused(false);
    setCurrentAI(null);
  }, []);

  return (
    <div className="flex flex-col h-full">
      {/* Configuration Panel */}
      <div className="p-3 border-b bg-muted/20 space-y-3">
        {/* AI Selection */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Participants (2+)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {selectedAIs.length} selected
              </span>
              {rateLimitedAIs.length > 0 && (
                <span className="text-xs text-amber-500 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {rateLimitedAIs.length} limited
                </span>
              )}
            </div>
          </div>

          {/* Available AIs */}
          <div className="flex gap-2 flex-wrap">
            {runningAIs.map(ai => (
              <button
                key={ai.id}
                onClick={() => toggleAI(ai.id as AIProvider)}
                disabled={isDiscussing}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                  selectedAIs.includes(ai.id as AIProvider)
                    ? `${ai.color} text-white shadow-md`
                    : 'bg-muted hover:bg-muted/80'
                } ${isDiscussing ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {selectedAIs.includes(ai.id as AIProvider) ? '✓ ' : ''}{ai.name}
              </button>
            ))}
          </div>

          {/* Rate Limited AIs */}
          {rateLimitedAIs.length > 0 && (
            <div className="flex gap-2 flex-wrap mt-2 pt-2 border-t border-border/50">
              <span className="text-xs text-muted-foreground w-full mb-1">
                Rate Limited (excluded from discussion):
              </span>
              {rateLimitedAIs.map(ai => (
                <div
                  key={ai.id}
                  className="px-3 py-1.5 rounded-full text-sm font-medium bg-red-500/20 text-red-400 cursor-not-allowed flex items-center gap-1"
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

          {/* Warning */}
          {runningAIs.length < 2 && (
            <div className="mt-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>
                {runningAIs.length === 0
                  ? 'All AIs are rate limited. Please wait.'
                  : 'Need at least 2 available AIs for discussion.'}
              </span>
            </div>
          )}
        </div>

        {/* Rounds & Supervisor Configuration */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Rounds</span>
            <input
              type="number"
              min="1"
              max="10"
              value={maxRounds}
              onChange={(e) => setMaxRounds(parseInt(e.target.value) || 3)}
              disabled={isDiscussing}
              className="w-16 px-2 py-1 rounded text-sm bg-background border"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={enableSupervisor}
              onChange={(e) => setEnableSupervisor(e.target.checked)}
              disabled={isDiscussing}
              className="w-4 h-4 rounded border-border"
            />
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-purple-400" />
              Supervisor
            </span>
          </label>
        </div>

        {/* Topic Input */}
        <div>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={
              runningAIs.length < 2
                ? 'Need at least 2 available AIs'
                : 'Enter discussion topic...'
            }
            disabled={isDiscussing || runningAIs.length < 2}
            className="w-full px-3 py-2 rounded-lg text-sm bg-background border border-border disabled:opacity-50 disabled:cursor-not-allowed"
            autoFocus
          />
        </div>

        {/* Controls */}
        <div className="flex gap-2">
          {!isDiscussing ? (
            <button
              onClick={startDiscussion}
              disabled={!topic.trim() || selectedAIs.length < 2}
              className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>Start Discussion</span>
            </button>
          ) : (
            <>
              <button
                onClick={togglePause}
                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors"
              >
                {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                onClick={stopDiscussion}
                className="bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors"
                title="Stop discussion"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Status with Health Info */}
        {isDiscussing && (
          <div className="text-xs text-center space-y-1">
            <div className="text-muted-foreground">
              Round {roundsCompleted + 1}/{maxRounds} •
              Current: <span className="font-medium text-foreground">{currentAI || selectedAIs[currentTurn] || 'N/A'}</span>
              {isPaused && <span className="text-orange-400"> (Paused)</span>}
            </div>
            {retryCount > 0 && (
              <div className="text-amber-400 flex items-center justify-center gap-1">
                <RefreshCw className="w-3 h-3" />
                {retryCount} retries
              </div>
            )}
          </div>
        )}

        {/* Last Error Display */}
        {lastError && (
          <div className={`text-xs p-2 rounded-lg flex items-center gap-2 ${
            lastError.type === 'rate_limit' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
            lastError.type === 'timeout' ? 'bg-orange-500/10 text-orange-400 border border-orange-500/30' :
            'bg-red-500/10 text-red-400 border border-red-500/30'
          }`}>
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">{lastError.ai}: {lastError.message}</span>
            {lastError.retryable && <RefreshCw className="w-3 h-3 flex-shrink-0" />}
          </div>
        )}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Set a topic and start the discussion</p>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.metadata?.isTopic) {
              return (
                <div key={msg.id} className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-lg text-center">
                  <p className="text-sm font-medium">{msg.content}</p>
                </div>
              );
            }
            return <MessageBubble key={msg.id} message={msg} />;
          })
        )}

        {isDiscussing && !isPaused && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2 px-4 py-2 bg-muted rounded-full">
              <AIAvatar ai={selectedAIs[currentTurn]} size="sm" />
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">{selectedAIs[currentTurn]} is thinking...</span>
            </div>
          </div>
        )}

        {/* Analyzing Indicator */}
        {isAnalyzing && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2 px-4 py-2 bg-purple-500/20 rounded-full border border-purple-500/30">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
              <span className="text-sm text-purple-300">Supervisor analyzing discussion...</span>
            </div>
          </div>
        )}

        {/* Discussion Health Summary */}
        {discussionHealth && !isDiscussing && (
          <div className="p-3 bg-muted/30 rounded-lg border border-border/50">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-medium text-blue-300">Discussion Health</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div className="text-center">
                <div className="text-green-400 font-bold">{discussionHealth.successfulTurns}</div>
                <div className="text-muted-foreground">Success</div>
              </div>
              <div className="text-center">
                <div className="text-red-400 font-bold">{discussionHealth.failedTurns}</div>
                <div className="text-muted-foreground">Failed</div>
              </div>
              <div className="text-center">
                <div className="text-amber-400 font-bold">{discussionHealth.retriedTurns}</div>
                <div className="text-muted-foreground">Retries</div>
              </div>
              <div className="text-center">
                <div className="text-blue-400 font-bold">{Math.round(discussionHealth.averageResponseTime / 1000)}s</div>
                <div className="text-muted-foreground">Avg Time</div>
              </div>
            </div>
            {discussionHealth.skippedAIs.length > 0 && (
              <div className="mt-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                Skipped: {[...new Set(discussionHealth.skippedAIs)].join(', ')}
              </div>
            )}
          </div>
        )}

        {/* Discussion Analysis Results */}
        {discussionAnalysis && !isDiscussing && (
          <div className="mt-4 p-4 bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold flex items-center gap-2 text-purple-300">
                <Sparkles className="w-4 h-4" />
                Discussion Analysis
              </h4>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  discussionAnalysis.qualityScore >= 0.7
                    ? 'bg-green-500/20 text-green-400'
                    : discussionAnalysis.qualityScore >= 0.5
                    ? 'bg-yellow-500/20 text-yellow-400'
                    : 'bg-red-500/20 text-red-400'
                }`}>
                  Quality: {Math.round(discussionAnalysis.qualityScore * 100)}%
                </span>
                {discussionAnalysis.consensusReached && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/20 text-green-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Consensus
                  </span>
                )}
              </div>
            </div>

            {/* Key Points */}
            {discussionAnalysis.keyPoints.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Key Points:</p>
                <ul className="text-xs space-y-1">
                  {discussionAnalysis.keyPoints.slice(0, 3).map((point, i) => (
                    <li key={i} className="text-foreground/80 pl-2 border-l-2 border-purple-500/50">
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Agreements & Disagreements */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {discussionAnalysis.agreements.length > 0 && (
                <div>
                  <p className="text-green-400/80 mb-1">Agreements:</p>
                  {discussionAnalysis.agreements.slice(0, 2).map((item, i) => (
                    <p key={i} className="text-foreground/70 truncate">{item}</p>
                  ))}
                </div>
              )}
              {discussionAnalysis.disagreements.length > 0 && (
                <div>
                  <p className="text-red-400/80 mb-1">Disagreements:</p>
                  {discussionAnalysis.disagreements.slice(0, 2).map((item, i) => (
                    <p key={i} className="text-foreground/70 truncate">{item}</p>
                  ))}
                </div>
              )}
            </div>

            {/* Conclusion */}
            {discussionAnalysis.conclusion && (
              <div className="pt-2 border-t border-border/50">
                <p className="text-xs text-muted-foreground mb-1">Conclusion:</p>
                <p className="text-sm text-foreground/90">{discussionAnalysis.conclusion}</p>
              </div>
            )}

            {/* Task Master Button */}
            {!taskMasterTask && (
              <button
                onClick={createTaskFromDiscussion}
                className="w-full mt-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <ClipboardList className="w-4 h-4" />
                Create Task Master Task
              </button>
            )}

            {/* Task Created */}
            {taskMasterTask && (
              <div className="mt-2 p-2 bg-blue-500/20 border border-blue-500/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-400" />
                  <span className="text-sm text-blue-300">Task Created</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">
                  ID: {taskMasterTask.id}
                </p>
                <p className="text-xs mt-1">
                  Priority: <span className={`font-medium ${
                    taskMasterTask.priority === 'critical' ? 'text-red-400' :
                    taskMasterTask.priority === 'high' ? 'text-orange-400' :
                    taskMasterTask.priority === 'medium' ? 'text-yellow-400' :
                    'text-green-400'
                  }`}>{taskMasterTask.priority}</span>
                </p>
              </div>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};
