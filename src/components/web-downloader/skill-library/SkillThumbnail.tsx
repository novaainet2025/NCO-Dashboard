/**
 * Skill Thumbnail Component
 *
 * 추출된 스킬의 시각적 썸네일 생성 및 표시
 * - style: CSS 스타일 미리보기
 * - animation: 애니메이션 미리보기
 * - component: 컴포넌트 미리보기
 * - layout: 레이아웃 미리보기
 */

import React, { useState, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { Palette, Sparkles, LayoutGrid, Layers, Loader2, Code } from 'lucide-react';

import { systemLogger } from '@/lib/logger';
export interface ExtractedSkill {
  id: string;
  name: string;
  type: 'style' | 'animation' | 'component' | 'layout';
  description: string;
  css?: string;
  html?: string;
  preview?: string;
  tags: string[];
}

interface SkillThumbnailProps {
  skill: ExtractedSkill;
  size?: 'small' | 'medium' | 'large';
  className?: string;
  onClick?: () => void;
  showType?: boolean;
}

const SIZE_CONFIG = {
  small: { width: 60, height: 60 },
  medium: { width: 80, height: 80 },
  large: { width: 120, height: 120 },
};

const TYPE_CONFIG = {
  style: {
    icon: Palette,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/20',
    borderColor: 'border-blue-500/30',
    gradient: 'from-blue-600 to-blue-800',
  },
  animation: {
    icon: Sparkles,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/20',
    borderColor: 'border-purple-500/30',
    gradient: 'from-purple-600 to-purple-800',
  },
  component: {
    icon: Layers,
    color: 'text-green-400',
    bgColor: 'bg-green-500/20',
    borderColor: 'border-green-500/30',
    gradient: 'from-green-600 to-green-800',
  },
  layout: {
    icon: LayoutGrid,
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/20',
    borderColor: 'border-orange-500/30',
    gradient: 'from-orange-600 to-orange-800',
  },
};

export function SkillThumbnail({
  skill,
  size = 'medium',
  className = '',
  onClick,
  showType = true,
}: SkillThumbnailProps) {
  const [thumbnail, setThumbnail] = useState<string | null>(skill.preview || null);
  const [isGenerating, setIsGenerating] = useState(false);

  const { width, height } = SIZE_CONFIG[size];
  const typeConfig = TYPE_CONFIG[skill.type];
  const IconComponent = typeConfig.icon;

  // 스킬에서 썸네일 생성
  useEffect(() => {
    if (thumbnail) return;
    if (!skill.html && !skill.css) return;

    const generateThumbnail = async () => {
      setIsGenerating(true);
      try {
        const previewHtml = generateSkillPreviewHtml(skill, width * 2, height * 2);
        const dataUrl = await captureSkillThumbnail(previewHtml, width * 2, height * 2);
        setThumbnail(dataUrl);
      } catch (error) {
        systemLogger.error('Failed to generate skill thumbnail:', error);
      } finally {
        setIsGenerating(false);
      }
    };

    generateThumbnail();
  }, [skill, thumbnail, width, height]);

  if (isGenerating) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border ${typeConfig.borderColor} ${typeConfig.bgColor} ${className}`}
        style={{ width, height }}
      >
        <Loader2 className={`w-5 h-5 ${typeConfig.color} animate-spin`} />
      </div>
    );
  }

  // 썸네일 이미지가 있는 경우
  if (thumbnail) {
    return (
      <div
        className={`relative group rounded-lg border ${typeConfig.borderColor} overflow-hidden cursor-pointer ${className}`}
        style={{ width, height }}
        onClick={onClick}
      >
        <img src={thumbnail} alt={skill.name} className="w-full h-full object-cover" />
        {/* 타입 배지 */}
        {showType && (
          <div className={`absolute top-1 right-1 p-1 rounded ${typeConfig.bgColor}`}>
            <IconComponent className={`w-3 h-3 ${typeConfig.color}`} />
          </div>
        )}
        {/* 호버 오버레이 */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Code className="w-4 h-4 text-white" />
        </div>
      </div>
    );
  }

  // 썸네일 없음 - 타입 기반 플레이스홀더
  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-lg border ${typeConfig.borderColor} bg-gradient-to-br ${typeConfig.gradient} cursor-pointer ${className}`}
      style={{ width, height }}
      onClick={onClick}
    >
      <IconComponent className="w-6 h-6 text-white/80 mb-1" />
      {size !== 'small' && (
        <span className="text-[8px] text-white/60 uppercase tracking-wider">{skill.type}</span>
      )}
    </div>
  );
}

/**
 * 스킬 타입별 미리보기 HTML 생성
 */
