/**
 * UnifiedChatSidebar - Full-Featured Sidebar Chat
 *
 * 대시보드에서 채팅 아이콘 클릭 시 열리는 사이드바 채팅
 * /chat?mode=unified 페이지의 모든 기능을 포함:
 * - 7가지 채팅 모드 (Individual, Parallel, Discussion, Consensus, Delegation, Agent, Unified)
 * - 세션 관리 (새 채팅, 세션 히스토리)
 * - 체크포인트 (되감기)
 * - AI 선택
 * - 파일 컨텍스트
 */

import { useState, useEffect, useRef, useCallback, memo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Bot,
  Sparkles,
  Send,
  Loader2,
  Users,
  MessageSquare,
  Vote,
  Zap,
  AlertCircle,
  CheckCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Copy,
  ThumbsUp,
  ThumbsDown,
  PanelLeft,
  History,
  Bookmark,
  Trash2,
  Plus,
  User,
  Target,
  GitBranch
} from 'lucide-react';
import {
  getNCOCliEngine,
  type ExecutionResult,
  type AIResponse,
  type ExecutionProgress,
  type SynthesisResult
} from '@/lib/nco-cli-engine';
import { detectMode, type DetectedMode, type ModeDetectionResult } from '@/lib/natural-mode-detector';
import type { AIProvider } from '@/lib/nco-client';
import { useCentralRateLimits } from '@/hooks/useCentralRateLimits';
import {
  analyzeForCollaboration,
  getCollaborationModeDisplayName,
  type CollaborationTriggerResult,
  type CollaborationMode,
} from '@/lib/collaboration-auto-trigger';
import { useAIProvidersAsAIInfo } from '@/context/AIProviderContext';
import { useRateLimitStore } from '@/stores/rate-limit-store';
import type { AIInfo } from '@/types/chat';
import { NCO_COMMANDS, NCOCommand } from '@/lib/nco-commands';

// Mode components - Lazy loaded for performance
const IndividualChat = lazy(() => import('./modes/IndividualChat').then(m => ({ default: m.IndividualChat })));
const ParallelChat = lazy(() => import('./modes/ParallelChat').then(m => ({ default: m.ParallelChat })));
const DiscussionChat = lazy(() => import('./modes/DiscussionChat').then(m => ({ default: m.DiscussionChat })));
const ConsensusChat = lazy(() => import('./modes/ConsensusChat').then(m => ({ default: m.ConsensusChat })));
const DelegationChat = lazy(() => import('./modes/DelegationChat').then(m => ({ default: m.DelegationChat })));
const AgentChat = lazy(() => import('./modes/AgentChat').then(m => ({ default: m.AgentChat })));
const AnalysisChat = lazy(() => import('./modes/AnalysisChat').then(m => ({ default: m.AnalysisChat })));

// Loading fallback for chat modes
const ChatModeLoader = () => (
  <div className="flex items-center justify-center h-full">
    <div className="flex flex-col items-center gap-2">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
      <span className="text-sm text-gray-500">Loading chat mode...</span>
    </div>
  </div>
);

// Session management
import SessionSidebar from './SessionSidebar';
import CheckpointTimeline from './CheckpointTimeline';
import { useActiveSession, useCheckpoints, type SessionMode } from '@/lib/chat-session-manager';

interface UnifiedChatSidebarProps {
  workspaceId?: string;
  isOpen: boolean;
  onClose: () => void;
  onWidthChange?: (width: number) => void;
}

const MIN_WIDTH = 380;
const MAX_WIDTH = 800;
const DEFAULT_WIDTH = 480;

// Chat modes configuration
type SidebarChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent' | 'unified' | 'analysis';

const SIDEBAR_MODES: Array<{
  id: SidebarChatMode;
  name: string;
  icon: React.ReactNode;
  description: string;
}> = [
  { id: 'individual', name: '개별', icon: <User className="h-3 w-3" />, description: '1:1 AI 채팅' },
  { id: 'parallel', name: '병렬', icon: <Zap className="h-3 w-3" />, description: '다중 AI 동시' },
  { id: 'discussion', name: '토론', icon: <MessageSquare className="h-3 w-3" />, description: 'AI 토론' },
  { id: 'consensus', name: '합의', icon: <Target className="h-3 w-3" />, description: 'AI 투표' },
  { id: 'delegation', name: '위임', icon: <GitBranch className="h-3 w-3" />, description: '자동 분배' },
  { id: 'agent', name: '에이전트', icon: <Bot className="h-3 w-3" />, description: '코드 에이전트' },
  { id: 'analysis', name: '분석', icon: <Sparkles className="h-3 w-3" />, description: '웹사이트 분석' },
  { id: 'unified', name: '통합', icon: <Sparkles className="h-3 w-3" />, description: '자동 모드 감지' },
];

