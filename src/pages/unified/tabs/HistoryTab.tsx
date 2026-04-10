import { BookOpen, CheckCircle, Clock, Group, History, Lightbulb, Target, TrendingUp, XCircle } from 'lucide-react';

import React from 'react';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

interface HistoryStat {
  total_tasks: number;
  successful_tasks: number;
  failed_tasks: number;
  overall_success_rate: number;
  avg_duration_ms: number;
  distinct_task_types: number;
  distinct_ais: number;
  total_strategies: number;
  total_patterns: number;
  earliest_task: number;
  latest_task: number;
}

interface Task {
  task_id: string;
  task_desc: string;
  task_type: string;
  ai_name: string;
  status: string;
  duration_ms: number;
  error_message: string | null;
  timestamp: number;
  fingerprint: string;
}

interface SuccessRate {
  category: string;
  total_tasks: number;
  successful_tasks: number;
  success_rate: number;
  avg_success_duration: number | null;
  avg_failure_duration: number | null;
}

type TimeWindow = '1h' | '24h' | '7d' | '30d';
type GroupBy = 'task_type' | 'ai_name';

interface HistoryTabProps {
  stats: HistoryStat | null;
  recentTasks: Task[];
  successRates: SuccessRate[];
  timeWindow: TimeWindow;
  groupBy: GroupBy;
  onTimeWindowChange: (window: TimeWindow) => void;
  onGroupByChange: (groupBy: GroupBy) => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  stats,
  recentTasks,
  successRates,
  timeWindow,
  groupBy,
  onTimeWindowChange,
  onGroupByChange,
}) => {
  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const getAIColor = (ai: string) => {
    const normalized = normalizeAIName(ai);
    switch (normalized) {
      case 'gemini':
        return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20';
      case 'codex':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20';
      case 'ollama':
        return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20';
      case 'claude-code':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20';
      case 'cursor-agent':
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20';
      case 'copilot':
        return 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20';
    }
  };

  return (
    <div className="space-y-6">
      {/* Overall Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <BookOpen className="h-5 w-5 text-blue-500" />
              <span className="text-2xl font-bold">{stats.total_tasks}</span>
            </div>
            <div className="text-sm text-muted-foreground">Total Tasks Learned</div>
          </div>

          <div className="border rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <Target className="h-5 w-5 text-green-500" />
              <span className="text-2xl font-bold">{stats.overall_success_rate?.toFixed(1)}%</span>
            </div>
            <div className="text-sm text-muted-foreground">Overall Success Rate</div>
          </div>

          <div className="border rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <Lightbulb className="h-5 w-5 text-yellow-500" />
              <span className="text-2xl font-bold">{stats.total_strategies}</span>
            </div>
            <div className="text-sm text-muted-foreground">Learned Strategies</div>
          </div>

          <div className="border rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <TrendingUp className="h-5 w-5 text-purple-500" />
              <span className="text-2xl font-bold">{stats.distinct_task_types}</span>
            </div>
            <div className="text-sm text-muted-foreground">Task Types Analyzed</div>
          </div>
        </div>
      )}

      {/* Success Rate Analysis */}
      <div className="border rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Success Rate Analysis
          </h3>

          <div className="flex gap-2">
            {/* Group By Selector */}
            <select
              value={groupBy}
              onChange={(e) => onGroupByChange(e.target.value as GroupBy)}
              className="px-3 py-2 border rounded-md text-sm bg-background"
            >
              <option value="task_type">By Task Type</option>
              <option value="ai_name">By AI</option>
            </select>

            {/* Time Window Selector */}
            <div className="flex gap-1">
              {(['1h', '24h', '7d', '30d'] as TimeWindow[]).map((window) => (
                <button
                  key={window}
                  onClick={() => onTimeWindowChange(window)}
                  className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    timeWindow === window
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted/80'
                  }`}
                >
                  {window.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {successRates.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No data available for the selected time window
          </div>
        ) : (
          <div className="space-y-3">
            {successRates.map((rate, idx) => (
              <div
                key={idx}
                className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors"
              >
                {/* Category */}
                <div className="flex-1">
                  <div className="font-medium capitalize">
                    {rate.category ? rate.category.replace(/_/g, ' ') : 'unknown'}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {rate.total_tasks} tasks • {rate.successful_tasks} successful
                  </div>
                </div>

                {/* Success Rate Bar */}
                <div className="flex-1">
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full transition-all ${
                        rate.success_rate >= 90 ? 'bg-green-500' :
                        rate.success_rate >= 70 ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`}
                      style={{ width: `${rate.success_rate}%` }}
                    />
                  </div>
                </div>

                {/* Success Rate Number */}
                <div className="w-20 text-right">
                  <span className="text-lg font-bold">{rate.success_rate.toFixed(1)}%</span>
                </div>

                {/* Avg Duration */}
                {rate.avg_success_duration !== null && (
                  <div className="w-24 text-right text-sm text-muted-foreground">
                    {formatTime(rate.avg_success_duration)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Tasks */}
      <div className="border rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Recent Task History
        </h3>

        {recentTasks.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No task history available
          </div>
        ) : (
          <div className="space-y-2">
            {recentTasks.map((task, idx) => (
              <div
                key={`${task.task_id}-${idx}`}
                className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors text-sm"
              >
                {/* Status Icon */}
                <div>
                  {task.status === 'success' ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                </div>

                {/* Time */}
                <div className="w-36 text-muted-foreground font-mono text-xs">
                  {formatDate(task.timestamp)}
                </div>

                {/* AI Name */}
                <span className={`px-2 py-1 rounded text-xs font-semibold uppercase ${getAIColor(task.ai_name)}`}>
                  {getAIDisplayName(task.ai_name)}
                </span>

                {/* Task Type */}
                <span className="px-2 py-1 rounded text-xs bg-muted">
                  {task.task_type ? task.task_type.replace(/_/g, ' ') : 'unknown'}
                </span>

                {/* Task Description */}
                <div className="flex-1 truncate">
                  {task.task_desc}
                </div>

                {/* Duration */}
                <div className="text-muted-foreground font-mono">
                  {formatTime(task.duration_ms)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
