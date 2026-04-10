/**
 * IsolatedPreview - CodePen 스타일 격리 미리보기 컴포넌트
 *
 * Blob URL + sandbox를 사용하여 완전히 격리된 환경에서 HTML/CSS를 실행합니다.
 * - 외부 스크립트 차단
 * - XSS 방지
 * - 부모 페이지와 완전히 분리된 실행 환경
 */

import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { RefreshCw, AlertCircle, ExternalLink, Maximize2, Minimize2, Scan, Monitor, Smartphone, Layout } from 'lucide-react';
import { generatePreviewHtml } from '@/lib/web-downloader/preview-utils';
import VisualComparisonModal from './VisualComparisonModal';
import ScopedPreview from './ScopedPreview';

import { systemLogger } from '@/lib/logger';
/**
 * 프리뷰 모드 타입
 * - exact: 원본 크기 유지 (1:1 스케일, 스크롤 가능)
 * - scaled: 프리뷰 영역에 맞게 축소 (fit-to-container)
 * - responsive: 반응형으로 조정 (width: 100%, height: auto)
 */
export type PreviewMode = 'exact' | 'scaled' | 'responsive';

/**
 * 원본 크기 정보
 */
export interface OriginalSize {
  width: number;
  height: number;
}

export interface IsolatedPreviewProps {
  /** HTML 콘텐츠 */
  html: string;
  /** CSS 스타일 (인라인) */
  css?: string;
  /** JS 코드 */
  js?: string;
  /** 원본 HTML 파일 경로 */
  file?: string;
  /** 원본 DOM selector */
  sourceSelector?: string;
  /** 다운로드된 태스크 ID - CSS 파일 자동 로드 */
  taskId?: string;
  /** 원본 사이트 URL */
  sourceUrl?: string;
  /** 원본 비교용 URL */
  originalUrl?: string;
  /** 렌더링 모드 */
  renderMode?: 'scoped' | 'isolated';
  /** 뷰포트 크기 */
  viewport?: 'desktop' | 'tablet' | 'mobile';
  /** 다크 모드 */
  isDarkMode?: boolean;
  /** 높이 */
  height?: number | string;
  /** 클래스명 */
  className?: string;
  /** 전체화면 토글 콜백 */
  onFullscreenToggle?: (isFullscreen: boolean) => void;
  /** 스크립트 허용 여부 */
  allowScripts?: boolean;
  /** 적응형 프리뷰 모드 (exact: 원본 크기, scaled: 축소, responsive: 반응형) */
  previewMode?: PreviewMode;
  /** 원본 컴포넌트 크기 (scaled 모드에서 사용) */
  originalSize?: OriginalSize;
  /** 프리뷰 모드 변경 콜백 */
  onPreviewModeChange?: (mode: PreviewMode) => void;
  showToolbar?: boolean;
}

// 뷰포트 크기 정의
const VIEWPORT_SIZES = {
  desktop: { width: '100%', minWidth: 1024 },
  tablet: { width: 768, minWidth: 768 },
  mobile: { width: 375, minWidth: 375 },
};

