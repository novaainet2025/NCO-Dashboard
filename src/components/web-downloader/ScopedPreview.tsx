/**
 * ScopedPreview - Shadow DOM 기반 스타일 격리 컴포넌트
 *
 * Shadow DOM을 사용하여 완전히 격리된 환경에서 HTML/CSS를 렌더링합니다.
 * - 외부 CSS 침투 방지
 * - 스타일 캡슐화
 * - 부모 페이지와 완전히 분리된 스타일 환경
 *
 * P1-5 작업: Scoped Preview 스타일 격리
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import DOMPurify from 'dompurify';
import { RefreshCw, AlertCircle } from 'lucide-react';

import { systemLogger } from '@/lib/logger';
export interface ScopedPreviewProps {
  /** HTML 콘텐츠 */
  html: string;
  /** CSS 스타일 */
  css?: string;
  /** JS 코드 (optional, 실행 여부 제어) */
  js?: string;
  /** 뷰포트 크기 */
  viewport?: 'desktop' | 'tablet' | 'mobile';
  /** 다크 모드 */
  isDarkMode?: boolean;
  /** 높이 */
  height?: number | string;
  /** 클래스명 */
  className?: string;
  /** 스크립트 허용 여부 */
  allowScripts?: boolean;
  /** 에러 콜백 */
  onError?: (error: string) => void;
  /** 로드 완료 콜백 */
  onLoad?: () => void;
}

// 뷰포트 크기 정의
const VIEWPORT_SIZES = {
  desktop: { width: '100%', maxWidth: 1200 },
  tablet: { width: 768, maxWidth: 768 },
  mobile: { width: 375, maxWidth: 375 },
};

/**
 * Shadow DOM 기반 스타일 격리 컴포넌트
 * attachShadow({ mode: 'open' })을 사용하여 완전한 스타일 캡슐화 제공
 */
