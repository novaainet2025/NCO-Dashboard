/**
 * ImageAISection - AI Image Generation & Modification
 *
 * 선택된 요소의 이미지를 AI로 생성/변경하는 기능
 * - 프롬프트 기반 이미지 생성
 * - 배경 이미지 생성
 * - 기존 이미지 수정/대체
 */

import React, { useState, useCallback, useRef } from 'react';
import {
  ImagePlus,
  Loader2,
  Sparkles,
  Check,
  AlertCircle,
  Upload,
  Link,
  Palette,
  RefreshCw,
  Download,
  Copy,
  Wand2,
  XCircle,
} from 'lucide-react';
import { PropertySection } from '../PropertySection';

import { systemLogger } from '@/lib/logger';
interface ImageAISectionProps {
  elementInfo?: {
    tagName: string;
    selector?: string;
    src?: string; // img 요소의 src
    backgroundImage?: string; // 배경 이미지
  };
  onImageChange: (type: 'src' | 'background', url: string) => void;
  onStyleChange: (property: string, value: string) => void;
}

// AI 이미지 생성 스타일 옵션
const IMAGE_STYLES = [
  { id: 'realistic', label: '사실적', icon: '📷' },
  { id: 'cartoon', label: '카툰', icon: '🎨' },
  { id: 'watercolor', label: '수채화', icon: '🖌️' },
  { id: 'sketch', label: '스케치', icon: '✏️' },
  { id: '3d', label: '3D 렌더', icon: '🎮' },
  { id: 'minimalist', label: '미니멀', icon: '◻️' },
];

// 예시 프롬프트
const EXAMPLE_PROMPTS = [
  '푸른 하늘과 구름 배경',
  '추상적인 그라데이션 패턴',
  '자연 숲 풍경',
  '네온 사이버펑크 도시',
  '깔끔한 비즈니스 배경',
  '따뜻한 일몰 색상',
];

// 크기 옵션
const SIZE_OPTIONS = [
  { id: '256x256', label: '256×256' },
  { id: '512x512', label: '512×512' },
  { id: '1024x1024', label: '1024×1024' },
  { id: '1920x1080', label: '1920×1080 (HD)' },
];

