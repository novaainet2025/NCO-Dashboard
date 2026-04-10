import { useEffect, useState } from 'react';
import { Activity, Clock, TrendingUp, Zap } from 'lucide-react';
import type { RoutingStats } from '@/types/task-routing';
import type { AIName } from '../../types/app';
import { getAIDisplayName, getAIDataValue } from '@/lib/utils';

interface RoutingStatsProps {
  workspaceId?: string;
  refreshInterval?: number;
}

// AI 색상 매핑
const AI_COLORS: Record<AIName, string> = {
  gemini: 'bg-blue-500',
  'gemini-api': 'bg-blue-400',
  codex: 'bg-green-500',
  ollama: 'bg-yellow-500',
  'claude-code': 'bg-orange-500',
  'cursor-agent': 'bg-cyan-500',
  copilot: 'bg-indigo-500',
  aider: 'bg-violet-500',
  'message-monitor': 'bg-pink-500',
  'task-master': '#9333ea',
  opencode: 'bg-purple-500',
};

export function RoutingStats({ workspaceId = 'nco', refreshInterval = 5000 }: RoutingStatsProps) {
  const [stats, setStats] = useState<RoutingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      const response = await fetch(`/api/tasks/route/stats?workspace_id=${workspaceId}`);

      if (!response.ok) {
        throw new Error('통계 조회 실패');
      }

      const data: RoutingStats = await response.json();
      setStats(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, refreshInterval);
    return () => clearInterval(interval);
  }, [workspaceId, refreshInterval]);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center p-6">
        <div className="text-center">
          <Clock className="h-8 w-8 animate-spin mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">통계 로딩 중...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      </div>
    );
  }

  if (!stats) return null;

    // 8개 AI Provider
    const aiNames: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];
  const workloads = aiNames.map((ai) =>
    getAIDataValue<number>(stats.ai_workloads as unknown as Record<string, number>, ai) ?? 0
  );
  const maxWorkload = Math.max(...workloads, 1);

  return (
    <div className="bg-card border rounded-lg">
      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Activity className="h-6 w-6 text-primary" />
            <h3 className="text-xl font-semibold">라우팅 통계</h3>
          </div>
          <div className="text-sm text-muted-foreground">
            Workspace: <span className="font-medium">{stats.workspace_id}</span>
          </div>
        </div>
      </div>

      {/* Total Queued Tasks */}
      <div className="p-6 border-b bg-muted/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm font-medium">총 대기 작업</span>
          </div>
          <span className="text-2xl font-bold">{stats.total_queued_tasks}</span>
        </div>
      </div>

      {/* AI Workloads */}
      <div className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <Zap className="h-5 w-5 text-muted-foreground" />
          <h4 className="font-semibold">AI 작업량 분포</h4>
        </div>

        <div className="space-y-4">
          {aiNames.map((ai, index) => {
            const workload = workloads[index];
            const percentage = maxWorkload > 0 ? (workload / maxWorkload) * 100 : 0;

            return (
              <div key={ai}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${(AI_COLORS[ai] || 'bg-gray-500')}`} />
                    <span className="text-sm font-medium uppercase">{getAIDisplayName(ai)}</span>
                  </div>
                  <span className="text-sm font-bold">{workload}개</span>
                </div>
                <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full ${(AI_COLORS[ai] || 'bg-gray-500')} transition-all`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI Performance Scores */}
      <div className="p-6 border-t">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="h-5 w-5 text-muted-foreground" />
          <h4 className="font-semibold">AI 성능 점수</h4>
        </div>

        <div className="grid grid-cols-5 gap-4">
          {aiNames.map(ai => {
            const performance =
              getAIDataValue<number>(stats.ai_performance as unknown as Record<string, number>, ai) ?? 0;
            const scoreColor = performance >= 80 ? 'text-green-600 dark:text-green-400'
              : performance >= 60 ? 'text-yellow-600 dark:text-yellow-400'
              : 'text-red-600 dark:text-red-400';

            return (
              <div key={ai} className="text-center p-3 border rounded-lg bg-muted/30">
                <div className="text-xs font-medium text-muted-foreground uppercase mb-1">
                  {getAIDisplayName(ai)}
                </div>
                <div className={`text-2xl font-bold ${scoreColor}`}>
                  {performance.toFixed(1)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  / 100
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto Refresh Indicator */}
      <div className="px-6 py-3 border-t bg-muted/50">
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span>자동 새로고침 ({refreshInterval / 1000}초마다)</span>
        </div>
      </div>
    </div>
  );
}
