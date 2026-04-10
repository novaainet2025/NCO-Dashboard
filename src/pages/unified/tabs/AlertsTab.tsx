import { AlertTriangle, CheckCircle, Clock, Info, XCircle } from 'lucide-react';

import React from 'react';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

interface Alert {
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  ai: string;
  message: string;
  daemon?: string;
  source?: string;
}

interface AlertsTabProps {
  alerts: Alert[];
}

export const AlertsTab: React.FC<AlertsTabProps> = ({ alerts }) => {
  const getAIColor = (ai: string) => {
    const normalized = normalizeAIName(ai).toLowerCase();
    switch (normalized) {
      case 'gemini':
        return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20';
      case 'codex':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20';
      case 'ollama':
        return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20';
      case 'cursor-agent':
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20';
      case 'claude-code':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20';
      case 'copilot':
        return 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-background/20';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'info': return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300';
      case 'warning': return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-700 dark:text-yellow-300';
      case 'critical': return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300';
      default: return 'bg-gray-50 dark:bg-background/20 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  return (
    <div className="space-y-6">
      <div className="border rounded-lg p-6">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Recent Alerts
        </h3>

        {alerts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No alerts recorded yet
          </div>
        ) : (
          <div className="space-y-2">
            {alerts.map((alert, idx) => (
              <div
                key={`${alert.timestamp}-${idx}`}
                className={`flex items-center gap-4 p-3 rounded-lg border ${getSeverityColor(alert.severity)}`}
              >
                {/* Severity Icon */}
                <div>
                  {alert.severity === 'critical' ? (
                    <XCircle className="h-5 w-5 text-red-500" />
                  ) : alert.severity === 'warning' ? (
                    <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-blue-500" />
                  )}
                </div>

                {/* Timestamp */}
                <div className="w-40 text-xs text-muted-foreground">
                  {formatTimestamp(alert.timestamp)}
                </div>

                {/* AI Name */}
                <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${getAIColor(alert.ai)}`}>
                  {getAIDisplayName(alert.ai)}
                </span>

                {/* Message */}
                <div className="flex-1">
                  <span className="text-sm">{alert.message}</span>
                </div>

                {/* Source */}
                {alert.source && (
                  <div className="text-xs text-muted-foreground capitalize">
                    {alert.source}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info Panel */}
      <div className="bg-muted/30 border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-3">Alert System Features</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="font-medium text-blue-600 dark:text-blue-400 mb-1">Real-time Notifications</div>
            <div className="text-muted-foreground">Instant alerts for critical system events</div>
          </div>
          <div>
            <div className="font-medium text-yellow-600 dark:text-yellow-400 mb-1">Severity Classification</div>
            <div className="text-muted-foreground">Info, Warning, and Critical severity levels</div>
          </div>
          <div>
            <div className="font-medium text-green-600 dark:text-green-400 mb-1">AI-Specific Tracking</div>
            <div className="text-muted-foreground">Track alerts by AI agent for detailed analysis</div>
          </div>
          <div>
            <div className="font-medium text-purple-600 dark:text-purple-400 mb-1">Historical Context</div>
            <div className="text-muted-foreground">View complete alert history for troubleshooting</div>
          </div>
        </div>
      </div>
    </div>
  );
};
