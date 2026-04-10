/**
 * AISwitchModal Component
 *
 * Modal for selecting an alternative AI when current AI is rate limited
 *
 * Features:
 * - Shows all available AIs with their status
 * - Displays speed indicators and queue lengths
 * - Allows user to select replacement AI
 * - Shows comparison between current and new AI
 *
 * @module ai/AISwitchModal
 * @version 1.0.0
 */

import { useState, useEffect, useCallback } from 'react';
import {
  X, ArrowRight, AlertTriangle, Clock, CheckCircle2,
  Gauge, Users, Zap, Timer
} from 'lucide-react';
import { useNCORateLimits, type AIProvider, AI_PROVIDER_DISPLAY_NAMES } from '@/plugins/rate-limits';
import { extractProviderId } from '@/lib/daemon-utils';
import { daemonStore } from '@/stores/daemon-store';

interface AISwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAI: AIProvider;
  onSwitch: (newAI: AIProvider) => void;
  reason?: 'rate_limit' | 'error' | 'manual';
}

interface AIStats {
  avgResponseTime: number;
  queueLength: number;
  successRate: number;
}

function formatTime(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatCooldown(ms: number): string {
  if (ms <= 0) return '';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

export function AISwitchModal({
  isOpen,
  onClose,
  currentAI,
  onSwitch,
  reason = 'rate_limit',
}: AISwitchModalProps) {
  const {
    availableProviders,
    limitedProviders,
    isRateLimited,
    getRemainingCooldown,
  } = useNCORateLimits();

  const [selectedAI, setSelectedAI] = useState<AIProvider | null>(null);
  const [aiStats, setAiStats] = useState<Record<AIProvider, AIStats>>({} as Record<AIProvider, AIStats>);
  const [cooldowns, setCooldowns] = useState<Record<AIProvider, number>>({} as Record<AIProvider, number>);

  // Extract AI stats from daemon store state
  const extractStatsFromState = useCallback((state: ReturnType<typeof daemonStore.getState>) => {
    const stats: Record<AIProvider, AIStats> = {} as Record<AIProvider, AIStats>;

    // Extract daemon stats from workspaces
    state.workspaces.forEach(workspace => {
      workspace.daemons.forEach(daemon => {
        const provider = extractProviderId(daemon.name) as AIProvider;
        if (provider && daemonStore.isAIWorker(daemon)) {
          // Mock avg_response_time from queue_length (temporary - backend should provide this)
          const avgResponseTime = daemon.queue_length > 0 ? daemon.queue_length * 1000 : 2000;

          stats[provider] = {
            avgResponseTime,
            queueLength: daemon.queue_length || 0,
            successRate: 100, // Default success rate
          };
        }
      });
    });

    return stats;
  }, []);

  // Subscribe to daemon store for AI stats (replaces direct API calls)
  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = daemonStore.subscribe((state) => {
      const stats = extractStatsFromState(state);
      setAiStats(stats);
    });

    // Start polling if not already started
    daemonStore.startPolling(10000);

    return () => {
      unsubscribe();
    };
  }, [isOpen, extractStatsFromState]);

  // Update cooldowns
  useEffect(() => {
    if (!isOpen) return;

    const updateCooldowns = () => {
      const newCooldowns: Record<AIProvider, number> = {} as Record<AIProvider, number>;
      for (const provider of Object.keys(AI_PROVIDER_DISPLAY_NAMES) as AIProvider[]) {
        newCooldowns[provider] = getRemainingCooldown(provider);
      }
      setCooldowns(newCooldowns);
    };

    updateCooldowns();
    const interval = setInterval(updateCooldowns, 1000);
    return () => clearInterval(interval);
  }, [isOpen, getRemainingCooldown]);

  // Auto-select first available AI on open
  useEffect(() => {
    if (isOpen && availableProviders.length > 0 && !selectedAI) {
      const first = availableProviders.find(p => p !== currentAI);
      if (first) setSelectedAI(first);
    }
  }, [isOpen, availableProviders, currentAI, selectedAI]);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      setSelectedAI(null);
    }
  }, [isOpen]);

  const handleSwitch = () => {
    if (selectedAI) {
      onSwitch(selectedAI);
      onClose();
    }
  };

  if (!isOpen) return null;

  const reasonText = {
    rate_limit: 'Rate Limited',
    error: 'Error',
    manual: 'Manual Switch',
  };

  const allProviders = Object.keys(AI_PROVIDER_DISPLAY_NAMES) as AIProvider[];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-popover border border-border rounded-xl shadow-xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-500/10 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
            </div>
            <div>
              <h2 className="font-semibold">Switch AI Provider</h2>
              <p className="text-sm text-muted-foreground">
                {AI_PROVIDER_DISPLAY_NAMES[currentAI]} - {reasonText[reason]}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Current AI status */}
        <div className="p-4 bg-muted/30 border-b border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Current:</span>
              <span className="font-medium">{AI_PROVIDER_DISPLAY_NAMES[currentAI]}</span>
            </div>
            {cooldowns[currentAI] > 0 && (
              <div className="flex items-center gap-1.5 text-sm text-yellow-600 dark:text-yellow-400">
                <Timer className="h-4 w-4" />
                <span>Retry in {formatCooldown(cooldowns[currentAI])}</span>
              </div>
            )}
          </div>
        </div>

        {/* AI List */}
        <div className="p-4 max-h-80 overflow-y-auto">
          <div className="text-sm font-medium mb-3">Select Replacement AI:</div>

          <div className="space-y-2">
            {allProviders.filter(p => p !== currentAI).map((provider) => {
              const limited = isRateLimited(provider);
              const stats = aiStats[provider];
              const cooldown = cooldowns[provider] || 0;
              const isSelected = selectedAI === provider;

              return (
                <button
                  key={provider}
                  onClick={() => !limited && setSelectedAI(provider)}
                  disabled={limited}
                  className={`
                    w-full flex items-center justify-between p-3 rounded-lg border
                    transition-all duration-200
                    ${limited
                      ? 'bg-muted/30 border-border opacity-60 cursor-not-allowed'
                      : isSelected
                      ? 'bg-primary/10 border-primary ring-2 ring-primary/20'
                      : 'bg-card border-border hover:border-primary/50 cursor-pointer'
                    }
                  `}
                >
                  <div className="flex items-center gap-3">
                    {/* Status indicator */}
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        limited ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                    />
                    {/* Name */}
                    <div className="text-left">
                      <div className="font-medium">
                        {AI_PROVIDER_DISPLAY_NAMES[provider]}
                      </div>
                      {limited && cooldown > 0 && (
                        <div className="text-xs text-yellow-600 dark:text-yellow-400 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatCooldown(cooldown)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Stats */}
                  {!limited && stats && (
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      {stats.avgResponseTime > 0 && (
                        <div className="flex items-center gap-1" title="Avg response time">
                          <Gauge className="h-3 w-3" />
                          {formatTime(stats.avgResponseTime)}
                        </div>
                      )}
                      {stats.queueLength > 0 && (
                        <div className="flex items-center gap-1" title="Queue length">
                          <Users className="h-3 w-3" />
                          {stats.queueLength}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Selected indicator */}
                  {isSelected && (
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  )}
                </button>
              );
            })}
          </div>

          {availableProviders.filter(p => p !== currentAI).length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-yellow-500" />
              <p className="text-sm">All AI providers are currently rate limited.</p>
              <p className="text-xs mt-1">Please wait for cooldowns to expire.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-border bg-muted/20">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Cancel
          </button>

          <button
            onClick={handleSwitch}
            disabled={!selectedAI}
            className={`
              flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm
              transition-all duration-200
              ${selectedAI
                ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                : 'bg-muted text-muted-foreground cursor-not-allowed'
              }
            `}
          >
            <Zap className="h-4 w-4" />
            Switch to {selectedAI ? AI_PROVIDER_DISPLAY_NAMES[selectedAI] : '...'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default AISwitchModal;
