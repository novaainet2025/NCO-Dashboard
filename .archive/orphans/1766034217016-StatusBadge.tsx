import type { TaskStatus } from '@/types/api';

// Extended status type for delegation and enhanced error handling
export type ExtendedTaskStatus = TaskStatus | 'error' | 'delegating' | 'daemon_issue' | 'retrying';

interface StatusBadgeProps {
  status: TaskStatus | ExtendedTaskStatus;
  showIcon?: boolean;
}

const STATUS_ICONS: Partial<Record<ExtendedTaskStatus, string>> = {
  failed: '!',
  error: '!',
  timeout: '!',
  daemon_issue: '!!',
  delegating: '...',
  retrying: '...',
  completed: '',
  processing: '',
  running: '',
};

const STATUS_LABELS: Partial<Record<ExtendedTaskStatus, string>> = {
  daemon_issue: 'Daemon Issue',
  delegating: 'Delegating...',
  retrying: 'Retrying...',
};

export function StatusBadge({ status, showIcon = true }: StatusBadgeProps) {
  const variants: Record<ExtendedTaskStatus, string> = {
    // Legacy frontend statuses
    pending: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
    running: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    completed: 'bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20',
    failed: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    invalid: 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20',
    // NCO backend statuses
    queued: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/20',
    processing: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    timeout: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
    cancelled: 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/20',
    // Extended statuses for delegation
    error: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    delegating: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 animate-pulse',
    retrying: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 animate-pulse',
    daemon_issue: 'bg-red-600/20 text-red-700 dark:text-red-300 border-red-600/40',
  };

  const icon = showIcon ? STATUS_ICONS[status as ExtendedTaskStatus] : '';
  const label = STATUS_LABELS[status as ExtendedTaskStatus] || status;

  return (
    <span
      className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium border ${variants[status as ExtendedTaskStatus] || variants.invalid}`}
    >
      {icon && <span className="mr-1 font-bold">{icon}</span>}
      {label}
    </span>
  );
}
