import { Activity, AlertTriangle, Bot, ChevronLeft, ChevronRight, Code, Copy, Cpu, Download, FileCode, FileX, GitBranch, Heart, Maximize2, Minimize2, Network, RefreshCw, Search, View, Wrench } from 'lucide-react';

/**
 * WorkspaceAnalyzerPage - 세계 최고 수준의 통합 코드베이스 분석 대시보드
 */

import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useTranslation } from '@/lib/i18n';
import { AI_PROVIDERS } from '@/lib/nco-core';

import { componentLogger } from '@/lib/logger';
// Lazy load heavy components
const EnhancedTopologyView = lazy(() => import('../components/analyzer/EnhancedTopologyView'));
const WorkspaceDiagramViewer = lazy(() => import('../components/analyzer/WorkspaceDiagramViewer'));
const ParallelAnalysisPanel = lazy(() => import('../components/analyzer/ParallelAnalysisPanel'));

// Types
type ViewMode = 'topology' | 'dependency' | 'uml' | 'flow';

interface IssueDetectionResult {
  orphans: { path: string; reasonKo: string; suggestionKo: string }[];
  duplicates: { files: string[]; similarity: number; suggestionKo: string }[];
  bottlenecks: {
    path: string;
    type: string;
    dependencyCount: number;
    suggestionKo: string;
  }[];
  conflicts: { files: string[]; reasonKo: string; riskLevel: string }[];
  mockData: {
    path: string;
    line: number;
    pattern: string;
    content: string;
    suggestionKo: string;
  }[];
  healthScore: number;
}

interface AIAnalysisResult {
  ai: string;
  status: 'pending' | 'analyzing' | 'completed' | 'error';
  analysis?: { summaryKo: string; issues: string[]; suggestions: string[] };
  latency?: number;
}

// Loading component
const LoadingSpinner = () => (
  <div className="flex items-center justify-center h-full">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
  </div>
);

