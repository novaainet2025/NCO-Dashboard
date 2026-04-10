/**
 * Security Dashboard Page
 * AI-Based Autonomous Security Operations Center (ASOC)
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  Shield,
  Scan,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Activity,
  FileText,
  Settings,
  Users,
  Play,
  Pause,
  RefreshCw,
  Download,
  ChevronRight,
  Zap,
  Target,
  TrendingUp,
  TrendingDown,
  Minus,
  X,
  Loader2,
  Bot,
  Code,
  CheckCheck,
  Layers,
  MessageSquare,
  Vote,
  GitBranch,
  FileCode,
} from 'lucide-react';
import {
  useSecurity,
  useSecurityScan,
  useSecurityAlerts,
  useSecurityTeam,
  useSecurityFindings,
  useSecurityReports,
  useSecurityWorkflow,
} from '@/hooks/useSecurity';
import { CATEGORY_INFO, SEVERITY_INFO, type VulnerabilityCategory, type VulnerabilityFinding, type SecurityWorkflow } from '@/lib/security';
import type { ExtendedSecurityWorkflow, RecoveryAttempt, RecoveryMode } from '@/lib/security/types';
import { useTranslation, type TranslationKey } from '@/lib/i18n';
import { VulnerabilityDatabasePanel } from '@/components/security/VulnerabilityDatabasePanel';
import { BatchFixPanel } from '@/components/security/BatchFixPanel';

// Type for translation function (allowing any string but with autocomplete)
type TranslationFn = (key: TranslationKey) => string;

// =======================
// Score Card Component
// =======================

function SecurityScoreCard({ score, trend, t }: { score: number; trend: 'improving' | 'stable' | 'declining'; t: TranslationFn }) {
  const getScoreColor = () => {
    if (score >= 80) return 'text-green-500';
    if (score >= 60) return 'text-yellow-500';
    if (score >= 40) return 'text-orange-500';
    return 'text-red-500';
  };

  const getTrendIcon = () => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'declining':
        return <TrendingDown className="w-4 h-4 text-red-500" />;
      default:
        return <Minus className="w-4 h-4 text-gray-500" />;
    }
  };

  const getTrendLabel = () => {
    switch (trend) {
      case 'improving':
        return t('security.trend.improving');
      case 'declining':
        return t('security.trend.declining');
      default:
        return t('security.trend.stable');
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{t('security.score')}</h3>
        <Shield className="w-5 h-5 text-blue-500" />
      </div>
      <div className="flex items-end gap-2">
        <span className={`text-4xl font-bold ${getScoreColor()}`}>{score}</span>
        <span className="text-lg text-gray-400 mb-1">/100</span>
      </div>
      <div className="flex items-center gap-1 mt-2 text-sm text-gray-500">
        {getTrendIcon()}
        <span>{getTrendLabel()}</span>
      </div>
    </div>
  );
}

// =======================
// Stats Card Component
// =======================

function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'blue',
}: {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: React.ElementType;
  color?: string;
}) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300',
    red: 'bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-300',
    yellow: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900 dark:text-yellow-300',
    green: 'bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-300',
    purple: 'bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${colorMap[color] || colorMap.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
          {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}

// =======================
// AI Team Panel Component
// =======================

function AITeamPanel({ t }: { t: TranslationFn }) {
  const { roles } = useSecurityTeam();

  const statusColors: Record<string, string> = {
    active: 'bg-green-500',
    standby: 'bg-blue-500',
    busy: 'bg-yellow-500',
    rate_limited: 'bg-orange-500',
    offline: 'bg-gray-400',
  };

  const getStatusLabel = (status: string) => {
    const statusMap: Record<string, string> = {
      active: t('security.team.status.active'),
      standby: t('security.team.status.standby'),
      busy: t('security.team.status.busy'),
      rate_limited: t('security.team.status.rateLimited'),
      offline: t('security.team.status.offline'),
    };
    return statusMap[status] || status;
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Users className="w-5 h-5" />
          {t('security.team.title')}
        </h3>
      </div>
      <div className="space-y-3">
        {roles.map((role) => (
          <div
            key={role.provider}
            className="flex items-center justify-between p-2 rounded-lg bg-gray-50 dark:bg-gray-700/50"
          >
            <div className="flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full ${statusColors[role.status] || statusColors.offline}`} />
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{role.name}</p>
                <p className="text-xs text-gray-500">{role.provider}</p>
              </div>
            </div>
            <span className="text-xs px-2 py-1 rounded-full bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300">
              {getStatusLabel(role.status)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// =======================
// Alerts Panel Component
// =======================

function AlertsPanel({ t }: { t: TranslationFn }) {
  const { alerts, acknowledgeAlert, dismissAlert } = useSecurityAlerts();

  const severityIcons: Record<string, React.ElementType> = {
    critical: XCircle,
    high: AlertTriangle,
    medium: AlertTriangle,
    low: CheckCircle,
    info: CheckCircle,
  };

  const severityColors: Record<string, string> = {
    critical: 'text-red-500 bg-red-50 dark:bg-red-900/20',
    high: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20',
    medium: 'text-yellow-500 bg-yellow-50 dark:bg-yellow-900/20',
    low: 'text-green-500 bg-green-50 dark:bg-green-900/20',
    info: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          {t('security.activeAlerts')}
        </h3>
        <span className="text-sm text-gray-500">{alerts.length} {t('security.alerts.active')}</span>
      </div>

      {alerts.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
          <p>{t('security.alerts.noAlerts')}</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {alerts.slice(0, 10).map((alert) => {
            const Icon = severityIcons[alert.severity] || AlertTriangle;
            return (
              <div
                key={alert.id}
                className={`p-3 rounded-lg ${severityColors[alert.severity] || severityColors.info}`}
              >
                <div className="flex items-start gap-3">
                  <Icon className="w-5 h-5 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white truncate">{alert.title}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">{alert.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() => acknowledgeAlert(alert.id)}
                        className="text-xs px-2 py-1 bg-white dark:bg-gray-700 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600"
                      >
                        {t('security.alerts.acknowledge')}
                      </button>
                      <button
                        onClick={() => dismissAlert(alert.id)}
                        className="text-xs px-2 py-1 text-gray-500 hover:text-gray-700"
                      >
                        {t('security.alerts.dismiss')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =======================
// AI Fix Workflow Modal (Enhanced with Recovery)
// =======================

interface AIFixModalProps {
  isOpen: boolean;
  finding: VulnerabilityFinding | null;
  workflow: SecurityWorkflow | ExtendedSecurityWorkflow | null;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  t: TranslationFn;
}

// Recovery mode icons and colors
const RECOVERY_MODE_INFO: Record<RecoveryMode, { icon: React.ElementType; color: string; label: string }> = {
  delegation: { icon: Users, color: 'text-blue-500', label: '위임 모드' },
  parallel: { icon: Layers, color: 'text-purple-500', label: '병렬 모드' },
  discussion: { icon: MessageSquare, color: 'text-amber-500', label: '토론 모드' },
  consensus: { icon: Vote, color: 'text-green-500', label: '합의 모드' },
  agent: { icon: Bot, color: 'text-red-500', label: '에이전트 모드' },
};

// Note: Icons imported at top of file

function AIFixModal({ isOpen, finding, workflow, onClose, onApprove, onReject, t }: AIFixModalProps) {
  const [showLogs, setShowLogs] = useState(false);
  const [selectedRecovery, setSelectedRecovery] = useState<RecoveryAttempt | null>(null);

  if (!isOpen || !finding) return null;

  // Check if it's an extended workflow with recovery
  const extendedWorkflow = workflow as ExtendedSecurityWorkflow | null;
  const hasRecovery = extendedWorkflow?.recoveryAttempts && extendedWorkflow.recoveryAttempts.length > 0;
  const currentRecovery = extendedWorkflow?.currentRecovery;
  const isRecovering = workflow?.status === 'recovering';

  // Map workflow stage types to display stages
  const displayStages = [
    { type: 'analysis', label: t('security.workflow.analyzing'), icon: Bot },
    { type: 'fix', label: t('security.workflow.generating'), icon: Code },
    { type: 'approval', label: t('security.workflow.applying'), icon: Zap },
    { type: 'verify', label: t('security.workflow.verifying'), icon: CheckCircle },
  ];

  // Get status for a display stage based on workflow stages
  const getStageStatus = (displayStageType: string, idx: number): 'completed' | 'active' | 'pending' | 'failed' => {
    if (!workflow?.stages) return 'pending';

    const currentStageIndex = workflow.currentStage ?? 0;
    const currentStage = workflow.stages[currentStageIndex];

    if (idx < currentStageIndex) return 'completed';
    if (idx === currentStageIndex) {
      if (currentStage?.status === 'failed') return 'failed';
      return 'active';
    }
    return 'pending';
  };

  // Get current stage info
  const getCurrentAI = (): string | undefined => {
    if (!workflow?.stages || workflow.currentStage === undefined) return undefined;
    const current = workflow.stages[workflow.currentStage];
    return current?.executedBy;
  };

  const getStageIcon = (status: 'completed' | 'active' | 'pending' | 'failed') => {
    switch (status) {
      case 'completed':
        return <CheckCheck className="w-5 h-5 text-green-500" />;
      case 'active':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const isCompleted = workflow?.status === 'completed';
  const isFailed = workflow?.status === 'failed';
  // 승인 버튼은 'awaiting_approval' 상태뿐만 아니라 'running' 상태에서도 표시
  // (시뮬레이션 환경에서 워크플로우가 'running'에서 멈출 수 있음)
  const needsApproval = workflow?.status === 'awaiting_approval' || workflow?.status === 'running';

  // Get error or result message
  const getResultMessage = (): string | undefined => {
    if (!workflow) return undefined;
    if (workflow.verificationResult?.message) return workflow.verificationResult.message;
    if (workflow.fixProposal) return workflow.fixProposal;
    return undefined;
  };

  const getErrorMessage = (): string | undefined => {
    if (!workflow?.stages) return undefined;
    const failedStage = workflow.stages.find(s => s.status === 'failed');
    return failedStage?.error;
  };

  // Format timestamp
  const formatTime = (ts: number) => new Date(ts).toLocaleTimeString('ko-KR');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Bot className="w-5 h-5 text-blue-500" />
            {t('security.workflow.title')}
            {isRecovering && (
              <span className="ml-2 px-2 py-0.5 text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-full animate-pulse">
                복구 중
              </span>
            )}
          </h3>
          <button
            onClick={onClose}
            className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Finding Info */}
          <div className="p-4 bg-gray-50 dark:bg-gray-700/50">
            <div className="flex items-start gap-3">
              <span className={`px-2 py-0.5 text-xs font-medium rounded ${SEVERITY_INFO[finding.severity]?.bgColor || 'bg-gray-100'} ${SEVERITY_INFO[finding.severity]?.color || 'text-gray-600'}`}>
                {finding.severity.toUpperCase()}
              </span>
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{finding.title}</p>
                <p className="text-sm text-gray-500 mt-1">{finding.description}</p>
              </div>
            </div>
          </div>

          {/* Workflow Stages */}
          <div className="p-4 space-y-3">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <GitBranch className="w-4 h-4" />
              워크플로우 단계
            </h4>
            {displayStages.map((stage, idx) => {
              const status = getStageStatus(stage.type, idx);
              return (
                <div
                  key={stage.type}
                  className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
                    status === 'active' ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800' :
                    status === 'completed' ? 'bg-green-50 dark:bg-green-900/20' :
                    status === 'failed' ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' :
                    'bg-gray-50 dark:bg-gray-700/50'
                  }`}
                >
                  {getStageIcon(status)}
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${
                      status === 'active' ? 'text-blue-700 dark:text-blue-300' :
                      status === 'completed' ? 'text-green-700 dark:text-green-300' :
                      status === 'failed' ? 'text-red-700 dark:text-red-300' :
                      'text-gray-500'
                    }`}>
                      {stage.label}
                    </p>
                    {status === 'active' && getCurrentAI() && (
                      <p className="text-xs text-gray-500 mt-0.5">AI: {getCurrentAI()}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recovery Section */}
          {(hasRecovery || isRecovering) && (
            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2 mb-3">
                <RefreshCw className={`w-4 h-4 ${isRecovering ? 'animate-spin' : ''}`} />
                복구 시도 ({extendedWorkflow?.recoveryAttempts?.length || 0}/{extendedWorkflow?.recoveryConfig?.maxAttempts || 3})
              </h4>

              {/* Current Recovery */}
              {currentRecovery && (
                <div className="mb-3 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  <div className="flex items-center gap-2">
                    {(() => {
                      const modeInfo = RECOVERY_MODE_INFO[currentRecovery.mode];
                      const ModeIcon = modeInfo.icon;
                      return (
                        <>
                          <ModeIcon className={`w-5 h-5 ${modeInfo.color}`} />
                          <span className="font-medium text-amber-700 dark:text-amber-300">
                            {modeInfo.label} 진행 중...
                          </span>
                        </>
                      );
                    })()}
                    <Loader2 className="w-4 h-4 animate-spin text-amber-500 ml-auto" />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {currentRecovery.participants.map(ai => (
                      <span key={ai} className="px-2 py-0.5 text-xs bg-amber-100 dark:bg-amber-800 rounded text-amber-700 dark:text-amber-200">
                        {ai}
                      </span>
                    ))}
                  </div>
                  {/* Live Logs */}
                  {currentRecovery.logs.length > 0 && (
                    <div className="mt-2 max-h-24 overflow-y-auto text-xs space-y-1">
                      {currentRecovery.logs.slice(-5).map((log, i) => (
                        <div key={i} className={`flex items-center gap-2 ${
                          log.level === 'error' ? 'text-red-600' :
                          log.level === 'success' ? 'text-green-600' :
                          log.level === 'warn' ? 'text-amber-600' :
                          'text-gray-600'
                        }`}>
                          <span className="text-gray-400">{formatTime(log.timestamp)}</span>
                          {log.ai && <span className="font-medium">[{log.ai}]</span>}
                          <span>{log.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Recovery History */}
              <div className="space-y-2">
                {extendedWorkflow?.recoveryAttempts?.filter(r => r.status !== 'running').map((recovery, idx) => (
                  <div
                    key={recovery.id}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      recovery.status === 'completed'
                        ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                        : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                    } ${selectedRecovery?.id === recovery.id ? 'ring-2 ring-blue-500' : ''}`}
                    onClick={() => setSelectedRecovery(selectedRecovery?.id === recovery.id ? null : recovery)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {(() => {
                          const modeInfo = RECOVERY_MODE_INFO[recovery.mode];
                          const ModeIcon = modeInfo.icon;
                          return (
                            <>
                              <ModeIcon className={`w-4 h-4 ${modeInfo.color}`} />
                              <span className="text-sm font-medium">{modeInfo.label}</span>
                            </>
                          );
                        })()}
                        <span className={`px-1.5 py-0.5 text-xs rounded ${
                          recovery.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>
                          {recovery.status === 'completed' ? '성공' : '실패'}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {formatTime(recovery.triggeredAt)}
                      </span>
                    </div>

                    {/* Participants */}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {recovery.participants.map(ai => (
                        <span key={ai} className="px-1.5 py-0.5 text-xs bg-gray-100 dark:bg-gray-700 rounded">
                          {ai}
                        </span>
                      ))}
                    </div>

                    {/* Expanded Details */}
                    {selectedRecovery?.id === recovery.id && recovery.result && (
                      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 text-sm">
                        <p className="text-gray-600 dark:text-gray-300">{recovery.result.message}</p>

                        {/* Consensus Votes */}
                        {recovery.result.consensusVotes && (
                          <div className="mt-2">
                            <p className="text-xs font-medium text-gray-500 mb-1">투표 결과:</p>
                            <div className="flex flex-wrap gap-2">
                              {recovery.result.consensusVotes.map(vote => (
                                <span key={vote.ai} className={`px-2 py-0.5 text-xs rounded ${
                                  vote.vote === 'approve' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                }`}>
                                  {vote.ai}: {vote.vote === 'approve' ? '승인' : '거부'} ({vote.confidence}%)
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Parallel Results */}
                        {recovery.result.parallelResults && (
                          <div className="mt-2">
                            <p className="text-xs font-medium text-gray-500 mb-1">병렬 실행 결과:</p>
                            <div className="space-y-1">
                              {recovery.result.parallelResults.map(pr => (
                                <div key={pr.ai} className="flex items-center justify-between text-xs">
                                  <span>{pr.ai}</span>
                                  <div className="flex items-center gap-2">
                                    <span className={pr.status === 'completed' ? 'text-green-600' : 'text-red-600'}>
                                      {pr.status === 'completed' ? `품질: ${pr.quality}%` : pr.error}
                                    </span>
                                    <span className="text-gray-400">{pr.duration}ms</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Logs */}
                        {recovery.logs.length > 0 && (
                          <div className="mt-2">
                            <button
                              onClick={(e) => { e.stopPropagation(); setShowLogs(!showLogs); }}
                              className="text-xs text-blue-500 hover:text-blue-700"
                            >
                              {showLogs ? '로그 숨기기' : `로그 보기 (${recovery.logs.length})`}
                            </button>
                            {showLogs && (
                              <div className="mt-1 max-h-32 overflow-y-auto text-xs space-y-1 bg-gray-100 dark:bg-gray-900 p-2 rounded">
                                {recovery.logs.map((log, i) => (
                                  <div key={i} className={`flex gap-2 ${
                                    log.level === 'error' ? 'text-red-600' :
                                    log.level === 'success' ? 'text-green-600' :
                                    log.level === 'warn' ? 'text-amber-600' :
                                    'text-gray-600'
                                  }`}>
                                    <span className="text-gray-400 shrink-0">{formatTime(log.timestamp)}</span>
                                    {log.ai && <span className="font-medium shrink-0">[{log.ai}]</span>}
                                    <span className="break-all">{log.message}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Result */}
          {isCompleted && (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">{t('security.workflow.complete')}</span>
              </div>
              {getResultMessage() && (
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 whitespace-pre-wrap">{getResultMessage()}</p>
              )}
              {/* Show which AIs contributed */}
              {workflow?.executedBy && workflow.executedBy.length > 0 && (
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-xs text-gray-500">참여 AI:</span>
                  {workflow.executedBy.map(ai => (
                    <span key={ai} className="px-2 py-0.5 text-xs bg-green-100 dark:bg-green-800 rounded text-green-700 dark:text-green-200">
                      {ai}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {isFailed && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
                <XCircle className="w-5 h-5" />
                <span className="font-medium">{t('security.workflow.failed')}</span>
              </div>
              {getErrorMessage() && (
                <p className="text-sm text-red-600 dark:text-red-300 mt-2">{getErrorMessage()}</p>
              )}
              {hasRecovery && (
                <p className="text-xs text-gray-500 mt-2">
                  모든 복구 시도가 실패했습니다. ({extendedWorkflow?.recoveryAttempts?.length || 0}회 시도)
                </p>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 dark:border-gray-700">
          {needsApproval ? (
            <>
              <button
                onClick={onReject}
                className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600"
              >
                {t('security.workflow.reject')}
              </button>
              <button
                onClick={onApprove}
                className="px-4 py-2 text-sm text-white bg-green-500 rounded-lg hover:bg-green-600"
              >
                {t('security.workflow.approve')}
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600"
            >
              {t('common.close')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// =======================
// Findings Panel Component
// =======================

// Fix All Progress Type
interface FixAllProgress {
  id: string;
  status: 'idle' | 'running' | 'completed' | 'cancelled';
  total: number;
  fixed: number;
  failed: number;
  currentBatch: number;
  totalBatches: number;
  startedAt: number;
  completedAt?: number;
  lastUpdatedAt: number;
}

function FindingsPanel({ t }: { t: TranslationFn }) {
  const { findings, openFindings, fixedFindings, refreshFindings } = useSecurityFindings();
  const { startWorkflow, activeWorkflows, approveWorkflow, rejectWorkflow } = useSecurityWorkflow();
  const [selectedCategory, setSelectedCategory] = useState<VulnerabilityCategory | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'open' | 'fixed'>('all');
  const [selectedFinding, setSelectedFinding] = useState<VulnerabilityFinding | null>(null);
  const [currentWorkflow, setCurrentWorkflow] = useState<SecurityWorkflow | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFixing, setIsFixing] = useState<string | null>(null);
  const [fixAllProgress, setFixAllProgress] = useState<FixAllProgress | null>(null);

  // Track workflow for selected finding
  useEffect(() => {
    if (selectedFinding && activeWorkflows.length > 0) {
      const workflow = activeWorkflows.find(w => w.findingId === selectedFinding.id);
      if (workflow) {
        setCurrentWorkflow(workflow);
      }
    }
  }, [activeWorkflows, selectedFinding]);

  // Quick fix without AI workflow (direct API call)
  const handleQuickFix = async (finding: VulnerabilityFinding) => {
    setIsFixing(finding.id);
    try {
      const response = await fetch('/api/security/quick-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ findingId: finding.id }),
      });
      if (response.ok) {
        await refreshFindings();
      }
    } catch (error) {
      console.error('Quick fix failed:', error);
    } finally {
      setIsFixing(null);
    }
  };

  // Fix all open findings with real-time progress polling
  const handleFixAll = async () => {
    setIsFixing('all');
    try {
      // Start fix-all (now async with progress tracking)
      const response = await fetch('/api/security/fix-all', {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();

        // If fix-all started successfully, begin polling
        if (data.success && data.progressId) {
          // Initial progress state
          setFixAllProgress({
            id: data.progressId,
            status: 'running',
            total: data.total || 0,
            fixed: 0,
            failed: 0,
            currentBatch: 0,
            totalBatches: data.totalBatches || 0,
            startedAt: Date.now(),
            lastUpdatedAt: Date.now(),
          });

          // Polling interval for real-time updates
          const pollInterval = setInterval(async () => {
            try {
              const progressResponse = await fetch('/api/security/fix-all-progress');
              if (progressResponse.ok) {
                const progressData = await progressResponse.json();
                const progress = progressData.progress as FixAllProgress;

                // Update progress state
                setFixAllProgress(progress);

                // Refresh findings to show updated status (real-time UI update)
                await refreshFindings();

                // Check if completed or cancelled
                if (progress.status === 'completed' || progress.status === 'cancelled') {
                  clearInterval(pollInterval);
                  setIsFixing(null);

                  // Final refresh
                  await refreshFindings();

                  // Clear progress after a short delay
                  setTimeout(() => setFixAllProgress(null), 3000);
                }
              }
            } catch (pollError) {
              console.error('Progress polling error:', pollError);
            }
          }, 500); // Poll every 500ms for real-time updates

          // Safety timeout after 5 minutes
          setTimeout(() => {
            clearInterval(pollInterval);
            setIsFixing(null);
            refreshFindings();
          }, 5 * 60 * 1000);

        } else if (data.fixedCount === 0) {
          // No open findings to fix
          setIsFixing(null);
        }
      }
    } catch (error) {
      console.error('Fix all failed:', error);
      setIsFixing(null);
      setFixAllProgress(null);
    }
  };

  // Cancel fix all operation
  const handleCancelFixAll = async () => {
    try {
      await fetch('/api/security/fix-all-cancel', { method: 'POST' });
    } catch (error) {
      console.error('Cancel fix all failed:', error);
    }
  };

  // Reset all findings to open (for testing)
  const handleReset = async () => {
    try {
      const response = await fetch('/api/security/reset-findings', {
        method: 'POST',
      });
      if (response.ok) {
        await refreshFindings();
      }
    } catch (error) {
      console.error('Reset failed:', error);
    }
  };

  const handleFix = async (finding: VulnerabilityFinding) => {
    setSelectedFinding(finding);
    setIsModalOpen(true);
    try {
      const workflow = await startWorkflow(finding);
      setCurrentWorkflow(workflow);
    } catch (error) {
      console.error('Failed to start workflow:', error);
    }
  };

  const handleApprove = async () => {
    if (currentWorkflow) {
      // Pass both workflowId and findingId to improve matching reliability
      const findingId = selectedFinding?.id || currentWorkflow.findingId || currentWorkflow.finding?.id;
      await approveWorkflow(currentWorkflow.id, findingId);
      setIsModalOpen(false);
      setSelectedFinding(null);
      setCurrentWorkflow(null);
    }
  };

  const handleReject = async () => {
    if (currentWorkflow) {
      await rejectWorkflow(currentWorkflow.id);
      setIsModalOpen(false);
      setSelectedFinding(null);
      setCurrentWorkflow(null);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedFinding(null);
    setCurrentWorkflow(null);
  };

  // Filter findings by category and status
  const filteredFindings = findings.filter((f) => {
    const categoryMatch = selectedCategory === 'all' || f.category === selectedCategory;
    const statusMatch = selectedStatus === 'all' ||
      (selectedStatus === 'open' && f.status === 'open') ||
      (selectedStatus === 'fixed' && f.status === 'fixed');
    return categoryMatch && statusMatch;
  });

  // Group findings by title for cleaner display
  const groupedFindings = useMemo(() => {
    const groups = new Map<string, VulnerabilityFinding[]>();
    for (const finding of filteredFindings) {
      const key = finding.title;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(finding);
    }
    // Sort groups by severity (critical first) then by count
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    return Array.from(groups.entries())
      .map(([title, items]) => ({
        title,
        items,
        count: items.length,
        openCount: items.filter(i => i.status === 'open').length,
        fixedCount: items.filter(i => i.status === 'fixed').length,
        severity: items[0].severity,
        category: items[0].category,
        representative: items[0], // First item as representative
      }))
      .sort((a, b) => {
        const severityDiff = (severityOrder[a.severity as keyof typeof severityOrder] || 4) -
                            (severityOrder[b.severity as keyof typeof severityOrder] || 4);
        if (severityDiff !== 0) return severityDiff;
        return b.openCount - a.openCount; // More open items first
      });
  }, [filteredFindings]);

  // Track expanded groups
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (title: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(title)) {
        newSet.delete(title);
      } else {
        newSet.add(title);
      }
      return newSet;
    });
  };

  return (
    <>
      <AIFixModal
        isOpen={isModalOpen}
        finding={selectedFinding}
        workflow={currentWorkflow}
        onClose={handleCloseModal}
        onApprove={handleApprove}
        onReject={handleReject}
        t={t}
      />

      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Target className="w-5 h-5" />
            {'취약점 목록'}
            <span className="text-sm font-normal text-gray-500">
              ({openFindings.length} open / {fixedFindings.length} fixed)
            </span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              className="text-xs px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-600"
              title="Reset all to open"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
            <button
              onClick={refreshFindings}
              className="text-xs px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 rounded hover:bg-blue-200 dark:hover:bg-blue-800"
              title="Refresh findings"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
            {openFindings.length > 0 && !fixAllProgress && (
              <button
                onClick={handleFixAll}
                disabled={isFixing === 'all'}
                className="flex items-center gap-1 text-xs px-2 py-1 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
              >
                {isFixing === 'all' ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCheck className="w-3 h-3" />
                )}
                Fix All ({openFindings.length})
              </button>
            )}
            {fixAllProgress && fixAllProgress.status === 'running' && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>
                    {fixAllProgress.fixed}/{fixAllProgress.total} ({Math.round((fixAllProgress.fixed / fixAllProgress.total) * 100)}%)
                  </span>
                </div>
                <div className="w-24 h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-500 transition-all duration-300"
                    style={{ width: `${(fixAllProgress.fixed / fixAllProgress.total) * 100}%` }}
                  />
                </div>
                <button
                  onClick={handleCancelFixAll}
                  className="flex items-center gap-1 text-xs px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600"
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              </div>
            )}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as 'all' | 'open' | 'fixed')}
              className="text-sm border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700"
            >
              <option value="all">All Status</option>
              <option value="open">Open ({openFindings.length})</option>
              <option value="fixed">Fixed ({fixedFindings.length})</option>
            </select>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as VulnerabilityCategory | 'all')}
              className="text-sm border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700"
            >
              <option value="all">{t('security.findings.allCategories')}</option>
              {Object.entries(CATEGORY_INFO).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {groupedFindings.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
            <p>{t('security.findings.noFindings')}</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {groupedFindings.slice(0, 30).map((group) => {
              const severityInfo = SEVERITY_INFO[group.severity];
              const isExpanded = expandedGroups.has(group.title);
              const allFixed = group.openCount === 0;

              return (
                <div key={group.title} className="space-y-1">
                  {/* Group header */}
                  <div
                    onClick={() => group.count > 1 && toggleGroup(group.title)}
                    className={`flex items-center justify-between p-3 rounded-lg transition-all ${
                      allFixed
                        ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                        : 'bg-gray-50 dark:bg-gray-700/50 hover:bg-gray-100 dark:hover:bg-gray-700'
                    } ${group.count > 1 ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Expand/Collapse indicator for groups */}
                      {group.count > 1 ? (
                        <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                      ) : allFixed ? (
                        <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                      )}
                      <span
                        className={`px-2 py-0.5 text-xs font-medium rounded ${severityInfo?.bgColor || 'bg-gray-100'} ${severityInfo?.color || 'text-gray-600'}`}
                      >
                        {group.severity.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium truncate ${allFixed ? 'text-green-700 dark:text-green-300' : 'text-gray-900 dark:text-white'}`}>
                          {group.title}
                          {group.count > 1 && (
                            <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">
                              ({group.openCount} open / {group.fixedCount} fixed)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500">
                          {CATEGORY_INFO[group.category]?.name || group.category}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {group.count > 1 ? (
                        <span className={`text-xs px-2 py-1 rounded ${
                          allFixed
                            ? 'bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-200'
                            : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'
                        }`}>
                          {group.count} items
                        </span>
                      ) : allFixed ? (
                        <span className="text-xs px-2 py-1 bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-200 rounded">
                          ✓ Fixed
                        </span>
                      ) : (
                        <>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleQuickFix(group.representative); }}
                            disabled={isFixing === group.representative.id}
                            className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-green-500 text-white hover:bg-green-600 disabled:opacity-50"
                            title="Quick fix"
                          >
                            {isFixing === group.representative.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <CheckCircle className="w-3 h-3" />
                            )}
                            Fix
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleFix(group.representative); }}
                            className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-blue-500 text-white hover:bg-blue-600"
                            title="AI fix"
                          >
                            <Zap className="w-3 h-3" />
                            AI
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Expanded items */}
                  {isExpanded && group.count > 1 && (
                    <div className="ml-6 space-y-1">
                      {group.items.slice(0, 10).map((finding) => {
                        const isThisFixing = isFixing === finding.id;
                        const isFixed = finding.status === 'fixed';
                        return (
                          <div
                            key={finding.id}
                            className={`flex items-center justify-between p-2 rounded text-sm ${
                              isFixed
                                ? 'bg-green-50/50 dark:bg-green-900/10'
                                : 'bg-gray-100/50 dark:bg-gray-700/30'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isFixed ? (
                                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                              ) : (
                                <FileCode className="w-4 h-4 text-gray-400 flex-shrink-0" />
                              )}
                              <span className={`truncate text-xs ${isFixed ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-300'}`}>
                                {finding.location}
                              </span>
                            </div>
                            {!isFixed && (
                              <button
                                onClick={() => handleQuickFix(finding)}
                                disabled={isThisFixing}
                                className="flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-green-500 text-white hover:bg-green-600 disabled:opacity-50"
                              >
                                {isThisFixing ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Fix'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {group.items.length > 10 && (
                        <p className="text-xs text-gray-500 pl-2">
                          ... and {group.items.length - 10} more
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// =======================
// Scan Control Component
// =======================

function ScanControl({ t }: { t: TranslationFn }) {
  const { isScanning, progress, currentScan, startScan, stopScan } = useSecurityScan();

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Scan className="w-5 h-5" />
          {t('security.scan.title')}
        </h3>
      </div>

      {isScanning ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-blue-600">
            <RefreshCw className="w-5 h-5 animate-spin" />
            <span className="font-medium">{t('security.scan.scanning')}</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-gray-500">
            {currentScan?.currentCheck || t('security.scan.initializing')}
          </p>
          <button
            onClick={stopScan}
            className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
          >
            <Pause className="w-4 h-4" />
            {t('security.stopScan')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gray-500">
            {t('security.scan.description')}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => startScan('full')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              <Play className="w-4 h-4" />
              {t('security.scan.full')}
            </button>
            <button
              onClick={() => startScan('quick')}
              className="flex items-center gap-2 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              <Zap className="w-4 h-4" />
              {t('security.scan.quick')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// =======================
// Reports Panel Component
// =======================

function ReportsPanel({ t }: { t: TranslationFn }) {
  const { reports, isGenerating, generateDailyReport, generateWeeklyReport, exportToMarkdown } = useSecurityReports();

  const handleDownload = (report: any) => {
    const markdown = exportToMarkdown(report);
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <FileText className="w-5 h-5" />
          {t('security.reports.title')}
        </h3>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => generateDailyReport()}
          disabled={isGenerating}
          className="text-sm px-3 py-1.5 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {t('security.reports.generateDaily')}
        </button>
        <button
          onClick={() => generateWeeklyReport()}
          disabled={isGenerating}
          className="text-sm px-3 py-1.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50"
        >
          {t('security.reports.generateWeekly')}
        </button>
      </div>

      {reports.length === 0 ? (
        <p className="text-sm text-gray-500">{t('security.reports.noReports')}</p>
      ) : (
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          {reports.slice(0, 5).map((report) => (
            <div
              key={report.id}
              className="flex items-center justify-between p-2 rounded bg-gray-50 dark:bg-gray-700/50"
            >
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">{report.title}</p>
                <p className="text-xs text-gray-500">
                  {new Date(report.generatedAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => handleDownload(report)}
                className="p-1 text-gray-500 hover:text-gray-700"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =======================
// Main Dashboard Component
// =======================

export default function SecurityDashboard() {
  const { t } = useTranslation();
  const { state, isLoading } = useSecurity();
  const { alerts, criticalCount, highCount } = useSecurityAlerts();
  const { findings, openFindings, fixedFindings } = useSecurityFindings();
  const { activeWorkflows } = useSecurityWorkflow();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Shield className="w-7 h-7 text-blue-500" />
            {t('security.title')}
          </h1>
          <p className="text-gray-500 dark:text-gray-400">
            {t('security.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Top Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <SecurityScoreCard
          score={state.securityScore}
          trend={state.scoreHistory.length > 1 ? 'stable' : 'stable'}
          t={t}
        />
        <StatsCard
          title={t('security.activeAlerts')}
          value={alerts.length}
          subtitle={criticalCount > 0 ? `${criticalCount} ${t('security.severity.critical').toLowerCase()}` : undefined}
          icon={AlertTriangle}
          color={criticalCount > 0 ? 'red' : 'yellow'}
        />
        <StatsCard
          title={t('security.findings.open')}
          value={openFindings.length}
          icon={Target}
          color="purple"
        />
        <StatsCard
          title={t('security.findings.fixed')}
          value={fixedFindings.length}
          icon={CheckCircle}
          color="green"
        />
        <StatsCard
          title={t('security.workflow.active')}
          value={activeWorkflows.length}
          icon={Activity}
          color="blue"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          <ScanControl t={t} />
          <AITeamPanel t={t} />
          <ReportsPanel t={t} />
        </div>

        {/* Middle Column */}
        <div className="lg:col-span-2 space-y-6">
          <AlertsPanel t={t} />
          <FindingsPanel t={t} />
        </div>
      </div>

      {/* Vulnerability Database Section */}
      <div className="mt-6">
        <VulnerabilityDatabasePanel />
      </div>

      {/* Batch/Parallel Fix Section */}
      <div className="mt-6">
        <BatchFixPanel findings={findings} />
      </div>
    </div>
  );
}
