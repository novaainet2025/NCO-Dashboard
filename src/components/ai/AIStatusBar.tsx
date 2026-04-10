/**
 * AIStatusBar Component (v2.0 - Centralized)
 *
 * Global AI Status Bar for header integration
 * Shows all 9 AI providers with real-time status
 *
 * NOW USES: useNCOAIStatus (centralized hook)
 *
 * @module ai/AIStatusBar
 * @version 2.0.0
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  Activity, AlertTriangle, RefreshCw, ChevronDown, ChevronUp,
  Timer, Gauge, Users, Loader2, Zap, Clock,
} from 'lucide-react';
import { useNCOAIStatus } from '@/hooks/useNCOAIStatus';
import {
  type AIProvider,
  type AIProviderStatusInfo,
  type AIProviderStatusType,
  AI_STATUS_COLORS,
  AI_STATUS_LABELS,
  AI_PROVIDER_DISPLAY_NAMES,
  AI_PROVIDER_SHORT_NAMES,
  AI_PROVIDER_ICONS,
} from '@/types/ai-provider';

// ============================================================================
// Configuration
// ============================================================================

const SPEED_THRESHOLDS = {
  fast: 2000,    // < 2s = fast
  medium: 5000,  // < 5s = medium
  slow: 10000,   // < 10s = slow
};

// ============================================================================
// Helper Functions
// ============================================================================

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

function getRemainingCooldownMs(endsAt?: string): number {
  if (!endsAt) return 0;
  const remaining = new Date(endsAt).getTime() - Date.now();
  return Math.max(0, remaining);
}

function formatElapsed(startedAt: string): string {
  const elapsed = Date.now() - new Date(startedAt).getTime();
  if (elapsed < 0) return '0s';
  const seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function getStatusDotColor(status: AIProviderStatusType): string {
  return AI_STATUS_COLORS[status]?.dot || 'bg-gray-500';
}

function getStatusBgColor(status: AIProviderStatusType): string {
  return AI_STATUS_COLORS[status]?.bg || 'bg-gray-500/20';
}

function getStatusTextColor(status: AIProviderStatusType): string {
  return AI_STATUS_COLORS[status]?.text || 'text-gray-400';
}

// ============================================================================
// Types
// ============================================================================

interface AIStatusBarProps {
  compact?: boolean;
  onAISelect?: (ai: AIProvider) => void;
  selectedAI?: AIProvider;
}

// ============================================================================
// Hover Tooltip Component
// ============================================================================

interface TooltipPosition {
  top: number;
  left: number;
}

function AIProviderTooltip({
  provider,
  position,
}: {
  provider: AIProviderStatusInfo;
  position: TooltipPosition;
}) {
  const displayName = AI_PROVIDER_DISPLAY_NAMES[provider.provider] || provider.provider;
  const icon = AI_PROVIDER_ICONS[provider.provider] || '';
  const statusLabel = AI_STATUS_LABELS[provider.status];
  const cooldownMs = getRemainingCooldownMs(provider.rateLimitEndsAt);

  return (
    <div
      className="fixed z-[9999] pointer-events-none"
      style={{ top: position.top, left: position.left, transform: 'translate(-50%, -100%)' }}
    >
      <div className="bg-popover border border-border rounded-lg shadow-xl p-3 min-w-[220px] max-w-[320px] mb-2">
        {/* Header */}
        <div className="flex items-center gap-2 mb-2 pb-2 border-b border-border">
          <span className="text-base">{icon}</span>
          <span className="text-sm font-semibold">{displayName}</span>
          <span className={`ml-auto px-1.5 py-0.5 text-[10px] rounded font-medium ${getStatusTextColor(provider.status)} ${getStatusBgColor(provider.status)}`}>
            {statusLabel?.ko || provider.status}
          </span>
        </div>

        {/* Active Task */}
        {provider.activeTask ? (
          <div className="mb-2">
            <div className="flex items-center gap-1.5 text-xs text-green-400 mb-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span className="font-medium">{provider.activeTask.taskName}</span>
            </div>
            {provider.activeTask.prompt && (
              <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                {provider.activeTask.prompt}
              </p>
            )}
            <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>{formatElapsed(provider.activeTask.startedAt)}</span>
              {provider.activeTask.progress != null && (
                <span className="ml-2 text-green-400">{provider.activeTask.progress}%</span>
              )}
            </div>
          </div>
        ) : provider.status === 'idle' ? (
          <p className="text-[11px] text-muted-foreground mb-2">작업 대기 중</p>
        ) : provider.status === 'connecting' ? (
          <p className="text-[11px] text-cyan-400 mb-2">상태 확인 중...</p>
        ) : provider.status === 'offline' ? (
          <p className="text-[11px] text-gray-500 mb-2">데몬 미실행</p>
        ) : null}

        {/* Stats row */}
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          {provider.queueLength > 0 && (
            <div className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>대기열: {provider.queueLength}</span>
            </div>
          )}
          {provider.avgResponseTimeMs != null && provider.avgResponseTimeMs > 0 && (
            <div className={`flex items-center gap-1 ${getSpeedColor(provider.avgResponseTimeMs)}`}>
              <Gauge className="w-3 h-3" />
              <span>{formatTime(provider.avgResponseTimeMs)}</span>
            </div>
          )}
          {provider.completedTasks > 0 && (
            <span>{provider.completedTasks} 완료</span>
          )}
        </div>

        {/* Rate limit info */}
        {provider.isRateLimited && (
          <div className="mt-2 pt-2 border-t border-border">
            <div className="flex items-center gap-1.5 text-xs text-yellow-400">
              <AlertTriangle className="w-3 h-3" />
              <span>Rate Limited</span>
              {cooldownMs > 0 && <span className="text-[10px] ml-auto">{formatCooldown(cooldownMs)} 남음</span>}
            </div>
            {provider.rateLimitReason && (
              <p className="text-[10px] text-muted-foreground mt-0.5">{provider.rateLimitReason}</p>
            )}
          </div>
        )}

        {/* Error info */}
        {provider.lastError && (
          <div className="mt-2 pt-2 border-t border-border">
            <p className="text-[10px] text-red-400 line-clamp-2">{provider.lastError}</p>
          </div>
        )}

        {/* Last seen */}
        {provider.lastSeen && (
          <div className="mt-1.5 text-[9px] text-muted-foreground/60">
            마지막 확인: {formatElapsed(provider.lastSeen)} 전
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Component
// ============================================================================

export const AIStatusBar = React.memo(function AIStatusBar({
  compact = false,
  onAISelect,
  selectedAI,
}: AIStatusBarProps) {
  // Use centralized hook - SINGLE SOURCE OF TRUTH
  const {
    providers,
    summary,
    isLoading,
    refresh,
    workingCount,
  } = useNCOAIStatus({
    enablePolling: true,
    sortByPriority: false,  // Keep canonical order (CLI-matching)
  });

  const [expanded, setExpanded] = useState(false);
  const [hoveredProvider, setHoveredProvider] = useState<AIProvider | null>(null);
  const [tooltipPos, setTooltipPos] = useState<TooltipPosition>({ top: 0, left: 0 });
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  const handleMouseEnter = useCallback((provider: AIProvider, e: React.MouseEvent) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTooltipPos({
      top: rect.top,
      left: rect.left + rect.width / 2,
    });
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredProvider(provider);
    }, 200); // 200ms delay to prevent flicker on quick mouse movement
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHoveredProvider(null);
  }, []);

  const hoveredProviderData = useMemo(() => {
    if (!hoveredProvider) return null;
    return providers.find(p => p.provider === hoveredProvider) || null;
  }, [hoveredProvider, providers]);

  // Summary color based on status
  const statusColor = useMemo(() => {
    if (summary.error > 0) return 'text-red-500';
    if (summary.rateLimited > 0) return 'text-yellow-500';
    if (summary.working > 0) return 'text-blue-500';
    if (summary.idle > 0) return 'text-green-500';
    return 'text-gray-500';
  }, [summary]);

  // Available count (idle + working)
  const availableCount = summary.idle + summary.working;
  const unavailableCount = summary.rateLimited + summary.offline + summary.error;

  // Handle provider click
  const handleProviderClick = useCallback((provider: AIProvider, status: AIProviderStatusType) => {
    if (status !== 'rate_limited' && status !== 'offline' && status !== 'error') {
      onAISelect?.(provider);
    }
  }, [onAISelect]);

  // Compact Mode
  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={() => setExpanded(!expanded)}
          className={`
            flex items-center gap-2 px-3 py-1.5 rounded-full
            bg-muted/50 hover:bg-muted transition-colors
            border border-border/50
            ${workingCount > 0 ? 'ring-2 ring-blue-500/50 animate-pulse' : ''}
          `}
          title="AI Provider Status"
        >
          {workingCount > 0 ? (
            <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
          ) : (
            <Activity className={`h-4 w-4 ${statusColor}`} />
          )}
          <span className="text-sm font-medium">
            {workingCount > 0 ? (
              <span className="text-blue-500">{workingCount} 작업중</span>
            ) : (
              `${availableCount}/${summary.total}`
            )}
          </span>
          {unavailableCount > 0 && (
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
            className="absolute top-full right-0 mt-2 p-4 bg-popover border border-border rounded-lg shadow-lg z-50 min-w-[360px]"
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
            <div className="flex items-center gap-4 mb-3 pb-3 border-b border-border flex-wrap">
              {summary.working > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs text-green-400">{summary.working} Working</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-cyan-500" />
                <span className="text-xs text-muted-foreground">{summary.idle} Idle</span>
              </div>
              {summary.rateLimited > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-orange-500" />
                  <span className="text-xs text-muted-foreground">{summary.rateLimited} Limited</span>
                </div>
              )}
              {summary.connecting > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
                  <span className="text-xs text-cyan-400">{summary.connecting} Connecting</span>
                </div>
              )}
              {summary.offline > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-gray-500" />
                  <span className="text-xs text-muted-foreground">{summary.offline} Offline</span>
                </div>
              )}
            </div>

            {/* Provider list */}
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {providers.map((provider) => {
                const displayName = AI_PROVIDER_DISPLAY_NAMES[provider.provider] || provider.provider;
                const isSelected = selectedAI === provider.provider;
                const cooldownMs = getRemainingCooldownMs(provider.rateLimitEndsAt);
                const isClickable = provider.status !== 'rate_limited' && provider.status !== 'offline';

                return (
                  <div
                    key={provider.provider}
                    onClick={() => handleProviderClick(provider.provider, provider.status)}
                    className={`
                      flex items-center justify-between p-2.5 rounded-lg
                      ${getStatusBgColor(provider.status)}
                      ${provider.status === 'working' ? 'border border-green-500/30 animate-pulse' : 'border border-transparent'}
                      ${isClickable && onAISelect ? 'cursor-pointer hover:opacity-80' : ''}
                      ${isSelected ? 'ring-2 ring-primary' : ''}
                    `}
                  >
                    <div className="flex items-center gap-2.5">
                      {/* Status indicator */}
                      {provider.status === 'working' ? (
                        <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                      ) : (
                        <div className={`w-2.5 h-2.5 rounded-full ${getStatusDotColor(provider.status)}`} />
                      )}

                      {/* Provider name */}
                      <span className="text-sm font-medium">{displayName}</span>

                      {/* Status badge */}
                      <span className={`px-1.5 py-0.5 text-[10px] rounded font-medium ${getStatusTextColor(provider.status)} ${getStatusBgColor(provider.status)}`}>
                        {AI_STATUS_LABELS[provider.status]?.ko || provider.status}
                      </span>

                      {/* Active task info */}
                      {provider.activeTask && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-green-400 truncate max-w-[140px]">
                            {provider.activeTask.prompt || provider.activeTask.taskName}
                          </span>
                          <span className="text-[9px] text-muted-foreground/70 flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            {formatElapsed(provider.activeTask.startedAt)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Speed indicator */}
                      {provider.avgResponseTimeMs && provider.status === 'idle' && (
                        <div
                          className={`flex items-center gap-1 text-xs ${getSpeedColor(provider.avgResponseTimeMs)}`}
                          title={`Avg: ${formatTime(provider.avgResponseTimeMs)}`}
                        >
                          <Gauge className="h-3 w-3" />
                          <span>{getSpeedLabel(provider.avgResponseTimeMs)}</span>
                        </div>
                      )}

                      {/* Queue length */}
                      {provider.queueLength > 0 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground" title={`${provider.queueLength} in queue`}>
                          <Users className="h-3 w-3" />
                          <span>{provider.queueLength}</span>
                        </div>
                      )}

                      {/* Cooldown timer */}
                      {provider.isRateLimited && cooldownMs > 0 && (
                        <div className="flex items-center gap-1 text-xs text-orange-400">
                          <Timer className="h-3 w-3" />
                          <span>{formatCooldown(cooldownMs)}</span>
                        </div>
                      )}

                      {/* Completed count */}
                      {provider.completedTasks > 0 && (
                        <div className="text-[10px] text-muted-foreground" title={`${provider.completedTasks} completed`}>
                          {provider.completedTasks} done
                        </div>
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

  // Full mode (inline bar)
  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 border-b border-border overflow-x-auto">
      <div className="flex items-center gap-1.5 mr-3 flex-shrink-0">
        {workingCount > 0 ? (
          <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
        ) : (
          <Zap className={`h-4 w-4 ${statusColor}`} />
        )}
        <span className="text-sm font-medium whitespace-nowrap">
          {workingCount > 0 ? (
            <span className="text-blue-500">{workingCount} 작업중</span>
          ) : (
            'AI Status'
          )}
        </span>
      </div>

      {providers.map((provider) => {
        const displayName = AI_PROVIDER_DISPLAY_NAMES[provider.provider] || provider.provider;
        // Use centralized short names (matches CLI statusline exactly)
        const shortName = AI_PROVIDER_SHORT_NAMES[provider.provider] || displayName.substring(0, 3);
        const cooldownMs = getRemainingCooldownMs(provider.rateLimitEndsAt);
        const isClickable = provider.status !== 'rate_limited' && provider.status !== 'offline';

        return (
          <div
            key={provider.provider}
            onClick={() => handleProviderClick(provider.provider, provider.status)}
            className={`
              flex items-center gap-1.5 px-2 py-1 rounded text-xs flex-shrink-0
              ${getStatusBgColor(provider.status)} ${getStatusTextColor(provider.status)}
              border ${provider.status === 'working' ? 'border-green-500/30 animate-pulse' : 'border-transparent'}
              ${isClickable && onAISelect ? 'cursor-pointer hover:opacity-80' : ''}
              ${selectedAI === provider.provider ? 'ring-2 ring-primary' : ''}
            `}
            onMouseEnter={(e) => handleMouseEnter(provider.provider, e)}
            onMouseLeave={handleMouseLeave}
          >
            {provider.status === 'working' ? (
              <Loader2 className="w-2.5 h-2.5 animate-spin" />
            ) : (
              <span className={`w-1.5 h-1.5 rounded-full ${getStatusDotColor(provider.status)}`} />
            )}
            <span className="font-medium">{shortName}</span>
            {provider.status === 'working' && provider.queueLength > 0 && (
              <span className="text-[10px] font-bold">+{provider.queueLength}</span>
            )}
            {provider.isRateLimited && cooldownMs > 0 && (
              <span className="text-[10px] opacity-75">{formatCooldown(cooldownMs)}</span>
            )}
          </div>
        );
      })}

      {isLoading && (
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-muted-foreground ml-auto flex-shrink-0" />
      )}

      {/* Rich hover tooltip */}
      {hoveredProviderData && (
        <AIProviderTooltip provider={hoveredProviderData} position={tooltipPos} />
      )}
    </div>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.compact === nextProps.compact &&
    prevProps.selectedAI === nextProps.selectedAI &&
    prevProps.onAISelect === nextProps.onAISelect
  );
});

export default AIStatusBar;
