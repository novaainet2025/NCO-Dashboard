import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Circle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  List
} from 'lucide-react';

export interface TimelineEvent {
  id: string;
  timestamp: number;
  actor: string;
  action: string;
  status: 'pending' | 'success' | 'failed' | 'retrying' | 'running';
  message?: string;
  taskId?: string;
}

interface TaskProgressTimelineProps {
  events: TimelineEvent[];
  currentStepId?: string;
  maxEvents?: number;
  onEventClick?: (event: TimelineEvent) => void;
  onViewAll?: () => void;
  expandable?: boolean;
}

const StatusIcon: React.FC<{ status: TimelineEvent['status'] }> = ({ status }) => {
  switch (status) {
    case 'success':
      return <CheckCircle2 className="w-4 h-4 text-green-500" />;
    case 'failed':
      return <XCircle className="w-4 h-4 text-red-500" />;
    case 'running':
      return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />;
    case 'retrying':
      return <RefreshCw className="w-4 h-4 text-yellow-500 animate-pulse" />;
    case 'pending':
    default:
      return <Circle className="w-4 h-4 text-gray-400" />;
  }
};

const StatusBadge: React.FC<{ status: TimelineEvent['status'] }> = ({ status }) => {
  const colors: Record<TimelineEvent['status'], string> = {
    success: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    failed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    running: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    retrying: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    pending: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-foreground',
  };

  return (
    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${colors[status]}`}>
      {status}
    </span>
  );
};

const formatTimestamp = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const formatRelativeTime = (timestamp: number): string => {
  const now = Date.now();
  const diff = now - timestamp;

  if (diff < 60000) return '방금 전';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  return `${Math.floor(diff / 86400000)}일 전`;
};

export const TaskProgressTimeline: React.FC<TaskProgressTimelineProps> = ({
  events,
  currentStepId,
  maxEvents = 10,
  onEventClick,
  onViewAll,
  expandable = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const displayLimit = isExpanded ? events.length : maxEvents;

  const sortedEvents = useMemo(() => {
    return [...events]
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, displayLimit);
  }, [events, displayLimit]);

  const stats = useMemo(() => {
    const total = events.length;
    const success = events.filter(e => e.status === 'success').length;
    const failed = events.filter(e => e.status === 'failed').length;
    const running = events.filter(e => e.status === 'running').length;
    return { total, success, failed, running };
  }, [events]);

  if (events.length === 0) {
    return (
      <div className="flex items-center justify-center h-24 text-muted-foreground">
        <Clock className="w-5 h-5 mr-2" />
        <span>No timeline events yet</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats Summary */}
      <div className="flex items-center gap-4 text-sm">
        <div className="flex items-center gap-1">
          <span className="text-muted-foreground">Total:</span>
          <span className="font-medium">{stats.total}</span>
        </div>
        <div className="flex items-center gap-1 text-green-600">
          <CheckCircle2 className="w-4 h-4" />
          <span>{stats.success}</span>
        </div>
        <div className="flex items-center gap-1 text-red-600">
          <XCircle className="w-4 h-4" />
          <span>{stats.failed}</span>
        </div>
        <div className="flex items-center gap-1 text-blue-600">
          <RefreshCw className="w-4 h-4" />
          <span>{stats.running}</span>
        </div>
      </div>

      {/* Horizontal Timeline (compact view) */}
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute top-4 left-0 right-0 h-0.5 bg-border" />

        {/* Events */}
        <div className="flex overflow-x-auto pb-2 gap-4 scrollbar-thin scrollbar-thumb-muted">
          {sortedEvents.map((event, index) => (
            <div
              key={event.id}
              className={`flex-shrink-0 relative pt-8 ${
                event.taskId === currentStepId ? 'scale-105' : ''
              }`}
            >
              {/* Node */}
              <div className={`absolute top-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-card border-2 flex items-center justify-center ${
                event.taskId === currentStepId
                  ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800'
                  : 'border-border'
              }`}>
                <StatusIcon status={event.status} />
              </div>

              {/* Card */}
              <div
                className={`w-48 p-3 bg-card rounded-lg border shadow-sm hover:shadow-md transition-shadow cursor-pointer ${
                  event.taskId === currentStepId ? 'border-blue-500' : 'border-border'
                }`}
                onClick={() => onEventClick?.(event)}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    {event.actor}
                  </span>
                  <StatusBadge status={event.status} />
                </div>
                <p className="text-sm font-medium truncate text-foreground" title={event.action}>
                  {event.action}
                </p>
                {event.message && (
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {event.message}
                  </p>
                )}
                <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                  <span>{formatTimestamp(event.timestamp)}</span>
                  <span>{formatRelativeTime(event.timestamp)}</span>
                </div>
              </div>

              {/* Connector arrow */}
              {index < sortedEvents.length - 1 && (
                <ChevronRight className="absolute -right-3 top-3 w-4 h-4 text-muted-foreground" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Show more / collapse controls */}
      {events.length > maxEvents && expandable && (
        <div className="flex items-center justify-center gap-4 mt-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors"
          >
            {isExpanded ? (
              <>
                <ChevronUp className="w-4 h-4" />
                접기 (최근 {maxEvents}개만 표시)
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                모두 보기 (+{events.length - maxEvents}개)
              </>
            )}
          </button>
          {onViewAll && (
            <button
              onClick={onViewAll}
              className="flex items-center gap-1 px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted rounded-md transition-colors"
            >
              <List className="w-4 h-4" />
              전체 목록 보기
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default TaskProgressTimeline;
