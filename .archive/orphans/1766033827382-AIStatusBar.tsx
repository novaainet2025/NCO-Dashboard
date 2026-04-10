/**
 * AIStatusBar Component
 *
 * Global AI Status Bar for header integration
 * Shows all 6 AI providers with real-time status including:
 * - Rate limit status
 * - Queue length
 * - Response time (speed indicator)
 * - Cooldown timer for rate-limited AIs
 *
 * OPTIMIZED: React.memo + useCallback + debounced updates
 *
 * @module ai/AIStatusBar
 * @version 1.0.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useThrottle } from '@/lib/optimization/debounce';
import {
  Activity, AlertTriangle, Clock, Zap, RefreshCw,
  ChevronDown, ChevronUp, Timer, Gauge, Users
} from 'lucide-react';
import { useNCORateLimits, type AIProvider, AI_PROVIDER_DISPLAY_NAMES } from '@/plugins/rate-limits';
import { extractProviderId } from '@/lib/daemon-utils';
import { daemonStore } from '@/stores/daemon-store';

interface AIStatusBarProps {
  compact?: boolean;
  onAISelect?: (ai: AIProvider) => void;
  selectedAI?: AIProvider;
}

interface AISpeed {
  provider: AIProvider;
  avgResponseTime: number; // ms
  queueLength: number;
}

const SPEED_THRESHOLDS = {
  fast: 2000,    // < 2s = fast
  medium: 5000,  // < 5s = medium
  slow: 10000,   // < 10s = slow
};

function getSpeedColor(ms: number): string {
  if (ms < SPEED_THRESHOLDS.fast) return 'text-green-500';
  if (ms < SPEED_THRESHOLDS.medium) return 'text-yellow-500';
  if (ms < SPEED_THRESHOLDS.slow) return 'text-orange-500';
  return 'text-red-500';
}

function getSpeedLabel(ms: number): string {
  if (ms < SPEED_THRESHOLDS.fast) return 'Fast';
  if (ms < SPEED_THRESHOLDS.medium) return 'Normal';
  if (ms < SPEED_THRESHOLDS.slow) return 'Slow';
  return 'Very Slow';
}

function formatTime(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatCooldown(ms: number): string {
  if (ms <= 0) return '';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

export const AIStatusBar = React.memo(function AIStatusBar({ compact = false, onAISelect, selectedAI }: AIStatusBarProps) {
  const {
    rateLimits,
    availableProviders,
    limitedProviders,
    isLoading,
    isRateLimited,
    getRemainingCooldown,
    refresh,
  } = useNCORateLimits({ pollingInterval: 5000 });

  const [expanded, setExpanded] = useState(false);
  const [aiSpeeds, setAiSpeeds] = useState<Record<AIProvider, AISpeed>>({} as Record<AIProvider, AISpeed>);
  const [cooldowns, setCooldowns] = useState<Record<AIProvider, number>>({} as Record<AIProvider, number>);

  // OPTIMIZED: Extract AI speeds from daemon store state
  const extractSpeedsFromState = useCallback((state: ReturnType<typeof daemonStore.getState>) => {
    const speeds: Record<AIProvider, AISpeed> = {} as Record<AIProvider, AISpeed>;

    // Extract daemon stats from workspaces
    state.workspaces.forEach(workspace => {
      workspace.daemons.forEach(daemon => {
        const provider = extractProviderId(daemon.name) as AIProvider;
        if (provider && daemonStore.isAIWorker(daemon)) {
          // Mock avg_response_time from queue_length (temporary - backend should provide this)
          const avgResponseTime = daemon.queue_length > 0 ? daemon.queue_length * 1000 : 2000;

          speeds[provider] = {
            provider,
            avgResponseTime,
            queueLength: daemon.queue_length || 0,
          };
        }
      });
    });

    return speeds;
  }, []);

  // OPTIMIZED: Throttled cooldown updates (reduce re-renders from 1/sec to 1/2sec)
  const updateCooldowns = useCallback(() => {
    const newCooldowns: Record<AIProvider, number> = {} as Record<AIProvider, number>;
    for (const provider of limitedProviders) {
      newCooldowns[provider] = getRemainingCooldown(provider);
    }
    setCooldowns(newCooldowns);
  }, [limitedProviders, getRemainingCooldown]);

  const throttledUpdateCooldowns = useThrottle(updateCooldowns, 2000);

  // Update cooldowns every 2 seconds (instead of 1 second)
  useEffect(() => {
    const interval = setInterval(() => {
      throttledUpdateCooldowns();
    }, 2000);

    return () => clearInterval(interval);
  }, [throttledUpdateCooldowns]);

  // Subscribe to daemon store for AI speeds (replaces direct API calls)
  useEffect(() => {
    const unsubscribe = daemonStore.subscribe((state) => {
      const speeds = extractSpeedsFromState(state);
      setAiSpeeds(speeds);
    });

    // Start polling if not already started (10-second interval)
    daemonStore.startPolling(10000);

    return () => {
      unsubscribe();
    };
  }, [extractSpeedsFromState]);

  // OPTIMIZED: Memoize summary stats
  const { totalAvailable, totalLimited, totalProviders, statusColor } = useMemo(() => {
    const available = availableProviders.length;
    const limited = limitedProviders.length;
    const total = available + limited;
    const color = limited === 0 ? 'text-green-500' : limited < total / 2 ? 'text-yellow-500' : 'text-red-500';

    return {
      totalAvailable: available,
      totalLimited: limited,
      totalProviders: total,
      statusColor: color,
    };
  }, [availableProviders.length, limitedProviders.length]);

  // OPTIMIZED: Memoize provider status getter (stable function reference)
  const getProviderStatus = useCallback((provider: AIProvider) => {
    const limited = isRateLimited(provider);
    const speed = aiSpeeds[provider];
    const cooldown = cooldowns[provider] || 0;

    return {
      isLimited: limited,
      cooldown,
      speed: speed?.avgResponseTime || 0,
      queueLength: speed?.queueLength || 0,
    };
  }, [isRateLimited, aiSpeeds, cooldowns]);

  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={() => setExpanded(!expanded)}
          className={`
            flex items-center gap-2 px-3 py-1.5 rounded-full
            bg-muted/50 hover:bg-muted transition-colors
            border border-border/50
          `}
          title="AI Provider Status"
        >
          <Activity className={`h-4 w-4 ${statusColor}`} />
          <span className="text-sm font-medium">
            {totalAvailable}/{totalProviders}
          </span>
          {totalLimited > 0 && (
            <AlertTriangle className="h-3.5 w-3.5 text-yellow-500" />
          )}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </button>

        {/* Expanded dropdown */}
        {expanded && (
          <div
            className="absolute top-full right-0 mt-2 p-4 bg-popover border border-border rounded-lg shadow-lg z-50 min-w-[320px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">AI Provider Status</h3>
              <button
                onClick={() => refresh()}
                disabled={isLoading}
                className="p-1 hover:bg-muted rounded transition-colors"
                title="Refresh"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Summary */}
            <div className="flex items-center gap-4 mb-3 pb-3 border-b border-border">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-xs text-muted-foreground">
                  {totalAvailable} Available
                </span>
              </div>
              {totalLimited > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  <span className="text-xs text-muted-foreground">
                    {totalLimited} Limited
                  </span>
                </div>
              )}
            </div>

            {/* Provider list */}
            <div className="space-y-2">
              {Object.keys(AI_PROVIDER_DISPLAY_NAMES).map((key) => {
                const provider = key as AIProvider;
                const status = getProviderStatus(provider);
                const displayName = AI_PROVIDER_DISPLAY_NAMES[provider];
                const isSelected = selectedAI === provider;

                return (
                  <div
                    key={provider}
                    onClick={() => !status.isLimited && onAISelect?.(provider)}
                    className={`
                      flex items-center justify-between p-2 rounded-lg
                      ${status.isLimited
                        ? 'bg-yellow-500/10 border border-yellow-500/20'
                        : 'bg-muted/50 border border-transparent hover:border-border'
                      }
                      ${!status.isLimited && onAISelect ? 'cursor-pointer' : ''}
                      ${isSelected ? 'ring-2 ring-primary' : ''}
                    `}
                  >
                    <div className="flex items-center gap-2">
                      {/* Status dot */}
                      <div
                        className={`w-2 h-2 rounded-full ${
                          status.isLimited ? 'bg-yellow-500' : 'bg-green-500'
                        }`}
                      />
                      {/* Name */}
                      <span className="text-sm font-medium">{displayName}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Speed indicator */}
                      {status.speed > 0 && !status.isLimited && (
                        <div
                          className={`flex items-center gap-1 text-xs ${getSpeedColor(status.speed)}`}
                          title={`Avg response: ${formatTime(status.speed)}`}
                        >
                          <Gauge className="h-3 w-3" />
                          <span>{getSpeedLabel(status.speed)}</span>
                        </div>
                      )}

                      {/* Queue length */}
                      {status.queueLength > 0 && !status.isLimited && (
                        <div
                          className="flex items-center gap-1 text-xs text-muted-foreground"
                          title={`${status.queueLength} tasks in queue`}
                        >
                          <Users className="h-3 w-3" />
                          <span>{status.queueLength}</span>
                        </div>
                      )}

                      {/* Cooldown timer */}
                      {status.isLimited && status.cooldown > 0 && (
                        <div className="flex items-center gap-1 text-xs text-yellow-600 dark:text-yellow-400">
                          <Timer className="h-3 w-3" />
                          <span>{formatCooldown(status.cooldown)}</span>
                        </div>
                      )}

                      {/* Limited badge */}
                      {status.isLimited && (
                        <span className="px-1.5 py-0.5 text-[10px] bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 rounded">
                          LIMITED
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Full mode
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 border-b border-border">
      <div className="flex items-center gap-1.5 mr-3">
        <Zap className={`h-4 w-4 ${statusColor}`} />
        <span className="text-sm font-medium">AI Status</span>
      </div>

      {Object.keys(AI_PROVIDER_DISPLAY_NAMES).map((key) => {
        const provider = key as AIProvider;
        const status = getProviderStatus(provider);
        const displayName = AI_PROVIDER_DISPLAY_NAMES[provider];
        const shortName = displayName.split(' ')[0].substring(0, 3).toUpperCase();

        return (
          <div
            key={provider}
            onClick={() => !status.isLimited && onAISelect?.(provider)}
            className={`
              flex items-center gap-1.5 px-2 py-1 rounded text-xs
              ${status.isLimited
                ? 'bg-yellow-500/10 text-yellow-700 dark:text-yellow-300 border border-yellow-500/20'
                : 'bg-green-500/10 text-green-700 dark:text-green-300 border border-green-500/20'
              }
              ${!status.isLimited && onAISelect ? 'cursor-pointer hover:opacity-80' : ''}
              ${selectedAI === provider ? 'ring-2 ring-primary' : ''}
            `}
            title={`${displayName}: ${status.isLimited ? `Rate Limited (${formatCooldown(status.cooldown)})` : 'Available'}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status.isLimited ? 'bg-yellow-500' : 'bg-green-500'
              }`}
            />
            <span className="font-medium">{shortName}</span>
            {status.isLimited && status.cooldown > 0 && (
              <span className="text-[10px] opacity-75">
                {formatCooldown(status.cooldown)}
              </span>
            )}
          </div>
        );
      })}

      {isLoading && (
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto" />
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  // OPTIMIZED: Custom comparison - only re-render when props actually change
  return (
    prevProps.compact === nextProps.compact &&
    prevProps.selectedAI === nextProps.selectedAI &&
    prevProps.onAISelect === nextProps.onAISelect
  );
});

export default AIStatusBar;
