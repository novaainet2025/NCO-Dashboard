/**
 * NCO Web Downloader - Skill Library UI
 *
 * 추출된 스킬 (스타일, 애니메이션, 레이아웃, UI 패턴) 표시
 * - 카테고리별 그룹화 (컬러, 타이포그래피, 스페이싱, 애니메이션 등)
 * - 코드 프리뷰 및 복사
 * - 반응형 브레이크포인트 표시
 * - 변형(Variants) 표시
 * - 검색 및 필터
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Palette,
  Type,
  Box,
  Layout,
  Layers,
  Sparkles,
  ExternalLink,
  Copy,
  Check,
  Search,
  Filter,
  ChevronDown,
  ChevronRight,
  Monitor,
  Tablet,
  Smartphone,
  Zap,
  Grid3x3,
  Square,
  RefreshCw,
  X,
  Eye,
  Code as CodeIcon,
  Settings,
  CircleDot,
  AlignLeft,
  Move,
  FileText,
  Maximize,
} from 'lucide-react';
import IsolatedPreview from './IsolatedPreview';
import { usePreviewSync } from '@/hooks/usePreviewSync';
// Types from skill-extractor
import {
  isSkillCategory,
} from '../../lib/web-downloader/skill-extractor/types';
import type {
  ExtractedSkill,
  ExtractionResult,
  SkillCategory,
} from '../../lib/web-downloader/skill-extractor/types';

// Types from advanced-extractor
import type {
  ResponsiveBreakpoint,
  StateStyle,
  ComponentVariant,
  EnhancedComponentData,
} from '../../lib/web-downloader/advanced-extractor';

import { systemLogger } from '@/lib/logger';
interface SkillLibraryProps {
  taskId: string;
  file?: string;
  onClose?: () => void;
  onSkillSelect?: (skill: ExtractedSkill) => void;
}

type SkillWithPreview = ExtractedSkill & {
  previewHtmlSynthetic?: boolean;
  previewSelector?: {
    type: 'class' | 'id';
    name: string;
  };
};

interface ExtractedData extends ExtractionResult {
  enhanced?: {
    responsiveBreakpoints: ResponsiveBreakpoint[];
    stateStyles: StateStyle[];
    variants: ComponentVariant[];
  };
}

// Category icons mapping
const categoryIcons: Record<string, React.ReactNode> = {
  'color-palette': <Palette className="w-4 h-4" />,
  typography: <Type className="w-4 h-4" />,
  spacing: <Box className="w-4 h-4" />,
  shadow: <Layers className="w-4 h-4" />,
  border: <Square className="w-4 h-4" />,
  entrance: <Sparkles className="w-4 h-4" />,
  exit: <Sparkles className="w-4 h-4" />,
  attention: <Zap className="w-4 h-4" />,
  transition: <Move className="w-4 h-4" />,
  keyframes: <Sparkles className="w-4 h-4" />,
  flexbox: <AlignLeft className="w-4 h-4" />,
  grid: <Grid3x3 className="w-4 h-4" />,
  container: <Maximize className="w-4 h-4" />,
  button: <CircleDot className="w-4 h-4" />,
  input: <AlignLeft className="w-4 h-4" />,
  card: <Square className="w-4 h-4" />,
  navigation: <Layout className="w-4 h-4" />,
  hero: <Maximize className="w-4 h-4" />,
  form: <AlignLeft className="w-4 h-4" />,
  footer: <Layout className="w-4 h-4" />,
  alert: <Zap className="w-4 h-4" />,
};

export function SkillLibrary({ taskId, file = 'index.html', onClose, onSkillSelect }: SkillLibraryProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ExtractedData | null>(null);
  const [taskSourceUrl, setTaskSourceUrl] = useState<string | null>(null);
  const [isReextracting, setIsReextracting] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Expanded groups
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['color-palette', 'typography', 'entrance']));

  // Detail view
  const [selectedSkill, setSelectedSkill] = useState<SkillWithPreview | null>(null);

  // Copy state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Preview viewport
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // View mode: 'preview' or 'code'
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');

  // P2-4: 실시간 프리뷰 동기화 훅 사용
  const {
    previewHtml: syncedPreviewHtml,
    previewCss: syncedPreviewCss,
    previewJs: syncedPreviewJs,
    isPending: isPreviewSyncing,
    hasChanged: previewHasChanged,
    forceUpdate: forcePreviewUpdate,
  } = usePreviewSync(selectedSkill, {
    debounceMs: 300,
    useRAF: true,
  });

  const deriveSelectorFromHtml = useCallback((htmlSnippet?: string): string | undefined => {
    if (!htmlSnippet) return undefined;
    const tagMatch = htmlSnippet.match(/<([a-zA-Z0-9-]+)/);
    const classMatch = htmlSnippet.match(/class=["']([^"']+)["']/);
    const idMatch = htmlSnippet.match(/id=["']([^"']+)["']/);
    if (idMatch && idMatch[1]) {
      return `#${idMatch[1].split(' ')[0]}`;
    }
    if (classMatch && classMatch[1]) {
      const className = classMatch[1].split(/\s+/)[0];
      if (className) {
        return `.${className}`;
      }
    }
    if (tagMatch && tagMatch[1]) {
      return tagMatch[1];
    }
    return undefined;
  }, []);

  /**
   * P0-1: 셀렉터 검증 완화
   * 기존의 엄격한 검증을 완화하여 더 많은 유효 셀렉터 허용
   */
  const isValidPreviewSelector = useCallback((selector?: string): boolean => {
    if (!selector) return false;
    const trimmed = selector.trim();
    // 빈 문자열 거부
    if (!trimmed) return false;
    // 특수문자만으로 구성된 경우 거부
    if (/^[^a-zA-Z0-9]+$/.test(trimmed)) return false;
    // 색상값 오인 방지 (순수 hex 컬러)
    if (/^#([0-9a-fA-F]{3,8})$/.test(trimmed)) return false;
    // 기본 허용: 알파벳/숫자로 시작하는 대부분의 셀렉터
    return true;
  }, []);

  const extractPreviewSelectorFromCss = useCallback((cssText: string): SkillWithPreview['previewSelector'] => {
    if (!cssText) return undefined;
    const selectorRegex = /(^|[}\n\r])\s*([.#][a-zA-Z][\w-]*)\s*[,{\s]/g;
    let match = selectorRegex.exec(cssText);
    if (match?.[2]?.startsWith('.')) return { type: 'class', name: match[2].slice(1) };
    if (match?.[2]?.startsWith('#')) return { type: 'id', name: match[2].slice(1) };
    while ((match = selectorRegex.exec(cssText))) {
      if (match[2]?.startsWith('.')) return { type: 'class', name: match[2].slice(1) };
      if (match[2]?.startsWith('#')) return { type: 'id', name: match[2].slice(1) };
    }
    return undefined;
  }, []);

  const extractCssVariables = useCallback((cssText: string): Array<{ name: string; value: string }> => {
    if (!cssText) return [];
    // Enhanced regex to handle various spacing and potential missing semicolons
    const matches = cssText.matchAll(/--([\w-]+)\s*:\s*([^;\}]+)/g);
    const vars: Array<{ name: string; value: string }> = [];
    for (const match of matches) {
      if (vars.length >= 8) break;
      const name = match[1];
      const value = match[2].trim();
      // Only add if not already present (avoid duplicates)
      if (!vars.some(v => v.name === name)) {
        vars.push({ name, value });
      }
    }
    return vars;
  }, []);

  const detectPreviewKind = useCallback((skill: ExtractedSkill): string => {
    const category = skill.category || 'other';
    const cssText = skill.css || '';
    const hasFont =
      /font-(family|size|weight|style)|line-height|letter-spacing/i.test(cssText);
    const hasSpacing = /margin|padding|gap|space-between|row-gap|column-gap/i.test(cssText);
    const hasColor = /color|background|gradient|fill|stroke/i.test(cssText);
    const hasAnimation = /@keyframes|animation\s*:|animation-name/i.test(cssText);
    const hasShadow = /box-shadow|text-shadow/i.test(cssText);
    const hasBorder = /border|outline|radius/i.test(cssText);
    const hasLayout = /display\s*:\s*(flex|grid)|align-|justify-|grid-template/i.test(cssText);

    if (skill.type === 'animation' || hasAnimation) return 'animation';
    if (['color-palette', 'gradient'].includes(category) || (hasColor && !hasFont && !hasSpacing)) {
      return 'color';
    }
    if (category === 'typography' || hasFont) return 'typography';
    if (category === 'spacing' || hasSpacing) return 'spacing';
    if (['grid', 'flexbox', 'layout', 'container', 'section'].includes(category) || hasLayout) {
      return 'layout';
    }
    if (['shadow', 'border'].includes(category) || hasShadow || hasBorder) return 'surface';
    if (['button', 'input', 'card', 'alert', 'badge', 'navigation', 'hero', 'form'].includes(category)) {
      return category;
    }
    return 'generic';
  }, []);

  const extractAnimationClasses = useCallback((cssText: string): string[] => {
    const matches = cssText.match(/\.animate-[a-zA-Z0-9-_]+/g) || [];
    return Array.from(new Set(matches.map(match => match.slice(1))));
  }, []);

  const hasStaggerContainer = useCallback((cssText: string): boolean =>
    /\.nco-stagger-container\b|\[data-stagger-container\]/.test(cssText), []);

  const buildPreviewHtml = (
    kind: string,
    cssText: string,
    selector?: SkillWithPreview['previewSelector']
  ): string => {
    const rootClass = [
      'skill-preview',
      `skill-preview--${kind}`,
      selector?.type === 'class' ? selector.name : '',
    ]
      .filter(Boolean)
      .join(' ');
    const rootId = selector?.type === 'id' ? `id="${selector.name}"` : '';
    const animationClasses = extractAnimationClasses(cssText);
    const staggerContainer = hasStaggerContainer(cssText);
    const defaultBoxes = [1, 2, 3].map((index) => (
      `<div class="skill-preview__box" style="border:1px solid #94a3b8;padding:10px; text-align: center;">Item ${index}</div>`
    )).join('');

    switch (kind) {
      case 'color': {
        const vars = extractCssVariables(cssText || '');
        const swatches = vars.length > 0
          ? vars.map(({ name }) => (
              `<div class="skill-preview__swatch" style="background:var(--${name}, #ccc); height: 50px; display: flex; align-items: center; justify-content: center; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); position: relative; overflow: hidden;">` +
              `<span class="skill-preview__label" style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.6); color: #fff; font-size: 10px; padding: 2px 4px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">--${name}</span></div>`
            )).join('')
          : (
              `<div class="skill-preview__error" style="grid-column: 1/-1; padding: 10px; text-align: center; color: #aaa; font-size: 12px;">` +
              `색상 변수를 찾을 수 없습니다.<br/>CSS: ${cssText ? cssText.slice(0, 30) + '...' : 'Empty'}` +
              `</div>`
            );
        return (
          `<div ${rootId} class="${rootClass}" style="display:flex;flex-direction:column;gap:10px;width:100%;">` +
          // P0-FIX: Color CSS Injection - ensure variables are defined in local scope if they are missing from global
          (cssText.includes(':root') || cssText.includes('html') ? '' : `<style>:root { ${cssText} }</style>`) +
          `<div class="skill-preview__title" style="font-weight: bold; font-size: 12px; color: #888;">Color Palette</div>` +
          `<div class="skill-preview__grid" style="display:grid;grid-template-columns:repeat(auto-fill, minmax(80px, 1fr));gap:8px;">${swatches}</div>` +
          `</div>`
        );
      }
      case 'typography':
        return (
          `<div ${rootId} class="${rootClass}" style="display:flex;flex-direction:column;gap:12px;padding:10px;background:var(--bg-color, transparent);">` +
          `<h1 style="margin:0;line-height:1.2;">Typography Heading 1</h1>` +
          `<h2 style="margin:0;line-height:1.3;">Subheading Style 2</h2>` +
          `<p style="margin:0;max-width:60ch;">The quick brown fox jumps over the lazy dog. 문장 샘플입니다. 줄 간격과 폰트 스타일을 확인하세요.</p>` +
          `<div style="font-size:0.875em;opacity:0.8;">Caption / Small text sample</div>` +
          `</div>`
        );
      case 'spacing':
        // P0-FIX: Dynamic Spacing Visualization
        const spacingVars = extractCssVariables(cssText || '');
        const spacingBlocks = spacingVars.length > 0 
          ? spacingVars.slice(0, 5).map(v => (
             `<div style="display:flex; align-items:center; gap:10px;">` +
             `  <div style="width:var(--${v.name}); height:20px; background:rgba(99, 102, 241, 0.5); border-radius:2px;"></div>` +
             `  <span style="font-size:10px; color:#888;">--${v.name}</span>` +
             `</div>`
            )).join('')
          : `<div class="skill-preview__box" style="border:1px dashed currentColor;padding:1em;opacity:0.7;">Spacing Block A (1em)</div>` +
            `<div class="skill-preview__box" style="border:1px dashed currentColor;padding:2em;opacity:0.7;">Spacing Block B (2em)</div>`;

        return (
          `<div ${rootId} class="${rootClass}" style="display:flex;flex-direction:column;gap:16px;border:1px solid rgba(128,128,128,0.2);padding:20px;border-radius:8px;">` +
          // Ensure variables are available if not in root
          (cssText.includes(':root') ? '' : `<style>:root { ${cssText} }</style>`) +
          spacingBlocks +
          `</div>`
        );
      case 'layout':
        return (
          `<div ${rootId} class="${rootClass}" style="width:100%;height:100%;min-height:150px;border:1px dashed rgba(128,128,128,0.3);padding:10px;">` +
          `  <div style="background:rgba(100,100,255,0.1);border:1px solid rgba(100,100,255,0.2);padding:10px;height:100%;">` +
          `    Layout Container Preview` +
          `    <div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;">` +
          `      <div style="flex:1;min-width:50px;height:50px;background:rgba(0,0,0,0.05);">1</div>` +
          `      <div style="flex:1;min-width:50px;height:50px;background:rgba(0,0,0,0.05);">2</div>` +
          `      <div style="flex:1;min-width:50px;height:50px;background:rgba(0,0,0,0.05);">3</div>` +
          `    </div>` +
          `  </div>` +
          `</div>`
        );
      case 'surface':
        return (
          `<div ${rootId} class="${rootClass}" style="display:flex; padding: 20px;">` +
          `<div class="skill-preview__card" style="padding:16px;border:1px solid #94a3b8;">Surface Preview</div>` +
          `</div>`
        );
      case 'animation': {
        const hasValidKeyframes = /@keyframes\s+[\w-]+\s*\{[^}]*(?:from|to|[\d.]+%)\s*\{/i.test(cssText);
        
        const keyframeNames = Array.from(cssText.matchAll(/@keyframes\s+([\w-]+)/g)).map(m => m[1]);
        let safeAnimationClass = '';
        
        if (keyframeNames.length > 0) {
           safeAnimationClass = `animate-preview-${Date.now()}`;
           cssText += ` .${safeAnimationClass} { animation: ${keyframeNames[0]} 2s infinite ease-in-out; }`;
           animationClasses.push(safeAnimationClass);
        } else if (!hasValidKeyframes) {
           safeAnimationClass = 'animate-pulse-fallback';
        }

        const animationBoxes = (animationClasses.length > 0 ? animationClasses : ['animate-preview'])
          .map((cls, index) => (
            `<div class="skill-preview__box ${cls}" style="border:1px dashed #94a3b8;padding:10px;height:50px;width:50px;display:flex;align-items:center;justify-content:center;${!hasValidKeyframes ? 'animation:pulse 2s infinite;' : ''}">Anim ${index + 1}</div>`
          )).join('');
        const staggerChildren = Array.from({ length: 5 }, (_, i) => `<div class="stagger-child" style="width:20px;height:20px;background:#888;border-radius:4px;${!hasValidKeyframes ? 'animation:pulse 2s infinite;animation-delay:' + (i * 0.1) + 's;' : ''}"></div>`).join('');
        const containerContent = staggerContainer ? staggerChildren : animationBoxes;
        const containerStart = staggerContainer
          ? `<div class="nco-stagger-container" data-stagger-container="true" style="display:flex;gap:8px;flex-wrap:wrap;border:1px solid #444;padding:10px;">`
          : `<div style="display:flex;gap:8px;flex-wrap:wrap;border:1px solid #444;padding:10px;">`;
        const fallbackKeyframes = !hasValidKeyframes ? `
          <style>
            @keyframes pulse {
              0%, 100% { opacity: 1; transform: scale(1); }
              50% { opacity: 0.7; transform: scale(0.95); }
            }
          </style>` : '';
        return (
          `<div ${rootId} class="${rootClass}">` +
          fallbackKeyframes +
          `${containerStart}${containerContent}</div>` +
          `<div class="element ${safeAnimationClass}" style="margin-top:10px;border:1px solid #94a3b8;padding:8px;${!hasValidKeyframes ? 'animation:pulse 1.5s infinite;' : ''}">Animation Target</div>` +
          `</div>`
        );
      }
      case 'button':
        return (
          `<div ${rootId} class="${rootClass}">` +
          `<button type="button">Primary Action</button>` +
          `</div>`
        );
      case 'input':
        return (
          `<div ${rootId} class="${rootClass}" style="display:flex;flex-direction:column;gap:6px;">` +
          `<label>Label</label>` +
          `<input type="text" placeholder="입력 예시" />` +
          `</div>`
        );
      case 'card':
        return (
          `<div ${rootId} class="${rootClass}" style="border:1px solid #444;padding:10px;border-radius:8px;">` +
          `<div class="skill-preview__card-title">Card Title</div>` +
          `<div class="skill-preview__card-body">카드 본문 샘플입니다.</div>` +
          `</div>`
        );
      case 'alert':
        return (
          `<div ${rootId} class="${rootClass}" style="border:1px solid #444;padding:10px;border-radius:8px;">` +
          `<strong>Alert</strong> 상태 메시지 샘플` +
          `</div>`
        );
      case 'badge':
        return (
          `<div ${rootId} class="${rootClass}">` +
          `<span class="skill-preview__badge" style="padding: 4px 8px; border-radius: 12px; background: #555;">Badge</span>` +
          `</div>`
        );
      default:
        return (
          `<div ${rootId} class="${rootClass}" style="display:flex;flex-direction:column;gap:8px;border:1px solid #444;padding:10px;">` +
          defaultBoxes +
          `</div>`
        );
    }
  };

  const ensurePreviewHtml = (skill: ExtractedSkill): SkillWithPreview => {
    // P0-FIX-1: Animation 타입은 반드시 합성 HTML 생성 (프리뷰 필수)
    if (skill.type === 'animation' && skill.css) {
      const selector = extractPreviewSelectorFromCss(skill.css);
      const html = buildPreviewHtml('animation', skill.css, selector);
      return { ...skill, html, previewHtmlSynthetic: true, previewSelector: selector };
    }

    // P0-FIX-1b: Style 타입도 HTML 없으면 합성
    if (skill.type === 'style' && skill.css && !skill.html?.trim()) {
      const selector = extractPreviewSelectorFromCss(skill.css);
      const kind = detectPreviewKind(skill);
      const html = buildPreviewHtml(kind, skill.css, selector);
      return { ...skill, html, previewHtmlSynthetic: true, previewSelector: selector };
    }

    // 원본 HTML이 있으면 합성 금지
    if (skill.html?.trim()) return skill;
    // CSS가 없으면 합성 불가
    if (!skill.css) return skill;

    // [FIX] sourceSelector가 유효하면 합성하지 않고 isolated 모드 유지
    if (isValidPreviewSelector(skill.sourceSelector)) return skill;

    const selector = extractPreviewSelectorFromCss(skill.css);
    const kind = detectPreviewKind(skill);
    const html = buildPreviewHtml(kind, skill.css || '', selector);

    return { ...skill, html, previewHtmlSynthetic: true, previewSelector: selector };
  };

  // Load skills
  useEffect(() => {
    loadSkills();
  }, [taskId, file]);

  useEffect(() => {
    if (!taskId) {
      setTaskSourceUrl(null);
      return;
    }

    const loadTaskSource = async () => {
      try {
        const response = await fetch(`/api/downloader/tasks/${taskId}`);
        const result = await response.json();
        setTaskSourceUrl(result?.task?.url || null);
      } catch {
        setTaskSourceUrl(null);
      }
    };

    loadTaskSource();
  }, [taskId]);

  const loadSkills = async () => {
    setLoading(true);
    setError(null);
    try {
      // taskId가 없으면 전체 스킬 목록 로드
      if (!taskId) {
        const allSkillsResponse = await fetch('/api/downloader/skills/list');
        const allSkillsResult = await allSkillsResponse.json();

        if (allSkillsResult.success && allSkillsResult.skills) {
          // P0-CRITICAL-2: ExtractedSkill 타입에 맞게 데이터 변환
          const convertedSkills = allSkillsResult.skills.map((s: any) => ({
            id: s.id || `skill-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: s.name || 'Unnamed Skill',
            type: s.type || 'style',
            // P0-CRITICAL-3: 유효한 카테고리 사용 ('ui-pattern' 제거)
            category: isSkillCategory(s.category) ? s.category : 'other',
            description: s.description || `${s.name || 'Skill'} extracted from web`,
            tags: Array.isArray(s.tags) ? s.tags : [],
            css: s.css || '',
            html: s.html || '',
            js: s.js || '',
            metadata: s.metadata || {
              complexity: s.complexity || 5,
              version: s.version || '1.0.0',
            },
            variants: Array.isArray(s.variants) ? s.variants : [],
            sourceSelector: s.sourceSelector || undefined,
            sourceUrl: s.sourceUrl || undefined,
            confidence: typeof s.confidence === 'number' ? s.confidence : 0.8,
            createdAt: typeof s.createdAt === 'number' ? s.createdAt : Date.now(),
          })).map((skill: ExtractedSkill) => ensurePreviewHtml(skill));

          setData({
            skills: convertedSkills,
            statistics: {
              totalSkills: convertedSkills.length,
              byType: {},
              byCategory: {},
            },
          });
        } else {
          // P1-1: API 에러와 빈 상태 구분
          if (allSkillsResult.error) {
            setError(`API Error: ${allSkillsResult.error}`);
          } else if (!allSkillsResult.skills || allSkillsResult.skills.length === 0) {
            // 스킬 없음 - 에러가 아닌 빈 상태
            setData({
              skills: [],
              statistics: { totalSkills: 0, byType: {}, byCategory: {} },
            });
          } else {
            setError('Unknown error loading skills');
          }
        }
        return;
      }

      // taskId가 있으면 해당 태스크의 스킬 추출 시도
      const response = await fetch(`/api/downloader/tasks/${taskId}/extract-all-skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file }),
      });
      const result = await response.json();

      if (result.success) {
        setData({
          ...result,
          skills: result.skills?.map((skill: ExtractedSkill) => ensurePreviewHtml(skill)) || [],
        });
      } else {
        setError(result.error || 'Failed to extract skills');
      }
    } catch (err) {
      setError('Failed to load skills');
      systemLogger.error('Load skills error:', err);
    } finally {
      setLoading(false);
    }
  };

  const reextractSkills = async () => {
    if (!taskId) return;
    setIsReextracting(true);
    setError(null);
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/extract-all-skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file }),
      });
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Re-extract failed');
      }
      await loadSkills();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-extract failed');
    } finally {
      setIsReextracting(false);
    }
  };

  const reextractAndRegisterSkills = async () => {
    if (!taskId) return;
    setIsReextracting(true);
    setError(null);
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/register-skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const result = await response.json();
      if (!result.success) {
        throw new Error(result.error || 'Re-extract & register failed');
      }
      await loadSkills();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-extract & register failed');
    } finally {
      setIsReextracting(false);
    }
  };

  // Copy CSS to clipboard (메모이제이션)
  const copyToClipboard = useCallback(async (css: string, id: string) => {
    try {
      await navigator.clipboard.writeText(css);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      systemLogger.error('Copy failed:', err);
    }
  }, []);

  // Toggle group expansion (메모이제이션)
  const toggleGroup = useCallback((group: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(group)) {
        next.delete(group);
      } else {
        next.add(group);
      }
      return next;
    });
  }, []);

  const normalizeCategory = useCallback((category?: string): SkillCategory => {
    if (!category) return 'other';
    // Check if category exists in categoryIcons to validate
    if (Object.keys(categoryIcons).includes(category)) {
      return category as SkillCategory;
    }
    return 'other';
  }, []);

  const resolvedDetailTaskId = selectedSkill ? taskId || (selectedSkill as any).taskId : undefined;
  const resolvedDetailFile = selectedSkill ? (selectedSkill as any).sourceFile || file : file;
  const resolvedDetailPreviewUrl = resolvedDetailTaskId
    ? `/api/downloader/preview?taskId=${resolvedDetailTaskId}&file=${encodeURIComponent(resolvedDetailFile)}`
    : null;

  // Filter skills
  const filteredSkills = data?.skills?.map(skill => ({
    ...skill,
    category: normalizeCategory(skill.category),
  })).filter(skill => {
    // Search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesName = skill.name.toLowerCase().includes(query);
      const matchesTags = skill.tags.some(t => t.toLowerCase().includes(query));
      if (!matchesName && !matchesTags) return false;
    }

    // Type filter
    if (selectedType && skill.type !== selectedType) return false;

    // Category filter
    if (selectedCategory && skill.category !== selectedCategory) return false;

    return true;
  }) || [];

  // Group skills by category
  const groupedSkills = filteredSkills.reduce((acc, skill) => {
    const category = normalizeCategory(skill.category);
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(skill);
    return acc;
  }, {} as Record<string, ExtractedSkill[]>);

  // Get unique types and categories
  const types = Array.from(new Set(data?.skills?.map(s => s.type) || []));
  const categories = Array.from(new Set(data?.skills?.map(s => normalizeCategory(s.category)) || []));

  return (
    <div className="flex flex-col h-full bg-background text-white relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          <h2 className="font-semibold">Skill Library</h2>
          {data && (
            <span className="px-2 py-0.5 bg-purple-600/30 text-purple-400 text-xs rounded-full">
              {filteredSkills.length} skills
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {taskId && (
            <button
              onClick={reextractSkills}
              className="px-2 py-1.5 rounded text-xs flex items-center gap-1 transition-colors bg-card hover:bg-card/80"
              title={isReextracting ? '스킬 다시 추출 중...' : '스킬 다시 추출'}
              disabled={isReextracting}
            >
              <Sparkles className={`w-4 h-4 ${isReextracting ? 'animate-pulse' : ''}`} />
              다시 추출
            </button>
          )}
          {taskId && (
            <button
              onClick={reextractAndRegisterSkills}
              className="px-2 py-1.5 rounded text-xs flex items-center gap-1 transition-colors bg-card hover:bg-card/80"
              title={isReextracting ? '재추출+등록 중...' : '재추출 후 등록'}
              disabled={isReextracting}
            >
              <Copy className="w-4 h-4" />
              재추출+등록
            </button>
          )}
          <button
            onClick={loadSkills}
            className="p-1.5 hover:bg-card rounded transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-card rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="px-4 py-2 border-b border-border space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search skills..."
            className="w-full pl-9 pr-4 py-1.5 bg-card border border-border rounded text-sm focus:outline-none focus:ring-1 focus:ring-purple-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-2 py-1 rounded text-xs flex items-center gap-1 transition-colors ${
              showFilters ? 'bg-purple-600 text-white' : 'bg-card hover:bg-card/80'
            }`}
          >
            <Filter className="w-3 h-3" />
            Filters
          </button>

          {/* Quick type filters */}
          {['style', 'animation', 'layout', 'component'].map(type => (
            <button
              key={type}
              onClick={() => setSelectedType(selectedType === type ? null : type)}
              className={`px-2 py-1 rounded text-xs transition-colors ${
                selectedType === type ? 'bg-blue-600 text-white' : 'bg-card hover:bg-card/80'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Extended filters */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-2 space-y-2">
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Category</label>
                  <div className="flex flex-wrap gap-1">
                    {categories.slice(0, 10).map(cat => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                        className={`px-2 py-0.5 rounded text-xs transition-colors ${
                          selectedCategory === cat ? 'bg-purple-600 text-white' : 'bg-card hover:bg-card/80'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <RefreshCw className="w-6 h-6 animate-spin text-purple-400" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-32 gap-2">
            <div className="text-red-400 text-sm">{error}</div>
            <button
              onClick={loadSkills}
              className="px-3 py-1 bg-purple-600 hover:bg-purple-700 rounded text-sm"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="p-2 space-y-1">
            {/* Enhanced data summary */}
            {data?.enhanced && (
              <div className="mb-3 p-2 bg-card rounded-lg">
                <div className="text-xs text-gray-400 mb-2">Enhanced Analysis</div>
                <div className="flex gap-4 text-xs">
                  <div className="flex items-center gap-1">
                    <Monitor className="w-3 h-3 text-blue-400" />
                    <span>{data.enhanced.responsiveBreakpoints.length} breakpoints</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-purple-400" />
                    <span>{data.enhanced.stateStyles.length} states</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Layers className="w-3 h-3 text-green-400" />
                    <span>{data.enhanced.variants.length} variants</span>
                  </div>
                </div>
              </div>
            )}

            {/* Skill groups */}
            {Object.entries(groupedSkills).map(([category, skills]) => (
              <div key={category} className="bg-card rounded-lg overflow-hidden">
                <button
                  onClick={() => toggleGroup(category)}
                  className="w-full flex items-center justify-between px-3 py-2 hover:bg-background transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {categoryIcons[category] || <CircleDot className="w-4 h-4" />}
                    <span className="text-sm font-medium capitalize">
                      {category.replace(/-/g, ' ')}
                    </span>
                    <span className="text-xs text-gray-400">({skills.length})</span>
                  </div>
                  {expandedGroups.has(category) ? (
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  )}
                </button>

                <AnimatePresence>
                  {expandedGroups.has(category) && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: 'auto' }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-border">
                        {skills.slice(0, 10).map((skill, index) => (
                          <SkillItem
                            key={`${skill.id}-${index}`}
                            skill={skill}
                            isCssCopied={copiedId === skill.id}
                            isFileCopied={copiedId === `${skill.id}-file`}
                            onCopyCss={() => skill.css && copyToClipboard(skill.css, skill.id)}
                            onCopyFileName={() => {
                              const fileName = (skill as any).fileName as string | undefined;
                              if (fileName) {
                                copyToClipboard(fileName, `${skill.id}-file`);
                              }
                            }}
                            onClick={() => {
                              setSelectedSkill(skill);
                              onSkillSelect?.(skill);
                            }}
                          />
                        ))}
                        {skills.length > 10 && (
                          <div className="px-3 py-2 text-xs text-gray-400 text-center">
                            +{skills.length - 10} more
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}

            {Object.keys(groupedSkills).length === 0 && (
              <div className="flex flex-col items-center justify-center h-32 text-gray-400">
                <Sparkles className="w-8 h-8 mb-2" />
                <div className="text-sm">No skills found</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Skill Detail Panel - fixed positioning for reliable display */}
      {selectedSkill && (
        <div
          className="fixed bottom-0 inset-x-0 z-[9999] bg-card border-t-2 border-purple-500 shadow-2xl"
          style={{ maxHeight: '60vh' }}
        >
            <div className="sticky top-0 bg-card border-b border-border px-4 py-2 flex items-center justify-between z-10">
              <div className="flex items-center gap-2">
                {categoryIcons[selectedSkill.category] || <CircleDot className="w-4 h-4" />}
                <span className="font-medium text-sm">{selectedSkill.name}</span>
              </div>

              <div className="flex items-center gap-2">
                {resolvedDetailPreviewUrl && (
                  <button
                    onClick={() => window.open(resolvedDetailPreviewUrl, '_blank')}
                    className="p-1 hover:bg-background rounded"
                    title="원본 파일 열기"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                )}
                {/* View mode toggle */}
                <div className="flex items-center bg-background rounded">
                  <button
                    onClick={() => setViewMode('preview')}
                    className={`p-1.5 rounded-l ${viewMode === 'preview' ? 'bg-purple-600 text-white' : 'hover:bg-card'}`}
                    title="미리보기"
                  >
                    <Eye className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setViewMode('code')}
                    className={`p-1.5 rounded-r ${viewMode === 'code' ? 'bg-purple-600 text-white' : 'hover:bg-card'}`}
                    title="코드 보기"
                  >
                    <CodeIcon className="w-3 h-3" />
                  </button>
                </div>

                {/* Viewport controls (only for preview mode) */}
                {viewMode === 'preview' && (
                  <div className="flex items-center bg-background rounded">
                    <button
                      onClick={() => setPreviewViewport('desktop')}
                      className={`p-1.5 rounded-l ${previewViewport === 'desktop' ? 'bg-blue-600 text-white' : 'hover:bg-card'}`}
                      title="desktop"
                    >
                      <Monitor className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => setPreviewViewport('tablet')}
                      className={`p-1.5 ${previewViewport === 'tablet' ? 'bg-blue-600 text-white' : 'hover:bg-card'}`}
                      title="tablet"
                    >
                      <Tablet className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => setPreviewViewport('mobile')}
                      className={`p-1.5 rounded-r ${previewViewport === 'mobile' ? 'bg-blue-600 text-white' : 'hover:bg-card'}`}
                      title="mobile"
                    >
                      <Smartphone className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <button
                  onClick={() => setSelectedSkill(null)}
                  className="p-1 hover:bg-background rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3 w-full overflow-hidden">
              {/* Description */}
              {selectedSkill.description && (
                <p className="text-sm text-gray-400">{selectedSkill.description}</p>
              )}

              {/* Tags */}
              <div className="flex flex-wrap gap-1">
                {(selectedSkill.tags ?? []).map((tag, index) => (
                  <span key={`${tag}-${index}`} className="px-2 py-0.5 bg-background rounded text-xs">
                    {tag}
                  </span>
                ))}
              </div>

              {/* Preview Mode - CodePen 스타일 격리 미리보기 (P2-4: usePreviewSync 적용) */}
              {viewMode === 'preview' && (syncedPreviewHtml || syncedPreviewCss) && (
                <div className="space-y-2 relative">
                  {/* P2-4: 동기화 중 표시 */}
                  {isPreviewSyncing && (
                    <div className="absolute top-2 right-2 z-10 px-2 py-1 bg-purple-600/80 rounded text-xs text-white flex items-center gap-1">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      동기화 중...
                    </div>
                  )}
                  {(() => {
                    const resolvedTaskId = taskId || (selectedSkill as any).taskId;
                    const resolvedFile = (selectedSkill as any).sourceFile || file;

                    const isSourceSelectorValid = isValidPreviewSelector(selectedSkill.sourceSelector);
                    const sourceSelector = isSourceSelectorValid ? selectedSkill.sourceSelector : undefined;

                    // If original HTML is not present, use derivedSelectorFromHtml (if synthetic)
                    const derivedSelectorFromHtml = !selectedSkill.previewHtmlSynthetic
                      ? deriveSelectorFromHtml(syncedPreviewHtml)
                      : undefined;

                    const resolvedSelector = sourceSelector || derivedSelectorFromHtml || selectedSkill.previewSelector;

                    const hasOriginalHtml = syncedPreviewHtml && !selectedSkill.previewHtmlSynthetic;

                    // Extract the actual selector string for validation and for passing to IsolatedPreview if resolvedSelector is an object
                    const finalSelectorString = typeof resolvedSelector === 'object' && resolvedSelector !== null && 'name' in resolvedSelector
                        ? resolvedSelector.name
                        : resolvedSelector;

                    // Determine renderMode: use 'isolated' if original HTML exists OR if a valid finalSelectorString exists (even for synthetic HTML)
                    const renderMode = (hasOriginalHtml || (finalSelectorString && isValidPreviewSelector(finalSelectorString))) ? 'isolated' : 'scoped';

                    return (
                      <IsolatedPreview
                        html={syncedPreviewHtml || '<div style="color:#666;font-size:14px;text-align:center;padding:20px;">CSS 스타일만 있습니다</div>'}
                        css={syncedPreviewCss || ''}
                        js={syncedPreviewJs || ''}
                        file={resolvedFile}
                        sourceSelector={finalSelectorString}
                        taskId={resolvedTaskId}
                        sourceUrl={(selectedSkill as any).source || (selectedSkill.sourceUrl as any)}
                        originalUrl={(selectedSkill as any).source || (selectedSkill.sourceUrl as any) || taskSourceUrl || undefined}
                        renderMode={renderMode}
                        viewport={previewViewport}
                        height={previewViewport === 'mobile' ? 320 : 280}
                        className="rounded-lg border border-border"
                        showToolbar={false}
                      />
                    );
                  })()}
                </div>
              )}

              {/* Code Mode */}
              {viewMode === 'code' && (
                <>
                  {/* HTML Code */}
                  {selectedSkill.html && (
                    <div className="relative min-w-0 w-full">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-gray-400 font-medium">
                          HTML ({selectedSkill.html.length.toLocaleString()} chars)
                        </span>
                        <button
                          onClick={() => selectedSkill.html && copyToClipboard(selectedSkill.html, `${selectedSkill.id}-html`)}
                          className="p-1 hover:bg-background rounded"
                        >
                          {copiedId === `${selectedSkill.id}-html` ? (
                            <Check className="w-3 h-3 text-green-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      <pre className="p-3 bg-background rounded text-xs overflow-y-auto max-h-48 w-full" style={{ wordBreak: 'break-all', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', overflowX: 'hidden' }}>
                        <code className="text-blue-300 block break-all">{selectedSkill.html}</code>
                      </pre>
                    </div>
                  )}

                  {/* CSS Code */}
                  {selectedSkill.css && (
                    <div className="relative min-w-0 w-full">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-gray-400 font-medium">
                          CSS ({selectedSkill.css.length.toLocaleString()} chars)
                        </span>
                        <button
                          onClick={() => selectedSkill.css && copyToClipboard(selectedSkill.css, selectedSkill.id)}
                          className="p-1 hover:bg-background rounded"
                        >
                          {copiedId === selectedSkill.id ? (
                            <Check className="w-3 h-3 text-green-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                      <pre className="p-3 bg-background rounded text-xs overflow-y-auto max-h-48 w-full" style={{ wordBreak: 'break-all', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', overflowX: 'hidden' }}>
                        <code className="text-green-300 block break-all">{selectedSkill.css}</code>
                      </pre>
                    </div>
                  )}
                </>
              )}

              {/* Variants */}
              {selectedSkill.variants && selectedSkill.variants.length > 0 && (
                <div>
                  <span className="text-xs text-gray-400 mb-1 block">Variants ({selectedSkill.variants.length})</span>
                  <div className="space-y-1">
                    {selectedSkill.variants.slice(0, 5).map(variant => (
                      <div key={variant.id} className="flex items-center justify-between p-2 bg-background rounded text-xs">
                        <span>{variant.name}</span>
                        <button
                          onClick={() => variant.css && copyToClipboard(variant.css, variant.id)}
                          className="p-1 hover:bg-card rounded"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
    </div>
  );
}

// Individual skill item component
interface SkillItemProps {
  skill: ExtractedSkill;
  isCssCopied: boolean;
  isFileCopied: boolean;
  onCopyCss: () => void;
  onCopyFileName: () => void;
  onClick: () => void;
}

function SkillItem({ skill, isCssCopied, isFileCopied, onCopyCss, onCopyFileName, onClick }: SkillItemProps) {
  const fileName = (skill as any).fileName as string | undefined;
  const complexity = skill.metadata?.complexity || 1;
  const confidence = skill.confidence || 0;

  return (
    <div
      className="flex items-center justify-between px-3 py-2 hover:bg-background transition-colors cursor-pointer group"
      onClick={onClick}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <div className="text-sm truncate font-medium">{skill.name}</div>
          {confidence < 0.8 && (
             <span className="text-[10px] text-yellow-500 bg-yellow-500/10 px-1 rounded">
               Check
             </span>
          )}
        </div>
        <div className="text-xs text-gray-400 truncate">{skill.description}</div>
        <div className="flex items-center gap-2 mt-1">
           <span className="text-[10px] px-1.5 py-0.5 bg-gray-800 rounded border border-gray-700 text-gray-400">
             Lvl {complexity}
           </span>
           {skill.tags.slice(0, 3).map(tag => (
             <span key={tag} className="text-[10px] text-gray-500">#{tag}</span>
           ))}
        </div>
      </div>

      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {fileName && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onCopyFileName();
            }}
            className="p-1 hover:bg-card rounded"
            title="Copy JSON filename"
          >
            {isFileCopied ? (
              <Check className="w-3 h-3 text-green-400" />
            ) : (
              <FileText className="w-3 h-3" />
            )}
          </button>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onCopyCss();
          }}
          className="p-1 hover:bg-card rounded"
          title="Copy CSS"
        >
          {isCssCopied ? (
            <Check className="w-3 h-3 text-green-400" />
          ) : (
            <Copy className="w-3 h-3" />
          )}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          className="p-1 hover:bg-card rounded"
          title="View details"
        >
          <Eye className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

export default SkillLibrary;
