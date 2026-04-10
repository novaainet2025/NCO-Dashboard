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

import React, { useState, useRef, useEffect, useCallback, useMemo, memo } from 'react';
import { Loader2, Play, Pause, MessageSquare, AlertCircle, Clock, Sparkles, CheckCircle2, ClipboardList, RefreshCw, XCircle, Shield, Wifi, WifiOff, FileText, Copy, Check, BookOpen, Database, Crown, ArrowRight, ListTodo, Users, Target } from 'lucide-react';
import { Link } from '@/components/common/Link';
import { MessageBubble } from '../shared/MessageBubble';
import { AIAvatar } from '../shared/AIAvatar';
import { chatSupervisor, type DiscussionAnalysis, type TaskMasterTask } from '@/lib/chat-supervisor';
import type { AIProvider } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { getSystemPrompt } from '@/lib/chat-config';
import { useRateLimitStore } from '@/stores/rate-limit-store';
import { collaborationService } from '@/lib/collaboration-service';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useRealtimeChatSession } from '@/hooks/useRealtimeChatSession';
import { convertSessionToPlan, savePlanToServer, type SessionData } from '@/lib/session-to-plan';
import { enhancePromptWithRAG, checkRAGAvailability } from '@/lib/chat-rag-enhancer';
import { useChatMemory } from '@/hooks/useChatMemory';
import { chatLogger } from '@/lib/logger';

// Round types for structured 3-round discussion framework
const ROUND_TYPES = [
  { name: 'Perspective', label: '관점 제시', instruction: '다음 구조로 답변하세요:\n1. **문제 정의**: 핵심 문제를 명확히 정의\n2. **가설**: 원인에 대한 초기 가설 (근거 포함)\n3. **조사 필요 항목**: 확인해야 할 파일/로그/설정' },
  { name: 'Response', label: '반론/보완', instruction: '다음 구조로 답변하세요:\n1. **동의 사항**: 이전 의견 중 동의하는 부분과 이유\n2. **반론/보완**: 빠진 관점이나 약점 지적\n3. **새로운 근거**: 이전에 언급되지 않은 구체적 데이터/코드' },
  { name: 'Synthesis', label: '결론 도출', instruction: '다음 구조로 답변하세요:\n1. **합의된 원인**: 확인된 근본 원인 정리\n2. **권장 해결 방안**: 구체적 수정사항 (파일명, 함수명)\n3. **실행 우선순위**: 즉시/단기/중기\n4. **검증 방법**: 수정 후 확인 방법' }
] as const;

// Chat API client with workspace support
const chatAPI = {
  async sendMessage(message: string, ai: string, workspace = 'NCO-Dashboard'): Promise<{ id: string; response: string; latency: number }> {
    const res = await fetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace, message, ai }),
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

