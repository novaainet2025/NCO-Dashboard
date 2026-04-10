import { CheckCircle, Loader2, XCircle, WifiOff, Circle } from 'lucide-react';
import type { AIActivityStatus } from '@/types/ai-collaboration';

interface StatusIndicatorProps {
  status: AIActivityStatus;
  elapsedTime?: number; // seconds
  errorMessage?: string;
  className?: string;
}

export function StatusIndicator({ status, elapsedTime, errorMessage, className = '' }: StatusIndicatorProps) {
  const getStatusConfig = () => {
    switch (status) {
      case 'idle':
        return {
          icon: <CheckCircle className="h-4 w-4" />,
          color: 'text-green-600 dark:text-green-400',
          bgColor: 'bg-green-50 dark:bg-green-900/20',
          borderColor: 'border-green-300 dark:border-green-700',
          label: 'Idle',
        };
      case 'active':
        return {
          icon: <Circle className="h-4 w-4 fill-yellow-500" />,
          color: 'text-yellow-600 dark:text-yellow-400',
          bgColor: 'bg-yellow-50 dark:bg-yellow-900/20',
          borderColor: 'border-yellow-300 dark:border-yellow-700',
          label: 'Active (queued)',
        };
      case 'running':
        return {
          icon: <Loader2 className="h-4 w-4 animate-spin" />,
          color: 'text-blue-600 dark:text-blue-400',
          bgColor: 'bg-blue-50 dark:bg-blue-900/20',
          borderColor: 'border-blue-300 dark:border-blue-700',
          label: 'Running',
        };
      case 'error':
        return {
          icon: <XCircle className="h-4 w-4" />,
          color: 'text-red-600 dark:text-red-400',
          bgColor: 'bg-red-50 dark:bg-red-900/20',
          borderColor: 'border-red-300 dark:border-red-700',
          label: 'Error',
        };
      case 'offline':
        return {
          icon: <WifiOff className="h-4 w-4" />,
          color: 'text-gray-600 dark:text-gray-400',
          bgColor: 'bg-gray-50 dark:bg-gray-900/20',
          borderColor: 'border-gray-300 dark:border-gray-700',
          label: 'Offline',
        };
      default:
        return {
          icon: <Circle className="h-4 w-4" />,
          color: 'text-gray-500',
          bgColor: 'bg-gray-50 dark:bg-gray-900/20',
          borderColor: 'border-gray-300 dark:border-gray-700',
          label: 'Unknown',
        };
    }
  };

  const config = getStatusConfig();
  const formatElapsedTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return minutes > 0 ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`;
  };

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border ${config.bgColor} ${config.borderColor} ${config.color} ${className}`}
      title={errorMessage}
    >
      {config.icon}
      <span className="text-xs font-medium">{config.label}</span>
      {elapsedTime !== undefined && status === 'running' && (
        <span className="text-xs opacity-75">{formatElapsedTime(elapsedTime)}</span>
      )}
      {errorMessage && status === 'error' && (
        <span className="text-xs opacity-75" title={errorMessage}>
          ⚠️
        </span>
      )}
    </div>
  );
}
