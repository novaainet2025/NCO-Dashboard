/**
 * BatchFixPanel Component
 * 전체/병렬 수정 UI 컴포넌트
 */

import React, { useState, useMemo } from 'react';
import {
  PlayCircle,
  Zap,
  StopCircle,
  GitBranch,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Settings,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  History,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBatchFix } from '@/hooks/useBatchFix';
import type { VulnerabilityFinding, SecuritySeverity } from '@/lib/security/types';
import type { BatchFixMode, BatchFixItem } from '@/lib/security/batch-fix-engine';
import type { AIProvider } from '@/lib/nco-client';

// =======================
// Props
// =======================

interface BatchFixPanelProps {
  findings: VulnerabilityFinding[];
  selectedFindings?: string[];
  onSelectionChange?: (ids: string[]) => void;
}

// =======================
// Constants
// =======================

const SEVERITY_COLORS: Record<SecuritySeverity, string> = {
  critical: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-blue-500',
  info: 'bg-gray-500',
};

const SEVERITY_KOREAN: Record<SecuritySeverity, string> = {
  critical: '치명적',
  high: '높음',
  medium: '보통',
  low: '낮음',
  info: '정보',
};

const AI_COLORS: Record<AIProvider, string> = {
  gemini: 'text-blue-400',
  'gemini-api': 'text-teal-400',
  'claude-code': 'text-purple-400',
  codex: 'text-green-400',
  copilot: 'text-cyan-400',
  'cursor-agent': 'text-yellow-400',
  ollama: 'text-red-400',
  aider: 'text-indigo-400',
  opencode: 'text-cyan-400',
};

// =======================
// Component
// =======================