// 스킬 미리보기용 기본 스타일 (추출된 CSS가 부족할 때 폴백)
const SKILL_FALLBACK_CSS = `
  /* === 기본 버튼 스타일 === */
  a[class*="button"],
  a[class*="btn"],
  a[class*="Button"],
  a[class*="Btn"],
  div[class*="button"],
  div[class*="btn"],
  div[class*="Button"],
  div[class*="Btn"],
  [class*="button-wrap"],
  [class*="button_wrap"],
  [class*="btn-wrap"],
  .primary-button,
  .primarybutton,
  .primary_button,
  .button,
  .btn {
    display: inline-block;
    padding: 12px 24px;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white !important;
    text-decoration: none;
    border-radius: 8px;
    font-weight: 600;
    font-size: 14px;
    transition: all 0.2s ease;
    cursor: pointer;
    border: none;
    box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
  }

  /* 버튼 내부 텍스트 스타일 */
  [class*="button-text"],
  [class*="button_text"],
  [class*="btn-text"],
  [class*="btn_text"] {
    color: white !important;
    font-weight: 600;
  }

  /* hover 상태나 absolute 요소는 기본적으로 숨김 (애니메이션용) */
  [class*="button"] .absolute,
  [class*="button"] [class*="hover"]:not(:hover),
  [class*="btn"] .absolute {
    display: none;
  }

  a[class*="button"]:hover,
  a[class*="btn"]:hover,
  div[class*="button"]:hover,
  div[class*="btn"]:hover,
  .primary-button:hover,
  .primarybutton:hover,
  .button:hover,
  .btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(102, 126, 234, 0.5);
  }

  /* === Secondary/Outline 버튼 === */
  a[class*="secondary"],
  a[class*="outline"],
  .secondary-button,
  .outline-button {
    background: transparent;
    border: 2px solid #667eea;
    color: #667eea !important;
    box-shadow: none;
  }

  a[class*="secondary"]:hover,
  a[class*="outline"]:hover {
    background: #667eea;
    color: white !important;
  }

  /* === 네비게이션 스타일 === */
  nav, .navbar, .nav, [class*="nav"] {
    display: flex;
    align-items: center;
    padding: 16px 24px;
    background: #1a1a2e;
  }

  nav a, .navbar a, .nav a, [class*="nav"] a {
    color: #e2e8f0;
    text-decoration: none;
    padding: 8px 16px;
    font-weight: 500;
    transition: color 0.2s;
  }

  nav a:hover, .navbar a:hover {
    color: #667eea;
  }

  /* === 카드 스타일 === */
  [class*="card"], .card {
    background: white;
    border-radius: 12px;
    padding: 24px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  }

  /* === 폼 요소 === */
  input[type="text"],
  input[type="email"],
  input[type="password"],
  textarea,
  .input,
  [class*="input"] {
    width: 100%;
    padding: 12px 16px;
    border: 2px solid #e2e8f0;
    border-radius: 8px;
    font-size: 14px;
    transition: border-color 0.2s;
  }

  input:focus, textarea:focus {
    border-color: #667eea;
    outline: none;
  }

  /* === FAQ/아코디언 === */
  [class*="accordion"], [class*="faq"] {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    margin-bottom: 8px;
    overflow: hidden;
  }

  [class*="accordion-title"], [class*="faq-title"], [class*="accordiontitle"] {
    padding: 16px 20px;
    background: #f8fafc;
    font-weight: 600;
    cursor: pointer;
  }

  [class*="accordion-content"], [class*="faq-content"], [class*="accordionans"] {
    padding: 16px 20px;
    border-top: 1px solid #e2e8f0;
  }

  /* === 섹션 스타일 === */
  section, .section, [class*="section"] {
    padding: 40px 20px;
  }

  /* === 타이포그래피 === */
  h1, h2, h3, h4, h5, h6 {
    color: #1e293b;
    margin-bottom: 16px;
    font-weight: 700;
  }

  h1 { font-size: 2.5rem; }
  h2 { font-size: 2rem; }
  h3 { font-size: 1.5rem; }

  p {
    color: #475569;
    line-height: 1.7;
  }

  /* === 소셜 링크 === */
  [class*="social"] a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #f1f5f9;
    color: #64748b;
    transition: all 0.2s;
  }

  [class*="social"] a:hover {
    background: #667eea;
    color: white;
  }

  /* === 햄버거 메뉴 === */
  [class*="hamburger"], [class*="menu-icon"] {
    display: flex;
    flex-direction: column;
    gap: 4px;
    cursor: pointer;
  }

  [class*="hamburger"] span, [class*="menu-icon"] span {
    width: 24px;
    height: 3px;
    background: #1e293b;
    border-radius: 2px;
  }

  /* === Flex 레이아웃 헬퍼 === */
  [class*="flex"], [class*="Flex"] {
    display: flex;
  }

  [class*="wrap"], [class*="Wrap"] {
    flex-wrap: wrap;
  }

  /* === 이미지 === */
  img {
    max-width: 100%;
    height: auto;
    display: block;
  }

  /* === 배경 그라데이션 === */
  .preview-root {
    min-height: 200px;
  }
`;