const DiscussionChatComponent: React.FC<DiscussionChatProps> = ({ availableAIs }) => {
  // 🔥 워크스페이스 연동
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.name || 'NCO-Dashboard';

  // 🔥 Session Memory Hook - Discussion 세션 영속화
  const discussionSessionId = useMemo(
    () => `discussion_${workspaceId}_${Date.now().toString(36)}`,
    [workspaceId]
  );
  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    getContextForPrompt: getDiscussionContext,
    stats: memoryStats,
  } = useChatMemory(discussionSessionId, {
    autoLoad: false, // Discussion은 새 세션으로 시작
    maxMessages: 200, // Discussion은 더 많은 메시지 허용
  });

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
  const [createdPlanId, setCreatedPlanId] = useState<string | null>(null);
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [enableSupervisor, setEnableSupervisor] = useState(true);
  const [discussionHealth, setDiscussionHealth] = useState<DiscussionHealth | null>(null);
  const [lastError, setLastError] = useState<DiscussionError | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [useRealtimeMode, setUseRealtimeMode] = useState(true); // 🔥 Real-time mode toggle

  // 🔥 RAG Context Enhancement
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);
  const [ragSources, setRagSources] = useState<string[]>([]);

  // Check RAG availability on mount
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // 🔥 WebSocket Real-time Session Hook
  const {
    isConnected: wsConnected,
    isConnecting: wsConnecting,
    connectionError: wsError,
    sessionId: wsSessionId,
    isActive: wsActive,
    currentSpeaker: wsCurrentSpeaker,
    messages: wsMessages,
    streamingContent,
    streamingAI,
    commanderConclusion: wsCommanderConclusion,
    isSessionCompleted: wsSessionCompleted,
    createSession,
    startSession: startWsSession,
    pauseSession: pauseWsSession,
    resumeSession: resumeWsSession,
    endSession: endWsSession,
    clearConclusion: clearWsConclusion,
    disconnect: disconnectWs,
  } = useRealtimeChatSession({
    onMessage: (msg) => {
      // Real-time message received - sync with local state
      setMessages(prev => {
        // Avoid duplicates
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    },
    onStreamingToken: (token) => {
      // Update current AI from streaming
      if (token.ai && !token.isComplete) {
        setCurrentAI(token.ai);
      }
    },
    onSessionComplete: (data) => {
      setIsDiscussing(false);
      setIsPaused(false);
      setCurrentAI(null);
      // Analyze with supervisor
      if (enableSupervisor && data.messages.length > 1) {
        analyzeDiscussionResults(data.messages);
      }
      // Commander conclusion is now available via wsCommanderConclusion
      if (data.commanderConclusion) {
        chatLogger.debug('[DiscussionChat] Commander conclusion received:', data.commanderConclusion.content.substring(0, 100));
      }
    },
    onError: (error) => {
      setLastError({
        type: 'unknown',
        ai: wsCurrentSpeaker || 'gemini' as AIProvider,
        message: error,
        retryable: true,
      });
    },
  });

  // Refs for stable access in async functions
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const isPausedRef = useRef(false);
  const topicRef = useRef<string>(''); // RAG-enhanced topic storage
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

  // 🔥 Session Memory: 메시지 변경 시 자동 저장
  const lastSavedMessageIdRef = useRef<string | null>(null);
  useEffect(() => {
    // 새 메시지만 저장 (마지막 저장된 ID 이후)
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.id !== lastSavedMessageIdRef.current) {
      lastSavedMessageIdRef.current = lastMsg.id;
      // 역할에 따라 저장
      if (lastMsg.role === 'user') {
        saveUserMessageToMemory(lastMsg.content, { topic: topic }).catch(() => {});
      } else if (lastMsg.role === 'assistant' && lastMsg.ai) {
        saveAssistantMessageToMemory(lastMsg.content, lastMsg.ai as AIProvider, { round: roundsCompleted }).catch(() => {});
      }
    }
  }, [messages, topic, roundsCompleted, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  // 중앙화된 rate limit 체크
  const { isProviderLimited } = useRateLimitStore();

  // Memoize AI filtering to prevent unnecessary recalculations
  const { allRunningAIs, runningAIs, rateLimitedAIs } = useMemo(() => {
    const allRunning = availableAIs.filter(ai => ai.isRunning && ai.id !== 'auto');
    const running = allRunning.filter(ai => {
      const providerId = ai.id as AIProvider;
      return !ai.isRateLimited && !isProviderLimited(providerId);
    });
    const rateLimited = allRunning.filter(ai => {
      const providerId = ai.id as AIProvider;
      return ai.isRateLimited || isProviderLimited(providerId);
    });
    return { allRunningAIs: allRunning, runningAIs: running, rateLimitedAIs: rateLimited };
  }, [availableAIs, isProviderLimited]);

  // Rate limit 쿨다운 시간 포맷 (API format: retry_at, Legacy format: resetIn/resetTime) - memoized
  const formatCooldown = useCallback((info: AIInfo['rateLimitInfo']): string => {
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
  }, []);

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
      // [REMOVED] chatLogger.debug(`[DiscussionChat] Filtered out rate-limited AIs: ${selectedAIs.length} → ${validSelected.length}`);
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

  const toggleAI = useCallback((aiId: AIProvider) => {
    setSelectedAIs(prev => {
      if (prev.includes(aiId)) {
        return prev.filter(id => id !== aiId);
      }
      // 모든 AI 선택 가능 (제한 없음)
      return [...prev, aiId];
    });
  }, []);

  const startDiscussion = async () => {
    if (!topic.trim() || isDiscussing || selectedAIs.length < 2) return;

    setIsDiscussing(true);
    setIsPaused(false);
    setMessages([]);
    setCurrentTurn(0);
    setRoundsCompleted(0);
    setRagSources([]);

    // 🔥 RAG Enhancement: Enhance topic with knowledge base context
    let enhancedTopic = topic.trim();
    if (useRAG && isRAGAvailable) {
      try {
        const { enhanced, ragUsed, sources } = await enhancePromptWithRAG(topic.trim());
        if (ragUsed) {
          enhancedTopic = enhanced;
          setRagSources(sources);
          chatLogger.debug('[DiscussionChat] RAG context added from sources:', sources);
        }
      } catch (error) {
        chatLogger.warn('[DiscussionChat] RAG enhancement failed:', error);
      }
    }

    // Store enhanced topic for discussion rounds
    topicRef.current = enhancedTopic;

    // 🔥 협업 세션 시작
    collaborationService.startSession('discussion', selectedAIs, `AI 토론: ${topic.substring(0, 50)}...`).catch((err) => chatLogger.warn('startSession error', err));

    // Add topic message (show original topic to user)
    const topicMsg: ChatMessage = {
      id: `topic_${Date.now()}`,
      workspaceId,
      role: 'assistant',
      content: `Discussion Topic: ${topic}${ragSources.length > 0 ? `\n📚 RAG: ${ragSources.length} sources` : ''}`,
      timestamp: Date.now(),
      metadata: { isTopic: true, ragUsed: ragSources.length > 0 }
    };
    setMessages([topicMsg]);

    // Reset analysis state
    setDiscussionAnalysis(null);
    setTaskMasterTask(null);
    setCreatedPlanId(null);
    setPlanError(null);

    // 🔥 Use WebSocket real-time mode if enabled and connected
    if (useRealtimeMode && wsConnected) {
      try {
        // Create a new WebSocket session
        const sessionId = await createSession({
          topic,
          participants: selectedAIs,
          mode: 'discussion',
          workspaceId,
          maxRounds,
        });

        if (sessionId) {
          chatLogger.debug('[DiscussionChat] WebSocket session created:', sessionId);
          // Start the real-time discussion via WebSocket
          startWsSession();
          return; // Exit - WebSocket callbacks will handle the rest
        }
      } catch (error) {
        chatLogger.warn('[DiscussionChat] WebSocket session failed, falling back to HTTP:', error);
        // Fall through to HTTP-based discussion
      }
    }

    // Fallback: Start HTTP-based discussion rounds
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
      // [REMOVED] chatLogger.error('[DiscussionChat] Analysis failed:', error);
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

  // Create Plan from discussion session
  const createPlanFromDiscussion = async () => {
    if (messages.length < 2) {
      setPlanError('Not enough messages to create a plan');
      return;
    }

    if (!topic || topic.trim().length === 0) {
      setPlanError('토론 제목이 필요합니다. 제목을 입력해주세요.');
      return;
    }

    setIsCreatingPlan(true);
    setPlanError(null);

    try {
      // Use actual session ID if available, otherwise generate one
      const actualSessionId = wsSessionId || `disc_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
      
      chatLogger.debug('[DiscussionChat] Creating plan from discussion:', {
        sessionId: actualSessionId,
        topic,
        messageCount: messages.length,
        participants: selectedAIs,
      });

      // Build session data for conversion
      const sessionData: SessionData = {
        id: actualSessionId,
        topic: topic.trim(), // 토론 제목 사용 (공백 제거)
        mode: 'discussion',
        participants: selectedAIs.length > 0 ? selectedAIs : ['claude-code', 'gemini'],
        messages,
        workspaceId,
        conclusions: discussionAnalysis?.keyPoints || [],
        consensusReached: discussionAnalysis?.consensusReached || false,
        qualityScore: discussionAnalysis?.qualityScore,
      };

      // Convert session to plan
      const { plan, completenessScore, warnings } = convertSessionToPlan(sessionData, {
        includeMessages: true, // 전체 메시지를 discussionHistory에 포함
      });

      // Log warnings if any
      if (warnings.length > 0) {
        chatLogger.warn('[DiscussionChat] Plan creation warnings:', warnings);
      }

      chatLogger.debug(`[DiscussionChat] Plan generated:`, {
        title: plan.title,
        completenessScore: `${completenessScore}%`,
        hasDiscussionHistory: !!plan.discussionHistory,
        discussionHistoryLength: plan.discussionHistory?.length || 0,
      });

      // Save to server
      const result = await savePlanToServer(plan);

      if (result.success && result.planId) {
        setCreatedPlanId(result.planId);
        chatLogger.debug('[DiscussionChat] Plan saved successfully:', result.planId);
        // Clear any previous errors
        setPlanError(null);
      } else {
        const errorMessage = result.error || 'Failed to save plan';
        chatLogger.error('[DiscussionChat] Plan save failed:', errorMessage);
        throw new Error(errorMessage);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      chatLogger.error('[DiscussionChat] Failed to create plan:', errorMsg, error);
      setPlanError(`Plan 등록 실패: ${errorMsg}`);
    } finally {
      setIsCreatingPlan(false);
    }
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
        // [REMOVED] chatLogger.warn(`[DiscussionChat] ${aiId} is no longer healthy, skipping`);
        healthRef.current.skippedAIs.push(aiId);
        return { success: false, error: { type: 'rate_limit', ai: aiId, message: 'AI became rate limited', retryable: false } };
      }

      try {
        if (attempt > 0) {
          // [REMOVED] chatLogger.debug(`[DiscussionChat] Retry ${attempt}/${maxRetries} for ${aiId}`);
          healthRef.current.retriedTurns++;
          setRetryCount(prev => prev + 1);
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Backoff
        }

        // Use chat API with workspace
        const result = await chatAPI.sendMessage(prompt, aiId, workspaceId);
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
        // [REMOVED] chatLogger.error(`[DiscussionChat] Error from ${aiId} (attempt ${attempt + 1}):`, classifiedError);

        // Don't retry rate limits
        if (!classifiedError.retryable || attempt === maxRetries) {
          healthRef.current.failedTurns++;
          return { success: false, error: classifiedError };
        }
      }
    }

    return { success: false, error: { type: 'unknown', ai: aiId, message: 'Max retries exceeded', retryable: false } };
  }, [isAIHealthy, classifyError]);

  // Context cache for round optimization
  const contextCacheRef = useRef<Map<string, { context: string; messageHash: string }>>(new Map());

  // Hash messages for cache validation
  const hashMessages = useCallback((msgs: ChatMessage[]): string => {
    return msgs.slice(-10).map(m => m.id).join('|');
  }, []);

  // Build context with caching
  const buildRoundContext = useCallback((msgs: ChatMessage[], round: number): string => {
    const messageHash = hashMessages(msgs);
    const cacheKey = `round_${round}`;
    const cached = contextCacheRef.current.get(cacheKey);

    if (cached && cached.messageHash === messageHash) {
      return cached.context;
    }

    const context = msgs
      .filter(m => !m.metadata?.isTopic)
      .slice(-10)
      .map(m => {
        // Sanitize: strip echoed prompts and metadata from content
        let content = m.content;
        content = content.replace(/\[당신의 역할: [^\]]+\]\n[\s\S]*?\n\n/g, '');
        content = content.replace(/\[토론 주제\]\n[^\n]+\n*/g, '');
        content = content.replace(/\[이전 토론 내용\]\n[\s\S]*?(?=\n\n\[|$)/g, '');
        content = content.replace(/\[라운드 \d+\/?\d* - [^\]]+\]\n[^\n]*\n*/g, '');
        content = content.replace(/\[라운드 \d+: [^\]]+\]\n[^\n]*\n*/g, '');
        content = content.replace(/\[필수 준수사항\]\n(?:- [^\n]*\n)*/g, '');
        content = content.replace(/이를 바탕으로 의견을 제시해주세요\.\n*/g, '');
        content = content.replace(/\n{3,}/g, '\n\n').trim();
        return `${m.ai || 'User'}: ${content}`;
      })
      .join('\n\n');

    contextCacheRef.current.set(cacheKey, { context, messageHash });
    return context;
  }, [hashMessages]);

  // Main discussion loop with PARALLEL execution optimization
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

    // Clear context cache
    contextCacheRef.current.clear();

    // Create abort controller for this discussion
    abortControllerRef.current = new AbortController();

    try {
      for (let round = 0; round < maxRounds; round++) {
        // Check if should stop
        if (isPausedRef.current || abortControllerRef.current?.signal.aborted) {
          break;
        }

        setRoundsCompleted(round);

        // Get currently healthy AIs
        const healthyAIs = getHealthySelectedAIs();
        if (healthyAIs.length < 2) {
          setLastError({
            type: 'rate_limit',
            ai: 'gemini' as AIProvider,
            message: 'Not enough healthy AIs to continue discussion',
            retryable: false
          });
          break;
        }

        // Build context ONCE per round (optimization)
        const currentMessages = messagesRef.current;
        const context = buildRoundContext(currentMessages, round);
        const systemPrompt = getSystemPrompt('discussion');
        const roundType = ROUND_TYPES[Math.min(round, ROUND_TYPES.length - 1)];

        // Round-specific instruction (built once)
        let roundInstruction: string;
        if (round === 0) {
          roundInstruction = '당신의 초기 관점을 제시해주세요. ' + roundType.instruction;
        } else if (round === 1) {
          roundInstruction = '이전 의견들에 대해 반론하거나 보완해주세요. ' + roundType.instruction;
        } else {
          roundInstruction = '모든 의견을 종합하여 결론을 도출해주세요. ' + roundType.instruction;
        }

        // Filter healthy AIs for this round
        const aisForRound = selectedAIs.filter(aiId => isAIHealthy(aiId));
        healthRef.current.totalTurns += aisForRound.length;

        // Track skipped AIs
        const skippedThisRound = selectedAIs.filter(aiId => !isAIHealthy(aiId));
        healthRef.current.skippedAIs.push(...skippedThisRound);

        // Set UI to show all AIs processing
        setCurrentTurn(0);
        setCurrentAI(aisForRound[0] || null);

        // 🚀 PARALLEL EXECUTION: Execute all AI turns simultaneously
        const aiPromises = aisForRound.map(async (aiId, i) => {
          // Check if aborted
          if (isPausedRef.current || abortControllerRef.current?.signal.aborted) {
            return { aiId, success: false, error: { type: 'unknown' as const, ai: aiId, message: 'Aborted', retryable: false } };
          }

          // 구조화된 프롬프트 빌드 (역할 배정 + 범위 제약 포함)
          const promptParts: string[] = [];

          // 시스템 프롬프트
          promptParts.push(systemPrompt);
          promptParts.push('');

          // 토론 주제
          promptParts.push(`[토론 주제]`);
          promptParts.push(topic);
          promptParts.push('');

          // 🔒 BLIND ROUND 1: No previous AI responses shown (prevents echo chamber)
          // Round 2+: Show previous context for cross-examination
          if (round === 0) {
            // Round 1 (0-indexed): Each AI thinks independently
            // Only preAnalysis/diagnostic data is included (via systemPrompt), NOT other AI responses
          } else if (context) {
            promptParts.push(`[이전 토론 내용]`);
            promptParts.push(context);
            promptParts.push('');
          }

          // 라운드 지시
          promptParts.push(`[라운드 ${round + 1}: ${roundType.label}]`);
          promptParts.push(roundInstruction);
          promptParts.push('');

          // 범위 제약 (주제 이탈 방지 가드레일)
          promptParts.push(`[필수 준수사항]`);
          promptParts.push(`- 토론 주제의 범위 안에서만 답변하세요.`);
          promptParts.push(`- 주제와 무관한 새로운 도구/시스템 개발 제안은 금지합니다.`);
          promptParts.push(`- 구체적 근거(파일명, 함수명, 코드)를 포함하여 답변하세요.`);

          const prompt = promptParts.join('\n');

          const result = await executeAITurn(aiId, prompt, round, i);
          return { aiId, ...result, turn: i };
        });

        // Wait for all AI responses in parallel
        const results = await Promise.allSettled(aiPromises);

        // Process results and update messages
        const newMessages: ChatMessage[] = [];

        for (const settledResult of results) {
          if (settledResult.status === 'fulfilled') {
            const resultValue = settledResult.value;
            const { aiId, success } = resultValue;
            const response = 'response' in resultValue ? resultValue.response : undefined;
            const error = 'error' in resultValue ? resultValue.error : undefined;
            const turn = 'turn' in resultValue ? resultValue.turn : 0;

            if (success && response) {
              const aiMessage: ChatMessage = {
                id: `msg_${Date.now()}_${aiId}_r${round}_t${turn}`,
                workspaceId,
                role: 'assistant',
                content: response,
                timestamp: Date.now(),
                ai: aiId,
                metadata: { round, turn, responseTime: healthRef.current.averageResponseTime }
              };
              newMessages.push(aiMessage);
              setLastError(null);

              // 협업 메시지 기록
              collaborationService.addMessage(aiId, 'discussion', response.substring(0, 300), 'response').catch(() => {});
            } else if (error) {
              setLastError(error);

              if (error.type !== 'rate_limit') {
                const errorMsg: ChatMessage = {
                  id: `error_${Date.now()}_${aiId}`,
                  workspaceId,
                  role: 'assistant',
                  content: `[${error.type}: ${aiId} - ${error.message}]`,
                  timestamp: Date.now(),
                  ai: aiId,
                  metadata: { error: true, errorType: error.type }
                };
                newMessages.push(errorMsg);
              }
            }
          }
        }

        // Batch update messages (more efficient than individual updates)
        if (newMessages.length > 0) {
          setMessages(prev => [...prev, ...newMessages]);
        }

        // Short delay between rounds (not between AI turns - parallel!)
        if (round < maxRounds - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      // Update health state
      setDiscussionHealth({ ...healthRef.current });

      // Analyze results with Supervisor using ref for current messages
      if (enableSupervisor && messagesRef.current.length > 1) {
        await analyzeDiscussionResults(messagesRef.current);
      }

    } catch (error) {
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

      // 협업 세션 완료
      collaborationService.completeSession(
        `${selectedAIs.length}개 AI, ${maxRounds} 라운드 토론 완료 (성공: ${healthRef.current.successfulTurns}, 실패: ${healthRef.current.failedTurns})`
      ).catch(() => {});
    }
  }, [maxRounds, selectedAIs, topic, enableSupervisor, getHealthySelectedAIs, isAIHealthy, executeAITurn, analyzeDiscussionResults, buildRoundContext]);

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
     
  }, [isDiscussing, messageCount, enableSupervisor, discussionAnalysis, isAnalyzing]);

  const togglePause = useCallback(() => {
    const newPausedState = !isPaused;
    setIsPaused(newPausedState);

    // 🔥 Sync with WebSocket session if active
    if (useRealtimeMode && wsSessionId) {
      if (newPausedState) {
        pauseWsSession();
      } else {
        resumeWsSession();
      }
    }
  }, [isPaused, useRealtimeMode, wsSessionId, pauseWsSession, resumeWsSession]);

  // Stop discussion completely
  const stopDiscussion = useCallback(() => {
    // 🔥 End WebSocket session if active
    if (useRealtimeMode && wsSessionId) {
      endWsSession();
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsDiscussing(false);
    setIsPaused(false);
    setCurrentAI(null);
  }, [useRealtimeMode, wsSessionId, endWsSession]);

  const [copiedAnalysis, setCopiedAnalysis] = useState(false);

  // Copy analysis content to clipboard
  const copyAnalysis = useCallback(() => {
    if (!discussionAnalysis) return;

    const lines = [
      `# Discussion Analysis: ${topic}`,
      `Quality Score: ${Math.round(discussionAnalysis.qualityScore * 100)}%`,
      `Consensus Reached: ${discussionAnalysis.consensusReached ? 'Yes' : 'No'}`,
      '',
      '## Key Points',
      ...discussionAnalysis.keyPoints.map(p => `- ${p}`),
      '',
      '## Agreements',
      ...discussionAnalysis.agreements.map(p => `- ${p}`),
      '',
      '## Disagreements',
      ...discussionAnalysis.disagreements.map(p => `- ${p}`),
      '',
      '## Conclusion',
      discussionAnalysis.conclusion || 'No conclusion reached.'
    ];

    const content = lines.join('\n');
    navigator.clipboard.writeText(content).then(() => {
      setCopiedAnalysis(true);
      setTimeout(() => setCopiedAnalysis(false), 2000);
    });
  }, [discussionAnalysis, topic]);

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

        {/* Rounds & Configuration */}
        <div className="flex items-center justify-between flex-wrap gap-2">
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
          <div className="flex items-center gap-3">
            {/* 🔥 Real-time Mode Toggle */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useRealtimeMode}
                onChange={(e) => setUseRealtimeMode(e.target.checked)}
                disabled={isDiscussing}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                {wsConnected ? (
                  <Wifi className="w-3 h-3 text-green-400" />
                ) : wsConnecting ? (
                  <Loader2 className="w-3 h-3 text-yellow-400 animate-spin" />
                ) : (
                  <WifiOff className="w-3 h-3 text-red-400" />
                )}
                Real-time
              </span>
            </label>
            {/* 🔥 RAG Context Toggle */}
            <label className="flex items-center gap-2 cursor-pointer" title={isRAGAvailable ? 'RAG 지식 기반 컨텍스트 사용' : 'RAG 서비스 연결 안됨'}>
              <input
                type="checkbox"
                checked={useRAG && isRAGAvailable}
                onChange={(e) => setUseRAG(e.target.checked)}
                disabled={isDiscussing || !isRAGAvailable}
                className="w-4 h-4 rounded border-border"
              />
              <span className={`text-xs font-medium flex items-center gap-1 ${useRAG && isRAGAvailable ? 'text-green-400' : 'text-muted-foreground'} ${!isRAGAvailable ? 'opacity-50' : ''}`}>
                <BookOpen className="w-3 h-3" />
                RAG
              </span>
            </label>
            {/* Supervisor Toggle */}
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
        </div>

        {/* 🔥 WebSocket Connection Status */}
        {useRealtimeMode && (
          <div className={`text-xs p-2 rounded-lg flex items-center gap-2 ${
            wsConnected ? 'bg-green-500/10 text-green-400 border border-green-500/30' :
            wsConnecting ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30' :
            'bg-red-500/10 text-red-400 border border-red-500/30'
          }`}>
            {wsConnected ? (
              <>
                <Wifi className="w-4 h-4" />
                <span>WebSocket connected {wsSessionId ? `(Session: ${wsSessionId.slice(0, 8)}...)` : ''}</span>
              </>
            ) : wsConnecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Connecting to real-time server...</span>
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4" />
                <span>WebSocket disconnected {wsError ? `- ${wsError}` : '(will use HTTP fallback)'}</span>
              </>
            )}
          </div>
        )}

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
            data-testid="chat-input"
            aria-label="Discussion topic input"
          />
        </div>

        {/* Controls */}
        <div className="flex gap-2">
          {!isDiscussing ? (
            <button
              onClick={startDiscussion}
              disabled={!topic.trim() || selectedAIs.length < 2}
              className="flex-1 bg-purple-600 hover:bg-purple-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 flex items-center justify-center gap-2 transition-colors"
              data-testid="chat-send-button"
              aria-label="Start discussion"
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

        {/* Status with Health Info and Round Type */}
        {isDiscussing && (
          <div className="text-xs text-center space-y-1">
            {/* Round Type Indicator */}
            <div className="flex items-center justify-center gap-2">
              <span className={`px-2 py-0.5 rounded-full font-medium ${
                roundsCompleted === 0 ? 'bg-blue-500/20 text-blue-400' :
                roundsCompleted === 1 ? 'bg-orange-500/20 text-orange-400' :
                'bg-green-500/20 text-green-400'
              }`}>
                {ROUND_TYPES[Math.min(roundsCompleted, ROUND_TYPES.length - 1)].name}
              </span>
              <span className="text-muted-foreground">
                ({ROUND_TYPES[Math.min(roundsCompleted, ROUND_TYPES.length - 1)].label})
              </span>
            </div>
            {/* Round Progress */}
            <div className="text-muted-foreground">
              Round {roundsCompleted + 1}/{maxRounds} •
              Current: <span className="font-medium text-foreground">{currentAI || selectedAIs[currentTurn] || 'N/A'}</span>
              {isPaused && <span className="text-orange-400"> (Paused)</span>}
            </div>
            {/* Round Instruction */}
            <div className="text-muted-foreground/70 italic">
              {ROUND_TYPES[Math.min(roundsCompleted, ROUND_TYPES.length - 1)].instruction}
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

        {/* 🔥 Real-time Streaming Content Display */}
        {isDiscussing && !isPaused && streamingContent && streamingAI && useRealtimeMode && (
          <div className="p-3 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <AIAvatar ai={streamingAI} size="sm" />
              <span className="text-sm font-medium text-blue-300">{streamingAI}</span>
              <Wifi className="w-3 h-3 text-green-400 animate-pulse" />
              <span className="text-xs text-green-400">streaming...</span>
            </div>
            <p className="text-sm text-foreground/90 whitespace-pre-wrap">
              {streamingContent}
              <span className="inline-block w-2 h-4 bg-blue-400 animate-pulse ml-0.5" />
            </p>
          </div>
        )}

        {/* Thinking Indicator (for non-streaming or fallback) */}
        {isDiscussing && !isPaused && (!streamingContent || !useRealtimeMode) && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2 px-4 py-2 bg-muted rounded-full">
              <AIAvatar ai={currentAI || selectedAIs[currentTurn]} size="sm" />
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">{currentAI || selectedAIs[currentTurn]} is thinking...</span>
              {useRealtimeMode && wsConnected && (
                <Wifi className="w-3 h-3 text-green-400" />
              )}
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

        {/* 🎖️ Commander Conclusion Panel (NEW - P0 MANDATORY) */}
        {wsCommanderConclusion && wsSessionCompleted && !isDiscussing && (
          <div className="mt-4 p-4 bg-gradient-to-br from-amber-500/20 via-yellow-500/10 to-orange-500/20 border-2 border-amber-500/50 rounded-xl space-y-4 relative">
            {/* Header with Crown Icon */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/30 rounded-full">
                  <Crown className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    지휘관 최종 결론
                    <span className="text-xs font-normal text-amber-400/70">
                      (Commander Conclusion)
                    </span>
                  </h4>
                  <p className="text-xs text-amber-400/80">
                    {wsCommanderConclusion.commanderName} • {new Date(wsCommanderConclusion.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 bg-amber-500/30 text-amber-300 text-xs font-bold rounded-full border border-amber-500/50">
                P0 필수 확인
              </span>
            </div>

            {/* Conclusion Content */}
            <div className="p-3 bg-background/50 rounded-lg border border-amber-500/30">
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {wsCommanderConclusion.content}
              </p>
            </div>

            {/* Agreements & Disagreements */}
            {(wsCommanderConclusion.agreements?.length || wsCommanderConclusion.disagreements?.length) && (
              <div className="grid grid-cols-2 gap-3">
                {wsCommanderConclusion.agreements && wsCommanderConclusion.agreements.length > 0 && (
                  <div className="p-2 bg-green-500/10 rounded-lg border border-green-500/30">
                    <p className="text-xs font-medium text-green-400 mb-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> 합의 사항
                    </p>
                    <ul className="text-xs text-green-300/80 space-y-1">
                      {wsCommanderConclusion.agreements.slice(0, 3).map((item, i) => (
                        <li key={i} className="truncate">• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {wsCommanderConclusion.disagreements && wsCommanderConclusion.disagreements.length > 0 && (
                  <div className="p-2 bg-red-500/10 rounded-lg border border-red-500/30">
                    <p className="text-xs font-medium text-red-400 mb-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> 이견 사항
                    </p>
                    <ul className="text-xs text-red-300/80 space-y-1">
                      {wsCommanderConclusion.disagreements.slice(0, 3).map((item, i) => (
                        <li key={i} className="truncate">• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Next Actions (후속 작업 제안) */}
            <div className="p-3 bg-blue-500/10 rounded-lg border border-blue-500/30">
              <p className="text-xs font-bold text-blue-400 mb-2 flex items-center gap-2">
                <Target className="w-4 h-4" />
                후속 작업 제안 (Next Actions)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={createPlanFromDiscussion}
                  disabled={isCreatingPlan || createdPlanId !== null}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-600/50 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  {createdPlanId ? 'Plan 생성됨' : 'Plan 생성'}
                </button>
                <button
                  onClick={createTaskFromDiscussion}
                  disabled={!discussionAnalysis || taskMasterTask !== null}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/50 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  <ListTodo className="w-4 h-4" />
                  {taskMasterTask ? 'Task 생성됨' : 'Task 생성'}
                </button>
                <button
                  onClick={() => {
                    // Start new discussion with more participants
                    clearWsConclusion();
                    setMessages([]);
                    setDiscussionAnalysis(null);
                    setTopic('');
                  }}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  <Users className="w-4 h-4" />
                  추가 토론
                </button>
                <button
                  onClick={() => {
                    // Copy conclusion to clipboard (enhanced format)
                    const parts = [
                      `# 지휘관 결론 (Commander Conclusion)`,
                      ``,
                      `## 결론 내용`,
                      wsCommanderConclusion.content,
                      ``,
                      `## 지휘관 정보`,
                      `- 이름: ${wsCommanderConclusion.commanderName}`,
                      `- ID: ${wsCommanderConclusion.commanderId}`,
                      `- 시간: ${new Date(wsCommanderConclusion.timestamp).toLocaleString()}`,
                    ];

                    if (wsCommanderConclusion.agreements?.length) {
                      parts.push(``);
                      parts.push(`## 합의 사항`);
                      wsCommanderConclusion.agreements.forEach((item, i) => {
                        parts.push(`${i + 1}. ${item}`);
                      });
                    }

                    if (wsCommanderConclusion.disagreements?.length) {
                      parts.push(``);
                      parts.push(`## 이견 사항`);
                      wsCommanderConclusion.disagreements.forEach((item, i) => {
                        parts.push(`${i + 1}. ${item}`);
                      });
                    }

                    if (wsCommanderConclusion.nextActions?.length) {
                      parts.push(``);
                      parts.push(`## 후속 작업`);
                      wsCommanderConclusion.nextActions.forEach((item, i) => {
                        parts.push(`${i + 1}. ${item}`);
                      });
                    }

                    navigator.clipboard.writeText(parts.join('\n'));
                  }}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-gray-600 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition-colors"
                >
                  <Copy className="w-4 h-4" />
                  결론 복사
                </button>
              </div>
            </div>

            {/* Mandatory Confirmation Notice */}
            <div className="flex items-center gap-2 p-2 bg-amber-500/10 rounded-lg border border-amber-500/30 text-xs text-amber-400">
              <Shield className="w-4 h-4 flex-shrink-0" />
              <span>
                <strong>P0 규칙:</strong> 지휘관 결론 확인 완료. 위 후속 작업 중 하나를 선택하여 진행하세요.
              </span>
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
              <div className="mt-4 p-4 bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-xl space-y-3 relative group">
                {/* Copy Analysis Button */}
                <button
                  onClick={copyAnalysis}
                  className="absolute top-4 right-4 p-1.5 rounded-lg bg-background/50 hover:bg-background/80 text-muted-foreground hover:text-foreground transition-all opacity-0 group-hover:opacity-100"
                  title="Copy analysis report"
                >
                  {copiedAnalysis ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                </button>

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

            {/* Action Buttons */}
            <div className="flex gap-2 mt-2">
              {/* Task Master Button */}
              {!taskMasterTask && (
                <button
                  onClick={createTaskFromDiscussion}
                  className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <ClipboardList className="w-4 h-4" />
                  Create Task
                </button>
              )}

              {/* Create Plan Button */}
              {!createdPlanId && (
                <button
                  onClick={createPlanFromDiscussion}
                  disabled={isCreatingPlan || messages.length < 2}
                  className="flex-1 px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  {isCreatingPlan ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      Create Plan
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Plan Error */}
            {planError && (
              <div className="mt-2 p-2 bg-red-500/20 border border-red-500/30 rounded-lg text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {planError}
              </div>
            )}

            {/* Plan Created */}
            {createdPlanId && (
              <div className="mt-2 p-2 bg-purple-500/20 border border-purple-500/30 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-400" />
                  <span className="text-sm text-purple-300">Plan Created</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">
                  ID: {createdPlanId}
                </p>
                <Link
                  to={`/plan?id=${createdPlanId}`}
                  className="text-xs text-purple-400 hover:text-purple-300 mt-1 inline-block"
                >
                  View Plan →
                </Link>
              </div>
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

// React.memo with custom comparison for DiscussionChat
export const DiscussionChat = memo(DiscussionChatComponent, (prevProps, nextProps) => {
  // Only re-render if the list of available AIs changes meaningfully
  if (prevProps.availableAIs.length !== nextProps.availableAIs.length) return false;

  // Check if any AI's running or rate-limited status changed
  for (let i = 0; i < prevProps.availableAIs.length; i++) {
    const prev = prevProps.availableAIs[i];
    const next = nextProps.availableAIs[i];
    if (
      prev.id !== next.id ||
      prev.isRunning !== next.isRunning ||
      prev.isRateLimited !== next.isRateLimited
    ) {
      return false;
    }
  }

  return true;
});