export function BatchFixPanel({
  findings,
  selectedFindings: externalSelection,
  onSelectionChange,
}: BatchFixPanelProps) {
  const {
    session,
    isRunning,
    progress,
    logs,
    gitBackup,
    history,
    canStart,
    statusText,
    startSequentialFix,
    startParallelFix,
    cancelFix,
    refreshHistory,
  } = useBatchFix();

  // Local state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<BatchFixMode>('sequential');
  const [parallelLimit, setParallelLimit] = useState(4);
  const [autoBackup, setAutoBackup] = useState(true);
  const [showConfig, setShowConfig] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showLogs, setShowLogs] = useState(true);

  // Use external selection if provided
  const effectiveSelection = useMemo(() => {
    if (externalSelection) {
      return new Set(externalSelection);
    }
    return selectedIds;
  }, [externalSelection, selectedIds]);

  // Separate open and fixed findings
  const openFindings = useMemo(() => {
    return findings.filter(f => f.status === 'open');
  }, [findings]);

  const fixedFindings = useMemo(() => {
    return findings.filter(f => f.status === 'fixed');
  }, [findings]);

  // Selected findings (only from open findings)
  const selectedFindingsList = useMemo(() => {
    return openFindings.filter(f => effectiveSelection.has(f.id));
  }, [openFindings, effectiveSelection]);

  // =======================
  // Handlers
  // =======================

  const handleSelectAll = () => {
    // Only select open findings, not fixed ones
    const allOpenIds = new Set(openFindings.map(f => f.id));
    setSelectedIds(allOpenIds);
    onSelectionChange?.(Array.from(allOpenIds));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
    onSelectionChange?.([]);
  };

  const handleToggleSelection = (id: string) => {
    const newSelection = new Set(effectiveSelection);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedIds(newSelection);
    onSelectionChange?.(Array.from(newSelection));
  };

  const handleStartFix = async () => {
    if (selectedFindingsList.length === 0) {
      alert('수정할 취약점을 선택하세요');
      return;
    }

    try {
      if (mode === 'parallel') {
        await startParallelFix(selectedFindingsList, parallelLimit, { autoBackup });
      } else {
        await startSequentialFix(selectedFindingsList, { autoBackup });
      }
    } catch (error) {
      // [REMOVED] console.error('Batch fix failed:', error);
    }
  };

  // =======================
  // Render
  // =======================

  return (
    <div className="bg-card/50 rounded-xl border border-border p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-500/20 rounded-lg">
            <Zap className="w-5 h-5 text-red-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">전체/병렬 수정</h2>
            <p className="text-sm text-gray-400">
              선택한 취약점을 일괄 수정합니다
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
            title="수정 이력"
          >
            <History className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
            title="설정"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Configuration Panel */}
      <AnimatePresence>
        {showConfig && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mb-4"
          >
            <div className="bg-background/50 rounded-lg p-4 space-y-4">
              <h3 className="text-sm font-medium text-gray-300">수정 설정</h3>

              {/* Mode Selection */}
              <div className="flex items-center gap-4">
                <label className="text-sm text-gray-400">수정 모드:</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setMode('sequential')}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      mode === 'sequential'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                    }`}
                  >
                    순차 수정
                  </button>
                  <button
                    onClick={() => setMode('parallel')}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      mode === 'parallel'
                        ? 'bg-purple-600 text-white'
                        : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                    }`}
                  >
                    병렬 수정
                  </button>
                </div>
              </div>

              {/* Parallel Limit */}
              {mode === 'parallel' && (
                <div className="flex items-center gap-4">
                  <label className="text-sm text-gray-400">동시 작업 수:</label>
                  <input
                    type="range"
                    min={2}
                    max={6}
                    value={parallelLimit}
                    onChange={(e) => setParallelLimit(Number(e.target.value))}
                    className="w-32"
                  />
                  <span className="text-sm text-white">{parallelLimit}</span>
                </div>
              )}

              {/* Auto Backup */}
              <div className="flex items-center gap-4">
                <label className="text-sm text-gray-400">자동 백업:</label>
                <button
                  onClick={() => setAutoBackup(!autoBackup)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    autoBackup ? 'bg-green-600' : 'bg-gray-600'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                      autoBackup ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-400">
                  {autoBackup ? '수정 전 Git 커밋 생성' : '백업 없이 수정'}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Selection & Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-background/50 rounded-lg p-3">
          <div className="text-2xl font-bold text-white">{findings.length}</div>
          <div className="text-xs text-gray-400">전체 취약점</div>
        </div>
        <div className="bg-background/50 rounded-lg p-3">
          <div className="text-2xl font-bold text-orange-400">{openFindings.length}</div>
          <div className="text-xs text-gray-400">미해결</div>
        </div>
        <div className="bg-background/50 rounded-lg p-3">
          <div className="text-2xl font-bold text-blue-400">{effectiveSelection.size}</div>
          <div className="text-xs text-gray-400">선택됨</div>
        </div>
        <div className="bg-background/50 rounded-lg p-3 border border-green-700/50">
          <div className="text-2xl font-bold text-green-400">{fixedFindings.length}</div>
          <div className="text-xs text-gray-400">수정됨</div>
        </div>
        {progress && (
          <div className="bg-background/50 rounded-lg p-3">
            <div className="text-2xl font-bold text-red-400">{progress.failed}</div>
            <div className="text-xs text-gray-400">실패</div>
          </div>
        )}
      </div>

      {/* Selection Actions */}
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={handleSelectAll}
          disabled={isRunning}
          className="px-3 py-1.5 text-sm bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 disabled:opacity-50 transition-colors"
        >
          전체 선택
        </button>
        <button
          onClick={handleDeselectAll}
          disabled={isRunning}
          className="px-3 py-1.5 text-sm bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 disabled:opacity-50 transition-colors"
        >
          선택 해제
        </button>
        <span className="text-sm text-gray-500 ml-2">
          {effectiveSelection.size}개 선택됨
        </span>
      </div>

      {/* Open Findings List - 미해결 취약점만 표시 */}
      <div className="max-h-60 overflow-y-auto mb-4 space-y-2">
        {openFindings.length === 0 ? (
          <div className="flex items-center justify-center gap-2 p-6 bg-green-900/20 rounded-lg border border-green-700/30">
            <CheckCircle className="w-5 h-5 text-green-400" />
            <span className="text-green-400">모든 취약점이 수정되었습니다!</span>
          </div>
        ) : (
          openFindings.map((finding) => (
            <div
              key={finding.id}
              onClick={() => !isRunning && handleToggleSelection(finding.id)}
              className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                effectiveSelection.has(finding.id)
                  ? 'bg-blue-900/30 border border-blue-700'
                  : 'bg-background/30 border border-transparent hover:bg-background/50'
              } ${isRunning ? 'cursor-not-allowed opacity-60' : ''}`}
            >
              {/* Checkbox */}
              <div
                className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                  effectiveSelection.has(finding.id)
                    ? 'bg-blue-600 border-blue-600'
                    : 'border-border'
                }`}
              >
                {effectiveSelection.has(finding.id) && (
                  <CheckCircle className="w-3 h-3 text-white" />
                )}
              </div>

              {/* Severity Badge */}
              <span
                className={`px-2 py-0.5 text-xs font-medium rounded ${SEVERITY_COLORS[finding.severity]} text-white`}
              >
                {SEVERITY_KOREAN[finding.severity]}
              </span>

              {/* Title */}
              <span className="flex-1 text-sm text-gray-300 truncate">
                {finding.title}
              </span>

              {/* Status in session */}
              {session?.items.find(i => i.finding.id === finding.id) && (
                <ItemStatusBadge
                  item={session.items.find(i => i.finding.id === finding.id)!}
                />
              )}
            </div>
          ))
        )}
      </div>

      {/* Fixed Findings Section - 수정된 항목 표시 */}
      {fixedFindings.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span className="text-sm font-medium text-green-400">
              수정 완료 ({fixedFindings.length}개)
            </span>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1 bg-green-900/10 rounded-lg p-2 border border-green-700/30">
            {fixedFindings.map((finding) => (
              <div
                key={finding.id}
                className="flex items-center gap-3 p-2 rounded bg-green-900/20"
              >
                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span
                  className={`px-2 py-0.5 text-xs font-medium rounded ${SEVERITY_COLORS[finding.severity]} text-white opacity-70`}
                >
                  {SEVERITY_KOREAN[finding.severity]}
                </span>
                <span className="flex-1 text-sm text-gray-400 truncate">
                  {finding.title}
                </span>
                {finding.fixedBy && (
                  <span className={`text-xs ${AI_COLORS[finding.fixedBy as AIProvider] || 'text-gray-500'}`}>
                    {finding.fixedBy}
                  </span>
                )}
                {finding.fixedAt && (
                  <span className="text-xs text-gray-500">
                    {new Date(finding.fixedAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Git Backup Info */}
      {gitBackup && (
        <div className={`flex items-center gap-2 p-3 rounded-lg mb-4 ${
          gitBackup.success ? 'bg-green-900/30' : 'bg-red-900/30'
        }`}>
          <GitBranch className={`w-4 h-4 ${gitBackup.success ? 'text-green-400' : 'text-red-400'}`} />
          <span className="text-sm text-gray-300">
            {gitBackup.success
              ? `백업 완료: ${gitBackup.branch} (${gitBackup.commit?.slice(0, 7)})`
              : `백업 실패: ${gitBackup.message}`
            }
          </span>
        </div>
      )}

      {/* Progress Bar */}
      {progress && isRunning && (
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-400 mb-1">
            <span>{statusText}</span>
            <span>{progress.percentage}%</span>
          </div>
          <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-blue-600 to-purple-600"
              initial={{ width: 0 }}
              animate={{ width: `${progress.percentage}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        {!isRunning ? (
          <button
            onClick={handleStartFix}
            disabled={!canStart || effectiveSelection.size === 0}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-lg font-medium hover:from-red-700 hover:to-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {mode === 'parallel' ? (
              <>
                <Zap className="w-5 h-5" />
                병렬 수정 시작
              </>
            ) : (
              <>
                <PlayCircle className="w-5 h-5" />
                전체 수정 시작
              </>
            )}
          </button>
        ) : (
          <button
            onClick={cancelFix}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors"
          >
            <StopCircle className="w-5 h-5" />
            수정 중지
          </button>
        )}
      </div>

      {/* Logs Panel */}
      {logs.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setShowLogs(!showLogs)}
            className="flex items-center gap-2 text-sm text-gray-400 hover:text-white"
          >
            {showLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            로그 ({logs.length})
          </button>

          <AnimatePresence>
            {showLogs && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-2 max-h-40 overflow-y-auto bg-background/50 rounded-lg p-3 font-mono text-xs space-y-1">
                  {logs.slice(-20).map((log, i) => (
                    <div
                      key={i}
                      className={`${
                        log.level === 'error'
                          ? 'text-red-400'
                          : log.level === 'warn'
                          ? 'text-yellow-400'
                          : log.level === 'success'
                          ? 'text-green-400'
                          : 'text-gray-400'
                      }`}
                    >
                      <span className="text-gray-600">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      {log.ai && (
                        <span className={`ml-2 ${AI_COLORS[log.ai]}`}>[{log.ai}]</span>
                      )}
                      <span className="ml-2">{log.message}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* History Panel */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mt-4"
          >
            <div className="bg-background/50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-300">수정 이력</h3>
                <button
                  onClick={refreshHistory}
                  className="p-1 text-gray-400 hover:text-white"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {history.length === 0 ? (
                <p className="text-sm text-gray-500">이력이 없습니다</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {history.slice(0, 10).map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between p-2 bg-card/50 rounded"
                    >
                      <div className="flex items-center gap-2">
                        {h.status === 'completed' ? (
                          <CheckCircle className="w-4 h-4 text-green-400" />
                        ) : h.status === 'failed' ? (
                          <XCircle className="w-4 h-4 text-red-400" />
                        ) : (
                          <Clock className="w-4 h-4 text-gray-400" />
                        )}
                        <span className="text-sm text-gray-300">
                          {h.mode === 'parallel' ? '병렬' : '순차'} - {h.progress.total}개
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {h.startedAt ? new Date(h.startedAt).toLocaleDateString() : '-'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =======================
// Sub Components
// =======================

function ItemStatusBadge({ item }: { item: BatchFixItem }) {
  switch (item.status) {
    case 'running':
      return (
        <span className="flex items-center gap-1 px-2 py-0.5 bg-blue-900/50 text-blue-400 rounded text-xs">
          <Loader2 className="w-3 h-3 animate-spin" />
          진행 중
        </span>
      );
    case 'completed':
      return (
        <span className="flex items-center gap-1 px-2 py-0.5 bg-green-900/50 text-green-400 rounded text-xs">
          <CheckCircle className="w-3 h-3" />
          완료
        </span>
      );
    case 'failed':
      return (
        <span className="flex items-center gap-1 px-2 py-0.5 bg-red-900/50 text-red-400 rounded text-xs">
          <XCircle className="w-3 h-3" />
          실패
        </span>
      );
    case 'skipped':
      return (
        <span className="flex items-center gap-1 px-2 py-0.5 bg-background/50 text-gray-400 rounded text-xs">
          <AlertTriangle className="w-3 h-3" />
          건너뜀
        </span>
      );
    default:
      return null;
  }
}

export default BatchFixPanel;