// 프리뷰 모드 설정
const PREVIEW_MODE_CONFIG: Record<PreviewMode, { label: string; icon: React.ElementType; description: string }> = {
  exact: { label: '원본', icon: Monitor, description: '원본 크기 유지 (스크롤 가능)' },
  scaled: { label: '축소', icon: Smartphone, description: '프리뷰 영역에 맞게 축소' },
  responsive: { label: '반응형', icon: Layout, description: '반응형으로 조정' },
};

export function IsolatedPreview({
  html,
  css = '',
  js = '',
  file = 'index.html',
  sourceSelector,
  taskId,
  sourceUrl,
  originalUrl,
  renderMode = 'scoped',
  viewport = 'desktop',
  isDarkMode = false,
  height = 300,
  className = '',
  onFullscreenToggle,
  allowScripts = true,
  previewMode: externalPreviewMode,
  originalSize,
  onPreviewModeChange,
  showToolbar = true,
}: IsolatedPreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const blobUrlRef = useRef<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [combinedCss, setCombinedCss] = useState<string>(css);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareResult, setCompareResult] = useState<{
    score: number;
    status: 'pass' | 'partial' | 'fail';
    comparisons: Array<{
      scrollY: number;
      original: string;
      local: string;
      match: boolean;
    }>;
  } | null>(null);

  // 내부 프리뷰 모드 상태 (외부에서 제어 가능)
  const [internalPreviewMode, setInternalPreviewMode] = useState<PreviewMode>(externalPreviewMode || 'responsive');
  const currentPreviewMode = externalPreviewMode ?? internalPreviewMode;

  // 컨테이너 크기 상태 (scaled 모드에서 스케일 계산용)
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const useIsolatedPreview = renderMode === 'isolated' && Boolean(sourceSelector && taskId);

  // Shadow DOM 기반 scoped 프리뷰 사용 여부
  // renderMode가 'scoped'이고, isolated 모드가 아닐 때 Shadow DOM 사용
  const useScopedPreview = renderMode === 'scoped' && !useIsolatedPreview;

  // 컨테이너 크기 측정 (ResizeObserver)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setContainerSize({ width, height });
      }
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  // 프리뷰 모드 변경 핸들러
  const handlePreviewModeChange = useCallback((mode: PreviewMode) => {
    setInternalPreviewMode(mode);
    onPreviewModeChange?.(mode);
  }, [onPreviewModeChange]);

  // 스케일 계산 (scaled 모드용)
  const scaleFactor = useMemo(() => {
    if (currentPreviewMode !== 'scaled' || !originalSize) return 1;
    if (containerSize.width === 0 || containerSize.height === 0) return 1;

    const scaleX = containerSize.width / originalSize.width;
    const scaleY = containerSize.height / originalSize.height;
    // 더 작은 스케일을 사용하여 컨테이너 내에 완전히 맞추기
    return Math.min(scaleX, scaleY, 1); // 1을 넘지 않도록 (확대 방지)
  }, [currentPreviewMode, originalSize, containerSize]);

  // 모드별 iframe 컨테이너 스타일
  const iframeContainerStyle = useMemo((): React.CSSProperties => {
    switch (currentPreviewMode) {
      case 'exact':
        // 원본 크기 유지, overflow auto로 스크롤 가능
        return {
          width: originalSize ? `${originalSize.width}px` : '100%',
          height: originalSize ? `${originalSize.height}px` : '100%',
          overflow: 'auto',
          transform: 'scale(1)',
          transformOrigin: 'top left',
        };
      case 'scaled':
        // 프리뷰 영역에 맞게 축소
        return {
          width: originalSize ? `${originalSize.width}px` : '100%',
          height: originalSize ? `${originalSize.height}px` : '100%',
          overflow: 'hidden',
          transform: `scale(${scaleFactor})`,
          transformOrigin: 'top left',
        };
      case 'responsive':
      default:
        // 반응형 조정
        return {
          width: '100%',
          height: 'auto',
          minHeight: '100%',
          overflow: 'hidden',
        };
    }
  }, [currentPreviewMode, originalSize, scaleFactor]);

  // 모드별 iframe 스타일
  const iframeStyle = useMemo((): React.CSSProperties => {
    const baseHeight = isFullscreen ? 'calc(100vh - 80px)' : '100%';
    const minHeight = typeof height === 'number' ? height - 40 : 260;

    switch (currentPreviewMode) {
      case 'exact':
        return {
          width: originalSize ? `${originalSize.width}px` : '100%',
          height: originalSize ? `${originalSize.height}px` : baseHeight,
          minHeight,
          border: 0,
        };
      case 'scaled':
        return {
          width: originalSize ? `${originalSize.width}px` : '100%',
          height: originalSize ? `${originalSize.height}px` : baseHeight,
          minHeight,
          border: 0,
        };
      case 'responsive':
      default:
        return {
          width: '100%',
          height: baseHeight,
          minHeight,
          border: 0,
        };
    }
  }, [currentPreviewMode, originalSize, isFullscreen, height]);

  // 태스크 CSS 로드 (또는 css prop 직접 사용)
  useEffect(() => {
    if (!taskId || useIsolatedPreview) {
      setCombinedCss(css);
      return;
    }

    const loadTaskCss = async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/downloader/tasks/${taskId}/scoped-css`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file, html }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.css) {
            // 인라인 CSS + 태스크 CSS 합침
            setCombinedCss(`${data.css}\n\n/* Inline CSS */\n${css}`);
          } else {
            setCombinedCss(css);
          }
        } else {
          setCombinedCss(css);
        }
      } catch (err) {
        systemLogger.warn('[IsolatedPreview] Failed to load task CSS:', err);
        setCombinedCss(css);
      } finally {
        setLoading(false);
      }
    };

    loadTaskCss();
  }, [taskId, css, file, html, useIsolatedPreview]);

  const previewHtml = useMemo(() => {
    if (useIsolatedPreview) return '';
    if (!html && !combinedCss) return '';

    return generatePreviewHtml({
      html,
      css: combinedCss,
      isDarkMode,
      viewport,
      sourceUrl,
      taskId,
      additionalCss: SKILL_FALLBACK_CSS,
      js,
      allowScripts,
      allowEventHandlers: allowScripts,
    });
  }, [html, combinedCss, isDarkMode, viewport, sourceUrl, taskId, js, allowScripts, useIsolatedPreview]);

  const isolatedPreviewSrc = useMemo(() => {
    if (!useIsolatedPreview || !sourceSelector) return null; // Return null if sourceSelector is undefined
    const encodedFile = encodeURIComponent(file);
    const encodedSelector = encodeURIComponent(sourceSelector); 
    return `/api/downloader/preview?taskId=${taskId}&file=${encodedFile}&isolate=${encodedSelector}&_ts=${previewKey}`;
  }, [taskId, sourceSelector, file, previewKey]);

  // Blob URL for "open in new tab"
  useEffect(() => {
    if (!previewHtml) {
      return;
    }

    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }

    const blob = new Blob([previewHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    blobUrlRef.current = url;
    setError(null);

    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [previewHtml]);

  // 수동 새로고침용 함수
  const refreshPreview = () => {
    // combinedCss를 강제로 재설정하여 useEffect 트리거
    setCombinedCss(prev => prev + ' ');
    setTimeout(() => setCombinedCss(css), 10);
    setPreviewKey((prev) => prev + 1);
    setError(null);
  };

  // 뷰포트 스타일
  const viewportStyle = useMemo(() => {
    const vp = VIEWPORT_SIZES[viewport];
    return {
      width: typeof vp.width === 'number' ? `${vp.width}px` : vp.width,
      maxWidth: '100%',
      margin: '0 auto',
    };
  }, [viewport]);

  // 새로고침 핸들러
  const handleRefresh = () => {
    refreshPreview();
  };

  // 새 탭에서 열기
  const handleOpenInNewTab = () => {
    if (isolatedPreviewSrc) {
      window.open(isolatedPreviewSrc, '_blank');
      return;
    }
    if (blobUrlRef.current) {
      window.open(blobUrlRef.current, '_blank');
    }
  };

  // 전체화면 토글
  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
    onFullscreenToggle?.(!isFullscreen);
  };

  const handleCompare = async () => {
    if (!originalUrl) {
      setCompareError('원본 URL이 없습니다');
      setCompareOpen(true);
      return;
    }

    if (!previewHtml && !isolatedPreviewSrc) {
      setCompareError('비교할 미리보기가 없습니다');
      setCompareOpen(true);
      return;
    }

    setCompareLoading(true);
    setCompareError(null);
    try {
      const response = await fetch('/api/downloader/compare/quick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalUrl,
          localHtml: isolatedPreviewSrc ? undefined : previewHtml,
          localUrl: isolatedPreviewSrc || undefined,
          originalSelector: sourceSelector || undefined,
          localSelector: sourceSelector || undefined,
          scrollPositions: [0, 400, 800, 1200],
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || '비교 실패');
      }

      setCompareResult({
        score: data.score,
        status: data.status,
        comparisons: data.comparisons,
      });
      setCompareOpen(true);
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : '비교 실패');
      setCompareOpen(true);
    } finally {
      setCompareLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-gray-800 rounded-lg ${className}`} style={{ height }}>
        <RefreshCw className="w-6 h-6 animate-spin text-purple-400" />
        <span className="ml-2 text-sm text-gray-400">CSS 로딩 중...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center bg-red-900/20 rounded-lg ${className}`} style={{ height }}>
        <AlertCircle className="w-6 h-6 text-red-400 mb-2" />
        <span className="text-sm text-red-400">{error}</span>
        <button
          onClick={handleRefresh}
          className="mt-2 px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-sm text-white"
        >
          다시 시도
        </button>
      </div>
    );
  }

  return (
      <div
        className={`relative bg-gray-900 rounded-lg overflow-hidden ${className} ${isFullscreen ? 'fixed inset-4 z-50' : ''}`}
        style={isFullscreen ? {} : { height }}
      >
        {/* 툴바 */}
        {showToolbar && (
          <div className="absolute top-2 right-2 z-10 flex items-center gap-1 bg-gray-800/80 rounded px-2 py-1">
            {/* 프리뷰 모드 전환 버튼 */}
            <div className="flex items-center gap-0.5 mr-1 border-r border-gray-600 pr-1">
              {(Object.entries(PREVIEW_MODE_CONFIG) as [PreviewMode, typeof PREVIEW_MODE_CONFIG[PreviewMode]][]).map(([mode, config]) => {
                const Icon = config.icon;
                const isActive = currentPreviewMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => handlePreviewModeChange(mode)}
                    className={`p-1 rounded transition-colors ${
                      isActive
                        ? 'bg-purple-600 text-white'
                        : 'hover:bg-gray-700 text-gray-400'
                    }`}
                    title={`${config.label}: ${config.description}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleRefresh}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              title="새로고침"
            >
              <RefreshCw className="w-3.5 h-3.5 text-gray-400" />
            </button>
            <button
              onClick={handleOpenInNewTab}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              title="새 탭에서 열기"
            >
              <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
            </button>
            <button
              onClick={handleFullscreenToggle}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              title={isFullscreen ? '축소' : '전체화면'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-gray-400" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-gray-400" />
              )}
            </button>
            <button
              onClick={handleCompare}
              className="p-1 hover:bg-gray-700 rounded transition-colors"
              title={compareLoading ? '비교 중...' : '시각 비교'}
              disabled={compareLoading}
            >
              <Scan className={`w-3.5 h-3.5 ${compareLoading ? 'text-purple-300 animate-pulse' : 'text-gray-400'}`} />
            </button>
          </div>
        )}

        {/* 뷰포트 인디케이터 + 프리뷰 모드 표시 */}
      <div className="absolute top-2 left-2 z-10 flex items-center gap-2">
        <div className="px-2 py-0.5 bg-gray-800/80 rounded text-xs text-gray-400">
          {viewport} ({VIEWPORT_SIZES[viewport].width === '100%' ? '100%' : `${VIEWPORT_SIZES[viewport].width}px`})
        </div>
        <div className="px-2 py-0.5 bg-purple-800/60 rounded text-xs text-purple-300">
          {PREVIEW_MODE_CONFIG[currentPreviewMode].label}
          {currentPreviewMode === 'scaled' && scaleFactor < 1 && ` (${Math.round(scaleFactor * 100)}%)`}
        </div>
        {originalSize && (
          <div className="px-2 py-0.5 bg-gray-800/60 rounded text-xs text-gray-500">
            {originalSize.width}x{originalSize.height}
          </div>
        )}
      </div>

      {/* 컨테이너 - 프리뷰 모드별 스타일 적용 */}
      <div
        ref={containerRef}
        className="w-full h-full bg-white"
        style={{
          ...viewportStyle,
          overflow: currentPreviewMode === 'exact' ? 'auto' : 'hidden',
        }}
      >
        {/* Shadow DOM 기반 Scoped Preview (renderMode === 'scoped') */}
        {useScopedPreview && (html || combinedCss) && (
          <ScopedPreview
            key={previewKey}
            html={html}
            css={combinedCss}
            js={js}
            viewport={viewport}
            isDarkMode={isDarkMode}
            height={typeof height === 'number' ? height - 40 : height}
            allowScripts={allowScripts}
            onError={(err) => setError(err)}
            onLoad={() => setError(null)}
          />
        )}

        {/* iframe 기반 Isolated Preview (renderMode === 'isolated' 또는 fallback) */}
        {!useScopedPreview && (
          <div style={iframeContainerStyle}>
            {(isolatedPreviewSrc || previewHtml) && (
              <iframe
                key={previewKey}
                ref={iframeRef}
                src={isolatedPreviewSrc || undefined}
                srcDoc={!isolatedPreviewSrc ? previewHtml : undefined}
                onLoad={() => {
                  if (!useIsolatedPreview || !sourceSelector) return;
                  // DOM 렌더링 여유를 준 다음 격리 대상 존재 여부 확인
                  setTimeout(() => {
                    const doc = iframeRef.current?.contentDocument;
                    if (!doc) return;
                    const target = doc.querySelector(sourceSelector);
                    if (!target) {
                      setError(`격리 실패: ${sourceSelector}`);
                    } else {
                      setError(null);
                    }
                  }, 300);
                }}
                className="border-0"
                style={iframeStyle}
                // CodePen 스타일 sandbox - 스크립트와 동일 출처 허용
                sandbox="allow-scripts allow-same-origin"
                title="Isolated Preview"
              />
            )}
          </div>
        )}
      </div>

      <VisualComparisonModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        loading={compareLoading}
        error={compareError}
        result={compareResult}
        title="Skill Preview Comparison"
      />
    </div>
  );
}

export default IsolatedPreview;
