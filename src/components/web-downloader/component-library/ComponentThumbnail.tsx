/**
 * Component Thumbnail
 *
 * 컴포넌트의 HTML을 미리보기 썸네일로 표시
 */

import React, { useState, useEffect, useRef } from 'react';
import { Code, Loader2, RefreshCw } from 'lucide-react';
import type { StoredComponent } from '@/types/component-system';

import { systemLogger } from '@/lib/logger';
interface ComponentThumbnailProps {
  component: StoredComponent;
  size?: 'small' | 'medium' | 'large';
  className?: string;
  onClick?: () => void;
}

const SIZE_CONFIG = {
  small: { width: 80, height: 60 },
  medium: { width: 120, height: 90 },
  large: { width: 160, height: 120 },
};

export function ComponentThumbnail({
  component,
  size = 'small',
  className = '',
  onClick,
}: ComponentThumbnailProps) {
  const [thumbnail, setThumbnail] = useState<string | null>(component.preview || null);
  const [isGenerating, setIsGenerating] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { width, height } = SIZE_CONFIG[size];

  // 컴포넌트 HTML에서 썸네일 생성
  useEffect(() => {
    if (thumbnail || !component.code?.tsx) return;

    const generateThumbnail = async () => {
      setIsGenerating(true);
      try {
        // TSX에서 HTML 부분 추출
        const htmlMatch = component.code.tsx.match(/return\s*\(([\s\S]*)\);/);
        const jsxContent = htmlMatch ? htmlMatch[1] : '';

        // 간단한 JSX to HTML 변환
        const htmlContent = jsxContent
          .replace(/className=/g, 'class=')
          .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
          .replace(/\{children\}/g, '')
          .replace(/\{`\$\{className[^`]*`\}/g, '"component-wrapper"')
          .replace(/style=\{([^}]+)\}/g, (_, style) => {
            try {
              const obj = JSON.parse(style.replace(/'/g, '"'));
              const styleStr = Object.entries(obj)
                .map(([k, v]) => `${k.replace(/([A-Z])/g, '-$1').toLowerCase()}: ${v}`)
                .join('; ');
              return `style="${styleStr}"`;
            } catch {
              return '';
            }
          });

        // 스타일 포함 HTML 생성
        const fullHtml = `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              * { margin: 0; padding: 0; box-sizing: border-box; }
              body {
                font-family: system-ui, -apple-system, sans-serif;
                background: #f3f4f6;
                padding: 8px;
              }
              ${component.code.styles || ''}
            </style>
          </head>
          <body>${htmlContent}</body>
          </html>
        `;

        // iframe으로 렌더링하여 캡처
        const dataUrl = await captureIframeThumbnail(fullHtml, width * 2, height * 2);
        setThumbnail(dataUrl);

        // 서버에 저장
        await fetch('/api/components/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: component.id,
            updates: { preview: dataUrl },
          }),
        });
      } catch (error) {
        systemLogger.error('Failed to generate component thumbnail:', error);
      } finally {
        setIsGenerating(false);
      }
    };

    generateThumbnail();
  }, [component, thumbnail, width, height]);

  if (isGenerating) {
    return (
      <div
        className={`flex items-center justify-center bg-gray-700 rounded border border-border ${className}`}
        style={{ width, height }}
      >
        <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
      </div>
    );
  }

  if (!thumbnail) {
    return (
      <div
        className={`flex items-center justify-center bg-gray-700 rounded border border-border ${className}`}
        style={{ width, height }}
        onClick={onClick}
      >
        <Code className="w-4 h-4 text-gray-500" />
      </div>
    );
  }

  return (
    <div
      className={`relative group rounded border border-border overflow-hidden cursor-pointer ${className}`}
      style={{ width, height }}
      onClick={onClick}
    >
      <img
        src={thumbnail}
        alt={component.name}
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        <Code className="w-4 h-4 text-white" />
      </div>
    </div>
  );
}

/**
 * iframe으로 HTML을 렌더링하여 썸네일 캡처
 */
async function captureIframeThumbnail(
  html: string,
  width: number,
  height: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe');
    iframe.style.cssText = `
      position: fixed;
      left: -9999px;
      top: 0;
      width: ${width}px;
      height: ${height}px;
      border: none;
    `;

    const cleanup = () => {
      if (iframe.parentNode) {
        document.body.removeChild(iframe);
      }
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Timeout'));
    }, 5000);

    iframe.onload = async () => {
      try {
        await new Promise((r) => setTimeout(r, 300));

        const html2canvas = await import('html2canvas').then((m) => m.default);
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;

        if (!iframeDoc?.body) {
          throw new Error('Cannot access iframe');
        }

        const canvas = await html2canvas(iframeDoc.body, {
          width,
          height,
          scale: 0.5,
          backgroundColor: '#f3f4f6',
          logging: false,
        });

        clearTimeout(timeout);
        cleanup();
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      } catch (error) {
        clearTimeout(timeout);
        cleanup();
        reject(error);
      }
    };

    iframe.onerror = () => {
      clearTimeout(timeout);
      cleanup();
      reject(new Error('Failed to load iframe'));
    };

    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (iframeDoc) {
      iframeDoc.open();
      iframeDoc.write(html);
      iframeDoc.close();
    } else {
      clearTimeout(timeout);
      cleanup();
      reject(new Error('Cannot access iframe document'));
    }
  });
}

export default ComponentThumbnail;
