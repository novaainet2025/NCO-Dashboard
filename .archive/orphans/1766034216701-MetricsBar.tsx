/**
 * MetricsBar - 하단 메트릭스 바
 * 실시간 프로젝트 건강 상태 표시
 */

import { memo, useMemo } from 'react';
import {
  FileCode, GitBranch, AlertTriangle, FileX, Copy,
  Activity, Heart, Clock, Cpu
} from 'lucide-react';

interface IssueDetectionResult {
  orphans: any[];
  duplicates: any[];
  bottlenecks: any[];
  conflicts: any[];
  mockData: any[];
  healthScore: number;
}

interface AIAnalysisResult {
  ai: string;
  status: 'pending' | 'analyzing' | 'completed' | 'error';
  latency?: number;
}

interface MetricsBarProps {
  issues: IssueDetectionResult;
  aiResults: AIAnalysisResult[];
  isAnalyzing: boolean;
  workspace: string;
}

export const MetricsBar = memo(function MetricsBar({
  issues,
  aiResults,
  isAnalyzing,
  workspace
}: MetricsBarProps) {
  // Calculate metrics
  const metrics = useMemo(() => {
    const totalIssues =
      issues.orphans.length +
      issues.duplicates.length +
      issues.bottlenecks.length +
      issues.conflicts.length +
      issues.mockData.length;

    const completedAIs = aiResults.filter(r => r.status === 'completed').length;
    const averageLatency = aiResults
      .filter(r => r.latency)
      .reduce((sum, r) => sum + (r.latency || 0), 0) / (completedAIs || 1);

    return {
      totalIssues,
      completedAIs,
      averageLatency,
    };
  }, [issues, aiResults]);

  // Health score color
  const healthColor = useMemo(() => {
    if (issues.healthScore >= 80) return 'text-green-400';
    if (issues.healthScore >= 60) return 'text-yellow-400';
    return 'text-red-400';
  }, [issues.healthScore]);

  const healthBgColor = useMemo(() => {
    if (issues.healthScore >= 80) return 'bg-green-500';
    if (issues.healthScore >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  }, [issues.healthScore]);

  return (
    <div className="flex-shrink-0 border-t border-gray-700 bg-gray-800/80 px-4 py-2">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Workspace & Status */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <FileCode className="w-4 h-4 text-blue-400" />
            <span className="text-sm text-white font-medium">{workspace}</span>
          </div>

          {isAnalyzing && (
            <div className="flex items-center gap-2 text-blue-400">
              <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">분석 중...</span>
            </div>
          )}
        </div>

        {/* Center: Issue Metrics */}
        <div className="flex items-center gap-6">
          <MetricItem
            icon={FileX}
            label="고아 파일"
            value={issues.orphans.length}
            color={issues.orphans.length > 0 ? 'text-red-400' : 'text-gray-400'}
          />
          <MetricItem
            icon={Copy}
            label="중복"
            value={issues.duplicates.length}
            color={issues.duplicates.length > 0 ? 'text-yellow-400' : 'text-gray-400'}
          />
          <MetricItem
            icon={AlertTriangle}
            label="병목"
            value={issues.bottlenecks.length}
            color={issues.bottlenecks.length > 0 ? 'text-orange-400' : 'text-gray-400'}
          />
          <MetricItem
            icon={GitBranch}
            label="순환"
            value={issues.conflicts.length}
            color={issues.conflicts.length > 0 ? 'text-purple-400' : 'text-gray-400'}
          />

          <div className="w-px h-4 bg-gray-700" />

          <MetricItem
            icon={Cpu}
            label="AI 완료"
            value={`${metrics.completedAIs}/${aiResults.length || 6}`}
            color="text-purple-400"
          />
          {metrics.averageLatency > 0 && (
            <MetricItem
              icon={Clock}
              label="평균 응답"
              value={`${(metrics.averageLatency / 1000).toFixed(1)}s`}
              color="text-gray-400"
            />
          )}
        </div>

        {/* Right: Health Score */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Heart className={`w-4 h-4 ${healthColor}`} />
            <span className="text-xs text-gray-400">건강 점수</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full ${healthBgColor} transition-all duration-500`}
                style={{ width: `${issues.healthScore}%` }}
              />
            </div>
            <span className={`text-sm font-bold ${healthColor}`}>
              {issues.healthScore}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

// Helper component for metric items
interface MetricItemProps {
  icon: typeof FileCode;
  label: string;
  value: number | string;
  color: string;
}

const MetricItem = memo(function MetricItem({
  icon: Icon,
  label,
  value,
  color
}: MetricItemProps) {
  return (
    <div className="flex items-center gap-1.5" title={label}>
      <Icon className={`w-3.5 h-3.5 ${color}`} />
      <span className="text-xs text-gray-400">{label}:</span>
      <span className={`text-xs font-medium ${color}`}>{value}</span>
    </div>
  );
});
