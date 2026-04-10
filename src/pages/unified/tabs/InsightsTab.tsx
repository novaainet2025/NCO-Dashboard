import { Lightbulb } from 'lucide-react';

import React from 'react';

interface Strategy {
  strategy_id: number;
  task_type: string;
  strategy_description: string;
  success_rate: number;
  usage_count: number;
  last_used: number;
  created_at: number;
}

interface InsightsTabProps {
  strategies: Strategy[];
}

export const InsightsTab: React.FC<InsightsTabProps> = ({ strategies }) => {
  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* Learned Strategies */}
      <div className="border rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Lightbulb className="h-5 w-5" />
          Top Learned Strategies
        </h3>

        {strategies.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No strategies learned yet
          </div>
        ) : (
          <div className="space-y-3">
            {strategies.map((strategy) => (
              <div
                key={strategy.strategy_id}
                className="border rounded-lg p-4 hover:border-primary/50 transition-colors"
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold uppercase bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
                    {strategy.task_type ? strategy.task_type.replace(/_/g, ' ') : 'unknown'}
                  </span>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Used {strategy.usage_count}x</span>
                    <span className="font-mono font-semibold text-green-600 dark:text-green-400">
                      {strategy.success_rate.toFixed(1)}% success
                    </span>
                  </div>
                </div>

                {/* Strategy Description */}
                <div className="text-sm">
                  {strategy.strategy_description}
                </div>

                {/* Last Used */}
                <div className="mt-2 text-xs text-muted-foreground">
                  Last used: {formatDate(strategy.last_used)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Insights Summary */}
      <div className="bg-muted/30 border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-3">Learning System Features</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">Task Fingerprinting</div>
            <div className="text-muted-foreground">SHA256-based similarity detection for pattern recognition</div>
          </div>
          <div>
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">Success Rate Tracking</div>
            <div className="text-muted-foreground">Real-time analysis of AI performance by task type</div>
          </div>
          <div>
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">Strategy Learning</div>
            <div className="text-muted-foreground">Exponential moving average for adaptive recommendations</div>
          </div>
          <div>
            <div className="font-medium text-yellow-600 dark:text-yellow-400 mb-1">Knowledge Permanence</div>
            <div className="text-muted-foreground">SQLite + Redis dual storage for persistent learning</div>
          </div>
        </div>
      </div>
    </div>
  );
};
