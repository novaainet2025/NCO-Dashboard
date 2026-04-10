/**
 * Quality Indicator Component
 *
 * Displays comprehensive quality metrics including:
 * - Overall quality score
 * - Category-specific scores (performance, reliability, maintainability, security)
 * - Individual metrics with ratings
 * - Trend indicators
 * - Quality issues
 */

import { useState, useEffect, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { qualityStore } from '@/stores/quality-store';
import type { QualityRating, QualityCategory } from '@/types/quality-metrics';
import {
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Shield,
  Code,
  Server,
} from 'lucide-react';

interface QualityIndicatorProps {
  refreshInterval?: number;
  autoRefresh?: boolean;
  showTrends?: boolean;
  showIssues?: boolean;
  compact?: boolean;
  className?: string;
}

export function QualityIndicator({
  refreshInterval = 30000,
  autoRefresh = true,
  showTrends = true,
  showIssues = true,
  compact = false,
  className = '',
}: QualityIndicatorProps) {
  const [state, setState] = useState(qualityStore.getState());
  const [isExpanded, setIsExpanded] = useState(!compact);

  useEffect(() => {
    const unsubscribe = qualityStore.subscribe(setState);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      qualityStore.simulateUpdates();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval]);

  const getRatingColor = (rating: QualityRating): string => {
    switch (rating) {
      case 'excellent':
        return 'text-green-500';
      case 'good':
        return 'text-blue-500';
      case 'fair':
        return 'text-yellow-500';
      case 'poor':
        return 'text-red-500';
    }
  };

  const getRatingBgClass = (rating: QualityRating): string => {
    switch (rating) {
      case 'excellent':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'good':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'fair':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'poor':
        return 'bg-red-500/10 text-red-500 border-red-500/20';
    }
  };

  const getCategoryIcon = (category: QualityCategory) => {
    const iconClass = 'h-5 w-5';
    switch (category) {
      case 'performance':
        return <Zap className={iconClass} />;
      case 'reliability':
        return <Server className={iconClass} />;
      case 'maintainability':
        return <Code className={iconClass} />;
      case 'security':
        return <Shield className={iconClass} />;
    }
  };

  const getTrendIcon = (trend: number) => {
    if (trend > 0) return <TrendingUp className="h-4 w-4 text-green-500" />;
    if (trend < 0) return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-gray-400" />;
  };

  const formatTrend = (trend: number): string => {
    if (trend === 0) return '0%';
    return trend > 0 ? `+${trend}%` : `${trend}%`;
  };

  const unresolvedIssues = useMemo(
    () => state.data?.issues.filter((issue) => !issue.resolved) || [],
    [state.data?.issues]
  );

  const criticalIssues = useMemo(
    () => unresolvedIssues.filter((issue) => issue.severity === 'critical'),
    [unresolvedIssues]
  );

  if (!state.data) {
    return (
      <Card className={`p-4 ${className}`}>
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          Loading quality metrics...
        </div>
      </Card>
    );
  }

  const { score, metrics, trends, issues } = state.data;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Compact Summary */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Activity className="h-6 w-6 text-primary" />
              {criticalIssues.length > 0 && (
                <div className="absolute -top-1 -right-1 h-3 w-3 bg-red-500 rounded-full border-2 border-white" />
              )}
            </div>
            <div>
              <h3 className="font-semibold">Quality Score</h3>
              <p className="text-sm text-muted-foreground">
                Overall system quality metrics
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className={`text-3xl font-bold ${getRatingColor(score.overallRating)}`}>
                {score.overall}
              </div>
              <div className="text-xs text-muted-foreground capitalize">
                {score.overallRating}
              </div>
            </div>
            {!compact && (
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="px-4 py-2 text-sm bg-primary/10 hover:bg-primary/20 rounded-md transition-colors"
              >
                {isExpanded ? 'Hide Details' : 'Show Details'}
              </button>
            )}
          </div>
        </div>

        {/* Quick Category Scores */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
          {Object.entries(score.categories).map(([category, value]) => (
            <div
              key={category}
              className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 hover:bg-muted/70 transition-colors"
            >
              {getCategoryIcon(category as QualityCategory)}
              <div className="flex-1">
                <div className="text-xs text-muted-foreground capitalize">{category}</div>
                <div className="text-lg font-bold">{value.toFixed(1)}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Trends (if enabled and not compact) */}
        {showTrends && !compact && (
          <div className="flex items-center gap-4 mt-4 pt-4 border-t">
            <div className="text-sm text-muted-foreground">Trends:</div>
            <div className="flex items-center gap-2">
              {getTrendIcon(trends.lastHour)}
              <span className="text-sm">1h: {formatTrend(trends.lastHour)}</span>
            </div>
            <div className="flex items-center gap-2">
              {getTrendIcon(trends.lastDay)}
              <span className="text-sm">24h: {formatTrend(trends.lastDay)}</span>
            </div>
            <div className="flex items-center gap-2">
              {getTrendIcon(trends.lastWeek)}
              <span className="text-sm">7d: {formatTrend(trends.lastWeek)}</span>
            </div>
          </div>
        )}

        {/* Critical Issues Alert */}
        {showIssues && criticalIssues.length > 0 && (
          <div className="flex items-center gap-2 p-3 mt-4 rounded-lg bg-red-500/10 border border-red-500/20">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            <div className="flex-1">
              <div className="font-medium text-red-500">
                {criticalIssues.length} Critical Issue{criticalIssues.length !== 1 ? 's' : ''}
              </div>
              <div className="text-sm text-muted-foreground">
                Requires immediate attention
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Detailed Metrics */}
      {isExpanded && (
        <>
          {/* Individual Metrics */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Quality Metrics</h3>
              <span className="text-sm text-muted-foreground">({metrics.length} tracked)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {metrics.map((metric) => (
                <div
                  key={metric.name}
                  className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{metric.name}</span>
                      <Badge className={`text-xs border ${getRatingBgClass(metric.rating)}`}>
                        {metric.rating}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {metric.description}
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <div className={`text-xl font-bold ${getRatingColor(metric.rating)}`}>
                      {metric.value}
                      {metric.name.includes('Rate') || metric.name.includes('%') || metric.name.includes('Coverage') || metric.name.includes('Uptime') || metric.name.includes('Score') ? '%' : ''}
                      {metric.name.includes('Time') ? 's' : ''}
                    </div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {metric.category}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Quality Issues */}
          {showIssues && unresolvedIssues.length > 0 && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Active Issues</h3>
                <span className="text-sm text-muted-foreground">
                  ({unresolvedIssues.length} unresolved)
                </span>
              </div>
              <div className="space-y-2">
                {unresolvedIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border ${
                      issue.severity === 'critical'
                        ? 'bg-red-500/10 border-red-500/20'
                        : issue.severity === 'high'
                        ? 'bg-orange-500/10 border-orange-500/20'
                        : issue.severity === 'medium'
                        ? 'bg-yellow-500/10 border-yellow-500/20'
                        : 'bg-blue-500/10 border-blue-500/20'
                    }`}
                  >
                    <AlertTriangle
                      className={`h-5 w-5 flex-shrink-0 ${
                        issue.severity === 'critical'
                          ? 'text-red-500'
                          : issue.severity === 'high'
                          ? 'text-orange-500'
                          : issue.severity === 'medium'
                          ? 'text-yellow-500'
                          : 'text-blue-500'
                      }`}
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{issue.message}</span>
                        <Badge
                          className={`text-xs border ${
                            issue.severity === 'critical'
                              ? 'bg-red-500/20 text-red-500 border-red-500/30'
                              : issue.severity === 'high'
                              ? 'bg-orange-500/20 text-orange-500 border-orange-500/30'
                              : issue.severity === 'medium'
                              ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30'
                              : 'bg-blue-500/20 text-blue-500 border-blue-500/30'
                          }`}
                        >
                          {issue.severity}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground mt-1 capitalize">
                        {issue.category} • {new Date(issue.timestamp).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={() => qualityStore.resolveIssue(issue.id)}
                      className="px-3 py-1 text-sm bg-primary/10 hover:bg-primary/20 rounded transition-colors flex items-center gap-1"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Resolve
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
