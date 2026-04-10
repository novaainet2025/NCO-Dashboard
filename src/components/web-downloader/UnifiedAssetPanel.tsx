/**
 * UnifiedAssetPanel - 통합 자산 관리 대시보드
 *
 * NCO AI 토론 결과를 바탕으로 구현된 통합 자산 추출/관리 UI
 * - 자동 추출 현황
 * - 자산 검색 및 필터
 * - AI 추천
 * - 학습 데이터 통계
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
// react-window v2 API imports
import { Grid, List } from 'react-window';

const GridAny = Grid as any;
const ListAny = List as any;
import type { CellComponentProps, RowComponentProps } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import {
  Package,
  Search,
  Filter,
  RefreshCw,
  Download,
  Upload,
  BarChart3,
  TrendingUp,
  Brain,
  Sparkles,
  Layers,
  Palette,
  Type,
  Box,
  Zap,
  Grid3X3,
  Layout,
  Eye,
  Code,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Star,
  Clock,
  Tag,
  Globe,
  Database,
  Settings,
  X,
  AlertCircle,
  CheckCircle,
  Loader2,
  ArrowUpDown,
  SortAsc,
  SortDesc,
  Link2,
  Unlink,
} from 'lucide-react';
import { getNCOSkillBridge } from '@/lib/web-downloader/nco-skill-bridge';

// Import from unified system
import {
  getUnifiedSystem,
  quickSearch,
  quickRecommend,
} from '@/lib/web-downloader/unified-system';
// AI Recommendation Engine
import {
  getAIRecommendationEngine,
  type RecommendedAsset,
  type AssetGroup,
  type RecommendationResult,
} from '@/lib/web-downloader/ai-recommendation-engine';
import type {
  ExtractedAsset,
  AssetCategory,
  AssetType,
  UnifiedRegistryEntry,
  SearchFilter,
  CategoryGroup,
} from '@/lib/web-downloader/types/unified-asset';
import { CATEGORY_GROUP_MAP } from '@/lib/web-downloader/types/unified-asset';
import type { SyncEvent, LearningReport, DownloadResult } from '@/lib/web-downloader/sync';
import { AssetThumbnail, AssetPreview } from './AssetPreview';

import { systemLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

interface UnifiedAssetPanelProps {
  taskId?: string;
  className?: string;
  onClose?: () => void;
  onAssetSelect?: (asset: ExtractedAsset) => void;
}

type ViewMode = 'grid' | 'list';
type TabMode = 'assets' | 'recommendations' | 'learning' | 'sync';

// Props passed to virtualized grid cells
interface AssetGridCellProps {
  assets: UnifiedRegistryEntry[];
  columnCount: number;
  selectedAssetId?: string;
  onAssetClick: (asset: ExtractedAsset) => void;
}

// Props passed to virtualized list rows
interface AssetListRowProps {
  assets: UnifiedRegistryEntry[];
  selectedAssetId?: string;
  onAssetClick: (asset: ExtractedAsset) => void;
}

// ============================================================================
// Constants
// ============================================================================

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  // Components
  hero: <Layout className="w-4 h-4" />,
  navigation: <Layout className="w-4 h-4" />,
  footer: <Layout className="w-4 h-4" />,
  card: <Box className="w-4 h-4" />,
  form: <Box className="w-4 h-4" />,
  button: <Box className="w-4 h-4" />,
  // Styles
  'color-palette': <Palette className="w-4 h-4" />,
  typography: <Type className="w-4 h-4" />,
  spacing: <Box className="w-4 h-4" />,
  shadow: <Layers className="w-4 h-4" />,
  // Animations
  transition: <Zap className="w-4 h-4" />,
  keyframes: <Sparkles className="w-4 h-4" />,
  // Patterns
  flexbox: <Grid3X3 className="w-4 h-4" />,
  grid: <Grid3X3 className="w-4 h-4" />,
};

const TYPE_COLORS: Record<AssetType, string> = {
  component: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  skill: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  pattern: 'bg-green-500/20 text-green-400 border-green-500/30',
  animation: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
};

// 카테고리 그룹 설정
const CATEGORY_GROUP_CONFIG: Record<CategoryGroup, {
  label: string;
  icon: React.ReactNode;
  color: string;
  description: string;
}> = {
  components: {
    label: '컴포넌트',
    icon: <Box className="w-4 h-4" />,
    color: 'text-blue-400 border-blue-500 bg-blue-500/10',
    description: 'hero, navigation, card 등',
  },
  styles: {
    label: '스타일',
    icon: <Palette className="w-4 h-4" />,
    color: 'text-purple-400 border-purple-500 bg-purple-500/10',
    description: 'color, typography, spacing 등',
  },
  animations: {
    label: '애니메이션',
    icon: <Zap className="w-4 h-4" />,
    color: 'text-orange-400 border-orange-500 bg-orange-500/10',
    description: 'transition, keyframes 등',
  },
  layouts: {
    label: '레이아웃',
    icon: <Layout className="w-4 h-4" />,
    color: 'text-green-400 border-green-500 bg-green-500/10',
    description: 'flexbox, grid, container 등',
  },
  patterns: {
    label: '패턴',
    icon: <Grid3X3 className="w-4 h-4" />,
    color: 'text-cyan-400 border-cyan-500 bg-cyan-500/10',
    description: 'form, modal, dropdown 등',
  },
  utilities: {
    label: '유틸리티',
    icon: <Settings className="w-4 h-4" />,
    color: 'text-gray-400 border-gray-500 bg-gray-500/10',
    description: 'utility, helper 등',
  },
};

// ============================================================================
// Main Component
// ============================================================================

export function UnifiedAssetPanel({
  taskId,
  className,
  onClose,
  onAssetSelect,
}: UnifiedAssetPanelProps) {
  // State
  const [activeTab, setActiveTab] = useState<TabMode>('assets');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<AssetType[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<AssetCategory[]>([]);
  const [selectedCategoryGroup, setSelectedCategoryGroup] = useState<CategoryGroup | 'all'>('all');
  const [minQuality, setMinQuality] = useState<number>(0);
  const [assets, setAssets] = useState<UnifiedRegistryEntry[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendedAsset[]>([]);
  const [recommendationGroups, setRecommendationGroups] = useState<AssetGroup[]>([]);
  const [recommendationContext, setRecommendationContext] = useState<{
    detectedIntent: string[];
    matchedKeywords: string[];
  }>({ detectedIntent: [], matchedKeywords: [] });
  const [learningReport, setLearningReport] = useState<LearningReport | null>(null);
  const [syncEvents, setSyncEvents] = useState<SyncEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [selectedAsset, setSelectedAsset] = useState<ExtractedAsset | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'quality' | 'usage'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [skillSyncStatus, setSkillSyncStatus] = useState<{
    total: number;
    registered: number;
    syncing: boolean;
  }>({ total: 0, registered: 0, syncing: false });

  // Bulk NCO Skill registration handler
  const handleBulkRegisterSkills = useCallback(async () => {
    const unregisteredAssets = assets.filter(entry => !entry.ncoSkillId);
    if (unregisteredAssets.length === 0) return;

    setSkillSyncStatus(prev => ({ ...prev, syncing: true }));

    try {
      const bridge = getNCOSkillBridge({ autoSync: false });
      let registeredCount = 0;

      for (const entry of unregisteredAssets) {
        try {
          const skillId = await bridge.registerAsSkill(entry.asset);
          if (skillId) {
            setAssets(prev =>
              prev.map(e =>
                e.asset.id === entry.asset.id
                  ? { ...e, ncoSkillId: skillId }
                  : e
              )
            );
            registeredCount++;
          }
        } catch (err) {
          systemLogger.error(`Failed to register ${entry.asset.id}:`, err);
        }
      }

      // Sync all to NCO
      await bridge.syncToNCO();

      setSkillSyncStatus(prev => ({
        ...prev,
        registered: prev.registered + registeredCount,
        syncing: false,
      }));

      systemLogger.info(`[UnifiedAssetPanel] Bulk registered ${registeredCount} assets as NCO skills`);
    } catch (error) {
      systemLogger.error('[UnifiedAssetPanel] Bulk registration failed:', error);
      setSkillSyncStatus(prev => ({ ...prev, syncing: false }));
    }
  }, [assets]);

  // NCO Skill registration handler
  const handleRegisterSkill = useCallback(async (asset: ExtractedAsset) => {
    try {
      // Set syncing state
      setSkillSyncStatus(prev => ({ ...prev, syncing: true }));

      const bridge = getNCOSkillBridge({ autoSync: false });
      const skillId = await bridge.registerAsSkill(asset);

      if (skillId) {
        // Update the asset's ncoSkillId in the registry
        setAssets(prev =>
          prev.map(entry =>
            entry.asset.id === asset.id
              ? { ...entry, ncoSkillId: skillId }
              : entry
          )
        );

        // Sync to NCO
        await bridge.syncToNCO();

        // Update sync status
        setSkillSyncStatus(prev => ({
          ...prev,
          registered: prev.registered + 1,
          syncing: false,
        }));

        systemLogger.info(`[UnifiedAssetPanel] Asset ${asset.id} registered as NCO skill ${skillId}`);
      } else {
        setSkillSyncStatus(prev => ({ ...prev, syncing: false }));
      }
    } catch (error) {
      systemLogger.error('[UnifiedAssetPanel] Failed to register skill:', error);
      setSkillSyncStatus(prev => ({ ...prev, syncing: false }));
    }
  }, []);

  // Debounce search query (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Get system instance
  const system = getUnifiedSystem();

  // Wait for system initialization
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      setInitializing(true);
      try {
        await system.waitForInit();
        systemLogger.info('[UnifiedAssetPanel] System initialized, isInitialized:', system.isInitialized);
      } catch (error) {
        systemLogger.error('[UnifiedAssetPanel] Initialization failed:', error);
      }
      if (mounted) {
        setInitializing(false);
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, [system]);

  // Load assets with sorting
  const loadAssets = useCallback(() => {
    if (initializing) {
      systemLogger.info('[UnifiedAssetPanel] Skipping loadAssets - still initializing');
      return;
    }

    setLoading(true);

    const filter: SearchFilter = {
      query: debouncedSearchQuery || undefined,
      types: selectedTypes.length > 0 ? selectedTypes : undefined,
      categories: selectedCategories.length > 0 ? selectedCategories : undefined,
      minQuality: minQuality > 0 ? minQuality : undefined,
      limit: 200,
    };

    let results = system.search(filter);

    // Apply sorting
    results = [...results].sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.asset.name.localeCompare(b.asset.name);
          break;
        case 'date':
          comparison = (a.registeredAt || 0) - (b.registeredAt || 0);
          break;
        case 'quality':
          comparison = (a.asset.quality || 0) - (b.asset.quality || 0);
          break;
        case 'usage':
          comparison = (a.usageCount || 0) - (b.usageCount || 0);
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    systemLogger.info(`[UnifiedAssetPanel] Loaded ${results.length} assets (sorted by ${sortBy} ${sortOrder})`);
    setAssets(results);

    // Update skill sync status
    const registeredCount = results.filter(entry => entry.ncoSkillId).length;
    setSkillSyncStatus(prev => ({
      ...prev,
      total: results.length,
      registered: registeredCount,
    }));

    setLoading(false);
  }, [system, debouncedSearchQuery, selectedTypes, selectedCategories, minQuality, initializing, sortBy, sortOrder]);

  // Load recommendations using AI engine
  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    try {
      const engine = getAIRecommendationEngine();

      // 최근 사용한 자산 ID 수집
      const recentlyUsed = assets
        .filter(a => a.usage.lastUsed)
        .sort((a, b) => (b.usage.lastUsed || 0) - (a.usage.lastUsed || 0))
        .slice(0, 5)
        .map(a => a.asset.id);

      const result = await engine.getRecommendations({
        currentCategory: selectedCategories[0],
        recentlyUsed,
        limit: 12,
        includeGroups: true,
        diversify: true,
      });

      setRecommendations(result.recommendations);
      setRecommendationGroups(result.groups);
      setRecommendationContext({
        detectedIntent: result.context.detectedIntent,
        matchedKeywords: result.context.matchedKeywords,
      });

      systemLogger.info(`[UnifiedAssetPanel] Loaded ${result.recommendations.length} AI recommendations`);
    } catch (error) {
      systemLogger.error('[UnifiedAssetPanel] Failed to load recommendations:', error);
      // Fallback to basic recommendations
      const recs = system.getRecommendations({
        currentCategory: selectedCategories[0],
        limit: 10,
      });
      setRecommendations(recs.map(asset => ({
        asset,
        score: 0.5,
        reasons: [{ type: 'quality', description: '품질 기반 추천', weight: 1 }],
      })) as RecommendedAsset[]);
    }
    setLoading(false);
  }, [system, selectedCategories, assets]);

  // Load learning report
  const loadLearningReport = useCallback(async () => {
    setLoading(true);
    try {
      const report = await system.runLearningAnalysis();
      setLearningReport(report);
    } catch (error) {
      systemLogger.error('Failed to load learning report:', error);
    }
    setLoading(false);
  }, [system]);

  // Subscribe to sync events
  useEffect(() => {
    const unsubscribe = system.onSyncEvent((event) => {
      setSyncEvents(prev => [event, ...prev].slice(0, 50));

      // Reload assets on registration complete
      if (event.type === 'registration_complete') {
        loadAssets();
      }
    });

    return unsubscribe;
  }, [system, loadAssets]);

  // Auto-extract from existing completed downloads if no assets
  const autoExtractFromExisting = useCallback(async () => {
    systemLogger.info('[UnifiedAssetPanel] autoExtractFromExisting called, initializing:', initializing);
    if (initializing) {
      systemLogger.info('[UnifiedAssetPanel] Still initializing, skipping auto-extract');
      return;
    }

    const stats = system.getStatistics();
    systemLogger.info('[UnifiedAssetPanel] Current stats:', stats.totalAssets, 'assets');
    if (stats.totalAssets > 0) {
      systemLogger.info('[UnifiedAssetPanel] Assets already exist, skipping auto-extract');
      return;
    }

    systemLogger.info('[UnifiedAssetPanel] No assets found, attempting to extract from existing downloads...');
    setLoading(true);

    try {
      // 완료된 태스크 조회
      const tasksRes = await fetch('/api/downloader/tasks');
      const tasksData = await tasksRes.json();
      const completedTasks = tasksData.tasks?.filter((t: { status: string }) => t.status === 'completed') || [];

      if (completedTasks.length === 0) {
        systemLogger.info('[UnifiedAssetPanel] No completed downloads to extract from');
        setLoading(false);
        return;
      }

      // 최신 완료 순으로 정렬 (completedAt 또는 updatedAt 기준)
      const sortedTasks = [...completedTasks].sort((a: { completedAt?: string; updatedAt?: string }, b: { completedAt?: string; updatedAt?: string }) => {
        const aTime = new Date(a.completedAt || a.updatedAt || 0).getTime();
        const bTime = new Date(b.completedAt || b.updatedAt || 0).getTime();
        return bTime - aTime; // 최신 순
      });

      systemLogger.info(`[UnifiedAssetPanel] Found ${sortedTasks.length} completed downloads, extracting from all...`);

      let totalExtracted = 0;

      // 모든 완료된 태스크에서 추출
      for (const task of sortedTasks) {
        try {
          const extractRes = await fetch(`/api/downloader/tasks/${task.id}/extract-unified-assets`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
          });

          if (!extractRes.ok) {
            systemLogger.warn(`[UnifiedAssetPanel] Failed to extract from task ${task.id}`);
            continue;
          }

          const downloadResult = await extractRes.json();

          if (!downloadResult.success || !downloadResult.html) {
            systemLogger.warn(`[UnifiedAssetPanel] No content available for task ${task.id}`);
            continue;
          }

          // 자산 추출 및 등록
          const result = await system.processDownload({
            taskId: task.id,
            url: downloadResult.url,
            outputDir: downloadResult.outputDir,
            html: downloadResult.html,
            css: downloadResult.css || '',
            js: downloadResult.js || '',
            timestamp: downloadResult.timestamp || Date.now(),
            success: true,
          });

          if (result) {
            totalExtracted += result.registered;
            systemLogger.info(`[UnifiedAssetPanel] Extracted ${result.registered} assets from task ${task.id}`);
          }
        } catch (taskError) {
          systemLogger.warn(`[UnifiedAssetPanel] Error extracting from task ${task.id}:`, taskError);
        }
      }

      if (totalExtracted > 0) {
        systemLogger.info(`[UnifiedAssetPanel] Auto-extracted total ${totalExtracted} assets from ${sortedTasks.length} downloads`);
        loadAssets();
      }
    } catch (error) {
      systemLogger.error('[UnifiedAssetPanel] Auto-extract failed:', error);
    }

    setLoading(false);
  }, [initializing, system, loadAssets]);

  // Initial load - only after initialization is complete
  useEffect(() => {
    if (!initializing) {
      systemLogger.info('[UnifiedAssetPanel] Initialization complete, loading assets...');
      loadAssets();
      loadRecommendations();
      // 자산이 없으면 기존 다운로드에서 자동 추출 시도
      systemLogger.info('[UnifiedAssetPanel] Calling autoExtractFromExisting...');
      autoExtractFromExisting().catch(err => {
        systemLogger.error('[UnifiedAssetPanel] autoExtractFromExisting error:', err);
      });
    }
  }, [initializing, loadAssets, loadRecommendations, autoExtractFromExisting]);

  // Handle copy
  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  // Statistics
  const stats = system.getStatistics();

  return (
    <div className={`h-full flex flex-col bg-gray-900 ${className || ''}`}>
      {/* Header */}
      <div className="flex-shrink-0 border-b border-gray-700 bg-gray-800/50 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Package className="w-6 h-6 text-purple-400" />
            <h2 className="text-lg font-semibold text-white">통합 자산 라이브러리</h2>
            <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full">
              {stats.totalAssets} 자산
            </span>
            {/* NCO Skill Sync Status Badge */}
            {skillSyncStatus.total > 0 && (
              <span
                className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                  skillSyncStatus.syncing
                    ? 'bg-yellow-500/20 text-yellow-300'
                    : skillSyncStatus.registered > 0
                    ? 'bg-green-500/20 text-green-300'
                    : 'bg-gray-500/20 text-gray-300'
                }`}
                title={`NCO 스킬: ${skillSyncStatus.registered}/${skillSyncStatus.total} 등록됨`}
              >
                {skillSyncStatus.syncing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Link2 className="w-3 h-3" />
                )}
                {skillSyncStatus.registered}/{skillSyncStatus.total} NCO
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Bulk NCO Registration Button */}
            {skillSyncStatus.total > 0 && skillSyncStatus.registered < skillSyncStatus.total && (
              <button
                onClick={handleBulkRegisterSkills}
                disabled={skillSyncStatus.syncing}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title={`미등록 자산 ${skillSyncStatus.total - skillSyncStatus.registered}개를 NCO 스킬로 일괄 등록`}
              >
                {skillSyncStatus.syncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                전체 NCO 등록
              </button>
            )}
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          {[
            { id: 'assets', label: '자산', icon: Package },
            { id: 'recommendations', label: 'AI 추천', icon: Sparkles },
            { id: 'learning', label: '학습 데이터', icon: Brain },
            { id: 'sync', label: '동기화', icon: RefreshCw },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as TabMode)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === id
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'assets' && (
          <AssetsView
            assets={assets}
            loading={loading}
            initializing={initializing}
            viewMode={viewMode}
            setViewMode={setViewMode}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            showFilters={showFilters}
            setShowFilters={setShowFilters}
            selectedTypes={selectedTypes}
            setSelectedTypes={setSelectedTypes}
            selectedCategories={selectedCategories}
            setSelectedCategories={setSelectedCategories}
            selectedCategoryGroup={selectedCategoryGroup}
            setSelectedCategoryGroup={setSelectedCategoryGroup}
            minQuality={minQuality}
            setMinQuality={setMinQuality}
            sortBy={sortBy}
            setSortBy={setSortBy}
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            onRefresh={loadAssets}
            onAssetSelect={onAssetSelect}
            selectedAsset={selectedAsset}
            setSelectedAsset={setSelectedAsset}
            copied={copied}
            onCopy={handleCopy}
            onRegisterSkill={handleRegisterSkill}
          />
        )}

        {activeTab === 'recommendations' && (
          <RecommendationsView
            recommendations={recommendations}
            groups={recommendationGroups}
            context={recommendationContext}
            loading={loading}
            onRefresh={loadRecommendations}
            onAssetSelect={onAssetSelect}
          />
        )}

        {activeTab === 'learning' && (
          <LearningView
            report={learningReport}
            loading={loading}
            onRefresh={loadLearningReport}
            onExport={(format) => {
              const data = system.exportDataset(format as 'json' | 'csv');
              const blob = new Blob([data], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `learning-dataset.${format}`;
              a.click();
            }}
          />
        )}

        {activeTab === 'sync' && (
          <SyncView events={syncEvents} stats={system.getSyncStats()} />
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Assets View
// ============================================================================

type SortField = 'name' | 'date' | 'quality' | 'usage';
type SortOrder = 'asc' | 'desc';

interface AssetsViewProps {
  assets: UnifiedRegistryEntry[];
  loading: boolean;
  initializing: boolean;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  showFilters: boolean;
  setShowFilters: (show: boolean) => void;
  selectedTypes: AssetType[];
  setSelectedTypes: (types: AssetType[]) => void;
  selectedCategories: AssetCategory[];
  setSelectedCategories: (categories: AssetCategory[]) => void;
  minQuality: number;
  setMinQuality: (quality: number) => void;
  sortBy: SortField;
  setSortBy: (sort: SortField) => void;
  sortOrder: SortOrder;
  setSortOrder: (order: SortOrder) => void;
  onRefresh: () => void;
  onAssetSelect?: (asset: ExtractedAsset) => void;
  selectedAsset: ExtractedAsset | null;
  setSelectedAsset: (asset: ExtractedAsset | null) => void;
  copied: string | null;
  onCopy: (text: string, id: string) => void;
  selectedCategoryGroup: CategoryGroup | 'all';
  setSelectedCategoryGroup: (group: CategoryGroup | 'all') => void;
  onRegisterSkill?: (asset: ExtractedAsset) => Promise<void>;
}

function AssetsView({
  assets,
  loading,
  initializing,
  viewMode,
  setViewMode,
  searchQuery,
  setSearchQuery,
  showFilters,
  setShowFilters,
  selectedTypes,
  setSelectedTypes,
  selectedCategories,
  setSelectedCategories,
  minQuality,
  setMinQuality,
  sortBy,
  setSortBy,
  sortOrder,
  setSortOrder,
  onRefresh,
  onAssetSelect,
  selectedAsset,
  setSelectedAsset,
  copied,
  onCopy,
  selectedCategoryGroup,
  setSelectedCategoryGroup,
  onRegisterSkill,
}: AssetsViewProps) {
  // 카테고리 그룹별 필터링
  const filteredAssets = React.useMemo(() => {
    if (selectedCategoryGroup === 'all') {
      return assets;
    }
    return assets.filter(entry => {
      const group = CATEGORY_GROUP_MAP[entry.asset.category];
      return group === selectedCategoryGroup;
    });
  }, [assets, selectedCategoryGroup]);

  // 그룹별 카운트 계산
  const groupCounts = React.useMemo(() => {
    const counts: Record<CategoryGroup | 'all', number> = {
      all: assets.length,
      components: 0,
      styles: 0,
      animations: 0,
      layouts: 0,
      patterns: 0,
      utilities: 0,
    };
    for (const entry of assets) {
      const group = CATEGORY_GROUP_MAP[entry.asset.category];
      if (group) {
        counts[group]++;
      }
    }
    return counts;
  }, [assets]);
  return (
    <div className="h-full flex">
      {/* Left Panel - List */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Category Group Tabs */}
        <div className="flex-shrink-0 border-b border-gray-700 bg-gray-800/30">
          <div className="flex overflow-x-auto px-2 py-2 gap-1">
            {/* All Tab */}
            <button
              onClick={() => setSelectedCategoryGroup('all')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                selectedCategoryGroup === 'all'
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/20'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>전체</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                selectedCategoryGroup === 'all' ? 'bg-white/20' : 'bg-gray-700'
              }`}>
                {groupCounts.all}
              </span>
            </button>

            {/* Category Group Tabs */}
            {(Object.keys(CATEGORY_GROUP_CONFIG) as CategoryGroup[]).map(group => {
              const config = CATEGORY_GROUP_CONFIG[group];
              const count = groupCounts[group];
              const isActive = selectedCategoryGroup === group;

              return (
                <button
                  key={group}
                  onClick={() => setSelectedCategoryGroup(group)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                    isActive
                      ? `${config.color} border shadow-lg`
                      : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
                  }`}
                  title={config.description}
                >
                  {config.icon}
                  <span>{config.label}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                    isActive ? 'bg-white/20' : 'bg-gray-700'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex-shrink-0 p-4 border-b border-gray-700">
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="자산 검색..."
                className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
              />
            </div>

            {/* Sort Dropdown */}
            <div className="relative group">
              <button
                className="flex items-center gap-2 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-300 hover:text-white hover:border-gray-600 transition-colors"
              >
                <ArrowUpDown className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {sortBy === 'name' ? '이름' : sortBy === 'date' ? '날짜' : sortBy === 'quality' ? '품질' : '사용량'}
                </span>
                {sortOrder === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              <div className="absolute right-0 top-full mt-1 w-40 bg-gray-800 border border-gray-700 rounded-lg shadow-xl z-50 hidden group-hover:block">
                <div className="p-1">
                  <div className="text-xs text-gray-500 px-2 py-1">정렬 기준</div>
                  {([
                    { value: 'name', label: '이름순' },
                    { value: 'date', label: '날짜순' },
                    { value: 'quality', label: '품질순' },
                    { value: 'usage', label: '사용량순' },
                  ] as const).map(option => (
                    <button
                      key={option.value}
                      onClick={() => setSortBy(option.value)}
                      className={`w-full text-left px-3 py-1.5 text-sm rounded ${
                        sortBy === option.value ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-gray-700'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                  <div className="border-t border-gray-700 my-1" />
                  <div className="text-xs text-gray-500 px-2 py-1">정렬 순서</div>
                  <button
                    onClick={() => setSortOrder('asc')}
                    className={`w-full text-left px-3 py-1.5 text-sm rounded flex items-center gap-2 ${
                      sortOrder === 'asc' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    <SortAsc className="w-4 h-4" />
                    오름차순
                  </button>
                  <button
                    onClick={() => setSortOrder('desc')}
                    className={`w-full text-left px-3 py-1.5 text-sm rounded flex items-center gap-2 ${
                      sortOrder === 'desc' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    <SortDesc className="w-4 h-4" />
                    내림차순
                  </button>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`p-2 rounded-lg transition-colors ${
                showFilters ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'
              }`}
            >
              <Filter className="w-5 h-5" />
            </button>
            <button
              onClick={onRefresh}
              className="p-2 bg-gray-800 text-gray-400 hover:text-white rounded-lg transition-colors"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <div className="flex bg-gray-800 rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-gray-700 text-white' : 'text-gray-400'}`}
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-gray-700 text-white' : 'text-gray-400'}`}
              >
                <Layers className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Filters Summary */}
          {(selectedTypes.length > 0 || selectedCategories.length > 0 || minQuality > 0) && (
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-xs text-gray-500">활성 필터:</span>
              {selectedTypes.map(type => (
                <span
                  key={type}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full ${TYPE_COLORS[type]}`}
                >
                  {type}
                  <button
                    onClick={() => setSelectedTypes(selectedTypes.filter(t => t !== type))}
                    className="hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {selectedCategories.map(cat => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full border-purple-500 bg-purple-500/20 text-purple-300"
                >
                  {cat}
                  <button
                    onClick={() => setSelectedCategories(selectedCategories.filter(c => c !== cat))}
                    className="hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {minQuality > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full border-green-500 bg-green-500/20 text-green-300">
                  품질 ≥ {minQuality}
                  <button
                    onClick={() => setMinQuality(0)}
                    className="hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              <button
                onClick={() => {
                  setSelectedTypes([]);
                  setSelectedCategories([]);
                  setMinQuality(0);
                }}
                className="text-xs text-gray-400 hover:text-white underline ml-2"
              >
                모두 초기화
              </button>
            </div>
          )}

          {/* Filters Panel */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-4 overflow-hidden"
              >
                <div className="grid grid-cols-3 gap-4">
                  {/* Type Filter */}
                  <div>
                    <label className="text-xs text-gray-500 mb-2 block">타입</label>
                    <div className="flex flex-wrap gap-1">
                      {(['component', 'skill', 'pattern', 'animation'] as AssetType[]).map(type => (
                        <button
                          key={type}
                          onClick={() => {
                            setSelectedTypes(
                              selectedTypes.includes(type)
                                ? selectedTypes.filter(t => t !== type)
                                : [...selectedTypes, type]
                            );
                          }}
                          className={`px-2 py-1 text-xs rounded border ${
                            selectedTypes.includes(type)
                              ? TYPE_COLORS[type]
                              : 'border-gray-700 text-gray-400'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category Filter */}
                  <div>
                    <label className="text-xs text-gray-500 mb-2 block">카테고리</label>
                    <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                      {(['hero', 'navigation', 'card', 'button', 'form', 'color-palette', 'typography'] as AssetCategory[]).map(cat => (
                        <button
                          key={cat}
                          onClick={() => {
                            setSelectedCategories(
                              selectedCategories.includes(cat)
                                ? selectedCategories.filter(c => c !== cat)
                                : [...selectedCategories, cat]
                            );
                          }}
                          className={`px-2 py-1 text-xs rounded border ${
                            selectedCategories.includes(cat)
                              ? 'border-purple-500 bg-purple-500/20 text-purple-300'
                              : 'border-gray-700 text-gray-400'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quality Filter */}
                  <div>
                    <label className="text-xs text-gray-500 mb-2 block">
                      최소 품질: {minQuality}%
                      <span className="ml-2 text-gray-600">
                        ({minQuality === 0 ? '모두' : minQuality >= 80 ? '우수' : minQuality >= 50 ? '보통' : '기본'})
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="10"
                      value={minQuality}
                      onChange={(e) => setMinQuality(parseInt(e.target.value))}
                      className="w-full accent-purple-500"
                    />
                    <div className="flex justify-between text-xs text-gray-600 mt-1">
                      <span>0%</span>
                      <span>50%</span>
                      <span>100%</span>
                    </div>
                  </div>
                </div>

                {/* Results Count */}
                <div className="mt-4 pt-3 border-t border-gray-700/50 flex justify-between items-center">
                  <span className="text-xs text-gray-500">
                    <span className="text-purple-400 font-semibold">{filteredAssets.length}</span>개 자산 표시 중
                    {assets.length !== filteredAssets.length && (
                      <span className="text-gray-600"> (전체 {assets.length}개)</span>
                    )}
                  </span>
                  <button
                    onClick={onRefresh}
                    className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                    새로고침
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Asset List */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
            </div>
          ) : initializing ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-500">
              <RefreshCw className="w-12 h-12 mb-2 opacity-50 animate-spin" />
              <p>시스템 초기화 중...</p>
              <p className="text-sm">잠시만 기다려주세요</p>
            </div>
          ) : filteredAssets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-gray-500">
              <Package className="w-12 h-12 mb-2 opacity-50" />
              <p>{selectedCategoryGroup === 'all' ? '자산이 없습니다' : `${CATEGORY_GROUP_CONFIG[selectedCategoryGroup as CategoryGroup]?.label || selectedCategoryGroup} 자산이 없습니다`}</p>
              <p className="text-sm">{selectedCategoryGroup === 'all' ? '웹사이트를 다운로드하면 자동으로 추출됩니다' : '다른 카테고리를 선택하거나 새 자산을 추출하세요'}</p>
            </div>
          ) : viewMode === 'grid' ? (
            // 가상화된 그리드 (대량 자산 최적화)
            filteredAssets.length > 50 ? (
              <VirtualizedAssetGrid
                assets={filteredAssets}
                selectedAssetId={selectedAsset?.id}
                onAssetClick={(asset) => {
                  setSelectedAsset(asset);
                  onAssetSelect?.(asset);
                }}
                onRegisterSkill={onRegisterSkill}
              />
            ) : (
              // 일반 그리드 (소량 자산)
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAssets.map((entry) => (
                  <AssetCard
                    key={entry.asset.id}
                    entry={entry}
                    selected={selectedAsset?.id === entry.asset.id}
                    onClick={() => {
                      setSelectedAsset(entry.asset);
                      onAssetSelect?.(entry.asset);
                    }}
                    onRegisterSkill={onRegisterSkill}
                  />
                ))}
              </div>
            )
          ) : (
            // 가상화된 리스트 (대량 자산 최적화)
            filteredAssets.length > 50 ? (
              <VirtualizedAssetList
                assets={filteredAssets}
                selectedAssetId={selectedAsset?.id}
                onAssetClick={(asset) => {
                  setSelectedAsset(asset);
                  onAssetSelect?.(asset);
                }}
                onRegisterSkill={onRegisterSkill}
              />
            ) : (
              // 일반 리스트 (소량 자산)
              <div className="space-y-2">
                {filteredAssets.map((entry) => (
                  <AssetListItem
                    key={entry.asset.id}
                    entry={entry}
                    selected={selectedAsset?.id === entry.asset.id}
                    onClick={() => {
                      setSelectedAsset(entry.asset);
                      onAssetSelect?.(entry.asset);
                    }}
                    onRegisterSkill={onRegisterSkill}
                  />
                ))}
              </div>
            )
          )}
        </div>
      </div>

      {/* Right Panel - Detail */}
      {selectedAsset && (
        <div className="w-96 border-l border-gray-700 flex flex-col overflow-hidden">
          <AssetDetail
            asset={selectedAsset}
            onClose={() => setSelectedAsset(null)}
            copied={copied}
            onCopy={onCopy}
          />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Virtualized Grid Component (react-window v2)
// ============================================================================

interface VirtualizedAssetGridProps {
  assets: UnifiedRegistryEntry[];
  selectedAssetId?: string;
  onAssetClick: (asset: ExtractedAsset) => void;
  onRegisterSkill?: (asset: ExtractedAsset) => Promise<void>;
}

function VirtualizedAssetGrid({ assets, selectedAssetId, onAssetClick, onRegisterSkill }: VirtualizedAssetGridProps) {
  // Cell component for react-window v2 Grid
  const GridCell = useCallback(
    ({ columnIndex, rowIndex, style, ariaAttributes }: CellComponentProps<AssetGridCellProps>) => {
      // Calculate column count from cell width
      const cellWidth = typeof style.width === 'number' ? style.width : 200;
      const columnCount = cellWidth < 250 ? 2 : 3;
      const index = rowIndex * columnCount + columnIndex;

      if (index >= assets.length) {
        return <div style={style} {...ariaAttributes} />;
      }

      const entry = assets[index];
      return (
        <div style={{ ...style, padding: '8px' }} {...ariaAttributes}>
          <AssetCard
            entry={entry}
            selected={selectedAssetId === entry.asset.id}
            onClick={() => onAssetClick(entry.asset)}
            onRegisterSkill={onRegisterSkill}
          />
        </div>
      );
    },
    [assets, selectedAssetId, onAssetClick, onRegisterSkill]
  );

  return (
    <AutoSizer>
      {({ height, width }) => {
        if (!height || !width) {
          return (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="animate-spin" />
            </div>
          );
        }

        const columnCount = width < 768 ? 2 : 3;
        const columnWidth = Math.floor((width - 32) / columnCount);
        // NOTE: rowHeight는 실제 카드 높이(썸네일 + 메타데이터)를
        // 약간 여유 있게 잡아야 스크롤 하단에서 잘리지 않는다.
        const rowHeight = 220;
        const rowCount = Math.ceil(assets.length / columnCount);

        return (
          <GridAny
            columnCount={columnCount}
            columnWidth={columnWidth}
            // Use explicit height/width so react-window v2
            // can correctly calculate the viewport and render
            // rows to the very bottom of the scroll area.
            height={height}
            width={width}
            rowCount={rowCount}
            rowHeight={rowHeight}
            overscanCount={3}
            cellComponent={GridCell}
            cellProps={{ assets, columnCount, selectedAssetId, onAssetClick }}
          />
        );
      }}
    </AutoSizer>
  );
}

// ============================================================================
// Virtualized List Component (react-window v2)
// ============================================================================

interface VirtualizedAssetListProps {
  assets: UnifiedRegistryEntry[];
  selectedAssetId?: string;
  onAssetClick: (asset: ExtractedAsset) => void;
  onRegisterSkill?: (asset: ExtractedAsset) => Promise<void>;
}

function VirtualizedAssetList({ assets, selectedAssetId, onAssetClick, onRegisterSkill }: VirtualizedAssetListProps) {
  // Row component for react-window v2 List
  const ListRow = useCallback(
    ({ index, style, ariaAttributes }: RowComponentProps<AssetListRowProps>) => {
      if (index >= assets.length) {
        return <div style={style} {...ariaAttributes} />;
      }

      const entry = assets[index];
      return (
        <div style={{ ...style, paddingRight: '8px' }} {...ariaAttributes}>
          <AssetListItem
            entry={entry}
            selected={selectedAssetId === entry.asset.id}
            onClick={() => onAssetClick(entry.asset)}
            onRegisterSkill={onRegisterSkill}
          />
        </div>
      );
    },
    [assets, selectedAssetId, onAssetClick, onRegisterSkill]
  );

  return (
    <AutoSizer>
      {({ height, width }) => {
        if (!height || !width) {
          return (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="animate-spin" />
            </div>
          );
        }

        return (
          <ListAny
            // Use explicit height/width to ensure the virtualized
            // list renders items all the way to the bottom when
            // scrolling inside the container.
            height={height}
            width={width}
            rowCount={assets.length}
            rowHeight={72}
            overscanCount={5}
            rowComponent={ListRow}
            rowProps={{ assets, selectedAssetId, onAssetClick }}
          />
        );
      }}
    </AutoSizer>
  );
}

// ============================================================================
// Asset Card
// ============================================================================

interface AssetCardProps {
  entry: UnifiedRegistryEntry;
  selected: boolean;
  onClick: () => void;
  onRegisterSkill?: (asset: ExtractedAsset) => Promise<void>;
}

function AssetCard({ entry, selected, onClick, onRegisterSkill }: AssetCardProps) {
  const { asset, ncoSkillId } = entry;
  const quality = asset.learning.qualityScore.overall;
  const [isRegistering, setIsRegistering] = useState(false);

  const handleRegisterClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onRegisterSkill || ncoSkillId) return;

    setIsRegistering(true);
    try {
      await onRegisterSkill(asset);
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      onClick={onClick}
      className={`rounded-lg border cursor-pointer transition-colors overflow-hidden ${
        selected
          ? 'border-purple-500 bg-purple-500/10'
          : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
      }`}
    >
      {/* Thumbnail Preview Area */}
      <div className="relative h-24 bg-gray-900/50 flex items-center justify-center overflow-hidden group">
        <AssetThumbnail
          asset={asset}
          size="sm"
          showLabel={false}
          className="w-full h-full"
        />
        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Eye className="w-6 h-6 text-white" />
        </div>
        {/* Quality Badge */}
        <div className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 bg-black/70 rounded text-xs">
          <Star className="w-3 h-3 text-yellow-400" />
          <span className="text-yellow-300">{quality}</span>
        </div>
        {/* NCO Skill Badge */}
        <div className="absolute top-2 left-2">
          {ncoSkillId ? (
            <div className="flex items-center gap-1 px-1.5 py-0.5 bg-green-500/20 border border-green-500/50 rounded text-xs text-green-400">
              <Link2 className="w-3 h-3" />
              <span>NCO</span>
            </div>
          ) : onRegisterSkill && (
            <button
              onClick={handleRegisterClick}
              disabled={isRegistering}
              className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-800/80 border border-gray-600 rounded text-xs text-gray-400 hover:bg-gray-700 hover:text-white transition-colors disabled:opacity-50"
              title="NCO 스킬로 등록"
            >
              {isRegistering ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Unlink className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="p-3">
        <div className="flex items-start justify-between mb-1">
          <div className="flex items-center gap-2">
            {CATEGORY_ICONS[asset.category] || <Package className="w-4 h-4" />}
            <span className={`text-xs px-2 py-0.5 rounded border ${TYPE_COLORS[asset.type]}`}>
              {asset.type}
            </span>
          </div>
        </div>

        <h3 className="text-sm font-medium text-white truncate mb-0.5">{asset.name}</h3>
        <p className="text-xs text-gray-500 truncate">{asset.category}</p>

        <div className="flex gap-1 mt-2 flex-wrap">
          {asset.metadata.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="text-[10px] px-1.5 py-0.5 bg-gray-700 rounded text-gray-400">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================================
// Asset List Item
// ============================================================================

function AssetListItem({ entry, selected, onClick, onRegisterSkill }: AssetCardProps) {
  const { asset, ncoSkillId } = entry;
  const [isRegistering, setIsRegistering] = useState(false);

  const handleRegisterClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onRegisterSkill || ncoSkillId) return;

    setIsRegistering(true);
    try {
      await onRegisterSkill(asset);
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-4 p-3 rounded-lg border cursor-pointer transition-colors ${
        selected
          ? 'border-purple-500 bg-purple-500/10'
          : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
      }`}
    >
      <div className="flex-shrink-0">
        {CATEGORY_ICONS[asset.category] || <Package className="w-5 h-5 text-gray-400" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-white truncate">{asset.name}</span>
          <span className={`text-xs px-1.5 py-0.5 rounded border ${TYPE_COLORS[asset.type]}`}>
            {asset.type}
          </span>
          {/* NCO Skill Badge */}
          {ncoSkillId ? (
            <span className="flex items-center gap-1 px-1.5 py-0.5 bg-green-500/20 border border-green-500/50 rounded text-xs text-green-400">
              <Link2 className="w-3 h-3" />
              NCO
            </span>
          ) : onRegisterSkill && (
            <button
              onClick={handleRegisterClick}
              disabled={isRegistering}
              className="flex items-center gap-1 px-1.5 py-0.5 bg-gray-700 border border-gray-600 rounded text-xs text-gray-400 hover:bg-gray-600 hover:text-white transition-colors disabled:opacity-50"
              title="NCO 스킬로 등록"
            >
              {isRegistering ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <>
                  <Unlink className="w-3 h-3" />
                  <span>등록</span>
                </>
              )}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
          <span>{asset.category}</span>
          <span>•</span>
          <span>품질: {asset.learning.qualityScore.overall}</span>
        </div>
      </div>
      <div className="flex items-center gap-1 text-xs text-gray-500">
        <Clock className="w-3 h-3" />
        <span>{new Date(entry.createdAt).toLocaleDateString()}</span>
      </div>
    </div>
  );
}

// ============================================================================
// Asset Detail
// ============================================================================

interface AssetDetailProps {
  asset: ExtractedAsset;
  onClose: () => void;
  copied: string | null;
  onCopy: (text: string, id: string) => void;
}

function AssetDetail({ asset, onClose, copied, onCopy }: AssetDetailProps) {
  const [activeCodeTab, setActiveCodeTab] = useState<'html' | 'css' | 'react'>('html');
  const [showLivePreview, setShowLivePreview] = useState(true);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-shrink-0 p-4 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-white">{asset.name}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-700 rounded">
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>
        <div className="flex items-center gap-2 mt-2">
          <span className={`text-xs px-2 py-0.5 rounded border ${TYPE_COLORS[asset.type]}`}>
            {asset.type}
          </span>
          <span className="text-xs text-gray-500">{asset.category}</span>
        </div>
      </div>

      {/* Live Preview */}
      <div className="flex-shrink-0 border-b border-gray-700">
        <div className="flex items-center justify-between px-4 py-2 bg-gray-800/50">
          <h4 className="text-xs text-gray-500 flex items-center gap-2">
            <Eye className="w-3 h-3" />
            라이브 미리보기
          </h4>
          <button
            onClick={() => setShowLivePreview(!showLivePreview)}
            className="text-xs text-gray-400 hover:text-white"
          >
            {showLivePreview ? '숨기기' : '보기'}
          </button>
        </div>
        {showLivePreview && (
          <div className="p-4">
            <AssetPreview
              asset={asset}
              showFullPreview={false}
              enableLivePreview={true}
              className="w-full"
            />
          </div>
        )}
      </div>

      {/* Quality Scores */}
      <div className="flex-shrink-0 p-4 border-b border-gray-700">
        <h4 className="text-xs text-gray-500 mb-2">품질 점수</h4>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: '전체', value: asset.learning.qualityScore.overall },
            { label: '접근성', value: asset.learning.qualityScore.accessibility },
            { label: '성능', value: asset.learning.qualityScore.performance },
            { label: '재사용성', value: asset.learning.qualityScore.reusability },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-xs text-gray-400">{label}</span>
              <div className="flex items-center gap-1">
                <div className="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full"
                    style={{ width: `${value}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400 w-8">{value}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tags */}
      <div className="flex-shrink-0 p-4 border-b border-gray-700">
        <h4 className="text-xs text-gray-500 mb-2">태그</h4>
        <div className="flex flex-wrap gap-1">
          {asset.metadata.tags.map((tag) => (
            <span key={tag} className="text-xs px-2 py-0.5 bg-gray-700 rounded text-gray-300">
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Code */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="flex-shrink-0 flex gap-1 p-2 border-b border-gray-700">
          {[
            { id: 'html', label: 'HTML' },
            { id: 'css', label: 'CSS' },
            { id: 'react', label: 'React' },
          ].map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setActiveCodeTab(id as typeof activeCodeTab)}
              className={`px-3 py-1 text-xs rounded ${
                activeCodeTab === id
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-4 relative">
          <button
            onClick={() =>
              onCopy(
                activeCodeTab === 'html'
                  ? asset.source.html || ''
                  : activeCodeTab === 'css'
                  ? asset.source.css || ''
                  : asset.source.reactCode || '',
                `code-${activeCodeTab}`
              )
            }
            className="absolute top-4 right-4 p-2 bg-gray-700 rounded hover:bg-gray-600"
          >
            {copied === `code-${activeCodeTab}` ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4 text-gray-400" />
            )}
          </button>
          <pre className="text-xs text-gray-300 font-mono whitespace-pre-wrap">
            {activeCodeTab === 'html'
              ? asset.source.html || '(없음)'
              : activeCodeTab === 'css'
              ? asset.source.css || '(없음)'
              : asset.source.reactCode || '(없음)'}
          </pre>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Recommendations View
// ============================================================================

interface RecommendationsViewProps {
  recommendations: RecommendedAsset[];
  groups: AssetGroup[];
  context: {
    detectedIntent: string[];
    matchedKeywords: string[];
  };
  loading?: boolean;
  onRefresh: () => void;
  onAssetSelect?: (asset: ExtractedAsset) => void;
}

function RecommendationsView({ recommendations, groups, context, loading, onRefresh, onAssetSelect }: RecommendationsViewProps) {
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  // 그룹별 필터링
  const displayedRecommendations = selectedGroup
    ? recommendations.filter(r => r.groupId === selectedGroup)
    : recommendations;

  return (
    <div className="p-6 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Sparkles className="w-6 h-6 text-yellow-400" />
          <h3 className="text-lg font-medium text-white">AI 추천</h3>
          {recommendations.length > 0 && (
            <span className="text-xs bg-yellow-500/20 text-yellow-300 px-2 py-0.5 rounded-full">
              {recommendations.length}개 추천
            </span>
          )}
        </div>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-gray-400 hover:text-white rounded-lg transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span className="text-sm">새로고침</span>
        </button>
      </div>

      {/* Context Info */}
      {(context.detectedIntent.length > 0 || context.matchedKeywords.length > 0) && (
        <div className="mb-4 p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg">
          <div className="flex flex-wrap gap-2 text-xs">
            {context.detectedIntent.length > 0 && (
              <div className="flex items-center gap-1">
                <Brain className="w-3 h-3 text-purple-400" />
                <span className="text-purple-300">감지된 의도:</span>
                {context.detectedIntent.map((intent, i) => (
                  <span key={i} className="px-1.5 py-0.5 bg-purple-500/20 text-purple-200 rounded">
                    {intent}
                  </span>
                ))}
              </div>
            )}
            {context.matchedKeywords.length > 0 && (
              <div className="flex items-center gap-1 ml-2">
                <Tag className="w-3 h-3 text-blue-400" />
                <span className="text-blue-300">키워드:</span>
                {context.matchedKeywords.slice(0, 5).map((kw, i) => (
                  <span key={i} className="px-1.5 py-0.5 bg-blue-500/20 text-blue-200 rounded">
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Group Tabs */}
      {groups.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedGroup(null)}
            className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
              selectedGroup === null
                ? 'bg-purple-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            전체 ({recommendations.length})
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              onClick={() => setSelectedGroup(group.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors ${
                selectedGroup === group.id
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              <Layers className="w-3 h-3" />
              {group.name} ({group.members.length})
            </button>
          ))}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
        </div>
      )}

      {/* Empty State */}
      {!loading && recommendations.length === 0 && (
        <div className="flex flex-col items-center justify-center h-40 text-gray-500">
          <Brain className="w-12 h-12 mb-2 opacity-50" />
          <p>추천할 자산이 없습니다</p>
          <p className="text-sm">더 많은 자산을 추출하면 AI가 추천해드립니다</p>
        </div>
      )}

      {/* Recommendations Grid */}
      {!loading && displayedRecommendations.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {displayedRecommendations.map((rec) => (
            <motion.div
              key={rec.asset.id}
              whileHover={{ scale: 1.02 }}
              onClick={() => onAssetSelect?.(rec.asset)}
              className="p-4 rounded-lg border border-gray-700 bg-gray-800/50 hover:border-purple-500 cursor-pointer transition-colors"
            >
              {/* Header with Category & Type */}
              <div className="flex items-center gap-2 mb-2">
                {CATEGORY_ICONS[rec.asset.category] || <Package className="w-4 h-4" />}
                <span className={`text-xs px-2 py-0.5 rounded border ${TYPE_COLORS[rec.asset.type]}`}>
                  {rec.asset.type}
                </span>
                {rec.groupId && (
                  <span title="그룹에 속함">
                    <Layers className="w-3 h-3 text-purple-400 ml-auto" />
                  </span>
                )}
              </div>

              {/* Name & Category */}
              <h4 className="text-sm font-medium text-white truncate">{rec.asset.name}</h4>
              <p className="text-xs text-gray-500 mt-1">{rec.asset.category}</p>

              {/* Score Bar */}
              <div className="mt-2 flex items-center gap-2">
                <div className="flex-1 h-1 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-yellow-500 to-orange-500"
                    style={{ width: `${Math.round(rec.score * 100)}%` }}
                  />
                </div>
                <span className="text-xs text-yellow-400 font-medium">
                  {Math.round(rec.score * 100)}%
                </span>
              </div>

              {/* Recommendation Reasons */}
              {rec.reasons.length > 0 && (
                <div className="mt-2 space-y-1">
                  {rec.reasons.slice(0, 2).map((reason, i) => (
                    <div key={i} className="flex items-center gap-1 text-xs text-gray-400">
                      {reason.type === 'usage_frequency' && <TrendingUp className="w-3 h-3 text-green-400" />}
                      {reason.type === 'context_match' && <Tag className="w-3 h-3 text-blue-400" />}
                      {reason.type === 'quality' && <Star className="w-3 h-3 text-yellow-400" />}
                      {reason.type === 'recency' && <Clock className="w-3 h-3 text-purple-400" />}
                      {reason.type === 'cooccurrence' && <Link2 className="w-3 h-3 text-cyan-400" />}
                      {reason.type === 'similarity' && <Layers className="w-3 h-3 text-orange-400" />}
                      <span className="truncate">{reason.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Learning View
// ============================================================================

interface LearningViewProps {
  report: LearningReport | null;
  loading: boolean;
  onRefresh: () => void;
  onExport: (format: string) => void;
}

function LearningView({ report, loading, onRefresh, onExport }: LearningViewProps) {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Brain className="w-6 h-6 text-purple-400" />
          <h3 className="text-lg font-medium text-white">학습 데이터 분석</h3>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onExport('json')}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-gray-400 hover:text-white rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="text-sm">JSON</span>
          </button>
          <button
            onClick={() => onExport('csv')}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 text-gray-400 hover:text-white rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="text-sm">CSV</span>
          </button>
          <button
            onClick={onRefresh}
            className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 text-white rounded-lg transition-colors hover:bg-purple-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="text-sm">분석 실행</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
        </div>
      ) : !report ? (
        <div className="flex flex-col items-center justify-center h-40 text-gray-500">
          <BarChart3 className="w-12 h-12 mb-2 opacity-50" />
          <p>"분석 실행" 버튼을 클릭하세요</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Stats Cards */}
          <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
            <div className="text-2xl font-bold text-white">{report.registryStats.totalAssets}</div>
            <div className="text-sm text-gray-500">총 자산</div>
          </div>
          <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
            <div className="text-2xl font-bold text-white">{report.patterns.totalPatterns}</div>
            <div className="text-sm text-gray-500">패턴 수</div>
          </div>
          <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
            <div className="text-2xl font-bold text-white">{Math.round(report.benchmarks.average)}</div>
            <div className="text-sm text-gray-500">평균 품질</div>
          </div>
          <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
            <div className="text-2xl font-bold text-white">{report.feedback.totalRatings}</div>
            <div className="text-sm text-gray-500">피드백 수</div>
          </div>

          {/* Recommendations */}
          <div className="col-span-2 lg:col-span-4 p-4 rounded-lg border border-gray-700 bg-gray-800/50">
            <h4 className="text-sm font-medium text-white mb-3">AI 추천사항</h4>
            <ul className="space-y-2">
              {report.recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                  <Sparkles className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Sync View
// ============================================================================

interface SyncViewProps {
  events: SyncEvent[];
  stats: {
    totalProcessed: number;
    successfulExtractions: number;
    failedExtractions: number;
    totalAssetsExtracted: number;
    averageExtractionTime: number;
  };
}

function SyncView({ events, stats }: SyncViewProps) {
  const getEventIcon = (type: SyncEvent['type']) => {
    switch (type) {
      case 'download_complete':
        return <Download className="w-4 h-4 text-blue-400" />;
      case 'extraction_complete':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'registration_complete':
        return <Database className="w-4 h-4 text-purple-400" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-400" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <RefreshCw className="w-6 h-6 text-green-400" />
        <h3 className="text-lg font-medium text-white">동기화 현황</h3>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
          <div className="text-2xl font-bold text-white">{stats.totalProcessed}</div>
          <div className="text-sm text-gray-500">처리됨</div>
        </div>
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
          <div className="text-2xl font-bold text-green-400">{stats.successfulExtractions}</div>
          <div className="text-sm text-gray-500">성공</div>
        </div>
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
          <div className="text-2xl font-bold text-red-400">{stats.failedExtractions}</div>
          <div className="text-sm text-gray-500">실패</div>
        </div>
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
          <div className="text-2xl font-bold text-purple-400">{stats.totalAssetsExtracted}</div>
          <div className="text-sm text-gray-500">추출된 자산</div>
        </div>
        <div className="p-4 rounded-lg border border-gray-700 bg-gray-800/50">
          <div className="text-2xl font-bold text-white">{Math.round(stats.averageExtractionTime)}ms</div>
          <div className="text-sm text-gray-500">평균 시간</div>
        </div>
      </div>

      {/* Event Log */}
      <div className="border border-gray-700 rounded-lg overflow-hidden">
        <div className="bg-gray-800 px-4 py-2 text-sm font-medium text-white">이벤트 로그</div>
        <div className="max-h-96 overflow-y-auto">
          {events.length === 0 ? (
            <div className="p-4 text-center text-gray-500 text-sm">이벤트가 없습니다</div>
          ) : (
            <div className="divide-y divide-gray-700">
              {events.map((event, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2 text-sm">
                  {getEventIcon(event.type)}
                  <span className="text-gray-300 flex-1">{event.type}</span>
                  <span className="text-gray-500 text-xs">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default UnifiedAssetPanel;
