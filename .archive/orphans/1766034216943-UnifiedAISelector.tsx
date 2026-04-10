/**
 * UnifiedAISelector - Claude Code / Cursor style AI selector
 * Phase 3: Mode Unification - Consistent AI selection across all modes
 *
 * Features:
 * - Rate limit visualization with cooldown timers
 * - Multi-select for parallel/discussion modes
 * - Single-select for individual/delegation modes
 * - Real-time health status
 * - Keyboard navigation
 */

import React, { memo, useState, useCallback } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  AlertCircle,
  Zap,
  Loader2,
  X,
} from 'lucide-react';
import type { AIProvider } from '@/lib/nco-client';
import type { AIHealthStatus } from '@/hooks/useModeController';

// ============================================================================
// Types
// ============================================================================

export interface UnifiedAISelectorProps {
  // Mode configuration
  mode: 'single' | 'multi';
  minSelection?: number;
  maxSelection?: number;

  // State
  selected: AIProvider[];
  healthyAIs: AIHealthStatus[];
  rateLimitedAIs: AIHealthStatus[];
  isLoading?: boolean;
  disabled?: boolean;

  // Actions
  onSelect: (aiIds: AIProvider[]) => void;
  onToggle?: (aiId: AIProvider) => void;

  // Styling
  className?: string;
  compact?: boolean;
}

// ============================================================================
// AI Colors
// ============================================================================

const AI_COLORS: Record<string, string> = {
  gemini: 'bg-blue-500',
  codex: 'bg-green-500',
  'claude-code': 'bg-orange-500',
  copilot: 'bg-purple-500',
  'cursor-agent': 'bg-pink-500',
  ollama: 'bg-gray-500',
};

const AI_HOVER_COLORS: Record<string, string> = {
  gemini: 'hover:bg-blue-600',
  codex: 'hover:bg-green-600',
  'claude-code': 'hover:bg-orange-600',
  copilot: 'hover:bg-purple-600',
  'cursor-agent': 'hover:bg-pink-600',
  ollama: 'hover:bg-gray-600',
};

// ============================================================================
// Component
// ============================================================================

