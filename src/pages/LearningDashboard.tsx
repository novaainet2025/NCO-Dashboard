import { Activity, AlertTriangle, Brain, CheckCircle, ChevronRight, Clock, Component, Grid, Inbox, RefreshCw, Settings, Shield, Sparkles, Target, TrendingDown, Zap, Database, Search, Upload, FileText } from 'lucide-react';

/**
 * Learning Dashboard Page
 *
 * Displays the NCO Auto-Learning System status, patterns,
 * error statistics, and prevention rules.
 *
 * Uses real API data from vite-learning-plugin.ts endpoints.
 * Supports i18n (English/Korean) based on user language settings.
 *
 * @module pages/LearningDashboard
 */

import { useState, useMemo, lazy, Suspense, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from '@/lib/i18n';
import {
  LearningOverviewCard,
  PatternListPanel,
} from '@/components/learning';
import {
  useLearningDashboard,
  useLearningHealth,
  useProviderSummary,
  useRuleProposals,
  useActivateRule,
} from '@/hooks/useLearningData';

import { componentLogger } from '@/lib/logger';
// Lazy load chart components (~449KB Recharts bundle)
const ProviderErrorStats = lazy(() => import('@/components/learning/ProviderErrorStats').then(m => ({ default: m.ProviderErrorStats })));
const ErrorTrendChart = lazy(() => import('@/components/learning/ErrorTrendChart').then(m => ({ default: m.ErrorTrendChart })));

// Chart loading skeleton
const ChartSkeleton = () => (
  <div className="animate-pulse bg-gray-800/50 rounded-lg h-64 flex items-center justify-center">
    <Activity className="w-8 h-8 text-gray-600 animate-spin" />
  </div>
);

// ============================================================================
// Rule Proposal Panel Component
// ============================================================================
const RuleProposalPanel = ({ t }: { t: (key: string, params?: Record<string, string | number>) => string }) => {
  const { data: proposals, isLoading } = useRuleProposals();
  const { mutate: activateRule, isPending: isActivating } = useActivateRule();

  const handleApprove = (proposalId: string) => {
    activateRule(proposalId);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border rounded-lg p-6"
    >
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
        <Inbox className="h-5 w-5 text-primary" />
        {t('learning.pendingApprovals')}
      </h3>
      <div className="space-y-2">
        {isLoading ? (
          <div className="animate-pulse space-y-2">
            <div className="h-16 bg-muted rounded-lg" />
          </div>
        ) : !proposals || proposals.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>{t('learning.noPendingProposals')}</p>
          </div>
        ) : (
          proposals.map((p) => (
            <motion.div
              key={p.proposalId}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg"
            >
              <div className="flex-shrink-0">
                <Sparkles className="h-5 w-5 text-yellow-500" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{p.rule.name}</div>
                <div className="text-xs text-muted-foreground truncate">{p.rule.description}</div>
              </div>
              <button
                onClick={() => handleApprove(p.proposalId)}
                disabled={isActivating}
                className="px-3 py-1 text-xs font-semibold bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-500"
              >
                {isActivating ? t('learning.activating') : t('learning.approve')}
              </button>
            </motion.div>
          ))
        )}
      </div>
    </motion.div>
  );
};


// ============================================================================
// Component
// ============================================================================

