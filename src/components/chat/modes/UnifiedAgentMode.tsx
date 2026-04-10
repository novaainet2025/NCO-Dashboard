/**
 * Unified Agent Mode Component
 *
 * 자연어 기반으로 모든 NCO 모드를 자동으로 감지하고 실행합니다.
 * - 입력 분석 → 모드 감지 → CLI 실행 → 결과 표시
 * - 모든 활성화된 AI 사용
 * - 종합 결과 (카드 + 스트리밍 + 요약)
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Loader2,
  Bot,
  Users,
  MessageSquare,
  Vote,
  Zap,
  AlertCircle,
  CheckCircle,
  Clock,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Copy,
  ThumbsUp,
  ThumbsDown,
  Sparkles,
  BookOpen,
  Database
} from 'lucide-react';
import { enhancePromptWithRAG, checkRAGAvailability } from '@/lib/chat-rag-enhancer';
import { useChatMemory } from '@/hooks/useChatMemory';

import {
  getNCOCliEngine,
  type ExecutionResult,
  type AIResponse,
  type ExecutionProgress,
  type SynthesisResult
} from '@/lib/nco-cli-engine';
import { detectMode, type DetectedMode, type ModeDetectionResult } from '@/lib/natural-mode-detector';
import type { AIProvider } from '@/lib/nco-client';

// AI 색상 매핑
const AI_COLORS: Record<AIProvider, string> = {
  'gemini': 'from-blue-500 to-cyan-500',
  'gemini-api': 'from-teal-500 to-green-500',
  'codex': 'from-green-500 to-emerald-500',
  'claude-code': 'from-orange-500 to-amber-500',
  'copilot': 'from-purple-500 to-violet-500',
  'cursor-agent': 'from-pink-500 to-rose-500',
  'ollama': 'from-gray-500 to-slate-500',
  'aider': 'from-indigo-500 to-purple-500',
  'opencode': 'from-cyan-500 to-teal-500'
};

const AI_BG_COLORS: Record<AIProvider, string> = {
  'gemini': 'bg-blue-500/10 border-blue-500/30',
  'gemini-api': 'bg-teal-500/10 border-teal-500/30',
  'codex': 'bg-green-500/10 border-green-500/30',
  'claude-code': 'bg-orange-500/10 border-orange-500/30',
  'copilot': 'bg-purple-500/10 border-purple-500/30',
  'cursor-agent': 'bg-pink-500/10 border-pink-500/30',
  'ollama': 'bg-gray-500/10 border-gray-500/30',
  'aider': 'bg-indigo-500/10 border-indigo-500/30',
  'opencode': 'bg-cyan-500/10 border-cyan-500/30'
};

// 모드 아이콘 및 레이블 - 기본값
const DEFAULT_MODE_CONFIG = { icon: MessageSquare, label: '토론', color: 'text-purple-400' };

// 모드 아이콘 및 레이블
const MODE_CONFIG: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  individual: { icon: Bot, label: '개별', color: 'text-blue-400' },
  parallel: { icon: Users, label: '병렬', color: 'text-green-400' },
  discussion: { icon: MessageSquare, label: '토론', color: 'text-purple-400' },
  consensus: { icon: Vote, label: '합의', color: 'text-orange-400' },
  delegation: { icon: Zap, label: '위임', color: 'text-cyan-400' },
  collaboration: { icon: Users, label: '협업', color: 'text-pink-400' },
  agent: { icon: Bot, label: '에이전트', color: 'text-indigo-400' },
  workflow: { icon: Zap, label: '워크플로우', color: 'text-yellow-400' }
};

// 안전한 모드 설정 가져오기
function getSafeModeConfig(mode: string | undefined | null) {
  if (!mode) return DEFAULT_MODE_CONFIG;
  return MODE_CONFIG[mode] || DEFAULT_MODE_CONFIG;
}

// 대화 메시지 타입
interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  mode?: DetectedMode;
  result?: ExecutionResult;
}

// Props
interface UnifiedAgentModeProps {
  enabledAIs?: AIProvider[];
  onResult?: (result: ExecutionResult) => void;
}

/**
 * AI 응답 카드 컴포넌트
 */