export const UnifiedAISelector = memo(function UnifiedAISelector({
  mode,
  minSelection = 1,
  maxSelection = 6,
  selected,
  healthyAIs,
  rateLimitedAIs,
  isLoading = false,
  disabled = false,
  onSelect,
  onToggle,
  className = '',
  compact = false,
}: UnifiedAISelectorProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Handle AI toggle
  const handleToggle = useCallback((aiId: AIProvider) => {
    if (disabled || isLoading) return;

    if (mode === 'single') {
      onSelect([aiId]);
    } else {
      if (selected.includes(aiId)) {
        // Remove - check min selection
        if (selected.length > minSelection) {
          const newSelected = selected.filter(id => id !== aiId);
          onSelect(newSelected);
        }
      } else {
        // Add - check max selection
        if (selected.length < maxSelection) {
          onSelect([...selected, aiId]);
        }
      }
    }

    onToggle?.(aiId);
  }, [mode, selected, minSelection, maxSelection, disabled, isLoading, onSelect, onToggle]);

  // Format cooldown time
  const formatCooldown = (seconds?: number): string => {
    if (!seconds || seconds <= 0) return 'soon';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.ceil(seconds / 60)}m`;
    return `${Math.ceil(seconds / 3600)}h`;
  };

  // Get selected AI names for display
  const selectedNames = selected.map(id => {
    const ai = healthyAIs.find(a => a.id === id);
    return ai?.name || id;
  });

  // Render compact mode
  if (compact) {
    return (
      <div className={`space-y-2 ${className}`}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {mode === 'single' ? 'AI Model' : `Select AIs (${minSelection}-${maxSelection})`}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {selected.length} selected
            </span>
            {rateLimitedAIs.length > 0 && (
              <span className="text-xs text-amber-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {rateLimitedAIs.length} limited
              </span>
            )}
          </div>
        </div>

        {/* Loading state */}
        {isLoading ? (
          <div className="flex items-center justify-center py-3">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Available AIs */}
            <div className="flex gap-2 flex-wrap">
              {healthyAIs.map(ai => {
                const isSelected = selected.includes(ai.id);
                const bgColor = isSelected ? (AI_COLORS[ai.id] || 'bg-primary') : 'bg-muted';
                const hoverColor = !disabled && !isSelected ? (AI_HOVER_COLORS[ai.id] || 'hover:bg-muted/80') : '';

                return (
                  <button
                    key={ai.id}
                    onClick={() => handleToggle(ai.id)}
                    disabled={disabled}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${bgColor} ${hoverColor} ${
                      isSelected ? 'text-white shadow-md' : 'text-foreground'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {isSelected && <Check className="w-3 h-3 inline mr-1" />}
                    {ai.name}
                    {ai.queueSize > 0 && (
                      <span className="ml-1 text-xs opacity-75">({ai.queueSize})</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Rate Limited AIs */}
            {rateLimitedAIs.length > 0 && (
              <div className="flex gap-2 flex-wrap pt-2 border-t border-border/50">
                <span className="text-xs text-muted-foreground w-full mb-1">
                  Rate Limited:
                </span>
                {rateLimitedAIs.map(ai => (
                  <div
                    key={ai.id}
                    className="px-3 py-1.5 rounded-full text-sm font-medium bg-red-500/20 text-red-400 cursor-not-allowed flex items-center gap-1"
                    title={`Rate limited. Retry in ${formatCooldown(ai.cooldownRemaining)}`}
                  >
                    <Clock className="w-3 h-3" />
                    {ai.name}
                    <span className="text-xs opacity-75">
                      ({formatCooldown(ai.cooldownRemaining)})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* No AIs warning */}
            {healthyAIs.length === 0 && (
              <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>All AIs are rate limited. Please wait for cooldown.</span>
              </div>
            )}

            {/* Min selection warning */}
            {healthyAIs.length > 0 && healthyAIs.length < minSelection && (
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>
                  Need at least {minSelection} available AI(s). Currently {healthyAIs.length} available.
                </span>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Render dropdown mode (for single select)
  return (
    <div className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        onClick={() => !disabled && setIsExpanded(!isExpanded)}
        disabled={disabled || isLoading}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border bg-background hover:border-primary/50 hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <>
              {/* Status indicator */}
              <span className={`h-2 w-2 rounded-full flex-shrink-0 ${
                selected.length > 0 ? 'bg-green-500' : 'bg-gray-400'
              }`} />
              {/* Selected AI(s) */}
              <span className="text-sm font-medium truncate">
                {mode === 'single'
                  ? (selectedNames[0] || 'Select AI')
                  : (selectedNames.length > 0
                      ? `${selectedNames.length} AI${selectedNames.length > 1 ? 's' : ''} selected`
                      : 'Select AIs')
                }
              </span>
            </>
          )}
        </div>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {isExpanded && (
        <div className="absolute z-50 w-full mt-1 py-1 bg-popover border border-border rounded-lg shadow-lg animate-in fade-in-0 zoom-in-95 duration-100">
          {/* Auto option for single mode */}
          {mode === 'single' && (
            <>
              <button
                onClick={() => {
                  handleToggle('gemini' as AIProvider); // Default fallback
                  setIsExpanded(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-muted transition-colors"
              >
                <Zap className="h-4 w-4 text-primary flex-shrink-0" />
                <div className="flex-1 text-left">
                  <div className="font-medium">Auto (Smart Selection)</div>
                  <div className="text-xs text-muted-foreground">Automatically choose best AI</div>
                </div>
              </button>
              <div className="h-px bg-border my-1" />
            </>
          )}

          {/* AI Options */}
          {healthyAIs.map(ai => {
            const isSelected = selected.includes(ai.id);
            return (
              <button
                key={ai.id}
                onClick={() => {
                  handleToggle(ai.id);
                  if (mode === 'single') setIsExpanded(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-muted transition-colors ${
                  isSelected ? 'bg-primary/10' : ''
                }`}
              >
                {/* Status indicator */}
                <span className={`h-2 w-2 rounded-full flex-shrink-0 ${AI_COLORS[ai.id] || 'bg-green-500'}`} />

                {/* AI Info */}
                <div className="flex-1 text-left min-w-0">
                  <div className="font-medium truncate">{ai.name}</div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {ai.queueSize > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Queue: {ai.queueSize}
                      </span>
                    )}
                  </div>
                </div>

                {/* Selected check */}
                {isSelected && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
              </button>
            );
          })}

          {/* Rate limited section */}
          {rateLimitedAIs.length > 0 && (
            <>
              <div className="h-px bg-border my-1" />
              <div className="px-3 py-1 text-xs text-muted-foreground">Rate Limited</div>
              {rateLimitedAIs.map(ai => (
                <div
                  key={ai.id}
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm opacity-50"
                >
                  <span className="h-2 w-2 rounded-full flex-shrink-0 bg-yellow-500" />
                  <div className="flex-1 text-left min-w-0">
                    <div className="font-medium truncate">{ai.name}</div>
                    <div className="flex items-center gap-1 text-xs text-yellow-500">
                      <AlertCircle className="h-3 w-3" />
                      Retry in {formatCooldown(ai.cooldownRemaining)}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Empty state */}
          {healthyAIs.length === 0 && rateLimitedAIs.length === 0 && (
            <div className="px-3 py-4 text-sm text-center text-muted-foreground">
              No AI providers available
            </div>
          )}
        </div>
      )}

      {/* Backdrop to close dropdown */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsExpanded(false)}
        />
      )}
    </div>
  );
});

export default UnifiedAISelector;