// RAG Knowledge Panel Component
const RAGKnowledgePanel = ({ t }: { t: (key: string, params?: Record<string, string | number>) => string }) => {
  const [stats, setStats] = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isReindexing, setIsReindexing] = useState(false);
  const [isAddingText, setIsAddingText] = useState(false);
  const [customText, setCustomText] = useState('');
  const [customSource, setCustomSource] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchData = async () => {
    try {
      const [statsRes, metricsRes] = await Promise.all([
        fetch('/api/llm-agent/api/knowledge/documents'),
        fetch('/api/llm-agent/metrics/json'),
      ]);
      const statsContentType = statsRes.headers.get('content-type');
      const metricsContentType = metricsRes.headers.get('content-type');

      if (statsRes.ok && statsContentType?.includes('application/json')) {
        setStats(await statsRes.json());
      } else {
        setStats({ total_chunks: 0, unique_sources: 0, sources: [] });
      }

      if (metricsRes.ok && metricsContentType?.includes('application/json')) {
        setMetrics(await metricsRes.json());
      } else {
        setMetrics({ metrics: { rag_searches_total: 0, context_sessions_active: 0, requests_total: 0, requests_success: 0, errors_detected: 0, errors_resolved: 0 } });
      }
    } catch (err) {
      componentLogger.error('Failed to fetch RAG data:', err);
      setStats({ total_chunks: 0, unique_sources: 0, sources: [] });
      setMetrics({ metrics: { rag_searches_total: 0, context_sessions_active: 0, requests_total: 0, requests_success: 0, errors_detected: 0, errors_resolved: 0 } });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [refreshKey]);

  const handleReindex = async () => {
    setIsReindexing(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/llm-agent/api/knowledge/reindex', { method: 'POST' });
      if (res.ok) {
        const result = await res.json();
        setStatusMessage({
          type: 'success',
          text: t('rag.reindexSuccess', { previous: result.previous_chunks, newChunks: result.new_chunks }),
        });
        setRefreshKey(k => k + 1);
      } else {
        setStatusMessage({ type: 'error', text: t('rag.reindexFailed') });
      }
    } catch {
      setStatusMessage({ type: 'error', text: t('rag.serviceUnavailable') });
    } finally {
      setIsReindexing(false);
    }
  };

  const handleAddCustomText = async () => {
    if (!customText.trim()) return;
    setIsAddingText(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/llm-agent/api/knowledge/index-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents: [{
            content: customText.trim(),
            metadata: { source: customSource.trim() || 'manual-input', type: 'manual' },
          }],
        }),
      });
      if (res.ok) {
        const result = await res.json();
        setStatusMessage({
          type: 'success',
          text: t('rag.addSuccess', { count: result.added }),
        });
        setCustomText('');
        setCustomSource('');
        setShowAddForm(false);
        setRefreshKey(k => k + 1);
      } else {
        setStatusMessage({ type: 'error', text: t('rag.addFailed') });
      }
    } catch {
      setStatusMessage({ type: 'error', text: t('rag.serviceUnavailable') });
    } finally {
      setIsAddingText(false);
    }
  };

  const handleTriggerSchedulerSync = async () => {
    setStatusMessage(null);
    try {
      const res = await fetch('/api/learning/scheduler/run?job=rag-auto-index', {
        method: 'POST',
      });
      if (res.ok) {
        setStatusMessage({ type: 'success', text: t('rag.schedulerTriggered') });
        setTimeout(() => setRefreshKey(k => k + 1), 3000);
      } else {
        setStatusMessage({ type: 'error', text: t('rag.schedulerFailed') });
      }
    } catch {
      setStatusMessage({ type: 'error', text: t('rag.schedulerFailed') });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* RAG Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <LearningOverviewCard
          title={t('rag.knowledgeChunks')}
          value={stats?.total_chunks?.toLocaleString() || 0}
          icon={<Database className="h-5 w-5" />}
          description={t('rag.knowledgeChunksDesc')}
          variant="success"
        />
        <LearningOverviewCard
          title={t('rag.documentSources')}
          value={stats?.unique_sources || 0}
          icon={<FileText className="h-5 w-5" />}
          description={t('rag.documentSourcesDesc')}
        />
        <LearningOverviewCard
          title={t('rag.ragSearches')}
          value={metrics?.metrics?.rag_searches_total || 0}
          icon={<Search className="h-5 w-5" />}
          description={t('rag.ragSearchesDesc')}
        />
        <LearningOverviewCard
          title={t('rag.contextSessions')}
          value={metrics?.metrics?.context_sessions_active || 0}
          icon={<Activity className="h-5 w-5" />}
          description={t('rag.contextSessionsDesc')}
        />
      </div>

      {/* Source List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card border rounded-lg p-6"
      >
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          {t('rag.indexedSources', { count: stats?.sources?.length || 0 })}
        </h3>
        <div className="flex flex-wrap gap-2 max-h-64 overflow-y-auto">
          {stats?.sources?.map((source: string) => (
            <span
              key={source}
              className="px-3 py-1 bg-muted rounded-full text-sm truncate max-w-xs"
            >
              {source}
            </span>
          ))}
          {(!stats?.sources || stats.sources.length === 0) && (
            <p className="text-muted-foreground">{t('rag.noSourcesIndexed')}</p>
          )}
        </div>
      </motion.div>

      {/* Status Message */}
      {statusMessage && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-lg border ${
            statusMessage.type === 'success'
              ? 'bg-green-500/10 border-green-500/30 text-green-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            {statusMessage.text}
          </div>
        </motion.div>
      )}

      {/* Quick Actions & Manual Indexing */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card border rounded-lg p-6"
      >
        <h3 className="text-lg font-semibold mb-4">{t('rag.quickActions')}</h3>
        <div className="flex gap-3 flex-wrap">
          <button
            onClick={handleReindex}
            disabled={isReindexing}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isReindexing ? 'animate-spin' : ''}`} />
            {isReindexing ? t('rag.reindexing') : t('rag.reindexAll')}
          </button>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Upload className="w-4 h-4" />
            {t('rag.addManualKnowledge')}
          </button>
          <button
            onClick={handleTriggerSchedulerSync}
            className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg hover:bg-accent transition"
          >
            <Zap className="w-4 h-4" />
            {t('rag.triggerAutoSync')}
          </button>
          <a
            href="/llm-agent"
            className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg hover:bg-accent transition"
          >
            <Brain className="w-4 h-4" />
            {t('rag.openLlmAgent')}
          </a>
          <button
            onClick={() => window.open('/api/llm-agent/docs', '_blank')}
            className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg hover:bg-accent transition"
          >
            <FileText className="w-4 h-4" />
            {t('rag.apiDocumentation')}
          </button>
        </div>

        {/* Manual Knowledge Input Form */}
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 p-4 bg-muted/50 rounded-lg border space-y-3"
          >
            <div>
              <label className="block text-sm font-medium mb-1">{t('rag.sourceName')}</label>
              <input
                type="text"
                value={customSource}
                onChange={e => setCustomSource(e.target.value)}
                placeholder={t('rag.sourceNamePlaceholder')}
                className="w-full px-3 py-2 bg-background border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t('rag.knowledgeContent')}</label>
              <textarea
                value={customText}
                onChange={e => setCustomText(e.target.value)}
                placeholder={t('rag.knowledgeContentPlaceholder')}
                rows={5}
                className="w-full px-3 py-2 bg-background border rounded-lg text-sm resize-y"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleAddCustomText}
                disabled={isAddingText || !customText.trim()}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition disabled:opacity-50"
              >
                {isAddingText ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {isAddingText ? t('rag.indexing') : t('rag.indexNow')}
              </button>
              <button
                onClick={() => { setShowAddForm(false); setCustomText(''); setCustomSource(''); }}
                className="px-4 py-2 bg-muted rounded-lg hover:bg-accent transition"
              >
                {t('rag.cancel')}
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* Service Metrics */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card border rounded-lg p-6"
      >
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          {t('rag.llmAgentMetrics')}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="p-3 bg-muted/50 rounded-lg">
            <div className="text-muted-foreground">{t('rag.requestsTotal')}</div>
            <div className="text-xl font-bold">{metrics?.metrics?.requests_total || 0}</div>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg">
            <div className="text-muted-foreground">{t('rag.successRateLabel')}</div>
            <div className="text-xl font-bold text-green-500">
              {metrics?.metrics?.requests_total > 0
                ? `${((metrics.metrics.requests_success / metrics.metrics.requests_total) * 100).toFixed(1)}%`
                : 'N/A'}
            </div>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg">
            <div className="text-muted-foreground">{t('rag.errorsDetected')}</div>
            <div className="text-xl font-bold">{metrics?.metrics?.errors_detected || 0}</div>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg">
            <div className="text-muted-foreground">{t('rag.errorsResolved')}</div>
            <div className="text-xl font-bold text-green-500">{metrics?.metrics?.errors_resolved || 0}</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export function LearningDashboard() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'learning' | 'rag'>('learning');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('7d');

  // Fetch all data using the combined hook
  const {
    overview,
    patterns,
    providerStats,
    trendData,
    rules,
    isLoading,
    refetch,
  } = useLearningDashboard(timeRange);

  // Fetch health status from SQLite
  const { data: healthData } = useLearningHealth();

  // Fetch provider summary from SQLite (more accurate data)
  const { data: providerSummary } = useProviderSummary();

  // Calculate overview metrics from API data or fallback
  const overviewMetrics = useMemo(() => {
    if (overview) {
      const unresolvedPatterns = patterns.filter(
        (p) => p.resolution.status === 'unresolved'
      ).length;

      return {
        activeRules: overview.activeRules,
        totalPatterns: overview.detectedPatterns,
        unresolvedPatterns,
        errorReduction: overview.errorReductionRate.toFixed(1),
      };
    }

    // Fallback to calculated metrics
    const activeRules = rules.filter((r) => r.isActive).length;
    const totalPatterns = patterns.length;
    const unresolvedPatterns = patterns.filter(
      (p) => p.resolution.status === 'unresolved'
    ).length;
    const totalErrors = trendData.reduce((sum, d) => sum + d.totalErrors, 0);
    const preventedErrors = trendData.reduce((sum, d) => sum + d.preventedErrors, 0);
    const errorReduction =
      totalErrors + preventedErrors > 0
        ? ((preventedErrors / (totalErrors + preventedErrors)) * 100).toFixed(1)
        : '0';

    return {
      activeRules,
      totalPatterns,
      unresolvedPatterns,
      errorReduction,
    };
  }, [overview, patterns, trendData, rules]);

  const handleRefresh = () => {
    refetch();
  };

  const handleTimeRangeChange = (range: '24h' | '7d' | '30d') => {
    setTimeRange(range);
  };

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Brain className="h-8 w-8 text-primary" />
              {t('learning.title')}
            </h1>
            <p className="text-muted-foreground mt-1">
              {t('learning.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              {t('common.refresh')}
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors">
              <Settings className="h-4 w-4" />
              {t('common.settings')}
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-2 mb-6 border-b border-border pb-2">
          <button
            onClick={() => setActiveTab('learning')}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition ${
              activeTab === 'learning'
                ? 'bg-card text-foreground border-b-2 border-primary'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
            }`}
          >
            <Brain className="w-4 h-4" />
            {t('learning.tabs.autoLearning')}
          </button>
          <button
            onClick={() => setActiveTab('rag')}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg transition ${
              activeTab === 'rag'
                ? 'bg-card text-foreground border-b-2 border-primary'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
            }`}
          >
            <Database className="w-4 h-4" />
            {t('learning.tabs.ragKnowledge')}
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'rag' ? (
          <RAGKnowledgePanel t={t} />
        ) : (
          <>
        {/* Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <LearningOverviewCard
            title={t('learning.activeRules')}
            value={overviewMetrics.activeRules}
            icon={<Shield className="h-5 w-5" />}
            description={t('learning.activeRulesDesc')}
            variant="success"
          />
          <LearningOverviewCard
            title={t('learning.detectedPatterns')}
            value={overviewMetrics.totalPatterns}
            trend={overviewMetrics.unresolvedPatterns > 0 ? 'up' : 'stable'}
            trendValue={t('learning.unresolvedPatterns', { count: overviewMetrics.unresolvedPatterns })}
            icon={<AlertTriangle className="h-5 w-5" />}
            description={t('learning.detectedPatternsDesc')}
          />
          <LearningOverviewCard
            title={t('learning.errorReduction')}
            value={`${overviewMetrics.errorReduction}%`}
            trend="down"
            trendValue={t('learning.improving')}
            icon={<TrendingDown className="h-5 w-5" />}
            description={t('learning.errorReductionDesc')}
            variant="success"
          />
          <LearningOverviewCard
            title={t('learning.systemHealth')}
            value={healthData?.status === 'healthy' ? t('learning.systemHealthGood') : t('learning.systemHealthError')}
            trend={healthData?.dbConnected ? 'stable' : 'down'}
            trendValue={healthData ? t('learning.tasksPerDay', { count: healthData.tasks24h }) : t('common.loading')}
            icon={<Activity className="h-5 w-5" />}
            description={healthData ? t('learning.failures', { count: healthData.failures24h, pending: healthData.pendingFeedback }) : t('learning.systemHealthDesc')}
            variant={healthData?.status === 'healthy' ? 'success' : 'warning'}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Charts (Lazy Loaded) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Error Trend Chart */}
            <Suspense fallback={<ChartSkeleton />}>
              <ErrorTrendChart
                data={trendData}
                isLoading={isLoading}
                timeRange={timeRange}
                onTimeRangeChange={handleTimeRangeChange}
              />
            </Suspense>

            {/* Provider Error Stats */}
            <Suspense fallback={<ChartSkeleton />}>
              <ProviderErrorStats data={providerStats} isLoading={isLoading} />
            </Suspense>
          </div>

          {/* Right Column - Patterns & Rules */}
          <div className="space-y-6">
            {/* Pattern List */}
            <PatternListPanel patterns={patterns} isLoading={isLoading} />

            {/* Rule Proposal Panel */}
            <RuleProposalPanel t={t} />

            {/* Prevention Rules */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border rounded-lg p-6"
            >
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Zap className="h-5 w-5 text-primary" />
                {t('learning.activePreventionRules')}
              </h3>
              <div className="space-y-2">
                {isLoading ? (
                  <div className="animate-pulse space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-14 bg-muted rounded-lg" />
                    ))}
                  </div>
                ) : rules.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Shield className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p>{t('learning.noRulesConfigured')}</p>
                  </div>
                ) : (
                  rules.map((rule) => (
                    <motion.div
                      key={rule.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      whileHover={{ x: 4 }}
                      className="flex items-center gap-3 p-3 bg-muted/50 hover:bg-muted rounded-lg cursor-pointer transition-colors"
                    >
                      <div className="flex-shrink-0">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">
                          {rule.name}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Target className="h-3 w-3" />
                            {t('learning.triggers', { count: rule.triggerCount })}
                          </span>
                          <span className="flex items-center gap-1">
                            <Activity className="h-3 w-3" />
                            {t('learning.successRate', { rate: rule.successRate })}
                          </span>
                          {rule.lastTriggered && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {new Date(rule.lastTriggered).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded">
                        {rule.type}
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="mt-8 text-center text-sm text-muted-foreground">
          <p>
            {t('learning.footerInfo')}
          </p>
          <p className="mt-1">
            {t('learning.lastCheck')}: {healthData?.lastChecked ? new Date(healthData.lastChecked).toLocaleString() : 'N/A'} |
            {t('learning.dbConnected')}: {healthData?.dbConnected ? '✅' : '❌'} |
            {providerSummary && ` ${t('learning.aiProvidersTracked', { count: providerSummary.length })}`}
          </p>
        </div>
          </>
        )}
      </div>
    </div>
  );
}

export default LearningDashboard;
