/**
 * AI Comprehensive Analysis Viewer
 *
 * 웹페이지 전체 분석 결과를 통합적으로 표시하는 뷰어
 * - 모든 다운로드된 페이지 분석
 * - 컴포넌트, 애니메이션, CSS, JS 분석
 * - 요소별 세션 분리 및 미리보기
 * - 중앙화된 요소 관리
 * - AI 프롬프트 일괄 복사
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, RefreshCw, Layers, Palette, Type, Code, Eye, FileJson,
  ChevronRight, ChevronDown, Monitor, Smartphone, Tablet,
  Box, Sparkles, Wand2, Copy, Check, Info, MousePointer,
  Layout, Search, Filter, Component, Zap, Globe, FileCode,
  Navigation, Square, Image as ImageIcon, FileText, Play,
  Pause, RotateCw, Download, FolderOpen, Maximize2, Minimize2,
  SlidersHorizontal, Loader2, AlertCircle, CheckCircle,
  ExternalLink, Terminal, PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { cn } from '@/lib/utils';
import IsolatedPreview from './IsolatedPreview';
import type { ExtractedSkill, SkillCategory, ExtractionResult } from '@/lib/web-downloader/skill-extractor/types';

import { systemLogger } from '@/lib/logger';
// ============================================
// Types
// ============================================

interface PageAnalysis {
  id: string;
  url: string;
  title: string;
  downloadedAt: number;
  htmlFiles: AnalyzedFile[];
  cssFiles: AnalyzedFile[];
  jsFiles: AnalyzedFile[];
  assets: AnalyzedAsset[];
  skills: ExtractedSkill[];
  components: ExtractedComponent[];
  animations: ExtractedAnimation[];
  designTokens: DesignTokens;
  screenshot?: string;
}

interface AnalyzedFile {
  name: string;
  path: string;
  size: number;
  content?: string;
}

interface AnalyzedAsset {
  type: 'image' | 'font' | 'video' | 'other';
  name: string;
  path: string;
  size: number;
}

interface ExtractedComponent {
  id: string;
  name: string;
  type: ComponentType;
  selector: string;
  html: string;
  css: string;
  js?: string;
  preview?: string;
  variants: ComponentVariant[];
  states: ComponentState[];
  responsive: ResponsiveBreakpoint[];
  aiPrompt?: string;
}

type ComponentType = 'button' | 'input' | 'card' | 'navigation' | 'hero' | 'footer' |
                     'form' | 'modal' | 'dropdown' | 'tabs' | 'accordion' | 'slider' |
                     'gallery' | 'list' | 'table' | 'badge' | 'alert' | 'avatar' |
                     'progress' | 'skeleton' | 'section' | 'container' | 'other';

interface ComponentVariant {
  id: string;
  name: string;
  css: string;
  description?: string;
}

interface ComponentState {
  state: 'default' | 'hover' | 'focus' | 'active' | 'disabled' | 'loading' | 'error' | 'success';
  css: string;
}

interface ResponsiveBreakpoint {
  name: string;
  minWidth: number;
  css: string;
}

interface ExtractedAnimation {
  id: string;
  name: string;
  type: 'keyframes' | 'transition' | 'gsap' | 'lottie' | 'scroll';
  css: string;
  duration: string;
  timing: string;
  trigger?: string;
  keyframes?: Array<{ offset: number; properties: Record<string, string> }>;
}

interface DesignTokens {
  colors: ColorToken[];
  typography: TypographyToken[];
  spacing: SpacingToken[];
  shadows: ShadowToken[];
  borders: BorderToken[];
}

interface ColorToken {
  name: string;
  value: string;
  usage: string[];
  contrastRatio?: number;
}

interface TypographyToken {
  name: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
}

interface SpacingToken {
  name: string;
  value: string;
  pixelValue: number;
}

interface ShadowToken {
  name: string;
  value: string;
  usage: string;
}

interface BorderToken {
  name: string;
  radius: string;
  width: string;
  style: string;
}

// Element categories for centralized management
interface ElementCategory {
  id: string;
  name: string;
  icon: React.ReactNode;
  count: number;
  elements: ExtractedComponent[];
}

interface AIComprehensiveAnalysisViewerProps {
  taskId?: string;
  onClose: () => void;
}

type TabType = 'overview' | 'pages' | 'components' | 'animations' | 'design' | 'prompt' | 'json';
type ViewMode = 'grid' | 'list' | 'tree';

// ============================================
// Main Component
// ============================================

export default function AIComprehensiveAnalysisViewer({ taskId, onClose }: AIComprehensiveAnalysisViewerProps) {
  // Data State
  const [pages, setPages] = useState<PageAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // UI State
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ComponentType | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Copy State
  const [copied, setCopied] = useState<string | null>(null);
  const [copyProgress, setCopyProgress] = useState(0);

  // Refs
  const contentRef = useRef<HTMLDivElement>(null);

  // ============================================
  // Data Fetching
  // ============================================

  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const url = taskId
        ? `/api/downloader/tasks/${taskId}/comprehensive-analysis`
        : '/api/downloader/comprehensive-analysis';

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch analysis: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.pages && Array.isArray(data.pages)) {
        setPages(data.pages);
        if (data.pages.length > 0 && !selectedPageId) {
          setSelectedPageId(data.pages[0].id);
        }
      } else if (data.skills || data.components) {
        // Single task analysis
        setPages([{
          id: taskId || 'single',
          url: data.url || 'Unknown',
          title: data.title || 'Downloaded Page',
          downloadedAt: data.downloadedAt || Date.now(),
          htmlFiles: data.htmlFiles || [],
          cssFiles: data.cssFiles || [],
          jsFiles: data.jsFiles || [],
          assets: data.assets || [],
          skills: data.skills || [],
          components: data.components || [],
          animations: data.animations || [],
          designTokens: data.designTokens || { colors: [], typography: [], spacing: [], shadows: [], borders: [] },
          screenshot: data.screenshot
        }]);
        setSelectedPageId(taskId || 'single');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch analysis');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [taskId, selectedPageId]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchAnalysis();
  };

  // ============================================
  // Computed Values
  // ============================================

  const selectedPage = useMemo(() =>
    pages.find(p => p.id === selectedPageId) || null,
    [pages, selectedPageId]
  );

  const allComponents = useMemo(() =>
    pages.flatMap(p => p.components),
    [pages]
  );

  const allAnimations = useMemo(() =>
    pages.flatMap(p => p.animations),
    [pages]
  );

  const allSkills = useMemo(() =>
    pages.flatMap(p => p.skills),
    [pages]
  );

  // Category grouping
  const categories: ElementCategory[] = useMemo(() => {
    const categoryMap: Record<ComponentType, ExtractedComponent[]> = {
      button: [], input: [], card: [], navigation: [], hero: [], footer: [],
      form: [], modal: [], dropdown: [], tabs: [], accordion: [], slider: [],
      gallery: [], list: [], table: [], badge: [], alert: [], avatar: [],
      progress: [], skeleton: [], section: [], container: [], other: []
    };

    allComponents.forEach(comp => {
      if (categoryMap[comp.type]) {
        categoryMap[comp.type].push(comp);
      } else {
        categoryMap.other.push(comp);
      }
    });

    const categoryIcons: Record<ComponentType, React.ReactNode> = {
      button: <MousePointer className="w-4 h-4" />,
      input: <Terminal className="w-4 h-4" />,
      card: <Square className="w-4 h-4" />,
      navigation: <Navigation className="w-4 h-4" />,
      hero: <Maximize2 className="w-4 h-4" />,
      footer: <Layout className="w-4 h-4" />,
      form: <FileText className="w-4 h-4" />,
      modal: <Box className="w-4 h-4" />,
      dropdown: <ChevronDown className="w-4 h-4" />,
      tabs: <Layers className="w-4 h-4" />,
      accordion: <ChevronRight className="w-4 h-4" />,
      slider: <SlidersHorizontal className="w-4 h-4" />,
      gallery: <ImageIcon className="w-4 h-4" />,
      list: <FileText className="w-4 h-4" />,
      table: <Layout className="w-4 h-4" />,
      badge: <Sparkles className="w-4 h-4" />,
      alert: <AlertCircle className="w-4 h-4" />,
      avatar: <Component className="w-4 h-4" />,
      progress: <Loader2 className="w-4 h-4" />,
      skeleton: <Box className="w-4 h-4" />,
      section: <Layers className="w-4 h-4" />,
      container: <Box className="w-4 h-4" />,
      other: <Component className="w-4 h-4" />
    };

    return Object.entries(categoryMap)
      .filter(([_, elements]) => elements.length > 0)
      .map(([type, elements]) => ({
        id: type,
        name: type.charAt(0).toUpperCase() + type.slice(1),
        icon: categoryIcons[type as ComponentType],
        count: elements.length,
        elements
      }));
  }, [allComponents]);

  // Filtered components
  const filteredComponents = useMemo(() => {
    let result = selectedCategory
      ? allComponents.filter(c => c.type === selectedCategory)
      : allComponents;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(c =>
        c.name.toLowerCase().includes(term) ||
        c.type.toLowerCase().includes(term) ||
        c.selector.toLowerCase().includes(term)
      );
    }

    return result;
  }, [allComponents, selectedCategory, searchTerm]);

  const selectedComponent = useMemo(() =>
    allComponents.find(c => c.id === selectedComponentId) || null,
    [allComponents, selectedComponentId]
  );

  // ============================================
  // AI Prompt Generation
  // ============================================

  const generateComponentPrompt = useCallback((component: ExtractedComponent): string => {
    const prompt = `### AI TASK: RECONSTRUCT UI COMPONENT
I need you to recreate this UI component with 100% pixel-perfect accuracy.
Target Framework: React 19 + Tailwind CSS + Framer Motion + Lucide React.

## 1. COMPONENT IDENTITY
- Name: ${component.name}
- Type: ${component.type}
- Selector: ${component.selector}

## 2. HTML STRUCTURE
\`\`\`html
${component.html}
\`\`\`

## 3. CSS STYLES
\`\`\`css
${component.css}
\`\`\`

${component.js ? `## 4. JAVASCRIPT BEHAVIOR
\`\`\`javascript
${component.js}
\`\`\`` : ''}

## ${component.js ? '5' : '4'}. COMPONENT STATES
${component.states.map(s => `- ${s.state}: ${s.css.slice(0, 100)}...`).join('\n')}

## ${component.js ? '6' : '5'}. RESPONSIVE BREAKPOINTS
${component.responsive.map(r => `- ${r.name} (min-width: ${r.minWidth}px)`).join('\n')}

## ${component.js ? '7' : '6'}. VARIANTS
${component.variants.map(v => `- ${v.name}: ${v.description || 'No description'}`).join('\n')}

## INSTRUCTIONS
1. Create a React functional component using TypeScript
2. Use ONLY Tailwind CSS classes - do not use external CSS files
3. Implement ALL states (hover, focus, active, disabled)
4. Make it responsive for all breakpoints
5. Add Framer Motion animations for smooth interactions
6. Export as default and named export
7. Include JSDoc comments for props

Output the complete, production-ready React component code.
`;
    return prompt;
  }, []);

  const generateFullProjectPrompt = useCallback((): string => {
    const totalComponents = allComponents.length;
    const totalAnimations = allAnimations.length;
    const totalColors = pages.reduce((sum, p) => sum + p.designTokens.colors.length, 0);

    const prompt = `### AI TASK: RECONSTRUCT COMPLETE WEBSITE
I need you to rebuild this entire website based on the analyzed snapshots.
Target Stack: React 19 (Vite), Tailwind CSS, Framer Motion.

## 1. PROJECT SCOPE
- Total Pages: ${pages.length}
- Total Components: ${totalComponents}
- Total Animations: ${totalAnimations}
- Design Tokens: ${totalColors} colors

## 2. PAGES
${pages.map((p, i) => `${i + 1}. ${p.title} (${p.url})`).join('\n')}

## 3. DESIGN SYSTEM

### Colors
\`\`\`css
:root {
${pages[0]?.designTokens.colors.map(c => `  --${c.name}: ${c.value};`).join('\n') || '  /* No colors extracted */'}
}
\`\`\`

### Typography
${pages[0]?.designTokens.typography.map(t =>
  `- ${t.name}: ${t.fontFamily} ${t.fontSize} ${t.fontWeight}`
).join('\n') || 'No typography extracted'}

### Spacing Scale
${pages[0]?.designTokens.spacing.map(s =>
  `- ${s.name}: ${s.value} (${s.pixelValue}px)`
).join('\n') || 'No spacing extracted'}

## 4. CORE COMPONENTS
${categories.slice(0, 10).map(cat =>
  `- ${cat.name}: ${cat.count} components`
).join('\n')}

## 5. ANIMATIONS
${allAnimations.slice(0, 10).map(a =>
  `- ${a.name} (${a.type}): ${a.duration} ${a.timing}`
).join('\n')}

## 6. INSTRUCTIONS
1. Initialize a Vite + React + TypeScript project
2. Setup Tailwind CSS with the design tokens above
3. Create a component library in 'src/components/ui'
4. Implement the layout system (header, main, footer)
5. Implement each page using the extracted components
6. Add animations using Framer Motion
7. Ensure full responsiveness
8. Add dark mode support using CSS variables

Start by setting up the project structure and global styles.
I will provide specific component details in subsequent messages.

## 7. COMPONENT LIBRARY STRUCTURE
\`\`\`
src/
├── components/
│   ├── ui/
${categories.map(cat => `│   │   ├── ${cat.name}/`).join('\n')}
│   ├── layout/
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   └── Layout.tsx
│   └── sections/
├── styles/
│   ├── globals.css
│   └── tokens.css
├── lib/
│   └── utils.ts
└── App.tsx
\`\`\`
`;
    return prompt;
  }, [pages, categories, allComponents, allAnimations]);

  // ============================================
  // Copy Functions
  // ============================================

  const copyToClipboard = useCallback(async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      systemLogger.error('Copy failed:', err);
    }
  }, []);

  const copyAllData = useCallback(async () => {
    setCopyProgress(0);

    const data = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      pages: pages.map(p => ({
        ...p,
        screenshot: undefined // Exclude base64 screenshots for JSON size
      })),
      summary: {
        totalPages: pages.length,
        totalComponents: allComponents.length,
        totalAnimations: allAnimations.length,
        totalSkills: allSkills.length,
        categories: categories.map(c => ({ name: c.name, count: c.count }))
      },
      aiPrompt: generateFullProjectPrompt()
    };

    setCopyProgress(50);

    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopyProgress(100);
      setCopied('all-data');
      setTimeout(() => {
        setCopied(null);
        setCopyProgress(0);
      }, 2000);
    } catch (err) {
      systemLogger.error('Copy all data failed:', err);
      setCopyProgress(0);
    }
  }, [pages, allComponents, allAnimations, allSkills, categories, generateFullProjectPrompt]);

  // ============================================
  // Render Loading/Error
  // ============================================

  if (loading && pages.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0a0c] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-12 h-12 text-blue-500 animate-spin" />
          <p className="text-gray-400 animate-pulse">Analyzing Web Structure...</p>
        </div>
      </div>
    );
  }

  if (error && pages.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0a0c] flex items-center justify-center">
        <div className="max-w-md p-8 bg-gray-900 rounded-xl border border-red-500/30">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-center mb-2">Analysis Failed</h2>
          <p className="text-gray-400 text-center mb-4">{error}</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={handleRefresh}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg transition"
            >
              Retry
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 데이터가 없는 경우 안내 메시지
  if (!loading && pages.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0a0c] flex items-center justify-center">
        <div className="max-w-lg p-8 bg-gray-900 rounded-xl border border-blue-500/30">
          <Globe className="w-16 h-16 text-blue-400 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-center mb-3">No Analysis Data</h2>
          <p className="text-gray-400 text-center mb-6">
            다운로드된 웹페이지가 없습니다. 먼저 웹사이트를 다운로드하면 AI가 자동으로 컴포넌트, 애니메이션, 디자인 토큰을 분석합니다.
          </p>
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-semibold text-blue-400 mb-2">분석 가능한 항목</h3>
            <ul className="text-xs text-gray-400 space-y-1">
              <li className="flex items-center gap-2"><Component className="w-3 h-3 text-purple-400" /> UI 컴포넌트 (버튼, 카드, 네비게이션 등)</li>
              <li className="flex items-center gap-2"><Sparkles className="w-3 h-3 text-green-400" /> CSS 애니메이션 및 트랜지션</li>
              <li className="flex items-center gap-2"><Palette className="w-3 h-3 text-yellow-400" /> 디자인 토큰 (색상, 타이포그래피, 스페이싱)</li>
              <li className="flex items-center gap-2"><Wand2 className="w-3 h-3 text-emerald-400" /> AI 프롬프트 자동 생성</li>
            </ul>
          </div>
          <div className="flex gap-3 justify-center">
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-lg transition font-medium"
            >
              웹사이트 다운로드하기
            </button>
            <button
              onClick={handleRefresh}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 rounded-lg transition flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              새로고침
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // Main Render
  // ============================================

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0c] text-gray-200 flex flex-col font-sans overflow-hidden">
      {/* Header */}
      <Header
        pages={pages}
        selectedPageId={selectedPageId}
        onPageChange={setSelectedPageId}
        onRefresh={handleRefresh}
        onClose={onClose}
        loading={refreshing}
      />

      <main className="flex-1 flex overflow-hidden">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          categories={categories}
          selectedCategory={selectedCategory}
          onCategorySelect={setSelectedCategory}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          stats={{
            pages: pages.length,
            components: allComponents.length,
            animations: allAnimations.length,
            skills: categories.reduce((acc, c) => acc + c.count, 0)
          }}
        />

        <section className="flex-1 flex flex-col overflow-hidden">
          {/* Tabs */}
          <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

          {/* Content */}
          <div ref={contentRef} className="flex-1 overflow-y-auto flex">
            <AnimatePresence mode="wait">
              {activeTab === 'overview' && (
                <OverviewPanel
                  key="overview"
                  pages={pages}
                  categories={categories}
                  onCategorySelect={setSelectedCategory}
                  onComponentSelect={setSelectedComponentId}
                  onTabChange={setActiveTab}
                  onPageSelect={setSelectedPageId}
                />
              )}

              {activeTab === 'pages' && (
                <PagesPanel
                  key="pages"
                  pages={pages}
                  selectedPageId={selectedPageId}
                  onPageSelect={setSelectedPageId}
                />
              )}

              {activeTab === 'components' && (
                <ComponentsPanel
                  key="components"
                  components={filteredComponents}
                  selectedId={selectedComponentId}
                  onSelect={setSelectedComponentId}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  previewViewport={previewViewport}
                  onViewportChange={setPreviewViewport}
                />
              )}

              {activeTab === 'animations' && (
                <AnimationsPanel
                  key="animations"
                  animations={allAnimations}
                />
              )}

              {activeTab === 'design' && selectedPage && (
                <DesignPanel
                  key="design"
                  tokens={selectedPage.designTokens}
                />
              )}

              {activeTab === 'prompt' && (
                <PromptPanel
                  key="prompt"
                  selectedComponent={selectedComponent}
                  generateComponentPrompt={generateComponentPrompt}
                  generateFullProjectPrompt={generateFullProjectPrompt}
                  onCopy={copyToClipboard}
                  copied={copied}
                  copyProgress={copyProgress}
                  onCopyAll={copyAllData}
                />
              )}

              {activeTab === 'json' && (
                <JsonPanel
                  key="json"
                  data={{ pages, categories: categories.map(c => ({ ...c, icon: undefined })) }}
                  onCopy={copyToClipboard}
                  copied={copied}
                />
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>
    </div>
  );
}

