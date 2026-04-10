/**
 * AI Design Assistant
 *
 * Sidebar panel for AI-powered design generation and modifications
 * Features: text-to-design, image-to-design, design suggestions, style transfer
 */

import React, { useState, useCallback, useRef } from 'react';
import {
  Sparkles, Image, Wand2, Palette, LayoutGrid,
  RefreshCw, Send, ChevronDown, ChevronRight,
  Upload, X, Check, Loader2, Lightbulb, Layers,
  Code, Download, MessageSquare, History
} from 'lucide-react';
import type { DesignElement } from '@/types/designer';
import { aiDesignGenerator, type AIDesignPrompt, type AIDesignResult } from '@/lib/designer/ai-design-generator';

import { componentLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

interface AIDesignAssistantProps {
  elements: DesignElement[];
  selectedIds: string[];
  onAddElements: (elements: DesignElement[]) => void;
  onUpdateElement: (id: string, updates: Partial<DesignElement>) => void;
  onReplaceElements: (elements: DesignElement[]) => void;
}

interface PromptHistory {
  prompt: string;
  timestamp: Date;
  resultCount: number;
}

// ============================================================================
// Template Card Component
// ============================================================================

function TemplateCard({
  name,
  description,
  onClick,
}: {
  name: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full p-3 text-left bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
    >
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{name}</span>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{description}</p>
    </button>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function AIDesignAssistant({
  elements,
  selectedIds,
  onAddElements,
  onUpdateElement,
  onReplaceElements,
}: AIDesignAssistantProps) {
  // State
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [style, setStyle] = useState<AIDesignPrompt['style']>('modern');
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<PromptHistory[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showTemplates, setShowTemplates] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Generate design from prompt
  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setError(null);

    try {
      const result = await aiDesignGenerator.generateFromPrompt({
        prompt: prompt.trim(),
        style,
        targetWidth: 1440,
        targetHeight: 900,
      });

      if (result.elements.length > 0) {
        onAddElements(result.elements);
        setHistory((prev) => [
          { prompt: prompt.trim(), timestamp: new Date(), resultCount: result.elements.length },
          ...prev.slice(0, 9),
        ]);
        setPrompt('');
      } else {
        setError('디자인을 생성할 수 없습니다. 다른 프롬프트를 시도해보세요.');
      }
    } catch (err) {
      setError('생성 중 오류가 발생했습니다.');
      componentLogger.error('AI design generation error:', err);
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, style, onAddElements]);

  // Apply template
  const handleApplyTemplate = useCallback(
    (templateName: string) => {
      const elements = aiDesignGenerator.applyTemplate(templateName);
      if (elements.length > 0) {
        onAddElements(elements);
      }
    },
    [onAddElements]
  );

  // Image upload
  const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setUploadedImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  // Image to design
  const handleImageToDesign = useCallback(async () => {
    if (!uploadedImage) return;

    setIsGenerating(true);
    setError(null);

    try {
      // This would call Vision API to analyze the image
      // For now, we'll show a placeholder message
      setError('이미지 분석 기능은 곧 지원될 예정입니다.');
    } catch (err) {
      setError('이미지 분석 중 오류가 발생했습니다.');
    } finally {
      setIsGenerating(false);
    }
  }, [uploadedImage]);

  // Quick suggestions based on selected elements
  const getSuggestions = useCallback(() => {
    if (selectedIds.length === 0) {
      return [
        '랜딩 페이지 히어로 섹션 만들어줘',
        '로그인 폼 디자인해줘',
        '상단 네비게이션 바 추가해줘',
        '대시보드 통계 카드 만들어줘',
      ];
    }

    const selected = elements.filter((el) => selectedIds.includes(el.id));
    const types = new Set(selected.map((el) => el.type));

    if (types.has('text')) {
      return [
        '폰트 크기 키워줘',
        '더 모던한 스타일로 바꿔줘',
        '색상 대비 높여줘',
      ];
    }

    if (types.has('rectangle') || types.has('frame')) {
      return [
        '그림자 효과 추가해줘',
        '둥근 모서리로 바꿔줘',
        '그라데이션 배경 적용해줘',
      ];
    }

    return ['이 요소 복제해줘', '정렬해줘', '그룹으로 묶어줘'];
  }, [selectedIds, elements]);

  const templates = aiDesignGenerator.getTemplates();
  const suggestions = getSuggestions();

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-blue-500" />
          <span className="font-medium text-gray-800 dark:text-gray-200">AI 디자인 어시스턴트</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Prompt Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            디자인 설명
          </label>
          <div className="relative">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="예: 로그인 폼을 만들어줘..."
              className="w-full h-24 px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  handleGenerate();
                }
              }}
            />
          </div>

          {/* Style Selector */}
          <div className="flex gap-1">
            {(['modern', 'minimal', 'playful', 'dark', 'corporate'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStyle(s)}
                className={`flex-1 py-1 text-xs rounded ${
                  style === s
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {s === 'modern' && '모던'}
                {s === 'minimal' && '미니멀'}
                {s === 'playful' && '플레이풀'}
                {s === 'dark' && '다크'}
                {s === 'corporate' && '기업용'}
              </button>
            ))}
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={!prompt.trim() || isGenerating}
            className="w-full py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                생성 중...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                디자인 생성
              </>
            )}
          </button>

          {error && (
            <div className="p-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm rounded">
              {error}
            </div>
          )}
        </div>

        {/* Image to Design */}
        <div className="space-y-2">
          <button
            onClick={() => setShowTemplates(!showTemplates)}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            <div className="flex items-center gap-2">
              <Image className="w-4 h-4" />
              이미지 → 디자인
            </div>
            {showTemplates ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {showTemplates && (
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              {uploadedImage ? (
                <div className="relative">
                  <img
                    src={uploadedImage}
                    alt="Uploaded"
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  <button
                    onClick={() => setUploadedImage(null)}
                    className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <button
                    onClick={handleImageToDesign}
                    disabled={isGenerating}
                    className="absolute bottom-2 right-2 px-3 py-1 bg-blue-500 text-white text-sm rounded-lg flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    분석
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-24 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg flex flex-col items-center justify-center gap-2 text-gray-400 hover:text-gray-500 hover:border-gray-300 transition-colors"
                >
                  <Upload className="w-6 h-6" />
                  <span className="text-xs">이미지 업로드</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Quick Suggestions */}
        <div className="space-y-2">
          <button
            onClick={() => setShowSuggestions(!showSuggestions)}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4" />
              빠른 제안
            </div>
            {showSuggestions ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {showSuggestions && (
            <div className="flex flex-wrap gap-1">
              {suggestions.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => setPrompt(suggestion)}
                  className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full text-gray-600 dark:text-gray-400 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Templates */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
            <LayoutGrid className="w-4 h-4" />
            템플릿
          </div>
          <div className="grid grid-cols-1 gap-2">
            {templates.map((template) => (
              <TemplateCard
                key={template.name}
                name={template.name}
                description={template.description}
                onClick={() => handleApplyTemplate(template.name.toLowerCase().replace(' ', '-'))}
              />
            ))}
          </div>
        </div>

        {/* History */}
        {history.length > 0 && (
          <div className="space-y-2">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="w-full flex items-center justify-between text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              <div className="flex items-center gap-2">
                <History className="w-4 h-4" />
                최근 생성
              </div>
              {showHistory ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>

            {showHistory && (
              <div className="space-y-1">
                {history.map((item, index) => (
                  <button
                    key={index}
                    onClick={() => setPrompt(item.prompt)}
                    className="w-full p-2 text-left text-xs bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                  >
                    <p className="text-gray-700 dark:text-gray-300 truncate">{item.prompt}</p>
                    <p className="text-gray-400 mt-0.5">
                      {item.resultCount}개 요소 · {item.timestamp.toLocaleTimeString()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button className="py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg flex items-center justify-center gap-2 text-sm text-gray-600 dark:text-gray-400 transition-colors">
            <Code className="w-4 h-4" />
            코드 생성
          </button>
          <button className="py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg flex items-center justify-center gap-2 text-sm text-gray-600 dark:text-gray-400 transition-colors">
            <Download className="w-4 h-4" />
            내보내기
          </button>
        </div>
      </div>
    </div>
  );
}

export default AIDesignAssistant;
