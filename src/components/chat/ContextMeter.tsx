/**
 * ContextMeter - Visual Token Usage Indicator
 *
 * Features:
 * - Real-time token usage display
 * - Color-coded status (green/yellow/red)
 * - Progress bar visualization
 * - Detailed breakdown on click
 * - Model-specific context limits
 * - Cost estimation
 */

import React, { useState, useMemo } from 'react';
import { Gauge, ChevronDown, ChevronUp, AlertTriangle, Info } from 'lucide-react';
import { type TokenCountResult, type ModelType, MODEL_CONFIGS, formatTokenCount, formatCost } from '@/lib/ai/token-counter';

export interface ContextBreakdown {
  label: string;
  tokens: number;
  percentage: number;
  color?: string;
}

interface ContextMeterProps {
  currentTokens: number;
  maxTokens?: number;
  model?: ModelType;
  breakdown?: ContextBreakdown[];
  cost?: number;
  onModelChange?: (model: ModelType) => void;
  className?: string;
}

export default function ContextMeter({
  currentTokens,
  maxTokens,
  model = 'auto',
  breakdown = [],
  cost,
  onModelChange,
  className = '',
}: ContextMeterProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  // Get model config
  const modelConfig = MODEL_CONFIGS[model];
  const contextLimit = maxTokens || modelConfig.contextWindow;

  // Calculate percentage and status
  const percentage = (currentTokens / contextLimit) * 100;
  const status = useMemo(() => {
    if (percentage >= 90) return 'critical';
    if (percentage >= 75) return 'warning';
    if (percentage >= 50) return 'caution';
    return 'good';
  }, [percentage]);

  // Status colors
  const statusColors = {
    good: {
      bg: 'bg-green-500',
      text: 'text-green-600',
      border: 'border-green-500',
      light: 'bg-green-50',
    },
    caution: {
      bg: 'bg-blue-500',
      text: 'text-blue-600',
      border: 'border-blue-500',
      light: 'bg-blue-50',
    },
    warning: {
      bg: 'bg-yellow-500',
      text: 'text-yellow-600',
      border: 'border-yellow-500',
      light: 'bg-yellow-50',
    },
    critical: {
      bg: 'bg-red-500',
      text: 'text-red-600',
      border: 'border-red-500',
      light: 'bg-red-50',
    },
  };

  const colors = statusColors[status];

  // Status messages
  const statusMessages = {
    good: 'Context usage is healthy',
    caution: 'Context usage is moderate',
    warning: 'Context usage is high',
    critical: 'Context usage is critical',
  };

  // Calculate remaining tokens
  const remainingTokens = contextLimit - currentTokens;

  return (
    <div className={`relative ${className}`}>
      {/* Main meter display */}
      <div
        className="flex items-center gap-3 p-3 bg-muted/30 border border-border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        {/* Icon */}
        <div className={`flex-shrink-0 ${colors.text}`}>
          <Gauge className="h-5 w-5" />
        </div>

        {/* Progress bar */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-foreground">
              Context Usage
            </span>
            <span className={`text-xs font-semibold ${colors.text}`}>
              {percentage.toFixed(0)}%
            </span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full ${colors.bg} transition-all duration-300`}
              style={{ width: `${Math.min(100, percentage)}%` }}
            />
          </div>
        </div>

        {/* Token count */}
        <div className="flex-shrink-0 text-right">
          <div className="text-sm font-semibold text-foreground">
            {formatTokenCount(currentTokens)}
          </div>
          <div className="text-xs text-muted-foreground">
            / {formatTokenCount(contextLimit)}
          </div>
        </div>

        {/* Expand icon */}
        <div className="flex-shrink-0 text-muted-foreground">
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </div>
      </div>

      {/* Tooltip */}
      {showTooltip && !isExpanded && (
        <div className="absolute z-50 top-full mt-2 left-0 right-0 p-3 bg-popover border border-border rounded-lg shadow-lg">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{statusMessages[status]}</span>
            </div>
            <div className="text-xs text-muted-foreground space-y-1">
              <div>Current: {formatTokenCount(currentTokens)}</div>
              <div>Remaining: {formatTokenCount(remainingTokens)}</div>
              <div>Model: {modelConfig.name}</div>
              {cost !== undefined && (
                <div>Estimated cost: {formatCost(cost)}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Expanded breakdown */}
      {isExpanded && (
        <div className="mt-3 p-4 bg-background border border-border rounded-lg space-y-4">
          {/* Status message */}
          <div className={`flex items-center gap-2 p-2 ${colors.light} rounded`}>
            {status === 'critical' || status === 'warning' ? (
              <AlertTriangle className={`h-4 w-4 ${colors.text}`} />
            ) : (
              <Info className={`h-4 w-4 ${colors.text}`} />
            )}
            <span className={`text-sm font-medium ${colors.text}`}>
              {statusMessages[status]}
            </span>
          </div>

          {/* Detailed stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Current Tokens</div>
              <div className="text-sm font-semibold text-foreground">
                {formatTokenCount(currentTokens)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Remaining Tokens</div>
              <div className="text-sm font-semibold text-foreground">
                {formatTokenCount(remainingTokens)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Context Limit</div>
              <div className="text-sm font-semibold text-foreground">
                {formatTokenCount(contextLimit)}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">Usage</div>
              <div className={`text-sm font-semibold ${colors.text}`}>
                {percentage.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Cost estimation */}
          {cost !== undefined && (
            <div className="pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Estimated Cost</span>
                <span className="text-sm font-semibold text-foreground">
                  {formatCost(cost)}
                </span>
              </div>
            </div>
          )}

          {/* Context breakdown */}
          {breakdown.length > 0 && (
            <div className="pt-3 border-t border-border">
              <div className="text-xs font-medium text-foreground mb-2">
                Context Breakdown
              </div>
              <div className="space-y-2">
                {breakdown.map((item, index) => (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="font-medium text-foreground">
                        {formatTokenCount(item.tokens)} ({item.percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.color || 'bg-primary'}`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Model selector */}
          {onModelChange && (
            <div className="pt-3 border-t border-border">
              <div className="text-xs font-medium text-foreground mb-2">
                Model Selection
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(MODEL_CONFIGS)
                  .filter(([key]) => key !== 'auto')
                  .map(([key, config]) => (
                    <button
                      key={key}
                      onClick={() => onModelChange(key as ModelType)}
                      className={`px-3 py-2 text-xs rounded border transition-colors ${
                        model === key
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background hover:bg-muted border-border'
                      }`}
                    >
                      <div className="font-medium">{config.name.split(' ')[0]}</div>
                      <div className="text-[10px] opacity-70">
                        {formatTokenCount(config.contextWindow)}
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Warnings */}
          {percentage >= 90 && (
            <div className="pt-3 border-t border-border">
              <div className="flex items-start gap-2 p-2 bg-red-50 rounded">
                <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5" />
                <div className="flex-1 text-xs text-red-600">
                  <div className="font-medium mb-1">Context limit approaching</div>
                  <div className="opacity-80">
                    Consider removing less relevant files or using a model with a larger context window.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Compact Context Meter - Minimal version for tight spaces
 */
interface CompactContextMeterProps {
  currentTokens: number;
  maxTokens?: number;
  model?: ModelType;
  className?: string;
}

export function CompactContextMeter({
  currentTokens,
  maxTokens,
  model = 'auto',
  className = '',
}: CompactContextMeterProps) {
  const modelConfig = MODEL_CONFIGS[model];
  const contextLimit = maxTokens || modelConfig.contextWindow;
  const percentage = (currentTokens / contextLimit) * 100;

  const getColor = () => {
    if (percentage >= 90) return 'text-red-600 bg-red-500';
    if (percentage >= 75) return 'text-yellow-600 bg-yellow-500';
    if (percentage >= 50) return 'text-blue-600 bg-blue-500';
    return 'text-green-600 bg-green-500';
  };

  const [textColor, barColor] = getColor().split(' ');

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Gauge className={`h-3.5 w-3.5 ${textColor}`} />
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all duration-300`}
          style={{ width: `${Math.min(100, percentage)}%` }}
        />
      </div>
      <span className={`text-xs font-medium ${textColor}`}>
        {percentage.toFixed(0)}%
      </span>
    </div>
  );
}

/**
 * Context Meter Badge - Minimal badge version
 */
interface ContextMeterBadgeProps {
  currentTokens: number;
  maxTokens?: number;
  model?: ModelType;
  className?: string;
}

export function ContextMeterBadge({
  currentTokens,
  maxTokens,
  model = 'auto',
  className = '',
}: ContextMeterBadgeProps) {
  const modelConfig = MODEL_CONFIGS[model];
  const contextLimit = maxTokens || modelConfig.contextWindow;
  const percentage = (currentTokens / contextLimit) * 100;

  const getBadgeColor = () => {
    if (percentage >= 90) return 'bg-red-100 text-red-700 border-red-300';
    if (percentage >= 75) return 'bg-yellow-100 text-yellow-700 border-yellow-300';
    if (percentage >= 50) return 'bg-blue-100 text-blue-700 border-blue-300';
    return 'bg-green-100 text-green-700 border-green-300';
  };

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs font-medium ${getBadgeColor()} ${className}`}
      title={`${formatTokenCount(currentTokens)} / ${formatTokenCount(contextLimit)}`}
    >
      <Gauge className="h-3 w-3" />
      <span>{percentage.toFixed(0)}%</span>
    </div>
  );
}
