import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Pause, Play } from 'lucide-react';

interface RefreshControlProps {
  onRefresh: () => void | Promise<void>;
  autoRefresh?: boolean;
  interval?: number; // in seconds
  lastUpdated?: Date | string;
  isLoading?: boolean;
  className?: string;
}

/**
 * RefreshControl - Manual and automatic refresh control with status display
 *
 * @param onRefresh - Callback function to execute on refresh
 * @param autoRefresh - Enable automatic refresh (default: false)
 * @param interval - Auto-refresh interval in seconds (default: 30)
 * @param lastUpdated - Last update timestamp
 * @param isLoading - Loading state
 * @param className - Additional CSS classes
 */
export const RefreshControl = React.memo(function RefreshControl({
  onRefresh,
  autoRefresh: initialAutoRefresh = false,
  interval = 30,
  lastUpdated,
  isLoading = false,
  className = ''
}: RefreshControlProps) {
  const [autoRefresh, setAutoRefresh] = useState(initialAutoRefresh);
  const [countdown, setCountdown] = useState(interval);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Manual refresh handler
  const handleRefresh = useCallback(async () => {
    if (isRefreshing || isLoading) return;

    setIsRefreshing(true);
    try {
      await onRefresh();
      setCountdown(interval); // Reset countdown after manual refresh
    } catch (error) {
      // [REMOVED] console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [onRefresh, interval, isRefreshing, isLoading]);

  // Toggle auto-refresh
  const toggleAutoRefresh = useCallback(() => {
    setAutoRefresh(prev => !prev);
    setCountdown(interval);
  }, [interval]);

  // Auto-refresh timer
  useEffect(() => {
    if (!autoRefresh) return;

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          handleRefresh();
          return interval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoRefresh, interval, handleRefresh]);

  // Format last updated time
  const formatLastUpdated = (date: Date | string | undefined): string => {
    if (!date) return 'Never';

    const d = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();
    const diff = Math.floor((now.getTime() - d.getTime()) / 1000);

    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  const isActive = isRefreshing || isLoading;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Manual Refresh Button */}
      <button
        onClick={handleRefresh}
        disabled={isActive}
        className="flex items-center gap-2 px-3 py-2 bg-card border rounded-lg hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        title="Refresh now"
      >
        <RefreshCw className={`h-4 w-4 ${isActive ? 'animate-spin' : ''}`} />
        <span className="text-sm font-medium">Refresh</span>
      </button>

      {/* Auto-Refresh Toggle */}
      <button
        onClick={toggleAutoRefresh}
        className={`flex items-center gap-2 px-3 py-2 border rounded-lg transition-colors ${
          autoRefresh
            ? 'bg-primary text-primary-foreground border-primary'
            : 'bg-card hover:bg-muted'
        }`}
        title={autoRefresh ? 'Disable auto-refresh' : 'Enable auto-refresh'}
      >
        {autoRefresh ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
        <span className="text-sm font-medium">
          {autoRefresh ? `Auto (${countdown}s)` : 'Auto'}
        </span>
      </button>

      {/* Status Display */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className={`inline-block w-2 h-2 rounded-full ${
          isActive ? 'bg-blue-500 animate-pulse' : 'bg-green-500'
        }`} />
        <span>
          {isActive ? 'Refreshing...' : `Updated ${formatLastUpdated(lastUpdated)}`}
        </span>
      </div>
    </div>
  );
});