// ============================================
// Sub-Components
// ============================================

interface HeaderProps {
  pages: PageAnalysis[];
  selectedPageId: string | null;
  onPageChange: (id: string) => void;
  onRefresh: () => void;
  onClose: () => void;
  loading: boolean;
}

function Header({ pages, selectedPageId, onPageChange, onRefresh, onClose, loading }: HeaderProps) {
  return (
    <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0f0f12]">
      <div className="flex items-center gap-4">
        <div className="p-2 bg-gradient-to-br from-blue-600/20 to-purple-600/20 rounded-lg">
          <Sparkles className="w-6 h-6 text-blue-400" />
        </div>
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2">
            AI Comprehensive Analysis
            <span className="text-xs px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-full">
              v2.0
            </span>
          </h1>
          <p className="text-xs text-gray-500">
            {pages.length} pages • {pages.reduce((sum, p) => sum + p.components.length, 0)} components
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {pages.length > 1 && (
          <select
            value={selectedPageId || ''}
            onChange={(e) => onPageChange(e.target.value)}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {pages.map(p => (
              <option key={p.id} value={p.id}>{p.title || p.url}</option>
            ))}
          </select>
        )}

        <div className="flex bg-white/5 rounded-lg p-1">
          <button className="p-1.5 hover:bg-white/10 rounded transition text-gray-400" title="Desktop View">
            <Monitor className="w-4 h-4" />
          </button>
          <button className="p-1.5 hover:bg-white/10 rounded transition text-gray-400" title="Tablet View">
            <Tablet className="w-4 h-4" />
          </button>
          <button className="p-1.5 hover:bg-white/10 rounded transition text-gray-400" title="Mobile View">
            <Smartphone className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={onRefresh}
          className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition text-sm font-medium"
          disabled={loading}
        >
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          Refresh
        </button>

        <button
          onClick={onClose}
          className="p-2 hover:bg-white/10 rounded-full transition"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
    </header>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  categories: ElementCategory[];
  selectedCategory: ComponentType | null;
  onCategorySelect: (cat: ComponentType | null) => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  stats: { pages: number; components: number; animations: number; skills: number };
}