function generateSkillPreviewHtml(skill: ExtractedSkill, width: number, height: number): string {
  const typeConfig = TYPE_CONFIG[skill.type];

  // 타입별 샘플 콘텐츠
  let sampleContent = '';

  switch (skill.type) {
    case 'style':
      // 스타일은 간단한 박스로 표시
      sampleContent = `
        <div class="sample-box" style="
          width: 80px; height: 80px;
          background: linear-gradient(135deg, #3b82f6, #8b5cf6);
          border-radius: 12px;
          display: flex; align-items: center; justify-content: center;
          color: white; font-weight: bold;
        ">
          Style
        </div>
      `;
      break;

    case 'animation':
      // 애니메이션은 움직이는 요소로 표시
      sampleContent = `
        <div class="sample-box" style="
          width: 60px; height: 60px;
          background: linear-gradient(135deg, #8b5cf6, #ec4899);
          border-radius: 50%;
          animation: pulse 1.5s ease-in-out infinite;
        ">
        </div>
        <style>
          @keyframes pulse {
            0%, 100% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.1); opacity: 0.8; }
          }
        </style>
      `;
      break;

    case 'component':
      // 컴포넌트는 실제 HTML 사용 또는 카드 표시
      sampleContent =
        skill.html ||
        `
        <div style="
          padding: 12px;
          background: #1f2937;
          border: 1px solid #374151;
          border-radius: 8px;
          color: white;
          font-size: 12px;
        ">
          <div style="font-weight: bold; margin-bottom: 4px;">Component</div>
          <div style="color: #9ca3af; font-size: 10px;">${skill.name}</div>
        </div>
      `;
      break;

    case 'layout':
      // 레이아웃은 그리드 패턴으로 표시
      sampleContent = `
        <div style="
          display: grid;
          grid-template-columns: 1fr 2fr;
          grid-template-rows: auto 1fr auto;
          gap: 4px;
          width: 100px;
          height: 80px;
        ">
          <div style="grid-column: 1 / -1; background: #f97316; border-radius: 4px;"></div>
          <div style="background: #fb923c; border-radius: 4px;"></div>
          <div style="background: #fdba74; border-radius: 4px;"></div>
          <div style="grid-column: 1 / -1; background: #f97316; border-radius: 4px; height: 16px;"></div>
        </div>
      `;
      break;
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          width: ${width}px;
          height: ${height}px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #111827;
          font-family: system-ui, -apple-system, sans-serif;
        }
        ${skill.css || ''}
      </style>
    </head>
    <body>
      ${sampleContent}
    </body>
    </html>
  `;
}

/**
 * HTML을 렌더링하여 썸네일 캡처
 * - iframe 대신 hidden container 사용으로 안정성 향상
 * - Shadow DOM 사용으로 스타일 격리
 */
async function captureSkillThumbnail(html: string, width: number, height: number): Promise<string> {
  // eslint-disable-next-line no-async-promise-executor
  return new Promise(async (resolve, reject) => {
    // Create hidden container
    const container = document.createElement('div');
    container.id = `skill-thumbnail-${Date.now()}`;
    container.style.cssText = `
      position: fixed;
      left: -9999px;
      top: 0;
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: #111827;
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
    }, 5000);

    try {
      // Extract style and body content from HTML
      const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);

      const styleContent = styleMatch ? styleMatch[1] : '';
      const bodyContent = bodyMatch ? bodyMatch[1] : html;

      // Create style element
      const styleEl = document.createElement('style');
      styleEl.textContent = `
        #${container.id} * { margin: 0; padding: 0; box-sizing: border-box; }
        #${container.id} {
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: system-ui, -apple-system, sans-serif;
        }
        ${styleContent.replace(/body/g, `#${container.id}`)}
      `;

      // Add content wrapper
      const wrapper = document.createElement('div');
      wrapper.style.cssText = `
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      `;
      wrapper.innerHTML = DOMPurify.sanitize(bodyContent);

      // Append to document
      document.body.appendChild(container);
      container.appendChild(styleEl);
      container.appendChild(wrapper);

      // Wait for content to render
      await new Promise((r) => setTimeout(r, 150));

      // Wait for any images to load
      const images = container.querySelectorAll('img');
      if (images.length > 0) {
        await Promise.all(
          Array.from(images).map(
            (img) =>
              new Promise((r) => {
                if (img.complete) r(true);
                else {
                  img.onload = () => r(true);
                  img.onerror = () => r(false);
                }
              })
          )
        );
      }

      // Capture with html2canvas
      const html2canvas = await import('html2canvas').then((m) => m.default);

      const canvas = await html2canvas(container, {
        width,
        height,
        scale: 0.5,
        backgroundColor: '#111827',
        logging: false,
        useCORS: true,
        allowTaint: true,
      });

      clearTimeout(timeout);
      cleanup();
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    } catch (error) {
      systemLogger.error('Skill thumbnail capture error:', error);
      clearTimeout(timeout);
      cleanup();

      // Fallback: Create a simple canvas thumbnail
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Draw fallback background
          ctx.fillStyle = '#111827';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#374151';
          ctx.fillRect(width * 0.2, height * 0.2, width * 0.6, height * 0.6);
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

export default SkillThumbnail;
