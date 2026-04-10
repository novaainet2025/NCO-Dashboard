/**
 * Rate Limit Cooldown Timer Component
 *
 * Displays a visual countdown timer for rate-limited AI providers
 * Shows remaining time in a human-readable format with progress indicator
 */

import { useState, useEffect } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';
import { formatRetryTimeShort } from '@/lib/rate-limit-parser';

export interface RateLimitCooldownTimerProps {
  /** Retry timestamp (Unix time in ms) */
  retryAt: number;
  /** Provider name for display */
  providerName?: string;
  /** Compact mode (minimal UI) */
  compact?: boolean;
  /** Show icon */
  showIcon?: boolean;
  /** Custom className */
  className?: string;
  /** Callback when cooldown ends */
  onCooldownEnd?: () => void;
}

export function RateLimitCooldownTimer({
  retryAt,
  providerName,
  compact = false,
  showIcon = true,
  className = '',
  onCooldownEnd,
}: RateLimitCooldownTimerProps) {
  const [remainingMs, setRemainingMs] = useState(0);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const updateTimer = () => {
      const now = Date.now();
      const remaining = Math.max(0, retryAt - now);
      setRemainingMs(remaining);

      // Calculate progress (0-100%)
      // We don't know the original cooldown duration, so estimate from remaining time
      const estimatedTotal = remaining > 0 ? remaining : 1;
      const progressValue = remaining > 0 ? (remaining / estimatedTotal) * 100 : 0;
      setProgress(Math.min(100, Math.max(0, progressValue)));

      // Cooldown ended
      if (remaining === 0 && onCooldownEnd) {
        onCooldownEnd();
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [retryAt, onCooldownEnd]);

  const timeText = formatRetryTimeShort(remainingMs);

  if (remainingMs === 0) {
    return null;
  }

  if (compact) {
    return (
      <div className={`flex items-center gap-1 text-yellow-600 dark:text-yellow-400 ${className}`}>
        {showIcon && <Clock className="h-3 w-3" />}
        <span className="text-xs font-medium">{timeText}</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center gap-1.5 text-yellow-600 dark:text-yellow-400">
        {showIcon && <AlertTriangle className="h-3.5 w-3.5" />}
        <span className="text-xs font-medium">
          {providerName ? `${providerName} Rate Limited` : 'Rate Limited'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Clock className="h-3 w-3 text-yellow-500" />
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-muted-foreground">Retry in:</span>
            <span className="font-mono font-semibold text-yellow-600 dark:text-yellow-400">
              {timeText}
            </span>
          </div>
          <div className="w-full bg-muted/30 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-yellow-500 transition-all duration-1000 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Inline cooldown badge (minimal)
 */
export interface RateLimitBadgeProps {
  retryAt: number;
  className?: string;
}

export function RateLimitBadge({ retryAt, className = '' }: RateLimitBadgeProps) {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    const updateTimer = () => {
      const now = Date.now();
      const remaining = Math.max(0, retryAt - now);
      setRemainingMs(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [retryAt]);

  if (remainingMs === 0) {
    return null;
  }

  const timeText = formatRetryTimeShort(remainingMs);

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 rounded text-xs font-medium border border-yellow-500/20 ${className}`}
    >
      <Clock className="h-2.5 w-2.5" />
      {timeText}
    </span>
  );
}

export default RateLimitCooldownTimer;
