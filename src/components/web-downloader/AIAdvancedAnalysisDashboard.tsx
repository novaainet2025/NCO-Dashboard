/**
 * AI Advanced Analysis Dashboard (v3.0)
 *
 * 통합 웹사이트 분석 및 인터랙티브 스킬 추출 도구
 * - 전체 페이지 통합 시각화 (Multi-page grid)
 * - 인-브라우저 요소 선택 및 스킬 추출 (Interactive Canvas)
 * - 세밀한 컴포넌트 분류 (Nav, Hero, Footer, Card 등)
 * - AI 호환 고해상도 프롬프트 생성
 *
 * VIBE-2: 컴포넌트 분리 적용 (2026-01-16)
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  X,
  RefreshCw,
  Layers,
  ChevronRight,
  ChevronDown,
  Box,
  Sparkles,
  Loader2,
  Navigation,
  Layout,
  Grid,
  MousePointer2,
  Target,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import AISkillExtractionCanvas from '@/components/web-downloader/AISkillExtractionCanvas';

// Import types and utilities from modular structure
import type {
  PageAnalysis,
  ExtractedComponent,
  AIAdvancedAnalysisDashboardProps,
  TabType,
  ElementSelection,
  ComponentMetadata,
} from './ai-analysis/types';
import {
  classifyElementType,
  deduplicateComponents,
  groupComponentsByType,
  DEFAULT_EXPANDED_GROUPS,
} from './ai-analysis/utils';
import {
  TabButton,
  ActionButton,
  ProjectView,
  ComponentCard,
  ComponentDetailView,
  DesignTokensView,
  AIPromptView,
} from './ai-analysis/components';

import { systemLogger } from '@/lib/logger';
export default function AIAdvancedAnalysisDashboard({ taskId, onClose }: AIAdvancedAnalysisDashboardProps) {
  // DEBUG: Component mounted marker
  systemLogger.info('[AIAdvancedAnalysis] Component render - v3 (modular) - ' + new Date().toISOString());

  // Data State
  const [pages, setPages] = useState<PageAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // UI State
  const [activeTab, setActiveTab] = useState<TabType>('project');
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);

  // Interactive Selection State
  const [lastSelection, setLastSelection] = useState<ElementSelection | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [analyzingAll, setAnalyzingAll] = useState(false);

  // Track expanded groups in sidebar
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(DEFAULT_EXPANDED_GROUPS);

  const toggleGroup = (groupKey: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  };

  // Targeted Extraction
  const handleExtractElement = async (type: string) => {
    if (!lastSelection || !selectedPage) return;

    setExtracting(true);
    try {
      const response = await fetch(`/api/downloader/tasks/${selectedPage.id}/extract-element`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file: 'index.html',
          selector: lastSelection.selector,
          type,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.component) {
          setPages((prev) =>
            prev.map((p) => {
              if (p.id === selectedPage.id) {
                return {
                  ...p,
                  components: [data.component, ...p.components],
                };
              }
              return p;
            })
          );
          setLastSelection(null);
          setActiveTab('components');
          setSelectedComponentId(data.component.id);
        }
      }
    } catch (err) {
      systemLogger.error('Extraction failed:', err);
    } finally {
      setExtracting(false);
    }
  };

  const handleAnalyzeAll = async () => {
    setAnalyzingAll(true);
    try {
      const response = await fetch('/api/web-downloader/analyze-all', { method: 'POST' });
      if (response.ok) {
        setTimeout(fetchAnalysis, 2000);
      }
    } catch (err) {
      systemLogger.error('Batch analysis failed:', err);
    } finally {
      setAnalyzingAll(false);
    }
  };

  // Data Fetching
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
      } else if (data.id) {
        setPages([data]);
        setSelectedPageId(data.id);
      } else if (Array.isArray(data)) {
        setPages(data);
        if (data.length > 0) setSelectedPageId(data[0].id);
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

  const selectedPage = useMemo(
    () => pages.find((p) => p.id === selectedPageId) || pages[0] || null,
    [pages, selectedPageId]
  );

  const allComponents = useMemo(() => {
    const rawComponents = pages.flatMap((p) => p.components);
    return deduplicateComponents(rawComponents, pages);
  }, [pages]);

  const groupedComponents = useMemo(() => groupComponentsByType(allComponents), [allComponents]);

  // ============================================
  // Render
  // ============================================

  if (loading && pages.length === 0) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0a0c] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
          <p className="text-gray-400 animate-pulse font-medium">Initializing AI Analysis Engine...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0c] text-gray-200 flex flex-col font-sans overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0f0f12] z-20">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-gradient-to-br from-blue-600/30 to-purple-600/30 rounded-lg border border-blue-500/20">
            <Sparkles className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              AI Skill Extractor{' '}
              <span className="text-xs px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-full">
                v3.0
              </span>
            </h1>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest font-semibold">
              {pages.length} Pages &bull; {allComponents.length} Extracted Elements
            </p>
          </div>
        </div>

        <nav className="flex bg-white/5 rounded-xl p-1 border border-white/10">
          <TabButton
            active={activeTab === 'project'}
            onClick={() => setActiveTab('project')}
            icon={<Grid className="w-4 h-4" />}
            label="Project View"
          />
          <TabButton
            active={activeTab === 'canvas'}
            onClick={() => setActiveTab('canvas')}
            icon={<MousePointer2 className="w-4 h-4" />}
            label="Interactive Canvas"
          />
          <TabButton
            active={activeTab === 'components'}
            onClick={() => setActiveTab('components')}
            icon={<Box className="w-4 h-4" />}
            label="Element Library"
          />
        </nav>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition text-sm font-medium"
            disabled={refreshing}
          >
            <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
            Refresh
          </button>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition bg-white/5 border border-white/10"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'project' && (
            <ProjectView
              key="project"
              pages={pages}
              onPageSelect={(id) => {
                setSelectedPageId(id);
                setActiveTab('canvas');
              }}
              onAnalyzeAll={handleAnalyzeAll}
              analyzingAll={analyzingAll}
            />
          )}

          {activeTab === 'canvas' && selectedPage && (
            <div key="canvas" className="flex-1 flex flex-col overflow-hidden">
              <AISkillExtractionCanvas
                taskId={selectedPage.taskId || selectedPage.id}
                url={selectedPage.url}
                initialFile={selectedPage.file || 'index.html'}
                onElementSelect={(el) => {
                  setLastSelection(el as ElementSelection);
                }}
              />
            </div>
          )}

          {activeTab === 'components' && (
            <div key="components" className="flex-1 flex overflow-hidden">
              <div className="w-80 border-r border-white/10 bg-[#0f0f12] flex flex-col">
                <div className="p-4 border-b border-white/10">
                  <h3 className="text-sm font-bold text-gray-400 uppercase tracking-tight">Element Library</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {/* All Elements button */}
                  <button
                    onClick={() => setSelectedComponentId(null)}
                    className={cn(
                      'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition mb-3',
                      !selectedComponentId ? 'bg-blue-600 text-white' : 'hover:bg-white/5 text-gray-300'
                    )}
                  >
                    <Layers className="w-4 h-4" />
                    <span>All Elements</span>
                    <span className="ml-auto text-xs opacity-60">({allComponents.length})</span>
                  </button>

                  {/* Grouped components by type */}
                  {Array.from(groupedComponents.entries()).map(([groupKey, groupItems]) => (
                    <div key={groupKey} className="mb-2">
                      <button
                        onClick={() => toggleGroup(groupKey)}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-semibold transition hover:bg-white/5 text-gray-300"
                      >
                        {expandedGroups.has(groupKey) ? (
                          <ChevronDown className="w-3 h-3 text-gray-500" />
                        ) : (
                          <ChevronRight className="w-3 h-3 text-gray-500" />
                        )}
                        <span className="uppercase tracking-wide">{groupKey}</span>
                        <span className="ml-auto text-[10px] text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">
                          {groupItems.length}
                        </span>
                      </button>

                      {expandedGroups.has(groupKey) && (
                        <div className="ml-2 mt-1 border-l border-white/5 pl-2">
                          {groupItems.map((comp) => {
                            const pageCount = (comp.metadata as ComponentMetadata)?.pageCount || 1;
                            return (
                              <button
                                key={comp.id}
                                onClick={() => setSelectedComponentId(comp.id)}
                                className={cn(
                                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition mb-0.5',
                                  selectedComponentId === comp.id
                                    ? 'bg-blue-500/20 text-white border border-blue-500/30'
                                    : 'hover:bg-white/5 text-gray-300'
                                )}
                              >
                                <Box className="w-3 h-3 flex-shrink-0" />
                                <span className="truncate flex-1 text-left">{comp.name}</span>
                                {pageCount > 1 && (
                                  <span
                                    className="text-[9px] bg-purple-500/20 text-purple-300 px-1 py-0.5 rounded"
                                    title={`Appears on ${pageCount} pages`}
                                  >
                                    x{pageCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Empty state */}
                  {allComponents.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <Box className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-xs">No elements extracted yet</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex-1 p-6 overflow-y-auto bg-[#141418]">
                {selectedComponentId ? (
                  <ComponentDetailView
                    component={allComponents.find((c) => c.id === selectedComponentId)!}
                    taskId={selectedPage?.taskId || taskId}
                    sourceUrl={selectedPage?.url}
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {allComponents.map((comp) => (
                      <ComponentCard key={comp.id} component={comp} onSelect={() => setSelectedComponentId(comp.id)} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'design' && selectedPage && <DesignTokensView tokens={selectedPage.designTokens} />}

          {activeTab === 'prompt' && selectedPage && (
            <AIPromptView
              selectedComponent={allComponents.find((c) => c.id === selectedComponentId)}
              allComponents={allComponents}
              page={selectedPage}
            />
          )}

          {activeTab === 'json' && (
            <div key="json" className="flex-1 p-6 overflow-hidden flex flex-col">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Raw Analysis Data</h3>
                <button className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-sm transition">
                  Copy JSON
                </button>
              </div>
              <pre className="flex-1 bg-black/40 rounded-xl p-6 font-mono text-xs text-blue-300 overflow-auto border border-white/5">
                {JSON.stringify(pages, null, 2)}
              </pre>
            </div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating Selection Info / Action Panel */}
      {activeTab === 'canvas' && lastSelection && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1a1a1e] border border-blue-500/30 rounded-2xl shadow-2xl p-4 flex items-center gap-6 min-w-[600px]">
          <div className="flex items-center gap-3 pr-6 border-r border-white/10">
            <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center border border-blue-500/30">
              <Target className="w-6 h-6 text-blue-400" />
            </div>
            <div className="max-w-md">
              <h4 className="text-sm font-bold text-white">
                Selected: &lt;{lastSelection.tagName}&gt;
              </h4>
              <div className="flex items-center gap-1 mt-1 overflow-hidden">
                {lastSelection.breadcrumbs?.slice(-4).map((bc, i) => (
                  <React.Fragment key={i}>
                    <span className="text-[9px] text-gray-500 px-1.5 py-0.5 bg-white/5 rounded border border-white/5 whitespace-nowrap">
                      {bc.tagName}
                    </span>
                    {i < Math.min(lastSelection.breadcrumbs?.length || 0, 4) - 1 && (
                      <ChevronRight className="w-2 h-2 text-gray-700" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1 flex items-center gap-2">
            <ActionButton
              label="Extract as Hero"
              icon={extracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-yellow-400" />}
              onClick={() => handleExtractElement('hero')}
            />
            <ActionButton
              label="Extract as Nav"
              icon={extracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3 text-blue-400" />}
              onClick={() => handleExtractElement('navigation')}
            />
            <ActionButton
              label="Extract as Footer"
              icon={extracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Layout className="w-3 h-3 text-purple-400" />}
              onClick={() => handleExtractElement('footer')}
            />
            <ActionButton
              label="Extract as Card"
              icon={extracting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Box className="w-3 h-3 text-green-400" />}
              onClick={() => handleExtractElement('card')}
            />
          </div>

          <button onClick={() => setLastSelection(null)} className="p-2 hover:bg-white/10 rounded-lg text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}
