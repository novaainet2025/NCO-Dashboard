/**
 * WorkspaceAnalyzerPage - 세계 최고 수준의 통합 코드베이스 분석 대시보드
 */

import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import {
  Network, GitBranch, FileCode, Activity,
  AlertTriangle, Search, RefreshCw, Download,
  ChevronLeft, ChevronRight, Maximize2, Minimize2,
  Bot, FileX, Copy, Code, Heart, Cpu, Wrench
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useWorkspaceAnalyzerTranslations } from '../hooks/useWorkspaceAnalyzerTranslations';

// Lazy load heavy components
const EnhancedTopologyView = lazy(() => import('../components/analyzer/EnhancedTopologyView'));
const WorkspaceDiagramViewer = lazy(() => import('../components/analyzer/WorkspaceDiagramViewer'));
const ParallelAnalysisPanel = lazy(() => import('../components/analyzer/ParallelAnalysisPanel'));
const IssueResolverPanel = lazy(() => import('../components/analyzer/IssueResolverPanel'));

// Types
type ViewMode = 'topology' | 'dependency' | 'uml' | 'flow';

interface IssueDetectionResult {
  orphans: { path: string; reasonKo: string; suggestionKo: string }[];
  duplicates: { files: string[]; similarity: number; suggestionKo: string }[];
  bottlenecks: { path: string; type: string; dependencyCount: number; suggestionKo: string }[];
  conflicts: { files: string[]; reasonKo: string; riskLevel: string }[];
  mockData: { path: string; line: number; pattern: string; content: string; suggestionKo: string }[];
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
  const tr = useWorkspaceAnalyzerTranslations();

