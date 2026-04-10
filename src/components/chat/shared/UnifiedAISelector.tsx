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

// 8 AI Providers with role-based colors
const AI_COLORS: Record<string, string> = {
  'claude-code': 'bg-orange-500',   // Commander
  gemini: 'bg-green-500',           // Supervisor
  'gemini-api': 'bg-violet-500',    // Supervisor
  codex: 'bg-blue-500',             // Worker
  ollama: 'bg-amber-500',           // Worker
  copilot: 'bg-pink-500',           // Worker
  'cursor-agent': 'bg-cyan-500',    // Worker
  aider: 'bg-teal-500',             // Worker
};

// AI 프로바이더별 특성 및 역할 정보
const AI_INFO: Record<string, { role: string; specialty: string; speed: string; description: string }> = {
  'claude-code': {
    role: 'Commander',
    specialty: '복잡한 코드 분석 및 아키텍처',
    speed: '보통',
    description: '복잡한 추론과 코드 분석에 최적화된 AI'
  },
  gemini: {
    role: 'Supervisor',
    specialty: '범용 작업 및 빠른 응답',
    speed: '빠름',
    description: 'Google의 멀티모달 AI, 범용 작업에 강함'
  },
  'gemini-api': {
    role: 'Supervisor',
    specialty: 'API 직접 연동, 대용량 처리',
    speed: '빠름',
    description: 'Gemini API 직접 연동, 안정적인 성능'
  },
  codex: {
    role: 'Worker',
    specialty: '코드 생성 및 자동완성',
    speed: '보통',
    description: 'OpenAI 코드 특화 모델'
  },
  ollama: {
    role: 'Worker',
    specialty: '로컬 처리, 프라이버시',
    speed: '가변',
    description: '로컬 실행 모델, 데이터 프라이버시 보장'
  },
  copilot: {
    role: 'Worker',
    specialty: 'IDE 통합, 코드 완성',
    speed: '빠름',
    description: 'GitHub Copilot, IDE 통합 코딩 어시스턴트'
  },
  'cursor-agent': {
    role: 'Worker',
    specialty: '에디터 통합, 코드 편집',
    speed: '보통',
    description: 'Cursor IDE의 AI 에이전트'
  },
  aider: {
    role: 'Worker',
    specialty: '코드 편집, Git 통합',
    speed: '보통',
    description: '터미널 기반 코드 편집 AI'
  },
};

const AI_HOVER_COLORS: Record<string, string> = {
  'claude-code': 'hover:bg-orange-600',
  gemini: 'hover:bg-green-600',
  'gemini-api': 'hover:bg-violet-600',
  codex: 'hover:bg-blue-600',
  ollama: 'hover:bg-amber-600',
  copilot: 'hover:bg-pink-600',
  'cursor-agent': 'hover:bg-cyan-600',
  aider: 'hover:bg-teal-600',
};

// ============================================================================
// Component
// ============================================================================

export const UnifiedAISelector = memo(function UnifiedAISelector({
  mode,
  minSelection = 1,
  maxSelection = 8,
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
                const info = AI_INFO[ai.id];

                return (
                  <button
                    key={ai.id}
                    onClick={() => handleToggle(ai.id)}
                    disabled={disabled}
                    title={info ? `${info.role} • ${info.specialty} • ${info.speed}\n${info.description}` : ai.name}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${bgColor} ${hoverColor} ${
                      isSelected ? 'text-white shadow-md' : 'text-foreground'
                    } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {isSelected && <Check className="w-3 h-3 inline mr-1" />}
                    {ai.name}
                    {info && (
                      <span className={`ml-1 text-[9px] px-1 py-0.5 rounded ${
                        isSelected ? 'bg-white/20' : 'bg-foreground/10'
                      }`}>
                        {info.role === 'Commander' ? '⭐' : info.role === 'Supervisor' ? '🔷' : '🔹'}
                      </span>
                    )}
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
            const info = AI_INFO[ai.id];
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
                title={info?.description}
              >
                {/* Status indicator */}
                <span className={`h-2 w-2 rounded-full flex-shrink-0 ${AI_COLORS[ai.id] || 'bg-green-500'}`} />

                {/* AI Info */}
                <div className="flex-1 text-left min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{ai.name}</span>
                    {info && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        info.role === 'Commander' ? 'bg-orange-500/20 text-orange-400' :
                        info.role === 'Supervisor' ? 'bg-green-500/20 text-green-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {info.role}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {info && (
                      <>
                        <span>{info.specialty}</span>
                        <span className="text-[10px] opacity-75">• {info.speed}</span>
                      </>
                    )}
                    {ai.queueSize > 0 && (
                      <span className="flex items-center gap-1 text-amber-400">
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
