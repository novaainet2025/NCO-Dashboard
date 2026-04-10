/**
 * ParallelChat - Parallel Multi-AI Response Mode (with Supervisor)
 * Send query to multiple AIs simultaneously with intelligent task distribution
 *
 * Features:
 * - Supervisor AI가 작업 분배 (중복/충돌 방지)
 * - 감독관 AI 표시 및 최종 결론 요약
 * - 성공/실패 AI 체크 및 보고
 * - Rate Limited AI 제외 및 시각적 표시
 * - 프로젝트 컨텍스트 전달 옵션
 */

import React, { useState, useRef, useEffect, useCallback, useMemo, memo } from 'react';
import { Send, Loader2, AlertCircle, Clock, XCircle, Sparkles, Shield, CheckCircle2, XOctagon, Crown, FileCode, ChevronDown, ChevronUp, Wifi, WifiOff, FileText, BookOpen, Database } from 'lucide-react';
import { Link } from '@/components/common/Link';
import { ResponseGrid } from '../shared/ResponseGrid';
import type { AIProvider } from '@/lib/nco-client';
import type { ChatMessage, AIInfo } from '@/types/chat';
import { useRateLimitStore } from '@/stores/rate-limit-store';
import { useWorkspace } from '@/context/WorkspaceContext';
import { enhancePromptWithRAG, checkRAGAvailability } from '@/lib/chat-rag-enhancer';
import { useChatMemory } from '@/hooks/useChatMemory';
import {
  getParallelSupervisor,
  executeSupervisedParallel,
  type WorkerResult,
  type SupervisedResult,
  type DistributionPlan
} from '@/lib/parallel-supervisor';
import { collaborationService } from '@/lib/collaboration-service';
import { useRealtimeChatSession } from '@/hooks/useRealtimeChatSession';
import { convertSessionToPlan, savePlanToServer, type SessionData } from '@/lib/session-to-plan';
import { chatLogger } from '@/lib/logger';

// AI별 타임아웃 설정 (ms) - 8개 AI 지원
const AI_TIMEOUTS: Record<string, number> = {
  'ollama': 60000,        // 1분 - 로컬 모델, 빠름
  'codex': 90000,         // 1.5분
  'gemini': 120000,       // 2분
  'gemini-api': 120000,   // 2분 - Gemini API
  'copilot': 90000,       // 1.5분
  'cursor-agent': 90000,  // 1.5분
  'claude-code': 180000,  // 3분 - 가장 느림
  'aider': 150000,        // 2.5분 - 코드 편집 특화
  'default': 120000       // 기본 2분
};

// 프롬프트 기반 타임아웃 계산
function calculateTimeout(prompt: string, ai: string): number {
  const baseTimeout = AI_TIMEOUTS[ai] || AI_TIMEOUTS['default'];

  // 프롬프트 길이에 따른 보정 (1000자당 10% 추가, 최대 50%)
  const lengthMultiplier = Math.min(1.5, 1 + (prompt.length / 1000) * 0.1);

  // 코드 관련 키워드가 있으면 20% 추가
  const codeKeywords = ['implement', 'code', 'function', 'class', 'write', 'create', 'debug', 'fix'];
  const hasCodeKeywords = codeKeywords.some(kw => prompt.toLowerCase().includes(kw));
  const codeMultiplier = hasCodeKeywords ? 1.2 : 1;

  return Math.floor(baseTimeout * lengthMultiplier * codeMultiplier);
}

// 🔥 현재 세션 ID (병렬 채팅용)
let currentParallelSessionId: string | null = null;

// Global parallel timeout (3 minutes max for entire operation)
const GLOBAL_PARALLEL_TIMEOUT = 180000;

/**
 * Score a response based on quality metrics (0-100)
 */
function scoreResponse(response: string): number {
  let score = 0;
  // Length score (max 30)
  score += Math.min(30, response.length / 100);
  // Has code blocks (20 points)
  if (response.includes('```')) score += 20;
  // Has structured points/bullets (20 points)
  if (/[-•*]\s+\w/.test(response) || /\d+\.\s+\w/.test(response)) score += 20;
  // Has Korean explanation (15 points)
  if (/[가-힣]{10,}/.test(response)) score += 15;
  // Has examples (15 points)
  if (/예시|example|예를 들어/i.test(response)) score += 15;
  return Math.min(100, Math.round(score));
}

// Chat API client with adaptive timeout and retry
const chatAPI = {
  async sendMessage(
    message: string,
    ai: string,
    options: {
      maxRetries?: number;
      supervisorMode?: boolean;
      sessionId?: string;
      mode?: string;
      externalSignal?: AbortSignal;  // External abort signal for cancel
    } = {}
  ): Promise<{ id: string; response: string; latency: number }> {
    const { maxRetries = 1, supervisorMode = false, sessionId, mode = 'parallel', externalSignal } = options;
    const dynamicTimeout = calculateTimeout(message, ai);
    // 감독 모드면 타임아웃 50% 증가
    const timeout = supervisorMode ? Math.floor(dynamicTimeout * 1.5) : dynamicTimeout;
    // [REMOVED] chatLogger.debug(`[chatAPI] ${ai} timeout: ${timeout/1000}s (message length: ${message.length})`);

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Check if already cancelled before starting
      if (externalSignal?.aborted) {
        throw new Error('사용자가 요청을 취소했습니다');
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      // Listen to external abort signal
      const externalAbortHandler = () => {
        controller.abort();
        clearTimeout(timeoutId);
      };
      externalSignal?.addEventListener('abort', externalAbortHandler);

      try {
        const res = await fetch('/api/chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace: 'default',
            message,
            ai,
            metadata: { sessionId: sessionId || currentParallelSessionId, mode }
          }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);
        externalSignal?.removeEventListener('abort', externalAbortHandler);

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          const errorMsg = errorData.error || `HTTP ${res.status}`;

          // 429 Rate Limit - don't retry, fail immediately
          if (res.status === 429) {
            // [REMOVED] chatLogger.warn(`[chatAPI] ${ai} rate limited (429):`, errorData);
            throw new Error(`Rate Limit: ${errorData.error || 'quota exhausted'}`);
          }

          // 500 에러는 재시도
          if (res.status >= 500 && attempt < maxRetries) {
            // [REMOVED] chatLogger.debug(`[chatAPI] ${ai} 서버 에러 (${res.status}), 재시도...`);
            lastError = new Error(`Chat API error: ${errorMsg}`);
            await new Promise(r => setTimeout(r, 2000 * (attempt + 1))); // 백오프
            continue;
          }
          throw new Error(`Chat API error: ${errorMsg}`);
        }

        // Additional check for empty responses in the body
        const data = await res.json();
        if (data.response === '' || (data.response && data.response.trim() === '')) {
          // [REMOVED] chatLogger.warn(`[chatAPI] ${ai} returned empty response`);
          throw new Error(`Empty response - ${ai} may be rate limited`);
        }

        return data;
      } catch (error) {
        clearTimeout(timeoutId);
        externalSignal?.removeEventListener('abort', externalAbortHandler);

        const errorDetails = {
          ai,
          attempt: attempt + 1,
          error: error instanceof Error ? error.message : String(error),
          errorType: error instanceof Error ? error.name : 'Unknown',
          isAbort: error instanceof Error && error.name === 'AbortError',
          timestamp: new Date().toISOString()
        };

        // [REMOVED] chatLogger.error(`[chatAPI] ${ai} 에러 발생:`, errorDetails);

        // Check if cancelled by user via external signal
        if (externalSignal?.aborted) {
          throw new Error('사용자가 요청을 취소했습니다');
        }

        if (error instanceof Error && error.name === 'AbortError') {
          lastError = new Error(`타임아웃 (${timeout/1000}초 초과)`);
          // [REMOVED] chatLogger.warn(`[chatAPI] ${ai} 타임아웃 - 재시도하지 않음`);
          break;
        }

        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < maxRetries) {
          const waitTime = 2000 * (attempt + 1);
          // [REMOVED] chatLogger.debug(`[chatAPI] ${ai} 재시도 대기: ${waitTime/1000}초`);
          await new Promise(r => setTimeout(r, waitTime));
          continue;
        }
      }
    }

    throw lastError || new Error('Unknown error');
  },
};

