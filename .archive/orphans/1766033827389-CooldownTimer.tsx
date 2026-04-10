/**
 * CooldownTimer Component
 *
 * Visual countdown timer for rate-limited AI providers
 *
 * Features:
 * - Circular progress indicator
 * - Real-time countdown
 * - Visual urgency colors
 * - Compact and full modes
 *
 * @module ai/CooldownTimer
 * @version 1.0.0
 */

import { useState, useEffect } from 'react';
import { Clock, Timer, AlertTriangle } from 'lucide-react';
import { useNCORateLimits, type AIProvider, AI_PROVIDER_DISPLAY_NAMES } from '@/plugins/rate-limits';

interface CooldownTimerProps {
  provider: AIProvider;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  onComplete?: () => void;
  className?: string;
}

function formatTime(ms: number): string {
  if (ms <= 0) return '0:00';

  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}:${remainingMinutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function getProgressColor(percentRemaining: number): string {
  if (percentRemaining > 66) return 'stroke-red-500';
  if (percentRemaining > 33) return 'stroke-yellow-500';
  return 'stroke-green-500';
}

function getBgColor(percentRemaining: number): string {
  if (percentRemaining > 66) return 'bg-red-500/10 border-red-500/20';
  if (percentRemaining > 33) return 'bg-yellow-500/10 border-yellow-500/20';
  return 'bg-green-500/10 border-green-500/20';
}

export function CooldownTimer({
  provider,
  size = 'md',
  showLabel = true,
  onComplete,
  className = '',
}: CooldownTimerProps) {
  const { getRemainingCooldown, isRateLimited } = useNCORateLimits();
  const [remaining, setRemaining] = useState(0);
  const [initialCooldown, setInitialCooldown] = useState(0);
  const [hasCompleted, setHasCompleted] = useState(false);

  // Update remaining time every second
  useEffect(() => {
    const updateRemaining = () => {
      const cooldown = getRemainingCooldown(provider);
      setRemaining(cooldown);

      // Track initial cooldown for progress calculation
      if (cooldown > initialCooldown) {
        setInitialCooldown(cooldown);
      }

      // Trigger onComplete when cooldown ends
      if (cooldown <= 0 && !hasCompleted && initialCooldown > 0) {
        setHasCompleted(true);
        onComplete?.();
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);

    return () => clearInterval(interval);
  }, [provider, getRemainingCooldown, initialCooldown, hasCompleted, onComplete]);

  // Reset completion state when provider changes or new rate limit
  useEffect(() => {
    if (isRateLimited(provider)) {
      setHasCompleted(false);
      const cooldown = getRemainingCooldown(provider);
      setInitialCooldown(cooldown);
    }
  }, [provider, isRateLimited, getRemainingCooldown]);

  const limited = isRateLimited(provider);

  // If not rate limited, show available state
  if (!limited) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="w-2 h-2 rounded-full bg-green-500" />
        {showLabel && (
          <span className="text-sm text-green-600 dark:text-green-400">
            Available
          </span>
        )}
      </div>
    );
  }

  const percentRemaining = initialCooldown > 0
    ? (remaining / initialCooldown) * 100
    : 100;

  const sizes = {
    sm: { container: 'w-8 h-8', text: 'text-[10px]', stroke: 2, radius: 12 },
    md: { container: 'w-12 h-12', text: 'text-xs', stroke: 3, radius: 18 },
    lg: { container: 'w-16 h-16', text: 'text-sm', stroke: 4, radius: 24 },
  };

  const sizeConfig = sizes[size];
  const circumference = 2 * Math.PI * sizeConfig.radius;
  const dashOffset = circumference * (1 - percentRemaining / 100);

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* Circular progress */}
      <div className={`relative ${sizeConfig.container}`}>
        <svg
          className="w-full h-full -rotate-90"
          viewBox={`0 0 ${(sizeConfig.radius + sizeConfig.stroke) * 2} ${(sizeConfig.radius + sizeConfig.stroke) * 2}`}
        >
          {/* Background circle */}
          <circle
            cx={sizeConfig.radius + sizeConfig.stroke}
            cy={sizeConfig.radius + sizeConfig.stroke}
            r={sizeConfig.radius}
            className="fill-none stroke-muted"
            strokeWidth={sizeConfig.stroke}
          />
          {/* Progress circle */}
          <circle
            cx={sizeConfig.radius + sizeConfig.stroke}
            cy={sizeConfig.radius + sizeConfig.stroke}
            r={sizeConfig.radius}
            className={`fill-none ${getProgressColor(percentRemaining)} transition-all duration-1000`}
            strokeWidth={sizeConfig.stroke}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        </svg>
        {/* Center icon/time */}
        <div className="absolute inset-0 flex items-center justify-center">
          {size === 'sm' ? (
            <Timer className="h-3 w-3 text-muted-foreground" />
          ) : (
            <span className={`font-mono font-medium ${sizeConfig.text}`}>
              {formatTime(remaining)}
            </span>
          )}
        </div>
      </div>

      {/* Label */}
      {showLabel && (
        <div className="flex flex-col">
          <span className="text-sm font-medium">
            {AI_PROVIDER_DISPLAY_NAMES[provider]}
          </span>
          <span className="text-xs text-muted-foreground">
            {size === 'sm' ? formatTime(remaining) : 'Rate Limited'}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Inline badge version of cooldown timer
 */
export function CooldownBadge({
  provider,
  className = '',
}: {
  provider: AIProvider;
  className?: string;
}) {
  const { getRemainingCooldown, isRateLimited } = useNCORateLimits();
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    const updateRemaining = () => {
      setRemaining(getRemainingCooldown(provider));
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [provider, getRemainingCooldown]);

  if (!isRateLimited(provider)) {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-green-500/10 text-green-700 dark:text-green-300 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
        Ready
      </span>
    );
  }

  const percentRemaining = remaining > 0 ? Math.min(remaining / 600000, 1) * 100 : 0; // Assume max 10min cooldown
  const bgColor = getBgColor(percentRemaining);

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs border ${bgColor} ${className}`}>
      <Clock className="h-3 w-3" />
      <span className="font-mono">{formatTime(remaining)}</span>
    </span>
  );
}

/**
 * Multi-provider cooldown overview
 */
export function CooldownOverview({
  providers,
  className = '',
}: {
  providers?: AIProvider[];
  className?: string;
}) {
  const { limitedProviders, getRemainingCooldown } = useNCORateLimits();
  const [cooldowns, setCooldowns] = useState<Record<AIProvider, number>>({} as Record<AIProvider, number>);

  const targetProviders = providers || limitedProviders;

  useEffect(() => {
    const updateCooldowns = () => {
      const newCooldowns: Record<AIProvider, number> = {} as Record<AIProvider, number>;
      for (const provider of targetProviders) {
        newCooldowns[provider] = getRemainingCooldown(provider);
      }
      setCooldowns(newCooldowns);
    };

    updateCooldowns();
    const interval = setInterval(updateCooldowns, 1000);
    return () => clearInterval(interval);
  }, [targetProviders, getRemainingCooldown]);

  if (targetProviders.length === 0) {
    return null;
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="flex items-center gap-2 text-sm text-yellow-600 dark:text-yellow-400">
        <AlertTriangle className="h-4 w-4" />
        <span className="font-medium">
          {targetProviders.length} AI{targetProviders.length > 1 ? 's' : ''} Rate Limited
        </span>
      </div>

      <div className="space-y-1.5">
        {targetProviders.map((provider) => (
          <div
            key={provider}
            className="flex items-center justify-between p-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20"
          >
            <span className="text-sm font-medium">
              {AI_PROVIDER_DISPLAY_NAMES[provider]}
            </span>
            <CooldownBadge provider={provider} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default CooldownTimer;
