/**
 * VibeChat Component - v5.0 (Enhanced Output & Streaming)
 *
 * Features:
 * - Real-time streaming display
 * - Enhanced cognitive state visualization (persists after completion)
 * - Markdown & code block rendering for AI responses
 * - Tool execution progress with detailed results
 * - Execution summary with file changes
 */

import { memo, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Sparkles,
  Brain,
  Send,
  StopCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Terminal,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Zap,
  Layout,
  FileCode,
  Play,
  FileEdit,
  Code2,
  FileText,
  FolderPlus,
  Clock,
  Target,
  ListChecks,
  Link,
  Image,
  X,
  Globe,
  Palette,
  Layers,
  Clipboard,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { VibeMessage, ToolCallResult } from '@/stores/vibe-store';
import type { CognitiveState, ActionPlan, PlanStep } from '@/lib/vibe/nco-cognitive-loop';
import { enhancePrompt, type EnhancePromptResult } from '@/lib/vibe/nco-cognitive-loop';
import { useVibeStore } from '@/stores/vibe-store';
import { ALL_AI_PROVIDERS, AI_PROVIDER_DISPLAY_NAMES } from '@/types/ai-provider';
import { LAYOUT_SHORTCUTS } from '@/lib/vibe/constants';

import { vibeLogger } from '@/lib/logger';
interface VibeChatProps {
  messages: VibeMessage[];
  isThinking: boolean;
  cognitiveState: CognitiveState | null;
  onSendMessage: (content: string) => void;
  onAbort: () => void;
}

// Website analysis result type
interface WebsiteAnalysisResult {
  url: string;
  platform: string | null;
  cssFramework: string | null;
  jsLibraries: string[];
  fonts: string[];
  colors: {
    primary: string[];
    accent: string[];
    background: string[];
    text: string[];
  };
  animationType: string;
}

// Attached image type
interface AttachedImage {
  id: string;
  file?: File;
  dataUrl: string;
  name: string;
}

// Prompt Templates for quick start - High-Fidelity Webflow/Framer level instructions
const PROMPT_TEMPLATES = [
  {
    label: 'Premium 랜딩 페이지',
    icon: Layout,
    prompt: '최고급 프리미엄 랜딩 페이지를 만들어줘. Framer Motion을 사용하여 스크롤 시 요소들이 부드럽게 등장하고, Glassmorphism 효과가 적용된 고정 헤더, 화려한 그라데이션 텍스트가 포함된 히어로 섹션을 포함해. 반응형 디자인과 다크모드를 완벽하게 지원해야 해.'
  },
  {
    label: 'SaaS 대시보드',
    icon: Layout,
    prompt: '모던한 SaaS 대시보드를 만들어줘. 사이드바에는 세련된 아이콘 네비게이션이 있고, 메인 영역에는 통계 요약 카드와 Recharts를 사용한 실시간 매출 그래프, 그리고 최근 활동 목록을 포함해. 전체적으로 Tailwind의 간결하고 전문적인 스타일을 유지해줘.'
  },
  {
    label: '포트폴리오 (Cinematic)',
    icon: Sparkles,
    prompt: '영화 같은 느낌의 크리에이티브 포트폴리오를 만들어줘. 큰 폰트의 타이포그래피, 이미지 마우스 호버 시 줌 효과, 부드러운 페이지 전환 애니메이션을 포함해. 프로젝트 갤러리는 그리드 레이아웃으로, 자기소개 섹션은 깔끔한 타임라인 스타일로 작성해줘.'
  },
  {
    label: 'AI 쇼핑몰 (Next-gen)',
    icon: Layout,
    prompt: '차세대 이커머스 메인 페이지를 만들어줘. 상품 카드에는 3D 기울기 효과(Tilt)를 적용하고, 장바구니 담기 클릭 시 부드러운 팝업 애니메이션을 보여줘. 검색바는 AI 추천 기능이 있는 것처럼 스마트하게 디자인하고, 모바일 우선의 반응형 레이아웃을 구현해줘.'
  },
  {
    label: '컴포넌트 라이브러리',
    icon: Layers,
    prompt: 'Shadcn UI 스타일의 재사용 가능한 컴포넌트 세트(Button, Input, Card, Modal)를 만들어줘. 각 컴포넌트는 다크/라이트 모드 대응이 완벽해야 하고, 접근성(ARIA)을 고려한 마크업과 부드러운 상태 변화 애니메이션을 포함해야 해.'
  },
];

export const VibeChat = memo(function VibeChat({
  messages,
  isThinking,
  cognitiveState,
  onSendMessage,
  onAbort
}: VibeChatProps) {
  const [inputValue, setInputValue] = useState('');
  const [showCompletedPlan, setShowCompletedPlan] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Per-prompt AI selection (bolt.diy pattern)
  const preferredAIProvider = useVibeStore((s) => s.preferredAIProvider);
  const setPreferredAIProvider = useVibeStore((s) => s.setPreferredAIProvider);

  // URL Analysis State
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<WebsiteAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Image Attachment State
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Prompt Enhancer State (bolt.diy pattern)
  const [isEnhancing, setIsEnhancing] = useState(false);

  // Component Mode State (openv0 pattern)
  const [componentMode, setComponentMode] = useState(false);

  // Prompt Template Selector State
  const [showTemplates, setShowTemplates] = useState(false);

  // Keep track of the last completed plan to show after execution
  const [lastCompletedPlan, setLastCompletedPlan] = useState<ActionPlan | null>(null);

  // Update last completed plan when execution finishes
  useEffect(() => {
    if (cognitiveState?.plan && cognitiveState.phase === 'idle') {
      const hasCompletedSteps = cognitiveState.plan.steps.some(s => s.status === 'completed');
      if (hasCompletedSteps) {
        setLastCompletedPlan(cognitiveState.plan);
      }
    }
  }, [cognitiveState]);

  // Clear last completed plan when starting new execution
  useEffect(() => {
    if (isThinking && cognitiveState?.phase === 'orient') {
      setLastCompletedPlan(null);
    }
  }, [isThinking, cognitiveState?.phase]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, cognitiveState]);

  const handleSend = useCallback(() => {
    if (!inputValue.trim() || isThinking) return;
    let message = String(inputValue).trim();

    // Component mode prefix (openv0 pattern)
    if (componentMode) {
      message = `[COMPONENT MODE] Generate a single, self-contained React component: ${message}`;
    }

    // URL detection: if the user pastes a URL on its own, suggest cloning
    const urlOnly = message.match(/^(https?:\/\/[^\s]+)$/);
    if (urlOnly && !message.includes('clone') && !message.includes('Clone')) {
      message = `Clone and recreate this website as a React app: ${urlOnly[1]}`;
    }

    // Image-to-code: if images are attached, prepend generation instruction
    if (attachedImages.length > 0) {
      message = `[GENERATE FROM IMAGE] Based on the attached screenshot/wireframe, generate the UI code. ${message}`;
    }

    onSendMessage(message);
    setInputValue('');
    setAttachedImages([]);
  }, [inputValue, isThinking, onSendMessage, componentMode, attachedImages]);

  // Prompt enhancement feedback state
  const [enhanceFeedback, setEnhanceFeedback] = useState<{ message: string; type: 'success' | 'fallback' | 'error' } | null>(null);

  // Prompt Enhancer (bolt.diy pattern) - improves user prompt before sending
  const handleEnhancePrompt = useCallback(async () => {
    if (!inputValue.trim() || isEnhancing || isThinking) return;
    setIsEnhancing(true);
    setEnhanceFeedback(null);
    try {
      const result: EnhancePromptResult = await enhancePrompt(inputValue.trim());
      if (result.enhanced && result.enhanced !== inputValue.trim()) {
        setInputValue(result.enhanced);
        if (result.method === 'api') {
          setEnhanceFeedback({ message: 'AI 강화 완료', type: 'success' });
        } else {
          setEnhanceFeedback({ message: '로컬 템플릿 강화 적용', type: 'fallback' });
        }
      } else {
        setEnhanceFeedback({ message: '이미 충분히 상세한 프롬프트입니다', type: 'success' });
      }
      // Auto-dismiss feedback after 3s
      setTimeout(() => setEnhanceFeedback(null), 3000);
    } catch (err) {
      vibeLogger.warn('[VibeChat] Prompt enhancement failed:', err);
      setEnhanceFeedback({ message: '강화 실패', type: 'error' });
      setTimeout(() => setEnhanceFeedback(null), 3000);
    } finally {
      setIsEnhancing(false);
    }
  }, [inputValue, isEnhancing, isThinking]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  // URL Analysis Handler
  const handleAnalyzeUrl = useCallback(async () => {
    if (!urlInput.trim()) return;

    // Validate URL
    try {
      new URL(urlInput);
    } catch {
      setAnalysisError('올바른 URL을 입력하세요 (https://...)');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const response = await fetch('/api/website/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || '분석 실패');
      }

      const data = await response.json();

      setAnalysisResult({
        url: data.url,
        platform: data.stack?.platform,
        cssFramework: data.stack?.cssFramework,
        jsLibraries: data.stack?.jsLibraries?.map((l: { name: string }) => l.name) || [],
        fonts: data.stack?.fonts?.map((f: { family: string }) => f.family) || [],
        colors: {
          primary: data.design?.colors?.primary || [],
          accent: data.design?.colors?.accent || [],
          background: data.design?.colors?.background || [],
          text: data.design?.colors?.text || [],
        },
        animationType: data.animations?.type || 'CSS',
      });
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : '분석 중 오류 발생');
    } finally {
      setIsAnalyzing(false);
    }
  }, [urlInput]);

  // Apply analyzed style to prompt
  const handleApplyAnalysis = useCallback(() => {
    if (!analysisResult) return;

    const stylePrompt = `
참조 웹사이트: ${analysisResult.url}
- 플랫폼: ${analysisResult.platform || '알 수 없음'}
- CSS 프레임워크: ${analysisResult.cssFramework || '알 수 없음'}
- 애니메이션: ${analysisResult.animationType}
- 라이브러리: ${analysisResult.jsLibraries.slice(0, 5).join(', ')}
- 색상 팔레트: 배경(${analysisResult.colors.background.slice(0, 2).join(', ')}), 텍스트(${analysisResult.colors.text.slice(0, 2).join(', ')}), 강조(${analysisResult.colors.accent.slice(0, 2).join(', ')})

위 스타일을 참조하여 `;

    setInputValue(prev => stylePrompt + prev);
    setShowUrlInput(false);
  }, [analysisResult]);

  // Image attachment handlers
  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setAttachedImages(prev => [
          ...prev,
          {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            file,
            dataUrl,
            name: file.name,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleRemoveImage = useCallback((id: string) => {
    setAttachedImages(prev => prev.filter(img => img.id !== id));
  }, []);

  // Clipboard paste handler
  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;

        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          setAttachedImages(prev => [
            ...prev,
            {
              id: `img-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              file,
              dataUrl,
              name: `클립보드 이미지 ${new Date().toLocaleTimeString()}`,
            },
          ]);
        };
        reader.readAsDataURL(file);
        break;
      }
    }
  }, []);

  // Enhanced send with images
  const handleSendWithAttachments = useCallback(() => {
    if ((!inputValue.trim() && attachedImages.length === 0) || isThinking) return;

    let content = inputValue.trim();

    // Add image context to prompt
    if (attachedImages.length > 0) {
      const imageDescriptions = attachedImages.map((img, i) => `[첨부 이미지 ${i + 1}: ${img.name}]`).join('\n');
      content = `${imageDescriptions}\n\n${content}`;

      // For AI processing, we could also send base64 data
      // This would require backend support for multimodal models
    }

    onSendMessage(content);
    setInputValue('');
    setAttachedImages([]);
    setAnalysisResult(null);
    setShowUrlInput(false);
  }, [inputValue, attachedImages, isThinking, onSendMessage]);

  const isExecuting = cognitiveState && String(cognitiveState.phase) !== 'idle';

  return (
    <div className="h-full flex flex-col bg-card/50">
      {/* Header */}
      <div className="p-3 border-b border-border bg-black/20">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-lg transition-all ${
              isThinking
                ? 'bg-gradient-to-br from-amber-500 to-orange-600 animate-pulse'
                : 'bg-gradient-to-br from-indigo-500 to-purple-600'
            }`}>
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold">NCO 자율 에이전트</h3>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                {isThinking ? '사이클 실행 중...' : '임무 대기 중'}
              </p>
            </div>
          </div>
          {cognitiveState && Number(cognitiveState.iteration) > 0 && (
            <div className="text-[10px] px-2 py-1 bg-purple-500/10 text-purple-400 rounded-full border border-purple-500/20">
              반복 {String(cognitiveState.iteration)}
            </div>
          )}
        </div>

        {/* Active Execution Display */}
        <AnimatePresence>
          {isExecuting && cognitiveState && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <CognitiveStateDisplay state={cognitiveState} isActive={true} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Completed Plan Summary (persists after execution) */}
        {!isExecuting && lastCompletedPlan && showCompletedPlan && (
          <div className="mt-2">
            <CompletedPlanSummary
              plan={lastCompletedPlan}
              onDismiss={() => setShowCompletedPlan(false)}
            />
          </div>
        )}
      </div>

      {/* Bolt.diy-style: File Actions Ticker during AI Execution */}
      <AnimatePresence>
        {isExecuting && cognitiveState?.plan?.steps && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-border overflow-hidden"
          >
            <div className="px-3 py-2 bg-gradient-to-r from-blue-500/5 via-purple-500/5 to-pink-500/5">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                  </motion.div>
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">파일 작업</span>
                </div>
                <div className="flex-1 h-px bg-gradient-to-r from-amber-500/20 to-transparent" />
                <span className="text-[9px] text-muted-foreground">
                  {cognitiveState.plan.steps.filter(s => String(s.status) === 'completed').length}/{cognitiveState.plan.steps.length} 완료
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cognitiveState.plan.steps.map((step, i) => {
                  const status = String(step.status);
                  const tool = String(step.tool || '');
                  const args = step.args as Record<string, unknown> | undefined;
                  const fileName = args?.path ? String(args.path).split('/').pop() : null;
                  const isFile = tool === 'write_file' || tool === 'search_replace' || tool === 'read_file';
                  if (!isFile) return null;
                  return (
                    <motion.div
                      key={String(step.id)}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.05 }}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono transition-all ${
                        status === 'completed' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20' :
                        status === 'executing' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 animate-pulse' :
                        'bg-white/5 text-muted-foreground border border-white/5'
                      }`}
                    >
                      {status === 'completed' ? <CheckCircle2 className="w-2.5 h-2.5" /> :
                       status === 'executing' ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> :
                       <div className="w-2.5 h-2.5 rounded-full border border-current opacity-40" />}
                      {tool === 'write_file' ? (
                        <span className="text-blue-400">+</span>
                      ) : tool === 'search_replace' ? (
                        <span className="text-purple-400">~</span>
                      ) : (
                        <span className="text-cyan-400">r</span>
                      )}
                      <span className="truncate max-w-[80px]">{fileName || String(step.description).slice(0, 15)}</span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 scroll-smooth">
        {messages.map((message) => (
          <MessageBubble key={String(message.id)} message={message} />
        ))}
        {isThinking && !cognitiveState && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>NCO 인지 루프 초기화 중...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border bg-black/10 space-y-3">
        {/* URL Analysis Panel */}
        <AnimatePresence>
          {showUrlInput && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="p-3 rounded-xl bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border border-blue-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-semibold text-blue-400">웹사이트 스타일 분석</span>
                  </div>
                  <button
                    onClick={() => {
                      setShowUrlInput(false);
                      setAnalysisResult(null);
                      setAnalysisError(null);
                    }}
                    className="p-1 hover:bg-white/10 rounded"
                  >
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {/* URL Input */}
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com"
                    className="flex-1 px-3 py-2 text-sm rounded-lg bg-black/30 border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    onKeyDown={(e) => e.key === 'Enter' && handleAnalyzeUrl()}
                  />
                  <button
                    onClick={handleAnalyzeUrl}
                    disabled={isAnalyzing || !urlInput.trim()}
                    className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg disabled:opacity-50 hover:bg-blue-700 transition-colors flex items-center gap-2"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        분석 중...
                      </>
                    ) : (
                      <>
                        <Layers className="w-4 h-4" />
                        분석
                      </>
                    )}
                  </button>
                </div>

                {/* Analysis Error */}
                {analysisError && (
                  <div className="flex items-center gap-2 text-xs text-red-400 bg-red-500/10 p-2 rounded-lg">
                    <AlertCircle className="w-4 h-4" />
                    {analysisError}
                  </div>
                )}

                {/* Analysis Result */}
                {analysisResult && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 bg-black/20 rounded-lg">
                        <span className="text-muted-foreground">플랫폼:</span>
                        <span className="ml-1 text-cyan-400">{analysisResult.platform || '알 수 없음'}</span>
                      </div>
                      <div className="p-2 bg-black/20 rounded-lg">
                        <span className="text-muted-foreground">애니메이션:</span>
                        <span className="ml-1 text-amber-400">{analysisResult.animationType}</span>
                      </div>
                    </div>

                    {/* Colors */}
                    <div className="p-2 bg-black/20 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Palette className="w-3 h-3 text-pink-400" />
                        <span className="text-[10px] text-muted-foreground">색상 팔레트</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {[...analysisResult.colors.background, ...analysisResult.colors.text, ...analysisResult.colors.accent]
                          .slice(0, 10)
                          .map((color, i) => (
                            <div
                              key={i}
                              className="w-6 h-6 rounded border border-white/20 shadow-sm"
                              style={{ backgroundColor: color }}
                              title={color}
                            />
                          ))}
                      </div>
                    </div>

                    {/* Libraries */}
                    {analysisResult.jsLibraries.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {[...new Set(analysisResult.jsLibraries)].slice(0, 6).map((lib, i) => (
                          <span key={i} className="px-2 py-0.5 text-[10px] bg-emerald-500/20 text-emerald-400 rounded-full">
                            {lib}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Apply Button */}
                    <button
                      onClick={handleApplyAnalysis}
                      className="w-full py-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white text-xs rounded-lg hover:from-blue-700 hover:to-cyan-700 transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      이 스타일로 생성하기
                    </button>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Attached Images Preview */}
        <AnimatePresence>
          {attachedImages.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap gap-2 p-2 rounded-xl bg-purple-500/10 border border-purple-500/20">
                {attachedImages.map((img) => (
                  <div key={img.id} className="relative group">
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      className="w-16 h-16 object-cover rounded-lg border border-white/20"
                    />
                    <button
                      onClick={() => handleRemoveImage(img.id)}
                      className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <div className="absolute inset-x-0 bottom-0 bg-black/60 text-[8px] text-white px-1 py-0.5 truncate rounded-b-lg">
                      {img.name.slice(0, 12)}
                    </div>
                  </div>
                ))}
                <div className="text-[10px] text-purple-400 self-center px-2">
                  {attachedImages.length}개 이미지 첨부됨
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Input Area */}
        <div className="relative">
          {/* Action Buttons */}
          <div className="flex items-center gap-1 mb-2 flex-wrap">
            {/* Per-prompt AI selector (bolt.diy pattern) */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground whitespace-nowrap">이번 요청 AI:</span>
              <select
                value={preferredAIProvider ?? ''}
                onChange={(e) => setPreferredAIProvider(e.target.value || null)}
                className="text-[11px] px-2 py-1 rounded-lg border border-border bg-muted/30 text-foreground focus:outline-none focus:ring-1 focus:ring-purple-500/40"
                title="이 메시지에 사용할 AI 선택 (비우면 자동)"
              >
                <option value="">자동</option>
                {ALL_AI_PROVIDERS.map((id) => (
                  <option key={id} value={id}>
                    {AI_PROVIDER_DISPLAY_NAMES[id]}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setShowUrlInput(!showUrlInput)}
              className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs ${
                showUrlInput ? 'bg-blue-500/20 text-blue-400' : 'hover:bg-white/10 text-muted-foreground'
              }`}
              title="웹사이트 URL 분석"
            >
              <Link className="w-4 h-4" />
              <span className="hidden sm:inline">URL 분석</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2 rounded-lg hover:bg-white/10 text-muted-foreground transition-colors flex items-center gap-1.5 text-xs"
              title="이미지 첨부"
            >
              <Image className="w-4 h-4" />
              <span className="hidden sm:inline">이미지</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              className="hidden"
            />

            {/* Component Mode Toggle (openv0 pattern) */}
            <button
              onClick={() => setComponentMode(!componentMode)}
              className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs ${
                componentMode ? 'bg-cyan-500/20 text-cyan-400' : 'hover:bg-white/10 text-muted-foreground'
              }`}
              title="컴포넌트 모드 (단일 컴포넌트 생성)"
            >
              <Layers className="w-4 h-4" />
              <span className="hidden sm:inline">컴포넌트</span>
            </button>

            {/* Prompt Template Selector */}
            <div className="relative">
              <button
                onClick={() => setShowTemplates(!showTemplates)}
                className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs ${
                  showTemplates ? 'bg-indigo-500/20 text-indigo-400' : 'hover:bg-white/10 text-muted-foreground'
                }`}
                title="프롬프트 템플릿 선택"
              >
                <Clipboard className="w-4 h-4" />
                <span className="hidden sm:inline">템플릿</span>
              </button>

              {/* Template Dropdown */}
              <AnimatePresence>
                {showTemplates && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute bottom-full left-0 mb-2 w-64 bg-[#1a1b26] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50"
                  >
                    <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">프롬프트 템플릿</span>
                      <button onClick={() => setShowTemplates(false)} className="p-0.5 hover:bg-white/10 rounded">
                        <X className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                    <div className="py-1 max-h-[240px] overflow-y-auto">
                      {PROMPT_TEMPLATES.map((tpl, i) => {
                        const TplIcon = tpl.icon;
                        return (
                          <button
                            key={i}
                            onClick={() => {
                              setInputValue(tpl.prompt);
                              setShowTemplates(false);
                              inputRef.current?.focus();
                            }}
                            className="w-full px-3 py-2.5 text-left hover:bg-white/5 transition-colors flex items-center gap-2.5 group"
                          >
                            <div className="w-7 h-7 rounded-lg bg-indigo-500/10 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-500/20 transition-colors">
                              <TplIcon className="w-3.5 h-3.5 text-indigo-400" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-foreground">{tpl.label}</div>
                              <div className="text-[10px] text-muted-foreground truncate">{tpl.prompt.slice(0, 40)}...</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Prompt Enhancer Button (bolt.diy pattern) */}
            <button
              onClick={handleEnhancePrompt}
              disabled={!inputValue.trim() || isEnhancing || isThinking}
              className={`p-2 rounded-lg transition-colors flex items-center gap-1.5 text-xs ${
                isEnhancing ? 'bg-amber-500/20 text-amber-400 animate-pulse' : 'hover:bg-white/10 text-muted-foreground disabled:opacity-30'
              }`}
              title="프롬프트 강화 (AI가 프롬프트를 개선합니다)"
            >
              {isEnhancing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span className="hidden sm:inline">{isEnhancing ? '강화 중...' : '강화'}</span>
            </button>

            {/* Enhance feedback */}
            {enhanceFeedback && (
              <span className={`text-[10px] px-2 py-0.5 rounded-full animate-in fade-in ${
                enhanceFeedback.type === 'success' ? 'bg-emerald-500/20 text-emerald-400' :
                enhanceFeedback.type === 'fallback' ? 'bg-amber-500/20 text-amber-400' :
                'bg-red-500/20 text-red-400'
              }`}>
                {enhanceFeedback.type === 'success' ? <CheckCircle2 className="w-3 h-3 inline mr-1" /> :
                 enhanceFeedback.type === 'fallback' ? <Zap className="w-3 h-3 inline mr-1" /> :
                 <AlertCircle className="w-3 h-3 inline mr-1" />}
                {enhanceFeedback.message}
              </span>
            )}

            <div className="flex-1" />

            <span className="text-[10px] text-muted-foreground">
              Ctrl+V로 이미지 붙여넣기
            </span>
          </div>

          {/* Text Input */}
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendWithAttachments();
              }
            }}
            onPaste={handlePaste}
            placeholder="AI에게 명령하세요 (예: '다크 테마 랜딩 페이지 만들어줘') - 이미지를 붙여넣거나 URL을 분석할 수 있습니다"
            className="w-full resize-none rounded-xl border border-border bg-muted/30 px-4 py-3 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/40 min-h-[60px] max-h-[150px] transition-all"
            rows={2}
            disabled={isThinking}
          />
          <div className="absolute bottom-2 right-2">
            {isThinking ? (
              <button onClick={onAbort} className="p-2 bg-red-500/20 text-red-500 rounded-lg hover:bg-red-500/30 transition-colors" title="실행 중지">
                <StopCircle className="w-5 h-5" />
              </button>
            ) : (
              <button
                onClick={handleSendWithAttachments}
                disabled={!inputValue.trim() && attachedImages.length === 0}
                className="p-2 bg-purple-600 text-white rounded-lg disabled:opacity-30 hover:bg-purple-700 transition-all shadow-md"
              >
                <Send className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// Cognitive State Display (Active Execution)
// ============================================================================

interface CognitiveStateDisplayProps {
  state: CognitiveState;
  isActive?: boolean;
}

const CognitiveStateDisplay = memo(function CognitiveStateDisplay({ state, isActive = true }: CognitiveStateDisplayProps) {
  const phaseConfig: Record<string, { color: string; label: string; description: string; icon: React.ReactNode }> = {
    observe: { color: 'bg-blue-500', label: '관찰 중', description: '프로젝트 파일 및 컨텍스트 읽는 중...', icon: <FileText className="w-3 h-3 text-white" /> },
    orient: { color: 'bg-amber-500', label: '계획 중', description: '액션 플랜 생성 중...', icon: <Target className="w-3 h-3 text-white" /> },
    decide: { color: 'bg-purple-500', label: '결정 중', description: '최적의 접근 방식 선택 중...', icon: <Brain className="w-3 h-3 text-white" /> },
    act: { color: 'bg-emerald-500', label: '실행 중', description: '코드 작성 및 명령 실행 중...', icon: <Play className="w-3 h-3 text-white" /> },
    reflect: { color: 'bg-pink-500', label: '검증 중', description: '결과 확인 중...', icon: <CheckCircle2 className="w-3 h-3 text-white" /> },
    idle: { color: 'bg-slate-500', label: '준비', description: '명령 대기 중', icon: <Clock className="w-3 h-3 text-white" /> }
  };

  const currentPhase = String(state.phase);
  const config = phaseConfig[currentPhase] || phaseConfig.idle;

  // Calculate progress
  const completedSteps = state.plan?.steps.filter(s => String(s.status) === 'completed').length || 0;
  const totalSteps = state.plan?.steps.length || 0;
  const progressPercent = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return (
    <div className={`mt-2 p-3 rounded-xl border space-y-3 ${isActive ? 'bg-muted/20 border-white/10' : 'bg-muted/10 border-white/5'}`}>
      {/* Phase Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-lg ${config.color} flex items-center justify-center ${isActive ? 'animate-pulse' : ''}`}>
            {config.icon}
          </div>
          <div>
            <span className="text-xs font-semibold">{config.label}</span>
            <p className="text-[10px] text-muted-foreground">{config.description}</p>
          </div>
        </div>
        {isActive && <div className={`h-2 w-2 rounded-full ${config.color} animate-pulse`} />}
      </div>

      {/* Progress Bar */}
      {state.plan && totalSteps > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>진행률</span>
            <span>{completedSteps}/{totalSteps} 작업 ({progressPercent}%)</span>
          </div>
          <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400"
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
      )}

      {/* Plan Steps */}
      {state.plan && state.plan.steps.length > 0 && (
        <PlanStepsDisplay steps={state.plan.steps} currentStep={state.currentStep} />
      )}

      {/* Goal Display */}
      {state.plan?.goal && state.plan.goal !== 'No actionable plan' && (
        <div className="flex items-start gap-2 text-[11px] bg-white/5 p-2 rounded-lg">
          <Target className="w-3 h-3 text-amber-400 mt-0.5 flex-shrink-0" />
          <span className="text-muted-foreground">{String(state.plan.goal)}</span>
        </div>
      )}
    </div>
  );
});

// ============================================================================
// Plan Steps Display
// ============================================================================

const PlanStepsDisplay = memo(function PlanStepsDisplay({ steps, currentStep }: { steps: PlanStep[]; currentStep: number }) {
  const getToolIcon = (tool: string) => {
    switch (tool) {
      case 'write_file': return <FileEdit className="w-3 h-3 text-blue-400" />;
      case 'exec_command': return <Terminal className="w-3 h-3 text-green-400" />;
      case 'search_replace': return <FileCode className="w-3 h-3 text-purple-400" />;
      case 'read_file': return <FileCode className="w-3 h-3 text-cyan-400" />;
      default: return <Play className="w-3 h-3 text-gray-400" />;
    }
  };

  // Extract file path or command from step args for display
  const getStepDetail = (step: PlanStep): string | null => {
    const args = step.args as Record<string, unknown> | undefined;
    if (!args) return null;

    const tool = String(step.tool || '');
    if (tool === 'write_file' && args.path) {
      return `📄 ${String(args.path)}`;
    }
    if (tool === 'exec_command' && args.cmd) {
      return `$ ${String(args.cmd).slice(0, 50)}${String(args.cmd).length > 50 ? '...' : ''}`;
    }
    if (tool === 'search_replace' && args.path) {
      return `🔧 ${String(args.path)}`;
    }
    return null;
  };

  return (
    <div className="space-y-1.5 max-h-[250px] overflow-y-auto pr-1 custom-scrollbar">
      {steps.map((step, i) => {
        const status = String(step.status);
        const isActive = i === currentStep && status === 'executing';
        const tool = String(step.tool || 'unknown');
        const detail = getStepDetail(step);

        return (
          <motion.div
            key={String(step.id)}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            className={`flex items-start gap-2 text-[11px] p-2 rounded-lg transition-all ${
              isActive ? 'bg-amber-500/10 border border-amber-500/30 shadow-lg shadow-amber-500/10' :
              status === 'completed' ? 'bg-emerald-500/10' :
              status === 'failed' ? 'bg-red-500/10 border border-red-500/30' :
              'bg-white/5'
            }`}
          >
            {/* Status Icon with Animation */}
            <div className="flex-shrink-0 mt-0.5">
              {status === 'completed' ? (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                </motion.div>
              ) : status === 'executing' ? (
                <div className="relative">
                  <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                  <div className="absolute inset-0 w-3.5 h-3.5 rounded-full bg-amber-500/30 animate-ping" />
                </div>
              ) : status === 'failed' ? (
                <AlertCircle className="w-3.5 h-3.5 text-red-500" />
              ) : (
                <div className="w-3.5 h-3.5 rounded-full border border-muted-foreground/30" />
              )}
            </div>

            {/* Step Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                {getToolIcon(tool)}
                <span className={`${
                  status === 'completed' ? 'text-emerald-400' :
                  status === 'failed' ? 'text-red-400' :
                  status === 'executing' ? 'text-amber-400 font-medium' :
                  'text-muted-foreground'
                }`}>
                  {String(step.description)}
                </span>
              </div>

              {/* File/Command Detail - REAL-TIME DISPLAY */}
              {detail && isActive && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-1 px-2 py-1 bg-black/30 rounded text-[9px] font-mono text-cyan-400 overflow-hidden"
                >
                  {detail}
                </motion.div>
              )}

              {/* Result/Error */}
              {step.result && status === 'completed' && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-[9px] text-emerald-400/70 mt-0.5 truncate"
                >
                  ✓ {String(step.result).slice(0, 80)}
                </motion.p>
              )}
              {step.error && status === 'failed' && (
                <p className="text-[9px] text-red-400 mt-0.5">
                  ✗ {String(step.error)}
                </p>
              )}
            </div>

            {/* Step Number Badge */}
            <div className={`flex-shrink-0 text-[9px] px-1.5 py-0.5 rounded ${
              isActive ? 'bg-amber-500/20 text-amber-400' : 'bg-white/5 text-muted-foreground'
            }`}>
              {i + 1}/{steps.length}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
});

// ============================================================================
// Completed Plan Summary (Persists after execution)
// ============================================================================

const CompletedPlanSummary = memo(function CompletedPlanSummary({ plan, onDismiss }: { plan: ActionPlan; onDismiss: () => void }) {
  const completedSteps = plan.steps.filter(s => s.status === 'completed');
  const failedSteps = plan.steps.filter(s => s.status === 'failed');
  const filesWritten = completedSteps.filter(s => s.tool === 'write_file').length;
  const commandsRun = completedSteps.filter(s => s.tool === 'exec_command').length;

  return (
    <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span className="text-xs font-semibold text-emerald-400">실행 완료</span>
        </div>
        <button onClick={onDismiss} className="text-[10px] text-muted-foreground hover:text-foreground">
          닫기
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-[10px]">
        <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full">
          ✓ {completedSteps.length} 완료
        </span>
        {failedSteps.length > 0 && (
          <span className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded-full">
            ✗ {failedSteps.length} 실패
          </span>
        )}
        {filesWritten > 0 && (
          <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-full">
            📄 {filesWritten} 파일
          </span>
        )}
        {commandsRun > 0 && (
          <span className="px-2 py-0.5 bg-green-500/20 text-green-400 rounded-full">
            ⚡ {commandsRun} 명령
          </span>
        )}
      </div>
    </div>
  );
});

// ============================================================================
// Message Bubble with Markdown/Code Support
// ============================================================================

const MessageBubble = memo(function MessageBubble({ message }: { message: VibeMessage }) {
  const isUser = message.role === 'user';
  const isStreaming = message.isStreaming;
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      vibeLogger.error('Copy failed:', e);
    }
  }, [message.content]);

  // Extract file actions from message content for summary badges (before early return for hooks rules)
  const fileActions = useMemo(() => {
    const actions: { type: 'create' | 'edit' | 'command'; file: string }[] = [];
    const content = message.content || '';
    const writeMatches = content.matchAll(/(?:파일|File|Creating|Writing|생성).*?[`"]?([a-zA-Z0-9_/.-]+\.(tsx?|jsx?|css|html|json|md))[`"]?/gi);
    for (const m of writeMatches) actions.push({ type: 'create', file: m[1] });
    const editMatches = content.matchAll(/(?:수정|Editing|Modifying|변경|Updated).*?[`"]?([a-zA-Z0-9_/.-]+\.(tsx?|jsx?|css|html|json|md))[`"]?/gi);
    for (const m of editMatches) actions.push({ type: 'edit', file: m[1] });
    const seen = new Set<string>();
    return actions.filter(a => {
      if (seen.has(a.file)) return false;
      seen.add(a.file);
      return true;
    }).slice(0, 8);
  }, [message.content]);

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-sm shadow-lg">
          {message.content}
        </div>
      </div>
    );
  }

  // AI Response
  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-muted/40 border border-white/5 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-1.5 bg-black/20 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Brain className="w-3.5 h-3.5 text-purple-400" />
            <span className="text-[10px] font-medium text-muted-foreground">NCO AI</span>
            {isStreaming && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-1 text-[10px] text-amber-400"
              >
                <Loader2 className="w-3 h-3 animate-spin" />
                코드 생성 중...
              </motion.span>
            )}
          </div>
          <button onClick={handleCopy} className="p-1 hover:bg-white/10 rounded transition-colors" title="복사">
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
          </button>
        </div>

        {/* File Actions Summary Badges (Bolt.diy-style) */}
        {fileActions.length > 0 && !isStreaming && (
          <div className="px-3 py-1.5 bg-black/10 border-b border-white/5 flex flex-wrap gap-1">
            {fileActions.map((action, i) => (
              <span
                key={`${action.file}-${i}`}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono ${
                  action.type === 'create'
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                }`}
              >
                {action.type === 'create' ? (
                  <Plus className="w-2.5 h-2.5" />
                ) : (
                  <FileEdit className="w-2.5 h-2.5" />
                )}
                {action.file.split('/').pop()}
              </span>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="p-3">
          <FormattedContent content={message.content} isStreaming={isStreaming} />
        </div>

        {/* Tool Calls Completed Badge */}
        {message.toolCalls && message.toolCalls.filter(t => t.status === 'completed').length > 0 && !isStreaming && (
          <div className="flex items-center gap-1.5 px-3 pb-2 text-[10px] text-green-400/70">
            <Check className="w-3 h-3" />
            <span>{message.toolCalls.filter(t => t.status === 'completed').length} actions completed</span>
          </div>
        )}
      </div>
    </div>
  );
});

// ============================================================================
// Formatted Content (Markdown/Code parsing) - Enhanced v2.0
// ============================================================================

interface CodeBlockPart {
  type: 'text' | 'code' | 'json' | 'search-replace';
  content: string;
  language?: string;
  filePath?: string;
  searchReplaceInfo?: {
    search: string;
    replace: string;
  };
}

// Extract file path from code block header or content
const extractFilePath = (codeBlock: string, language: string): string | null => {
  // Pattern 1: // filepath: src/components/Example.tsx or # filepath: ...
  const filepathCommentMatch = codeBlock.match(/^(?:\/\/|#|\/\*|{\/\*)\s*(?:filepath|file|path|filename):\s*([^\n*}]+)/i);
  if (filepathCommentMatch) {
    return filepathCommentMatch[1].trim();
  }

  // Pattern 2: First line is a file path like "src/App.tsx" or "./components/Button.tsx"
  const firstLine = codeBlock.split('\n')[0].trim();
  const pathPattern = /^(?:\.\/)?(?:src\/|components\/|pages\/|lib\/|hooks\/|styles\/|public\/)?[\w\-./]+\.(tsx?|jsx?|css|scss|json|html|md|vue|svelte)$/;
  if (pathPattern.test(firstLine)) {
    return firstLine;
  }

  // Pattern 3: Check language hint in fence (e.g., ```tsx:src/App.tsx)
  const colonPathMatch = language.match(/^(\w+):(.+)$/);
  if (colonPathMatch) {
    return colonPathMatch[2];
  }

  // Pattern 4: Comment on first line with file name like "/* src/App.tsx */"
  const blockCommentPath = firstLine.match(/^\/\*\s*([\w\-./]+\.\w+)\s*\*\/$/);
  if (blockCommentPath) {
    return blockCommentPath[1];
  }

  // Pattern 5: JSX comment {/* filepath: src/App.tsx */}
  const jsxCommentPath = firstLine.match(/^\{\/\*\s*(?:filepath|file):\s*([^\s*}]+)/i);
  if (jsxCommentPath) {
    return jsxCommentPath[1].trim();
  }

  return null;
};

// Detect language from file extension
const detectLanguageFromPath = (filePath: string): string => {
  const ext = filePath.split('.').pop()?.toLowerCase();
  const langMap: Record<string, string> = {
    'tsx': 'tsx',
    'ts': 'typescript',
    'jsx': 'jsx',
    'js': 'javascript',
    'css': 'css',
    'scss': 'scss',
    'json': 'json',
    'html': 'html',
    'md': 'markdown',
    'py': 'python',
    'sh': 'bash',
    'yml': 'yaml',
    'yaml': 'yaml'
  };
  return langMap[ext || ''] || 'plaintext';
};

const FormattedContent = memo(function FormattedContent({ content, isStreaming }: { content: string; isStreaming?: boolean }) {
  // Parse the content to detect code blocks and format accordingly
  const parts = useMemo(() => {
    const result: CodeBlockPart[] = [];

    // First, detect Aider-style SEARCH/REPLACE blocks
    const searchReplaceRegex = /<<<<<<< SEARCH\n([\s\S]*?)\n=======\n([\s\S]*?)\n>>>>>>> REPLACE/g;

    // Enhanced code block regex: ```language:filepath or ```language
    const codeBlockRegex = /```([\w:./\-]*)\n?([\s\S]*?)```/g;

    // Combine both patterns - process content segment by segment
    const processedContent = content;
    const allMatches: Array<{
      index: number;
      length: number;
      type: 'code' | 'search-replace';
      data: any;
    }> = [];

    // Find all search-replace blocks
    let srMatch;
    while ((srMatch = searchReplaceRegex.exec(content)) !== null) {
      allMatches.push({
        index: srMatch.index,
        length: srMatch[0].length,
        type: 'search-replace',
        data: {
          search: srMatch[1],
          replace: srMatch[2]
        }
      });
    }

    // Find all code blocks
    let codeMatch;
    while ((codeMatch = codeBlockRegex.exec(content)) !== null) {
      // Skip if this overlaps with a search-replace block
      const overlaps = allMatches.some(m =>
        m.type === 'search-replace' &&
        codeMatch!.index >= m.index &&
        codeMatch!.index < m.index + m.length
      );
      if (!overlaps) {
        allMatches.push({
          index: codeMatch.index,
          length: codeMatch[0].length,
          type: 'code',
          data: {
            lang: codeMatch[1],
            content: codeMatch[2]
          }
        });
      }
    }

    // Sort matches by index
    allMatches.sort((a, b) => a.index - b.index);

    let lastIndex = 0;

    for (const match of allMatches) {
      // Add text before this match
      if (match.index > lastIndex) {
        const textContent = content.slice(lastIndex, match.index).trim();
        if (textContent) {
          // Check if it looks like JSON
          if (textContent.startsWith('{') || textContent.startsWith('[')) {
            try {
              JSON.parse(textContent);
              result.push({ type: 'json', content: textContent });
            } catch {
              result.push({ type: 'text', content: textContent });
            }
          } else {
            result.push({ type: 'text', content: textContent });
          }
        }
      }

      if (match.type === 'search-replace') {
        result.push({
          type: 'search-replace',
          content: '',
          searchReplaceInfo: match.data
        });
      } else {
        // Code block
        const rawLang = match.data.lang || 'plaintext';
        let language = rawLang;
        let filePath: string | null = null;

        // Check for language:filepath format
        if (rawLang.includes(':')) {
          const [lang, path] = rawLang.split(':');
          language = lang || 'plaintext';
          filePath = path;
        }

        const codeContent = match.data.content.trim();

        // Try to extract file path from code content if not in fence
        if (!filePath) {
          filePath = extractFilePath(codeContent, language);
        }

        // If we found a file path, detect language from it
        if (filePath && language === 'plaintext') {
          language = detectLanguageFromPath(filePath);
        }

        result.push({
          type: language === 'json' ? 'json' : 'code',
          content: codeContent,
          language,
          filePath: filePath || undefined
        });
      }

      lastIndex = match.index + match.length;
    }

    // Add remaining text
    if (lastIndex < content.length) {
      const textContent = content.slice(lastIndex).trim();
      if (textContent) {
        // Check if it looks like JSON
        if (textContent.startsWith('{') || textContent.startsWith('[')) {
          try {
            JSON.parse(textContent);
            result.push({ type: 'json', content: textContent });
          } catch {
            result.push({ type: 'text', content: textContent });
          }
        } else {
          result.push({ type: 'text', content: textContent });
        }
      }
    }

    // If no parts found, treat entire content as text
    if (result.length === 0) {
      result.push({ type: 'text', content });
    }

    return result;
  }, [content]);

  return (
    <div className="space-y-3 text-sm">
      {parts.map((part, i) => {
        if (part.type === 'search-replace' && part.searchReplaceInfo) {
          return (
            <SearchReplaceBlock
              key={i}
              search={part.searchReplaceInfo.search}
              replace={part.searchReplaceInfo.replace}
            />
          );
        }
        if (part.type === 'code' || part.type === 'json') {
          return (
            <CodeBlock
              key={i}
              code={part.content}
              language={part.language || 'plaintext'}
              filePath={part.filePath}
            />
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap text-foreground/90 leading-relaxed">
            {part.content}
          </div>
        );
      })}
      {isStreaming && (
        <span className="inline-flex items-center gap-1 ml-1">
          <span className="inline-block w-2 h-4 bg-purple-500 animate-pulse rounded-sm" />
          <span className="inline-flex gap-0.5 ml-1 align-middle">
            <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </span>
        </span>
      )}
    </div>
  );
});

// ============================================================================
// Search-Replace Block (Aider-style diff view)
// ============================================================================

interface SearchReplaceBlockProps {
  search: string;
  replace: string;
}

const SearchReplaceBlock = memo(function SearchReplaceBlock({ search, replace }: SearchReplaceBlockProps) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const handleCopyReplace = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(replace);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      vibeLogger.error('Copy failed:', e);
    }
  }, [replace]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg overflow-hidden border border-amber-500/30 bg-[#1a1b26] shadow-lg"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-amber-900/30 to-orange-900/30 border-b border-amber-500/20">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded flex items-center justify-center bg-amber-500/20">
            <FileEdit className="w-3 h-3 text-amber-400" />
          </div>
          <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wide">
            코드 수정 블록
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title={expanded ? '접기' : '펼치기'}
          >
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
          <button
            onClick={handleCopyReplace}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="수정된 코드 복사"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
        </div>
      </div>

      {/* Content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            {/* Search (삭제될 코드) */}
            <div className="border-b border-red-500/20">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/10">
                <span className="text-[9px] font-bold text-red-400 uppercase">삭제</span>
                <span className="text-[9px] text-red-400/60">- 이전 코드</span>
              </div>
              <pre className="p-3 text-[12px] font-mono leading-relaxed overflow-x-auto max-h-[200px] overflow-y-auto bg-red-950/20">
                <code className="text-red-300/80">
                  {search.split('\n').map((line, i) => (
                    <div key={i} className="flex">
                      <span className="select-none text-red-500/50 pr-3 text-right w-6 flex-shrink-0">-</span>
                      <span className="flex-1 bg-red-500/10">{line || ' '}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>

            {/* Replace (추가될 코드) */}
            <div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10">
                <span className="text-[9px] font-bold text-emerald-400 uppercase">추가</span>
                <span className="text-[9px] text-emerald-400/60">+ 새 코드</span>
              </div>
              <pre className="p-3 text-[12px] font-mono leading-relaxed overflow-x-auto max-h-[200px] overflow-y-auto bg-emerald-950/20">
                <code className="text-emerald-300">
                  {replace.split('\n').map((line, i) => (
                    <div key={i} className="flex">
                      <span className="select-none text-emerald-500/50 pr-3 text-right w-6 flex-shrink-0">+</span>
                      <span className="flex-1 bg-emerald-500/10">{line || ' '}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed summary */}
      {!expanded && (
        <div className="px-3 py-2 text-[10px] text-muted-foreground bg-white/5 flex items-center gap-3">
          <span className="text-red-400">-{search.split('\n').length}줄</span>
          <span className="text-emerald-400">+{replace.split('\n').length}줄</span>
          <span className="text-muted-foreground/50">클릭하여 펼치기</span>
        </div>
      )}
    </motion.div>
  );
});

// ============================================================================
// Code Block with Syntax Highlighting - Enhanced v2.0
// ============================================================================

// Language icon mapping
const getLanguageIcon = (lang: string) => {
  switch (lang.toLowerCase()) {
    case 'tsx':
    case 'jsx':
    case 'javascript':
    case 'js':
      return <span className="text-yellow-400 font-bold">JS</span>;
    case 'typescript':
    case 'ts':
      return <span className="text-blue-400 font-bold">TS</span>;
    case 'css':
    case 'scss':
      return <span className="text-pink-400 font-bold">#</span>;
    case 'json':
      return <span className="text-amber-400 font-bold">{'{}'}</span>;
    case 'html':
      return <span className="text-orange-400 font-bold">&lt;/&gt;</span>;
    case 'bash':
    case 'sh':
      return <Terminal className="w-3.5 h-3.5 text-green-400" />;
    case 'python':
    case 'py':
      return <span className="text-blue-300 font-bold">Py</span>;
    default:
      return <Code2 className="w-3.5 h-3.5 text-muted-foreground" />;
  }
};

// Language-specific syntax highlighting (basic)
const highlightCode = (code: string, language: string): React.ReactNode[] => {
  const lines = code.split('\n');

  // Common patterns for syntax highlighting
  const patterns = {
    keyword: /\b(const|let|var|function|return|if|else|for|while|import|export|from|default|async|await|try|catch|throw|new|class|extends|interface|type|enum|implements|public|private|protected|static|readonly|abstract|null|undefined|true|false)\b/g,
    string: /(["'`])(?:(?!\1)[^\\]|\\.)*\1/g,
    comment: /(\/\/.*$|\/\*[\s\S]*?\*\/)/gm,
    number: /\b(\d+\.?\d*)\b/g,
    jsx: /(<\/?[\w\-]+(?:\s+[\w\-]+(?:=(?:"[^"]*"|'[^']*'|{[^}]*}))?)*\s*\/?>)/g,
    property: /(\w+)(?=\s*:)/g,
    functionName: /\b(\w+)(?=\s*\()/g,
    decorator: /(@\w+)/g,
    type: /(?::\s*)(\w+)(?=[,\s\)<>]|$)/g,
  };

  const highlightLine = (line: string, lineNum: number): React.ReactNode => {
    // For CSS
    if (language === 'css' || language === 'scss') {
      return highlightCSS(line);
    }

    // For JSX/TSX
    if (language === 'tsx' || language === 'jsx' || language === 'javascript' || language === 'typescript') {
      return highlightJSX(line);
    }

    // For JSON
    if (language === 'json') {
      return highlightJSON(line);
    }

    // Default: return plain text
    return line;
  };

  return lines.map((line, i) => (
    <div key={i} className="flex">
      <span className="select-none text-gray-600 pr-4 text-right w-8 flex-shrink-0">
        {i + 1}
      </span>
      <span className="flex-1">{highlightLine(line, i)}</span>
    </div>
  ));
};

// CSS syntax highlighting
const highlightCSS = (line: string): React.ReactNode => {
  // Properties
  const propertyMatch = line.match(/^(\s*)([\w-]+)(\s*:\s*)(.+)(;?)$/);
  if (propertyMatch) {
    const [, indent, prop, colon, value, semi] = propertyMatch;
    return (
      <>
        {indent}
        <span className="text-cyan-400">{prop}</span>
        <span className="text-white">{colon}</span>
        <span className="text-amber-300">{value}</span>
        <span className="text-white">{semi}</span>
      </>
    );
  }

  // Selectors
  if (line.includes('{') || line.includes('}')) {
    return <span className="text-purple-400">{line}</span>;
  }

  return line;
};

// JSX/TSX syntax highlighting
const highlightJSX = (line: string): React.ReactNode => {
  // Comments
  if (line.trim().startsWith('//')) {
    return <span className="text-gray-500 italic">{line}</span>;
  }

  // Import/export statements
  if (line.trim().startsWith('import') || line.trim().startsWith('export')) {
    return (
      <span>
        {line.replace(/(import|export|from|default|as)/g, (match) => `§keyword§${match}§/keyword§`)
          .replace(/(['"`])([^'"`]+)(['"`])/g, '§string§$1$2$3§/string§')
          .split(/§(keyword|string|\/keyword|\/string)§/)
          .map((part, i) => {
            if (part === 'keyword') return null;
            if (part === '/keyword') return null;
            if (part === 'string') return null;
            if (part === '/string') return null;
            const prevParts = line.replace(/(import|export|from|default|as)/g, '§keyword§$&§/keyword§')
              .replace(/(['"`])([^'"`]+)(['"`])/g, '§string§$1$2$3§/string§')
              .split(/§(keyword|string|\/keyword|\/string)§/)
              .slice(0, i);
            const isAfterKeyword = prevParts[prevParts.length - 1] === '/keyword';
            const isAfterString = prevParts[prevParts.length - 1] === '/string';

            if (isAfterKeyword) return <span key={i} className="text-purple-400 font-medium">{part}</span>;
            if (isAfterString) return <span key={i} className="text-emerald-400">{part}</span>;
            return <span key={i}>{part}</span>;
          })
        }
      </span>
    );
  }

  // JSX tags
  const jsxTagPattern = /<\/?([A-Za-z][\w.]*)/g;
  const result = line;
  const elements: React.ReactNode[] = [];
  const lastIndex = 0;
  let match;

  // Simple approach: highlight keywords and strings
  const parts = line.split(/(\b(?:const|let|var|function|return|if|else|for|while|async|await|true|false|null|undefined|new|class|interface|type)\b|['"`][^'"`]*['"`]|<\/?[\w.]+|\/?>)/g);

  return (
    <>
      {parts.map((part, i) => {
        // Keywords
        if (/^(const|let|var|function|return|if|else|for|while|async|await|new|class|interface|type)$/.test(part)) {
          return <span key={i} className="text-purple-400 font-medium">{part}</span>;
        }
        // Boolean/null
        if (/^(true|false|null|undefined)$/.test(part)) {
          return <span key={i} className="text-amber-400">{part}</span>;
        }
        // Strings
        if (/^['"`].*['"`]$/.test(part)) {
          return <span key={i} className="text-emerald-400">{part}</span>;
        }
        // JSX opening tag
        if (/^<\/?[\w.]+$/.test(part)) {
          return <span key={i} className="text-cyan-400">{part}</span>;
        }
        // JSX closing
        if (part === '/>' || part === '>') {
          return <span key={i} className="text-cyan-400">{part}</span>;
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
};

// JSON syntax highlighting
const highlightJSON = (line: string): React.ReactNode => {
  const parts = line.split(/("(?:[^"\\]|\\.)*")/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('"')) {
          // Check if it's a key (followed by :)
          const isKey = line.indexOf(part + ':') !== -1 || line.indexOf(part + ' :') !== -1;
          return (
            <span key={i} className={isKey ? 'text-cyan-400' : 'text-emerald-400'}>
              {part}
            </span>
          );
        }
        // Numbers
        if (/\d+/.test(part)) {
          return (
            <span key={i}>
              {part.replace(/(\d+)/g, '<NUM>$1</NUM>')
                .split(/(<NUM>|<\/NUM>)/g)
                .map((p, j) => {
                  if (p === '<NUM>' || p === '</NUM>') return null;
                  if (/^\d+$/.test(p)) return <span key={j} className="text-amber-400">{p}</span>;
                  return <span key={j}>{p}</span>;
                })
              }
            </span>
          );
        }
        // Booleans and null
        if (/true|false|null/.test(part)) {
          return (
            <span key={i}>
              {part.replace(/(true|false|null)/g, '<BOOL>$1</BOOL>')
                .split(/(<BOOL>|<\/BOOL>)/g)
                .map((p, j) => {
                  if (p === '<BOOL>' || p === '</BOOL>') return null;
                  if (/^(true|false|null)$/.test(p)) return <span key={j} className="text-purple-400">{p}</span>;
                  return <span key={j}>{p}</span>;
                })
              }
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
};

interface CodeBlockProps {
  code: string;
  language: string;
  filePath?: string;
}

const CodeBlock = memo(function CodeBlock({ code, language, filePath }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [applied, setApplied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      vibeLogger.error('Copy failed:', e);
    }
  }, [code]);

  // Apply code to file via custom event (handled by useVibeProject)
  const handleApply = useCallback(() => {
    if (!filePath) return;
    window.dispatchEvent(new CustomEvent('vibe-apply-code', {
      detail: { filePath, code, language }
    }));
    setApplied(true);
    setTimeout(() => setApplied(false), 3000);
  }, [code, filePath, language]);

  // For JSON, try to pretty-print
  let displayCode = code;
  if (language === 'json') {
    try {
      displayCode = JSON.stringify(JSON.parse(code), null, 2);
    } catch {
      // Keep original if parsing fails
    }
  }

  // Remove file path from first line if it was extracted
  if (filePath) {
    const lines = displayCode.split('\n');
    if (lines[0].trim() === filePath || lines[0].includes(`filepath: ${filePath}`)) {
      displayCode = lines.slice(1).join('\n').trim();
    }
  }

  const lineCount = displayCode.split('\n').length;
  const isLong = lineCount > 20;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg overflow-hidden border border-white/10 bg-[#1a1b26] shadow-lg"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#16161e] border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-5 h-5 rounded flex items-center justify-center bg-white/5">
            {getLanguageIcon(language)}
          </div>
          {filePath ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <FileCode className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
              <span className="text-[11px] text-blue-400 font-mono truncate" title={filePath}>
                {filePath}
              </span>
            </div>
          ) : (
            <span className="text-[10px] text-muted-foreground font-mono uppercase">
              {language}
            </span>
          )}
          <span className="text-[9px] text-muted-foreground/50 ml-auto mr-2">
            {lineCount} lines
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isLong && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="p-1 hover:bg-white/10 rounded transition-colors"
              title={expanded ? '접기' : '펼치기'}
            >
              {expanded ? (
                <ChevronUp className="w-3 h-3 text-muted-foreground" />
              ) : (
                <ChevronDown className="w-3 h-3 text-muted-foreground" />
              )}
            </button>
          )}
          {filePath && (
            <button
              onClick={handleApply}
              className={`p-1.5 rounded transition-colors ${applied ? 'bg-emerald-500/20' : 'hover:bg-white/10'}`}
              title={applied ? '적용됨!' : `${filePath}에 적용`}
            >
              {applied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <FileEdit className="w-3.5 h-3.5 text-blue-400" />
              )}
            </button>
          )}
          <button
            onClick={handleCopy}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
            title="코드 복사"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
        </div>
      </div>

      {/* Code Content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <pre className={`p-3 overflow-x-auto text-[12px] font-mono leading-relaxed ${isLong ? 'max-h-[400px] overflow-y-auto' : ''}`}>
              <code className="text-gray-300">
                {highlightCode(displayCode, language)}
              </code>
            </pre>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsed indicator */}
      {!expanded && isLong && (
        <div className="px-3 py-2 text-[10px] text-muted-foreground text-center bg-white/5">
          {lineCount}줄 숨겨짐 - 클릭하여 펼치기
        </div>
      )}
    </motion.div>
  );
});

export default VibeChat;