// AI color mapping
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

// Mode icons and labels for unified mode
const DEFAULT_MODE_CONFIG = { icon: MessageSquare, label: '토론', color: 'text-purple-400' };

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

// Helper to safely get mode config
function getSafeModeConfig(mode: string | undefined | null) {
  if (!mode) return DEFAULT_MODE_CONFIG;
  return MODE_CONFIG[mode] || DEFAULT_MODE_CONFIG;
}

// Conversation message type
interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  mode?: DetectedMode;
  result?: ExecutionResult;
}

/**
 * AI Response Card Component (compact for sidebar)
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
    success: <CheckCircle className="w-3 h-3 text-green-400" />,
    error: <AlertCircle className="w-3 h-3 text-red-400" />,
    timeout: <Clock className="w-3 h-3 text-yellow-400" />,
    rate_limited: <AlertCircle className="w-3 h-3 text-orange-400" />
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-lg border ${AI_BG_COLORS[response.ai]} overflow-hidden`}
    >
      <div
        className="flex items-center justify-between p-2 cursor-pointer hover:bg-white/5 transition-colors"
        onClick={onToggleExpand}
      >
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-full bg-gradient-to-br ${AI_COLORS[response.ai]} flex items-center justify-center`}>
            <Bot className="w-3 h-3 text-white" />
          </div>
          <span className="font-medium text-white text-sm capitalize">{response.ai}</span>
          <span className="text-xs text-gray-400">
            {(response.duration / 1000).toFixed(1)}s
          </span>
        </div>
        <div className="flex items-center gap-1">
          {statusIcon[response.status]}
          {isExpanded ? <ChevronUp className="w-3 h-3 text-gray-400" /> : <ChevronDown className="w-3 h-3 text-gray-400" />}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-white/10"
          >
            <div className="p-3">
              {response.status === 'success' ? (
                <div className="prose prose-invert prose-sm max-w-none">
                  <pre className="whitespace-pre-wrap text-xs text-gray-300 font-sans max-h-48 overflow-y-auto">
                    {response.response}
                  </pre>
                </div>
              ) : (
                <div className="text-red-400 text-xs">{response.error || '응답 실패'}</div>
              )}

              {response.status === 'success' && (
                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/10">
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-gray-400 hover:text-white transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    {copied ? '복사됨!' : '복사'}
                  </button>
                  <button className="flex items-center gap-1 px-1 py-1 text-xs text-gray-400 hover:text-green-400 transition-colors">
                    <ThumbsUp className="w-3 h-3" />
                  </button>
                  <button className="flex items-center gap-1 px-1 py-1 text-xs text-gray-400 hover:text-red-400 transition-colors">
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
 * Synthesis View Component (compact for sidebar)
 */
