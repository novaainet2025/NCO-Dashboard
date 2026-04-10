import { Activity, Brain, Clock, Database, Zap } from 'lucide-react';

import React from 'react';

interface KnowledgeEntry {
  key: string;
  type: 'decision' | 'pattern' | 'failure' | 'ai_performance';
  timestamp: number;
  data: any;
}

interface MetricEntry {
  ai_name: string;
  total_tasks: number;
  successful_tasks: number;
  avg_response_time_ms: number;
  success_rate_percent: number;
}

interface EvolutionTabProps {
  knowledgeEntries: KnowledgeEntry[];
  metrics: MetricEntry[];
  autoExecutorStatus: 'running' | 'stopped' | 'unknown';
}

export const EvolutionTab: React.FC<EvolutionTabProps> = ({
  knowledgeEntries,
  metrics,
  autoExecutorStatus,
}) => {
  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'decision':
        return <Brain className="h-4 w-4" />;
      case 'pattern':
        return <Activity className="h-4 w-4" />;
      case 'failure':
        return <Zap className="h-4 w-4" />;
      case 'ai_performance':
        return <Activity className="h-4 w-4" />;
      default:
        return <Database className="h-4 w-4" />;
    }
  };

  const getTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'decision':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'pattern':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      case 'failure':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'ai_performance':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Knowledge Base */}
      <div className="bg-card rounded-lg border">
        <div className="p-6">
          <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Database className="h-5 w-5" />
            Knowledge Entries
          </h3>
          {knowledgeEntries.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No knowledge entries found</p>
          ) : (
            <div className="space-y-3">
              {knowledgeEntries.slice(0, 20).map((entry, index) => (
                <div
                  key={`${entry.key}-${index}`}
                  className="border border-border rounded-lg p-4 hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {getTypeIcon(entry.type)}
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getTypeBadgeColor(entry.type)}`}>
                        {entry.type}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatTimestamp(entry.timestamp)}
                    </div>
                  </div>
                  <div className="text-sm">
                    <p className="font-mono text-xs text-muted-foreground mb-2">{entry.key}</p>
                    <pre className="bg-muted p-2 rounded text-xs overflow-x-auto">
                      {JSON.stringify(entry.data, null, 2)}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="bg-card rounded-lg border">
        <div className="p-6">
          <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5" />
            AI Performance Metrics
          </h3>
          {metrics.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No metrics available</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 font-medium">AI Name</th>
                    <th className="text-right py-3 px-4 font-medium">Total Tasks</th>
                    <th className="text-right py-3 px-4 font-medium">Success Rate</th>
                    <th className="text-right py-3 px-4 font-medium">Avg Response Time</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((metric, index) => (
                    <tr key={`${metric.ai_name}-${index}`} className="border-b border-border hover:bg-accent/50">
                      <td className="py-3 px-4 font-medium">{metric.ai_name}</td>
                      <td className="py-3 px-4 text-right">{metric.total_tasks}</td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            metric.success_rate_percent >= 90
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                              : metric.success_rate_percent >= 70
                              ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
                              : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                          }`}
                        >
                          {metric.success_rate_percent.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">
                        {metric.avg_response_time_ms.toFixed(0)}ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Auto-Executor Status */}
      <div className="bg-card rounded-lg border">
        <div className="p-6">
          <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Auto-Executor Status
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <p className="font-medium">Status</p>
                <p className="text-sm text-muted-foreground">Current daemon status</p>
              </div>
              <div>
                {autoExecutorStatus === 'running' ? (
                  <span className="flex items-center gap-2 text-green-600 dark:text-green-400 font-medium">
                    Running
                  </span>
                ) : autoExecutorStatus === 'stopped' ? (
                  <span className="flex items-center gap-2 text-red-600 dark:text-red-400 font-medium">
                    Stopped
                  </span>
                ) : (
                  <span className="text-gray-600 dark:text-gray-400">Unknown</span>
                )}
              </div>
            </div>

            <div className="p-4 bg-muted rounded-lg">
              <p className="font-medium mb-2">About Auto-Executor</p>
              <p className="text-sm text-muted-foreground">
                The Auto-Executor daemon automatically detects pending Task Master tasks and delegates them to
                optimal AIs based on past performance and current workload.
              </p>
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                <li>• Polling interval: 10 seconds</li>
                <li>• Automatic AI selection based on metrics</li>
                <li>• Knowledge-based decision making</li>
                <li>• Self-healing capabilities</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
