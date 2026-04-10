/**
 * Daemon Status Test Component
 *
 * Demonstrates real-time daemon status monitoring
 * - WebSocket connection status
 * - Auto-reconnect behavior
 * - Daemon status updates every 5 seconds
 */

import React from 'react';
import { useDaemonStatus } from '@/hooks/useDaemonStatus';
import DaemonStatusIndicator from '@/components/DaemonStatusIndicator';
import { RefreshCw, Wifi, WifiOff, AlertCircle } from 'lucide-react';

export default function DaemonStatusTest() {
  const { daemons, isConnected, isConnecting, error, lastUpdate, reconnect } = useDaemonStatus();

  const formatTimestamp = (timestamp: number | null) => {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleTimeString();
  };

  const formatAge = (timestamp: number | null) => {
    if (!timestamp) return 'N/A';
    const ageMs = Date.now() - timestamp;
    const ageSeconds = Math.floor(ageMs / 1000);
    if (ageSeconds < 60) return `${ageSeconds}s ago`;
    return `${Math.floor(ageSeconds / 60)}m ago`;
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Daemon Status Monitor</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time status monitoring via WebSocket
          </p>
        </div>

        <button
          onClick={reconnect}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          Reconnect
        </button>
      </div>

      {/* Connection Status */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">WebSocket Connection</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Connection State */}
          <div className="flex flex-col gap-2">
            <div className="text-sm text-muted-foreground">Status</div>
            <div className="flex items-center gap-2">
              {isConnected ? (
                <>
                  <Wifi className="h-5 w-5 text-green-500" />
                  <span className="font-medium text-green-600 dark:text-green-400">Connected</span>
                </>
              ) : isConnecting ? (
                <>
                  <RefreshCw className="h-5 w-5 text-yellow-500 animate-spin" />
                  <span className="font-medium text-yellow-600 dark:text-yellow-400">Connecting...</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-5 w-5 text-red-500" />
                  <span className="font-medium text-red-600 dark:text-red-400">Disconnected</span>
                </>
              )}
            </div>
          </div>

          {/* Last Update */}
          <div className="flex flex-col gap-2">
            <div className="text-sm text-muted-foreground">Last Update</div>
            <div className="font-medium">
              {formatTimestamp(lastUpdate)}
              <div className="text-xs text-muted-foreground">
                {formatAge(lastUpdate)}
              </div>
            </div>
          </div>

          {/* Error State */}
          <div className="flex flex-col gap-2">
            <div className="text-sm text-muted-foreground">Error</div>
            {error ? (
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            ) : (
              <span className="text-sm text-green-600 dark:text-green-400">None</span>
            )}
          </div>
        </div>
      </div>

      {/* Daemon Status Grid */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Daemon Statuses</h2>

        {daemons.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <WifiOff className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No daemon data received yet...</p>
            <p className="text-sm mt-2">
              {isConnecting ? 'Connecting to WebSocket...' : 'WebSocket not connected'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {daemons.map((daemon) => (
              <div
                key={daemon.ai}
                className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-lg">{daemon.ai}</h3>
                  <DaemonStatusIndicator daemon={daemon} showDetails={false} />
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <span className="font-medium">{daemon.status}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">PID:</span>
                    <span className="font-mono">{daemon.pid || 'N/A'}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Queue:</span>
                    <span className="font-medium">{daemon.queueLength}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Heartbeat:</span>
                    <span className="text-xs">
                      {daemon.lastHeartbeat
                        ? formatAge(daemon.lastHeartbeat * 1000)
                        : 'Never'}
                    </span>
                  </div>

                  {daemon.rateLimited && daemon.rateLimitInfo && (
                    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex items-start gap-2 text-orange-600 dark:text-orange-400">
                        <AlertCircle className="h-4 w-4 mt-0.5" />
                        <div className="flex-1">
                          <div className="font-medium text-xs">Rate Limited</div>
                          <div className="text-xs opacity-80">
                            {daemon.rateLimitInfo.reason}
                          </div>
                          <div className="text-xs mt-1">
                            Reset in: {Math.ceil(daemon.rateLimitInfo.resetIn / 60)}m
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {daemon.error && (
                    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                      <div className="flex items-start gap-2 text-red-600 dark:text-red-400">
                        <AlertCircle className="h-4 w-4 mt-0.5" />
                        <div className="text-xs">{daemon.error}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Detailed Status Indicator */}
                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <DaemonStatusIndicator daemon={daemon} showDetails={true} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Technical Details */}
      <div className="mt-6 bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
        <h3 className="font-semibold text-sm mb-2">Technical Details</h3>
        <div className="text-xs text-muted-foreground space-y-1">
          <div>WebSocket URL: ws://{window.location.hostname}:{window.location.port || 3001}/ws/daemon-status</div>
          <div>Update Interval: 5 seconds</div>
          <div>Auto-Reconnect: Enabled (max 10 attempts)</div>
          <div>Reconnect Delay: 3 seconds</div>
          <div>Active Daemons: {daemons.filter(d => d.status === 'online').length} / {daemons.length}</div>
        </div>
      </div>
    </div>
  );
}
