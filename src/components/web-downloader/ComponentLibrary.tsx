/**
 * NCO Web Downloader - Component Library UI (Phase 5)
 *
 * 컴포넌트 라이브러리 메인 UI
 * - 그리드/리스트 뷰 전환
 * - 썸네일 표시
 * - 검색 및 필터 (카테고리, 태그, 품질 점수)
 * - 컴포넌트 상세 모달 (코드 뷰어, Props 문서, 사용 예시)
 * - 컴포넌트 미리보기 (iframe 샌드박스)
 * - 반응형 뷰포트 선택 (desktop, tablet, mobile)
 * - 다크/라이트 모드 전환
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Grid3x3,
  List,
  Filter,
  Star,
  Download,
  Eye,
  Code,
  FileText,
  Tag,
  Monitor,
  Tablet,
  Smartphone,
  Sun,
  Moon,
  X,
  ChevronDown,
  SlidersHorizontal,
  TrendingUp,
  Clock,
  Sparkles,
  Copy,
  ExternalLink,
  RefreshCw,
  Package,
  Layers,
  Trash2,
  Edit,
  BookMarked,
  Settings,
  ArrowUpDown,
  Maximize2,
} from 'lucide-react';
import ComponentPreviewPage from './ComponentPreviewPage';
import { generatePreviewHtml } from '@/lib/web-downloader/preview-utils';
import VisualComparisonModal from './VisualComparisonModal';

import { systemLogger } from '@/lib/logger';
// Types from component-registry.ts
interface ComponentRegistryEntry {
  component: {
    id: string;
    name: string;
    category: string;
    tags: string[];
    html: string;
    css: string;
    reactCode: string;
    props: {
      variables: Array<{
        name: string;
        type: string;
        defaultValue: any;
        path: string;
        description?: string;
      }>;
    };
    metadata: {
      complexity: number;
      accessibility: {
        hasAltTexts: boolean;
        hasAriaLabels: boolean;
        hasSemanticHTML: boolean;
      };
    };
  };
  thumbnail?: string;
  sourceUrl?: string;
  createdAt: number;
  updatedAt: number;
  version: number;
  usage: {
    count: number;
    lastUsed?: number;
    projects: string[];
  };
  quality: {
    score: number;
    accessibility: number;
    performance: number;
    maintainability: number;
    issues: string[];
  };
}

interface ComponentLibraryProps {
  onClose?: () => void;
}

type ViewMode = 'grid' | 'list';
type SortBy = 'name' | 'quality' | 'usage' | 'recent';
type Viewport = 'desktop' | 'tablet' | 'mobile';

export function ComponentLibrary({ onClose }: ComponentLibraryProps) {
  // View state
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortBy>('recent');
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Data state
  const [components, setComponents] = useState<ComponentRegistryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [minQuality, setMinQuality] = useState(0);
  const [maxComplexity, setMaxComplexity] = useState(10);
  const [showFilters, setShowFilters] = useState(false);

  // Detail modal state
  const [selectedComponent, setSelectedComponent] = useState<ComponentRegistryEntry | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'preview' | 'code' | 'props' | 'usage'>('preview');
  const [showFullPreview, setShowFullPreview] = useState(false);

  // Load components
  useEffect(() => {
    loadComponents();
  }, []);

  const loadComponents = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/web-downloader/components/registry');
      const data = await response.json();

      if (data.success) {
        setComponents(data.components || []);
      } else {
        setError(data.error || 'Failed to load components');
      }
    } catch (err) {
      setError('Failed to load component registry');
      systemLogger.error('Load components error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Get unique categories and tags (null-safe)
  const categories = Array.from(new Set(
    components
      .filter(c => c?.component?.category)
      .map(c => c.component.category)
  ));
  const allTags = Array.from(new Set(
    components
      .filter(c => c?.component?.tags)
      .flatMap(c => c.component.tags || [])
  ));

  // Filter and sort components
  const filteredComponents = components
    .filter(entry => {
      // Null check for entry and component
      if (!entry || !entry.component) return false;

      const comp = entry.component;

      // Search query
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesName = comp.name?.toLowerCase().includes(query) || false;
        const matchesCategory = comp.category?.toLowerCase().includes(query) || false;
        const matchesTags = comp.tags?.some(t => t.toLowerCase().includes(query)) || false;
        if (!matchesName && !matchesCategory && !matchesTags) return false;
      }

      // Categories
      if (selectedCategories.length > 0 && !selectedCategories.includes(comp.category)) {
        return false;
      }

      // Tags
      if (selectedTags.length > 0 && !selectedTags.some(t => comp.tags?.includes(t))) {
        return false;
      }

      // Quality - null safe check
      const qualityScore = entry.quality?.score ?? 0;
      if (qualityScore < minQuality) return false;

      // Complexity - null safe check
      const complexity = comp.metadata?.complexity ?? 0;
      if (complexity > maxComplexity) return false;

      return true;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return (a.component.name || '').localeCompare(b.component.name || '');
        case 'quality':
          return (b.quality?.score ?? 0) - (a.quality?.score ?? 0);
        case 'usage':
          return (b.usage?.count ?? 0) - (a.usage?.count ?? 0);
        case 'recent':
          return (b.createdAt ?? 0) - (a.createdAt ?? 0);
        default:
          return 0;
      }
    });

  // Toggle category filter
  const toggleCategory = (category: string) => {
    setSelectedCategories(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  // Toggle tag filter
  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag)
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategories([]);
    setSelectedTags([]);
    setMinQuality(0);
    setMaxComplexity(10);
  };

  // Open component detail
  const openDetail = (entry: ComponentRegistryEntry) => {
    setSelectedComponent(entry);
    setShowDetail(true);
    setDetailTab('preview');
  };

  // Close component detail
  const closeDetail = () => {
    setShowDetail(false);
    setSelectedComponent(null);
  };

  // Delete component
  const deleteComponent = async (id: string) => {
    if (!confirm('이 컴포넌트를 삭제하시겠습니까?')) return;

    try {
      const response = await fetch('/api/web-downloader/components/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        loadComponents();
        if (selectedComponent?.component.id === id) {
          closeDetail();
        }
      }
    } catch (err) {
      systemLogger.error('Delete failed:', err);
    }
  };

  // Export component
  const exportComponent = async (id: string) => {
    try {
      const response = await fetch(`/api/web-downloader/components/export/${id}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `component-${id}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      systemLogger.error('Export failed:', err);
    }
  };

  // Get viewport dimensions
  const getViewportDimensions = () => {
    switch (viewport) {
      case 'mobile':
        return { width: 375, height: 667 };
      case 'tablet':
        return { width: 768, height: 1024 };
      case 'desktop':
        return { width: 1440, height: 900 };
    }
  };

  return (
    <div className="flex flex-col h-full bg-background text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <Package className="w-6 h-6 text-purple-400" />
          <h1 className="text-xl font-bold">Component Library</h1>
          <span className="px-2 py-1 bg-purple-600/30 text-purple-400 text-xs rounded-full">
            {filteredComponents.length} components
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Refresh */}
          <button
            onClick={loadComponents}
            className="p-2 hover:bg-card rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* Close */}
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 hover:bg-card rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border">
        {/* Search */}
        <div className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search components..."
              className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* View controls */}
        <div className="flex items-center gap-2">
          {/* Filter toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors ${
              showFilters ? 'bg-purple-600 text-white' : 'bg-card hover:bg-card/80'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
          </button>

          {/* Sort */}
          <div className="relative group">
            <button className="px-3 py-2 bg-card hover:bg-card/80 rounded-lg flex items-center gap-2 text-sm">
              <ArrowUpDown className="w-4 h-4" />
              Sort: {sortBy}
              <ChevronDown className="w-3 h-3" />
            </button>
            <div className="absolute right-0 top-full mt-1 w-40 bg-card border border-border rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
              {(['name', 'quality', 'usage', 'recent'] as SortBy[]).map(sort => (
                <button
                  key={sort}
                  onClick={() => setSortBy(sort)}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-background transition-colors first:rounded-t-lg last:rounded-b-lg ${
                    sortBy === sort ? 'text-purple-400' : ''
                  }`}
                >
                  {sort.charAt(0).toUpperCase() + sort.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* View mode */}
          <div className="flex bg-card rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded transition-colors ${
                viewMode === 'grid' ? 'bg-purple-600 text-white' : 'hover:bg-background'
              }`}
            >
              <Grid3x3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded transition-colors ${
                viewMode === 'list' ? 'bg-purple-600 text-white' : 'hover:bg-background'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filters panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-b border-border overflow-hidden"
          >
            <div className="px-6 py-4 space-y-4">
              {/* Categories */}
              <div>
                <label className="text-xs text-gray-400 mb-2 block">Categories</label>
                <div className="flex flex-wrap gap-2">
                  {categories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => toggleCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs transition-colors ${
                        selectedCategories.includes(cat)
                          ? 'bg-purple-600 text-white'
                          : 'bg-card hover:bg-card/80'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="text-xs text-gray-400 mb-2 block">Tags</label>
                <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                  {allTags.slice(0, 20).map(tag => (
                    <button
                      key={tag}
                      onClick={() => toggleTag(tag)}
                      className={`px-3 py-1 rounded-full text-xs transition-colors ${
                        selectedTags.includes(tag)
                          ? 'bg-blue-600 text-white'
                          : 'bg-card hover:bg-card/80'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quality & Complexity */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-400 mb-2 block">
                    Min Quality: {minQuality}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={minQuality}
                    onChange={(e) => setMinQuality(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 mb-2 block">
                    Max Complexity: {maxComplexity}
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={maxComplexity}
                    onChange={(e) => setMaxComplexity(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>

              {/* Clear filters */}
              <button
                onClick={clearFilters}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
              >
                Clear Filters
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <RefreshCw className="w-8 h-8 animate-spin text-purple-400" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <div className="text-red-400">{error}</div>
            <button
              onClick={loadComponents}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm"
            >
              Retry
            </button>
          </div>
        ) : filteredComponents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3 text-gray-400">
            <Package className="w-12 h-12" />
            <div>No components found</div>
            {(searchQuery || selectedCategories.length > 0 || selectedTags.length > 0) && (
              <button
                onClick={clearFilters}
                className="px-4 py-2 bg-card hover:bg-card/80 rounded-lg text-sm"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredComponents.map(entry => (
              <ComponentCard
                key={entry.component.id}
                entry={entry}
                onClick={() => openDetail(entry)}
                onDelete={() => deleteComponent(entry.component.id)}
                onExport={() => exportComponent(entry.component.id)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredComponents.map(entry => (
              <ComponentListItem
                key={entry.component.id}
                entry={entry}
                onClick={() => openDetail(entry)}
                onDelete={() => deleteComponent(entry.component.id)}
                onExport={() => exportComponent(entry.component.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Component Detail Modal */}
      <AnimatePresence>
        {showDetail && selectedComponent && (
          <ComponentDetailModal
            entry={selectedComponent}
            viewport={viewport}
            onViewportChange={setViewport}
            isDarkMode={isDarkMode}
            onDarkModeToggle={() => setIsDarkMode(!isDarkMode)}
            activeTab={detailTab}
            onTabChange={setDetailTab}
            onClose={closeDetail}
            onDelete={() => deleteComponent(selectedComponent.component.id)}
            onExport={() => exportComponent(selectedComponent.component.id)}
          />
        )}
      </AnimatePresence>

      {/* Full Screen Component Preview */}
      {showFullPreview && selectedComponent && (
        <ComponentPreviewPage
          componentId={selectedComponent.component.id}
          componentName={selectedComponent.component.name}
          html={selectedComponent.component.html}
          css={selectedComponent.component.css}
          reactCode={selectedComponent.component.reactCode}
          sourceUrl={selectedComponent.sourceUrl || undefined}
          props={selectedComponent.component.props}
          onClose={() => setShowFullPreview(false)}
        />
      )}
    </div>
  );
}

// Component Card (Grid View)
interface ComponentCardProps {
  entry: ComponentRegistryEntry;
  onClick: () => void;
  onDelete: () => void;
  onExport: () => void;
}

function ComponentCard({ entry, onClick, onDelete, onExport }: ComponentCardProps) {
  const { component, thumbnail } = entry;
  // Null-safe access
  const quality = entry.quality ?? { score: 0, accessibility: 0, performance: 0, maintainability: 0, issues: [] };
  const usage = entry.usage ?? { count: 0, projects: [] };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      whileHover={{ y: -4 }}
      className="bg-card border border-border rounded-lg overflow-hidden cursor-pointer group"
      onClick={onClick}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gray-900 flex items-center justify-center overflow-hidden">
        {thumbnail ? (
          <img src={thumbnail} alt={component?.name || 'Component'} className="w-full h-full object-cover" />
        ) : (
          <Layers className="w-12 h-12 text-gray-600" />
        )}

        {/* Overlay actions */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClick();
            }}
            className="p-2 bg-purple-600 hover:bg-purple-700 rounded-lg"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onExport();
            }}
            className="p-2 bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-2 bg-red-600 hover:bg-red-700 rounded-lg"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Info */}
      <div className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-white truncate flex-1">{component?.name || 'Unknown'}</h3>
          <div className="flex items-center gap-1 text-xs">
            <Star className="w-3 h-3 text-yellow-400" />
            <span className="text-gray-400">{quality.score ?? 0}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-purple-600/30 text-purple-400 text-xs rounded">
            {component?.category || 'Uncategorized'}
          </span>
          <span className="text-xs text-gray-500">
            Used {usage.count ?? 0}x
          </span>
        </div>

        {(component?.tags?.length ?? 0) > 0 && (
          <div className="flex flex-wrap gap-1">
            {component.tags.slice(0, 3).map(tag => (
              <span key={tag} className="px-2 py-0.5 bg-card text-gray-400 text-xs rounded">
                {tag}
              </span>
            ))}
            {component.tags.length > 3 && (
              <span className="px-2 py-0.5 text-gray-500 text-xs">
                +{component.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Component List Item (List View)
function ComponentListItem({ entry, onClick, onDelete, onExport }: ComponentCardProps) {
  const { component, thumbnail, createdAt } = entry;
  // Null-safe access
  const quality = entry.quality ?? { score: 0, accessibility: 0, performance: 0, maintainability: 0, issues: [] };
  const usage = entry.usage ?? { count: 0, projects: [] };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:bg-card/80 transition-colors group"
      onClick={onClick}
    >
      <div className="flex items-center gap-4">
        {/* Thumbnail */}
        <div className="w-24 h-16 bg-gray-900 rounded flex items-center justify-center overflow-hidden flex-shrink-0">
          {thumbnail ? (
            <img src={thumbnail} alt={component?.name || 'Component'} className="w-full h-full object-cover" />
          ) : (
            <Layers className="w-8 h-8 text-gray-600" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h3 className="font-semibold text-white truncate">{component?.name || 'Unknown'}</h3>
            <span className="px-2 py-0.5 bg-purple-600/30 text-purple-400 text-xs rounded">
              {component?.category || 'Uncategorized'}
            </span>
            <div className="flex items-center gap-1 text-xs">
              <Star className="w-3 h-3 text-yellow-400" />
              <span className="text-gray-400">{quality.score ?? 0}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-gray-500">
            <span>Used {usage.count ?? 0}x</span>
            <span>Complexity: {component?.metadata?.complexity ?? 0}/10</span>
            <span>{createdAt ? new Date(createdAt).toLocaleDateString() : 'N/A'}</span>
          </div>

          {(component?.tags?.length ?? 0) > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {component.tags.slice(0, 5).map(tag => (
                <span key={tag} className="px-2 py-0.5 bg-background text-gray-400 text-xs rounded">
                  {tag}
                </span>
              ))}
              {component.tags.length > 5 && (
                <span className="px-2 py-0.5 text-gray-500 text-xs">
                  +{component.tags.length - 5}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onExport();
            }}
            className="p-2 bg-blue-600 hover:bg-blue-700 rounded-lg"
            title="Export"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-2 bg-red-600 hover:bg-red-700 rounded-lg"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// Component Detail Modal
interface ComponentDetailModalProps {
  entry: ComponentRegistryEntry;
  viewport: Viewport;
  onViewportChange: (viewport: Viewport) => void;
  isDarkMode: boolean;
  onDarkModeToggle: () => void;
  activeTab: 'preview' | 'code' | 'props' | 'usage';
  onTabChange: (tab: 'preview' | 'code' | 'props' | 'usage') => void;
  onClose: () => void;
  onDelete: () => void;
  onExport: () => void;
}

function ComponentDetailModal({
  entry,
  viewport,
  onViewportChange,
  isDarkMode,
  onDarkModeToggle,
  activeTab,
  onTabChange,
  onClose,
  onDelete,
  onExport,
}: ComponentDetailModalProps) {
  const { component, sourceUrl } = entry;
  // Null-safe access
  const quality = entry.quality ?? { score: 0, accessibility: 0, performance: 0, maintainability: 0, issues: [] };
  const usage = entry.usage ?? { count: 0, projects: [], lastUsed: undefined };
  const [showFullPreview, setShowFullPreview] = useState(false);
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

  const getViewportDimensions = () => {
    switch (viewport) {
      case 'mobile':
        return { width: 375, height: 667 };
      case 'tablet':
        return { width: 768, height: 1024 };
      case 'desktop':
        return { width: 1440, height: 900 };
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const previewHtml = useMemo(() => {
    return generatePreviewHtml({
      html: component.html || '',
      css: component.css || '',
      isDarkMode,
      viewport,
      sourceUrl: sourceUrl || undefined,
      additionalCss: '',
      allowScripts: true,
      allowEventHandlers: true,
    });
  }, [component.html, component.css, isDarkMode, viewport, sourceUrl]);

  const handleCompare = async () => {
    if (!sourceUrl) {
      setCompareError('원본 URL이 없습니다');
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
          originalUrl: sourceUrl,
          localHtml: previewHtml,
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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-background rounded-xl shadow-2xl w-full max-w-7xl h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">{component?.name || 'Unknown'}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="px-2 py-0.5 bg-purple-600/30 text-purple-400 text-xs rounded">
                  {component?.category || 'Uncategorized'}
                </span>
                <div className="flex items-center gap-1 text-xs">
                  <Star className="w-3 h-3 text-yellow-400" />
                  <span className="text-gray-400">{quality.score ?? 0}/100</span>
                </div>
                {sourceUrl && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Source
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onExport}
              className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-2 text-sm"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            <button
              onClick={onDelete}
              className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg flex items-center gap-2 text-sm"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-card rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-6 py-3 border-b border-border">
          {[
            { key: 'preview', icon: Eye, label: 'Preview' },
            { key: 'code', icon: Code, label: 'Code' },
            { key: 'props', icon: Settings, label: 'Props' },
            { key: 'usage', icon: TrendingUp, label: 'Usage' },
          ].map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => onTabChange(key as any)}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors ${
                activeTab === key
                  ? 'bg-purple-600 text-white'
                  : 'hover:bg-card text-gray-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'preview' && (
            <div className="h-full flex flex-col">
              {/* Preview toolbar */}
              <div className="flex items-center justify-between px-6 py-3 border-b border-border">
                <div className="flex items-center gap-2">
                  {/* Viewport selector */}
                  <div className="flex bg-card rounded-lg p-1">
                    {(['desktop', 'tablet', 'mobile'] as Viewport[]).map(vp => {
                      const Icon = vp === 'desktop' ? Monitor : vp === 'tablet' ? Tablet : Smartphone;
                      return (
                        <button
                          key={vp}
                          onClick={() => onViewportChange(vp)}
                          className={`px-3 py-1.5 rounded flex items-center gap-2 text-sm transition-colors ${
                            viewport === vp ? 'bg-purple-600 text-white' : 'hover:bg-background'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          {vp}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dark/Light mode */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={onDarkModeToggle}
                    className="px-3 py-2 bg-card hover:bg-card/80 rounded-lg flex items-center gap-2 text-sm"
                  >
                    {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    {isDarkMode ? 'Light' : 'Dark'}
                  </button>
                  <button
                    onClick={handleCompare}
                    className="px-3 py-2 bg-card hover:bg-card/80 rounded-lg flex items-center gap-2 text-sm"
                    disabled={compareLoading}
                  >
                    <Sparkles className={`w-4 h-4 ${compareLoading ? 'animate-pulse text-purple-300' : ''}`} />
                    비교
                  </button>
                  <button
                    onClick={() => setShowFullPreview(true)}
                    className="px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg flex items-center gap-2 text-sm text-white"
                    title="Full Screen Preview"
                  >
                    <Maximize2 className="w-4 h-4" />
                    단독 실행
                  </button>
                </div>
              </div>

              {/* Preview iframe */}
              <div className="flex-1 overflow-auto bg-gray-900 flex items-center justify-center p-6">
                <div
                  className="bg-white shadow-2xl transition-all duration-300 overflow-hidden"
                  style={{
                    width: `${getViewportDimensions().width}px`,
                    maxWidth: '100%',
                    height: `${getViewportDimensions().height}px`,
                  }}
                >
                  <iframe
                    srcDoc={previewHtml}
                    className="w-full h-full border-0"
                    sandbox="allow-same-origin allow-scripts"
                    title="Component Preview"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'code' && (
            <div className="h-full overflow-auto p-6 space-y-4">
              {/* React Code */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-white">React Component</h3>
                  <button
                    onClick={() => copyToClipboard(component.reactCode)}
                    className="px-3 py-1 bg-card hover:bg-card/80 rounded flex items-center gap-2 text-sm"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
                <pre className="bg-card border border-border rounded-lg p-4 overflow-x-auto text-sm">
                  <code className="text-gray-300">{component.reactCode}</code>
                </pre>
              </div>

              {/* CSS */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-white">Styles</h3>
                  <button
                    onClick={() => copyToClipboard(component.css)}
                    className="px-3 py-1 bg-card hover:bg-card/80 rounded flex items-center gap-2 text-sm"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
                <pre className="bg-card border border-border rounded-lg p-4 overflow-x-auto text-sm">
                  <code className="text-gray-300">{component.css}</code>
                </pre>
              </div>

              {/* HTML */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-white">HTML</h3>
                  <button
                    onClick={() => copyToClipboard(component.html)}
                    className="px-3 py-1 bg-card hover:bg-card/80 rounded flex items-center gap-2 text-sm"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
                <pre className="bg-card border border-border rounded-lg p-4 overflow-x-auto text-sm">
                  <code className="text-gray-300">{component.html}</code>
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'props' && (
            <div className="h-full overflow-auto p-6">
              <h3 className="font-semibold text-white mb-4">Component Props</h3>
              {component.props.variables.length === 0 ? (
                <div className="text-center text-gray-500 py-12">
                  No props extracted
                </div>
              ) : (
                <div className="space-y-2">
                  {component.props.variables.map((prop, idx) => (
                    <div key={idx} className="bg-card border border-border rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <div className="font-mono text-purple-400">{prop.name}</div>
                          <div className="text-xs text-gray-500 mt-1">{prop.type}</div>
                        </div>
                        <div className="text-xs text-gray-400 bg-background px-2 py-1 rounded">
                          {prop.path}
                        </div>
                      </div>
                      {prop.description && (
                        <div className="text-sm text-gray-400 mt-2">{prop.description}</div>
                      )}
                      <div className="text-xs text-gray-500 mt-2">
                        Default: <code className="bg-background px-1 py-0.5 rounded">
                          {JSON.stringify(prop.defaultValue)}
                        </code>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'usage' && (
            <div className="h-full overflow-auto p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {/* Usage stats */}
                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="text-gray-400 text-sm mb-1">Usage Count</div>
                  <div className="text-2xl font-bold text-white">{usage.count}</div>
                </div>
                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="text-gray-400 text-sm mb-1">Projects</div>
                  <div className="text-2xl font-bold text-white">{usage.projects.length}</div>
                </div>
                <div className="bg-card border border-border rounded-lg p-4">
                  <div className="text-gray-400 text-sm mb-1">Last Used</div>
                  <div className="text-sm text-white">
                    {usage.lastUsed
                      ? new Date(usage.lastUsed).toLocaleDateString()
                      : 'Never'}
                  </div>
                </div>
              </div>

              {/* Quality metrics */}
              <h3 className="font-semibold text-white mb-4">Quality Metrics</h3>
              <div className="space-y-3">
                <QualityBar label="Accessibility" score={quality.accessibility} />
                <QualityBar label="Performance" score={quality.performance} />
                <QualityBar label="Maintainability" score={quality.maintainability} />
                <QualityBar label="Overall" score={quality.score} highlight />
              </div>

              {/* Issues */}
              {quality.issues.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-semibold text-white mb-4">Issues</h3>
                  <div className="space-y-2">
                    {quality.issues.map((issue, idx) => (
                      <div key={idx} className="bg-yellow-600/20 border border-yellow-600/40 rounded-lg p-3 text-sm text-yellow-400">
                        {issue}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Projects */}
              {usage.projects.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-semibold text-white mb-4">Used in Projects</h3>
                  <div className="space-y-2">
                    {usage.projects.map((project, idx) => (
                      <div key={idx} className="bg-card border border-border rounded-lg p-3 text-sm">
                        {project}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>

      <VisualComparisonModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        loading={compareLoading}
        error={compareError}
        result={compareResult}
        title="Component Preview Comparison"
      />
    </motion.div>
  );
}

// Quality Bar Component
function QualityBar({ label, score, highlight = false }: { label: string; score: number; highlight?: boolean }) {
  const getColor = () => {
    if (score >= 80) return highlight ? 'bg-green-500' : 'bg-green-600';
    if (score >= 60) return highlight ? 'bg-yellow-500' : 'bg-yellow-600';
    return highlight ? 'bg-red-500' : 'bg-red-600';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className={`text-sm ${highlight ? 'font-semibold text-white' : 'text-gray-400'}`}>
          {label}
        </span>
        <span className={`text-sm ${highlight ? 'font-semibold text-white' : 'text-gray-400'}`}>
          {score}/100
        </span>
      </div>
      <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className={`h-full ${getColor()}`}
        />
      </div>
    </div>
  );
}
