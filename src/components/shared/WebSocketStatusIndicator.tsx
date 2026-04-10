import { Activity, AlertCircle, Clock, Info, RefreshCw, TrendingUp, Wifi, WifiOff } from 'lucide-react';

/**
 * WebSocket Status Indicator Component
 *
 * Displays real-time WebSocket connection status with detailed metrics
 * and reconnection controls.
 *
 * @module components/shared/WebSocketStatusIndicator
 */

import { useState } from 'react';
import {
  useWebSocketStatus,
  formatConnectionDuration,
  formatLastActivity,
} from '@/hooks/useWebSocketStatus';

export interface WebSocketStatusIndicatorProps {
  /** Show detailed metrics */
  showDetails?: boolean;

  /** Compact mode (icon only) */
  compact?: boolean;

  /** Allow manual reconnect */
  allowReconnect?: boolean;

  /** Additional CSS classes */
  className?: string;
}

/**
 * WebSocket Status Indicator
 *
 * Features:
 * - Real-time connection status
 * - Color-coded status indicator
 * - Reconnection progress
 * - Detailed metrics panel
 * - Manual reconnect control
 */
export function WebSocketStatusIndicator({
  showDetails = false,
  compact = false,
  allowReconnect = true,
  className = '',
}: WebSocketStatusIndicatorProps) {
  const [status, { forceReconnect }] = useWebSocketStatus();
  const [showMetrics, setShowMetrics] = useState(false);

  // Status icon
  const StatusIcon = getStatusIcon(status.state, status.isOnline);

  // Status color classes
  const colorClasses = getColorClasses(status.statusColor);

  // Compact mode: icon only
  if (compact) {
    return (
      <div className={`relative ${className}`}>
        <button
          onClick={() => setShowMetrics(!showMetrics)}
          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          title={status.statusText}
        >
          <StatusIcon className={`h-4 w-4 ${colorClasses.text}`} />
        </button>

        {showMetrics && (
          <div className="absolute top-full right-0 mt-2 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 p-4 z-50">
            <MetricsPanel status={status} onReconnect={allowReconnect ? forceReconnect : undefined} />
          </div>
        )}
      </div>
    );
  }

  // Full mode
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Status indicator */}
      <div className="flex items-center gap-2">
        <StatusIcon className={`h-4 w-4 ${colorClasses.text}`} />
        <span className={`text-sm font-medium ${colorClasses.text}`}>
          {status.statusText}
        </span>

        {/* Reconnecting progress */}
        {status.state === 'reconnecting' && status.nextReconnectIn && (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            ({status.reconnectAttempts}/{status.maxReconnectAttempts} - retry in {status.nextReconnectIn}s)
          </span>
        )}

        {/* Queued messages indicator */}
        {status.queuedMessages > 0 && (
          <span className="text-xs bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300 px-2 py-0.5 rounded">
            {status.queuedMessages} queued
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Show details button */}
        {showDetails && (
          <button
            onClick={() => setShowMetrics(!showMetrics)}
            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Show metrics"
          >
            <Info className="h-4 w-4 text-gray-500 dark:text-gray-400" />
          </button>
        )}

        {/* Reconnect button */}
        {allowReconnect && status.canReconnect && (
          <button
            onClick={forceReconnect}
            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title="Force reconnect"
          >
            <RefreshCw className="h-4 w-4 text-gray-500 dark:text-gray-400 hover:text-blue-500" />
          </button>
        )}
      </div>

      {/* Metrics panel */}
      {showMetrics && showDetails && (
        <div className="absolute top-full left-0 mt-2 w-96 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 p-4 z-50">
          <MetricsPanel status={status} onReconnect={allowReconnect ? forceReconnect : undefined} />
        </div>
      )}
    </div>
  );
}

/**
 * Detailed metrics panel
 */
