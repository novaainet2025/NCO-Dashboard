/**
 * AIModifySection - AI-powered element modification
 *
 * 선택된 요소를 자연어로 수정하는 기능
 * - 텍스트 변경, 스타일 변경, HTML 수정 등
 * - NCO AI를 통해 명령 해석 및 실행
 */

import React, { useState, useCallback, useRef } from 'react';
import {
  Wand2,
  Loader2,
  Sparkles,
  Check,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { PropertySection } from '../PropertySection';
import type { ElementStyles } from '../types';

import { systemLogger } from '@/lib/logger';
interface AIModifySectionProps {
  elementInfo?: {
    tagName: string;
    className?: string;
    id?: string;
    selector?: string;
    outerHTML?: string;
    innerHTML?: string;
    text?: string;
  };
  styles: ElementStyles;
  onApplyChanges: (changes: AIModifyResult) => void;
  onStyleChange: (property: string, value: string) => void;
}

export interface AIModifyResult {
  type: 'style' | 'text' | 'html' | 'attribute' | 'multiple';
  changes: Array<{
    type: 'style' | 'text' | 'html' | 'attribute';
    property?: string;
    value: string;
    oldValue?: string;
  }>;
  explanation: string;
  success: boolean;
}

// 예시 프롬프트
const EXAMPLE_PROMPTS = [
  '텍스트 색상을 파란색으로 변경',
  '폰트 크기를 24px로 설정',
  '배경색을 그라데이션으로',
  '테두리를 둥글게 (8px)',
  '그림자 효과 추가',
  '중앙 정렬로 변경',
  '투명도를 50%로',
  '호버 효과 추가',
];

export function AIModifySection({
  elementInfo,
  styles,
  onApplyChanges,
  onStyleChange,
}: AIModifySectionProps) {
  const [prompt, setPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<AIModifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showExamples, setShowExamples] = useState(false);
  const [history, setHistory] = useState<Array<{ prompt: string; result: AIModifyResult }>>([]);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // 취소
  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsProcessing(false);
    setElapsed(0);
  }, []);

  // AI 수정 요청
  const handleAIModify = useCallback(async () => {
    if (!prompt.trim() || !elementInfo) {
      setError('수정할 내용을 입력하세요');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setResult(null);
    setElapsed(0);

    const controller = new AbortController();
    abortRef.current = controller;

    // 경과 시간 타이머
    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    try {
      const response = await fetch('/api/ai/element-modify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: prompt.trim(),
          element: {
            tagName: elementInfo.tagName,
            className: elementInfo.className,
            id: elementInfo.id,
            selector: elementInfo.selector,
            outerHTML: elementInfo.outerHTML?.substring(0, 500),
            innerHTML: elementInfo.innerHTML?.substring(0, 300),
            text: elementInfo.text?.substring(0, 200),
          },
          currentStyles: styles,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `AI 요청 실패: ${response.status}`);
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      const aiResult: AIModifyResult = data.result;
      setResult(aiResult);

      setHistory(prev => [...prev.slice(-4), { prompt: prompt.trim(), result: aiResult }]);

      if (aiResult.success && aiResult.changes.length > 0) {
        onApplyChanges(aiResult);

        aiResult.changes
          .filter(c => c.type === 'style' && c.property)
          .forEach(c => {
            if (c.property) {
              onStyleChange(c.property, c.value);
            }
          });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('AI 요청이 취소되었습니다');
      } else {
        systemLogger.error('[AIModify] Error:', err);
        setError(err instanceof Error ? err.message : 'AI 수정 실패');
      }
    } finally {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      abortRef.current = null;
      setIsProcessing(false);
      setElapsed(0);
    }
  }, [prompt, elementInfo, styles, onApplyChanges, onStyleChange]);

  // 예시 프롬프트 선택
  const handleExampleClick = (example: string) => {
    setPrompt(example);
    setShowExamples(false);
  };

  // 히스토리에서 복원
  const handleHistoryRestore = (historyItem: { prompt: string; result: AIModifyResult }) => {
    setPrompt(historyItem.prompt);
    onApplyChanges(historyItem.result);
  };

  return (
    <PropertySection title="AI Modify" icon={<Wand2 className="w-3.5 h-3.5" />} defaultOpen>
      {/* 요소 정보 */}
      {elementInfo && (
        <div className="mb-3 p-2 bg-card/50 rounded border border-border">
          <div className="flex items-center gap-2 text-[10px]">
            <span className="px-1 py-0.5 bg-blue-600 text-white rounded uppercase">
              {elementInfo.tagName}
            </span>
            {elementInfo.className && (
              <span className="text-gray-400 truncate max-w-[150px]">
                .{elementInfo.className.split(' ')[0]}
              </span>
            )}
          </div>
          {elementInfo.text && (
            <div className="mt-1 text-[9px] text-gray-500 truncate">
              "{elementInfo.text.substring(0, 50)}..."
            </div>
          )}
          {(() => {
            const hints: Record<string, string> = {
              IMG: 'src 변경, 크기, 테두리, 투명도, 필터',
              A: 'URL, 텍스트, 모든 스타일',
              VIDEO: 'src 변경, 크기, 테두리',
              IFRAME: 'src 변경, 크기, 테두리',
              INPUT: 'placeholder, 값, 모든 스타일',
            };
            const hint = hints[(elementInfo.tagName || '').toUpperCase()];
            return hint ? (
              <div className="mt-1 text-[9px] text-yellow-400/70">
                수정 가능: {hint}
              </div>
            ) : null;
          })()}
        </div>
      )}

      {/* 프롬프트 입력 */}
      <div className="relative">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="예: 배경색을 파란색으로, 폰트 크기를 크게..."
          className="w-full h-20 px-3 py-2 bg-card border border-border rounded text-xs text-white placeholder-gray-500 resize-none focus:outline-none focus:border-blue-500"
          disabled={isProcessing}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              handleAIModify();
            }
          }}
        />
        <div className="absolute bottom-2 right-2 text-[9px] text-gray-500">
          ⌘+Enter
        </div>
      </div>

      {/* 예시 프롬프트 */}
      <div className="mt-2">
        <button
          onClick={() => setShowExamples(!showExamples)}
          className="flex items-center gap-1 text-[10px] text-gray-400 hover:text-white transition"
        >
          <Sparkles className="w-3 h-3" />
          예시 보기
          {showExamples ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
        {showExamples && (
          <div className="mt-2 flex flex-wrap gap-1">
            {EXAMPLE_PROMPTS.map((example, i) => (
              <button
                key={i}
                onClick={() => handleExampleClick(example)}
                className="px-2 py-1 text-[9px] bg-card hover:bg-gray-700 text-gray-400 hover:text-white rounded transition"
              >
                {example}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 실행/취소 버튼 */}
      <div className="mt-3 flex gap-2">
        <button
          onClick={isProcessing ? handleCancel : handleAIModify}
          disabled={!isProcessing && !prompt.trim()}
          className={`flex-1 py-2 rounded text-xs font-medium transition flex items-center justify-center gap-2 ${
            isProcessing
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : !prompt.trim()
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white'
          }`}
        >
          {isProcessing ? (
            <>
              <XCircle className="w-4 h-4" />
              취소 {elapsed > 0 && `(${elapsed}s)`}
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              AI로 수정하기
            </>
          )}
        </button>
      </div>
      {isProcessing && (
        <div className="mt-1 flex items-center gap-2 text-[9px] text-gray-500">
          <Loader2 className="w-3 h-3 animate-spin" />
          AI 분석 중... {elapsed}초 경과
        </div>
      )}

      {/* 결과 표시 */}
      {result && (
        <div className={`mt-3 p-2 rounded border ${
          result.success ? 'bg-green-900/20 border-green-800' : 'bg-red-900/20 border-red-800'
        }`}>
          <div className="flex items-center gap-2 text-[10px]">
            {result.success ? (
              <Check className="w-3 h-3 text-green-400" />
            ) : (
              <AlertCircle className="w-3 h-3 text-red-400" />
            )}
            <span className={result.success ? 'text-green-400' : 'text-red-400'}>
              {result.success ? '적용 완료' : '적용 실패'}
            </span>
          </div>
          <p className="mt-1 text-[9px] text-gray-400">{result.explanation}</p>
          {result.changes.length > 0 && (
            <div className="mt-2 space-y-1">
              {result.changes.map((change, i) => (
                <div key={i} className="text-[9px] text-gray-500 font-mono">
                  {change.type === 'style' && change.property && (
                    <span>{change.property}: {change.value}</span>
                  )}
                  {change.type === 'text' && (
                    <span>텍스트: "{change.value.substring(0, 30)}..."</span>
                  )}
                  {change.type === 'html' && (
                    <span>HTML 변경됨</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 에러 표시 */}
      {error && (
        <div className="mt-3 p-2 bg-red-900/20 border border-red-800 rounded">
          <div className="flex items-center gap-2 text-[10px] text-red-400">
            <AlertCircle className="w-3 h-3" />
            {error}
          </div>
        </div>
      )}

      {/* 히스토리 */}
      {history.length > 0 && (
        <div className="mt-4 border-t border-gray-800 pt-3">
          <div className="flex items-center gap-2 text-[10px] text-gray-400 mb-2">
            <RotateCcw className="w-3 h-3" />
            최근 수정
          </div>
          <div className="space-y-1">
            {history.slice().reverse().map((item, i) => (
              <button
                key={i}
                onClick={() => handleHistoryRestore(item)}
                className="w-full text-left px-2 py-1 text-[9px] text-gray-500 hover:text-white hover:bg-card rounded truncate transition"
                title={item.prompt}
              >
                {item.prompt}
              </button>
            ))}
          </div>
        </div>
      )}
    </PropertySection>
  );
}

export default AIModifySection;
