/**
 * NLUIGeneratorPanel - Natural Language UI Generator
 *
 * UI panel for generating components from natural language:
 * - Text input for natural language instructions
 * - Real-time preview in sandbox iframe
 * - Code view (React, HTML, CSS)
 * - Export functionality
 */

import React, { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wand2,
  Code,
  Eye,
  Copy,
  Download,
  RefreshCw,
  Sparkles,
  ChevronRight,
  Check,
  AlertCircle,
  Lightbulb,
  Monitor,
  Tablet,
  Smartphone,
  Sun,
  Moon,
  Send,
  History,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  generateUIFromNL,
  COMPONENT_CATALOG,
  type GenerationResult,
} from '@/lib/web-downloader/nl-ui-generator';

import { systemLogger } from '@/lib/logger';
interface NLUIGeneratorPanelProps {
  className?: string;
  onComponentGenerated?: (result: GenerationResult) => void;
}

type ViewportType = 'desktop' | 'tablet' | 'mobile';
type CodeTab = 'react' | 'html' | 'css';

const VIEWPORT_WIDTHS: Record<ViewportType, number> = {
  desktop: 800,
  tablet: 768,
  mobile: 375,
};

const EXAMPLE_PROMPTS = [
  '로그인 폼을 만들어줘',
  '파란색 버튼을 추가해줘',
  '히어로 배너를 생성해줘',
  '카드 컴포넌트를 만들어줘',
  '네비게이션 바를 추가해줘',
  '가격표 카드를 만들어줘',
  '후기 섹션을 추가해줘',
];

