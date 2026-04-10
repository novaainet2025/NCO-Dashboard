/**
 * Learning Overview Card Component
 *
 * Displays key metrics for the learning system with trend indicators.
 *
 * @module components/learning/LearningOverviewCard
 */

import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, LucideIcon } from 'lucide-react';

export interface LearningOverviewCardProps {
  title: string;
  value: string | number;
  trend?: 'up' | 'down' | 'stable';
  trendValue?: string;
  icon?: React.ReactNode;
  description?: string;
  variant?: 'default' | 'success' | 'warning' | 'error';
}

const variantStyles = {
  default: 'bg-card border-border',
  success: 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800',
  warning: 'bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-800',
  error: 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800',
};

const trendColors = {
  up: 'text-green-600 dark:text-green-400',
  down: 'text-red-600 dark:text-red-400',
  stable: 'text-muted-foreground',
};

const TrendIcon: Record<string, LucideIcon> = {
  up: TrendingUp,
  down: TrendingDown,
  stable: Minus,
};

export function LearningOverviewCard({
  title,
  value,
  trend,
  trendValue,
  icon,
  description,
  variant = 'default',
}: LearningOverviewCardProps) {
  const TrendIconComponent = trend ? TrendIcon[trend] : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`rounded-lg border p-6 ${variantStyles[variant]}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
            {icon && <span className="text-primary">{icon}</span>}
            <span>{title}</span>
          </div>
          <div className="text-3xl font-bold text-foreground">{value}</div>
          {description && (
            <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {trend && trendValue && TrendIconComponent && (
          <div className={`flex items-center gap-1 text-sm ${trendColors[trend]}`}>
            <TrendIconComponent className="h-4 w-4" />
            <span>{trendValue}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default LearningOverviewCard;