export function ImageAISection({
  elementInfo,
  onImageChange,
  onStyleChange,
}: ImageAISectionProps) {
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<string>('realistic');
  const [selectedSize, setSelectedSize] = useState<string>('512x512');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [history, setHistory] = useState<Array<{ prompt: string; url: string }>>([]);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // 현재 이미지 소스 (img 또는 background)
  const currentImage = elementInfo?.src || elementInfo?.backgroundImage;
  const isImgElement = elementInfo?.tagName?.toLowerCase() === 'img';

  // 취소
  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsGenerating(false);
    setElapsed(0);
  }, []);

  // AI 이미지 생성
  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) {
      setError('이미지 설명을 입력하세요');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedUrl(null);
    setElapsed(0);

    const controller = new AbortController();
    abortRef.current = controller;

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    try {
      const response = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: prompt.trim(),
          style: selectedStyle,
          size: selectedSize,
          negative_prompt: 'blurry, low quality, distorted',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `이미지 생성 실패: ${response.status}`);
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      const imageUrl = data.url || data.imageUrl;
      if (!imageUrl) {
        throw new Error('이미지 URL이 반환되지 않았습니다');
      }
      setGeneratedUrl(imageUrl);
      setHistory(prev => [...prev.slice(-4), { prompt: prompt.trim(), url: imageUrl }]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('이미지 생성이 취소되었습니다');
      } else {
        systemLogger.error('[ImageAI] Error:', err);
        const svgUrl = generateLocalSvgFallback(prompt.trim(), selectedSize, selectedStyle);
        setGeneratedUrl(svgUrl);
        setHistory(prev => [...prev.slice(-4), { prompt: prompt.trim(), url: svgUrl }]);
        setError(`AI 이미지 생성 실패 - SVG 대체 이미지 표시 중. ${err instanceof Error ? err.message : ''}`);
      }
    } finally {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      abortRef.current = null;
      setIsGenerating(false);
      setElapsed(0);
    }
  }, [prompt, selectedStyle, selectedSize]);

  // 로컬 SVG 대체 이미지 생성 (외부 의존 없음)
  const generateLocalSvgFallback = (text: string, size: string, style: string): string => {
    const [width, height] = size.split('x').map(Number);
    const colors = [
      { bg: '#6366f1', fg: '#e0e7ff' },
      { bg: '#8b5cf6', fg: '#ede9fe' },
      { bg: '#ec4899', fg: '#fce7f3' },
      { bg: '#f59e0b', fg: '#fef3c7' },
      { bg: '#10b981', fg: '#d1fae5' },
      { bg: '#3b82f6', fg: '#dbeafe' },
    ];
    const colorIndex = Math.abs(text.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % colors.length;
    const { bg, fg } = colors[colorIndex];
    const shortText = text.substring(0, 24);
    const fontSize = Math.max(14, Math.min(width * 0.04, 28));

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg}"/>
          <stop offset="100%" stop-color="${bg}88"/>
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)"/>
      <circle cx="${width * 0.3}" cy="${height * 0.4}" r="${Math.min(width, height) * 0.15}" fill="${fg}" opacity="0.3"/>
      <circle cx="${width * 0.7}" cy="${height * 0.55}" r="${Math.min(width, height) * 0.2}" fill="${fg}" opacity="0.2"/>
      <text x="${width * 0.5}" y="${height * 0.48}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize}" fill="${fg}" font-weight="bold">${shortText}</text>
      <text x="${width * 0.5}" y="${height * 0.58}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fontSize * 0.6}" fill="${fg}" opacity="0.6">AI Generated (${style})</text>
    </svg>`;

    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  // 생성된 이미지 적용
  const applyGeneratedImage = useCallback((url: string) => {
    if (!url) return;

    if (isImgElement) {
      onImageChange('src', url);
    } else {
      onStyleChange('backgroundImage', `url(${url})`);
      onStyleChange('backgroundSize', 'cover');
      onStyleChange('backgroundPosition', 'center');
    }
  }, [isImgElement, onImageChange, onStyleChange]);

  // URL 직접 입력으로 변경
  const handleUrlApply = useCallback(() => {
    if (!urlInput.trim()) return;

    if (isImgElement) {
      onImageChange('src', urlInput.trim());
    } else {
      onStyleChange('backgroundImage', `url(${urlInput.trim()})`);
    }
    setUrlInput('');
    setShowUrlInput(false);
  }, [urlInput, isImgElement, onImageChange, onStyleChange]);

  // 예시 프롬프트 선택
  const handleExampleClick = (example: string) => {
    setPrompt(example);
  };

  // 히스토리에서 적용
  const handleHistoryApply = (item: { prompt: string; url: string }) => {
    applyGeneratedImage(item.url);
  };

  return (
    <PropertySection
      title="이미지 AI"
      icon={<ImagePlus className="w-3.5 h-3.5" />}
      defaultOpen={false}
    >
      {/* 현재 이미지 정보 */}
      {currentImage && (
        <div className="mb-3 p-2 bg-card/50 rounded border border-border">
          <div className="text-[10px] text-gray-400 mb-2">현재 이미지</div>
          <div className="relative w-full h-20 bg-gray-800 rounded overflow-hidden">
            <img
              src={currentImage.replace(/^url\(['"]?|['"]?\)$/g, '')}
              alt="Current"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div className="mt-1 text-[9px] text-gray-500 truncate">
            {currentImage.substring(0, 50)}...
          </div>
        </div>
      )}

      {/* URL 직접 입력 토글 */}
      <div className="mb-3">
        <button
          onClick={() => setShowUrlInput(!showUrlInput)}
          className="flex items-center gap-1.5 text-[10px] text-gray-400 hover:text-white transition"
        >
          <Link className="w-3 h-3" />
          URL로 변경
        </button>
        {showUrlInput && (
          <div className="mt-2 flex gap-1">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://..."
              className="flex-1 px-2 py-1.5 bg-card border border-border rounded text-[10px] text-white focus:outline-none focus:border-blue-500"
              onKeyDown={(e) => e.key === 'Enter' && handleUrlApply()}
            />
            <button
              onClick={handleUrlApply}
              disabled={!urlInput.trim()}
              className="px-2 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded text-[10px] transition"
            >
              적용
            </button>
          </div>
        )}
      </div>

      {/* AI 이미지 생성 */}
      <div className="space-y-3">
        {/* 프롬프트 입력 */}
        <div>
          <label className="text-[10px] text-gray-500 uppercase tracking-wider mb-1 block">
            이미지 설명
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="생성할 이미지를 설명하세요..."
            className="w-full h-16 px-2 py-1.5 bg-card border border-border rounded text-xs text-white placeholder-gray-500 resize-none focus:outline-none focus:border-blue-500"
            disabled={isGenerating}
          />
        </div>

        {/* 예시 프롬프트 */}
        <div className="flex flex-wrap gap-1">
          {EXAMPLE_PROMPTS.slice(0, 4).map((example, i) => (
            <button
              key={i}
              onClick={() => handleExampleClick(example)}
              className="px-1.5 py-0.5 text-[9px] bg-card hover:bg-gray-700 text-gray-400 hover:text-white rounded transition"
            >
              {example}
            </button>
          ))}
        </div>

        {/* 스타일 선택 */}
        <div>
          <label className="text-[10px] text-gray-500 uppercase tracking-wider mb-1 block">
            스타일
          </label>
          <div className="grid grid-cols-3 gap-1">
            {IMAGE_STYLES.map((style) => (
              <button
                key={style.id}
                onClick={() => setSelectedStyle(style.id)}
                className={`px-2 py-1.5 text-[10px] rounded transition ${
                  selectedStyle === style.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-card hover:bg-gray-700 text-gray-400'
                }`}
              >
                <span className="mr-1">{style.icon}</span>
                {style.label}
              </button>
            ))}
          </div>
        </div>

        {/* 크기 선택 */}
        <div>
          <label className="text-[10px] text-gray-500 uppercase tracking-wider mb-1 block">
            크기
          </label>
          <select
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="w-full px-2 py-1.5 bg-card border border-border rounded text-xs text-white focus:outline-none focus:border-blue-500"
          >
            {SIZE_OPTIONS.map((size) => (
              <option key={size.id} value={size.id}>
                {size.label}
              </option>
            ))}
          </select>
        </div>

        {/* 생성/취소 버튼 */}
        <button
          onClick={isGenerating ? handleCancel : handleGenerate}
          disabled={!isGenerating && !prompt.trim()}
          className={`w-full py-2 rounded text-xs font-medium transition flex items-center justify-center gap-2 ${
            isGenerating
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : !prompt.trim()
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white'
          }`}
        >
          {isGenerating ? (
            <>
              <XCircle className="w-4 h-4" />
              취소 {elapsed > 0 && `(${elapsed}s)`}
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              AI 이미지 생성
            </>
          )}
        </button>
        {isGenerating && (
          <div className="mt-1 flex items-center gap-2 text-[9px] text-gray-500">
            <Loader2 className="w-3 h-3 animate-spin" />
            이미지 생성 중... {elapsed}초 경과
          </div>
        )}
      </div>

      {/* 생성된 이미지 미리보기 */}
      {generatedUrl && (
        <div className="mt-3 p-2 bg-green-900/20 border border-green-800 rounded">
          <div className="flex items-center gap-2 text-[10px] text-green-400 mb-2">
            <Check className="w-3 h-3" />
            이미지 생성 완료
          </div>
          <div className="relative w-full h-24 bg-gray-800 rounded overflow-hidden">
            <img
              src={generatedUrl}
              alt="Generated"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="mt-2 flex gap-1">
            <button
              onClick={() => applyGeneratedImage(generatedUrl)}
              className="flex-1 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded text-[10px] flex items-center justify-center gap-1 transition"
            >
              <Check className="w-3 h-3" />
              적용
            </button>
            <button
              onClick={() => navigator.clipboard.writeText(generatedUrl)}
              className="px-2 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded text-[10px] transition"
              title="URL 복사"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              onClick={handleGenerate}
              className="px-2 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded text-[10px] transition"
              title="재생성"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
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
          <div className="text-[10px] text-gray-400 mb-2">최근 생성</div>
          <div className="grid grid-cols-3 gap-1">
            {history.slice().reverse().map((item, i) => (
              <button
                key={i}
                onClick={() => handleHistoryApply(item)}
                className="relative aspect-square bg-gray-800 rounded overflow-hidden hover:ring-2 ring-blue-500 transition"
                title={item.prompt}
              >
                <img
                  src={item.url}
                  alt={item.prompt}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </PropertySection>
  );
}

export default ImageAISection;
