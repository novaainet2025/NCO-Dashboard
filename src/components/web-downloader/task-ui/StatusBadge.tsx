/**
 * StatusBadge Component
 * NCO Consensus P1-1: 작업 상태 표시 배지
 *
 * 상태: queued | running | completed | failed | cancelled
 */

import React from 'react';
import {
  Clock,
  Loader2,
  CheckCircle2,
  XCircle,
  Ban,
  AlertTriangle,
  Pause
} from 'lucide-react';

export type TaskStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'paused';

interface StatusBadgeProps {
  status: TaskStatus;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  showText?: boolean;
  className?: string;
  /** 실패 시 에러 카테고리 (P0 에러 분류 연동) */
  errorCategory?: 'transient' | 'permanent' | 'unknown';
}

const STATUS_CONFIG: Record<TaskStatus, {
  label: string;
  labelKo: string;
  icon: React.ElementType;
  bgColor: string;
  textColor: string;
  iconColor: string;
  animate?: boolean;
}> = {
  queued: {
    label: 'Queued',
    labelKo: '대기 중',
    icon: Clock,
    bgColor: 'bg-gray-100 dark:bg-gray-800',
    textColor: 'text-gray-700 dark:text-gray-300',
    iconColor: 'text-gray-500',
  },
  running: {
    label: 'Running',
    labelKo: '진행 중',
    icon: Loader2,
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    textColor: 'text-blue-700 dark:text-blue-300',
    iconColor: 'text-blue-500',
    animate: true,
  },
  completed: {
    label: 'Completed',
    labelKo: '완료',
    icon: CheckCircle2,
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    textColor: 'text-green-700 dark:text-green-300',
    iconColor: 'text-green-500',
  },
  failed: {
    label: 'Failed',
    labelKo: '실패',
    icon: XCircle,
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    textColor: 'text-red-700 dark:text-red-300',
    iconColor: 'text-red-500',
  },
  cancelled: {
    label: 'Cancelled',
    labelKo: '취소됨',
    icon: Ban,
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
    textColor: 'text-orange-700 dark:text-orange-300',
    iconColor: 'text-orange-500',
  },
  paused: {
    label: 'Paused',
    labelKo: '일시정지',
    icon: Pause,
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
    textColor: 'text-yellow-700 dark:text-yellow-300',
    iconColor: 'text-yellow-500',
  },
};

const SIZE_CONFIG = {
  sm: {
    padding: 'px-1.5 py-0.5',
    fontSize: 'text-xs',
    iconSize: 'w-3 h-3',
    gap: 'gap-1',
  },
  md: {
    padding: 'px-2 py-1',
    fontSize: 'text-sm',
    iconSize: 'w-4 h-4',
    gap: 'gap-1.5',
  },
  lg: {
    padding: 'px-3 py-1.5',
    fontSize: 'text-base',
    iconSize: 'w-5 h-5',
    gap: 'gap-2',
  },
};

export function StatusBadge({
  status,
  size = 'md',
  showIcon = true,
  showText = true,
  className = '',
  errorCategory,
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.queued;
  const sizeConfig = SIZE_CONFIG[size];
  const Icon = config.icon;

  // 실패 시 에러 카테고리에 따른 추가 표시
  const getErrorCategoryIndicator = () => {
    if (status !== 'failed' || !errorCategory) return null;

    const categoryConfig = {
      transient: { icon: AlertTriangle, color: 'text-yellow-500', tooltip: '재시도 가능' },
      permanent: { icon: XCircle, color: 'text-red-600', tooltip: '재시도 불가' },
      unknown: { icon: AlertTriangle, color: 'text-gray-500', tooltip: '원인 불명' },
    };

    const cat = categoryConfig[errorCategory];
    if (!cat) return null;

    return (
      <span className={`${cat.color} ml-1`} title={cat.tooltip}>
        <cat.icon className="w-3 h-3 inline" />
      </span>
    );
  };

  return (
    <span
      className={`
        inline-flex items-center ${sizeConfig.gap}
        ${sizeConfig.padding} ${sizeConfig.fontSize}
        ${config.bgColor} ${config.textColor}
        rounded-full font-medium
        ${className}
      `}
      title={`${config.label} (${config.labelKo})`}
    >
      {showIcon && (
        <Icon
          className={`
            ${sizeConfig.iconSize} ${config.iconColor}
            ${config.animate ? 'animate-spin' : ''}
          `}
        />
      )}
      {showText && <span>{config.labelKo}</span>}
      {getErrorCategoryIndicator()}
    </span>
  );
}

export default StatusBadge;
