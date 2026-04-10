import React from 'react';
import type { TaskStatus } from '@/types/api';

interface StatusBadgeProps {
  status: TaskStatus | 'online' | 'offline' | 'error' | 'warning';
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  withDot?: boolean;
}

/**
 * StatusBadge - Displays status with color-coded styling
 *
 * @param status - Status type (task statuses or connection statuses)
 * @param label - Optional custom label (defaults to status)
 * @param size - Badge size (sm, md, lg)
 * @param withDot - Show status indicator dot
 */
export const StatusBadge = React.memo(function StatusBadge({
  status,
  label,
  size = 'md',
  withDot = false
}: StatusBadgeProps) {
  const variants: Record<string, string> = {
    // Task statuses
    pending: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
    running: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    completed: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
    failed: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    invalid: 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20',

    // Connection statuses
    online: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
    offline: 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20',
    error: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    warning: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
  };

  const dotColors: Record<string, string> = {
    pending: 'bg-yellow-500',
    running: 'bg-blue-500',
    completed: 'bg-green-500',
    failed: 'bg-red-500',
    invalid: 'bg-gray-500',
    online: 'bg-green-500',
    offline: 'bg-gray-500',
    error: 'bg-red-500',
    warning: 'bg-yellow-500',
  };

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm',
  };

  const displayLabel = label || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded font-medium border ${variants[status]} ${sizeClasses[size]}`}
    >
      {withDot && (
        <span className={`inline-block w-1.5 h-1.5 rounded-full ${dotColors[status]}`} />
      )}
      <span className="capitalize">{displayLabel}</span>
    </span>
  );
});