export default function WorkspaceAnalyzerPage() {
  const { currentWorkspace } = useWorkspace();
  const { t } = useTranslation();

  // View state
  const [activeView, setActiveView] = useState<ViewMode>('dependency');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showParallelAnalysis, setShowParallelAnalysis] = useState(false);

  // Analysis state
  const [issues, setIssues] = useState<IssueDetectionResult>({
    orphans: [],
    duplicates: [],
    bottlenecks: [],
    conflicts: [],
    mockData: [],
    healthScore: 100,
  });

  // AI Analysis state
  const [aiResults, setAiResults] = useState<AIAnalysisResult[]>([]);

  // Quick fix state
  const [fixingType, setFixingType] = useState<string | null>(null);
  const [showFixConfirm, setShowFixConfirm] = useState<{
    type: string;
    count: number;
  } | null>(null);
  const [fixResult, setFixResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  // Registered issues from AI/100-agent analysis
  const [registeredIssues, setRegisteredIssues] = useState<any[]>([]);

  // Run full analysis
  const runFullAnalysis = useCallback(async () => {
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/analyzer/full-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: currentWorkspace?.path || currentWorkspace?.name || 'default',
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setIssues(data);
      }
    } catch (error) {
      componentLogger.error('Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  }, [currentWorkspace]);

  // Run AI analysis
  const runAIAnalysis = useCallback(async () => {
    const providers = AI_PROVIDERS.filter(p => p !== 'gemini-api');
    setAiResults(providers.map((ai) => ({ ai, status: 'pending' as const })));

    for (let i = 0; i < providers.length; i++) {
      const ai = providers[i];
      setAiResults((prev) =>
        prev.map((r, idx) => (idx === i ? { ...r, status: 'analyzing' as const } : r))
      );

      try {
        const startTime = Date.now();
        const response = await fetch('/api/analyzer/ai-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ai,
            workspace: currentWorkspace?.path || currentWorkspace?.name || 'default',
            issues,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          setAiResults((prev) =>
            prev.map((r, idx) =>
              idx === i
                ? {
                    ...r,
                    status: 'completed' as const,
                    analysis: data.analysis,
                    latency: Date.now() - startTime,
                  }
                : r
            )
          );
        }
      } catch {
        setAiResults((prev) =>
          prev.map((r, idx) => (idx === i ? { ...r, status: 'error' as const } : r))
        );
      }
    }
  }, [currentWorkspace, issues]);

  // Quick fix handler - shows confirmation
  const handleQuickFix = useCallback((type: string, count: number) => {
    if (count === 0) return;
    setShowFixConfirm({ type, count });
  }, []);

  // Execute quick fix
  const executeQuickFix = useCallback(
    async (type: string) => {
      setShowFixConfirm(null);
      setFixingType(type);

      try {
        const response = await fetch('/api/analyzer/fix/quick', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type,
            dryRun: false,
            maxItems: 5,
            workspace: currentWorkspace?.path || currentWorkspace?.name || 'default',
          }),
        });

        const result = await response.json();

        if (response.ok && result.success) {
          setFixResult({
            success: true,
            message: t('workspace.analyzer.fixResult.success', {
              count: result.fixed || 0,
            }),
          });
          // Refresh analysis after fix
          runFullAnalysis();
        } else {
          setFixResult({
            success: false,
            message: result.error || t('workspace.analyzer.fixResult.failed'),
          });
        }
      } catch (error) {
        setFixResult({
          success: false,
          message: t('workspace.analyzer.fixResult.networkError'),
        });
      } finally {
        setFixingType(null);
        // Auto-hide result after 3 seconds
        setTimeout(() => setFixResult(null), 3000);
      }
    },
    [currentWorkspace, runFullAnalysis]
  );

  // Fetch registered issues
  const fetchRegisteredIssues = useCallback(async () => {
    try {
      const response = await fetch('/api/analyzer/registered-issues');
      if (response.ok) {
        const data = await response.json();
        setRegisteredIssues(data.issues || []);
      }
    } catch (error) {
      componentLogger.error('Failed to fetch registered issues:', error);
    }
  }, []);

  // Fix a registered issue
  const fixRegisteredIssue = useCallback(
    async (issueId: string, action: 'fix' | 'dismiss') => {
      setFixingType(issueId);
      try {
        const response = await fetch('/api/analyzer/fix-registered', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ issueId, action }),
        });

        if (response.ok) {
          const result = await response.json();
          setFixResult({ success: true, message: result.message });
          // Refresh registered issues
          fetchRegisteredIssues();
          // Refresh analysis if fixed
          if (action === 'fix') {
            runFullAnalysis();
          }
        } else {
          setFixResult({
            success: false,
            message: t('workspace.analyzer.fixResult.processFailed'),
          });
        }
      } catch (error) {
        setFixResult({
          success: false,
          message: t('workspace.analyzer.fixResult.networkError'),
        });
      } finally {
        setFixingType(null);
        setTimeout(() => setFixResult(null), 3000);
      }
    },
    [fetchRegisteredIssues, runFullAnalysis]
  );

  // Fix all registered issues
  const fixAllRegisteredIssues = useCallback(async () => {
    if (registeredIssues.length === 0) return;

    setFixingType('all');
    let totalFixed = 0;

    try {
      // Fix all issues sequentially
      for (const issue of registeredIssues) {
        const response = await fetch('/api/analyzer/fix-registered', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ issueId: issue.id, action: 'fix' }),
        });

        if (response.ok) {
          const result = await response.json();
          totalFixed += result.fixed || 0;
        }
      }

      setFixResult({
        success: true,
        message: t('workspace.analyzer.fixResult.totalSuccess', {
          count: totalFixed,
        }),
      });
      // Refresh both lists
      fetchRegisteredIssues();
      runFullAnalysis();
    } catch (error) {
      setFixResult({
        success: false,
        message: t('workspace.analyzer.fixResult.partialFailed'),
      });
    } finally {
      setFixingType(null);
      setTimeout(() => setFixResult(null), 3000);
    }
  }, [registeredIssues, fetchRegisteredIssues, runFullAnalysis]);

  // Re-run analysis when workspace changes (use stable dependency)
  // 🔥 FIX: Use useMemo to prevent infinite loop from recreated workspacePath
  const workspacePath = useMemo(
    () => currentWorkspace?.path || currentWorkspace?.name || 'default',
    [currentWorkspace?.path, currentWorkspace?.name]
  );

  // 🔥 FIX: Add ref to prevent multiple calls during mount
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    // Prevent double-run on StrictMode or rapid workspace changes
    if (hasInitializedRef.current && workspacePath === 'default') return;
    hasInitializedRef.current = true;

    runFullAnalysis();
    fetchRegisteredIssues();
  }, [workspacePath, runFullAnalysis, fetchRegisteredIssues]);

  // View mode labels (topology restored)
  const viewModes = [
    {
      id: 'topology' as const,
      label: t('workspace.analyzer.viewModes.topology'),
      icon: Network,
    },
    {
      id: 'dependency' as const,
      label: t('workspace.analyzer.viewModes.dependency'),
      icon: GitBranch,
    },
    {
      id: 'uml' as const,
      label: t('workspace.analyzer.viewModes.uml'),
      icon: FileCode,
    },
    {
      id: 'flow' as const,
      label: t('workspace.analyzer.viewModes.flow'),
      icon: Activity,
    },
  ];

  // Health score color
  const healthColor =
    issues.healthScore >= 80
      ? 'text-green-400'
      : issues.healthScore >= 60
        ? 'text-yellow-400'
        : 'text-red-400';

  return (
    <div className="h-full flex flex-col bg-background text-white">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-border bg-card/50">
        <div className="flex items-center justify-between px-4 py-3">
          {/* Left: Title & View Mode */}
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold text-blue-400">{t('workspace.analyzer.title')}</h1>
            <div className="flex items-center gap-1 bg-card rounded-lg p-1">
              {viewModes.map((mode) => {
                const Icon = mode.icon;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setActiveView(mode.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                      activeView === mode.id
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-400 hover:text-white hover:bg-gray-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden lg:inline">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Search */}
          <div className="flex-1 max-w-md mx-8">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('workspace.analyzer.searchPlaceholder')}
                className="w-full bg-gray-700 border border-border rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={runFullAnalysis}
              disabled={isAnalyzing}
              className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
              {isAnalyzing ? t('workspace.analyzer.analyzing') : t('workspace.analyzer.reanalyze')}
            </button>
            <button
              onClick={runAIAnalysis}
              className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm font-medium"
            >
              <Bot className="w-4 h-4" />
              {t('workspace.analyzer.aiDiagnosis')}
            </button>
            <button
              onClick={() => setShowParallelAnalysis(true)}
              className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 rounded-lg text-sm font-medium"
              title={t('workspace.analyzer.parallelAnalysis.title')}
            >
              <Cpu className="w-4 h-4" />
              100-Agent
            </button>
            <button
              onClick={() => setShowLeftPanel(!showLeftPanel)}
              className="p-2 hover:bg-gray-700 rounded-lg"
            >
              {showLeftPanel ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={() => setShowRightPanel(!showRightPanel)}
              className="p-2 hover:bg-gray-700 rounded-lg"
            >
              {showRightPanel ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Left Panel: Issue Summary */}
        {showLeftPanel && (
          <div className="w-64 flex-shrink-0 bg-card/30 border-r border-border overflow-y-auto">
            <div className="p-3 border-b border-border">
              <h2 className="text-sm font-medium text-gray-300">
                {t('workspace.analyzer.panels.issuesSummary')}
              </h2>
            </div>
            <div className="p-3 space-y-3">
              <IssueCard
                icon={FileX}
                label={t('workspace.analyzer.issues.orphans')}
                count={issues.orphans.length}
                color="text-red-400"
                type="orphans"
                onFix={handleQuickFix}
                isFixing={fixingType === 'orphans'}
              />
              <IssueCard
                icon={Copy}
                label={t('workspace.analyzer.issues.duplicates')}
                count={issues.duplicates.length}
                color="text-yellow-400"
                type="duplicates"
                onFix={handleQuickFix}
                isFixing={fixingType === 'duplicates'}
              />
              <IssueCard
                icon={AlertTriangle}
                label={t('workspace.analyzer.issues.bottlenecks')}
                count={issues.bottlenecks.length}
                color="text-orange-400"
                type="bottlenecks"
                onFix={handleQuickFix}
                isFixing={fixingType === 'bottlenecks'}
              />
              <IssueCard
                icon={Code}
                label={t('workspace.analyzer.issues.mockData')}
                count={issues.mockData.length}
                color="text-blue-400"
                type="mockData"
                onFix={handleQuickFix}
                isFixing={fixingType === 'mockData'}
              />
            </div>

            {/* AI Results */}
            {aiResults.length > 0 && (
              <>
                <div className="p-3 border-t border-border">
                  <h2 className="text-sm font-medium text-gray-300">
                    {t('workspace.analyzer.nodeDetails.aiAnalysis')}
                  </h2>
                </div>
                <div className="p-3 space-y-2">
                  {aiResults.map((result) => (
                    <div key={result.ai} className="flex items-center justify-between text-xs">
                      <span className="text-gray-400">{result.ai}</span>
                      <span
                        className={
                          result.status === 'completed'
                            ? 'text-green-400'
                            : result.status === 'analyzing'
                              ? 'text-blue-400'
                              : result.status === 'error'
                                ? 'text-red-400'
                                : 'text-gray-500'
                        }
                      >
                        {result.status === 'completed'
                          ? t('workspace.analyzer.status.completed')
                          : result.status === 'analyzing'
                            ? t('workspace.analyzer.status.analyzing')
                            : result.status === 'error'
                              ? t('workspace.analyzer.status.error')
                              : t('workspace.analyzer.status.pending')}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Registered Issues from AI/100-Agent Analysis */}
            {registeredIssues.length > 0 && (
              <>
                <div className="p-3 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-medium text-purple-400 flex items-center gap-2">
                      <Cpu className="w-4 h-4" />
                      {t('workspace.analyzer.registeredIssues.title', {
                        count: registeredIssues.length,
                      })}
                    </h2>
                    <button
                      onClick={fixAllRegisteredIssues}
                      disabled={fixingType === 'all'}
                      className="text-xs px-2 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded disabled:opacity-50 flex items-center gap-1"
                      title={t('workspace.analyzer.registeredIssues.fixAllTooltip')}
                    >
                      {fixingType === 'all' ? (
                        <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Wrench className="w-3 h-3" />
                      )}
                      {t('workspace.analyzer.registeredIssues.fixAll')}
                    </button>
                  </div>
                </div>
                <div className="p-3 space-y-2 max-h-64 overflow-y-auto">
                  {registeredIssues.map((issue: any) => (
                    <div
                      key={issue.id}
                      className="bg-purple-900/20 border border-purple-700/30 rounded p-2"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={`text-xs px-1.5 py-0.5 rounded ${
                            issue.type === 'console'
                              ? 'bg-yellow-900/50 text-yellow-400'
                              : issue.type === 'todo'
                                ? 'bg-blue-900/50 text-blue-400'
                                : issue.type === 'fixme'
                                  ? 'bg-red-900/50 text-red-400'
                                  : 'bg-gray-700 text-gray-400'
                          }`}
                        >
                          {issue.type}
                        </span>
                        <span className="text-xs text-gray-500">
                          {t('workspace.analyzer.registeredIssues.countLabel', {
                            count: issue.count,
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 truncate mb-2" title={issue.description}>
                        {issue.description}
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => fixRegisteredIssue(issue.id, 'fix')}
                          disabled={fixingType === issue.id}
                          className="flex-1 text-xs px-2 py-1 bg-green-600/80 hover:bg-green-600 text-white rounded disabled:opacity-50 flex items-center justify-center gap-1"
                        >
                          {fixingType === issue.id ? (
                            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Wrench className="w-3 h-3" />
                          )}
                          {t('workspace.analyzer.registeredIssues.fix')}
                        </button>
                        <button
                          onClick={() => fixRegisteredIssue(issue.id, 'dismiss')}
                          disabled={fixingType === issue.id}
                          className="flex-1 text-xs px-2 py-1 bg-gray-600/80 hover:bg-gray-600 text-white rounded disabled:opacity-50"
                        >
                          {t('workspace.analyzer.registeredIssues.dismiss')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Center: Visualization */}
        <div className="flex-1 bg-background overflow-hidden">
          <Suspense fallback={<LoadingSpinner />}>
            {activeView === 'topology' ? (
              <EnhancedTopologyView
                workspace={currentWorkspace?.path || currentWorkspace?.name || 'default'}
              />
            ) : (
              <WorkspaceDiagramViewer
                workspace={currentWorkspace?.path || currentWorkspace?.name || 'default'}
                diagramType={
                  activeView === 'uml' ? 'class' : activeView === 'flow' ? 'flow' : 'dependency'
                }
                searchQuery={searchQuery}
              />
            )}
          </Suspense>
        </div>

        {/* Right Panel: Details */}
        {showRightPanel && (
          <div className="w-80 flex-shrink-0 bg-card/30 border-l border-border overflow-y-auto">
            <div className="p-3 border-b border-border">
              <h2 className="text-sm font-medium text-gray-300">
                {t('workspace.analyzer.panels.nodeInfo')}
              </h2>
            </div>

            {/* Orphan Files */}
            {issues.orphans.length > 0 && (
              <div className="p-3 border-b border-border">
                <h3 className="text-xs font-medium text-red-400 mb-2">
                  {t('workspace.analyzer.issues.orphans')} ({issues.orphans.length})
                </h3>
                <div className="space-y-2">
                  {issues.orphans.slice(0, 5).map((orphan, idx) => (
                    <div key={idx} className="bg-red-900/20 rounded p-2">
                      <p className="text-xs text-white truncate">{orphan.path}</p>
                      <p className="text-xs text-gray-400">{orphan.reasonKo}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bottlenecks */}
            {issues.bottlenecks.length > 0 && (
              <div className="p-3 border-b border-border">
                <h3 className="text-xs font-medium text-orange-400 mb-2">
                  {t('workspace.analyzer.issues.bottlenecks')} ({issues.bottlenecks.length})
                </h3>
                <div className="space-y-2">
                  {issues.bottlenecks.slice(0, 5).map((bottleneck, idx) => (
                    <div key={idx} className="bg-orange-900/20 rounded p-2">
                      <p className="text-xs text-white truncate">{bottleneck.path}</p>
                      <p className="text-xs text-gray-400">
                        {t('workspace.analyzer.bottleneckDependencies', {
                          count: bottleneck.dependencyCount,
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mock Data */}
            {issues.mockData.length > 0 && (
              <div className="p-3">
                <h3 className="text-xs font-medium text-blue-400 mb-2">
                  {t('workspace.analyzer.issues.mockData')} ({issues.mockData.length})
                </h3>
                <div className="space-y-2">
                  {issues.mockData.slice(0, 5).map((mock, idx) => (
                    <div key={idx} className="bg-blue-900/20 rounded p-2">
                      <p className="text-xs text-white truncate">
                        {mock.path}:{mock.line}
                      </p>
                      <code className="text-xs text-yellow-300 block truncate">{mock.content}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Metrics Bar */}
      <div className="flex-shrink-0 border-t border-border bg-card/80 px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">
              {t('workspace.analyzer.metricsBar.workspace')}:{' '}
              <span className="text-white">{currentWorkspace?.name || 'default'}</span>
            </span>
            {isAnalyzing && (
              <span className="flex items-center gap-2 text-blue-400 text-sm">
                <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                {t('workspace.analyzer.status.analyzing')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-6">
            <MetricItem
              icon={FileX}
              label={t('workspace.analyzer.metricsBar.orphans')}
              value={issues.orphans.length}
              color={issues.orphans.length > 0 ? 'text-red-400' : 'text-gray-400'}
            />
            <MetricItem
              icon={Copy}
              label={t('workspace.analyzer.metricsBar.duplicates')}
              value={issues.duplicates.length}
              color={issues.duplicates.length > 0 ? 'text-yellow-400' : 'text-gray-400'}
            />
            <MetricItem
              icon={AlertTriangle}
              label={t('workspace.analyzer.metricsBar.bottlenecks')}
              value={issues.bottlenecks.length}
              color={issues.bottlenecks.length > 0 ? 'text-orange-400' : 'text-gray-400'}
            />
            <MetricItem
              icon={Code}
              label={t('workspace.analyzer.metricsBar.mockData')}
              value={issues.mockData.length}
              color={issues.mockData.length > 0 ? 'text-blue-400' : 'text-gray-400'}
            />

            <div className="w-px h-4 bg-gray-700" />

            <div className="flex items-center gap-2">
              <Heart className={`w-4 h-4 ${healthColor}`} />
              <span className="text-xs text-gray-400">
                {t('workspace.analyzer.metricsBar.health')}:
              </span>
              <span className={`text-sm font-bold ${healthColor}`}>{issues.healthScore}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* 100-Agent Parallel Analysis Panel */}
      <Suspense fallback={null}>
        <ParallelAnalysisPanel
          workspace={currentWorkspace?.path || currentWorkspace?.name || 'default'}
          isOpen={showParallelAnalysis}
          onClose={() => setShowParallelAnalysis(false)}
          onIssuesRegistered={fetchRegisteredIssues}
        />
      </Suspense>

      {/* Fix Confirmation Modal */}
      {showFixConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg p-6 max-w-md mx-4 border border-border">
            <h3 className="text-lg font-semibold text-white mb-3">
              {t('workspace.analyzer.fixConfirm.title')}
            </h3>
            <p className="text-gray-300 mb-4">
              {showFixConfirm.type === 'orphans' &&
                t('workspace.analyzer.fixConfirm.orphans', {
                  count: showFixConfirm.count,
                })}
              {showFixConfirm.type === 'duplicates' &&
                t('workspace.analyzer.fixConfirm.duplicates', {
                  count: showFixConfirm.count,
                })}
              {showFixConfirm.type === 'bottlenecks' &&
                t('workspace.analyzer.fixConfirm.bottlenecks', {
                  count: showFixConfirm.count,
                })}
              {showFixConfirm.type === 'mockData' &&
                t('workspace.analyzer.fixConfirm.mockData', {
                  count: showFixConfirm.count,
                })}
            </p>
            <p className="text-xs text-yellow-400 mb-4">
              {t('workspace.analyzer.fixConfirm.warning')}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowFixConfirm(null)}
                className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={() => executeQuickFix(showFixConfirm.type)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                {t('workspace.analyzer.fixConfirm.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fix Result Toast */}
      {fixResult && (
        <div
          className={`fixed bottom-4 right-4 px-4 py-3 rounded-lg shadow-lg z-50 ${
            fixResult.success ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          <p className="text-white text-sm">{fixResult.message}</p>
        </div>
      )}
    </div>
  );
}

// Helper components
function IssueCard({
  icon: Icon,
  label,
  count,
  color,
  type,
  onFix,
  isFixing,
}: {
  icon: any;
  label: string;
  count: number;
  color: string;
  type?: string;
  onFix?: (type: string, count: number) => void;
  isFixing?: boolean;
}) {
  return (
    <div className="flex items-center justify-between p-2 bg-card/50 rounded-lg group">
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm text-gray-300">{label}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className={`text-sm font-medium ${count > 0 ? color : 'text-gray-500'}`}>
          {count}
        </span>
        {type && onFix && count > 0 && (
          <button
            onClick={() => onFix(type, count)}
            disabled={isFixing}
            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white disabled:opacity-50"
            title="수정하기"
          >
            {isFixing ? (
              <div className="w-3.5 h-3.5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Wrench className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

function MetricItem({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: any;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className={`w-3.5 h-3.5 ${color}`} />
      <span className="text-xs text-gray-400">{label}:</span>
      <span className={`text-xs font-medium ${color}`}>{value}</span>
    </div>
  );
}