  // View state
  const [activeView, setActiveView] = useState<ViewMode>('dependency');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showParallelAnalysis, setShowParallelAnalysis] = useState(false);
  const [showIssueResolver, setShowIssueResolver] = useState(false);

  // Analysis state
  const [issues, setIssues] = useState<IssueDetectionResult>({
    orphans: [],
    duplicates: [],
    bottlenecks: [],
    conflicts: [],
    mockData: [],
    healthScore: 100
  });

  // AI Analysis state
  const [aiResults, setAiResults] = useState<AIAnalysisResult[]>([]);

  // Run full analysis
  const runFullAnalysis = useCallback(async () => {
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/analyzer/full-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: currentWorkspace?.path || currentWorkspace?.name || 'default' })
      });

      if (response.ok) {
        const data = await response.json();
        setIssues(data);
      }
    } catch (error) {
      console.error('Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  }, [currentWorkspace]);

  // Run AI analysis
  const runAIAnalysis = useCallback(async () => {
    const providers = ['gemini', 'claude-code', 'codex', 'copilot', 'ollama', 'cursor-agent'];
    setAiResults(providers.map(ai => ({ ai, status: 'pending' as const })));

    for (let i = 0; i < providers.length; i++) {
      const ai = providers[i];
      setAiResults(prev => prev.map((r, idx) => idx === i ? { ...r, status: 'analyzing' as const } : r));

      try {
        const startTime = Date.now();
        const response = await fetch('/api/analyzer/ai-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ai, workspace: currentWorkspace?.path || currentWorkspace?.name || 'default', issues })
        });

        if (response.ok) {
          const data = await response.json();
          setAiResults(prev => prev.map((r, idx) => idx === i ? {
            ...r,
            status: 'completed' as const,
            analysis: data.analysis,
            latency: Date.now() - startTime
          } : r));
        }
      } catch {
        setAiResults(prev => prev.map((r, idx) => idx === i ? { ...r, status: 'error' as const } : r));
      }
    }
  }, [currentWorkspace, issues]);

  // Re-run analysis when workspace changes (use stable dependency)
  const workspacePath = currentWorkspace?.path || currentWorkspace?.name || 'default';
  useEffect(() => {
    runFullAnalysis();
  }, [workspacePath]);

  // View mode labels
  const viewModes = [
    { id: 'topology' as const, label: tr.viewModes.topology, icon: Network },
    { id: 'dependency' as const, label: tr.viewModes.dependency, icon: GitBranch },
    { id: 'uml' as const, label: tr.viewModes.uml, icon: FileCode },
    { id: 'flow' as const, label: tr.viewModes.flow, icon: Activity }
  ];

  // Health score color
  const healthColor = issues.healthScore >= 80 ? 'text-green-400' : issues.healthScore >= 60 ? 'text-yellow-400' : 'text-red-400';

  return (
    <div className="h-full flex flex-col bg-gray-900 text-white">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-gray-700 bg-gray-800/50">
        <div className="flex items-center justify-between px-4 py-3">
          {/* Left: Title & View Mode */}
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold text-blue-400">{tr.title}</h1>
            <div className="flex items-center gap-1 bg-gray-800 rounded-lg p-1">
              {viewModes.map(mode => {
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
                placeholder={tr.searchPlaceholder}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              {isAnalyzing ? tr.analyzing : tr.reanalyze}
            </button>
            <button
              onClick={runAIAnalysis}
              className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm font-medium"
            >
              <Bot className="w-4 h-4" />
              {tr.aiDiagnosis}
            </button>
            <button
              onClick={() => setShowParallelAnalysis(true)}
              className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 rounded-lg text-sm font-medium"
              title="100개 에이전트 병렬 분석"
            >
              <Cpu className="w-4 h-4" />
              100-Agent
            </button>
            <button
              onClick={() => setShowIssueResolver(true)}
              disabled={issues.orphans.length + issues.duplicates.length + issues.bottlenecks.length + issues.mockData.length === 0}
              className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 rounded-lg text-sm font-medium disabled:opacity-50"
              title="이슈 해결 센터"
            >
              <Wrench className="w-4 h-4" />
              이슈 해결
            </button>
            <button
              onClick={() => setShowLeftPanel(!showLeftPanel)}
              className="p-2 hover:bg-gray-700 rounded-lg"
            >
              {showLeftPanel ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowRightPanel(!showRightPanel)}
              className="p-2 hover:bg-gray-700 rounded-lg"
            >
              {showRightPanel ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Left Panel: Issue Summary */}
        {showLeftPanel && (
          <div className="w-64 flex-shrink-0 bg-gray-800/30 border-r border-gray-700 overflow-y-auto">
            <div className="p-3 border-b border-gray-700">
              <h2 className="text-sm font-medium text-gray-300">{tr.panels.issuesSummary}</h2>
            </div>
            <div className="p-3 space-y-3">
              <IssueCard icon={FileX} label={tr.issues.orphans} count={issues.orphans.length} color="text-red-400" />
              <IssueCard icon={Copy} label={tr.issues.duplicates} count={issues.duplicates.length} color="text-yellow-400" />
              <IssueCard icon={AlertTriangle} label={tr.issues.bottlenecks} count={issues.bottlenecks.length} color="text-orange-400" />
              <IssueCard icon={Code} label={tr.issues.mockData} count={issues.mockData.length} color="text-blue-400" />
            </div>

            {/* AI Results */}
            {aiResults.length > 0 && (
              <>
                <div className="p-3 border-t border-gray-700">
                  <h2 className="text-sm font-medium text-gray-300">{tr.nodeDetails.aiAnalysis}</h2>
                </div>
                <div className="p-3 space-y-2">
                  {aiResults.map(result => (
                    <div key={result.ai} className="flex items-center justify-between text-xs">
                      <span className="text-gray-400">{result.ai}</span>
                      <span className={
                        result.status === 'completed' ? 'text-green-400' :
                        result.status === 'analyzing' ? 'text-blue-400' :
                        result.status === 'error' ? 'text-red-400' : 'text-gray-500'
                      }>
                        {result.status === 'completed' ? tr.status.completed :
                         result.status === 'analyzing' ? tr.status.analyzing :
                         result.status === 'error' ? tr.status.error : tr.status.pending}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Center: Visualization */}
        <div className="flex-1 bg-gray-900 overflow-hidden">
          <Suspense fallback={<LoadingSpinner />}>
            {activeView === 'topology' ? (
              <EnhancedTopologyView workspace={currentWorkspace?.path || currentWorkspace?.name || 'default'} />
            ) : (
              <WorkspaceDiagramViewer
                workspace={currentWorkspace?.path || currentWorkspace?.name || 'default'}
                diagramType={activeView === 'uml' ? 'class' : activeView === 'flow' ? 'flow' : 'dependency'}
                searchQuery={searchQuery}
              />
            )}
          </Suspense>
        </div>

        {/* Right Panel: Details */}
        {showRightPanel && (
          <div className="w-80 flex-shrink-0 bg-gray-800/30 border-l border-gray-700 overflow-y-auto">
            <div className="p-3 border-b border-gray-700">
              <h2 className="text-sm font-medium text-gray-300">{tr.panels.nodeInfo}</h2>
            </div>

            {/* Orphan Files */}
            {issues.orphans.length > 0 && (
              <div className="p-3 border-b border-gray-700">
                <h3 className="text-xs font-medium text-red-400 mb-2">{tr.issues.orphans} ({issues.orphans.length})</h3>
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
              <div className="p-3 border-b border-gray-700">
                <h3 className="text-xs font-medium text-orange-400 mb-2">{tr.issues.bottlenecks} ({issues.bottlenecks.length})</h3>
                <div className="space-y-2">
                  {issues.bottlenecks.slice(0, 5).map((bottleneck, idx) => (
                    <div key={idx} className="bg-orange-900/20 rounded p-2">
                      <p className="text-xs text-white truncate">{bottleneck.path}</p>
                      <p className="text-xs text-gray-400">{bottleneck.dependencyCount}개 의존</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mock Data */}
            {issues.mockData.length > 0 && (
              <div className="p-3">
                <h3 className="text-xs font-medium text-blue-400 mb-2">{tr.issues.mockData} ({issues.mockData.length})</h3>
                <div className="space-y-2">
                  {issues.mockData.slice(0, 5).map((mock, idx) => (
                    <div key={idx} className="bg-blue-900/20 rounded p-2">
                      <p className="text-xs text-white truncate">{mock.path}:{mock.line}</p>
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
      <div className="flex-shrink-0 border-t border-gray-700 bg-gray-800/80 px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400">{tr.metricsBar.workspace}: <span className="text-white">{currentWorkspace?.name || 'default'}</span></span>
            {isAnalyzing && (
              <span className="flex items-center gap-2 text-blue-400 text-sm">
                <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                {tr.status.analyzing}
              </span>
            )}
          </div>

          <div className="flex items-center gap-6">
            <MetricItem icon={FileX} label={tr.metricsBar.orphans} value={issues.orphans.length} color={issues.orphans.length > 0 ? 'text-red-400' : 'text-gray-400'} />
            <MetricItem icon={Copy} label={tr.metricsBar.duplicates} value={issues.duplicates.length} color={issues.duplicates.length > 0 ? 'text-yellow-400' : 'text-gray-400'} />
            <MetricItem icon={AlertTriangle} label={tr.metricsBar.bottlenecks} value={issues.bottlenecks.length} color={issues.bottlenecks.length > 0 ? 'text-orange-400' : 'text-gray-400'} />
            <MetricItem icon={Code} label={tr.metricsBar.mockData} value={issues.mockData.length} color={issues.mockData.length > 0 ? 'text-blue-400' : 'text-gray-400'} />

            <div className="w-px h-4 bg-gray-700" />

            <div className="flex items-center gap-2">
              <Heart className={`w-4 h-4 ${healthColor}`} />
              <span className="text-xs text-gray-400">{tr.metricsBar.health}:</span>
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
        />
      </Suspense>

      {/* Issue Resolver Panel */}
      <Suspense fallback={null}>
        <IssueResolverPanel
          isOpen={showIssueResolver}
          onClose={() => setShowIssueResolver(false)}
          issues={issues}
          onIssuesUpdated={runFullAnalysis}
        />
      </Suspense>
    </div>
  );
}

// Helper components
function IssueCard({ icon: Icon, label, count, color }: { icon: any; label: string; count: number; color: string }) {
  return (
    <div className="flex items-center justify-between p-2 bg-gray-800/50 rounded-lg">
      <div className="flex items-center gap-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm text-gray-300">{label}</span>
      </div>
      <span className={`text-sm font-medium ${count > 0 ? color : 'text-gray-500'}`}>{count}</span>
    </div>
  );
}

function MetricItem({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className={`w-3.5 h-3.5 ${color}`} />
      <span className="text-xs text-gray-400">{label}:</span>
      <span className={`text-xs font-medium ${color}`}>{value}</span>
    </div>
  );
}
