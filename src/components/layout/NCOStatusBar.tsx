/**
 * NCOStatusBar Component (v4)
 *
 * Real-time status indicator for NCO system components:
 * - NCO Gateway (API server)
 * - WebSocket server
 * - 9 AI Workers (claude-code, gemini, gemini-api, codex, ollama, copilot, cursor-agent, aider, opencode)
 * - Rate Limit status for each AI
 *
 * Uses useNCOAIStatus (Single Source of Truth) for AI worker status.
 * Uses useDaemonStore for Gateway/WebSocket infrastructure status.
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Server, Wifi, WifiOff, Activity, AlertCircle, CheckCircle2, XCircle,
  RefreshCw, AlertTriangle, Clock, ArrowRightLeft, Loader2
} from 'lucide-react';
import { useDaemonStore } from '@/hooks/useDaemonStore';
import { useNCOAIStatus } from '@/hooks/useNCOAIStatus';
import { useRateLimits } from '@/plugins/rate-limits';
import type { AIProviderStatusType } from '@/types/ai-provider';
import { AI_PROVIDER_DISPLAY_NAMES, AI_PROVIDER_SHORT_NAMES } from '@/types/ai-provider';

interface NCOStatusBarProps {
  compact?: boolean;
  showDetails?: boolean;
}

export function NCOStatusBar({ compact = false, showDetails = false }: NCOStatusBarProps) {
  // Infrastructure status from daemon store
  const {
    loading: daemonLoading,
    lastUpdate,
    gatewayStatus,
    websocketStatus,
    refresh: daemonRefresh,
    checkRateLimits,
  } = useDaemonStore();

  // AI worker status from centralized hook (Single Source of Truth)
  const {
    providers: aiProviders,
    summary: aiSummary,
    isLoading: aiLoading,
    refresh: aiRefresh,
  } = useNCOAIStatus({ enablePolling: true, sortByPriority: false });

  const { availableProviders } = useRateLimits();
  const [expanded, setExpanded] = useState(false);
  const [rateCheckLoading, setRateCheckLoading] = useState(false);

  const loading = daemonLoading || aiLoading;

  // Unique ID for this popover to distinguish from others
  const popoverId = 'nco-status-bar';

  // Refresh both data sources
  const refresh = useCallback(async () => {
    await Promise.all([daemonRefresh(), aiRefresh()]);
  }, [daemonRefresh, aiRefresh]);

  // Worker counts based on actual AI status
  const workerCounts = useMemo(() => ({
    total: aiProviders.length,
    running: aiSummary.idle + aiSummary.working,  // idle = ready, working = active
    working: aiSummary.working,
    rateLimited: aiSummary.rateLimited,
    offline: aiSummary.offline,
  }), [aiProviders, aiSummary]);

  // Rate limited providers for alternative suggestions
  const rateLimitedWorkers = useMemo(() => {
    return aiProviders.filter(p => p.isRateLimited || p.status === 'rate_limited');
  }, [aiProviders]);

  // Close expanded panel when clicking outside or when another popover opens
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

  // Listen for other header popovers opening and close this one
  useEffect(() => {
    const handleOtherPopoverOpen = (e: CustomEvent<{ id: string }>) => {
      if (e.detail.id !== popoverId && expanded) {
        setExpanded(false);
      }
    };

    window.addEventListener('header-popover-open', handleOtherPopoverOpen as EventListener);
    return () => window.removeEventListener('header-popover-open', handleOtherPopoverOpen as EventListener);
  }, [expanded, popoverId]);

  // Notify other popovers when this one opens
  const handleToggleExpanded = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const newExpanded = !expanded;
    setExpanded(newExpanded);
    if (newExpanded) {
      window.dispatchEvent(new CustomEvent('header-popover-open', { detail: { id: popoverId } }));
    }
  }, [expanded, popoverId]);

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
   * Get status color and icon for a provider based on actual status
   */
  const getProviderStatusDisplay = (status: AIProviderStatusType) => {
    switch (status) {
      case 'working':
        return {
          color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
          dotColor: 'bg-blue-500 animate-pulse',
          icon: <Loader2 className="h-3 w-3 animate-spin" />,
          label: 'Working',
        };
      case 'idle':
        return {
          color: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
          dotColor: 'bg-green-500',
          icon: <CheckCircle2 className="h-3 w-3" />,
          label: 'Idle',
        };
      case 'connecting':
        return {
          color: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
          dotColor: 'bg-cyan-500 animate-pulse',
          icon: <Wifi className="h-3 w-3" />,
          label: 'Connecting',
        };
      case 'rate_limited':
        return {
          color: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
          dotColor: 'bg-yellow-500',
          icon: <AlertTriangle className="h-3 w-3" />,
          label: 'Rate Limited',
        };
      case 'error':
        return {
          color: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
          dotColor: 'bg-red-500',
          icon: <XCircle className="h-3 w-3" />,
          label: 'Error',
        };
      case 'offline':
        return {
          color: 'bg-gray-500/10 text-gray-500 dark:text-gray-400 border-gray-500/20',
          dotColor: 'bg-gray-400',
          icon: <WifiOff className="h-3 w-3" />,
          label: 'Offline',
        };
      default:
        return {
          color: 'bg-gray-500/10 text-gray-500 dark:text-gray-400 border-gray-500/20',
          dotColor: 'bg-gray-400',
          icon: <Activity className="h-3 w-3" />,
          label: 'Unknown',
        };
    }
  };

  if (compact) {
    return (
      <div className="relative nco-status-bar">
        <div
          className="flex items-center gap-2 px-2 py-1 bg-muted/50 rounded-full cursor-pointer hover:bg-muted transition-colors"
          onClick={handleToggleExpanded}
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
            title={`AI Workers: ${workerCounts.running}/${workerCounts.total} ready${workerCounts.working > 0 ? ` (${workerCounts.working} working)` : ''}${workerCounts.rateLimited > 0 ? ` - ${workerCounts.rateLimited} rate limited` : ''}`}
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
                  AI Workers ({workerCounts.total} total)
                </span>
                <span className={`text-xs font-medium ${getWorkerStatusColor()}`}>
                  {workerCounts.running}/{workerCounts.total} ready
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
                {aiProviders.map(provider => {
                  const statusDisplay = getProviderStatusDisplay(provider.status);
                  const displayName = AI_PROVIDER_DISPLAY_NAMES[provider.provider] || provider.provider;

                  return (
                    <div
                      key={provider.provider}
                      className={`flex flex-col px-2 py-1.5 rounded text-xs border ${statusDisplay.color}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDisplay.dotColor}`} />
                        <span className="truncate font-medium">{displayName}</span>
                        {statusDisplay.icon}
                      </div>

                      {/* Rate limit info */}
                      {provider.isRateLimited && (
                        <div className="mt-1 flex items-center gap-1 text-[10px] text-yellow-600 dark:text-yellow-400">
                          <Clock className="h-2.5 w-2.5" />
                          <span>
                            {provider.rateLimitEndsAt
                              ? `Retry: ${formatRetryTime(provider.rateLimitEndsAt)}`
                              : 'Rate limited'}
                          </span>
                        </div>
                      )}

                      {/* Rate limit reason */}
                      {provider.rateLimitReason && provider.isRateLimited && (
                        <div className="mt-0.5 text-[10px] text-muted-foreground truncate" title={provider.rateLimitReason}>
                          {provider.rateLimitReason.substring(0, 30)}
                          {provider.rateLimitReason.length > 30 ? '...' : ''}
                        </div>
                      )}

                      {/* Error info */}
                      {provider.lastError && provider.status === 'error' && (
                        <div className="mt-0.5 text-[10px] text-red-400 truncate" title={provider.lastError}>
                          {provider.lastError.substring(0, 30)}
                          {provider.lastError.length > 30 ? '...' : ''}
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
          AI: {workerCounts.running}/{workerCounts.total}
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
          {aiProviders.map(provider => {
            const statusDisplay = getProviderStatusDisplay(provider.status);
            const shortName = AI_PROVIDER_SHORT_NAMES[provider.provider] || provider.provider.substring(0, 3);

            return (
              <div
                key={provider.provider}
                className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-xs ${statusDisplay.color}`}
                title={`${provider.provider}: ${statusDisplay.label}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusDisplay.dotColor}`} />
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

/**
 * Format retry time from ISO string
 */
function formatRetryTime(isoString: string): string {
  const retryAt = new Date(isoString).getTime();
  const now = Date.now();
  const diff = Math.floor((retryAt - now) / 1000);

  if (diff <= 0) return 'Available now';

  const hours = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);

  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

export default NCOStatusBar;