const AIResponseCard: React.FC<{
  response: AIResponse;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}> = ({ response, isExpanded = false, onToggleExpand }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(response.response);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusIcon = {
    success: <CheckCircle className="w-4 h-4 text-green-400" />,
    error: <AlertCircle className="w-4 h-4 text-red-400" />,
    timeout: <Clock className="w-4 h-4 text-yellow-400" />,
    rate_limited: <AlertCircle className="w-4 h-4 text-orange-400" />
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-lg border ${AI_BG_COLORS[response.ai]} overflow-hidden`}
    >
      {/* 헤더 */}
      <div
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-white/5 transition-colors"
        onClick={onToggleExpand}
      >
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${AI_COLORS[response.ai]} flex items-center justify-center`}>
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="font-medium text-white capitalize">{response.ai}</span>
            <span className="text-xs text-gray-400 ml-2">
              {(response.duration / 1000).toFixed(1)}s
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {statusIcon[response.status]}
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          )}
        </div>
      </div>

      {/* 내용 */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-white/10"
          >
            <div className="p-4">
              {response.status === 'success' ? (
                <div className="prose prose-invert prose-sm max-w-none">
                  <pre className="whitespace-pre-wrap text-sm text-gray-300 font-sans">
                    {response.response}
                  </pre>
                </div>
              ) : (
                <div className="text-red-400 text-sm">
                  {response.error || '응답 실패'}
                </div>
              )}

              {/* 액션 버튼 */}
              {response.status === 'success' && (
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/10">
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-white transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    {copied ? '복사됨!' : '복사'}
                  </button>
                  <button className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-green-400 transition-colors">
                    <ThumbsUp className="w-3 h-3" />
                  </button>
                  <button className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-red-400 transition-colors">
                    <ThumbsDown className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

/**
 * 종합 결과 뷰 컴포넌트
 */
const SynthesisView: React.FC<{ synthesis: SynthesisResult }> = ({ synthesis }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-lg p-4 mt-4"
    >
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="w-5 h-5 text-purple-400" />
        <span className="font-medium text-purple-300">종합 분석</span>
      </div>

      {/* 요약 */}
      {synthesis.summary && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-300 mb-1">요약</h4>
          <p className="text-sm text-gray-400">{synthesis.summary}</p>
        </div>
      )}

      {/* 핵심 포인트 */}
      {synthesis.keyPoints && synthesis.keyPoints.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-300 mb-1">핵심 포인트</h4>
          <ul className="space-y-1">
            {synthesis.keyPoints.map((point, i) => (
              <li key={i} className="text-sm text-gray-400 flex items-start gap-2">
                <span className="text-purple-400 mt-1">•</span>
                {point}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 합의점 */}
      {synthesis.consensus && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-green-300 mb-1">✓ 합의점</h4>
          <p className="text-sm text-gray-400">{synthesis.consensus}</p>
        </div>
      )}

      {/* 이견 */}
      {synthesis.disagreements && synthesis.disagreements.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-orange-300 mb-1">⚡ 이견</h4>
          <ul className="space-y-1">
            {synthesis.disagreements.map((item, i) => (
              <li key={i} className="text-sm text-gray-400">• {item}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 추천 */}
      {synthesis.recommendation && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded p-3 mt-3">
          <h4 className="text-sm font-medium text-blue-300 mb-1">💡 추천</h4>
          <p className="text-sm text-gray-300">{synthesis.recommendation}</p>
        </div>
      )}
    </motion.div>
  );
};

/**
 * 실행 결과 표시 컴포넌트
 */
const ExecutionResultView: React.FC<{ result: ExecutionResult }> = ({ result }) => {
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [showAllCards, setShowAllCards] = useState(false);

  const toggleCard = (ai: string) => {
    const newExpanded = new Set(expandedCards);
    if (newExpanded.has(ai)) {
      newExpanded.delete(ai);
    } else {
      newExpanded.add(ai);
    }
    setExpandedCards(newExpanded);
  };

  const expandAll = () => {
    setExpandedCards(new Set(result.responses.map(r => r.ai)));
    setShowAllCards(true);
  };

  const collapseAll = () => {
    setExpandedCards(new Set());
    setShowAllCards(false);
  };

  const modeConfig = getSafeModeConfig(result.mode);
  const ModeIcon = modeConfig.icon;

  return (
    <div className="space-y-4">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ModeIcon className={`w-5 h-5 ${modeConfig.color}`} />
          <span className={`text-sm font-medium ${modeConfig.color}`}>
            {modeConfig.label} 모드
          </span>
          <span className="text-xs text-gray-500">
            • {result.participatingAIs.length}개 AI
            • {(result.totalDuration / 1000).toFixed(1)}초
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={showAllCards ? collapseAll : expandAll}
            className="text-xs text-gray-400 hover:text-white transition-colors"
          >
            {showAllCards ? '모두 접기' : '모두 펼치기'}
          </button>
        </div>
      </div>

      {/* AI 응답 카드들 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {result.responses.map((response) => (
          <AIResponseCard
            key={`${response.ai}-${response.startTime}`}
            response={response}
            isExpanded={expandedCards.has(response.ai)}
            onToggleExpand={() => toggleCard(response.ai)}
          />
        ))}
      </div>

      {/* 종합 결과 */}
      {result.synthesis && <SynthesisView synthesis={result.synthesis} />}
    </div>
  );
};

/**
 * 진행 상태 표시 컴포넌트
 */
const ProgressIndicator: React.FC<{ progress: ExecutionProgress }> = ({ progress }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-center gap-3 p-4 bg-card/50 rounded-lg border border-border"
    >
      <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
      <div className="flex-1">
        <div className="text-sm text-gray-300">{progress.message}</div>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex-1 h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
              initial={{ width: 0 }}
              animate={{ width: `${progress.progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <span className="text-xs text-gray-500">{progress.progress}%</span>
        </div>
        {progress.completedAIs.length > 0 && (
          <div className="flex items-center gap-1 mt-2">
            {progress.completedAIs.map((ai) => (
              <div
                key={ai}
                className={`w-6 h-6 rounded-full bg-gradient-to-br ${AI_COLORS[ai]} flex items-center justify-center`}
                title={ai}
              >
                <CheckCircle className="w-3 h-3 text-white" />
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/**
 * 모드 감지 배지 컴포넌트
 */
const ModeDetectionBadge: React.FC<{ detection: ModeDetectionResult | null }> = ({ detection }) => {
  if (!detection) return null;

  const config = getSafeModeConfig(detection.mode);
  const ModeIcon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex items-center gap-2 px-3 py-1.5 bg-card/80 border border-border rounded-full"
    >
      <ModeIcon className={`w-4 h-4 ${config.color}`} />
      <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
      <span className="text-xs text-gray-500">
        {Math.round(detection.confidence * 100)}%
      </span>
      {detection.keywords.length > 0 && (
        <span className="text-xs text-gray-600">
          ({detection.keywords.slice(0, 2).join(', ')})
        </span>
      )}
    </motion.div>
  );
};

// 🔥 세션 스토리지 키 (fallback용으로 유지)
const UNIFIED_MESSAGES_KEY = 'nco-unified-messages';

// 메시지 저장 (fallback용 - useChatMemory가 primary)
function saveMessagesToStorage(messages: ConversationMessage[]) {
  try {
    // result 필드는 너무 크므로 제외하고 저장
    const toSave = messages.map(m => ({
      ...m,
      result: m.result ? { mode: m.result.mode, totalDuration: m.result.totalDuration } : undefined
    }));
    sessionStorage.setItem(UNIFIED_MESSAGES_KEY, JSON.stringify(toSave));
  } catch {
    // Silent fail
  }
}

// 메시지 로드 (fallback용)
function loadMessagesFromStorage(): ConversationMessage[] {
  try {
    const saved = sessionStorage.getItem(UNIFIED_MESSAGES_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

/**
 * Unified Agent Mode 메인 컴포넌트
 */
export const UnifiedAgentMode: React.FC<UnifiedAgentModeProps> = ({
  enabledAIs,
  onResult
}) => {
  const [input, setInput] = useState('');
  // 🔥 세션 스토리지에서 메시지 로드 (fallback)
  const [messages, setMessages] = useState<ConversationMessage[]>(() => loadMessagesFromStorage());
  const [isExecuting, setIsExecuting] = useState(false);
  const [progress, setProgress] = useState<ExecutionProgress | null>(null);
  const [detection, setDetection] = useState<ModeDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastSavedMessageIdRef = useRef<string | null>(null);

  // RAG state
  const [useRAG, setUseRAG] = useState(true);
  const [isRAGAvailable, setIsRAGAvailable] = useState(true);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef(getNCOCliEngine());

  // RAG availability check
  useEffect(() => {
    checkRAGAvailability().then(setIsRAGAvailable);
  }, []);

  // 🔥 Session Memory Integration (primary storage)
  const sessionId = useMemo(() => `unified_default_multi`, []);

  const {
    addUserMessage: saveUserMessageToMemory,
    addAssistantMessage: saveAssistantMessageToMemory,
    stats: memoryStats,
  } = useChatMemory(sessionId, { autoLoad: true, maxMessages: 100 });

  // 🔥 Auto-save messages to memory (primary) and sessionStorage (fallback)
  useEffect(() => {
    if (messages.length > 0) {
      // Save to sessionStorage as fallback
      saveMessagesToStorage(messages);

      // Save to Redis memory (primary)
      const lastMsg = messages[messages.length - 1];
      if (lastMsg && lastMsg.id !== lastSavedMessageIdRef.current) {
        lastSavedMessageIdRef.current = lastMsg.id;
        if (lastMsg.role === 'user') {
          saveUserMessageToMemory(lastMsg.content, { mode: 'unified', detectedMode: lastMsg.mode }).catch(() => {});
        } else if (lastMsg.role === 'assistant') {
          saveAssistantMessageToMemory(lastMsg.content, 'claude-code', {
            mode: 'unified',
            detectedMode: lastMsg.mode,
            duration: lastMsg.result?.totalDuration,
          }).catch(() => {});
        }
      }
    }
  }, [messages, saveUserMessageToMemory, saveAssistantMessageToMemory]);

  // 활성화된 AI 설정
  useEffect(() => {
    if (enabledAIs) {
      engineRef.current.setEnabledAIs(enabledAIs);
    }
  }, [enabledAIs]);

  // 메시지 끝으로 스크롤
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 입력 변경 시 실시간 모드 감지
  useEffect(() => {
    if (input.trim().length > 5) {
      const detected = detectMode(input, enabledAIs);
      setDetection(detected);
    } else {
      setDetection(null);
    }
  }, [input, enabledAIs]);

  // 메시지 전송
  const handleSubmit = useCallback(async () => {
    if (!input.trim() || isExecuting) return;

    const userMessage: ConversationMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsExecuting(true);
    setError(null);

    try {
      // RAG enhancement
      let enhancedInput = input.trim();
      if (useRAG && isRAGAvailable) {
        const { enhanced, ragUsed } = await enhancePromptWithRAG(input.trim());
        if (ragUsed) {
          enhancedInput = enhanced;
        }
      }

      const result = await engineRef.current.execute(enhancedInput, {
        enableSynthesis: true,
        onProgress: setProgress,
        onAIResponse: (response) => {
          // [REMOVED] console.log(`[AI Response] ${response.ai}: ${response.status}`);
        }
      });

      const assistantMessage: ConversationMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: result.synthesis?.summary || '응답 완료',
        timestamp: Date.now(),
        mode: result.mode,
        result
      };

      setMessages((prev) => [...prev, assistantMessage]);
      onResult?.(result);

    } catch (err) {
      setError(err instanceof Error ? err.message : '실행 오류가 발생했습니다.');
    } finally {
      setIsExecuting(false);
      setProgress(null);
      setDetection(null);
    }
  }, [input, isExecuting, onResult, useRAG, isRAGAvailable]);

  // Enter 키 처리
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* 메시지 영역 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center mb-4">
              <Bot className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">
              NCO Agent 모드
            </h2>
            <p className="text-gray-400 max-w-md">
              자연어로 질문하면 자동으로 최적의 모드를 감지하여
              모든 AI에게 동시에 요청하고 결과를 종합합니다.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              {Object.entries(MODE_CONFIG).map(([mode, config]) => {
                const Icon = config.icon;
                return (
                  <div
                    key={mode}
                    className={`flex items-center gap-1 px-2 py-1 bg-card rounded text-xs ${config.color}`}
                  >
                    <Icon className="w-3 h-3" />
                    {config.label}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div key={message.id}>
              {message.role === 'user' ? (
                <div className="flex justify-end">
                  <div className="max-w-2xl bg-blue-600 text-white rounded-lg px-4 py-3">
                    {message.content}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {message.result ? (
                    <ExecutionResultView result={message.result} />
                  ) : (
                    <div className="bg-card rounded-lg px-4 py-3 text-gray-300">
                      {message.content}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {/* 진행 상태 */}
        {progress && <ProgressIndicator progress={progress} />}

        {/* 에러 표시 */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400"
          >
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="ml-auto text-sm hover:text-red-300"
            >
              닫기
            </button>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 입력 영역 */}
      <div className="border-t border-gray-800 p-4">
        {/* 모드 감지 배지 + Memory Stats + RAG 토글 */}
        <div className="flex items-center justify-between mb-2">
          <AnimatePresence>
            {detection && !isExecuting && (
              <ModeDetectionBadge detection={detection} />
            )}
          </AnimatePresence>

          <div className="flex items-center gap-2">
            {/* 🔥 Memory Stats */}
            {memoryStats.messageCount > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                <Database className="w-3.5 h-3.5" />
                {memoryStats.messageCount}
              </div>
            )}

            {/* RAG Toggle */}
            <button
              onClick={() => setUseRAG(!useRAG)}
              disabled={!isRAGAvailable}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                useRAG && isRAGAvailable
                  ? 'bg-primary/20 text-primary border border-primary/30'
                  : 'bg-card/80 text-gray-400 border border-border'
              } disabled:opacity-50`}
              title={isRAGAvailable ? 'RAG 지식 베이스 사용' : 'RAG 서비스 불가'}
            >
              <BookOpen className="w-3.5 h-3.5" />
              RAG {useRAG && isRAGAvailable ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* 입력 박스 */}
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="메시지를 입력하세요... (자동으로 모드가 감지됩니다)"
              disabled={isExecuting}
              className="w-full px-4 py-3 bg-card border border-border rounded-lg text-white placeholder-gray-500 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
              rows={2}
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isExecuting}
            className="px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            {isExecuting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* 힌트 */}
        <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
          <span>
            "모든 AI에게 비교해줘" → 병렬 | "토론해줘" → 토론 | "결정해줘" → 합의
          </span>
          <span>Enter로 전송 • Shift+Enter 줄바꿈</span>
        </div>
      </div>
    </div>
  );
};

export default UnifiedAgentMode;
