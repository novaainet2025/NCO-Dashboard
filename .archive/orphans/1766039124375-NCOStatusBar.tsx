/**
 * NCOStatusBar Component (v2 - Centralized with AIProviderContext)
 *
 * Real-time status indicator for NCO system components:
 * - NCO Gateway (API server)
 * - WebSocket server
 * - AI Workers (only enabled providers from AIProviderContext)
 * - Rate Limit status for each AI
 *
 * Uses centralized daemon store and AIProviderContext for consistent state.
 * Respects AI provider enable/disable settings from Settings page.
 */

import { useState, useEffect, useMemo } from 'react';
import {
  Server, Wifi, WifiOff, Activity, AlertCircle, CheckCircle2, XCircle,
  RefreshCw, AlertTriangle, Clock, ArrowRightLeft
} from 'lucide-react';
import { useDaemonStore } from '@/hooks/useDaemonStore';
import { useRateLimits } from '@/plugins/rate-limits';
import { useAIProviders, AI_PROVIDER_EVENTS } from '@/context/AIProviderContext';
import { extractProviderId, formatDaemonDisplayName, getShortDisplayName } from '@/lib/daemon-utils';

interface NCOStatusBarProps {
  compact?: boolean;
  showDetails?: boolean;
}

export function NCOStatusBar({ compact = false, showDetails = false }: NCOStatusBarProps) {
  const {
    workspaces,
    loading,
    lastUpdate,
    gatewayStatus,
    websocketStatus,
    aiWorkers: allAiWorkers,
    rateLimitedWorkers: allRateLimitedWorkers,
    workerCounts: allWorkerCounts,
    refresh,
    checkRateLimits,
    formatDaemonName,
    getRetryTimeText,
  } = useDaemonStore();

  const { availableProviders, getProviderInfo } = useRateLimits();
  const { isProviderEnabled, enabledProviders } = useAIProviders();
  const [expanded, setExpanded] = useState(false);
  const [rateCheckLoading, setRateCheckLoading] = useState(false);
  const [, forceUpdate] = useState(0); // For re-render on provider changes

  // Uses centralized extractProviderId from @/lib/daemon-utils

  /**
   * Filter AI workers to only show enabled providers
   */
  const aiWorkers = useMemo(() => {
    return allAiWorkers.filter(worker => {
      const providerId = extractProviderId(worker.name);
      return isProviderEnabled(providerId);
    });
  }, [allAiWorkers, isProviderEnabled]);

  const rateLimitedWorkers = useMemo(() => {
    return aiWorkers.filter(w =>
      w.ai_status === 'rate_limited' || w.ai_status === 'token_limit' || w.throttled
    );
  }, [aiWorkers]);

  const workerCounts = useMemo(() => ({
    total: aiWorkers.length,
    running: aiWorkers.filter(w => w.running).length,
    rateLimited: rateLimitedWorkers.length,
  }), [aiWorkers, rateLimitedWorkers]);

  // Listen for AI provider changes and re-render
  useEffect(() => {
    const handleProviderUpdate = () => {
      forceUpdate(n => n + 1);
    };
    window.addEventListener(AI_PROVIDER_EVENTS.UPDATED, handleProviderUpdate);
    return () => window.removeEventListener(AI_PROVIDER_EVENTS.UPDATED, handleProviderUpdate);
  }, []);

  // Close expanded panel when clicking outside
  useEffect(() => {
    if (!expanded) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.nco-status-bar')) {
        setExpanded(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [expanded]);

  const handleRateLimitCheck = async () => {
    if (rateCheckLoading) return;
    setRateCheckLoading(true);
    try {
      await checkRateLimits();
    } finally {
      setRateCheckLoading(false);
    }
  };

  const getGatewayIcon = () => {
    switch (gatewayStatus) {
      case 'online':
        return <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-3.5 w-3.5 text-yellow-500" />;
      default:
        return <XCircle className="h-3.5 w-3.5 text-red-500" />;
    }
  };

  const getWsIcon = () => {
    switch (websocketStatus) {
      case 'connected':
        return <Wifi className="h-3.5 w-3.5 text-green-500" />;
      case 'connecting':
        return <Wifi className="h-3.5 w-3.5 text-yellow-500 animate-pulse" />;
      default:
        return <WifiOff className="h-3.5 w-3.5 text-red-500" />;
    }
  };

  const getWorkerStatusColor = () => {
    if (workerCounts.rateLimited > 0) return 'text-yellow-500';
    const ratio = workerCounts.total > 0 ? workerCounts.running / workerCounts.total : 0;
    if (ratio >= 0.8) return 'text-green-500';
    if (ratio >= 0.5) return 'text-yellow-500';
    return 'text-red-500';
  };

  /**
   * Get status color and icon for a worker
   */
  const getWorkerStatus = (worker: typeof aiWorkers[0]) => {
    const isRateLimited = worker.ai_status === 'rate_limited' || worker.throttled;
    const isTokenLimited = worker.ai_status === 'token_limit';
    const isError = worker.ai_status === 'error' || worker.ai_status === 'auth_error';

    if (isRateLimited || isTokenLimited) {
      return {
        color: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
        dotColor: 'bg-yellow-500',
        icon: <AlertTriangle className="h-3 w-3" />,
        status: isTokenLimited ? 'Token Limit' : 'Rate Limited',
      };
    }

    if (isError) {
      return {
        color: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
        dotColor: 'bg-red-500',
        icon: <XCircle className="h-3 w-3" />,
        status: 'Error',
      };
    }

    if (worker.running) {
      return {
        color: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
        dotColor: 'bg-green-500',
        icon: <CheckCircle2 className="h-3 w-3" />,
        status: 'Running',
      };
    }

    return {
      color: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
      dotColor: 'bg-red-500',
      icon: <XCircle className="h-3 w-3" />,
      status: 'Stopped',
    };
  };

  if (compact) {
    return (
      <div className="relative nco-status-bar">
        <div
          className="flex items-center gap-2 px-2 py-1 bg-muted/50 rounded-full cursor-pointer hover:bg-muted transition-colors"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          title="NCO System Status - Click to expand"
        >
          {/* Gateway */}
          <div className="flex items-center gap-1" title={`Gateway: ${gatewayStatus}`}>
            <Server className="h-3 w-3" />
            {getGatewayIcon()}
          </div>

          {/* WebSocket */}
          <div className="flex items-center gap-1" title={`WebSocket: ${websocketStatus}`}>
            {getWsIcon()}
          </div>

          {/* Workers */}
          <div
            className={`flex items-center gap-1 ${getWorkerStatusColor()}`}
            title={`Workers: ${workerCounts.running}/${workerCounts.total}${workerCounts.rateLimited > 0 ? ` (${workerCounts.rateLimited} rate limited)` : ''}`}
          >
            <Activity className="h-3 w-3" />
            <span className="text-xs font-medium">{workerCounts.running}/{workerCounts.total}</span>
            {workerCounts.rateLimited > 0 && (
              <AlertTriangle className="h-3 w-3 text-yellow-500" />
            )}
          </div>

          {loading && <RefreshCw className="h-3 w-3 animate-spin text-muted-foreground" />}
        </div>

        {/* Expanded details popover */}
        {expanded && (
          <div
            className="absolute top-full left-0 mt-2 p-3 bg-popover border border-border rounded-lg shadow-lg z-50 min-w-[360px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold">NCO System Status</div>
              <button
                onClick={handleRateLimitCheck}
                disabled={rateCheckLoading}
                className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
                title="Check rate limits"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${rateCheckLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* System Status */}
            <div className="space-y-1.5 mb-3">
              {/* Gateway Status */}
              <div className="flex items-center justify-between py-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Server className="h-3 w-3" />
                  Gateway (6200)
                </span>
                <span className={`text-xs font-medium ${gatewayStatus === 'online' ? 'text-green-500' : 'text-red-500'}`}>
                  {gatewayStatus}
                </span>
              </div>

              {/* WebSocket Status */}
              <div className="flex items-center justify-between py-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Wifi className="h-3 w-3" />
                  WebSocket (6201)
                </span>
                <span className={`text-xs font-medium ${
                  websocketStatus === 'connected' ? 'text-green-500' :
                  websocketStatus === 'connecting' ? 'text-yellow-500' : 'text-red-500'
                }`}>
                  {websocketStatus}
                </span>
              </div>

              {/* Workers Summary */}
              <div className="flex items-center justify-between py-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Activity className="h-3 w-3" />
                  Workers
                </span>
                <span className={`text-xs font-medium ${getWorkerStatusColor()}`}>
                  {workerCounts.running}/{workerCounts.total} running
                </span>
              </div>

              {/* Rate Limited Count */}
              {workerCounts.rateLimited > 0 && (
                <div className="flex items-center justify-between py-1">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <AlertTriangle className="h-3 w-3 text-yellow-500" />
                    Rate Limited
                  </span>
                  <span className="text-xs font-medium text-yellow-500">
                    {workerCounts.rateLimited} worker{workerCounts.rateLimited > 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>

            {/* AI Workers Grid */}
            <div className="pt-3 border-t border-border">
              <div className="text-xs font-medium mb-2 flex items-center justify-between">
                <span>AI Workers</span>
                {availableProviders.length > 0 && rateLimitedWorkers.length > 0 && (
                  <span className="text-green-500 text-[10px]">
                    {availableProviders.length} available
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {aiWorkers.map(worker => {
                  const status = getWorkerStatus(worker);
                  const shortName = formatDaemonName(worker.name);
                  const isRateLimited = worker.ai_status === 'rate_limited' || worker.throttled;
                  const retryAt = worker.rate_limit_info?.retry_at;

                  return (
                    <div
                      key={worker.name}
                      className={`flex flex-col px-2 py-1.5 rounded text-xs border ${status.color}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${status.dotColor}`} />
                        <span className="truncate font-medium">{shortName}</span>
                        {status.icon}
                      </div>

                      {/* Rate limit info */}
                      {isRateLimited && (
                        <div className="mt-1 flex items-center gap-1 text-[10px] text-yellow-600 dark:text-yellow-400">
                          <Clock className="h-2.5 w-2.5" />
                          <span>
                            {retryAt ? `Retry: ${getRetryTimeText(retryAt)}` : 'Rate limited'}
                          </span>
                        </div>
                      )}

                      {/* Status message */}
                      {worker.status_message && isRateLimited && (
                        <div className="mt-0.5 text-[10px] text-muted-foreground truncate" title={worker.status_message}>
                          {worker.status_message.substring(0, 30)}
                          {worker.status_message.length > 30 ? '...' : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Available alternatives when rate limited */}
            {rateLimitedWorkers.length > 0 && availableProviders.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="text-xs font-medium mb-2 flex items-center gap-1.5 text-green-600 dark:text-green-400">
                  <ArrowRightLeft className="h-3 w-3" />
                  Available Alternatives
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableProviders.map(provider => {
                    const displayName = provider.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                    return (
                      <span
                        key={provider}
                        className="px-2 py-0.5 bg-green-500/10 text-green-600 dark:text-green-400 rounded text-[10px] font-medium"
                      >
                        {displayName}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Last Update */}
            <div className="mt-3 pt-2 border-t border-border text-xs text-muted-foreground flex items-center justify-between">
              <span>Updated: {lastUpdate.toLocaleTimeString()}</span>
              <button
                onClick={() => refresh()}
                className="text-primary hover:underline text-[10px]"
              >
                Refresh now
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full status bar (non-compact mode)
  return (
    <div className="flex items-center gap-4 px-3 py-1.5 bg-muted/30 border-b border-border">
      {/* Gateway */}
      <div className="flex items-center gap-1.5" title={`NCO Gateway: ${gatewayStatus}`}>
        <Server className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs font-medium">Gateway</span>
        {getGatewayIcon()}
      </div>

      {/* WebSocket */}
      <div className="flex items-center gap-1.5" title={`WebSocket: ${websocketStatus}`}>
        {getWsIcon()}
        <span className="text-xs font-medium">WS</span>
      </div>

      {/* Workers */}
      <div className={`flex items-center gap-1.5 ${getWorkerStatusColor()}`}>
        <Activity className="h-4 w-4" />
        <span className="text-xs font-medium">
          Workers: {workerCounts.running}/{workerCounts.total}
        </span>
        {workerCounts.rateLimited > 0 && (
          <span className="text-xs text-yellow-500">
            ({workerCounts.rateLimited} limited)
          </span>
        )}
      </div>

      {/* AI Status Indicators */}
      {showDetails && (
        <div className="flex items-center gap-2 ml-auto">
          {aiWorkers.slice(0, 6).map(worker => {
            const status = getWorkerStatus(worker);
            const shortName = getShortDisplayName(worker.name);

            return (
              <div
                key={worker.name}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-xs ${status.color}`}
                title={`${worker.name}: ${status.status}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${status.dotColor}`} />
                <span className="font-medium">{shortName}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Last Update */}
      <div className="text-xs text-muted-foreground ml-auto">
        {lastUpdate.toLocaleTimeString()}
      </div>

      {/* Refresh button */}
      <button
        onClick={() => refresh()}
        disabled={loading}
        className="p-1 hover:bg-muted rounded transition-colors disabled:opacity-50"
        title="Refresh status"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
}

export default NCOStatusBar;