export function ScopedPreview({
  html,
  css = '',
  js = '',
  viewport = 'desktop',
  isDarkMode = false,
  height = 300,
  className = '',
  allowScripts = false,
  onError,
  onLoad,
}: ScopedPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shadowRootRef = useRef<ShadowRoot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [key, setKey] = useState(0);

  /**
   * Shadow DOM 초기화 및 콘텐츠 렌더링
   */
  const initShadowDOM = useCallback(() => {
    if (!containerRef.current) {
      setError('Container not found');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // 기존 Shadow Root가 있으면 재사용 (attachShadow는 한 번만 호출 가능)
      let shadow = shadowRootRef.current;

      if (!shadow) {
        // Shadow DOM 생성 (open 모드로 외부 접근 허용)
        shadow = containerRef.current.attachShadow({ mode: 'open' });
        shadowRootRef.current = shadow;
      }

      // 뷰포트 스타일 계산
      const vp = VIEWPORT_SIZES[viewport];
      const viewportWidth = typeof vp.width === 'number' ? `${vp.width}px` : vp.width;
      const viewportMaxWidth = `${vp.maxWidth}px`;

      // 기본 리셋 및 래퍼 스타일
      const baseStyles = `
        /* CSS Reset for Shadow DOM */
        :host {
          display: block;
          width: ${viewportWidth};
          max-width: ${viewportMaxWidth};
          margin: 0 auto;
          box-sizing: border-box;
        }

        *, *::before, *::after {
          box-sizing: border-box;
        }

        .scoped-preview-root {
          width: 100%;
          min-height: 100px;
          background: ${isDarkMode ? '#1a1a2e' : '#ffffff'};
          color: ${isDarkMode ? '#e2e8f0' : '#1e293b'};
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          font-size: 16px;
          line-height: 1.5;
          overflow: auto;
        }

        /* 기본 요소 스타일 리셋 */
        img {
          max-width: 100%;
          height: auto;
          display: block;
        }

        a {
          color: ${isDarkMode ? '#60a5fa' : '#2563eb'};
          text-decoration: none;
        }

        a:hover {
          text-decoration: underline;
        }

        button {
          cursor: pointer;
        }

        /* 스크롤바 스타일 (Webkit) */
        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        ::-webkit-scrollbar-track {
          background: ${isDarkMode ? '#2d2d44' : '#f1f5f9'};
        }

        ::-webkit-scrollbar-thumb {
          background: ${isDarkMode ? '#4a4a6a' : '#cbd5e1'};
          border-radius: 4px;
        }

        ::-webkit-scrollbar-thumb:hover {
          background: ${isDarkMode ? '#5a5a7a' : '#94a3b8'};
        }
      `;

      // Shadow DOM 콘텐츠 구성
      // 1. 기본 스타일
      // 2. 사용자 제공 CSS
      // 3. HTML 콘텐츠
      // 4. 선택적 JavaScript
      const styleContent = `${baseStyles}\n\n/* User Styles */\n${css}`;

      // HTML 생성
      const htmlContent = `
        <style>${styleContent}</style>
        <div class="scoped-preview-root">
          ${html}
        </div>
        ${allowScripts && js ? `<script>${sanitizeScript(js)}</script>` : ''}
      `;

      // Shadow DOM에 콘텐츠 삽입 (sanitize to prevent XSS)
      shadow.innerHTML = DOMPurify.sanitize(htmlContent, { WHOLE_DOCUMENT: false, ADD_TAGS: ['style'] });

      // JavaScript 실행 (허용된 경우)
      if (allowScripts && js) {
        executeScriptInShadow(shadow, js);
      }

      setLoading(false);
      onLoad?.();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Shadow DOM initialization failed';
      setError(errorMsg);
      setLoading(false);
      onError?.(errorMsg);
    }
  }, [html, css, js, viewport, isDarkMode, allowScripts, onError, onLoad]);

  /**
   * Shadow DOM 내에서 스크립트 안전하게 실행
   */
  const executeScriptInShadow = (shadow: ShadowRoot, script: string) => {
    try {
      // 새 script 요소 생성하여 실행
      const scriptElement = document.createElement('script');
      scriptElement.textContent = sanitizeScript(script);
      shadow.appendChild(scriptElement);
    } catch (err) {
      systemLogger.warn('[ScopedPreview] Script execution failed:', err);
    }
  };

  /**
   * 스크립트 기본 보안 처리
   */
  const sanitizeScript = (script: string): string => {
    // 위험한 패턴 제거
    return script
      .replace(/eval\s*\(/g, '/* eval blocked */(')
      .replace(/Function\s*\(/g, '/* Function blocked */(')
      .replace(/document\.cookie/g, '/* cookie access blocked */')
      .replace(/localStorage/g, '/* localStorage blocked */')
      .replace(/sessionStorage/g, '/* sessionStorage blocked */');
  };

  // 콘텐츠 변경 시 Shadow DOM 업데이트
  useEffect(() => {
    initShadowDOM();
  }, [initShadowDOM, key]);

  // 새로고침 핸들러
  const handleRefresh = () => {
    setKey(prev => prev + 1);
  };

  // 높이 스타일 계산
  const heightStyle = typeof height === 'number' ? `${height}px` : height;

  if (error) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-red-900/20 rounded-lg ${className}`}
        style={{ height: heightStyle }}
      >
        <AlertCircle className="w-6 h-6 text-red-400 mb-2" />
        <span className="text-sm text-red-400 mb-2">{error}</span>
        <button
          onClick={handleRefresh}
          className="px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-sm text-white"
        >
          다시 시도
        </button>
      </div>
    );
  }

  return (
    <div
      className={`relative bg-white rounded-lg overflow-hidden ${className}`}
      style={{ height: heightStyle }}
    >
      {/* 로딩 오버레이 */}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/50 z-10">
          <RefreshCw className="w-6 h-6 animate-spin text-purple-400" />
        </div>
      )}

      {/* Shadow DOM 컨테이너 */}
      <div
        ref={containerRef}
        className="w-full h-full overflow-auto"
        data-testid="scoped-preview-container"
      />
    </div>
  );
}

export default ScopedPreview;
