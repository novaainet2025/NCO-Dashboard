/**
 * CircularProgress Component
 *
 * Animated circular progress indicator with percentage display
 */

import { memo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface CircularProgressProps {
  value: number; // 0-100
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showLabel?: boolean;
  label?: string;
  className?: string;
  strokeWidth?: number;
  animate?: boolean;
  colorScheme?: 'default' | 'grade';
  grade?: 'A' | 'B' | 'C' | 'D' | 'F';
}

const SIZE_MAP = {
  sm: { diameter: 40, fontSize: 'text-xs', strokeWidth: 3 },
  md: { diameter: 60, fontSize: 'text-sm', strokeWidth: 4 },
  lg: { diameter: 80, fontSize: 'text-base', strokeWidth: 5 },
  xl: { diameter: 100, fontSize: 'text-lg', strokeWidth: 6 },
} as const;

function getColorByValue(value: number): string {
  if (value >= 80) return 'stroke-green-500';
  if (value >= 60) return 'stroke-yellow-500';
  if (value >= 40) return 'stroke-orange-500';
  return 'stroke-red-500';
}

function getColorByGrade(grade: string): string {
  switch (grade) {
    case 'A': return 'stroke-green-500';
    case 'B': return 'stroke-blue-500';
    case 'C': return 'stroke-yellow-500';
    case 'D': return 'stroke-orange-500';
    default: return 'stroke-red-500';
  }
}

function getTextColorByValue(value: number): string {
  if (value >= 80) return 'text-green-600 dark:text-green-400';
  if (value >= 60) return 'text-yellow-600 dark:text-yellow-400';
  if (value >= 40) return 'text-orange-600 dark:text-orange-400';
  return 'text-red-600 dark:text-red-400';
}

function CircularProgressComponent({
  value,
  size = 'md',
  showLabel = true,
  label,
  className,
  strokeWidth: customStrokeWidth,
  animate = true,
  colorScheme = 'default',
  grade,
}: CircularProgressProps) {
  const sizeConfig = SIZE_MAP[size];
  const diameter = sizeConfig.diameter;
  const strokeWidth = customStrokeWidth ?? sizeConfig.strokeWidth;
  const radius = (diameter - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedValue = Math.max(0, Math.min(100, value));
  const strokeDashoffset = circumference - (clampedValue / 100) * circumference;

  const strokeColor = colorScheme === 'grade' && grade
    ? getColorByGrade(grade)
    : getColorByValue(clampedValue);

  const textColor = getTextColorByValue(clampedValue);

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg
        width={diameter}
        height={diameter}
        viewBox={`0 0 ${diameter} ${diameter}`}
        className="transform -rotate-90"
      >
        {/* Background circle */}
        <circle
          cx={diameter / 2}
          cy={diameter / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-muted/30"
        />

        {/* Progress circle */}
        <motion.circle
          cx={diameter / 2}
          cy={diameter / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className={cn(strokeColor, 'transition-colors')}
          initial={animate ? { strokeDashoffset: circumference } : { strokeDashoffset }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          style={{
            strokeDasharray: circumference,
          }}
        />
      </svg>

      {/* Center content */}
      {showLabel && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn(sizeConfig.fontSize, 'font-bold', textColor)}>
            {label ?? `${Math.round(clampedValue)}%`}
          </span>
        </div>
      )}
    </div>
  );
}

export const CircularProgress = memo(CircularProgressComponent);
export default CircularProgress;
