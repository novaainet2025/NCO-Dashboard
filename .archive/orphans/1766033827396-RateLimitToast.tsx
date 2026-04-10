/**
 * RateLimitToast Component
 *
 * Specialized toast notifications for Rate Limit events
 * Automatically triggers when an AI provider hits rate limits
 *
 * Features:
 * - Auto-show when rate limit detected
 * - Shows cooldown timer
 * - Suggests available alternatives
 * - Option to switch to another AI
 *
 * @module ai/RateLimitToast
 * @version 1.0.0
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { X, AlertTriangle, Clock, ArrowRight, RefreshCw } from 'lucide-react';
import { type AIProvider, AI_PROVIDER_DISPLAY_NAMES } from '@/plugins/rate-limits';
import { useNCORateLimits } from '@/plugins/rate-limits';

interface RateLimitToastProps {
  onSwitchAI?: (from: AIProvider, to: AIProvider) => void;
  autoHideDuration?: number; // ms, 0 = never auto-hide
  maxToasts?: number;
}

interface ToastData {
  id: string;
  provider: AIProvider;
  cooldownMs: number;
  timestamp: number;
  dismissed: boolean;
}

function formatCooldown(ms: number): string {
  if (ms <= 0) return 'Ready';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

export function RateLimitToast({
  onSwitchAI,
  autoHideDuration = 15000,
  maxToasts = 3,
}: RateLimitToastProps) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const { availableProviders, getRemainingCooldown, limitedProviders } = useNCORateLimits();
  const prevLimitedRef = useRef<AIProvider[]>([]);

  // Track newly rate limited providers
  useEffect(() => {
    const prevLimited = prevLimitedRef.current;
    const newlyLimited = limitedProviders.filter(p => !prevLimited.includes(p));

    for (const provider of newlyLimited) {
      const newToast: ToastData = {
        id: `${provider}-${Date.now()}`,
        provider,
        cooldownMs: getRemainingCooldown(provider),
        timestamp: Date.now(),
        dismissed: false,
      };

      setToasts((prev) => {
        // Remove existing toast for same provider
        const filtered = prev.filter((t) => t.provider !== provider);
        // Add new toast at the beginning
        const updated = [newToast, ...filtered];
        // Keep only max toasts
        return updated.slice(0, maxToasts);
      });
    }

    // Remove toasts for providers that are no longer limited
    const clearedProviders = prevLimited.filter(p => !limitedProviders.includes(p));
    if (clearedProviders.length > 0) {
      setToasts((prev) =>
        prev.filter((t) => !clearedProviders.includes(t.provider))
      );
    }

    prevLimitedRef.current = limitedProviders;
  }, [limitedProviders, getRemainingCooldown, maxToasts]);

  // Update cooldowns every second
  useEffect(() => {
    const interval = setInterval(() => {
      setToasts((prev) =>
        prev.map((toast) => ({
          ...toast,
          cooldownMs: getRemainingCooldown(toast.provider),
        })).filter((t) => t.cooldownMs > 0 || Date.now() - t.timestamp < 5000)
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [getRemainingCooldown]);

  // Auto-hide toasts
  useEffect(() => {
    if (autoHideDuration <= 0) return;

    const interval = setInterval(() => {
      setToasts((prev) =>
        prev.filter(
          (toast) => Date.now() - toast.timestamp < autoHideDuration || !toast.dismissed
        )
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [autoHideDuration]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, dismissed: true } : t))
    );

    // Remove after animation
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 300);
  }, []);

  const handleSwitch = useCallback(
    (from: AIProvider, to: AIProvider, toastId: string) => {
      onSwitchAI?.(from, to);
      dismissToast(toastId);
    },
    [onSwitchAI, dismissToast]
  );

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`
            flex flex-col p-4 rounded-lg border backdrop-blur-sm
            bg-yellow-500/10 border-yellow-500/30 text-yellow-800 dark:text-yellow-200
            animate-in slide-in-from-right duration-300
            ${toast.dismissed ? 'animate-out fade-out-0 slide-out-to-right duration-300' : ''}
          `}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <span className="font-semibold">Rate Limit</span>
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="p-1 hover:bg-yellow-500/20 rounded transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Content */}
          <div className="text-sm mb-3">
            <span className="font-medium">
              {AI_PROVIDER_DISPLAY_NAMES[toast.provider]}
            </span>{' '}
            has reached its rate limit.
          </div>

          {/* Cooldown */}
          <div className="flex items-center gap-2 text-sm mb-3">
            <Clock className="h-4 w-4 text-yellow-500" />
            <span>
              Retry in:{' '}
              <span className="font-mono font-medium">
                {formatCooldown(toast.cooldownMs)}
              </span>
            </span>
          </div>

          {/* Alternative AIs */}
          {availableProviders.length > 0 && onSwitchAI && (
            <div className="pt-2 border-t border-yellow-500/20">
              <div className="text-xs text-yellow-600 dark:text-yellow-400 mb-2">
                Switch to available AI:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableProviders.slice(0, 3).map((provider) => (
                  <button
                    key={provider}
                    onClick={() => handleSwitch(toast.provider, provider, toast.id)}
                    className="flex items-center gap-1 px-2 py-1 text-xs font-medium
                      bg-green-500/20 text-green-700 dark:text-green-300
                      hover:bg-green-500/30 rounded transition-colors"
                  >
                    {AI_PROVIDER_DISPLAY_NAMES[provider].split(' ')[0]}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* No alternatives */}
          {availableProviders.length === 0 && (
            <div className="pt-2 border-t border-yellow-500/20">
              <div className="flex items-center gap-2 text-xs text-yellow-600 dark:text-yellow-400">
                <RefreshCw className="h-3 w-3" />
                <span>All AIs are rate limited. Please wait.</span>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default RateLimitToast;
