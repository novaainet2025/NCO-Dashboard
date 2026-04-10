/**
 * CommanderReportPanel Component
 *
 * 감독관 최종 보고서 패널
 * - 현재 세션의 작업 요약
 * - AI 참여 현황
 * - 완료된 작업 / 실패한 작업
 * - 최종 결론 및 권장사항
 *
 * @module commander/CommanderReportPanel
 * @version 1.0.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  BarChart3,
  Download,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  Award,
  Zap,
  Shield,
  Copy,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AI_DISPLAY_NAMES, AI_HEX_COLORS } from '@/lib/constants';
import type { AIProvider } from '@/types/ai-provider';

import { aiLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

interface TaskSummary {
  total: number;
  completed: number;
  failed: number;
  pending: number;
  inProgress: number;
}

interface AIPerformance {
  provider: AIProvider;
  tasksAssigned: number;
  tasksCompleted: number;
  tasksFailed: number;
  avgResponseTime: number;
  successRate: number;
}

interface ReportData {
  sessionId: string;
  sessionName: string;
  startTime: number;
  endTime?: number;
  status: 'running' | 'completed' | 'failed' | 'paused';
  taskSummary: TaskSummary;
  aiPerformance: AIPerformance[];
  conclusion?: string;
  recommendations?: string[];
  errorSummary?: string[];
  keyAchievements?: string[];
}

interface CommanderReportPanelProps {
  className?: string;
  sessionId?: string;
  compact?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  return `${mins}m ${secs}s`;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ============================================================================
// Component
// ============================================================================

export function CommanderReportPanel({
  className,
  sessionId,
  compact = false,
  autoRefresh = true,
  refreshInterval = 10000,
}: CommanderReportPanelProps) {
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load report data
  const loadReport = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch current session stats
      const [statsRes, tasksRes, sessionsRes] = await Promise.all([
        fetch('/api/commander/stats'),
        fetch('/api/tasks?limit=50&quick=true'),
        fetch('/api/collaboration/sessions?status=all&limit=10'),
      ]);

      // Parse responses with error handling
      let statsData = null;
      let tasksData = { tasks: [] };
      let sessionsData = { sessions: [] };

      if (statsRes.ok) {
        statsData = await statsRes.json();
      }
      if (tasksRes.ok) {
        tasksData = await tasksRes.json();
      }
      if (sessionsRes.ok) {
        sessionsData = await sessionsRes.json();
      }

      const tasks = tasksData.tasks || [];
      const sessions: Array<{
        id: string;
        title?: string;
        status?: 'running' | 'completed' | 'failed' | 'paused';
        startedAt?: number;
        completedAt?: number;
      }> = sessionsData.sessions || [];

      // Find current session or use latest
      const currentSession = sessionId
        ? sessions.find((s) => s.id === sessionId)
        : sessions[0];

      // Calculate task summary
      const taskSummary: TaskSummary = {
        total: tasks.length,
        completed: tasks.filter((t: { status: string }) => t.status === 'completed').length,
        failed: tasks.filter((t: { status: string }) => t.status === 'failed').length,
        pending: tasks.filter((t: { status: string }) => t.status === 'pending').length,
        inProgress: tasks.filter((t: { status: string }) => t.status === 'in_progress' || t.status === 'active').length,
      };

      // Calculate AI performance
      const aiMap = new Map<AIProvider, AIPerformance>();
      tasks.forEach((task: { ai?: AIProvider; provider?: AIProvider; status: string; duration?: number }) => {
        const ai = task.ai || task.provider;
        if (!ai) return;

        const existing = aiMap.get(ai) || {
          provider: ai,
          tasksAssigned: 0,
          tasksCompleted: 0,
          tasksFailed: 0,
          avgResponseTime: 0,
          successRate: 0,
        };

        existing.tasksAssigned++;
        if (task.status === 'completed') {
          existing.tasksCompleted++;
        } else if (task.status === 'failed') {
          existing.tasksFailed++;
        }

        if (task.duration) {
          existing.avgResponseTime =
            (existing.avgResponseTime * (existing.tasksAssigned - 1) + task.duration) /
            existing.tasksAssigned;
        }

        existing.successRate = existing.tasksAssigned > 0
          ? (existing.tasksCompleted / existing.tasksAssigned) * 100
          : 0;

        aiMap.set(ai, existing);
      });

      const aiPerformance = Array.from(aiMap.values())
        .sort((a, b) => b.successRate - a.successRate);

      // Generate conclusions and recommendations
      const successRate = taskSummary.total > 0
        ? (taskSummary.completed / taskSummary.total) * 100
        : 0;

      let conclusion = '';
      const recommendations: string[] = [];
      const keyAchievements: string[] = [];
      const errorSummary: string[] = [];

      if (successRate >= 90) {
        conclusion = '우수한 작업 수행. 모든 주요 작업이 성공적으로 완료되었습니다.';
        keyAchievements.push(`전체 ${taskSummary.total}개 작업 중 ${taskSummary.completed}개 완료 (${successRate.toFixed(1)}%)`);
      } else if (successRate >= 70) {
        conclusion = '양호한 작업 수행. 일부 개선이 필요합니다.';
        recommendations.push('실패한 작업에 대한 재시도 또는 대안 검토');
      } else if (successRate >= 50) {
        conclusion = '보통 수준의 작업 수행. 추가 검토가 필요합니다.';
        recommendations.push('실패 원인 분석 및 개선 조치 필요');
        recommendations.push('AI 선택 전략 재검토');
      } else {
        conclusion = '작업 수행에 문제가 있습니다. 즉시 조치가 필요합니다.';
        recommendations.push('오류 로그 분석 및 근본 원인 파악');
        recommendations.push('NCO 시스템 상태 점검');
        recommendations.push('대체 AI 제공자 활용 검토');
      }

      // Identify top performers
      if (aiPerformance.length > 0) {
        const topPerformer = aiPerformance[0];
        if (topPerformer.successRate >= 80) {
          keyAchievements.push(`${AI_DISPLAY_NAMES[topPerformer.provider]} - 최고 성공률 ${topPerformer.successRate.toFixed(1)}%`);
        }
      }

      // Collect error summary from failed tasks
      tasks
        .filter((t: { status: string }) => t.status === 'failed')
        .slice(0, 5)
        .forEach((t: { error?: string; errorMessage?: string; prompt?: string }) => {
          const errorMsg = t.error || t.errorMessage || '알 수 없는 오류';
          errorSummary.push(errorMsg.slice(0, 100));
        });

      // Set report data
      setReportData({
        sessionId: currentSession?.id || 'current',
        sessionName: currentSession?.title || '현재 세션',
        startTime: currentSession?.startedAt || Date.now() - 3600000,
        endTime: currentSession?.completedAt,
        status: currentSession?.status || 'running',
        taskSummary,
        aiPerformance,
        conclusion,
        recommendations,
        keyAchievements,
        errorSummary,
      });
    } catch (err) {
      aiLogger.error('[CommanderReport] Failed to load report:', err);
      setError('보고서 로드 실패');
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  // Initial load and auto-refresh
  useEffect(() => {
    loadReport();

    if (autoRefresh) {
      const interval = setInterval(loadReport, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [loadReport, autoRefresh, refreshInterval]);

  // Copy report to clipboard
  const copyReport = useCallback(async () => {
    if (!reportData) return;

    const reportText = `
# NCO 감독관 최종 보고서

## 세션 정보
- 세션 ID: ${reportData.sessionId}
- 세션명: ${reportData.sessionName}
- 상태: ${reportData.status}
- 시작: ${formatTime(reportData.startTime)}
${reportData.endTime ? `- 종료: ${formatTime(reportData.endTime)}` : '- 진행 중'}

## 작업 요약
- 전체: ${reportData.taskSummary.total}
- 완료: ${reportData.taskSummary.completed}
- 실패: ${reportData.taskSummary.failed}
- 진행 중: ${reportData.taskSummary.inProgress}
- 대기 중: ${reportData.taskSummary.pending}

## AI 성과
${reportData.aiPerformance.map(ai => `- ${AI_DISPLAY_NAMES[ai.provider]}: 성공률 ${ai.successRate.toFixed(1)}% (${ai.tasksCompleted}/${ai.tasksAssigned})`).join('\n')}

## 결론
${reportData.conclusion}

${reportData.keyAchievements?.length ? `## 주요 성과\n${reportData.keyAchievements.map(a => `- ${a}`).join('\n')}` : ''}

${reportData.recommendations?.length ? `## 권장사항\n${reportData.recommendations.map(r => `- ${r}`).join('\n')}` : ''}

${reportData.errorSummary?.length ? `## 오류 요약\n${reportData.errorSummary.map(e => `- ${e}`).join('\n')}` : ''}

---
생성 시간: ${new Date().toLocaleString('ko-KR')}
    `.trim();

    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      aiLogger.error('[CommanderReport] Copy failed');
    }
  }, [reportData]);

  // Generate AI conclusion
  const generateAIConclusion = useCallback(async () => {
    if (!reportData) return;

    setIsGenerating(true);
    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: 'NCO-Dashboard',
          message: `현재 세션의 작업 현황을 분석하고 간결한 결론을 제시해주세요:
- 전체 작업: ${reportData.taskSummary.total}개
- 완료: ${reportData.taskSummary.completed}개
- 실패: ${reportData.taskSummary.failed}개
- AI 성과: ${reportData.aiPerformance.map(ai => `${AI_DISPLAY_NAMES[ai.provider]} ${ai.successRate.toFixed(0)}%`).join(', ')}

2-3문장으로 요약해주세요.`,
          ai: 'gemini',
        }),
      });

      if (response.ok) {
        const reader = response.body?.getReader();
        if (reader) {
          const decoder = new TextDecoder();
          let accumulated = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n');

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (data.token) {
                    accumulated += data.token;
                  }
                } catch {
                  // Ignore parse errors
                }
              }
            }
          }

          if (accumulated) {
            setReportData(prev => prev ? {
              ...prev,
              conclusion: accumulated.trim(),
            } : null);
          }
        }
      }
    } catch (err) {
      aiLogger.error('[CommanderReport] AI generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  }, [reportData]);

  // Memoized calculations
  const progressPercentage = useMemo(() => {
    if (!reportData || reportData.taskSummary.total === 0) return 0;
    return (reportData.taskSummary.completed / reportData.taskSummary.total) * 100;
  }, [reportData]);

  // Loading state
  if (isLoading && !reportData) {
    return (
      <div className={cn('flex items-center justify-center p-8', className)}>
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Error state
  if (error && !reportData) {
    return (
      <div className={cn('flex flex-col items-center justify-center p-8 text-center', className)}>
        <AlertTriangle className="w-8 h-8 text-red-500 mb-2" />
        <p className="text-sm text-red-500">{error}</p>
        <button
          onClick={loadReport}
          className="mt-4 px-4 py-2 text-xs bg-muted hover:bg-muted/80 rounded-lg"
        >
          다시 시도
        </button>
      </div>
    );
  }

  if (!reportData) return null;

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-purple-500/10">
            <FileText className="w-5 h-5 text-purple-500" />
          </div>
          <div>
            <h3 className="font-semibold">감독관 보고서</h3>
            <p className="text-xs text-muted-foreground">
              {reportData.sessionName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={copyReport}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            title="보고서 복사"
          >
            {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
          </button>
          <button
            onClick={loadReport}
            disabled={isLoading}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            title="새로고침"
          >
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Status Badge */}
      <div className="flex items-center gap-2">
        <span className={cn(
          'px-2 py-1 rounded-full text-xs font-medium',
          reportData.status === 'completed' && 'bg-green-500/20 text-green-500',
          reportData.status === 'running' && 'bg-blue-500/20 text-blue-500',
          reportData.status === 'failed' && 'bg-red-500/20 text-red-500',
          reportData.status === 'paused' && 'bg-amber-500/20 text-amber-500',
        )}>
          {reportData.status === 'completed' ? '완료' :
           reportData.status === 'running' ? '진행 중' :
           reportData.status === 'failed' ? '실패' : '일시정지'}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatTime(reportData.startTime)}
          {reportData.endTime && ` - ${formatTime(reportData.endTime)}`}
        </span>
        {reportData.endTime && (
          <span className="text-xs text-muted-foreground">
            ({formatDuration(reportData.endTime - reportData.startTime)})
          </span>
        )}
      </div>

      {/* Task Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg bg-muted/30 border border-border">
          <div className="text-2xl font-bold">{reportData.taskSummary.total}</div>
          <div className="text-xs text-muted-foreground">전체 작업</div>
        </div>
        <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30">
          <div className="text-2xl font-bold text-green-500">{reportData.taskSummary.completed}</div>
          <div className="text-xs text-green-500/70">완료</div>
        </div>
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30">
          <div className="text-2xl font-bold text-red-500">{reportData.taskSummary.failed}</div>
          <div className="text-xs text-red-500/70">실패</div>
        </div>
        <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
          <div className="text-2xl font-bold text-blue-500">{reportData.taskSummary.inProgress}</div>
          <div className="text-xs text-blue-500/70">진행 중</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">전체 진행률</span>
          <span className="font-medium">{progressPercentage.toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full transition-all duration-500',
              progressPercentage >= 80 ? 'bg-green-500' :
              progressPercentage >= 50 ? 'bg-blue-500' :
              progressPercentage >= 30 ? 'bg-amber-500' : 'bg-red-500'
            )}
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>

      {/* AI Performance */}
      {reportData.aiPerformance.length > 0 && !compact && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Users className="w-4 h-4" />
            AI 성과
          </div>
          <div className="flex flex-wrap gap-2">
            {reportData.aiPerformance.map((ai) => (
              <div
                key={ai.provider}
                className="flex items-center gap-2 px-3 py-2 rounded-lg border"
                style={{
                  backgroundColor: `${AI_HEX_COLORS[ai.provider]}10`,
                  borderColor: AI_HEX_COLORS[ai.provider],
                }}
              >
                <div
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: AI_HEX_COLORS[ai.provider] }}
                />
                <span className="text-xs font-medium" style={{ color: AI_HEX_COLORS[ai.provider] }}>
                  {AI_DISPLAY_NAMES[ai.provider]}
                </span>
                <span className={cn(
                  'text-xs',
                  ai.successRate >= 80 ? 'text-green-500' :
                  ai.successRate >= 50 ? 'text-amber-500' : 'text-red-500'
                )}>
                  {ai.successRate.toFixed(0)}%
                </span>
                <span className="text-[10px] text-muted-foreground">
                  ({ai.tasksCompleted}/{ai.tasksAssigned})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Achievements */}
      {reportData.keyAchievements && reportData.keyAchievements.length > 0 && !compact && (
        <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30">
          <div className="flex items-center gap-2 text-xs text-green-500 mb-2">
            <Award className="w-4 h-4" />
            주요 성과
          </div>
          <ul className="space-y-1">
            {reportData.keyAchievements.map((achievement, idx) => (
              <li key={idx} className="text-sm flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                {achievement}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Conclusion */}
      <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/30">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-xs text-purple-500">
            <Shield className="w-4 h-4" />
            결론
          </div>
          <button
            onClick={generateAIConclusion}
            disabled={isGenerating}
            className="flex items-center gap-1 px-2 py-1 text-[10px] bg-purple-500/20 hover:bg-purple-500/30 rounded transition-colors text-purple-400"
          >
            {isGenerating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            AI 분석
          </button>
        </div>
        <p className="text-sm">{reportData.conclusion}</p>
      </div>

      {/* Recommendations */}
      {reportData.recommendations && reportData.recommendations.length > 0 && !compact && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <div className="flex items-center gap-2 text-xs text-amber-500 mb-2">
            <TrendingUp className="w-4 h-4" />
            권장사항
          </div>
          <ul className="space-y-1">
            {reportData.recommendations.map((rec, idx) => (
              <li key={idx} className="text-sm flex items-start gap-2">
                <span className="text-amber-500">•</span>
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Error Summary */}
      {reportData.errorSummary && reportData.errorSummary.length > 0 && !compact && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30">
          <div className="flex items-center gap-2 text-xs text-red-500 mb-2">
            <AlertTriangle className="w-4 h-4" />
            오류 요약 ({reportData.errorSummary.length})
          </div>
          <ul className="space-y-1 max-h-32 overflow-y-auto">
            {reportData.errorSummary.map((error, idx) => (
              <li key={idx} className="text-xs text-red-400/80 truncate">
                • {error}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default CommanderReportPanel;