function MetricsPanel({
  status,
  onReconnect,
}: {
  status: ReturnType<typeof useWebSocketStatus>[0];
  onReconnect?: () => void;
}) {
  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-700 pb-2">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100">
          WebSocket Status
        </h3>
        {onReconnect && status.canReconnect && (
          <button
            onClick={onReconnect}
            className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
          >
            <RefreshCw className="h-3 w-3" />
            Reconnect
          </button>
        )}
      </div>

      {/* Connection info */}
      <div className="space-y-2">
        <MetricRow
          icon={Activity}
          label="Status"
          value={status.statusText}
          color={status.statusColor}
        />

        <MetricRow
          icon={Wifi}
          label="Network"
          value={status.networkStatus === 'online' ? 'Online' : 'Offline'}
          color={status.networkStatus === 'online' ? 'green' : 'gray'}
        />

        {status.isConnected && (
          <>
            <MetricRow
              icon={Clock}
              label="Connected"
              value={formatConnectionDuration(status.connectionDuration)}
            />

            <MetricRow
              icon={Activity}
              label="Last Heartbeat"
              value={formatLastActivity(status.lastPong)}
            />
          </>
        )}
      </div>

      {/* Reconnection stats */}
      {status.totalReconnects > 0 && (
        <div className="border-t border-gray-200 dark:border-gray-700 pt-2 space-y-2">
          <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
            Reconnection Stats
          </h4>

          <MetricRow
            icon={TrendingUp}
            label="Total Reconnects"
            value={status.totalReconnects.toString()}
          />

          {status.state === 'reconnecting' && (
            <MetricRow
              icon={RefreshCw}
              label="Current Attempt"
              value={`${status.reconnectAttempts}/${status.maxReconnectAttempts}`}
            />
          )}

          {status.lastSuccessfulConnection > 0 && (
            <MetricRow
              icon={Clock}
              label="Last Success"
              value={formatLastActivity(status.lastSuccessfulConnection)}
            />
          )}
        </div>
      )}

      {/* Queued messages */}
      {status.queuedMessages > 0 && (
        <div className="border-t border-gray-200 dark:border-gray-700 pt-2">
          <MetricRow
            icon={AlertCircle}
            label="Queued Messages"
            value={status.queuedMessages.toString()}
            color="yellow"
          />
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Messages will be sent when connection is restored
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Metric row component
 */
function MetricRow({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color?: 'green' | 'yellow' | 'red' | 'gray';
}) {
  const colorClasses = color ? getColorClasses(color) : { text: 'text-gray-900 dark:text-gray-100' };

  return (
    <div className="flex items-center justify-between text-sm">
      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
        <Icon className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
      <span className={`font-medium ${colorClasses.text}`}>
        {value}
      </span>
    </div>
  );
}

/**
 * Get status icon based on connection state
 */
function getStatusIcon(
  state: string,
  isOnline: boolean
): React.ComponentType<{ className?: string }> {
  if (!isOnline) return WifiOff;

  switch (state) {
    case 'connected':
      return Wifi;
    case 'connecting':
    case 'reconnecting':
      return RefreshCw;
    case 'failed':
      return AlertCircle;
    case 'disconnected':
    default:
      return WifiOff;
  }
}

/**
 * Get color classes for status
 */
function getColorClasses(color: 'green' | 'yellow' | 'red' | 'gray') {
  const classes = {
    green: {
      text: 'text-green-600 dark:text-green-400',
      bg: 'bg-green-100 dark:bg-green-900',
      border: 'border-green-300 dark:border-green-700',
    },
    yellow: {
      text: 'text-yellow-600 dark:text-yellow-400',
      bg: 'bg-yellow-100 dark:bg-yellow-900',
      border: 'border-yellow-300 dark:border-yellow-700',
    },
    red: {
      text: 'text-red-600 dark:text-red-400',
      bg: 'bg-red-100 dark:bg-red-900',
      border: 'border-red-300 dark:border-red-700',
    },
    gray: {
      text: 'text-gray-600 dark:text-gray-400',
      bg: 'bg-gray-100 dark:bg-gray-900',
      border: 'border-gray-300 dark:border-gray-700',
    },
  };

  return classes[color];
}
