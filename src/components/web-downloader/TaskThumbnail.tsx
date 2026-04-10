/**
 * Task Thumbnail Component
 *
 * 다운로드 작업의 썸네일 표시 및 생성
 */

import React, { useState, useEffect, useCallback } from 'react';
import DOMPurify from 'dompurify';
import { Globe, Loader2, RefreshCw, ImageOff } from 'lucide-react';

import { systemLogger } from '@/lib/logger';
interface TaskThumbnailProps {
  taskId: string;
  thumbnail?: string;
  url: string;
  status: string;
  filesExist?: boolean; // 파일 존재 여부 (false면 썸네일 생성 안함)
  onThumbnailGenerated?: (thumbnail: string) => void;
  className?: string;
  size?: 'small' | 'medium' | 'large';
}

const SIZE_CONFIG = {
  small: { width: 120, height: 75 },
  medium: { width: 180, height: 112 },
  large: { width: 240, height: 150 },
};

export function TaskThumbnail({
  taskId,
  thumbnail,
  url,
  status,
  filesExist = true, // 기본값 true (이전 버전 호환성)
  onThumbnailGenerated,
  className = '',
  size = 'medium',
}: TaskThumbnailProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localThumbnail, setLocalThumbnail] = useState<string | null>(thumbnail || null);

  const { width, height } = SIZE_CONFIG[size];

  // 썸네일 로드 (비교 스크린샷 사용)
  const generateThumbnail = useCallback(async () => {
    if (status !== 'completed') return;
    if (isGenerating) return;
    if (filesExist === false) {
      setError('파일이 삭제됨');
      return;
    }

    systemLogger.info('[TaskThumbnail] Loading screenshot thumbnail for', taskId);
    setIsGenerating(true);
    setError(null);

    try {
      // 서버에서 비교 스크린샷 가져오기
      systemLogger.info('[TaskThumbnail] Fetching comparison screenshot...');
      const response = await fetch(`/api/downloader/tasks/${taskId}/screenshot`);
      if (!response.ok) {
        throw new Error('No comparison screenshot available');
      }

      const data = await response.json();
      if (!data.screenshot) {
        throw new Error('Screenshot data is empty');
      }

      systemLogger.info('[TaskThumbnail] Screenshot loaded, length:', data.screenshot.length);

      // 서버에 썸네일로 저장
      systemLogger.info('[TaskThumbnail] Saving as thumbnail...');
      await fetch(`/api/downloader/tasks/${taskId}/thumbnail`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thumbnail: data.screenshot }),
      });

      systemLogger.info('[TaskThumbnail] Thumbnail saved successfully');
      setLocalThumbnail(data.screenshot);
      onThumbnailGenerated?.(data.screenshot);
    } catch (err) {
      systemLogger.error('[TaskThumbnail] Screenshot thumbnail loading failed:', err);
      setError(err instanceof Error ? err.message : 'No screenshot');
    } finally {
      setIsGenerating(false);
    }
  }, [taskId, status, onThumbnailGenerated, isGenerating, filesExist]);

  // 완료된 작업에 대해 자동으로 썸네일 생성
  useEffect(() => {
    // 파일이 없으면 자동 생성 안 함
    if (filesExist === false) {
      setError('파일 없음');
      return;
    }
    if (status === 'completed' && !localThumbnail && !isGenerating) {
      const timer = setTimeout(() => {
        generateThumbnail();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [status, localThumbnail, isGenerating, generateThumbnail, taskId, filesExist]);

  // thumbnail prop이 변경되면 업데이트 (undefined로 변경 시 재생성 트리거)
  useEffect(() => {
    // thumbnail이 명시적으로 undefined/null이 되면 localThumbnail도 초기화
    // 이렇게 하면 자동 생성 useEffect가 트리거됨
    if (thumbnail === undefined || thumbnail === null) {
      setLocalThumbnail(null);
    } else if (thumbnail) {
      setLocalThumbnail(thumbnail);
    }
  }, [thumbnail, taskId]);

  // 플레이스홀더 렌더링
  const renderPlaceholder = () => {
    const hostname = (() => {
      try {
        return new URL(url).hostname;
      } catch {
        return url.substring(0, 30);
      }
    })();

    return (
      <div
        className={`flex flex-col items-center justify-center bg-card border border-border rounded-lg ${className}`}
        style={{ width, height }}
      >
        {isGenerating ? (
          <>
            <Loader2 className="w-6 h-6 text-blue-400 animate-spin mb-1" />
            <span className="text-[10px] text-gray-400">생성 중...</span>
          </>
        ) : error ? (
          <>
            <ImageOff className="w-6 h-6 text-gray-500 mb-1" />
            <span className="text-[10px] text-gray-500 text-center px-2">{hostname}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                generateThumbnail();
              }}
              className="mt-1 p-1 hover:bg-gray-700 rounded"
              title="다시 시도"
            >
              <RefreshCw className="w-3 h-3 text-gray-400" />
            </button>
          </>
        ) : status === 'completed' ? (
          <>
            <Globe className="w-6 h-6 text-gray-500 mb-1" />
            <span className="text-[10px] text-gray-500 text-center px-2">{hostname}</span>
          </>
        ) : (
          <>
            <Globe className="w-6 h-6 text-gray-500 mb-1 animate-pulse" />
            <span className="text-[10px] text-gray-500">{status}</span>
          </>
        )}
      </div>
    );
  };

  if (!localThumbnail) {
    return renderPlaceholder();
  }

  return (
    <div className={`relative group ${className}`} style={{ width, height }}>
      <img
        src={localThumbnail}
        alt="Page preview"
        className="w-full h-full object-cover rounded-lg border border-border"
      />
      {/* 호버 시 새로고침 버튼 */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          generateThumbnail();
        }}
        className="absolute top-1 right-1 p-1 bg-card/80 rounded opacity-0 group-hover:opacity-100 transition-opacity"
        title="썸네일 새로고침"
      >
        <RefreshCw className={`w-3 h-3 text-gray-300 ${isGenerating ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
}

/**
 * HTML 문자열에서 썸네일 캡처 (hidden container + html2canvas)
 * - iframe 대신 hidden container 사용으로 안정성 향상
 * - 모든 이미지 로드 완료 후 캡처
 */
async function captureHtmlThumbnail(html: string, width: number, height: number): Promise<string> {
  // eslint-disable-next-line no-async-promise-executor
  return new Promise(async (resolve, reject) => {
    // hidden container 생성
    const containerId = `thumbnail-container-${Date.now()}`;
    const container = document.createElement('div');
    container.id = containerId;
    container.style.cssText = `
      position: fixed;
      left: -9999px;
      top: 0;
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: white;
      z-index: -9999;
    `;

    const cleanup = () => {
      if (container.parentNode) {
        document.body.removeChild(container);
      }
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Thumbnail generation timeout'));
    }, 15000);

    try {
      // HTML에서 style과 body 추출
      const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

      const styleContent = styleMatch ? styleMatch.join('\n') : '';
      const bodyContent = bodyMatch ? bodyMatch[1] : html;

      // container에 스타일과 콘텐츠 추가
      const styleEl = document.createElement('style');
      styleEl.textContent = `
        #${containerId} * { box-sizing: border-box; }
        #${containerId} { font-family: system-ui, -apple-system, sans-serif; }
      `;

      // 원본 스타일 파싱 및 적용
      const extractedStyles = styleContent
        .replace(/<\/?style[^>]*>/gi, '')
        .replace(/body\s*\{/g, `#${containerId} {`)
        .replace(/:root\s*\{/g, `#${containerId} {`);

      const originalStyleEl = document.createElement('style');
      originalStyleEl.textContent = extractedStyles;

      // 콘텐츠 래퍼
      const wrapper = document.createElement('div');
      wrapper.style.cssText = `
        width: ${width}px;
        height: ${height}px;
        overflow: hidden;
        transform-origin: top left;
        transform: scale(1);
      `;
      wrapper.innerHTML = DOMPurify.sanitize(bodyContent);

      // DOM에 추가
      document.body.appendChild(container);
      container.appendChild(styleEl);
      container.appendChild(originalStyleEl);
      container.appendChild(wrapper);

      // 이미지 로드 대기 (최대 5초)
      const images = container.querySelectorAll('img');
      systemLogger.info(`[TaskThumbnail] Waiting for ${images.length} images to load...`);

      if (images.length > 0) {
        const imageLoadPromises = Array.from(images).map((img) => {
          return new Promise<void>((resolveImg) => {
            if (img.complete && img.naturalWidth > 0) {
              resolveImg();
            } else {
              const imgTimeout = setTimeout(() => resolveImg(), 3000); // 개별 이미지 최대 3초
              img.onload = () => {
                clearTimeout(imgTimeout);
                resolveImg();
              };
              img.onerror = () => {
                clearTimeout(imgTimeout);
                resolveImg(); // 에러 시에도 계속 진행
              };
            }
          });
        });

        // 모든 이미지 로드 대기 (또는 전체 5초 타임아웃)
        await Promise.race([
          Promise.all(imageLoadPromises),
          new Promise((r) => setTimeout(r, 5000)),
        ]);

        systemLogger.info('[TaskThumbnail] Images loaded, capturing...');
      }

      // 추가 렌더링 대기 (폰트, CSS 애니메이션 등)
      await new Promise((r) => setTimeout(r, 500));

      // html2canvas로 캡처
      const html2canvas = await import('html2canvas').then((m) => m.default);

      const canvas = await html2canvas(container, {
        width,
        height,
        scale: 0.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      clearTimeout(timeout);
      cleanup();
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    } catch (error) {
      systemLogger.error('[TaskThumbnail] Capture error:', error);
      clearTimeout(timeout);
      cleanup();

      // Fallback: 단순 플레이스홀더 생성
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#f3f4f6';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#9ca3af';
          ctx.font = '14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Preview', width / 2, height / 2);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        } else {
          reject(error);
        }
      } catch {
        reject(error);
      }
    }
  });
}

export default TaskThumbnail;
