/**
 * ParallelAnalysisPanel - 100-Agent Parallel Analysis UI
 * 100개 에이전트 병렬 분석 UI
 */

import { useState, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, CheckCircle, XCircle, Loader2, Cpu, Download, Wrench, FileText, ClipboardList } from 'lucide-react';
import { useWorkspaceAnalyzerTranslations } from '../../hooks/useWorkspaceAnalyzerTranslations';

interface AgentStatus {
  id: string;
  status: 'pending' | 'analyzing' | 'completed' | 'failed';
  progress: number;
  filesAssigned: number;
  totalSize: number;
  filesAnalyzed?: number;
  issues?: any[];
  error?: string;
}

interface AnalysisState {
  id: string;
  startTime: number;
  endTime?: number;
  totalFiles: number;
  agents: AgentStatus[];
  completed: number;
  results: any[];
  aggregatedIssues?: {
    totalFilesAnalyzed: number;
    totalIssues: number;
    issuesByType: Record<string, number>;
    filesByIssueCount: Array<{ file: string; count: number }>;
  };
}

interface ParallelAnalysisPanelProps {
  workspace: string;
  isOpen: boolean;
  onClose: () => void;
  onIssuesRegistered?: () => void;
}

export default function ParallelAnalysisPanel({ workspace, isOpen, onClose, onIssuesRegistered }: ParallelAnalysisPanelProps) {
  const tr = useWorkspaceAnalyzerTranslations();
  const [isRunning, setIsRunning] = useState(false);
  const [analysisState, setAnalysisState] = useState<AnalysisState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  const [fixResult, setFixResult] = useState<{ type: string; fixed: number; message?: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [registering, setRegistering] = useState(false);

  // Poll for progress updates
  // 🔥 FIX: Reduced polling frequency from 500ms to 2000ms to prevent performance issues
  useEffect(() => {
    if (!isRunning || !analysisState?.id) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/analyzer/parallel-progress?id=${analysisState.id}`);
        if (response.ok) {
          const data = await response.json();
          setAnalysisState(data);

          // Check if completed
          if (data.endTime) {
            setIsRunning(false);
          }
        }
      } catch (err) {
        // Silent fail - will retry on next poll
      }
    }, 2000); // 🔥 Changed from 500ms to 2000ms

    return () => clearInterval(pollInterval);
  }, [isRunning, analysisState?.id]);

  // Start parallel analysis
  const startAnalysis = useCallback(async () => {
    setIsRunning(true);
    setError(null);

    try {
      const response = await fetch('/api/analyzer/parallel-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace,
          numAgents: 100,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAnalysisState({
          id: data.analysisId,
          startTime: Date.now(),
          totalFiles: data.totalFiles,
          agents: data.agents,
          completed: 0,
          results: [],
        });
      } else {
        setError('Failed to start analysis');
        setIsRunning(false);
      }
    } catch (err) {
      setError(String(err));
      setIsRunning(false);
    }
  }, [workspace]);

  // Fix issues by type
  const fixIssues = useCallback(async (issueType: string) => {
    if (!analysisState?.aggregatedIssues) return;

    setFixing(issueType);
    setFixResult(null);

    try {
      const response = await fetch('/api/analyzer/parallel-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace,
          issueType,
          analysisId: analysisState.id,
          maxItems: 50, // Fix up to 50 items at a time
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setFixResult({ type: issueType, fixed: data.fixed || 0 });

        // Refresh analysis after fix
        if (data.fixed > 0) {
          setTimeout(() => {
            setAnalysisState(null);
            startAnalysis();
          }, 2000);
        }
      } else {
        setError(`Failed to fix ${issueType} issues`);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setFixing(null);
    }
  }, [workspace, analysisState, startAnalysis]);

  // Export report
  const exportReport = useCallback(async () => {
    if (!analysisState?.aggregatedIssues) return;

    setExporting(true);

    try {
      const response = await fetch('/api/analyzer/parallel-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace,
          analysisId: analysisState.id,
          analysisState,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        // Download the report
        if (data.reportPath) {
          const link = document.createElement('a');
          link.href = `/api/file-tree/read?path=${encodeURIComponent(data.reportPath)}`;
          link.download = `analysis-report-${Date.now()}.md`;
          link.click();
        }
        setFixResult({ type: 'export', fixed: 1 });
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setExporting(false);
    }
  }, [workspace, analysisState]);

  // Register issues to issue log for fixing
  const registerIssues = useCallback(async () => {
    if (!analysisState?.aggregatedIssues) return;

    setRegistering(true);
    setFixResult(null);

    try {
      const response = await fetch('/api/analyzer/register-issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace,
          analysisId: analysisState.id,
          analysisType: '100-agent',
          issues: analysisState.aggregatedIssues,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setFixResult({
          type: 'register',
          fixed: data.registered || 0,
          message: `${data.registered}개 이슈가 등록되었습니다. 왼쪽 패널에서 확인하세요.`
        });
        // Notify parent to refresh registered issues immediately
        onIssuesRegistered?.();
      } else {
        setError('이슈 등록 실패');
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setRegistering(false);
    }
  }, [workspace, analysisState, onIssuesRegistered]);

  // Calculate statistics
  const completedAgents = analysisState?.agents.filter(a => a.status === 'completed').length || 0;
  const failedAgents = analysisState?.agents.filter(a => a.status === 'failed').length || 0;
  const analyzingAgents = analysisState?.agents.filter(a => a.status === 'analyzing').length || 0;
  const totalAgents = analysisState?.agents.length || 0;
  const overallProgress = totalAgents > 0 ? Math.round((completedAgents / totalAgents) * 100) : 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-[90vw] max-w-5xl max-h-[90vh] bg-background rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-gradient-to-r from-purple-900/50 to-blue-900/50">
          <div className="flex items-center gap-3">
            <Cpu className="w-6 h-6 text-purple-400" />
            <h2 className="text-xl font-bold text-white">{tr.parallelAnalysis.title}</h2>
            <span className="px-2 py-0.5 bg-purple-600 text-white text-xs rounded-full">100 {tr.parallelAnalysis.agents}</span>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1 rounded-lg hover:bg-card"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Overview */}
        <div className="px-6 py-4 border-b border-border bg-card/50">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-4">
              <span className="text-gray-400">{tr.parallelAnalysis.overall}:</span>
              <span className="text-2xl font-bold text-white">{overallProgress}%</span>
              <span className="text-gray-500">
                ({completedAgents}/{totalAgents} {tr.parallelAnalysis.completed})
              </span>
            </div>
            <div className="flex items-center gap-4">
              {analysisState?.totalFiles && (
                <span className="text-sm text-gray-400">
                  {tr.parallelAnalysis.filesAnalyzed}: <span className="text-white font-medium">{analysisState.aggregatedIssues?.totalFilesAnalyzed || 0}</span> / {analysisState.totalFiles}
                </span>
              )}
              {analysisState?.endTime && (
                <span className="text-sm text-green-400">
                  {((analysisState.endTime - analysisState.startTime) / 1000).toFixed(2)}s
                </span>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>

          {/* Status Badges */}
          <div className="flex items-center gap-4 mt-3">
            <span className="flex items-center gap-1.5 text-sm">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-gray-400">{tr.parallelAnalysis.completed}:</span>
              <span className="text-white font-medium">{completedAgents}</span>
            </span>
            <span className="flex items-center gap-1.5 text-sm">
              <div className="w-3 h-3 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-gray-400">{tr.parallelAnalysis.analyzing}:</span>
              <span className="text-white font-medium">{analyzingAgents}</span>
            </span>
            <span className="flex items-center gap-1.5 text-sm">
              <div className="w-3 h-3 rounded-full bg-gray-500" />
              <span className="text-gray-400">{tr.parallelAnalysis.pending}:</span>
              <span className="text-white font-medium">{totalAgents - completedAgents - analyzingAgents - failedAgents}</span>
            </span>
            {failedAgents > 0 && (
              <span className="flex items-center gap-1.5 text-sm">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-gray-400">{tr.parallelAnalysis.failed}:</span>
                <span className="text-red-400 font-medium">{failedAgents}</span>
              </span>
            )}
          </div>
        </div>

        {/* 10x10 Agent Grid */}
        <div className="flex-1 overflow-auto p-6">
          <div className="grid grid-cols-10 gap-1.5">
            {analysisState?.agents.map((agent, idx) => (
              <AgentCell key={agent.id} agent={agent} index={idx} />
            )) || (
              // Empty grid placeholder
              Array.from({ length: 100 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-square rounded-lg bg-card border border-border flex items-center justify-center"
                >
                  <span className="text-xs text-gray-600">{idx}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Results Summary */}
        {analysisState?.aggregatedIssues && (
          <div className="px-6 py-4 border-t border-border bg-card/50">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-gray-300">분석 결과 요약</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={registerIssues}
                  disabled={registering}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 text-white text-xs rounded-lg transition-colors"
                >
                  {registering ? <Loader2 className="w-3 h-3 animate-spin" /> : <ClipboardList className="w-3 h-3" />}
                  이슈 등록
                </button>
                <button
                  onClick={exportReport}
                  disabled={exporting}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white text-xs rounded-lg transition-colors"
                >
                  {exporting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                  리포트 저장
                </button>
              </div>
            </div>
            <div className="flex items-center gap-4 flex-wrap">
              <div className="text-center px-3 py-2 bg-background/50 rounded-lg">
                <div className="text-2xl font-bold text-white">{analysisState.aggregatedIssues.totalFilesAnalyzed}</div>
                <div className="text-xs text-gray-500">파일 분석</div>
              </div>
              <div className="text-center px-3 py-2 bg-background/50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-400">{analysisState.aggregatedIssues.totalIssues}</div>
                <div className="text-xs text-gray-500">이슈 발견</div>
              </div>
              {Object.entries(analysisState.aggregatedIssues.issuesByType || {}).map(([type, count]) => (
                <div key={type} className="flex items-center gap-2 px-3 py-2 bg-background/50 rounded-lg group">
                  <div className="text-center">
                    <div className="text-lg font-medium text-white">{count as number}</div>
                    <div className="text-xs text-gray-500">{type}</div>
                  </div>
                  {(type === 'console' || type === 'todo' || type === 'fixme') && (count as number) > 0 && (
                    <button
                      onClick={() => fixIssues(type)}
                      disabled={fixing === type}
                      className="opacity-0 group-hover:opacity-100 p-1.5 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 text-white rounded transition-all"
                      title={`${type} 이슈 수정`}
                    >
                      {fixing === type ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wrench className="w-3 h-3" />}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {/* Fix Result Toast */}
            {fixResult && (
              <div className="mt-3 px-3 py-2 bg-green-600/20 border border-green-600/50 rounded-lg text-sm text-green-400">
                {fixResult.message
                  ? `✅ ${fixResult.message}`
                  : fixResult.type === 'export'
                    ? '✅ 리포트가 저장되었습니다'
                    : `✅ ${fixResult.type} 이슈 ${fixResult.fixed}개 수정 완료`}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="px-6 py-4 border-t border-border bg-card flex items-center justify-between">
          {error && (
            <div className="text-red-400 text-sm flex items-center gap-2">
              <XCircle className="w-4 h-4" />
              {error}
            </div>
          )}
          <div className="flex items-center gap-3 ml-auto">
            {!isRunning && !analysisState?.endTime && (
              <button
                onClick={startAnalysis}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
              >
                <Play className="w-4 h-4" />
                {tr.parallelAnalysis.startAnalysis}
              </button>
            )}
            {isRunning && (
              <button
                disabled
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium cursor-not-allowed"
              >
                <Loader2 className="w-4 h-4 animate-spin" />
                {tr.status.analyzing}
              </button>
            )}
            {analysisState?.endTime && (
              <button
                onClick={() => {
                  setAnalysisState(null);
                  startAnalysis();
                }}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                다시 분석
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Individual agent cell in the 10x10 grid
function AgentCell({ agent, index }: { agent: AgentStatus; index: number }) {
  const getStatusColor = () => {
    switch (agent.status) {
      case 'completed':
        return 'bg-green-500 border-green-400';
      case 'analyzing':
        return 'bg-blue-500 border-blue-400 animate-pulse';
      case 'failed':
        return 'bg-red-500 border-red-400';
      default:
        return 'bg-gray-700 border-border';
    }
  };

  const getIcon = () => {
    switch (agent.status) {
      case 'completed':
        return <CheckCircle className="w-3 h-3 text-white" />;
      case 'analyzing':
        return <Loader2 className="w-3 h-3 text-white animate-spin" />;
      case 'failed':
        return <XCircle className="w-3 h-3 text-white" />;
      default:
        return <span className="text-[8px] text-gray-500">{index}</span>;
    }
  };

  return (
    <div
      className={`aspect-square rounded-lg border-2 ${getStatusColor()} flex items-center justify-center relative transition-all duration-200 hover:scale-110 cursor-pointer`}
      title={`Agent ${index}: ${agent.status} (${agent.progress}%)\nFiles: ${agent.filesAssigned}`}
    >
      {getIcon()}
      {agent.status === 'analyzing' && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-background rounded-b overflow-hidden">
          <div
            className="h-full bg-white transition-all duration-100"
            style={{ width: `${agent.progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