interface ParallelChatProps {
  availableAIs: AIInfo[];
}

// 세션 스토리지 키
const PARALLEL_RESPONSES_KEY = 'nco-parallel-responses';

// 메모리 최적화 설정
const MAX_SAVED_RESPONSES = 20; // 최대 저장 응답 수
const MAX_CONTENT_LENGTH = 1500; // 최대 콘텐츠 길이 (압축)

/**
 * 응답 콘텐츠 압축 - 핵심 내용만 유지
 */
function compressContent(content: string): string {
  if (!content || content.length <= MAX_CONTENT_LENGTH) return content;

  // 코드 블록과 요약 부분만 유지
  const codeBlockMatch = content.match(/```[\s\S]*?```/g);
  const codeBlocks = codeBlockMatch ? codeBlockMatch.slice(0, 2).join('\n\n') : '';

  // 첫 500자 + 마지막 300자 + 코드 블록
  const intro = content.slice(0, 500);
  const outro = content.slice(-300);

  const compressed = `${intro}\n\n[...중략...]\n\n${outro}${codeBlocks ? '\n\n' + codeBlocks : ''}`;
  return compressed.slice(0, MAX_CONTENT_LENGTH);
}

/**
 * 응답 저장 - 최근 N개만 유지, 콘텐츠 압축
 */
function saveParallelResponses(responses: Map<string, ResponseState>) {
  try {
    // 완료된 응답만 필터링하고 최근 순으로 정렬
    const toSave = Array.from(responses.entries())
      .filter(([_, val]) => val.status === 'completed' || val.status === 'error')
      .slice(-MAX_SAVED_RESPONSES) // 최근 N개만
      .map(([key, val]) => ({
        key,
        ai: typeof val.ai === 'string' ? val.ai : val.ai.id,
        status: val.status,
        content: val.message?.content ? compressContent(val.message.content) : undefined,
        error: val.error?.slice(0, 200), // 에러 메시지도 제한
        timestamp: Date.now()
      }));

    // 크기 체크 - 100KB 초과 시 더 적게 저장
    const jsonStr = JSON.stringify(toSave);
    if (jsonStr.length > 100000) {
      const reducedSave = toSave.slice(-10); // 10개로 줄임
      sessionStorage.setItem(PARALLEL_RESPONSES_KEY, JSON.stringify(reducedSave));
    } else {
      sessionStorage.setItem(PARALLEL_RESPONSES_KEY, jsonStr);
    }
  } catch (e) {
    // 저장 실패 시 스토리지 정리
    try {
      sessionStorage.removeItem(PARALLEL_RESPONSES_KEY);
    } catch {
      // 무시
    }
  }
}

// 🔥 응답 로드 - 세션 스토리지에서 복원
function loadParallelResponses(): Map<string, ResponseState> {
  try {
    const saved = sessionStorage.getItem(PARALLEL_RESPONSES_KEY);
    if (!saved) return new Map();

    const parsed = JSON.parse(saved) as Array<{
      key: string;
      ai: string;
      status: ResponseState['status'];
      content?: string;
      error?: string;
    }>;

    const map = new Map<string, ResponseState>();
    for (const item of parsed) {
      map.set(item.key, {
        ai: item.ai,
        status: item.status,
        message: item.content ? {
          id: item.key,
          workspaceId: 'NCO-Dashboard', // 기본값 사용 (세션 복원 시)
          role: 'assistant',
          content: item.content,
          timestamp: Date.now(),
          ai: item.ai
        } : undefined,
        error: item.error
      });
    }
    return map;
  } catch (e) {
    // [REMOVED] chatLogger.warn('[ParallelChat] Failed to load responses:', e);
    return new Map();
  }
}

// Response state type with all possible statuses
interface ResponseState {
  ai: AIInfo | string;
  message?: ChatMessage;
  status: 'pending' | 'processing' | 'completed' | 'error';
  startTime?: number;
  endTime?: number;
  error?: string;
}

