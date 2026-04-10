/**
 * StatusBadge Component
 * Displays a colored badge indicating plan status
 */

import { memo } from 'react';
import { cn } from '@/lib/utils';
import type { PlanStatus } from '@/stores/plan-store';

interface StatusBadgeProps {
  status: PlanStatus;
  className?: string;
}

const styles: Record<PlanStatus, string> = {
  pending: 'bg-slate-500/10 text-slate-500',
  in_progress: 'bg-blue-500/10 text-blue-500',
  blocked: 'bg-red-500/10 text-red-500',
  completed: 'bg-emerald-500/10 text-emerald-500',
  failed_verification: 'bg-orange-500/10 text-orange-500',
};

function StatusBadgeComponent({ status, className }: StatusBadgeProps) {
  return (
    <span className={cn('px-2 py-0.5 rounded-full text-xs', styles[status], className)}>
      {status}
    </span>
  );
}

export const StatusBadge = memo(StatusBadgeComponent);
export default StatusBadge;
