import React, { useCallback } from 'react';
import { useLeaderboard } from '@/lib/hooks';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Trophy, Medal, Award, Star } from 'lucide-react';
import type { AIPerformance } from '@/types/api';

// T6.1: Optimize with React.memo and useMemo for expensive operations
export const AILeaderboard = React.memo(function AILeaderboard() {
  const { data: leaderboard, isLoading } = useLeaderboard();

  // T6.1: Memoize utility functions to prevent recreation on every render
  const getRankColor = useCallback((rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20';
      case 2:
        return 'bg-muted text-muted-foreground border-border';
      case 3:
        return 'bg-orange-600/10 text-orange-700 dark:text-orange-400 border-orange-600/20';
      default:
        return 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20';
    }
  }, []);

  const getScoreColor = useCallback((score: number) => {
    if (score >= 80) return 'text-green-600 dark:text-green-400';
    if (score >= 60) return 'text-blue-600 dark:text-blue-400';
    if (score >= 40) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  }, []);

  const formatAIName = useCallback((name: string) => {
    return name
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }, []);

  const getRankIcon = useCallback((rank: number) => {
    const iconClass = "w-8 h-8";
    switch (rank) {
      case 1:
        return <Trophy className={`${iconClass} text-yellow-600 dark:text-yellow-400`} />;
      case 2:
        return <Medal className={`${iconClass} text-muted-foreground`} />;
      case 3:
        return <Award className={`${iconClass} text-orange-600 dark:text-orange-400`} />;
      default:
        return <Star className={`${iconClass} text-blue-600 dark:text-blue-400`} />;
    }
  }, []);

  const getRankBadgeContent = useCallback((rank: number) => {
    return (
      <div className="flex items-center justify-center gap-2">
        {getRankIcon(rank)}
      </div>
    );
  }, [getRankIcon]);

  if (isLoading) {
    return (
      <div className="bg-card rounded-lg border p-6">
        <div className="mb-4">
          <h3 className="text-xl font-semibold">AI Performance Leaderboard</h3>
          <p className="text-sm text-muted-foreground">
            Real-time AI ranking based on performance metrics
          </p>
        </div>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      </div>
    );
  }

  if (!leaderboard || leaderboard.length === 0) {
    return (
      <div className="bg-card rounded-lg border p-6">
        <div className="mb-4">
          <h3 className="text-xl font-semibold">AI Performance Leaderboard</h3>
          <p className="text-sm text-muted-foreground">
            Real-time AI ranking based on performance metrics
          </p>
        </div>
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <div className="text-center">
            <p className="text-lg mb-2">No performance data available</p>
            <p className="text-sm">Complete some tasks to see the leaderboard</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg border p-6">
      <div className="mb-6">
        <h3 className="text-xl font-semibold">AI Performance Leaderboard</h3>
        <p className="text-sm text-muted-foreground">
          Real-time AI ranking based on performance metrics
        </p>
      </div>
      <div className="space-y-4">
        {leaderboard.map((ai: AIPerformance) => (
          <div
            key={ai.ai_name}
            className="flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
          >
            {/* Rank */}
            <div className="flex-shrink-0">
              <div className={`px-4 py-2 rounded-lg border ${getRankColor(ai.rank || 0)}`}>
                {getRankBadgeContent(ai.rank || 0)}
              </div>
            </div>

            {/* AI Name & Stats */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-lg font-semibold text-foreground">{formatAIName(ai.ai_name)}</h3>
                <span className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded">
                  Rank #{ai.rank}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                {/* Performance Score */}
                <div>
                  <p className="text-muted-foreground text-xs mb-1">Performance Score</p>
                  <p className={`font-bold text-lg ${getScoreColor(ai.performance_score)}`}>
                    {ai.performance_score.toFixed(1)}/100
                  </p>
                </div>

                {/* Success Rate */}
                <div>
                  <p className="text-muted-foreground text-xs mb-1">Success Rate</p>
                  <p className="font-semibold text-green-600 dark:text-green-400">
                    {ai.metrics?.successRate?.display || `${ai.success_rate}%`}
                  </p>
                </div>

                {/* Avg Response Time */}
                <div>
                  <p className="text-muted-foreground text-xs mb-1">Avg Response</p>
                  <p className="font-semibold text-blue-600 dark:text-blue-400">
                    {ai.metrics?.responseTime?.display || `${(ai.avg_duration_ms / 1000).toFixed(1)}s`}
                  </p>
                </div>

                {/* Total Tasks */}
                <div>
                  <p className="text-muted-foreground text-xs mb-1">Total Tasks</p>
                  <p className="font-semibold text-foreground">
                    <span className="text-green-600 dark:text-green-400">
                      {ai.completed_tasks}
                    </span>
                    <span className="text-muted-foreground mx-1">/</span>
                    <span className="text-foreground">{ai.total_tasks}</span>
                    {ai.failed_tasks > 0 && (
                      <>
                        <span className="text-muted-foreground mx-1">·</span>
                        <span className="text-red-600 dark:text-red-400">
                          {ai.failed_tasks} failed
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Score Badge */}
            <div className="flex-shrink-0 hidden sm:block">
              <div className="text-center">
                <div className={`text-3xl font-bold ${getScoreColor(ai.performance_score)}`}>
                  {Math.round(ai.performance_score)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">Score</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-6 pt-4 border-t">
        <p className="text-xs text-muted-foreground mb-2">Performance Score Formula:</p>
        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Success Rate × 40% + Speed Score × 30% + Stability × 20% + Activity × 10%</p>
          <p>
            • Updated every 5 minutes by background monitor (
            <code className="text-xs bg-muted px-1 py-0.5 rounded">
              start-performance-monitor.sh
            </code>
            )
          </p>
        </div>
      </div>
    </div>
  );
});