// 결과 요약 컴포넌트
const ResultSummaryPanel: React.FC<{
  result: SupervisedResult;
  availableAIs: AIInfo[];
  qualityScores: Map<string, number>;
  onClose: () => void;
}> = ({ result, availableAIs, qualityScores, onClose }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  const successCount = result.results.filter(r => r.status === 'success').length;
  const failCount = result.results.filter(r => r.status !== 'success').length;
  const successRate = Math.round(result.successRate * 100);

  // 감독관 AI 정보
  const supervisorAI = availableAIs.find(ai => ai.id === result.plan.supervisor);

  return (
    <div className="bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/30 rounded-lg p-4 mb-4">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-yellow-500" />
          <span className="font-semibold text-sm">병렬 작업 완료 보고서</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 hover:bg-muted rounded"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            onClick={onClose}
            className="p-1 hover:bg-muted rounded text-muted-foreground"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isExpanded && (
        <>
          {/* 감독관 정보 */}
          <div className="flex items-center gap-2 mb-3 p-2 bg-background/50 rounded">
            <span className="text-xs text-muted-foreground">감독관:</span>
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${supervisorAI?.color || 'bg-primary'} text-white`}>
              {supervisorAI?.name || result.plan.supervisor}
            </span>
            <span className="text-xs text-muted-foreground">|</span>
            <span className="text-xs text-muted-foreground">작업 유형:</span>
            <span className="px-2 py-0.5 rounded text-xs bg-muted">
              {result.plan.taskType}
            </span>
          </div>

          {/* 성공/실패 통계 */}
          <div className="grid grid-cols-3 gap-3 mb-3">
            <div className="text-center p-2 bg-green-500/10 rounded">
              <div className="text-lg font-bold text-green-500">{successCount}</div>
              <div className="text-xs text-muted-foreground">성공</div>
            </div>
            <div className="text-center p-2 bg-red-500/10 rounded">
              <div className="text-lg font-bold text-red-500">{failCount}</div>
              <div className="text-xs text-muted-foreground">실패</div>
            </div>
            <div className="text-center p-2 bg-primary/10 rounded">
              <div className="text-lg font-bold text-primary">{successRate}%</div>
              <div className="text-xs text-muted-foreground">성공률</div>
            </div>
          </div>

          {/* AI별 상태 체크리스트 */}
          <div className="space-y-1 mb-3">
            <div className="text-xs font-medium text-muted-foreground mb-2">AI별 결과:</div>
            {result.results.map((r) => {
              const aiInfo = availableAIs.find(ai => ai.id === r.ai);
              const isSuccess = r.status === 'success';
              const latencyStr = r.latency < 1000
                ? `${r.latency}ms`
                : `${(r.latency / 1000).toFixed(1)}s`;

              return (
                <div
                  key={r.ai}
                  className={`flex items-center gap-2 p-2 rounded text-sm ${
                    isSuccess ? 'bg-green-500/5' : 'bg-red-500/5'
                  }`}
                >
                  {isSuccess ? (
                    <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                  ) : (
                    <XOctagon className="w-4 h-4 text-red-500 flex-shrink-0" />
                  )}
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${aiInfo?.color || 'bg-muted'} text-white`}>
                    {aiInfo?.name || r.ai}
                  </span>
                  <span className="text-xs text-muted-foreground flex-1">
                    {isSuccess ? (
                      <span className="text-green-600">완료 ({latencyStr})</span>
                    ) : (
                      <span className="text-red-500">
                        {r.status === 'timeout' ? '타임아웃' : r.error || '오류'}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 품질 순위 */}
          {qualityScores.size > 0 && successCount > 0 && (
            <div className="p-3 bg-background/80 rounded border mb-3">
              <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <Crown className="w-3 h-3 text-yellow-500" />
                품질 순위
              </div>
              <div className="text-sm space-y-1">
                {Array.from(qualityScores.entries())
                  .sort(([, a], [, b]) => b - a)
                  .map(([aiId, score], index) => {
                    const aiInfo = availableAIs.find(ai => ai.id === aiId);
                    const isBest = index === 0;
                    return (
                      <div
                        key={aiId}
                        className={`flex items-center gap-2 ${isBest ? 'font-medium' : ''}`}
                      >
                        <span className="w-5 text-muted-foreground">{index + 1}.</span>
                        <span className={`px-2 py-0.5 rounded text-xs ${aiInfo?.color || 'bg-muted'} text-white`}>
                          {aiInfo?.name || aiId}
                        </span>
                        <span className={`${isBest ? 'text-yellow-500' : 'text-muted-foreground'}`}>
                          ({score}점)
                        </span>
                        {isBest && <Crown className="w-3 h-3 text-yellow-500" />}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* 최종 결론 요약 */}
          {successCount > 0 && (
            <div className="p-3 bg-background/80 rounded border">
              <div className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <FileCode className="w-3 h-3" />
                최종 결론 요약
              </div>
              <div className="text-sm">
                {successCount === result.results.length ? (
                  <p className="text-green-600">
                    모든 AI가 성공적으로 응답했습니다. 각 AI의 관점별 답변을 위에서 확인하세요.
                  </p>
                ) : (
                  <p>
                    <span className="text-green-600">{successCount}개 AI</span>가 응답을 완료했고,
                    <span className="text-red-500"> {failCount}개 AI</span>가 실패했습니다.
                    {failCount > 0 && (
                      <span className="text-muted-foreground">
                        {' '}(실패 원인: {result.results
                          .filter(r => r.status !== 'success')
                          .map(r => `${r.ai}: ${r.status === 'timeout' ? '타임아웃' : r.error || '오류'}`)
                          .join(', ')})
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

const ParallelChatComponent: React.FC<ParallelChatProps> = ({ availableAIs }) => {
  // 🔥 워크스페이스 연동
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.name || 'NCO-Dashboard';

  const [selectedAIs, setSelectedAIs] = useState<AIProvider[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  // 🔥 세션 스토리지에서 이전 응답 로드
  const [responses, setResponses] = useState<Map<string, ResponseState>>(() => loadParallelResponses());
  const [useSupervisor, setUseSupervisor] = useState(true); // 감독 모드 활성화
  const [lastResult, setLastResult] = useState<SupervisedResult | null>(null);
  const [includeContext, setIncludeContext] = useState(false); // 프로젝트 컨텍스트 포함 여부
  const [currentPlan, setCurrentPlan] = useState<DistributionPlan | null>(null); // 현재 실행 중인 계획
  const [cooldownTimers, setCooldownTimers] = useState<Map<string, number>>(new Map());
  const [ncoConnected, setNcoConnected] = useState<boolean | null>(null); // null = checking
  const [elapsedTime, setElapsedTime] = useState(0); // 경과 시간 (초)
  const [processingStartTime, setProcessingStartTime] = useState<number | null>(null);
  const [qualityScores, setQualityScores] = useState<Map<string, number>>(new Map());
  const [useRealtimeMode, setUseRealtimeMode] = useState(true); // 🔥 Real-time mode toggle
  const [lastQuery, setLastQuery] = useState<string>(''); // Store last query for plan creation
  const [createdPlanId, setCreatedPlanId] = useState<string | null>(null);
  const [isCreatingPlan, setIsCreatingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // 🔥 RAG Context Enhancement
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);

  // Check RAG availability on mount
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // 🔥 Session Memory Integration
  const sessionId = useMemo(
    () => `parallel_${workspaceId}_${selectedAIs.sort().join('_') || 'none'}`,
    [workspaceId, selectedAIs]
  );
  const lastSavedQueryRef = useRef<string | null>(null);

  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    stats: memoryStats,
  } = useChatMemory(sessionId, { autoLoad: true, maxMessages: 100 });

  // 🔥 Auto-save results to memory when completed
  useEffect(() => {
    if (lastResult && lastQuery && lastQuery !== lastSavedQueryRef.current) {
      lastSavedQueryRef.current = lastQuery;
      // Save user query
      saveUserMessageToMemory(lastQuery, {
        mode: 'parallel',
        participantCount: selectedAIs.length,
        useSupervisor,
      }).catch(() => {});
      // Save aggregated summary if available
      if (lastResult.aggregatedSummary) {
        saveAssistantMessageToMemory(lastResult.aggregatedSummary, 'claude-code', {
          mode: 'parallel',
          successCount: lastResult.results.filter(r => r.status === 'success').length,
          failureCount: lastResult.results.filter(r => r.status !== 'success').length,
        }).catch(() => {});
      }
    }
  }, [lastResult, lastQuery, selectedAIs, useSupervisor, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  // 🔥 WebSocket Real-time Session Hook
  const {
    isConnected: wsConnected,
    isConnecting: wsConnecting,
    connectionError: wsError,
    sessionId: wsSessionId,
    streamingContent,
    streamingAI,
    createSession,
    startSession: startWsSession,
    endSession: endWsSession,
  } = useRealtimeChatSession({
    onMessage: (msg) => {
      // Real-time message received - update responses map
      if (msg.ai) {
        setResponses(prev => {
          const updated = new Map(prev);
          const current = updated.get(msg.ai as string);
          if (current) {
            updated.set(msg.ai as string, {
              ...current,
              status: 'completed',
              endTime: Date.now(),
              message: msg,
            });
          }
          return updated;
        });
      }
    },
    onStreamingToken: (token) => {
      // Update response status to show streaming
      if (token.ai && !token.isComplete) {
        setResponses(prev => {
          const updated = new Map(prev);
          const current = updated.get(token.ai as string);
          if (current && current.status !== 'completed') {
            updated.set(token.ai as string, { ...current, status: 'processing' });
          }
          return updated;
        });
      }
    },
    onSessionComplete: () => {
      setIsProcessing(false);
      setProcessingStartTime(null);
      if (globalTimeoutRef.current) {
        clearTimeout(globalTimeoutRef.current);
      }
    },
    onError: (error) => {
      chatLogger.error('[ParallelChat] WebSocket error:', error);
    },
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const globalTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Supervisor instance
  const supervisor = getParallelSupervisor();

  // 실시간 처리 상태 계산
  const processingStats = useMemo(() => {
    let pending = 0;
    let processing = 0;
    let completed = 0;
    let error = 0;

    responses.forEach(r => {
      switch (r.status) {
        case 'pending': pending++; break;
        case 'processing': processing++; break;
        case 'completed': completed++; break;
        case 'error': error++; break;
      }
    });

    const total = responses.size;
    const progress = total > 0 ? ((completed + error) / total) * 100 : 0;

    return { pending, processing, completed, error, total, progress };
  }, [responses]);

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
  const formatCooldown = useCallback((info: AIInfo['rateLimitInfo']) => {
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

  // 초기 AI 선택 (컴포넌트 마운트 시)
  useEffect(() => {
    // Auto-select first 2-4 available AIs
    if (selectedAIs.length === 0 && runningAIs.length >= 2) {
      const defaultAIs = runningAIs.slice(0, Math.min(4, runningAIs.length));
      setSelectedAIs(defaultAIs.map(ai => ai.id as AIProvider));
    }
  }, [runningAIs.length]); // selectedAIs 제거하여 무한 루프 방지

  // Rate limited된 AI 제거 (별도 effect)
  // Optimized: Only run when runningAIs actually changes
  useEffect(() => {
    if (selectedAIs.length === 0) return; // Skip if nothing selected

    const runningAIIds = new Set(runningAIs.map(ai => ai.id));
    const validSelected = selectedAIs.filter(aiId => runningAIIds.has(aiId));

    if (validSelected.length !== selectedAIs.length) {
      // [REMOVED] chatLogger.debug(`[ParallelChat] Filtered out rate-limited AIs: ${selectedAIs.length} → ${validSelected.length}`);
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
     
  }, [runningAIs.length]); // Only trigger when count changes

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [responses]);

  // Auto-focus input when processing completes
  useEffect(() => {
    if (!isProcessing && selectedAIs.length >= 2) {
      inputRef.current?.focus();
    }
  }, [isProcessing, selectedAIs.length]);

  // Rate limit 쿨다운 카운트다운 (rate limit 있을 때만 실행)
  useEffect(() => {
    // 🔥 Rate limit AI가 없으면 인터벌 실행 안함
    if (rateLimitedAIs.length === 0) {
      setCooldownTimers(new Map());
      return;
    }

    const updateCooldowns = () => {
      const newTimers = new Map<string, number>();
      rateLimitedAIs.forEach(ai => {
        if (ai.rateLimitInfo) {
          let seconds = 0;
          if (ai.rateLimitInfo.retry_at) {
            seconds = Math.max(0, Math.ceil(ai.rateLimitInfo.retry_at - Date.now() / 1000));
          } else if (ai.rateLimitInfo.resetIn) {
            seconds = Math.max(0, ai.rateLimitInfo.resetIn);
          } else if (ai.rateLimitInfo.resetTime) {
            seconds = Math.max(0, Math.ceil((ai.rateLimitInfo.resetTime - Date.now()) / 1000));
          }
          if (seconds > 0) {
            newTimers.set(ai.id, seconds);
          }
        }
      });
      setCooldownTimers(newTimers);
    };

    updateCooldowns();
    const interval = setInterval(updateCooldowns, 1000);
    return () => clearInterval(interval);
  }, [rateLimitedAIs]);

  // NCO Gateway 연결 상태 체크 (초기 로드만, 자동 새로고침 비활성화)
  useEffect(() => {
    const checkNCOConnection = async () => {
      try {
        const res = await fetch("/health", { signal: AbortSignal.timeout(2000) });
        setNcoConnected(res.ok);
      } catch {
        setNcoConnected(false);
      }
    };

    checkNCOConnection();
    // 🔥 자동 새로고침 비활성화 - 채팅 내용 유지
    // const interval = setInterval(checkNCOConnection, 5000);
    // return () => clearInterval(interval);
  }, []);

  // 🔥 응답 변경 시 세션 스토리지에 저장
  useEffect(() => {
    if (responses.size > 0) {
      saveParallelResponses(responses);
    }
  }, [responses]);

  // 경과 시간 타이머
  useEffect(() => {
    if (isProcessing && processingStartTime) {
      const timer = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - processingStartTime) / 1000));
      }, 1000);
      return () => clearInterval(timer);
    } else {
      setElapsedTime(0);
    }
  }, [isProcessing, processingStartTime]);

  // Cancel all parallel requests
  const cancelAllRequests = useCallback((reason: string = '사용자가 요청을 취소했습니다') => {
    // [REMOVED] chatLogger.debug('[ParallelChat] Cancelling all requests:', reason);

    // Clear global timeout
    if (globalTimeoutRef.current) {
      clearTimeout(globalTimeoutRef.current);
      globalTimeoutRef.current = null;
    }

    // Abort all ongoing requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    // Update UI state
    setResponses(prev => {
      const updated = new Map(prev);
      prev.forEach((value, key) => {
        if (value.status === 'pending' || value.status === 'processing') {
          updated.set(key, {
            ...value,
            status: 'error' as const,
            endTime: Date.now(),
            error: reason
          });
        }
      });
      return updated;
    });

    setIsProcessing(false);
    setProcessingStartTime(null);
    setCurrentPlan(null);
  }, []);

  // Create Plan from parallel session
  const createPlanFromParallelSession = useCallback(async () => {
    if (responses.size === 0 || !lastQuery) {
      setPlanError('No responses available to create a plan');
      return;
    }

    setIsCreatingPlan(true);
    setPlanError(null);

    try {
      // Convert responses to messages
      const parallelMessages: ChatMessage[] = [];
      responses.forEach((data, aiId) => {
        if (data.status === 'completed' && data.message) {
          parallelMessages.push(data.message);
        }
      });

      if (parallelMessages.length < 2) {
        throw new Error('Not enough successful responses to create a plan');
      }

      // Build session data for conversion
      const sessionData: SessionData = {
        id: `parallel_${Date.now()}`,
        topic: lastQuery,
        mode: 'parallel',
        participants: selectedAIs,
        messages: parallelMessages,
        workspaceId,
        qualityScore: processingStats.completed / processingStats.total,
      };

      // Convert session to plan
      const { plan, completenessScore, warnings } = convertSessionToPlan(sessionData, {
        includeMessages: true,
      });

      if (warnings.length > 0) {
        chatLogger.warn('[ParallelChat] Plan creation warnings:', warnings);
      }

      chatLogger.debug(`[ParallelChat] Plan generated with ${completenessScore}% completeness`);

      // Save to server
      const result = await savePlanToServer(plan);

      if (result.success && result.planId) {
        setCreatedPlanId(result.planId);
        chatLogger.debug('[ParallelChat] Plan saved:', result.planId);
      } else {
        throw new Error(result.error || 'Failed to save plan');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      chatLogger.error('[ParallelChat] Failed to create plan:', errorMsg);
      setPlanError(errorMsg);
    } finally {
      setIsCreatingPlan(false);
    }
  }, [responses, lastQuery, selectedAIs, workspaceId, processingStats]);

  const toggleAI = useCallback((aiId: AIProvider) => {
    setSelectedAIs(prev => {
      if (prev.includes(aiId)) {
        return prev.filter(id => id !== aiId);
      }
      if (prev.length >= 6) {
        return prev; // Max 6 AIs
      }
      return [...prev, aiId];
    });
  }, []);

  // 프로젝트 컨텍스트 생성 - memoized
  const getProjectContext = useCallback((): string => {
    if (!includeContext) return '';

    return `\n\n[프로젝트 컨텍스트]
- 프로젝트: NCO-Dashboard (Neural CLI Orchestrator Dashboard)
- 기술 스택: React 19, Vite 7, TypeScript 5.9, Tailwind CSS
- 주요 기능: 다중 AI 오케스트레이션 대시보드
- 작업 디렉토리: /mnt/d/NCO-Dashboard
- 파일 접근: 이 AI는 NCO Gateway를 통해 파일 시스템에 접근할 수 있습니다.`;
  }, [includeContext]);

  const sendParallelQuery = async () => {
    if (!inputMessage.trim() || isProcessing || selectedAIs.length < 2) return;
    // Rate limit 실시간 검증 - 최신 AI 상태 조회
    try {
      const aisResponse = await fetch('/api/chat/ais');
      const aisData = await aisResponse.json();
      if (aisData.success && aisData.ais) {
        const latestAIs = aisData.ais as AIInfo[];
        const availableForQuery = selectedAIs.filter(aiId => {
          const ai = latestAIs.find(a => a.id === aiId);
          return ai?.isRunning && !ai?.isRateLimited;
        });

        if (availableForQuery.length < 2) {
          const limitedAIs = selectedAIs.filter(aiId => {
            const ai = latestAIs.find(a => a.id === aiId);
            return ai?.isRateLimited;
          });
          // [REMOVED] chatLogger.warn('[ParallelChat] Rate limited AIs detected:', limitedAIs);
          alert(`선택한 AI 중 ${limitedAIs.length}개가 Rate Limited 상태입니다.\n사용 가능한 AI: ${availableForQuery.length}개\n\n다른 AI를 선택하거나 잠시 후 다시 시도해주세요.`);
          return;
        }

        // Update selected AIs to only available ones
        if (availableForQuery.length < selectedAIs.length) {
          // [REMOVED] chatLogger.debug(`[ParallelChat] Filtered out rate-limited AIs: ${selectedAIs.length} → ${availableForQuery.length}`);
        }
      }
    } catch (err) {
      // [REMOVED] chatLogger.warn('[ParallelChat] Failed to verify AI status, proceeding with existing selection:', err);
    }


    const baseQuery = inputMessage.trim();

    // 🔥 RAG Enhancement: Enhance query with knowledge base context
    let enhancedQuery = baseQuery;
    if (useRAG && isRAGAvailable) {
      try {
        const { enhanced, ragUsed, sources } = await enhancePromptWithRAG(baseQuery);
        if (ragUsed) {
          enhancedQuery = enhanced;
          chatLogger.debug('[ParallelChat] RAG context added from sources:', sources);
        }
      } catch (error) {
        chatLogger.warn('[ParallelChat] RAG enhancement failed:', error);
      }
    }

    const contextSuffix = getProjectContext();
    const query = enhancedQuery + contextSuffix;

    // 🔥 세션 ID 생성 및 저장 (DB 저장용)
    const sessionId = `parallel_${Date.now()}`;
    currentParallelSessionId = sessionId;

    chatLogger.debug(`[ParallelChat] 병렬 쿼리 시작 - ${selectedAIs.length}개 AI`);
    setInputMessage('');
    setIsProcessing(true);
    setProcessingStartTime(Date.now());
    setLastResult(null);
    setCurrentPlan(null);
    setLastQuery(baseQuery);
    setCreatedPlanId(null);
    setPlanError(null);

    abortControllerRef.current = new AbortController();

    // 🔥 협업 세션 시작
    collaborationService.startSession('parallel', selectedAIs, `병렬 처리: ${query.substring(0, 50)}...`).catch((err) => chatLogger.warn('startSession error', err));

    // 글로벌 타임아웃 설정 (3분)
    globalTimeoutRef.current = setTimeout(() => {
      // [REMOVED] chatLogger.warn('[ParallelChat] Global timeout reached (3 minutes)');
      cancelAllRequests('⏱️ 전체 타임아웃 (3분 초과)');
    }, GLOBAL_PARALLEL_TIMEOUT);

    // Initialize responses
    const newResponses = new Map<string, ResponseState>();
    selectedAIs.forEach(aiId => {
      const ai = availableAIs.find(a => a.id === aiId) || aiId;
      newResponses.set(aiId, {
        ai,
        status: 'pending' as const,
        startTime: Date.now(),
      });
    });
    setResponses(newResponses);

    // 🔥 Try WebSocket real-time mode first if enabled and connected
    if (useRealtimeMode && wsConnected) {
      try {
        const wsSessionIdNew = await createSession({
          topic: query,
          participants: selectedAIs,
          mode: 'parallel',
          workspaceId,
          maxRounds: 1, // Parallel mode is single round
        });

        if (wsSessionIdNew) {
          chatLogger.debug('[ParallelChat] WebSocket session created:', wsSessionIdNew);
          // Update responses to show processing
          selectedAIs.forEach(aiId => {
            setResponses(prev => {
              const updated = new Map(prev);
              const current = updated.get(aiId);
              if (current) {
                updated.set(aiId, { ...current, status: 'processing' });
              }
              return updated;
            });
          });
          // Start the real-time parallel session via WebSocket
          startWsSession();
          return; // Exit - WebSocket callbacks will handle the rest
        }
      } catch (error) {
        chatLogger.warn('[ParallelChat] WebSocket session failed, falling back to HTTP:', error);
        // Fall through to HTTP-based parallel execution
      }
    }

    try {
      if (useSupervisor) {
        // === 감독 모드: 작업 분배 후 실행 ===
        // [REMOVED] chatLogger.debug(`[ParallelChat] Using Supervisor mode - preventing task duplication`);

        // 먼저 계획을 생성하여 UI에 표시
        const plan = supervisor.createDistributionPlan(query, selectedAIs, { preventDuplication: true });
        setCurrentPlan(plan);

        const result = await executeSupervisedParallel(
          query,
          selectedAIs,
          async (message, ai, opts) => {
            const res = await chatAPI.sendMessage(message, ai, {
              maxRetries: 1,
              supervisorMode: opts?.supervisorMode ?? true,
              sessionId,
              mode: 'parallel',
              externalSignal: abortControllerRef.current?.signal  // 취소 시그널 전달
            });
            return { response: res.response, latency: res.latency || 0 };
          },
          {
            preventDuplication: true,
            useSupervisorAI: false, // 기본은 로컬 분배, 추후 true로 변경 가능
            onProgress: (ai, status) => {
              setResponses(prev => {
                const updated = new Map(prev);
                const current = updated.get(ai);
                if (current) {
                  const newStatus =
                    status === 'completed' ? 'completed' :
                    status === 'error' || status === 'timeout' ? 'error' :
                    status === 'supervising' ? 'processing' :
                    'processing';
                  updated.set(ai, { ...current, status: newStatus as ResponseState['status'] });
                }
                return updated;
              });
            }
          }
        );

        // Update responses with results
        setResponses(prev => {
          const updated = new Map(prev);
          result.results.forEach((r: WorkerResult) => {
            const current = updated.get(r.ai);
            if (current) {
              updated.set(r.ai, {
                ...current,
                status: r.status === 'success' ? 'completed' : 'error',
                endTime: Date.now(),
                message: r.status === 'success' ? {
                  id: `msg_${Date.now()}_${r.ai}`,
                  workspaceId,
                  role: 'assistant',
                  content: r.response,
                  timestamp: Date.now(),
                  ai: r.ai,
                } : undefined,
                error: r.error
              });
            }
          });
          return updated;
        });

        setLastResult(result);
        setCurrentPlan(null);

        // 🔥 각 AI 응답을 협업 메시지로 기록
        result.results.forEach((r: WorkerResult) => {
          if (r.status === 'success' && r.response) {
            collaborationService.addMessage(r.ai, 'user', r.response.substring(0, 300), 'response').catch((err) => chatLogger.warn('addMessage error', err));
          }
        });

      } else {
        // === 단순 브로드캐스트 모드 ===
        const promises = selectedAIs.map(async (aiId) => {
          try {
            if (abortControllerRef.current?.signal.aborted) {
              throw new Error('Cancelled by user');
            }

            setResponses(prev => {
              const updated = new Map(prev);
              const current = updated.get(aiId);
              if (current) {
                updated.set(aiId, { ...current, status: 'processing' });
              }
              return updated;
            });

            const result = await chatAPI.sendMessage(query, aiId, {
              maxRetries: 1,
              sessionId,
              mode: 'parallel',
              externalSignal: abortControllerRef.current?.signal  // 취소 시그널 전달
            });
            // [REMOVED] chatLogger.debug(`[ParallelChat] ${aiId} completed:`, result);

            setResponses(prev => {
              const updated = new Map(prev);
              const current = updated.get(aiId);
              if (current) {
                updated.set(aiId, {
                  ...current,
                  status: 'completed',
                  endTime: Date.now(),
                  message: {
                    id: result.id || `msg_${Date.now()}_${aiId}`,
                    workspaceId,
                    role: 'assistant',
                    content: result.response,
                    timestamp: Date.now(),
                    ai: aiId,
                  }
                });
              }
              return updated;
            });
          } catch (error) {
            // [REMOVED] chatLogger.error(`[ParallelChat ERROR] ${aiId} failed:`, error);
            const errorMessage = error instanceof Error
              ? error.message
              : typeof error === 'string'
                ? error
                : 'Unknown error occurred';

            // 에러 타입 분류 (AI별 타임아웃 시간 반영)
            let displayError = errorMessage;
            if (errorMessage.includes('Rate Limit') || errorMessage.includes('rate limit') || errorMessage.includes('quota')) {
              displayError = `🚫 Rate Limit - 할당량 소진`;
            } else if (errorMessage.includes('Empty response')) {
              displayError = `⚠️ 빈 응답 - Rate Limit 가능성`;
            } else if (errorMessage.includes('timeout') || errorMessage.includes('Timeout') || errorMessage.includes('타임아웃')) {
              const aiTimeout = AI_TIMEOUTS[aiId] || AI_TIMEOUTS['default'];
              displayError = `⏱️ 타임아웃 (${aiTimeout/1000}초 초과)`;
            } else if (errorMessage.includes('500')) {
              displayError = `❌ 서버 오류: 워커 프로세스 문제`;
            } else if (errorMessage.includes('503')) {
              displayError = `🔌 NCO Gateway 연결 실패`;
            } else if (errorMessage.includes('429')) {
              displayError = `🚫 Rate Limit 초과`;
            }

            setResponses(prev => {
              const updated = new Map(prev);
              const current = updated.get(aiId);
              if (current) {
                updated.set(aiId, {
                  ...current,
                  status: 'error' as const,
                  endTime: Date.now(),
                  error: displayError
                });
              }
              return updated;
            });
          }
        });

        await Promise.allSettled(promises);
      }
    } finally {
      // 글로벌 타임아웃 정리
      if (globalTimeoutRef.current) {
        clearTimeout(globalTimeoutRef.current);
        globalTimeoutRef.current = null;
      }
      setIsProcessing(false);
      setProcessingStartTime(null);
      abortControllerRef.current = null;

      // 품질 점수 계산
      setResponses(prev => {
        const scores = new Map<string, number>();
        prev.forEach((data, aiId) => {
          if (data.status === 'completed' && data.message?.content) {
            scores.set(aiId, scoreResponse(data.message.content));
          }
        });
        setQualityScores(scores);
        return prev;
      });

      // 🔥 협업 세션 완료
      collaborationService.completeSession(`${selectedAIs.length}개 AI 병렬 처리 완료`).catch((err) => chatLogger.warn('completeSession error', err));
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* AI Multi-Selector */}
      <div className="p-3 border-b bg-muted/20">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            Select AIs (2-6)
          </span>
            {ncoConnected === null ? (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin" />
              </span>
            ) : ncoConnected ? (
              <span className="flex items-center gap-1 text-xs text-green-500">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                NCO
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs text-red-500">
                <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                Offline
              </span>
            )}
          <div className="flex items-center gap-2">
            {/* 🔥 Real-time Mode Toggle */}
            <button
              onClick={() => setUseRealtimeMode(!useRealtimeMode)}
              disabled={isProcessing}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                useRealtimeMode
                  ? wsConnected
                    ? 'bg-green-500/20 text-green-500 border border-green-500/30'
                    : 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/30'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
              title={useRealtimeMode
                ? wsConnected
                  ? 'Real-time WebSocket mode enabled'
                  : 'WebSocket connecting...'
                : 'Real-time mode disabled (using HTTP fallback)'}
            >
              {wsConnected ? <Wifi className="w-3 h-3" /> : wsConnecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <WifiOff className="w-3 h-3" />}
              {useRealtimeMode ? 'Real-time' : 'HTTP'}
            </button>
            {/* Supervisor Mode Toggle */}
            <button
              onClick={() => setUseSupervisor(!useSupervisor)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                useSupervisor
                  ? 'bg-primary/20 text-primary border border-primary/30'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
              title={useSupervisor ? '감독 모드: 작업을 분배하여 중복 방지' : '브로드캐스트 모드: 동일 질문을 모든 AI에게'}
            >
              {useSupervisor ? <Sparkles className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
              {useSupervisor ? '감독' : '일반'}
            </button>
            {/* Context Include Toggle */}
            <button
              onClick={() => setIncludeContext(!includeContext)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                includeContext
                  ? 'bg-blue-500/20 text-blue-500 border border-blue-500/30'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
              title={includeContext ? '프로젝트 컨텍스트 포함됨' : '프로젝트 컨텍스트 제외'}
            >
              <FileCode className="w-3 h-3" />
              {includeContext ? '컨텍스트 ON' : '컨텍스트 OFF'}
            </button>
            {/* 🔥 RAG Context Toggle */}
            <button
              onClick={() => setUseRAG(!useRAG)}
              disabled={isProcessing || !isRAGAvailable}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                useRAG && isRAGAvailable
                  ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              } ${!isRAGAvailable ? 'opacity-50 cursor-not-allowed' : ''}`}
              title={isRAGAvailable ? (useRAG ? 'RAG 지식 기반 컨텍스트 사용' : 'RAG 컨텍스트 비활성화') : 'RAG 서비스 연결 안됨'}
            >
              <BookOpen className="w-3 h-3" />
              RAG {useRAG && isRAGAvailable ? 'ON' : 'OFF'}
            </button>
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
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${selectedAIs.includes(ai.id as AIProvider)
                  ? `${ai.color} text-white shadow-md`
                  : 'bg-muted hover:bg-muted/80'
                }`}
            >
              {selectedAIs.includes(ai.id as AIProvider) ? '✓ ' : ''}{ai.name}
            </button>
          ))}
        </div>

        {/* Rate Limited AIs - 시각적으로 표시 */}
        {rateLimitedAIs.length > 0 && (
          <div className="flex gap-2 flex-wrap mt-2 pt-2 border-t border-border/50">
            <span className="text-xs text-muted-foreground w-full mb-1">
              Rate Limited (excluded from broadcast):
            </span>
            {rateLimitedAIs.map(ai => {
              const remainingSeconds = cooldownTimers.get(ai.id) || 0;
              const totalSeconds = ai.rateLimitInfo?.resetIn || 300; // 기본 5분
              const progress = Math.max(0, Math.min(100, ((totalSeconds - remainingSeconds) / totalSeconds) * 100));

              return (
                <div
                  key={ai.id}
                  className="relative px-3 py-1.5 rounded-full text-sm font-medium bg-red-500/20 text-red-400 cursor-not-allowed overflow-hidden"
                  title={`Rate limited. ${remainingSeconds > 0 ? `Retry in ${formatCooldown({ resetIn: remainingSeconds })}` : 'Checking...'}`}
                >
                  {/* Progress bar background */}
                  <div
                    className="absolute inset-0 bg-green-500/20 transition-all duration-1000"
                    style={{ width: `${progress}%` }}
                  />
                  <div className="relative flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {ai.name}
                    <span className="text-xs opacity-75">
                      ({remainingSeconds > 0 ? formatCooldown({ resetIn: remainingSeconds }) : '...'})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Warnings */}
        {selectedAIs.length < 2 && runningAIs.length >= 2 && (
          <div className="mt-2 text-xs text-amber-600 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            Select at least 2 AIs for parallel comparison
          </div>
        )}
        {runningAIs.length < 2 && (
          <div className="mt-2 p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>
              {runningAIs.length === 0
                ? 'All AIs are rate limited. Please wait.'
                : 'Need at least 2 available AIs for parallel mode.'}
            </span>
          </div>
        )}
      </div>

      {/* Responses Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* 현재 실행 중인 계획 표시 */}
        {isProcessing && currentPlan && useSupervisor && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
              <span className="text-sm font-medium">감독 모드 실행 중...</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Crown className="w-3 h-3 text-yellow-500" />
              <span>감독관: <strong>{currentPlan.supervisor}</strong></span>
              <span>|</span>
              <span>작업 유형: <strong>{currentPlan.taskType}</strong></span>
              <span>|</span>
              <span>작업자: <strong>{currentPlan.assignments.length}명</strong></span>
            </div>
          </div>
        )}


        {/* Quick Summary Badge */}
        {!isProcessing && responses.size > 0 && (
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                processingStats.error === 0
                  ? 'bg-green-500/20 text-green-500'
                  : processingStats.completed > 0
                    ? 'bg-yellow-500/20 text-yellow-500'
                    : 'bg-red-500/20 text-red-500'
              }`}>
                {processingStats.completed}/{processingStats.total} 성공
              </span>
              {processingStats.error > 0 && (
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-red-500/20 text-red-500">
                  {processingStats.error} 실패
                </span>
              )}
            </div>

            {/* Create Plan Button */}
            {processingStats.completed >= 2 && !createdPlanId && (
              <button
                onClick={createPlanFromParallelSession}
                disabled={isCreatingPlan}
                className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg text-xs transition-colors"
              >
                {isCreatingPlan ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <FileText className="w-3 h-3" />
                    Create Plan
                  </>
                )}
              </button>
            )}

            {/* Plan Created */}
            {createdPlanId && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400" />
                <span className="text-xs text-purple-300">Plan Created</span>
                <Link
                  to={`/plan?id=${createdPlanId}`}
                  className="text-xs text-purple-400 hover:text-purple-300"
                >
                  View →
                </Link>
              </div>
            )}

            {/* Plan Error */}
            {planError && (
              <span className="text-xs text-red-400 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {planError}
              </span>
            )}
          </div>
        )}

        {/* 결과 요약 패널 */}
        {lastResult && !isProcessing && (
          <ResultSummaryPanel
            result={lastResult}
            availableAIs={availableAIs}
            qualityScores={qualityScores}
            onClose={() => setLastResult(null)}
          />
        )}

        {responses.size > 0 ? (
          <ResponseGrid responses={responses} qualityScores={qualityScores} />
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground">
            <div className="text-center">
              <div className="h-12 w-12 mx-auto mb-2 opacity-50 flex items-center justify-center rounded-full bg-muted/30">
                <Send className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium">병렬 채팅 대기 중</p>
              <p className="text-xs mt-1 opacity-70">AI를 선택하고 메시지를 전송하세요</p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>


      {/* Processing Status Bar */}
      {isProcessing && processingStats.total > 0 && (
        <div className="px-4 py-3 border-t bg-gradient-to-r from-blue-500/10 to-purple-500/10">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-xs text-muted-foreground">
                처리 중: {processingStats.processing} | 완료: {processingStats.completed} | 실패: {processingStats.error}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-amber-500">
                <Clock className="w-3 h-3 inline mr-1" />
                {Math.floor(elapsedTime / 60)}:{(elapsedTime % 60).toString().padStart(2, '0')}
              </span>
              <span className="text-xs font-medium">
                {Math.round(processingStats.progress)}%
              </span>
            </div>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-green-500 transition-all duration-300"
              style={{ width: `${processingStats.progress}%` }}
            />
          </div>
          {/* 경고: 오래 걸리는 경우 */}
          {elapsedTime > 60 && (
            <p className="text-xs text-amber-500 mt-2">
              ⚠️ 요청이 1분 이상 걸리고 있습니다. 취소 버튼으로 중단할 수 있습니다.
            </p>
          )}
        </div>
      )}

      {/* Input Area */}
      <div className="p-4 border-t bg-muted/30">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendParallelQuery();
              }
            }}
            placeholder={
              runningAIs.length < 2
                ? 'Need at least 2 available AIs'
                : selectedAIs.length < 2
                  ? 'Select at least 2 AIs'
                  : 'Ask all selected AIs...'
            }
            className="flex-1 px-4 py-2 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isProcessing || selectedAIs.length < 2 || runningAIs.length < 2}
            autoFocus
            data-testid="chat-input"
            aria-label="Parallel chat message input"
          />
          {isProcessing ? (
            <button
              onClick={() => cancelAllRequests()}
              className="bg-red-500 hover:bg-red-600 text-white rounded-lg px-4 py-2 flex items-center gap-2 transition-colors animate-pulse"
              title="모든 요청 취소 (진행 중인 AI 응답이 중단됩니다)"
            >
              <XCircle className="w-4 h-4" />
              <span className="text-sm font-medium">취소</span>
            </button>
          ) : (
            <button
              onClick={sendParallelQuery}
              disabled={!inputMessage.trim() || selectedAIs.length < 2}
              className="bg-green-600 hover:bg-green-700 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg px-4 py-2 flex items-center gap-2 transition-colors"
              data-testid="chat-send-button"
              aria-label="Send message to multiple AIs"
            >
              <Send className="w-4 h-4" />
              <span className="text-sm">Send to {selectedAIs.length} AIs</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// React.memo with custom comparison for ParallelChat
export const ParallelChat = memo(ParallelChatComponent, (prevProps, nextProps) => {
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