function Sidebar({ collapsed, onToggle, categories, selectedCategory, onCategorySelect, searchTerm, onSearchChange, stats }: SidebarProps) {
  return (
    <aside className={cn(
      "border-r border-white/10 flex flex-col bg-[#0f0f12] transition-all duration-300",
      collapsed ? "w-16" : "w-72"
    )}>
      <div className="p-3 border-b border-white/10 flex items-center justify-between">
        {!collapsed && (
          <span className="text-sm font-medium text-gray-400">Element Library</span>
        )}
        <button
          onClick={onToggle}
          className="p-1.5 hover:bg-white/10 rounded transition"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* Search */}
          <div className="p-3 border-b border-white/10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder="Search elements..."
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Stats */}
          <div className="p-3 border-b border-white/10 grid grid-cols-2 gap-2">
            <div className="p-2 bg-blue-500/10 rounded-lg text-center">
              <div className="text-lg font-bold text-blue-400">{stats.pages}</div>
              <div className="text-[10px] text-gray-500">Pages</div>
            </div>
            <div className="p-2 bg-purple-500/10 rounded-lg text-center">
              <div className="text-lg font-bold text-purple-400">{stats.components}</div>
              <div className="text-[10px] text-gray-500">Components</div>
            </div>
            <div className="p-2 bg-green-500/10 rounded-lg text-center">
              <div className="text-lg font-bold text-green-400">{stats.animations}</div>
              <div className="text-[10px] text-gray-500">Animations</div>
            </div>
            <div className="p-2 bg-yellow-500/10 rounded-lg text-center">
              <div className="text-lg font-bold text-yellow-400">{stats.skills}</div>
              <div className="text-[10px] text-gray-500">Skills</div>
            </div>
          </div>

          {/* Categories */}
          <div className="flex-1 overflow-y-auto p-2">
            <button
              onClick={() => onCategorySelect(null)}
              className={cn(
                "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition",
                !selectedCategory ? "bg-blue-600 text-white" : "hover:bg-white/5 text-gray-400"
              )}
            >
              <Layers className="w-4 h-4" />
              <span>All Elements</span>
              <span className="ml-auto text-xs opacity-60">{stats.components}</span>
            </button>

            <div className="mt-2 space-y-1">
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => onCategorySelect(cat.id as ComponentType)}
                  className={cn(
                    "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition",
                    selectedCategory === cat.id ? "bg-white/10 text-white" : "hover:bg-white/5 text-gray-400"
                  )}
                >
                  {cat.icon}
                  <span className="truncate">{cat.name}</span>
                  <span className="ml-auto text-xs bg-white/10 px-1.5 rounded">{cat.count}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {collapsed && (
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <button
            onClick={() => onCategorySelect(null)}
            className={cn(
              "w-full p-2 rounded-lg transition flex items-center justify-center",
              !selectedCategory ? "bg-blue-600 text-white" : "hover:bg-white/5 text-gray-400"
            )}
            title="All Elements"
          >
            <Layers className="w-5 h-5" />
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => onCategorySelect(cat.id as ComponentType)}
              className={cn(
                "w-full p-2 rounded-lg transition flex items-center justify-center relative",
                selectedCategory === cat.id ? "bg-white/10 text-white" : "hover:bg-white/5 text-gray-400"
              )}
              title={`${cat.name} (${cat.count})`}
            >
              {cat.icon}
              {cat.count > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-blue-500 rounded-full text-[9px] flex items-center justify-center">
                  {cat.count}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}

interface TabBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

function TabBar({ activeTab, onTabChange }: TabBarProps) {
  const tabs = [
    { id: 'overview' as const, label: 'Overview', icon: Eye },
    { id: 'pages' as const, label: 'Pages', icon: Globe },
    { id: 'components' as const, label: 'Components', icon: Component },
    { id: 'animations' as const, label: 'Animations', icon: Sparkles },
    { id: 'design' as const, label: 'Design Tokens', icon: Palette },
    { id: 'prompt' as const, label: 'AI Prompt', icon: Wand2 },
    { id: 'json' as const, label: 'JSON Data', icon: FileJson },
  ];

  return (
    <div className="flex border-b border-white/10 bg-black/20 overflow-x-auto">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "flex-1 min-w-[100px] py-3 px-3 text-xs font-medium flex items-center justify-center gap-2 transition-all border-b-2 whitespace-nowrap",
            activeTab === tab.id
              ? "text-blue-400 border-blue-500 bg-blue-500/5"
              : "text-gray-500 border-transparent hover:text-gray-300 hover:bg-white/5"
          )}
        >
          <tab.icon className="w-3.5 h-3.5" />
          {tab.label}
        </button>
      ))}
    </div>
  );
}

