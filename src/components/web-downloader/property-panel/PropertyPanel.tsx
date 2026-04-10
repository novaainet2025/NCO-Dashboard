/**
 * PropertyPanel - Main property editor panel
 *
 * Webflow/Figma 스타일의 전문적인 속성 편집 패널
 * - Layout (Display, Flex, Grid, Position)
 * - Spacing (Margin, Padding with visual box model)
 * - Size (Width, Height, Min/Max, Overflow)
 * - Typography (Font, Text properties)
 * - Background (Color, Gradient, Image)
 * - Border (Width, Style, Color, Radius)
 * - Effects (Shadow, Opacity, Transform, Filter, Transition)
 *
 * 요소 타입에 따라 관련 속성만 표시:
 * - 텍스트 요소: Typography + Effects
 * - 이미지 요소: Size + Border + Effects
 * - 컨테이너 요소: Layout + Spacing + Size + Background + Border
 * - 버튼/폼 요소: Typography + Background + Border
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  X,
  Maximize2,
  Minimize2,
  Settings2,
  Copy,
  Code,
  Undo2,
  ChevronLeft,
  ChevronRight,
  Wand2,
  Type,
  Image,
  Layout,
  Box,
  Layers,
  Link as LinkIcon,
  FormInput,
  List,
  Sparkles,
} from 'lucide-react';
import {
  LayoutSection,
  SpacingSection,
  SizeSection,
  TypographySection,
  BackgroundSection,
  BorderSection,
  EffectsSection,
  TransformSection,
  AIModifySection,
  ImageAISection,
  InteractiveSection,
  ContentEditSection,
} from './sections';
import type { InteractiveStyles } from '../preview-editor/types';
import type { AIModifyResult } from './sections';
import type { ElementStyles } from './types';

import { systemLogger } from '@/lib/logger';
// 요소 카테고리 정의
type ElementCategory = 'text' | 'image' | 'container' | 'button' | 'link' | 'form' | 'list' | 'media' | 'unknown';

// 요소 태그별 카테고리 매핑
const ELEMENT_CATEGORIES: Record<string, ElementCategory> = {
  // 텍스트 요소
  'P': 'text', 'H1': 'text', 'H2': 'text', 'H3': 'text', 'H4': 'text', 'H5': 'text', 'H6': 'text',
  'SPAN': 'text', 'STRONG': 'text', 'B': 'text', 'EM': 'text', 'I': 'text',
  'LABEL': 'text', 'LEGEND': 'text', 'FIGCAPTION': 'text', 'BLOCKQUOTE': 'text',
  'PRE': 'text', 'CODE': 'text', 'SMALL': 'text', 'SUB': 'text', 'SUP': 'text',

  // 이미지 요소
  'IMG': 'image', 'PICTURE': 'image', 'SVG': 'image', 'CANVAS': 'image', 'FIGURE': 'image',

  // 컨테이너 요소
  'DIV': 'container', 'SECTION': 'container', 'HEADER': 'container', 'FOOTER': 'container',
  'NAV': 'container', 'ARTICLE': 'container', 'ASIDE': 'container', 'MAIN': 'container',
  'FORM': 'container', 'FIELDSET': 'container',

  // 버튼 요소
  'BUTTON': 'button',

  // 링크 요소
  'A': 'link',

  // 폼 요소
  'INPUT': 'form', 'TEXTAREA': 'form', 'SELECT': 'form', 'OPTION': 'form',

  // 리스트 요소
  'UL': 'list', 'OL': 'list', 'LI': 'list', 'DL': 'list', 'DT': 'list', 'DD': 'list',

  // 미디어 요소
  'VIDEO': 'media', 'AUDIO': 'media', 'IFRAME': 'media', 'EMBED': 'media', 'OBJECT': 'media',
};

// 카테고리별 관련 탭/섹션 정의
interface CategoryConfig {
  tabs: PanelTab[];
  styleSections: ('typography' | 'background' | 'border')[];
  layoutSections: ('layout' | 'spacing' | 'size')[];
  showEffects: boolean;
  categoryLabel: string;
  categoryIcon: React.ElementType;
}

const CATEGORY_CONFIG: Record<ElementCategory, CategoryConfig> = {
  text: {
    tabs: ['ai', 'style', 'effects'],
    styleSections: ['typography'],
    layoutSections: ['spacing'],
    showEffects: true,
    categoryLabel: '텍스트',
    categoryIcon: Type,
  },
  image: {
    tabs: ['ai', 'style', 'layout', 'effects'],
    styleSections: ['border'],
    layoutSections: ['size'],
    showEffects: true,
    categoryLabel: '이미지',
    categoryIcon: Image,
  },
  container: {
    tabs: ['ai', 'style', 'layout', 'effects'],
    styleSections: ['background', 'border'],
    layoutSections: ['layout', 'spacing', 'size'],
    showEffects: true,
    categoryLabel: '컨테이너',
    categoryIcon: Layout,
  },
  button: {
    tabs: ['ai', 'style', 'layout', 'effects'],
    styleSections: ['typography', 'background', 'border'],
    layoutSections: ['spacing', 'size'],
    showEffects: true,
    categoryLabel: '버튼',
    categoryIcon: Box,
  },
  link: {
    tabs: ['ai', 'style', 'effects'],
    styleSections: ['typography'],
    layoutSections: ['spacing'],
    showEffects: true,
    categoryLabel: '링크',
    categoryIcon: LinkIcon,
  },
  form: {
    tabs: ['ai', 'style', 'layout', 'effects'],
    styleSections: ['typography', 'background', 'border'],
    layoutSections: ['spacing', 'size'],
    showEffects: true,
    categoryLabel: '폼 요소',
    categoryIcon: FormInput,
  },
  list: {
    tabs: ['ai', 'style', 'layout'],
    styleSections: ['typography'],
    layoutSections: ['layout', 'spacing'],
    showEffects: false,
    categoryLabel: '리스트',
    categoryIcon: List,
  },
  media: {
    tabs: ['ai', 'layout', 'effects'],
    styleSections: ['border'],
    layoutSections: ['size'],
    showEffects: true,
    categoryLabel: '미디어',
    categoryIcon: Layers,
  },
  unknown: {
    tabs: ['ai', 'style', 'layout', 'effects'],
    styleSections: ['typography', 'background', 'border'],
    layoutSections: ['layout', 'spacing', 'size'],
    showEffects: true,
    categoryLabel: '일반',
    categoryIcon: Box,
  },
};

// 요소 카테고리 감지 함수
function getElementCategory(tagName?: string): ElementCategory {
  if (!tagName) return 'unknown';
  const upperTag = tagName.toUpperCase();
  return ELEMENT_CATEGORIES[upperTag] || 'unknown';
}

interface PropertyPanelProps {
  styles: ElementStyles;
  onStyleChange: (property: string, value: string) => void;
  elementInfo?: {
    tagName: string;
    className?: string;
    id?: string;
    selector?: string;
    outerHTML?: string;
    innerHTML?: string;
    text?: string;
  };
  interactiveStyles?: InteractiveStyles; // ★ 인터렉티브 스타일 (hover, animations, transitions)
  onClose?: () => void;
  onCopyStyles?: () => void;
  onViewCSS?: () => void;
  onAIModify?: (result: AIModifyResult) => void;
  className?: string;
  showAllProperties?: boolean; // 모든 속성 표시 토글
  // ★ 컨텐츠 편집 콜백
  onTextChange?: (newText: string) => void;
  onHtmlChange?: (newHtml: string) => void;
  onDeleteElement?: () => void;
  onAttributeChange?: (attr: string, value: string) => void;
}

type PanelTab = 'style' | 'layout' | 'effects' | 'ai' | 'interactive' | 'content';

export function PropertyPanel({
  styles,
  onStyleChange,
  elementInfo,
  interactiveStyles,
  onClose,
  onCopyStyles,
  onViewCSS,
  onAIModify,
  className = '',
  showAllProperties = false, // 기본값: 관련 속성만 표시
  // ★ 컨텐츠 편집 콜백
  onTextChange,
  onHtmlChange,
  onDeleteElement,
  onAttributeChange,
}: PropertyPanelProps) {
  const [activeTab, setActiveTab] = useState<PanelTab>('content');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showAll, setShowAll] = useState(showAllProperties);

  // 요소 카테고리 감지
  const elementCategory = useMemo(() => {
    return getElementCategory(elementInfo?.tagName);
  }, [elementInfo?.tagName]);

  // 카테고리 설정
  const categoryConfig = useMemo(() => {
    return CATEGORY_CONFIG[elementCategory];
  }, [elementCategory]);

  // 현재 탭이 허용된 탭에 포함되지 않으면 첫 번째 탭으로 변경
  // 'content'와 'interactive' 탭은 항상 허용 (모든 요소에서 사용 가능)
  useMemo(() => {
    const alwaysAllowedTabs: PanelTab[] = ['content', 'interactive'];
    if (!showAll && !categoryConfig.tabs.includes(activeTab) && !alwaysAllowedTabs.includes(activeTab)) {
      setActiveTab(categoryConfig.tabs[0]);
    }
  }, [showAll, categoryConfig.tabs, activeTab]);

  // AI 수정 결과 적용
  const handleAIModify = useCallback((result: AIModifyResult) => {
    onAIModify?.(result);
  }, [onAIModify]);

  // 현재 카테고리에서 표시할 탭 목록
  const visibleTabs = useMemo(() => {
    if (showAll) {
      return ['ai', 'style', 'layout', 'effects'] as PanelTab[];
    }
    return categoryConfig.tabs;
  }, [showAll, categoryConfig.tabs]);

  if (isCollapsed) {
    return (
      <div className={`w-12 h-full bg-background flex flex-col items-center py-2 ${className}`}>
        <button
          onClick={() => setIsCollapsed(false)}
          className="p-2 hover:bg-card rounded text-gray-400 hover:text-white transition"
          title="Expand panel"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className={`w-full h-full bg-background flex flex-col overflow-hidden ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <Settings2 className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-medium text-white">Properties</span>
        </div>
        <div className="flex items-center gap-1">
          {onCopyStyles && (
            <button
              onClick={onCopyStyles}
              className="p-1.5 hover:bg-card rounded text-gray-400 hover:text-white transition"
              title="Copy styles"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}
          {onViewCSS && (
            <button
              onClick={onViewCSS}
              className="p-1.5 hover:bg-card rounded text-gray-400 hover:text-white transition"
              title="View CSS"
            >
              <Code className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => setIsCollapsed(true)}
            className="p-1.5 hover:bg-card rounded text-gray-400 hover:text-white transition"
            title="Collapse panel"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-card rounded text-gray-400 hover:text-white transition"
              title="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Element Info with Category */}
      {elementInfo && (
        <div className="px-3 py-2 border-b border-gray-800 bg-card/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-blue-600 text-white text-[10px] rounded uppercase">
                {elementInfo.tagName}
              </span>
              {elementInfo.className && (
                <span className="text-[10px] text-gray-400 truncate max-w-[80px]">
                  .{elementInfo.className.split(' ')[0]}
                </span>
              )}
              {elementInfo.id && (
                <span className="text-[10px] text-purple-400">#{elementInfo.id}</span>
              )}
            </div>
            {/* 카테고리 표시 + 전체 속성 토글 */}
            <div className="flex items-center gap-1">
              <span className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700 text-gray-300 text-[9px] rounded">
                {React.createElement(categoryConfig.categoryIcon, { className: 'w-3 h-3' })}
                {categoryConfig.categoryLabel}
              </span>
              <button
                onClick={() => setShowAll(!showAll)}
                className={`p-1 rounded transition text-[9px] ${
                  showAll
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-700 text-gray-400 hover:text-white'
                }`}
                title={showAll ? '관련 속성만 표시' : '모든 속성 표시'}
              >
                {showAll ? 'ALL' : 'REL'}
              </button>
            </div>
          </div>
          {elementInfo.selector && (
            <div className="mt-1 text-[9px] text-gray-500 font-mono truncate">
              {elementInfo.selector}
            </div>
          )}
        </div>
      )}

      {/* Tabs - 카테고리별 필터링 적용 */}
      <div className="flex flex-wrap border-b border-gray-800 gap-0.5 p-1">
        {[
          { id: 'content' as const, label: 'Edit', icon: Type },
          { id: 'ai' as const, label: 'AI', icon: Wand2 },
          { id: 'style' as const, label: 'Style', icon: Settings2 },
          { id: 'layout' as const, label: 'Box', icon: Layout },
          { id: 'effects' as const, label: 'FX', icon: Layers },
          { id: 'interactive' as const, label: 'Int', icon: Sparkles },
        ]
          .filter(tab => tab.id === 'interactive' || tab.id === 'content' || visibleTabs.includes(tab.id))
          .map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            title={tab.label}
            className={`px-2 py-1.5 text-[10px] rounded transition flex items-center justify-center gap-1 min-w-0 ${
              activeTab === tab.id
                ? 'text-white bg-blue-600'
                : 'text-gray-400 hover:text-white hover:bg-gray-700'
            } ${tab.id === 'ai' ? 'bg-gradient-to-r from-purple-600/30 to-blue-600/30' : ''}`}
          >
            {'icon' in tab && tab.icon && <tab.icon className="w-3.5 h-3.5 flex-shrink-0" />}
            <span className="truncate">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Panel Content - 카테고리별 섹션 필터링 */}
      <div className="flex-1 overflow-y-auto">
        {/* ★ 컨텐츠 편집 탭 - 텍스트, HTML, 삭제 */}
        {activeTab === 'content' && (
          <ContentEditSection
            elementInfo={elementInfo}
            onTextChange={onTextChange}
            onHtmlChange={onHtmlChange}
            onDeleteElement={onDeleteElement}
            onAttributeChange={onAttributeChange}
          />
        )}

        {activeTab === 'ai' && (
          <>
            <AIModifySection
              elementInfo={elementInfo}
              styles={styles}
              onApplyChanges={handleAIModify}
              onStyleChange={onStyleChange}
            />
            {/* 이미지 AI 생성 섹션 (모든 요소에서 배경이미지 변경 가능) */}
            <ImageAISection
              elementInfo={elementInfo ? {
                tagName: elementInfo.tagName,
                selector: elementInfo.selector,
                src: elementCategory === 'image' ? (elementInfo as any).src : undefined,
                backgroundImage: styles.backgroundImage,
              } : undefined}
              onImageChange={(type, url) => {
                if (type === 'src') {
                  // img 요소의 src 변경 - onAIModify를 통해 전달
                  handleAIModify({
                    type: 'attribute',
                    changes: [{ type: 'attribute', property: 'src', value: url }],
                    explanation: 'AI 생성 이미지로 src 변경',
                    success: true,
                  });
                } else {
                  onStyleChange('backgroundImage', `url(${url})`);
                }
              }}
              onStyleChange={onStyleChange}
            />
          </>
        )}

        {activeTab === 'style' && (
          <>
            {/* Typography - text, button, link, form, list 카테고리에서 표시 */}
            {(showAll || categoryConfig.styleSections.includes('typography')) && (
              <TypographySection styles={styles} onStyleChange={onStyleChange} />
            )}
            {/* Background - container, button, form 카테고리에서 표시 */}
            {(showAll || categoryConfig.styleSections.includes('background')) && (
              <BackgroundSection styles={styles} onStyleChange={onStyleChange} />
            )}
            {/* Border - 대부분의 카테고리에서 표시 */}
            {(showAll || categoryConfig.styleSections.includes('border')) && (
              <BorderSection styles={styles} onStyleChange={onStyleChange} />
            )}
            {/* 표시할 섹션이 없는 경우 안내 메시지 */}
            {!showAll && categoryConfig.styleSections.length === 0 && (
              <div className="p-4 text-center text-gray-500 text-xs">
                이 요소 타입에 관련된 스타일 속성이 없습니다.
                <button
                  onClick={() => setShowAll(true)}
                  className="block mx-auto mt-2 text-blue-400 hover:text-blue-300"
                >
                  모든 속성 보기
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'layout' && (
          <>
            {/* Layout - container, list 카테고리에서 표시 */}
            {(showAll || categoryConfig.layoutSections.includes('layout')) && (
              <LayoutSection styles={styles} onStyleChange={onStyleChange} />
            )}
            {/* Spacing - 대부분의 카테고리에서 표시 */}
            {(showAll || categoryConfig.layoutSections.includes('spacing')) && (
              <SpacingSection styles={styles} onStyleChange={onStyleChange} />
            )}
            {/* Size - image, container, button, form, media 카테고리에서 표시 */}
            {(showAll || categoryConfig.layoutSections.includes('size')) && (
              <SizeSection styles={styles} onStyleChange={onStyleChange} />
            )}
            {/* 표시할 섹션이 없는 경우 안내 메시지 */}
            {!showAll && categoryConfig.layoutSections.length === 0 && (
              <div className="p-4 text-center text-gray-500 text-xs">
                이 요소 타입에 관련된 레이아웃 속성이 없습니다.
                <button
                  onClick={() => setShowAll(true)}
                  className="block mx-auto mt-2 text-blue-400 hover:text-blue-300"
                >
                  모든 속성 보기
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'effects' && (
          <>
            {(showAll || categoryConfig.showEffects) && (
              <>
                <EffectsSection styles={styles} onStyleChange={onStyleChange} />
                <TransformSection styles={styles} onStyleChange={onStyleChange} />
              </>
            )}
            {!showAll && !categoryConfig.showEffects && (
              <div className="p-4 text-center text-gray-500 text-xs">
                이 요소 타입에 관련된 효과 속성이 없습니다.
                <button
                  onClick={() => setShowAll(true)}
                  className="block mx-auto mt-2 text-blue-400 hover:text-blue-300"
                >
                  모든 속성 보기
                </button>
              </div>
            )}
          </>
        )}

        {/* ★ Interactive Tab - hover, animations, transitions */}
        {activeTab === 'interactive' && (
          <InteractiveSection
            interactiveStyles={interactiveStyles}
            onCopyCSS={(css) => {
              // Show notification or handle copy
              systemLogger.info('[PropertyPanel] Interactive CSS copied:', css.substring(0, 100));
            }}
          />
        )}
      </div>

      {/* Footer with quick actions */}
      <div className="px-2 py-1.5 border-t border-gray-800 bg-card/50 flex-shrink-0">
        <div className="flex gap-1.5">
          <button
            onClick={() => {
              // Reset all styles
              Object.keys(styles).forEach((key) => {
                onStyleChange(key, '');
              });
            }}
            className="flex-1 px-2 py-1 text-[10px] text-gray-400 hover:text-white bg-card hover:bg-gray-700 rounded transition truncate"
          >
            Reset
          </button>
          <button
            onClick={onCopyStyles}
            className="flex-1 px-2 py-1 text-[10px] text-white bg-blue-600 hover:bg-blue-700 rounded transition truncate"
          >
            Copy CSS
          </button>
        </div>
      </div>
    </div>
  );
}

export default PropertyPanel;