const SynthesisView: React.FC<{ synthesis: SynthesisResult }> = ({ synthesis }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-lg p-3 mt-3"
    >
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="w-4 h-4 text-purple-400" />
        <span className="font-medium text-purple-300 text-sm">종합 분석</span>
      </div>

      {synthesis.summary && (
        <div className="mb-3">
          <h4 className="text-xs font-medium text-gray-300 mb-1">요약</h4>
          <p className="text-xs text-gray-400">{synthesis.summary}</p>
        </div>
      )}

      {synthesis.keyPoints && synthesis.keyPoints.length > 0 && (
        <div className="mb-3">
          <h4 className="text-xs font-medium text-gray-300 mb-1">핵심 포인트</h4>
          <ul className="space-y-0.5">
            {synthesis.keyPoints.slice(0, 5).map((point, i) => (
              <li key={i} className="text-xs text-gray-400 flex items-start gap-1">
                <span className="text-purple-400 mt-0.5">•</span>
                <span className="line-clamp-2">{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {synthesis.recommendation && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded p-2">
          <h4 className="text-xs font-medium text-blue-300 mb-1">💡 추천</h4>
          <p className="text-xs text-gray-300">{synthesis.recommendation}</p>
        </div>
      )}
    </motion.div>
  );
};

/**
 * Execution Result View Component (sidebar version)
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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ModeIcon className={`w-4 h-4 ${modeConfig.color}`} />
          <span className={`text-xs font-medium ${modeConfig.color}`}>
            {modeConfig.label} 모드
          </span>
          <span className="text-xs text-gray-500">
            • {result.participatingAIs.length}개 AI • {(result.totalDuration / 1000).toFixed(1)}초
          </span>
        </div>
        <button
          onClick={showAllCards ? collapseAll : expandAll}
          className="text-xs text-gray-400 hover:text-white transition-colors"
        >
          {showAllCards ? '모두 접기' : '모두 펼치기'}
        </button>
      </div>

      <div className="space-y-2">
        {result.responses.map((response) => (
          <AIResponseCard
            key={`${response.ai}-${response.startTime}`}
            response={response}
            isExpanded={expandedCards.has(response.ai)}
            onToggleExpand={() => toggleCard(response.ai)}
          />
        ))}
      </div>

      {result.synthesis && <SynthesisView synthesis={result.synthesis} />}
    </div>
  );
};

/**
 * Progress Indicator Component (sidebar version)
 */
const ProgressIndicator: React.FC<{ progress: ExecutionProgress }> = ({ progress }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-center gap-2 p-3 bg-card/50 rounded-lg border border-border"
    >
      <Loader2 className="w-4 h-4 text-blue-400 animate-spin flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-xs text-gray-300 truncate">{progress.message}</div>
        <div className="flex items-center gap-2 mt-1">
          <div className="flex-1 h-1 bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
              initial={{ width: 0 }}
              animate={{ width: `${progress.progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <span className="text-xs text-gray-500 flex-shrink-0">{progress.progress}%</span>
        </div>
        {progress.completedAIs.length > 0 && (
          <div className="flex items-center gap-1 mt-1">
            {progress.completedAIs.map((ai) => (
              <div
                key={ai}
                className={`w-5 h-5 rounded-full bg-gradient-to-br ${AI_COLORS[ai]} flex items-center justify-center`}
                title={ai}
              >
                <CheckCircle className="w-2.5 h-2.5 text-white" />
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/**
 * Mode Detection Badge Component
 */
const ModeDetectionBadge: React.FC<{ detection: ModeDetectionResult | null }> = ({ detection }) => {
  if (!detection) return null;

  const config = getSafeModeConfig(detection.mode);
  const ModeIcon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex items-center gap-2 px-2 py-1 bg-card/80 border border-border rounded-full"
    >
      <ModeIcon className={`w-3 h-3 ${config.color}`} />
      <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
      <span className="text-xs text-gray-500">
        {Math.round(detection.confidence * 100)}%
      </span>
    </motion.div>
  );
};

/**
 * Collaboration Analysis Badge Component
 * Shows when auto-collaboration is recommended
 */
const CollaborationBadge: React.FC<{ analysis: CollaborationTriggerResult | null }> = ({ analysis }) => {
  if (!analysis || !analysis.shouldCollaborate) return null;

  const modeColors: Record<CollaborationMode, string> = {
    individual: 'text-gray-400 bg-gray-500/10 border-gray-500/30',
    parallel: 'text-green-400 bg-green-500/10 border-green-500/30',
    discussion: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    consensus: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  };

  const modeIcons: Record<CollaborationMode, string> = {
    individual: '1',
    parallel: '||',
    discussion: '?',
    consensus: 'O',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${modeColors[analysis.mode]}`}
    >
      <span className="text-xs font-bold">{modeIcons[analysis.mode]}</span>
      <div className="flex flex-col">
        <span className="text-xs font-medium">
          자동 협업: {getCollaborationModeDisplayName(analysis.mode)}
        </span>
        <span className="text-[10px] opacity-70">
          {analysis.selectedAIs.length}개 AI • {analysis.reasoning}
        </span>
      </div>
      <span className="text-[10px] ml-auto opacity-50">
        {Math.round(analysis.confidence * 100)}%
      </span>
    </motion.div>
  );
};

/**
 * Unified Mode Content - NCO Agent Mode
 */
function UnifiedModeContent({ availableAIs }: { availableAIs: AIProvider[] }) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const [progress, setProgress] = useState<ExecutionProgress | null>(null);
  const [detection, setDetection] = useState<ModeDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // State for slash commands
  const [showCommands, setShowCommands] = useState(false);
  const [commandFilter, setCommandFilter] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Auto-collaboration analysis state
  const [collaborationAnalysis, setCollaborationAnalysis] = useState<CollaborationTriggerResult | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef(getNCOCliEngine());

  // Update enabled AIs
  useEffect(() => {
    if (availableAIs.length > 0) {
      engineRef.current.setEnabledAIs(availableAIs);
    }
  }, [availableAIs]);

  // Scroll to end
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time mode detection
  useEffect(() => {
    if (input.trim().length > 5) {
      const detected = detectMode(input, availableAIs);
      setDetection(detected);
    } else {
      setDetection(null);
    }
  }, [input, availableAIs]);

  // Real-time collaboration analysis (auto-trigger detection)
  useEffect(() => {
    if (input.trim().length > 10) {
      const analysis = analyzeForCollaboration(input);
      setCollaborationAnalysis(analysis);
    } else {
      setCollaborationAnalysis(null);
    }
  }, [input]);

  // Reset selectedIndex when commandFilter changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [commandFilter]);

  // Handle input change for slash commands
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      setInput(newValue);

      // Check for slash commands
      if (newValue.startsWith('/') && !newValue.includes(' ')) {
        const filter = newValue.slice(1);
        setCommandFilter(filter);
        setShowCommands(true);
        setSelectedIndex(0);
      } else {
        setShowCommands(false);
      }
    },
    []
  );

  // Send message
  const handleSubmit = useCallback(async () => {
    if (!input.trim() || isExecuting || availableAIs.length === 0) return;

    // ... (rest of handleSubmit logic)


    // Check if the input is a command
    if (input.startsWith('/')) {
      const commandId = input.substring(1).split(' ')[0];
      const command = NCO_COMMANDS.find(cmd => cmd.name === commandId);
      if (command) {
        // For now, just display the command. Actual execution is complex and will be handled later.
        const commandMessage: ConversationMessage = {
          id: `cmd-${Date.now()}`,
          role: 'user',
          content: `Executing command: ${input}`,
          timestamp: Date.now(),
        };
        setMessages((prev) => [...prev, commandMessage]);
        setInput('');
        setShowCommands(false);
        setCommandFilter('');
        setSelectedIndex(0);
        return;
      }
    }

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
      const result = await engineRef.current.execute(input.trim(), {
        enableSynthesis: true,
        onProgress: setProgress,
        onAIResponse: (response) => {
          // [REMOVED] console.log(`[Unified AI Response] ${response.ai}: ${response.status}`);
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

    } catch (err) {
      setError(err instanceof Error ? err.message : '실행 오류가 발생했습니다.');
    } finally {
      setIsExecuting(false);
      setProgress(null);
      setDetection(null);
    }
  }, [input, isExecuting, availableAIs]);

  // Enter key handling
  const handleKeyDown = (e: React.KeyboardEvent) => {
    // CRITICAL: Ignore keydown during IME composition to prevent duplicate inputs
    if (e.nativeEvent.isComposing || e.key === 'Process') {
      return;
    }

    // Handle command selection
    if (showCommands && NCO_COMMANDS.length > 0) {
      const filtered = NCO_COMMANDS.filter(cmd =>
        cmd.name.toLowerCase().includes(commandFilter.toLowerCase())
      );
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const selected = filtered[selectedIndex];
        if (selected) {
          setInput(`/${selected.name}${selected.placeholder ? ' ' + selected.placeholder : ''} `);
          setShowCommands(false);
          setCommandFilter('');
          setSelectedIndex(0);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowCommands(false);
        setCommandFilter('');
        setSelectedIndex(0);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center mb-4">
              <Bot className="w-7 h-7 text-white" />
            </div>
            <p className="text-center font-medium text-white mb-1">NCO Agent 모드</p>
            <p className="text-xs text-center text-gray-500 max-w-xs">
              자연어로 질문하면 자동으로 최적의 모드를 감지하여
              모든 AI에게 동시에 요청하고 결과를 종합합니다.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1 mt-3">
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
                  <div className="max-w-[85%] bg-blue-600 text-white rounded-lg px-3 py-2 text-sm">
                    {message.content}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {message.result ? (
                    <ExecutionResultView result={message.result} />
                  ) : (
                    <div className="bg-card rounded-lg px-3 py-2 text-gray-300 text-sm">
                      {message.content}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {progress && <ProgressIndicator progress={progress} />}

        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 p-2 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-xs"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError(null)} className="text-xs hover:text-red-300">닫기</button>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-800 p-3">
        <AnimatePresence>
          {detection && !isExecuting && (
            <div className="mb-2">
              <ModeDetectionBadge detection={detection} />
            </div>
          )}
          {collaborationAnalysis && collaborationAnalysis.shouldCollaborate && !isExecuting && (
            <div className="mb-2">
              <CollaborationBadge analysis={collaborationAnalysis} />
            </div>
          )}
        </AnimatePresence>

        {/* Input 박스 */}
        <div className="flex items-end gap-2">
          {showCommands && (
            <div className="absolute bottom-full left-0 w-72 mb-2 py-1 bg-popover border border-border rounded-lg shadow-lg z-50 max-h-48 overflow-y-auto">
              {NCO_COMMANDS.filter(cmd => cmd.name.toLowerCase().includes(commandFilter.toLowerCase())).map((cmd, index) => (
                <button
                  key={cmd.id}
                  onClick={() => {
                    setInput(`/${cmd.name}${cmd.placeholder ? ' ' + cmd.placeholder : ''} `);
                    setShowCommands(false);
                    setCommandFilter('');
                    setSelectedIndex(0);
                    inputRef.current?.focus();
                  }}
                  className={`w-full px-3 py-1.5 text-sm text-left hover:bg-muted ${
                    index === selectedIndex ? 'bg-primary/10' : ''
                  }`}
                >
                  <div className="font-medium">/{cmd.name}</div>
                  {cmd.description && (
                    <div className="text-xs text-muted-foreground">{cmd.description}</div>
                  )}
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={inputRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="메시지를 입력하세요... (Shift+Enter로 줄바꿈)"
            disabled={isExecuting || availableAIs.length === 0}
            className="flex-1 bg-card border border-border rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
            rows={1}
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isExecuting || availableAIs.length === 0}
            className="p-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg transition-colors"
          >
            {isExecuting ? (
              <Loader2 className="w-4 h-4 text-white animate-spin" />
            ) : (
              <Send className="w-4 h-4 text-white" />
            )}
          </button>
        </div>

        <div className="mt-2 text-xs text-gray-600 text-center">
          {availableAIs.length}개 AI가 자동으로 협업합니다
        </div>
      </div>
    </div>
  );
}

/**
 * Main UnifiedChatSidebar Component
 * Wrapped with React.memo to prevent unnecessary re-renders
 */
const UnifiedChatSidebar = memo(function UnifiedChatSidebar({
  workspaceId = 'default',
  isOpen,
  onClose,
  onWidthChange,
}: UnifiedChatSidebarProps) {
  // Sidebar state
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Chat mode
  const [chatMode, setChatMode] = useState<SidebarChatMode>(() => {
    const saved = localStorage.getItem('chat_sidebar_mode_unified');
    return (saved as SidebarChatMode) || 'unified';
  });

  // Selected AI for individual mode
  const [selectedAI, setSelectedAI] = useState<AIProvider>('gemini');

  // Panel visibility
  const [showSessionSidebar, setShowSessionSidebar] = useState(false);
  const [showCheckpoints, setShowCheckpoints] = useState(false);

  // Get AIs from centralized context
  const { availableAIs: contextAIs, isLoading: isLoadingAIsRaw } = useAIProvidersAsAIInfo();
  const availableAIs = contextAIs as unknown as AIInfo[];

  // 로딩 타임아웃: 5초 후 강제 로딩 완료 처리
  const [loadingTimeout, setLoadingTimeout] = useState(false);
  useEffect(() => {
    if (isLoadingAIsRaw) {
      const timeout = setTimeout(() => {
        // [REMOVED] console.warn('[UnifiedChatSidebar] AI loading timeout (5s), proceeding with available AIs');
        setLoadingTimeout(true);
      }, 5000);
      return () => clearTimeout(timeout);
    } else {
      setLoadingTimeout(false);
    }
  }, [isLoadingAIsRaw]);

  // 실제 로딩 상태: 타임아웃 또는 실제 로딩 완료 시 false
  const isLoadingAIs = isLoadingAIsRaw && !loadingTimeout;

  // Rate limits - 중앙화된 rate limit 정보 사용
  const { availableAIs: enabledAIs, availableCount, providers: rateLimitProviders } = useCentralRateLimits();
  
  // Rate limit store에서 직접 체크 (추가 안전장치)
  const { isProviderLimited, availableProviders: rateLimitAvailableProviders } = useRateLimitStore();
  
  // Rate limit되지 않은 AI만 필터링 (중앙화된 체크)
  const filterAvailableAIs = useCallback((ais: AIInfo[]): AIInfo[] => {
    return ais.filter(ai => {
      const providerId = ai.id as AIProvider;
      // 중앙화된 rate limit 체크
      const isLimited = isProviderLimited(providerId);
      // enabledAIs에도 포함되어 있는지 확인
      const isEnabled = enabledAIs.includes(providerId);
      return !isLimited && isEnabled;
    });
  }, [isProviderLimited, enabledAIs]);

  // Session management
  const { session: activeSession, createSession, createCheckpoint, rewind } = useActiveSession();
  const checkpoints = useCheckpoints(activeSession?.id || null);

  // Save mode preference
  useEffect(() => {
    localStorage.setItem('chat_sidebar_mode_unified', chatMode);
  }, [chatMode]);

  // Resize handling
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
        onWidthChange?.(newWidth);
      }
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, onWidthChange]);

  // Notify width on mount
  useEffect(() => {
    onWidthChange?.(sidebarWidth);
  }, [sidebarWidth, onWidthChange]);

  // Escape key handling
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Create checkpoint
  const handleCreateCheckpoint = useCallback((label?: string) => {
    const checkpointLabel = label || `체크포인트 ${new Date().toLocaleTimeString('ko-KR')}`;
    createCheckpoint({
      type: 'manual',
      label: checkpointLabel,
    });
  }, [createCheckpoint]);

  // Create new session
  const handleCreateSession = useCallback((mode: SessionMode) => {
    createSession({
      mode,
      title: `새 ${mode} 세션`,
    });
    setChatMode(mode as SidebarChatMode);
  }, [createSession]);

  // Rewind to checkpoint
  const handleRewindToCheckpoint = useCallback((checkpointId: string) => {
    rewind(checkpointId);
  }, [rewind]);

  // Clear chat
  const handleClear = useCallback(() => {
    if (!confirm('모든 메시지를 삭제하시겠습니까?')) return;
    // Clear implementation would go here
  }, []);

  if (!isOpen) return null;

  return (
    <>
      <div
        ref={sidebarRef}
        className="fixed right-0 top-0 h-full z-50 shadow-2xl bg-background flex flex-col"
        style={{ width: `${sidebarWidth}px` }}
      >
        {/* Resize Handle */}
        <div
          className={`absolute left-0 top-0 h-full w-1 cursor-col-resize hover:bg-purple-500 transition-colors ${
            isResizing ? 'bg-purple-500' : 'bg-transparent'
          }`}
          onMouseDown={handleMouseDown}
        />

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <span className="font-semibold text-white">NCO Chat</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-400">
              {availableCount}개 AI
            </span>
            <button
              onClick={() => setShowSessionSidebar(!showSessionSidebar)}
              className={`p-1.5 hover:bg-card rounded-lg transition-colors ${showSessionSidebar ? 'bg-purple-500/20 text-purple-400' : ''}`}
              title="세션 히스토리"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowCheckpoints(!showCheckpoints)}
              className={`p-1.5 hover:bg-card rounded-lg transition-colors ${showCheckpoints ? 'bg-purple-500/20 text-purple-400' : ''}`}
              title="체크포인트"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleCreateCheckpoint()}
              className="p-1.5 hover:bg-card rounded-lg transition-colors"
              title="체크포인트 생성"
            >
              <Bookmark className="w-4 h-4 text-gray-400" />
            </button>
            <button
              onClick={handleClear}
              className="p-1.5 hover:bg-red-500/20 rounded-lg transition-colors"
              title="채팅 지우기"
            >
              <Trash2 className="w-4 h-4 text-gray-400" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-card rounded-lg transition-colors"
              title="닫기 (ESC)"
            >
              <X className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex border-b border-gray-800 bg-background/50 overflow-x-auto">
          {SIDEBAR_MODES.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setChatMode(mode.id)}
              className={`flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium transition-all whitespace-nowrap ${
                chatMode === mode.id
                  ? 'bg-purple-600 text-white'
                  : 'hover:bg-card text-gray-400'
              }`}
              title={mode.description}
            >
              {mode.icon}
              <span>{mode.name}</span>
            </button>
          ))}
        </div>

        {/* Mode Content */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {isLoadingAIs ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
              <p className="text-sm text-gray-400">AI 제공자 로딩 중...</p>
              <button
                onClick={() => setLoadingTimeout(true)}
                className="text-xs text-purple-400 hover:text-purple-300 underline"
              >
                로딩 건너뛰기
              </button>
            </div>
          ) : chatMode === 'unified' ? (
            <UnifiedModeContent availableAIs={enabledAIs} />
          ) : (
            <Suspense fallback={<ChatModeLoader />}>
              {chatMode === 'individual' ? (
                <IndividualChat
                  selectedAI={selectedAI}
                  availableAIs={filterAvailableAIs(availableAIs)}
                  onAIChange={setSelectedAI}
                />
              ) : chatMode === 'parallel' ? (
                <ParallelChat availableAIs={filterAvailableAIs(availableAIs)} />
              ) : chatMode === 'discussion' ? (
                <DiscussionChat availableAIs={filterAvailableAIs(availableAIs)} />
              ) : chatMode === 'consensus' ? (
                <ConsensusChat availableAIs={filterAvailableAIs(availableAIs)} />
              ) : chatMode === 'delegation' ? (
                <DelegationChat availableAIs={filterAvailableAIs(availableAIs)} />
              ) : chatMode === 'agent' ? (
                <AgentChat availableAIs={filterAvailableAIs(availableAIs)} />
              ) : chatMode === 'analysis' ? (
                <AnalysisChat />
              ) : null}
            </Suspense>
          )}
        </div>

        {/* Checkpoint Timeline Panel */}
        {showCheckpoints && (
          <div className="absolute right-full top-0 bottom-0 w-72 bg-background border-r border-gray-800 shadow-lg overflow-y-auto">
            <div className="p-3 border-b border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2 text-white">
                <History className="h-4 w-4" />
                체크포인트
              </h3>
              <button
                onClick={() => setShowCheckpoints(false)}
                className="p-1 hover:bg-card rounded"
              >
                <X className="h-4 w-4 text-gray-400" />
              </button>
            </div>
            <div className="p-3">
              <CheckpointTimeline
                checkpoints={checkpoints}
                currentMessageIndex={0}
                onRewind={handleRewindToCheckpoint}
                compact
              />
            </div>
          </div>
        )}

        {/* Session Sidebar Panel */}
        {showSessionSidebar && (
          <div className="absolute right-full top-0 bottom-0">
            <SessionSidebar
              onSessionSelect={(sessionId) => {
                // [REMOVED] console.log('Session selected:', sessionId);
                setShowSessionSidebar(false);
              }}
              onCreateSession={handleCreateSession}
            />
          </div>
        )}
      </div>

      {/* Backdrop - only covers the area between left sidebar and chat sidebar */}
      {/* Note: Removed onClick={onClose} - chat should only close via explicit close button or ESC key */}
      <div
        className="fixed top-0 bottom-0 bg-black/20 z-40 pointer-events-none"
        style={{
          left: '288px', // Default sidebar width
          right: `${sidebarWidth}px` // Chat sidebar width
        }}
      />
    </>
  );
});

UnifiedChatSidebar.displayName = 'UnifiedChatSidebar';

export default UnifiedChatSidebar;
