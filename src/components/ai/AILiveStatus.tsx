/**
 * AILiveStatus Component (v2.0 - Centralized)
 *
 * Real-time AI status display showing:
 * - Idle (대기 중): Connected and waiting for tasks
 * - Working (작업 중): Currently processing a task
 * - Offline (오프라인): Not connected
 * - Rate Limited (제한됨): Rate limited
 * - Error (오류): Error state
 *
 * NOW USES: useNCOAIStatus (centralized hook)
 *
 * @module ai/AILiveStatus
 * @version 2.0.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Activity, Loader2, CheckCircle2, XCircle, AlertTriangle,
  RefreshCw, ChevronDown, ChevronUp, Wifi, WifiOff, Clock, Users, Gauge
} from 'lucide-react';
import { useNCOAIStatus } from '@/hooks/useNCOAIStatus';
import {
  type AIProvider,
  type AIProviderStatusInfo,
  type AIProviderStatusType,
  AI_STATUS_COLORS,
  AI_STATUS_LABELS,
  AI_PROVIDER_DISPLAY_NAMES,
  AI_PROVIDER_ICONS,
} from '@/types/ai-provider';

// ============================================================================
// Types
// ============================================================================

interface AILiveStatusProps {
  compact?: boolean;
  showDisabled?: boolean;
  onProviderClick?: (providerId: AIProvider) => void;
}

// ============================================================================
// Helper Functions
// ============================================================================

function StatusIcon({ status, className = '' }: { status: AIProviderStatusType; className?: string }) {
  // Colors match AI_STATUS_COLORS in ai-provider.ts
  switch (status) {
    case 'idle':
      return <CheckCircle2 className={`${className} text-green-500`} />;  // GREEN = ready
    case 'working':
      return <Loader2 className={`${className} text-blue-500 animate-spin`} />;  // BLUE = active
    case 'connecting':
      return <Wifi className={`${className} text-cyan-500`} />;
    case 'offline':
      return <WifiOff className={`${className} text-gray-400`} />;
    case 'rate_limited':
      return <AlertTriangle className={`${className} text-yellow-500`} />;
    case 'error':
      return <XCircle className={`${className} text-red-500`} />;
    default:
      return <Activity className={`${className} text-gray-400`} />;
  }
}

function getStatusBadgeClass(status: AIProviderStatusType): string {
  const colors = AI_STATUS_COLORS[status];
  if (!colors) {
    return 'bg-gray-100 text-gray-600 dark:bg-card/50 dark:text-gray-400 border-gray-200 dark:border-border';
  }
  return `${colors.bg} ${colors.text} ${colors.border}`;
}

function getDotColor(status: AIProviderStatusType): string {
  return AI_STATUS_COLORS[status]?.dot || 'bg-gray-400';
}

// ============================================================================
// Hover Tooltip Helpers
// ============================================================================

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

function formatCooldown(ms: number): string {
  if (ms <= 0) return '';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

function getRemainingCooldownMs(endsAt?: string): number {
  if (!endsAt) return 0;
  return Math.max(0, new Date(endsAt).getTime() - Date.now());
}

function getStatusBgForTooltip(status: AIProviderStatusType): string {
  return AI_STATUS_COLORS[status]?.bg || 'bg-gray-500/20';
}

function getStatusTextForTooltip(status: AIProviderStatusType): string {
  return AI_STATUS_COLORS[status]?.text || 'text-gray-400';
}

// ============================================================================
// Tooltip Component
// ============================================================================

function AIProviderTooltip({
  provider,
  position,
}: {
  provider: AIProviderStatusInfo;
  position: { top: number; left: number };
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
          <span className={`ml-auto px-1.5 py-0.5 text-[10px] rounded font-medium ${getStatusTextForTooltip(provider.status)} ${getStatusBgForTooltip(provider.status)}`}>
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
            <div className="flex items-center gap-1">
              <Gauge className="w-3 h-3" />
              <span>{provider.avgResponseTimeMs < 1000 ? `${provider.avgResponseTimeMs}ms` : `${(provider.avgResponseTimeMs / 1000).toFixed(1)}s`}</span>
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

export const AILiveStatus = React.memo(function AILiveStatus({
  compact = false,
  showDisabled = false,
  onProviderClick
}: AILiveStatusProps) {
  const [expanded, setExpanded] = useState(false);
  const [hoveredProvider, setHoveredProvider] = useState<AIProvider | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up hover timeout on unmount
  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  // Use centralized hook - SINGLE SOURCE OF TRUTH
  const {
    providers: providersList,
    summary,
    isLoading,
    refresh,
  } = useNCOAIStatus({
    enablePolling: true,
    sortByPriority: false,  // Keep canonical order
  });

  // Convert array to object for compatibility
  const providers = useMemo(() => {
    const map: Record<string, typeof providersList[number]> = {};
    providersList.forEach(p => { map[p.provider] = p; });
    return map;
  }, [providersList]);

  const workingCount = summary.working;

  // Unique ID for this popover to distinguish from others
  const popoverId = 'ai-live-status';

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

  // Close expanded panel when clicking outside
  useEffect(() => {
    if (!expanded) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.ai-live-status')) {
        setExpanded(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [expanded]);

  // Notify other popovers when this one opens
  const handleToggleExpanded = useCallback(() => {
    const newExpanded = !expanded;
    setExpanded(newExpanded);
    if (newExpanded) {
      window.dispatchEvent(new CustomEvent('header-popover-open', { detail: { id: popoverId } }));
    }
  }, [expanded, popoverId]);

  // Handle provider click
  const handleProviderClick = useCallback((provider: AIProvider, status: AIProviderStatusType) => {
    if (status !== 'rate_limited' && status !== 'offline' && status !== 'error') {
      onProviderClick?.(provider);
    }
  }, [onProviderClick]);

  // Hover tooltip handlers
  const handleMouseEnter = useCallback((providerId: AIProvider, e: React.MouseEvent) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTooltipPos({
      top: rect.top,
      left: rect.left + rect.width / 2,
    });
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredProvider(providerId);
    }, 200);
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHoveredProvider(null);
  }, []);

  const hoveredProviderData = useMemo(() => {
    if (!hoveredProvider) return null;
    return providersList.find(p => p.provider === hoveredProvider) || null;
  }, [hoveredProvider, providersList]);

  const lastUpdateText = useMemo(() => {
    return new Date().toLocaleTimeString();
  }, [providersList]);

  const filteredProviders = useMemo(() => {
    return showDisabled ? providersList : providersList.filter(p => p.status !== 'offline' || p.isConnected);
  }, [providersList, showDisabled]);

  // Compact mode
  if (compact) {
    return (
      <div className="relative ai-live-status">
        <button
          onClick={handleToggleExpanded}
          className={`
            flex items-center gap-2 px-3 py-1.5 rounded-full
            bg-muted/50 hover:bg-muted transition-colors
            border border-border/50
            ${workingCount > 0 ? 'ring-2 ring-blue-500/50' : ''}
          `}
          title="AI 실시간 상태"
        >
          {workingCount > 0 ? (
            <Loader2 className="h-4 w-4 text-green-500 animate-spin" />
          ) : (
            <Activity className="h-4 w-4 text-cyan-500" />
          )}
          <div className="flex items-center gap-1.5">
            {summary.working > 0 && (
              <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                <Loader2 className="h-3 w-3 animate-spin" />
                {summary.working}
              </span>
            )}
            {summary.idle > 0 && (
              <span className="flex items-center gap-1 text-xs text-cyan-600 dark:text-cyan-400">
                <CheckCircle2 className="h-3 w-3" />
                {summary.idle}
              </span>
            )}
            {summary.rateLimited > 0 && (
              <span className="flex items-center gap-1 text-xs text-yellow-600 dark:text-yellow-400">
                <AlertTriangle className="h-3 w-3" />
                {summary.rateLimited}
              </span>
            )}
            {summary.offline > 0 && (
              <span className="flex items-center gap-1 text-xs text-gray-500">
                <WifiOff className="h-3 w-3" />
                {summary.offline}
              </span>
            )}
          </div>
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
              <h3 className="text-sm font-semibold">AI 실시간 상태</h3>
              <button
                onClick={() => refresh()}
                disabled={isLoading}
                className="p-1 hover:bg-muted rounded transition-colors"
                title="새로고침"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Summary - colors match AI_STATUS_COLORS */}
            <div className="flex items-center gap-3 mb-3 pb-3 border-b border-border text-xs flex-wrap">
              {summary.working > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-muted-foreground">{summary.working} 작업중</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-cyan-500" />
                <span className="text-muted-foreground">{summary.idle} 대기</span>
              </div>
              {summary.rateLimited > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  <span className="text-muted-foreground">{summary.rateLimited} 제한</span>
                </div>
              )}
              {summary.offline > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-gray-400" />
                  <span className="text-muted-foreground">{summary.offline} 오프라인</span>
                </div>
              )}
            </div>

            {/* Provider list */}
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {filteredProviders.map((provider) => {
                const displayName = AI_PROVIDER_DISPLAY_NAMES[provider.provider] || provider.provider;
                const statusLabel = AI_STATUS_LABELS[provider.status]?.ko || provider.status;
                const isClickable = provider.status !== 'rate_limited' && provider.status !== 'offline';

                return (
                  <div
                    key={provider.provider}
                    onClick={() => handleProviderClick(provider.provider, provider.status)}
                    onMouseEnter={(e) => handleMouseEnter(provider.provider, e)}
                    onMouseLeave={handleMouseLeave}
                    className={`
                      flex items-center justify-between p-2.5 rounded-lg border
                      ${getStatusBadgeClass(provider.status)}
                      ${provider.status === 'working' ? 'animate-pulse' : ''}
                      ${isClickable && onProviderClick ? 'cursor-pointer hover:opacity-80' : ''}
                      transition-all
                    `}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {/* Status dot */}
                      <div className="relative flex-shrink-0">
                        <div className={`w-2.5 h-2.5 rounded-full ${getDotColor(provider.status)}`} />
                        {provider.status === 'working' && (
                          <div className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${getDotColor(provider.status)} animate-ping`} />
                        )}
                      </div>
                      {/* Name + Active task */}
                      <div className="min-w-0">
                        <span className="font-medium text-sm">{displayName}</span>
                        {provider.activeTask && (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-green-400 truncate max-w-[180px]">
                              {provider.activeTask.prompt || provider.activeTask.taskName}
                            </span>
                            <span className="text-[9px] text-muted-foreground/70 flex items-center gap-0.5 flex-shrink-0">
                              <Clock className="w-2.5 h-2.5" />
                              {formatElapsed(provider.activeTask.startedAt)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {/* Queue length */}
                      {provider.queueLength > 0 && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                          {provider.queueLength}개 대기
                        </span>
                      )}
                      {/* Status badge */}
                      <span className="text-xs font-medium">
                        {statusLabel}
                      </span>
                      <StatusIcon status={provider.status} className="h-4 w-4" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-[10px] text-muted-foreground text-center mt-3 pt-2 border-t border-border">
              마지막 업데이트: {lastUpdateText}
            </div>
          </div>
        )}

        {/* Rich hover tooltip */}
        {hoveredProviderData && (
          <AIProviderTooltip provider={hoveredProviderData} position={tooltipPos} />
        )}
      </div>
    );
  }

  // Full mode
  return (
    <div className="bg-card rounded-lg border border-border shadow-sm">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          {workingCount > 0 ? (
            <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
          ) : (
            <Activity className="h-5 w-5 text-green-500" />
          )}
          <h2 className="font-semibold">AI 실시간 상태</h2>
          {workingCount > 0 && (
            <span className="text-sm text-blue-500 font-medium">
              {workingCount}개 작업 중
            </span>
          )}
        </div>
        <button
          onClick={() => refresh()}
          disabled={isLoading}
          className="p-2 hover:bg-muted rounded-lg transition-colors"
          title="새로고침"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Summary cards - colors match AI_STATUS_COLORS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 border-b border-border bg-muted/30">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-cyan-50 dark:bg-cyan-900/20">
          <CheckCircle2 className="h-5 w-5 text-cyan-500" />
          <div>
            <div className="text-xl font-bold text-cyan-700 dark:text-cyan-400">{summary.idle}</div>
            <div className="text-xs text-cyan-600 dark:text-cyan-500">대기 중</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
          <Loader2 className={`h-5 w-5 text-green-500 ${summary.working > 0 ? 'animate-spin' : ''}`} />
          <div>
            <div className="text-xl font-bold text-green-700 dark:text-green-400">{summary.working}</div>
            <div className="text-xs text-green-600 dark:text-green-500">작업 중</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20">
          <AlertTriangle className="h-5 w-5 text-yellow-500" />
          <div>
            <div className="text-xl font-bold text-yellow-700 dark:text-yellow-400">{summary.rateLimited}</div>
            <div className="text-xs text-yellow-600 dark:text-yellow-500">제한됨</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-gray-50 dark:bg-card/50">
          <WifiOff className="h-5 w-5 text-gray-500" />
          <div>
            <div className="text-xl font-bold text-gray-700 dark:text-gray-400">{summary.offline}</div>
            <div className="text-xs text-gray-600 dark:text-gray-500">오프라인</div>
          </div>
        </div>
      </div>

      {/* Provider grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
        {filteredProviders.map((provider) => {
          const displayName = AI_PROVIDER_DISPLAY_NAMES[provider.provider] || provider.provider;
          const statusLabel = AI_STATUS_LABELS[provider.status]?.ko || provider.status;
          const isClickable = provider.status !== 'rate_limited' && provider.status !== 'offline';

          return (
            <div
              key={provider.provider}
              onClick={() => handleProviderClick(provider.provider, provider.status)}
              className={`
                p-4 rounded-lg border-2 transition-all
                ${provider.status === 'working'
                  ? 'border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-900/20'
                  : provider.status === 'idle'
                  ? 'border-cyan-300 dark:border-cyan-700 bg-cyan-50 dark:bg-cyan-900/20'
                  : provider.status === 'rate_limited'
                  ? 'border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20'
                  : 'border-gray-200 dark:border-border bg-gray-50 dark:bg-card/50'
                }
                ${isClickable && onProviderClick ? 'cursor-pointer hover:shadow-md' : ''}
              `}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <div className={`w-3 h-3 rounded-full ${getDotColor(provider.status)}`} />
                    {provider.status === 'working' && (
                      <div className={`absolute inset-0 w-3 h-3 rounded-full ${getDotColor(provider.status)} animate-ping`} />
                    )}
                  </div>
                  <span className="font-semibold">{displayName}</span>
                </div>
                <StatusIcon status={provider.status} className="h-5 w-5" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">상태</span>
                  <span className={`
                    text-sm font-medium px-2 py-0.5 rounded
                    ${getStatusBadgeClass(provider.status)}
                  `}>
                    {statusLabel}
                  </span>
                </div>

                {provider.queueLength > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">대기열</span>
                    <span className="text-sm font-medium">{provider.queueLength}개</span>
                  </div>
                )}

                {provider.completedTasks > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">완료</span>
                    <span className="text-sm font-medium">{provider.completedTasks}개</span>
                  </div>
                )}

                {provider.activeTask && (
                  <div className="pt-2 border-t border-border/50">
                    <div className="flex items-center gap-1.5 text-xs text-blue-500 mb-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span className="font-medium">현재 작업</span>
                      <span className="ml-auto text-[10px] text-muted-foreground flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" />
                        {formatElapsed(provider.activeTask.startedAt)}
                      </span>
                    </div>
                    <div className="text-xs truncate bg-black/5 dark:bg-white/5 px-2 py-1 rounded">
                      {provider.activeTask.prompt || provider.activeTask.taskName}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-xs text-muted-foreground text-center p-3 border-t border-border bg-muted/20">
        마지막 업데이트: {lastUpdateText} | 자동 새로고침 3초
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  return (
    prevProps.compact === nextProps.compact &&
    prevProps.showDisabled === nextProps.showDisabled &&
    prevProps.onProviderClick === nextProps.onProviderClick
  );
});

export default AILiveStatus;
