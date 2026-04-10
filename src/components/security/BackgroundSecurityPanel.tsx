/**
 * Background Security Panel
 *
 * Real-time display of background security operations.
 * Shows progress, sub-agents, logs, and action requirements.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Play,
  Pause,
  Square,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Bot,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  FileText,
  Terminal,
  Zap,
  Users,
  Activity,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { useBackgroundSecurity, PHASE_LABELS, ACTION_TYPE_LABELS } from '@/hooks/useBackgroundSecurity';
import type { BackgroundSecurityJob, SubAgent, ActionRequirement } from '@/lib/security/background-security-manager';

interface BackgroundSecurityPanelProps {
  findingIds?: string[];
  onJobComplete?: (job: BackgroundSecurityJob) => void;
  compact?: boolean;
}

export const BackgroundSecurityPanel: React.FC<BackgroundSecurityPanelProps> = ({
  findingIds = [],
  onJobComplete,
  compact = false,
}) => {
  const {
    activeJob,
    isRunning,
    isPaused,
    progress,
    currentPhase,
    phaseProgress,
    subAgents,
    activeSubAgents,
    logs,
    latestLogs,
    actionRequired,
    stats,
    startJob,
    cancelJob,
    pauseJob,
    resumeJob,
  } = useBackgroundSecurity();

  const [showLogs, setShowLogs] = useState(false);
  const [showSubAgents, setShowSubAgents] = useState(true);
  const [maxSubAgents, setMaxSubAgents] = useState(50);
  const [includeOptions, setIncludeOptions] = useState({
    docsResearch: true,
    communityCheck: true,
    aiDiscussion: true,
  });

  // Notify parent on job completion
  useEffect(() => {
    if (activeJob?.status === 'completed' && onJobComplete) {
      onJobComplete(activeJob);
    }
  }, [activeJob?.status, activeJob, onJobComplete]);

  const handleStart = useCallback(() => {
    if (findingIds.length > 0) {
      startJob(findingIds, {
        maxSubAgents,
        includeDocsResearch: includeOptions.docsResearch,
        includeCommunityCheck: includeOptions.communityCheck,
        enableAIDiscussion: includeOptions.aiDiscussion,
      });
    }
  }, [findingIds, maxSubAgents, includeOptions, startJob]);

  const copyCommand = (command: string) => {
    navigator.clipboard.writeText(command);
  };

  // Compact mode for sidebar/floating display
  if (compact && !activeJob) {
    return null;
  }

  if (compact && activeJob) {
    return (
      <div className="fixed bottom-4 right-4 z-50 bg-card border border-border rounded-lg shadow-xl p-4 w-80">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-400" />
            <span className="font-medium text-white text-sm">보안 작업</span>
          </div>
          <span className={`text-xs px-2 py-0.5 rounded ${
            isRunning ? 'bg-blue-500 text-white' :
            activeJob.status === 'completed' ? 'bg-green-500 text-white' :
            activeJob.status === 'failed' ? 'bg-red-500 text-white' :
            'bg-gray-600 text-gray-300'
          }`}>
            {isRunning ? '진행 중' : activeJob.status === 'completed' ? '완료' : activeJob.status}
          </span>
        </div>

        {/* Progress bar */}
        <div className="mb-2">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>{currentPhase ? PHASE_LABELS[currentPhase] : ''}</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 text-xs text-gray-400 mb-3">
          <div className="text-center">
            <div className="text-green-400 font-medium">{stats.fixed}</div>
            <div>수정됨</div>
          </div>
          <div className="text-center">
            <div className="text-red-400 font-medium">{stats.failed}</div>
            <div>실패</div>
          </div>
          <div className="text-center">
            <div className="text-purple-400 font-medium">{activeSubAgents}</div>
            <div>에이전트</div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2">
          {isRunning ? (
            <>
              <button
                onClick={pauseJob}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1 bg-yellow-600 text-white text-xs rounded hover:bg-yellow-500"
              >
                <Pause className="w-3 h-3" /> 일시정지
              </button>
              <button
                onClick={cancelJob}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-500"
              >
                <Square className="w-3 h-3" /> 취소
              </button>
            </>
          ) : isPaused ? (
            <>
              <button
                onClick={resumeJob}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-500"
              >
                <Play className="w-3 h-3" /> 재개
              </button>
              <button
                onClick={cancelJob}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-500"
              >
                <Square className="w-3 h-3" /> 취소
              </button>
            </>
          ) : null}
        </div>

        {/* Action Required Badge */}
        {actionRequired.length > 0 && (
          <div className="mt-2 p-2 bg-orange-900/30 border border-orange-600 rounded">
            <div className="flex items-center gap-1 text-orange-400 text-xs">
              <AlertTriangle className="w-3 h-3" />
              {actionRequired.length}개 조치 필요
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full panel
  return (
    <div className="bg-white dark:bg-card rounded-lg shadow-sm border border-gray-200 dark:border-border overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6" />
            <div>
              <h3 className="font-semibold text-lg">백그라운드 보안 작업</h3>
              <p className="text-sm text-blue-100">
                {isRunning
                  ? `${currentPhase ? PHASE_LABELS[currentPhase] : '진행 중'}...`
                  : activeJob?.status === 'completed'
                  ? '작업 완료'
                  : '대기 중'}
              </p>
            </div>
          </div>
          {activeJob && (
            <div className="text-right">
              <div className="text-2xl font-bold">{progress}%</div>
              <div className="text-xs text-blue-100">
                {stats.fixed}/{stats.total} 수정됨
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Progress Section */}
      {activeJob && (
        <div className="p-4 border-b border-gray-200 dark:border-border">
          {/* Main progress bar */}
          <div className="mb-4">
            <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Phase progress */}
          {currentPhase && currentPhase !== 'completed' && (
            <div className="mb-4">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600 dark:text-gray-400">
                  {PHASE_LABELS[currentPhase]}
                </span>
                <span className="text-gray-500">{phaseProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-400 transition-all duration-300"
                  style={{ width: `${phaseProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Stats grid */}
          <div className="grid grid-cols-5 gap-3 text-center">
            <div className="p-2 bg-gray-50 dark:bg-gray-700/50 rounded">
              <div className="text-lg font-bold text-gray-900 dark:text-white">{stats.total}</div>
              <div className="text-xs text-gray-500">총 취약점</div>
            </div>
            <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded">
              <div className="text-lg font-bold text-blue-600 dark:text-blue-400">{stats.processed}</div>
              <div className="text-xs text-gray-500">처리됨</div>
            </div>
            <div className="p-2 bg-green-50 dark:bg-green-900/30 rounded">
              <div className="text-lg font-bold text-green-600 dark:text-green-400">{stats.fixed}</div>
              <div className="text-xs text-gray-500">수정됨</div>
            </div>
            <div className="p-2 bg-red-50 dark:bg-red-900/30 rounded">
              <div className="text-lg font-bold text-red-600 dark:text-red-400">{stats.failed}</div>
              <div className="text-xs text-gray-500">실패</div>
            </div>
            <div className="p-2 bg-gray-50 dark:bg-gray-700/50 rounded">
              <div className="text-lg font-bold text-gray-600 dark:text-gray-400">{stats.skipped}</div>
              <div className="text-xs text-gray-500">스킵됨</div>
            </div>
          </div>

          {/* Duration */}
          <div className="mt-3 flex items-center justify-center gap-2 text-sm text-gray-500">
            <Clock className="w-4 h-4" />
            <span>경과 시간: {Math.round(stats.duration / 1000)}초</span>
          </div>
        </div>
      )}

      {/* Sub-Agents Section */}
      {activeJob && subAgents.length > 0 && (
        <div className="border-b border-gray-200 dark:border-border">
          <button
            onClick={() => setShowSubAgents(!showSubAgents)}
            className="w-full p-3 flex items-center justify-between text-left hover:bg-gray-50 dark:hover:bg-gray-700/50"
          >
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-500" />
              <span className="font-medium text-gray-900 dark:text-white">
                서브 에이전트
              </span>
              <span className="text-sm text-gray-500">
                ({activeSubAgents} 활성 / {subAgents.length} 총)
              </span>
            </div>
            {showSubAgents ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showSubAgents && (
            <div className="p-3 max-h-60 overflow-y-auto bg-gray-50 dark:bg-background/50">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {subAgents.slice(-20).map((agent) => (
                  <SubAgentCard key={agent.id} agent={agent} />
                ))}
              </div>
              {subAgents.length > 20 && (
                <p className="text-xs text-gray-500 text-center mt-2">
                  최근 20개 표시 (총 {subAgents.length}개)
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Action Required Section */}
      {actionRequired.length > 0 && (
        <div className="p-4 bg-orange-50 dark:bg-orange-900/20 border-b border-orange-200 dark:border-orange-800">
          <h4 className="font-semibold text-orange-800 dark:text-orange-300 flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5" />
            필요한 조치 ({actionRequired.length}개)
          </h4>
          <div className="space-y-2">
            {actionRequired.map((action, idx) => (
              <ActionRequirementCard
                key={idx}
                action={action}
                onCopyCommand={copyCommand}
              />
            ))}
          </div>
        </div>
      )}

      {/* Logs Section */}
      <div className="border-b border-gray-200 dark:border-border">
        <button
          onClick={() => setShowLogs(!showLogs)}
          className="w-full p-3 flex items-center justify-between text-left hover:bg-gray-50 dark:hover:bg-gray-700/50"
        >
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-gray-500" />
            <span className="font-medium text-gray-900 dark:text-white">로그</span>
            <span className="text-sm text-gray-500">({logs.length})</span>
          </div>
          {showLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showLogs && logs.length > 0 && (
          <div className="p-3 max-h-60 overflow-y-auto bg-background font-mono text-xs">
            {logs.slice(-50).map((log, idx) => (
              <div
                key={idx}
                className={`flex gap-2 py-0.5 ${
                  log.level === 'error' ? 'text-red-400' :
                  log.level === 'success' ? 'text-green-400' :
                  log.level === 'warn' ? 'text-yellow-400' :
                  'text-gray-400'
                }`}
              >
                <span className="text-gray-600 shrink-0">
                  {new Date(log.timestamp).toLocaleTimeString('ko-KR')}
                </span>
                {log.ai && <span className="text-purple-400">[{log.ai}]</span>}
                <span>{log.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-4">
        {!activeJob && (
          <div className="space-y-4">
            {/* Options */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  최대 서브 에이전트
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={maxSubAgents}
                  onChange={(e) => setMaxSubAgents(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  포함 옵션
                </label>
                <div className="space-y-1">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={includeOptions.docsResearch}
                      onChange={(e) => setIncludeOptions(prev => ({ ...prev, docsResearch: e.target.checked }))}
                      className="rounded"
                    />
                    <span className="text-gray-600 dark:text-gray-400">공식 문서 연구</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={includeOptions.communityCheck}
                      onChange={(e) => setIncludeOptions(prev => ({ ...prev, communityCheck: e.target.checked }))}
                      className="rounded"
                    />
                    <span className="text-gray-600 dark:text-gray-400">커뮤니티 확인</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={includeOptions.aiDiscussion}
                      onChange={(e) => setIncludeOptions(prev => ({ ...prev, aiDiscussion: e.target.checked }))}
                      className="rounded"
                    />
                    <span className="text-gray-600 dark:text-gray-400">AI 토론</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Start button */}
            <button
              onClick={handleStart}
              disabled={findingIds.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              <Zap className="w-5 h-5" />
              {findingIds.length > 0
                ? `${findingIds.length}개 취약점 백그라운드 수정 시작`
                : '수정할 취약점을 선택하세요'}
            </button>
          </div>
        )}

        {activeJob && (isRunning || isPaused) && (
          <div className="flex gap-2">
            {isRunning ? (
              <>
                <button
                  onClick={pauseJob}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600"
                >
                  <Pause className="w-4 h-4" />
                  일시 정지
                </button>
                <button
                  onClick={cancelJob}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  <Square className="w-4 h-4" />
                  취소
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={resumeJob}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                >
                  <Play className="w-4 h-4" />
                  재개
                </button>
                <button
                  onClick={cancelJob}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                >
                  <Square className="w-4 h-4" />
                  취소
                </button>
              </>
            )}
          </div>
        )}

        {activeJob?.status === 'completed' && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400 mb-2">
              <CheckCircle className="w-6 h-6" />
              <span className="font-semibold text-lg">작업 완료!</span>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {stats.fixed}개 수정됨, {stats.failed}개 실패, {stats.skipped}개 스킵됨
            </p>
          </div>
        )}

        {activeJob?.status === 'failed' && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 text-red-600 dark:text-red-400 mb-2">
              <XCircle className="w-6 h-6" />
              <span className="font-semibold text-lg">작업 실패</span>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              로그를 확인하여 오류 원인을 파악하세요.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

// =======================
// Sub Components
// =======================

const SubAgentCard: React.FC<{ agent: SubAgent }> = ({ agent }) => {
  const statusColors = {
    pending: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400',
    running: 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 animate-pulse',
    completed: 'bg-green-100 dark:bg-green-900/50 text-green-600 dark:text-green-400',
    failed: 'bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400',
  };

  const taskIcons: Record<SubAgent['task'], React.ReactNode> = {
    scan: <Activity className="w-3 h-3" />,
    analyze: <FileText className="w-3 h-3" />,
    fix: <Zap className="w-3 h-3" />,
    verify: <CheckCircle className="w-3 h-3" />,
    report: <FileText className="w-3 h-3" />,
    community: <Users className="w-3 h-3" />,
    docs: <FileText className="w-3 h-3" />,
  };

  return (
    <div className={`p-2 rounded ${statusColors[agent.status]}`}>
      <div className="flex items-center gap-1.5 mb-1">
        <Bot className="w-3 h-3" />
        <span className="text-xs font-medium truncate">{agent.ai}</span>
      </div>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs">
          {taskIcons[agent.task]}
          <span className="capitalize">{agent.task}</span>
        </div>
        {agent.status === 'running' && (
          <RefreshCw className="w-3 h-3 animate-spin" />
        )}
        {agent.status === 'completed' && (
          <CheckCircle className="w-3 h-3" />
        )}
        {agent.status === 'failed' && (
          <XCircle className="w-3 h-3" />
        )}
      </div>
    </div>
  );
};

const ActionRequirementCard: React.FC<{
  action: ActionRequirement;
  onCopyCommand: (cmd: string) => void;
}> = ({ action, onCopyCommand }) => {
  const info = ACTION_TYPE_LABELS[action.type];

  const priorityColors = {
    low: 'border-l-blue-500',
    medium: 'border-l-yellow-500',
    high: 'border-l-red-500',
  };

  return (
    <div className={`p-3 bg-white dark:bg-card rounded border-l-4 ${priorityColors[action.priority]}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span>{info.icon}</span>
          <span className="font-medium text-gray-900 dark:text-white">{info.label}</span>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded ${
          action.priority === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300' :
          action.priority === 'medium' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300' :
          'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
        }`}>
          {action.priority}
        </span>
      </div>
      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
        {action.description}
      </p>
      {action.command && (
        <div className="mt-2 flex items-center gap-2">
          <code className="flex-1 text-xs bg-gray-100 dark:bg-background px-2 py-1 rounded font-mono text-gray-700 dark:text-gray-300">
            {action.command}
          </code>
          <button
            onClick={() => onCopyCommand(action.command!)}
            className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            title="복사"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      )}
      {action.affectedFiles && action.affectedFiles.length > 0 && (
        <div className="mt-2 text-xs text-gray-500">
          영향 파일: {action.affectedFiles.slice(0, 3).join(', ')}
          {action.affectedFiles.length > 3 && ` 외 ${action.affectedFiles.length - 3}개`}
        </div>
      )}
    </div>
  );
};

export default BackgroundSecurityPanel;
