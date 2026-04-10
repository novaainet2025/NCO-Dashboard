import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: number | string;
  icon?: React.ReactNode;
  trend?: {
    value: number;
    direction: 'up' | 'down';
    label?: string;
  };
  change?: string;
  subtitle?: string;
  color?: 'blue' | 'green' | 'red' | 'yellow' | 'gray' | 'purple';
  action?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    variant?: 'primary' | 'secondary' | 'danger';
  };
  className?: string;
}

/**
 * StatsCard - Display statistics with optional icon, trend, and action button
 *
 * @param title - Card title
 * @param value - Main value to display
 * @param icon - Optional icon component
 * @param trend - Optional trend indicator with direction
 * @param change - Optional change description
 * @param subtitle - Optional subtitle text
 * @param color - Color theme for the icon background
 * @param action - Optional action button configuration
 * @param className - Additional CSS classes
 */
export const StatsCard = React.memo(function StatsCard({
  title,
  value,
  icon,
  trend,
  change,
  subtitle,
  color = 'blue',
  action,
  className = ''
}: StatsCardProps) {
  const colorClasses = {
    blue: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    green: 'bg-green-500/10 text-green-500 border-green-500/20',
    red: 'bg-red-500/10 text-red-500 border-red-500/20',
    yellow: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    gray: 'bg-gray-500/10 text-gray-500 border-gray-500/20',
    purple: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  };

  const actionVariantClasses = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/90',
    danger: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  };

  const trendColorClass = trend?.direction === 'up' ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
  const TrendIcon = trend?.direction === 'up' ? TrendingUp : TrendingDown;

  return (
    <div className={`bg-card border rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow ${className}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-3xl font-bold text-foreground">{value}</p>
            {trend && (
              <div className={`flex items-center gap-1 text-sm font-medium ${trendColorClass}`}>
                <TrendIcon className="h-4 w-4" />
                <span>{trend.value}%</span>
              </div>
            )}
          </div>
          {(subtitle || change || trend?.label) && (
            <div className="mt-2 space-y-0.5">
              {subtitle && (
                <p className="text-xs text-muted-foreground">{subtitle}</p>
              )}
              {change && (
                <p className="text-xs text-muted-foreground">{change}</p>
              )}
              {trend?.label && (
                <p className="text-xs text-muted-foreground">{trend.label}</p>
              )}
            </div>
          )}
        </div>

        {icon && (
          <div className={`p-3 rounded-lg border ${colorClasses[color]}`}>
            {icon}
          </div>
        )}
      </div>

      {action && (
        <button
          onClick={action.onClick}
          disabled={action.disabled}
          className={`w-full mt-4 px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
            action.disabled
              ? 'bg-muted text-muted-foreground cursor-not-allowed'
              : actionVariantClasses[action.variant || 'primary']
          }`}
        >
          {action.label}
        </button>
      )}
    </div>
  );
});