export function NLUIGeneratorPanel({ className, onComponentGenerated }: NLUIGeneratorPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [history, setHistory] = useState<Array<{ prompt: string; result: GenerationResult }>>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
  const [codeTab, setCodeTab] = useState<CodeTab>('react');
  const [viewport, setViewport] = useState<ViewportType>('desktop');
  const [darkMode, setDarkMode] = useState(true);
  const [copied, setCopied] = useState(false);

  // Generate UI from prompt
  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    try {
      const generationResult = await generateUIFromNL(prompt);
      setResult(generationResult);

      if (generationResult.success) {
        setHistory((prev) => [{ prompt, result: generationResult }, ...prev.slice(0, 9)]);
        onComponentGenerated?.(generationResult);
      }
    } catch (error) {
      systemLogger.error('Generation failed:', error);
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, onComponentGenerated]);

  // Handle keyboard submit
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleGenerate();
      }
    },
    [handleGenerate]
  );

  // Copy code to clipboard
  const copyCode = useCallback(async () => {
    if (!result) return;
    const code =
      codeTab === 'react'
        ? result.reactCode
        : codeTab === 'html'
          ? result.htmlPreview
          : result.cssCode;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [result, codeTab]);

  // Download component
  const downloadComponent = useCallback(() => {
    if (!result) return;
    const blob = new Blob([result.reactCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'GeneratedComponent.tsx';
    a.click();
    URL.revokeObjectURL(url);
  }, [result]);

  // Apply suggestion
  const applySuggestion = useCallback((suggestion: string) => {
    setPrompt(suggestion);
  }, []);

  // [NCO Fix] Renamed from useExample to selectExample to avoid hooks naming convention
  // Function names starting with "use" are interpreted as hooks by ESLint
  const selectExample = useCallback((example: string) => {
    setPrompt(example);
  }, []);

  // Load from history
  const loadFromHistory = useCallback((item: { prompt: string; result: GenerationResult }) => {
    setPrompt(item.prompt);
    setResult(item.result);
    setShowHistory(false);
  }, []);

  // Clear history
  const clearHistory = useCallback(() => {
    setHistory([]);
    setShowHistory(false);
  }, []);

  // Preview HTML with Tailwind
  const previewHtml = useMemo(() => {
    if (!result?.htmlPreview) return '';

    return `
<!DOCTYPE html>
<html class="${darkMode ? 'dark' : ''}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: ${darkMode ? '#1a1a1a' : '#ffffff'};
      color: ${darkMode ? '#ffffff' : '#000000'};
      min-height: 100vh;
      padding: 2rem;
    }
  </style>
</head>
<body>
  ${result.htmlPreview}
</body>
</html>`;
  }, [result, darkMode]);

  return (
    <div className={cn('flex flex-col h-full bg-background', className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <Wand2 className="w-5 h-5 text-purple-400" />
          <h2 className="font-semibold">자연어 UI 생성기</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={cn(
              'p-2 rounded-lg transition-colors',
              showHistory ? 'bg-purple-600 text-white' : 'hover:bg-card'
            )}
            title="History"
          >
            <History className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Input Panel */}
        <div className="w-80 border-r border-border flex flex-col">
          {/* Prompt Input */}
          <div className="p-4 border-b border-border">
            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="UI 요소를 자연어로 설명하세요..."
                className="w-full h-24 px-4 py-3 pr-12 bg-card border border-border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
              />
              <button
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className={cn(
                  'absolute right-2 bottom-2 p-2 rounded-lg transition-colors',
                  isGenerating || !prompt.trim()
                    ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                    : 'bg-purple-600 text-white hover:bg-purple-700'
                )}
              >
                {isGenerating ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Example Prompts */}
          <div className="p-4 border-b border-border">
            <h3 className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
              <Lightbulb className="w-3 h-3" />
              예시 프롬프트
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((example, i) => (
                <button
                  key={i}
                  onClick={() => selectExample(example)}
                  className="px-2 py-1 text-xs bg-card hover:bg-purple-600/20 border border-border rounded transition-colors"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          {/* Component Catalog */}
          <div className="flex-1 overflow-y-auto p-4">
            <h3 className="text-xs font-medium text-muted-foreground mb-2">사용 가능한 컴포넌트</h3>
            <div className="space-y-1">
              {Object.entries(COMPONENT_CATALOG).map(([key, comp]) => (
                <button
                  key={key}
                  onClick={() => setPrompt(`${comp.description}을 만들어줘`)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm bg-card hover:bg-purple-600/20 border border-border rounded-lg transition-colors group"
                >
                  <span>{comp.name}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-purple-400" />
                </button>
              ))}
            </div>
          </div>

          {/* Suggestions */}
          {result?.suggestions && result.suggestions.length > 0 && (
            <div className="p-4 border-t border-border">
              <h3 className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                추천 수정
              </h3>
              <div className="space-y-1">
                {result.suggestions.map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => applySuggestion(suggestion)}
                    className="w-full text-left px-3 py-2 text-xs bg-card hover:bg-purple-600/20 border border-border rounded transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Preview/Code Panel */}
        <div className="flex-1 flex flex-col">
          {/* Tab Header */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-border">
            <div className="flex items-center gap-1">
              {(['preview', 'code'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    'px-4 py-2 text-sm font-medium rounded-lg transition-colors',
                    activeTab === tab
                      ? 'bg-purple-600 text-white'
                      : 'hover:bg-card text-muted-foreground'
                  )}
                >
                  {tab === 'preview' ? (
                    <span className="flex items-center gap-2">
                      <Eye className="w-4 h-4" />
                      미리보기
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Code className="w-4 h-4" />
                      코드
                    </span>
                  )}
                </button>
              ))}
            </div>

            {activeTab === 'preview' && (
              <div className="flex items-center gap-2">
                {/* Viewport */}
                <div className="flex items-center gap-1 bg-card rounded-lg p-1">
                  {(['desktop', 'tablet', 'mobile'] as ViewportType[]).map((v) => (
                    <button
                      key={v}
                      onClick={() => setViewport(v)}
                      className={cn(
                        'p-1.5 rounded transition-colors',
                        viewport === v ? 'bg-purple-600 text-white' : 'hover:bg-background'
                      )}
                    >
                      {v === 'desktop' && <Monitor className="w-4 h-4" />}
                      {v === 'tablet' && <Tablet className="w-4 h-4" />}
                      {v === 'mobile' && <Smartphone className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
                {/* Dark Mode */}
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="p-2 hover:bg-card rounded-lg"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            )}

            {activeTab === 'code' && (
              <div className="flex items-center gap-2">
                {/* Code Tabs */}
                <div className="flex items-center gap-1 bg-card rounded-lg p-1">
                  {(['react', 'html', 'css'] as CodeTab[]).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setCodeTab(tab)}
                      className={cn(
                        'px-3 py-1 text-xs font-medium rounded transition-colors',
                        codeTab === tab ? 'bg-purple-600 text-white' : 'hover:bg-background'
                      )}
                    >
                      {tab.toUpperCase()}
                    </button>
                  ))}
                </div>
                {/* Copy */}
                <button
                  onClick={copyCode}
                  className={cn(
                    'p-2 rounded-lg transition-colors',
                    copied ? 'bg-green-600 text-white' : 'hover:bg-card'
                  )}
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
                {/* Download */}
                <button onClick={downloadComponent} className="p-2 hover:bg-card rounded-lg">
                  <Download className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {!result ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <Wand2 className="w-16 h-16 mx-auto mb-4 opacity-30" />
                  <p className="text-lg font-medium mb-2">UI 생성 준비 완료</p>
                  <p className="text-sm">자연어로 원하는 UI를 설명하세요</p>
                </div>
              </div>
            ) : result.error ? (
              <div className="h-full flex items-center justify-center text-red-400">
                <div className="text-center">
                  <AlertCircle className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">생성 실패</p>
                  <p className="text-sm">{result.error}</p>
                </div>
              </div>
            ) : activeTab === 'preview' ? (
              <div className="h-full flex items-center justify-center bg-gray-900 p-6">
                <div
                  className="bg-white rounded-lg shadow-2xl overflow-hidden transition-all duration-300"
                  style={{ width: VIEWPORT_WIDTHS[viewport], minHeight: 400 }}
                >
                  <iframe
                    srcDoc={previewHtml}
                    title="Preview"
                    className="w-full h-full border-0"
                    style={{ minHeight: 400 }}
                    sandbox="allow-scripts"
                  />
                </div>
              </div>
            ) : (
              <div className="h-full overflow-auto p-4 bg-gray-950">
                <pre className="text-sm font-mono text-gray-300 whitespace-pre-wrap">
                  {codeTab === 'react' && result.reactCode}
                  {codeTab === 'html' && result.htmlPreview}
                  {codeTab === 'css' && result.cssCode}
                </pre>
              </div>
            )}
          </div>

          {/* Intent Info */}
          {result && result.success && (
            <div className="px-4 py-2 border-t border-border bg-card/50">
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>
                  동작: <span className="text-purple-400">{result.intent.action}</span>
                </span>
                <span>
                  컴포넌트: <span className="text-purple-400">{result.intent.componentType}</span>
                </span>
                {result.intent.modifiers.length > 0 && (
                  <span>
                    수정자:{' '}
                    <span className="text-purple-400">{result.intent.modifiers.join(', ')}</span>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* History Panel */}
        <AnimatePresence>
          {showHistory && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="border-l border-border bg-card overflow-hidden"
            >
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h3 className="font-medium">히스토리</h3>
                <button
                  onClick={clearHistory}
                  className="p-1 hover:bg-background rounded text-muted-foreground hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
                {history.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground text-sm">
                    히스토리가 없습니다
                  </div>
                ) : (
                  history.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => loadFromHistory(item)}
                      className="w-full p-3 text-left border-b border-border hover:bg-background transition-colors"
                    >
                      <p className="text-sm truncate">{item.prompt}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.result.intent.componentType}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default NLUIGeneratorPanel;