// ============================================
// Panel Components
// ============================================

interface OverviewPanelProps {
  pages: PageAnalysis[];
  categories: ElementCategory[];
  onCategorySelect: (cat: ComponentType | null) => void;
  onComponentSelect: (id: string) => void;
  onTabChange: (tab: TabType) => void;
  onPageSelect: (pageId: string) => void;
}

function OverviewPanel({ pages, categories, onCategorySelect, onComponentSelect, onTabChange, onPageSelect }: OverviewPanelProps) {
  const totalComponents = pages.reduce((sum, p) => sum + p.components.length, 0);
  const totalAnimations = pages.reduce((sum, p) => sum + p.animations.length, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex-1 p-6 overflow-y-auto"
    >
      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <SummaryCard
          title="Pages Analyzed"
          value={pages.length}
          icon={<Globe className="w-5 h-5" />}
          color="blue"
          onClick={() => onTabChange('pages')}
        />
        <SummaryCard
          title="Components"
          value={totalComponents}
          icon={<Component className="w-5 h-5" />}
          color="purple"
          onClick={() => onTabChange('components')}
        />
        <SummaryCard
          title="Animations"
          value={totalAnimations}
          icon={<Sparkles className="w-5 h-5" />}
          color="green"
          onClick={() => onTabChange('animations')}
        />
        <SummaryCard
          title="Design Tokens"
          value={pages[0]?.designTokens.colors.length || 0}
          icon={<Palette className="w-5 h-5" />}
          color="yellow"
          onClick={() => onTabChange('design')}
        />
      </div>

      {/* Category Overview */}
      <h3 className="text-lg font-semibold mb-4">Element Categories</h3>
      <div className="grid grid-cols-4 gap-3 mb-8">
        {categories.slice(0, 8).map(cat => (
          <button
            key={cat.id}
            onClick={() => {
              onCategorySelect(cat.id as ComponentType);
              onTabChange('components');
            }}
            className="p-4 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition text-left"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-white/10 rounded-lg">{cat.icon}</div>
              <span className="text-2xl font-bold">{cat.count}</span>
            </div>
            <div className="text-sm font-medium">{cat.name}</div>
          </button>
        ))}
      </div>

      {/* Recent Pages */}
      <h3 className="text-lg font-semibold mb-4">Analyzed Pages</h3>
      <div className="grid grid-cols-2 gap-4">
        {pages.slice(0, 4).map(page => (
          <div
            key={page.id}
            className="p-4 bg-white/5 rounded-xl border border-white/10 hover:border-blue-500/30 transition cursor-pointer"
            onClick={() => {
              onPageSelect(page.id);
              onTabChange('pages');
            }}
          >
            <div className="flex items-start gap-4">
              {page.screenshot && (
                <img
                  src={page.screenshot}
                  alt={page.title}
                  className="w-24 h-16 object-cover rounded-lg bg-black"
                />
              )}
              <div className="flex-1 min-w-0">
                <h4 className="font-medium truncate">{page.title || 'Untitled'}</h4>
                <p className="text-xs text-gray-500 truncate">{page.url}</p>
                <div className="flex gap-3 mt-2 text-xs text-gray-400">
                  <span>{page.components.length} components</span>
                  <span>{page.animations.length} animations</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function SummaryCard({ title, value, icon, color, onClick }: { title: string; value: number; icon: React.ReactNode; color: string; onClick?: () => void }) {
  const colorClasses = {
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20 hover:border-blue-500/50',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20 hover:border-purple-500/50',
    green: 'bg-green-500/10 text-green-400 border-green-500/20 hover:border-green-500/50',
    yellow: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20 hover:border-yellow-500/50',
  };

  return (
    <div 
      onClick={onClick}
      className={cn(
        "p-4 rounded-xl border transition cursor-pointer", 
        colorClasses[color as keyof typeof colorClasses]
      )}
    >
      <div className="flex items-center justify-between">
        <div className="p-2 bg-white/10 rounded-lg">{icon}</div>
        <div className="text-3xl font-bold">{value}</div>
      </div>
      <div className="mt-2 text-sm opacity-80">{title}</div>
    </div>
  );
}

function PagesPanel({ pages, selectedPageId, onPageSelect }: { pages: PageAnalysis[]; selectedPageId: string | null; onPageSelect: (id: string) => void }) {
  const selectedPage = pages.find(p => p.id === selectedPageId);
  const [activeResourceTab, setActiveResourceTab] = useState<'preview' | 'html' | 'css' | 'js'>('preview');
  const [showCode, setShowCode] = useState(false);
  const [selectedFile, setSelectedFile] = useState<AnalyzedFile | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex overflow-hidden"
    >
      {/* Left: Page List */}
      <div className="w-80 border-r border-white/10 overflow-y-auto p-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">All Pages ({pages.length})</h3>
        <div className="space-y-2">
          {pages.map(page => (
            <div
              key={page.id}
              onClick={() => onPageSelect(page.id)}
              className={cn(
                "p-3 rounded-lg border transition cursor-pointer",
                selectedPageId === page.id
                  ? "bg-blue-500/10 border-blue-500/30"
                  : "bg-white/5 border-white/10 hover:border-white/20"
              )}
            >
              <div className="flex items-start gap-3">
                {page.screenshot && (
                  <img
                    src={page.screenshot}
                    alt={page.title}
                    className="w-16 h-10 object-cover object-top rounded bg-black flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-sm truncate">{page.title || 'Untitled'}</h4>
                  <p className="text-xs text-gray-500 truncate">{page.url}</p>
                  <div className="flex gap-2 mt-1 text-xs text-gray-400">
                    <span>{page.components.length} comp</span>
                    <span>{page.animations.length} anim</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Page Detail */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedPage ? (
          <>
            {/* Page Header */}
            <div className="p-4 border-b border-white/10">
              <h2 className="text-lg font-semibold truncate">{selectedPage.title || 'Untitled'}</h2>
              <div className="flex items-center gap-2 mt-1">
                <a
                  href={selectedPage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1"
                >
                  {selectedPage.url}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Resource Tabs */}
            <div className="flex items-center gap-2 p-4 border-b border-white/10">
              <button
                onClick={() => setActiveResourceTab('preview')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeResourceTab === 'preview' ? "bg-blue-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <Eye className="w-4 h-4" />
                Preview
              </button>
              <button
                onClick={() => setActiveResourceTab('html')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeResourceTab === 'html' ? "bg-orange-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <FileCode className="w-4 h-4" />
                HTML ({selectedPage.htmlFiles.length})
              </button>
              <button
                onClick={() => setActiveResourceTab('css')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeResourceTab === 'css' ? "bg-purple-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <Palette className="w-4 h-4" />
                CSS ({selectedPage.cssFiles.length})
              </button>
              <button
                onClick={() => setActiveResourceTab('js')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeResourceTab === 'js' ? "bg-yellow-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <Terminal className="w-4 h-4" />
                JS ({selectedPage.jsFiles.length})
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden">
              {activeResourceTab === 'preview' && (
                <div className="h-full p-4">
                  {selectedPage.screenshot ? (
                    <div className="h-full rounded-lg overflow-hidden border border-white/10">
                      <img
                        src={selectedPage.screenshot}
                        alt={selectedPage.title}
                        className="w-full h-full object-contain bg-black"
                      />
                    </div>
                  ) : selectedPage.htmlFiles[0]?.content ? (
                    <IsolatedPreview
                      html={selectedPage.htmlFiles[0].content}
                      css={selectedPage.cssFiles.map(f => f.content || '').join('\n')}
                      js={selectedPage.jsFiles.map(f => f.content || '').join('\n')}
                    />
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-500">
                      No preview available
                    </div>
                  )}
                </div>
              )}

              {activeResourceTab !== 'preview' && (
                <div className="h-full flex">
                  {/* File List */}
                  <div className="w-64 border-r border-white/10 overflow-y-auto p-3">
                    <h4 className="text-xs font-semibold text-gray-400 mb-2 uppercase">
                      {activeResourceTab.toUpperCase()} Files
                    </h4>
                    {(activeResourceTab === 'html' ? selectedPage.htmlFiles :
                      activeResourceTab === 'css' ? selectedPage.cssFiles :
                      selectedPage.jsFiles).map((file, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedFile(file)}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition truncate",
                          selectedFile?.path === file.path
                            ? "bg-blue-500/20 text-blue-300"
                            : "hover:bg-white/5"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">{file.name}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {(file.size / 1024).toFixed(1)} KB
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Code Viewer */}
                  <div className="flex-1 overflow-hidden">
                    {selectedFile ? (
                      <div className="h-full flex flex-col">
                        <div className="flex items-center justify-between p-3 border-b border-white/10">
                          <span className="text-sm font-medium">{selectedFile.name}</span>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(selectedFile.content || '');
                            }}
                            className="px-2 py-1 text-xs bg-white/10 hover:bg-white/20 rounded flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            Copy
                          </button>
                        </div>
                        <pre className="flex-1 p-4 overflow-auto text-xs font-mono bg-black/30">
                          {selectedFile.content || 'No content available'}
                        </pre>
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-500">
                        Select a file to view its content
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            Select a page to view details
          </div>
        )}
      </div>
    </motion.div>
  );
}

interface ComponentsPanelProps {
  components: ExtractedComponent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  previewViewport: 'desktop' | 'tablet' | 'mobile';
  onViewportChange: (viewport: 'desktop' | 'tablet' | 'mobile') => void;
}

function ComponentsPanel({ components, selectedId, onSelect, viewMode, onViewModeChange, previewViewport, onViewportChange }: ComponentsPanelProps) {
  const [activeCodeTab, setActiveCodeTab] = useState<'preview' | 'html' | 'css' | 'js' | 'prompt'>('preview');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const selectedComponent = components.find(c => c.id === selectedId);

  const handleCopyCode = useCallback((code: string, type: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(type);
    setTimeout(() => setCopiedCode(null), 2000);
  }, []);

  const generateAIPrompt = useCallback((comp: ExtractedComponent) => {
    return `Create a React component with the following specifications:

Component Name: ${comp.name}
Component Type: ${comp.type}
Selector: ${comp.selector}

HTML Structure:
\`\`\`html
${comp.html}
\`\`\`

CSS Styles:
\`\`\`css
${comp.css}
\`\`\`

${comp.js ? `JavaScript Logic:
\`\`\`javascript
${comp.js}
\`\`\`
` : ''}
Variants: ${comp.variants.length > 0 ? comp.variants.map(v => v.name).join(', ') : 'None'}
States: ${comp.states.length > 0 ? comp.states.map(s => s.state).join(', ') : 'Default only'}

Please implement this as a reusable React component with TypeScript and Tailwind CSS.`;
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex overflow-hidden"
    >
      {/* Left: Component List */}
      <div className="w-80 border-r border-white/10 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="p-3 border-b border-white/10 flex items-center justify-between">
          <span className="text-sm text-gray-400">{components.length} components</span>
          <div className="flex bg-white/5 rounded-lg p-1">
            <button
              onClick={() => onViewModeChange('grid')}
              className={cn("p-1.5 rounded transition", viewMode === 'grid' ? "bg-blue-600 text-white" : "text-gray-400")}
            >
              <Layout className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('list')}
              className={cn("p-1.5 rounded transition", viewMode === 'list' ? "bg-blue-600 text-white" : "text-gray-400")}
            >
              <FileText className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Component List */}
        <div className="flex-1 overflow-y-auto p-3">
          <div className={cn(viewMode === 'grid' ? "grid grid-cols-2 gap-2" : "space-y-2")}>
            {components.map(comp => (
              <div
                key={comp.id}
                onClick={() => onSelect(comp.id)}
                className={cn(
                  "group cursor-pointer transition rounded-lg border",
                  selectedId === comp.id
                    ? "bg-blue-500/10 border-blue-500/30"
                    : "bg-white/5 border-white/10 hover:border-white/20",
                  viewMode === 'grid' ? "p-2" : "p-2 flex items-center gap-3"
                )}
              >
                {viewMode === 'grid' ? (
                  <>
                    <div className="aspect-video bg-black/50 rounded mb-2 flex items-center justify-center text-gray-600 overflow-hidden">
                      {comp.preview ? (
                        <img src={comp.preview} alt={comp.name} className="w-full h-full object-contain" />
                      ) : (
                        <Code className="w-5 h-5" />
                      )}
                    </div>
                    <h4 className="text-xs font-medium truncate">{comp.name}</h4>
                    <span className="text-[10px] px-1.5 py-0.5 bg-blue-500/20 text-blue-400 rounded mt-1 inline-block">{comp.type}</span>
                  </>
                ) : (
                  <>
                    <div className="w-10 h-8 bg-black/50 rounded flex items-center justify-center shrink-0">
                      {comp.preview ? (
                        <img src={comp.preview} alt={comp.name} className="w-full h-full object-contain rounded" />
                      ) : (
                        <Code className="w-4 h-4 text-gray-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium truncate">{comp.name}</h4>
                      <p className="text-xs text-gray-500 truncate">{comp.selector}</p>
                    </div>
                    <span className="px-1.5 py-0.5 bg-white/10 rounded text-[10px] shrink-0">{comp.type}</span>
                  </>
                )}
              </div>
            ))}
          </div>
          {components.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Component className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No components detected</p>
            </div>
          )}
        </div>
      </div>

      {/* Right: Component Detail */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedComponent ? (
          <>
            {/* Component Header */}
            <div className="p-4 border-b border-white/10">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{selectedComponent.name}</h2>
                  <p className="text-sm text-gray-500">{selectedComponent.selector}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs">{selectedComponent.type}</span>
                  {selectedComponent.variants.length > 0 && (
                    <span className="px-2 py-1 bg-purple-500/20 text-purple-400 rounded text-xs">
                      {selectedComponent.variants.length} variants
                    </span>
                  )}
                  {selectedComponent.states.length > 0 && (
                    <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
                      {selectedComponent.states.length} states
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Code Tabs */}
            <div className="flex items-center gap-2 p-3 border-b border-white/10">
              <button
                onClick={() => setActiveCodeTab('preview')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeCodeTab === 'preview' ? "bg-blue-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <Eye className="w-4 h-4" />
                Preview
              </button>
              <button
                onClick={() => setActiveCodeTab('html')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeCodeTab === 'html' ? "bg-orange-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <FileCode className="w-4 h-4" />
                HTML
              </button>
              <button
                onClick={() => setActiveCodeTab('css')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeCodeTab === 'css' ? "bg-purple-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <Palette className="w-4 h-4" />
                CSS
              </button>
              {selectedComponent.js && (
                <button
                  onClick={() => setActiveCodeTab('js')}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                    activeCodeTab === 'js' ? "bg-yellow-600 text-white" : "bg-white/5 hover:bg-white/10"
                  )}
                >
                  <Terminal className="w-4 h-4" />
                  JS
                </button>
              )}
              <button
                onClick={() => setActiveCodeTab('prompt')}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition",
                  activeCodeTab === 'prompt' ? "bg-emerald-600 text-white" : "bg-white/5 hover:bg-white/10"
                )}
              >
                <Wand2 className="w-4 h-4" />
                AI Prompt
              </button>

              {/* Viewport Selector (for preview) */}
              {activeCodeTab === 'preview' && (
                <div className="ml-auto flex bg-white/5 rounded-lg p-1">
                  <button
                    onClick={() => onViewportChange('desktop')}
                    className={cn("p-1.5 rounded transition", previewViewport === 'desktop' ? "bg-blue-600 text-white" : "text-gray-400")}
                  >
                    <Monitor className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onViewportChange('tablet')}
                    className={cn("p-1.5 rounded transition", previewViewport === 'tablet' ? "bg-blue-600 text-white" : "text-gray-400")}
                  >
                    <Tablet className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onViewportChange('mobile')}
                    className={cn("p-1.5 rounded transition", previewViewport === 'mobile' ? "bg-blue-600 text-white" : "text-gray-400")}
                  >
                    <Smartphone className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden">
              {activeCodeTab === 'preview' && (
                <div className="h-full p-4">
                  <div
                    className={cn(
                      "h-full mx-auto rounded-lg overflow-hidden border border-white/10 bg-white",
                      previewViewport === 'desktop' && "w-full",
                      previewViewport === 'tablet' && "w-[768px]",
                      previewViewport === 'mobile' && "w-[375px]"
                    )}
                  >
                    <IsolatedPreview
                      html={selectedComponent.html}
                      css={selectedComponent.css}
                      js={selectedComponent.js}
                    />
                  </div>
                </div>
              )}

              {activeCodeTab === 'html' && (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-end p-2 border-b border-white/10">
                    <button
                      onClick={() => handleCopyCode(selectedComponent.html, 'html')}
                      className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded flex items-center gap-2"
                    >
                      {copiedCode === 'html' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                      {copiedCode === 'html' ? 'Copied!' : 'Copy HTML'}
                    </button>
                  </div>
                  <pre className="flex-1 p-4 overflow-auto text-xs font-mono bg-black/30 text-orange-300">
                    {selectedComponent.html}
                  </pre>
                </div>
              )}

              {activeCodeTab === 'css' && (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-end p-2 border-b border-white/10">
                    <button
                      onClick={() => handleCopyCode(selectedComponent.css, 'css')}
                      className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded flex items-center gap-2"
                    >
                      {copiedCode === 'css' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                      {copiedCode === 'css' ? 'Copied!' : 'Copy CSS'}
                    </button>
                  </div>
                  <pre className="flex-1 p-4 overflow-auto text-xs font-mono bg-black/30 text-purple-300">
                    {selectedComponent.css}
                  </pre>
                </div>
              )}

              {activeCodeTab === 'js' && selectedComponent.js && (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-end p-2 border-b border-white/10">
                    <button
                      onClick={() => handleCopyCode(selectedComponent.js || '', 'js')}
                      className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded flex items-center gap-2"
                    >
                      {copiedCode === 'js' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                      {copiedCode === 'js' ? 'Copied!' : 'Copy JS'}
                    </button>
                  </div>
                  <pre className="flex-1 p-4 overflow-auto text-xs font-mono bg-black/30 text-yellow-300">
                    {selectedComponent.js}
                  </pre>
                </div>
              )}

              {activeCodeTab === 'prompt' && (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-end p-2 border-b border-white/10">
                    <button
                      onClick={() => handleCopyCode(generateAIPrompt(selectedComponent), 'prompt')}
                      className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 rounded flex items-center gap-2"
                    >
                      {copiedCode === 'prompt' ? <Check className="w-3 h-3" /> : <Wand2 className="w-3 h-3" />}
                      {copiedCode === 'prompt' ? 'Copied!' : 'Copy AI Prompt'}
                    </button>
                  </div>
                  <pre className="flex-1 p-4 overflow-auto text-xs font-mono bg-black/30 text-emerald-300 whitespace-pre-wrap">
                    {generateAIPrompt(selectedComponent)}
                  </pre>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Component className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p>Select a component to view details</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function AnimationsPanel({ animations }: { animations: ExtractedAnimation[] }) {
  const [selectedAnimId, setSelectedAnimId] = useState<string | null>(animations[0]?.id || null);
  const [copiedAnim, setCopiedAnim] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const selectedAnim = animations.find(a => a.id === selectedAnimId);

  const handleCopy = useCallback((content: string, type: string) => {
    navigator.clipboard.writeText(content);
    setCopiedAnim(type);
    setTimeout(() => setCopiedAnim(null), 2000);
  }, []);

  const generateAnimPrompt = useCallback((anim: ExtractedAnimation) => {
    return `Create a Framer Motion animation with the following specifications:

Animation Name: ${anim.name}
Type: ${anim.type}
Duration: ${anim.duration}
Timing: ${anim.timing}
${anim.trigger ? `Trigger: ${anim.trigger}` : ''}

Original CSS:
\`\`\`css
${anim.css}
\`\`\`

${anim.keyframes && anim.keyframes.length > 0 ? `Keyframes:
${anim.keyframes.map(kf => `- ${kf.offset * 100}%: ${JSON.stringify(kf.properties)}`).join('\n')}
` : ''}

Please implement this as a Framer Motion animation in React with TypeScript. Include:
1. The motion component with appropriate variants
2. AnimatePresence for enter/exit animations if needed
3. Proper transition configuration
4. Usage example`;
  }, []);

  const generatePreviewHtml = useCallback((anim: ExtractedAnimation) => {
    return `<div class="preview-container" style="display: flex; align-items: center; justify-content: center; min-height: 200px; padding: 20px;">
  <div class="animated-element" style="width: 100px; height: 100px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px; ${isPlaying ? `animation: ${anim.name} ${anim.duration} ${anim.timing} infinite;` : ''}">
  </div>
</div>`;
  }, [isPlaying]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex overflow-hidden"
    >
      {/* Left: Animation List */}
      <div className="w-80 border-r border-white/10 flex flex-col overflow-hidden">
        <div className="p-3 border-b border-white/10">
          <span className="text-sm text-gray-400">{animations.length} animations</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {animations.map(anim => (
            <div
              key={anim.id}
              onClick={() => setSelectedAnimId(anim.id)}
              className={cn(
                "p-3 rounded-lg border cursor-pointer transition",
                selectedAnimId === anim.id
                  ? "bg-purple-500/10 border-purple-500/30"
                  : "bg-white/5 border-white/10 hover:border-white/20"
              )}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500/20 rounded-lg">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-medium truncate">{anim.name}</h4>
                  <p className="text-xs text-gray-500">{anim.type} • {anim.duration}</p>
                </div>
              </div>
            </div>
          ))}
          {animations.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No animations detected</p>
            </div>
          )}
        </div>
      </div>

      {/* Right: Animation Detail */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedAnim ? (
          <>
            {/* Header */}
            <div className="p-4 border-b border-white/10">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{selectedAnim.name}</h2>
                  <p className="text-sm text-gray-500">
                    {selectedAnim.type} • {selectedAnim.duration} • {selectedAnim.timing}
                    {selectedAnim.trigger && ` • trigger: ${selectedAnim.trigger}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-1 bg-purple-500/20 text-purple-400 rounded text-xs">{selectedAnim.type}</span>
                </div>
              </div>
            </div>

            {/* Preview */}
            <div className="p-4 border-b border-white/10">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-400">Preview</h3>
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs flex items-center gap-2"
                >
                  {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
              </div>
              <div className="h-48 rounded-lg overflow-hidden border border-white/10 bg-[#1a1a2e]">
                <IsolatedPreview
                  html={generatePreviewHtml(selectedAnim)}
                  css={selectedAnim.css}
                  js=""
                />
              </div>
            </div>

            {/* CSS Code */}
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between p-3 border-b border-white/10">
                <h3 className="text-sm font-medium text-gray-400">CSS Code</h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(selectedAnim.css, 'css')}
                    className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded flex items-center gap-2"
                  >
                    {copiedAnim === 'css' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                    {copiedAnim === 'css' ? 'Copied!' : 'Copy CSS'}
                  </button>
                  <button
                    onClick={() => handleCopy(generateAnimPrompt(selectedAnim), 'prompt')}
                    className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 rounded flex items-center gap-2"
                  >
                    {copiedAnim === 'prompt' ? <Check className="w-3 h-3" /> : <Wand2 className="w-3 h-3" />}
                    {copiedAnim === 'prompt' ? 'Copied!' : 'Copy AI Prompt'}
                  </button>
                </div>
              </div>
              <pre className="flex-1 p-4 overflow-auto text-xs font-mono bg-black/30 text-purple-300">
                {selectedAnim.css}
              </pre>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p>Select an animation to view details</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function DesignPanel({ tokens }: { tokens: DesignTokens }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'colors' | 'typography' | 'spacing' | 'shadows' | 'all'>('all');

  const handleCopy = useCallback((content: string, type: string) => {
    navigator.clipboard.writeText(content);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  const tokensToJson = useCallback(() => {
    return JSON.stringify(tokens, null, 2);
  }, [tokens]);

  const generateTailwindConfig = useCallback(() => {
    const config = {
      colors: tokens.colors.reduce((acc, c) => ({ ...acc, [c.name]: c.value }), {}),
      fontFamily: tokens.typography.reduce((acc, t) => ({ ...acc, [t.name]: [t.fontFamily] }), {}),
      fontSize: tokens.typography.reduce((acc, t) => ({ ...acc, [t.name]: t.fontSize }), {}),
      spacing: tokens.spacing.reduce((acc, s) => ({ ...acc, [s.name]: s.value }), {}),
      boxShadow: tokens.shadows.reduce((acc, s) => ({ ...acc, [s.name]: s.value }), {}),
    };
    return `// tailwind.config.js
module.exports = {
  theme: {
    extend: ${JSON.stringify(config, null, 6).replace(/"([^"]+)":/g, '$1:')}
    }
  }
}`;
  }, [tokens]);

  const generateAIPrompt = useCallback(() => {
    return `Create a design system with the following tokens:

## Colors (${tokens.colors.length} tokens)
${tokens.colors.map(c => `- ${c.name}: ${c.value}${c.usage.length > 0 ? ` (used for: ${c.usage.join(', ')})` : ''}`).join('\n')}

## Typography (${tokens.typography.length} styles)
${tokens.typography.map(t => `- ${t.name}: ${t.fontFamily}, ${t.fontSize}, ${t.fontWeight}, line-height: ${t.lineHeight}`).join('\n')}

## Spacing (${tokens.spacing.length} values)
${tokens.spacing.map(s => `- ${s.name}: ${s.value} (${s.pixelValue}px)`).join('\n')}

## Shadows (${tokens.shadows.length} styles)
${tokens.shadows.map(s => `- ${s.name}: ${s.value}${s.usage ? ` (${s.usage})` : ''}`).join('\n')}

Please implement this design system for a React + Tailwind CSS project. Include:
1. Tailwind config extensions
2. CSS variables for colors
3. Typography utility classes
4. Reusable shadow utilities`;
  }, [tokens]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col overflow-hidden"
    >
      {/* Header with Copy Buttons */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between flex-wrap gap-3">
        <div className="flex bg-white/5 rounded-lg p-1">
          <button
            onClick={() => setActiveSection('all')}
            className={cn("px-3 py-1.5 rounded text-xs transition", activeSection === 'all' ? "bg-blue-600 text-white" : "text-gray-400")}
          >
            All
          </button>
          <button
            onClick={() => setActiveSection('colors')}
            className={cn("px-3 py-1.5 rounded text-xs transition", activeSection === 'colors' ? "bg-blue-600 text-white" : "text-gray-400")}
          >
            Colors
          </button>
          <button
            onClick={() => setActiveSection('typography')}
            className={cn("px-3 py-1.5 rounded text-xs transition", activeSection === 'typography' ? "bg-blue-600 text-white" : "text-gray-400")}
          >
            Typography
          </button>
          <button
            onClick={() => setActiveSection('spacing')}
            className={cn("px-3 py-1.5 rounded text-xs transition", activeSection === 'spacing' ? "bg-blue-600 text-white" : "text-gray-400")}
          >
            Spacing
          </button>
          <button
            onClick={() => setActiveSection('shadows')}
            className={cn("px-3 py-1.5 rounded text-xs transition", activeSection === 'shadows' ? "bg-blue-600 text-white" : "text-gray-400")}
          >
            Shadows
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleCopy(tokensToJson(), 'json')}
            className="px-3 py-1.5 text-xs bg-white/10 hover:bg-white/20 rounded flex items-center gap-2"
          >
            {copied === 'json' ? <Check className="w-3 h-3 text-green-400" /> : <FileJson className="w-3 h-3" />}
            {copied === 'json' ? 'Copied!' : 'Copy JSON'}
          </button>
          <button
            onClick={() => handleCopy(generateTailwindConfig(), 'tailwind')}
            className="px-3 py-1.5 text-xs bg-blue-600 hover:bg-blue-500 rounded flex items-center gap-2"
          >
            {copied === 'tailwind' ? <Check className="w-3 h-3" /> : <Code className="w-3 h-3" />}
            {copied === 'tailwind' ? 'Copied!' : 'Copy Tailwind Config'}
          </button>
          <button
            onClick={() => handleCopy(generateAIPrompt(), 'prompt')}
            className="px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 rounded flex items-center gap-2"
          >
            {copied === 'prompt' ? <Check className="w-3 h-3" /> : <Wand2 className="w-3 h-3" />}
            {copied === 'prompt' ? 'Copied!' : 'Copy AI Prompt'}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Colors */}
        {(activeSection === 'all' || activeSection === 'colors') && (
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Palette className="w-5 h-5 text-blue-400" />
                Color Palette ({tokens.colors.length})
              </h3>
              <button
                onClick={() => handleCopy(JSON.stringify(tokens.colors, null, 2), 'colors')}
                className="px-2 py-1 text-xs bg-white/5 hover:bg-white/10 rounded flex items-center gap-1"
              >
                {copied === 'colors' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            <div className="grid grid-cols-6 gap-3">
              {tokens.colors.map((color, i) => (
                <div
                  key={i}
                  className="group cursor-pointer"
                  onClick={() => handleCopy(color.value, `color-${i}`)}
                >
                  <div
                    className="h-16 rounded-lg border border-white/10 mb-2 transition group-hover:scale-105 group-hover:border-white/30 relative"
                    style={{ backgroundColor: color.value }}
                  >
                    {copied === `color-${i}` && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg">
                        <Check className="w-4 h-4 text-green-400" />
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-medium truncate">{color.name}</p>
                  <p className="text-[10px] text-gray-500 font-mono">{color.value}</p>
                </div>
              ))}
            </div>
            {tokens.colors.length === 0 && (
              <p className="text-center text-gray-500 py-4 text-sm">No color tokens detected</p>
            )}
          </section>
        )}

        {/* Typography */}
        {(activeSection === 'all' || activeSection === 'typography') && (
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Type className="w-5 h-5 text-purple-400" />
                Typography ({tokens.typography.length})
              </h3>
              <button
                onClick={() => handleCopy(JSON.stringify(tokens.typography, null, 2), 'typography')}
                className="px-2 py-1 text-xs bg-white/5 hover:bg-white/10 rounded flex items-center gap-1"
              >
                {copied === 'typography' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {tokens.typography.map((typo, i) => (
                <div
                  key={i}
                  className="p-4 bg-white/5 rounded-lg border border-white/10 cursor-pointer hover:border-white/20 transition relative group"
                  onClick={() => handleCopy(`font-family: ${typo.fontFamily}; font-size: ${typo.fontSize}; font-weight: ${typo.fontWeight}; line-height: ${typo.lineHeight};`, `typo-${i}`)}
                >
                  <p className="text-xs text-purple-400 mb-2">{typo.name}</p>
                  <p
                    style={{
                      fontFamily: typo.fontFamily,
                      fontSize: typo.fontSize,
                      fontWeight: typo.fontWeight,
                      lineHeight: typo.lineHeight
                    }}
                    className="truncate"
                  >
                    Aa Bb Cc Dd 123
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    {typo.fontFamily} • {typo.fontSize} • {typo.fontWeight}
                  </p>
                  {copied === `typo-${i}` && (
                    <div className="absolute top-2 right-2">
                      <Check className="w-4 h-4 text-green-400" />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {tokens.typography.length === 0 && (
              <p className="text-center text-gray-500 py-4 text-sm">No typography tokens detected</p>
            )}
          </section>
        )}

        {/* Spacing */}
        {(activeSection === 'all' || activeSection === 'spacing') && (
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Box className="w-5 h-5 text-green-400" />
                Spacing Scale ({tokens.spacing.length})
              </h3>
              <button
                onClick={() => handleCopy(JSON.stringify(tokens.spacing, null, 2), 'spacing')}
                className="px-2 py-1 text-xs bg-white/5 hover:bg-white/10 rounded flex items-center gap-1"
              >
                {copied === 'spacing' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              {tokens.spacing.map((space, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 p-2 bg-white/5 rounded-lg cursor-pointer hover:bg-white/10 transition"
                  onClick={() => handleCopy(space.value, `space-${i}`)}
                >
                  <div
                    className="bg-green-500/30 rounded"
                    style={{ width: Math.min(space.pixelValue, 100), height: 24 }}
                  />
                  <span className="text-xs">{space.name}</span>
                  <span className="text-[10px] text-gray-500">{space.value}</span>
                  {copied === `space-${i}` && <Check className="w-3 h-3 text-green-400" />}
                </div>
              ))}
            </div>
            {tokens.spacing.length === 0 && (
              <p className="text-center text-gray-500 py-4 text-sm">No spacing tokens detected</p>
            )}
          </section>
        )}

        {/* Shadows */}
        {(activeSection === 'all' || activeSection === 'shadows') && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Layers className="w-5 h-5 text-yellow-400" />
                Shadows ({tokens.shadows.length})
              </h3>
              <button
                onClick={() => handleCopy(JSON.stringify(tokens.shadows, null, 2), 'shadows')}
                className="px-2 py-1 text-xs bg-white/5 hover:bg-white/10 rounded flex items-center gap-1"
              >
                {copied === 'shadows' ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-4">
              {tokens.shadows.map((shadow, i) => (
                <div
                  key={i}
                  className="h-20 bg-white rounded-lg flex items-center justify-center cursor-pointer transition hover:scale-105 relative"
                  style={{ boxShadow: shadow.value }}
                  onClick={() => handleCopy(shadow.value, `shadow-${i}`)}
                >
                  <span className="text-xs text-gray-800">{shadow.name}</span>
                  {copied === `shadow-${i}` && (
                    <div className="absolute top-1 right-1">
                      <Check className="w-4 h-4 text-green-500" />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {tokens.shadows.length === 0 && (
              <p className="text-center text-gray-500 py-4 text-sm">No shadow tokens detected</p>
            )}
          </section>
        )}
      </div>
    </motion.div>
  );
}

interface PromptPanelProps {
  selectedComponent: ExtractedComponent | null;
  generateComponentPrompt: (comp: ExtractedComponent) => string;
  generateFullProjectPrompt: () => string;
  onCopy: (text: string, id: string) => void;
  copied: string | null;
  copyProgress: number;
  onCopyAll: () => void;
}

function PromptPanel({ selectedComponent, generateComponentPrompt, generateFullProjectPrompt, onCopy, copied, copyProgress, onCopyAll }: PromptPanelProps) {
  const [promptType, setPromptType] = useState<'component' | 'full'>('full');
  const prompt = promptType === 'component' && selectedComponent
    ? generateComponentPrompt(selectedComponent)
    : generateFullProjectPrompt();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col overflow-hidden"
    >
      {/* Controls */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex bg-white/5 rounded-lg p-1">
          <button
            onClick={() => setPromptType('full')}
            className={cn(
              "px-4 py-2 rounded text-sm font-medium transition",
              promptType === 'full' ? "bg-blue-600 text-white" : "text-gray-400"
            )}
          >
            Full Project
          </button>
          <button
            onClick={() => setPromptType('component')}
            disabled={!selectedComponent}
            className={cn(
              "px-4 py-2 rounded text-sm font-medium transition",
              promptType === 'component' ? "bg-blue-600 text-white" : "text-gray-400",
              !selectedComponent && "opacity-50 cursor-not-allowed"
            )}
          >
            Component
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => onCopy(prompt, 'prompt')}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 rounded-lg transition font-medium"
          >
            {copied === 'prompt' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied === 'prompt' ? 'Copied!' : 'Copy Prompt'}
          </button>
          <button
            onClick={onCopyAll}
            className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition font-medium"
          >
            {copied === 'all-data' ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            {copyProgress > 0 && copyProgress < 100 ? `${copyProgress}%` : 'Export All'}
          </button>
        </div>
      </div>

      {/* Prompt Preview */}
      <div className="flex-1 overflow-y-auto p-4 bg-black/30">
        <pre className="font-mono text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">
          {prompt}
        </pre>
      </div>

      {/* Info */}
      <div className="p-3 border-t border-white/10 bg-blue-500/5 text-xs text-blue-300 flex items-center gap-2">
        <Info className="w-4 h-4" />
        <span>
          {promptType === 'full'
            ? 'This prompt will help AI reconstruct the entire website with 99% accuracy'
            : selectedComponent
              ? `Component: ${selectedComponent.name} (${selectedComponent.type})`
              : 'Select a component to generate a specific prompt'}
        </span>
      </div>
    </motion.div>
  );
}

function JsonPanel({ data, onCopy, copied }: { data: any; onCopy: (text: string, id: string) => void; copied: string | null }) {
  const jsonString = JSON.stringify(data, null, 2);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col overflow-hidden"
    >
      <div className="p-3 border-b border-white/10 flex items-center justify-between">
        <span className="text-sm text-gray-400">
          {(jsonString.length / 1024).toFixed(1)} KB
        </span>
        <button
          onClick={() => onCopy(jsonString, 'json')}
          className="flex items-center gap-2 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded transition text-sm"
        >
          {copied === 'json' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied === 'json' ? 'Copied!' : 'Copy JSON'}
        </button>
      </div>
      <div className="flex-1 overflow-auto p-4 bg-black/30">
        <pre className="font-mono text-[10px] text-green-400 whitespace-pre leading-relaxed">
          {jsonString}
        </pre>
      </div>
    </motion.div>
  );
}

interface ComponentDetailPanelProps {
  component: ExtractedComponent;
  onClose: () => void;
  previewViewport: 'desktop' | 'tablet' | 'mobile';
  generatePrompt: (comp: ExtractedComponent) => string;
  onCopy: (text: string, id: string) => void;
  copied: string | null;
}

function ComponentDetailPanel({ component, onClose, previewViewport, generatePrompt, onCopy, copied }: ComponentDetailPanelProps) {
  const [activeDetailTab, setActiveDetailTab] = useState<'preview' | 'html' | 'css' | 'prompt'>('preview');

  return (
    <div className="w-[500px] border-l border-white/10 flex flex-col bg-[#0f0f12]">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg">
            <Component className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="font-semibold">{component.name}</h3>
            <p className="text-xs text-gray-500">{component.type} • {component.selector}</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded transition">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Detail Tabs */}
      <div className="flex border-b border-white/10">
        {(['preview', 'html', 'css', 'prompt'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveDetailTab(tab)}
            className={cn(
              "flex-1 py-2 text-xs font-medium transition border-b-2",
              activeDetailTab === tab
                ? "text-blue-400 border-blue-500"
                : "text-gray-500 border-transparent hover:text-gray-300"
            )}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeDetailTab === 'preview' && (
          <div className="p-4">
            <div className="bg-white rounded-lg overflow-hidden">
              <IsolatedPreview
                html={component.html}
                css={component.css}
                js={component.js || ''}
                viewport={previewViewport}
                height={300}
                showToolbar={false}
              />
            </div>
            {component.states.length > 0 && (
              <div className="mt-4">
                <h4 className="text-sm font-medium mb-2">States</h4>
                <div className="flex flex-wrap gap-2">
                  {component.states.map(state => (
                    <span key={state.state} className="px-2 py-1 bg-white/10 rounded text-xs">
                      {state.state}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeDetailTab === 'html' && (
          <div className="p-4">
            <div className="flex justify-end mb-2">
              <button
                onClick={() => onCopy(component.html, `html-${component.id}`)}
                className="flex items-center gap-1 px-2 py-1 bg-white/10 hover:bg-white/20 rounded text-xs transition"
              >
                {copied === `html-${component.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                Copy
              </button>
            </div>
            <pre className="p-3 bg-black/50 rounded-lg text-xs text-blue-300 overflow-auto max-h-[400px]">
              <code>{component.html}</code>
            </pre>
          </div>
        )}

        {activeDetailTab === 'css' && (
          <div className="p-4">
            <div className="flex justify-end mb-2">
              <button
                onClick={() => onCopy(component.css, `css-${component.id}`)}
                className="flex items-center gap-1 px-2 py-1 bg-white/10 hover:bg-white/20 rounded text-xs transition"
              >
                {copied === `css-${component.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                Copy
              </button>
            </div>
            <pre className="p-3 bg-black/50 rounded-lg text-xs text-green-300 overflow-auto max-h-[400px]">
              <code>{component.css}</code>
            </pre>
          </div>
        )}

        {activeDetailTab === 'prompt' && (
          <div className="p-4">
            <div className="flex justify-end mb-2">
              <button
                onClick={() => onCopy(generatePrompt(component), `prompt-${component.id}`)}
                className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-blue-600 rounded text-xs font-medium transition"
              >
                {copied === `prompt-${component.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                Copy AI Prompt
              </button>
            </div>
            <pre className="p-3 bg-black/50 rounded-lg text-xs text-gray-300 overflow-auto max-h-[400px] whitespace-pre-wrap">
              {generatePrompt(component)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
