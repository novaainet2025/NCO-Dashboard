import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Clock, Filter, GitBranch, Inbox, MessageSquare, RefreshCw, Search, Send, Workflow, XCircle } from 'lucide-react';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { WorkflowOverview } from '@/components/monitoring/workflow';
import { TaskDetailModal } from '@/components/monitoring/tasks';
import { useTranslation } from '@/lib/i18n';

interface MessageActivity {
  id: string;
  action: string;
  from_ai?: string;
  to_ai?: string;
  message?: string;
  task_id?: string;
  status: string;
  timestamp: string;
  error?: string;
  response?: string;
  duration_ms?: number;
}

interface QueueStatus {
  name: string;
  queue: string;
  length: number;
  threshold: number;
  status: 'normal' | 'warning';
}

const MessageMonitorPage: React.FC = () => {
  const { t } = useTranslation();
  const [activities, setActivities] = useState<Map<string, MessageActivity[]>>(new Map());
  const [queues, setQueues] = useState<Record<string, QueueStatus>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAI, setFilterAI] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const fetchActivities = useCallback(async () => {
    try {
      const response = await fetch('/api/monitor/activities?limit=100');
      if (!response.ok) throw new Error('Failed to fetch activities');

      const data = await response.json();
      if (data.success) {
        const groupedActivities = new Map<string, MessageActivity[]>();
        (data.activities || []).forEach((activity: MessageActivity) => {
          const key = activity.task_id || 'unknown';
          if (!groupedActivities.has(key)) {
            groupedActivities.set(key, []);
          }
          // Ensure activities are sorted by timestamp descending
          const taskActivities = groupedActivities.get(key)!;
          taskActivities.push(activity);
          taskActivities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          groupedActivities.set(key, taskActivities);
        });
        setActivities(groupedActivities);
      }
      setError(null);
    } catch (err) {
      // [REMOVED] console.error('Error fetching activities:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchQueues = useCallback(async () => {
    try {
      const response = await fetch('/api/monitor/queues');
      if (!response.ok) throw new Error('Failed to fetch queues');

      const data = await response.json();
      if (data.success) {
        setQueues(data.queues || {});
      }
    } catch (err) {
      // [REMOVED] console.error('Error fetching queues:', err);
    }
  }, []);

  useEffect(() => {
    fetchActivities();
    fetchQueues();

    const eventSource = new EventSource('/api/monitor/stream');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'activity' && data.data) {
          const newActivity = data.data as MessageActivity;
          const key = newActivity.task_id || 'unknown';
          setActivities(prev => {
            const newMap = new Map(prev);
            const taskActivities = newMap.get(key) || [];
            const updatedActivities = [newActivity, ...taskActivities]
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
              .slice(0, 50);
            newMap.set(key, updatedActivities);
            return newMap;
          });
        }
      } catch (err) {
        // [REMOVED] console.error('Error parsing SSE message:', err);
      }
    };

    eventSource.onerror = (err) => {
      // [REMOVED] console.error('SSE error:', err);
      eventSource.close();
    };

    // 🔥 자동 새로고침 비활성화 - 데이터 유지를 위해 수동 새로고침 사용
    // const interval = setInterval(fetchQueues, 10000);

    return () => {
      eventSource.close();
      // clearInterval(interval);
    };
  }, [fetchActivities, fetchQueues]);

  const filteredAndSortedActivities = Array.from(activities.entries())
    .filter(([, taskActivities]) => {
      return taskActivities.some(activity => {
        const matchesSearch = !searchTerm ||
          activity.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          activity.from_ai?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          activity.to_ai?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          activity.task_id?.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesAI = filterAI === 'all' ||
          activity.from_ai === filterAI ||
          activity.to_ai === filterAI;

        const matchesStatus = filterStatus === 'all' || activity.status === filterStatus;

        return matchesSearch && matchesAI && matchesStatus;
      });
    })
    .sort(([, a], [, b]) => {
      const aLatest = new Date(a[0].timestamp).getTime();
      const bLatest = new Date(b[0].timestamp).getTime();
      return bLatest - aLatest;
    });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'sent':
      case 'delivered':
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'failed':
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'pending':
      case 'queued':
        return <Clock className="h-5 w-5 text-yellow-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-500" />;
    }
  };

  const getQueueHealthColor = (queue: QueueStatus) => {
    if (queue.status === 'warning') {
      return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-300 dark:border-red-700';
    }
    return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-300 dark:border-green-700';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3 dark:text-foreground">
            <MessageSquare className="h-8 w-8 text-primary" />
            {t('messageMonitor.title')}
          </h2>
          <p className="text-muted-foreground mt-1">
            {t('messageMonitor.subtitle')}
          </p>
        </div>
        <button
          onClick={() => {
            fetchActivities();
            fetchQueues();
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          {t('common.refresh')}
        </button>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
          <div className="flex items-center gap-2 text-destructive">
            <XCircle className="h-5 w-5" />
            <p className="font-semibold">{t('common.error')}</p>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{error}</p>
        </div>
      )}

      <div className="bg-card border rounded-lg p-6 dark:border-border">
        <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 dark:text-foreground">
          <Inbox className="h-5 w-5" />
          {t('messageMonitor.queueStatus')}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
          {Object.values(queues).map(queue => (
            <div
              key={queue.name}
              className={`border rounded-lg p-3 ${getQueueHealthColor(queue)}`}
            >
              <div className="text-xs font-medium capitalize mb-1">{queue.name}</div>
              <div className="text-2xl font-bold">{queue.length}</div>
              <div className="text-xs opacity-75 mt-1">
                {queue.status === 'warning' ? `⚠️ ${t('messageMonitor.warning')}` : `✅ ${t('messageMonitor.normal')}`}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-card border rounded-lg p-4 dark:border-border">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder={t('messageMonitor.searchPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-md border bg-background dark:border-border focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={filterAI}
              onChange={(e) => setFilterAI(e.target.value)}
              className="px-3 py-2 rounded-md border bg-background dark:border-border"
            >
              <option value="all">{t('messageMonitor.allAIs')}</option>
              <option value="claude">Claude</option>
              <option value="gemini">Gemini</option>
              <option value="codex">Codex</option>
              <option value="ollama">Ollama</option>
              <option value="cursor-agent">Cursor Agent</option>
            </select>
          </div>
          <div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 rounded-md border bg-background dark:border-border"
            >
              <option value="all">{t('messageMonitor.allStatuses')}</option>
              <option value="sent">{t('messageMonitor.status.sent')}</option>
              <option value="delivered">{t('messageMonitor.status.delivered')}</option>
              <option value="completed">{t('messageMonitor.status.completed')}</option>
              <option value="pending">{t('messageMonitor.status.pending')}</option>
              <option value="failed">{t('messageMonitor.status.failed')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Workflow Overview */}
      <WorkflowOverview />

      <div className="space-y-6">
        {filteredAndSortedActivities.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card border rounded-lg dark:border-border">
            <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="text-lg">{t('messageMonitor.noMessages')}</p>
            <p className="text-sm mt-2">{t('messageMonitor.noMessagesHint')}</p>
          </div>
        ) : (
          filteredAndSortedActivities.map(([taskId, taskActivities]) => (
            <TaskGroup
              key={taskId}
              taskId={taskId}
              activities={taskActivities}
              getStatusIcon={getStatusIcon}
              onTaskClick={() => setSelectedTaskId(taskId)}
            />
          ))
        )}
      </div>

      {/* Task Detail Modal */}
      {selectedTaskId && (
        <TaskDetailModal
          taskId={selectedTaskId}
          onClose={() => setSelectedTaskId(null)}
        />
      )}
    </div>
  );
};

interface TaskGroupProps {
  taskId: string;
  activities: MessageActivity[];
  getStatusIcon: (status: string) => React.ReactNode;
  onTaskClick?: () => void;
}

const TaskGroup: React.FC<TaskGroupProps> = ({ taskId, activities, getStatusIcon, onTaskClick }) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="bg-card border rounded-lg overflow-hidden dark:border-border hover:border-primary/50 transition-colors">
      <div
        className="bg-muted/30 px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-muted/50"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          <GitBranch className="h-5 w-5 text-primary" />
          <div className="font-mono text-sm bg-primary/10 text-primary px-2 py-1 rounded">
            {taskId}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-muted-foreground">
            {activities.length} {t('messageMonitor.events')}
          </div>
          {onTaskClick && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTaskClick();
              }}
              className="px-3 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary/90 transition-colors"
            >
              {t('messageMonitor.viewDetails')}
            </button>
          )}
        </div>
      </div>
      {isExpanded && (
        <div className="p-4">
          <div className="relative pl-6">
            {/* Vertical line */}
            <div className="absolute left-9 top-0 bottom-0 w-0.5 bg-border"></div>
            
            {activities.map((activity, index) => (
              <TimelineItem
                key={activity.id}
                activity={activity}
                isLast={index === activities.length - 1}
                getStatusIcon={getStatusIcon}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface TimelineItemProps {
  activity: MessageActivity;
  isLast: boolean;
  getStatusIcon: (status: string) => React.ReactNode;
}

const TimelineItem: React.FC<TimelineItemProps> = ({ activity, getStatusIcon }) => {
  const { t } = useTranslation();
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  return (
    <div className="relative pb-8">
      <div className="absolute left-0 top-0 -translate-x-1/2 translate-y-1.5">
        <div className="h-6 w-6 bg-background rounded-full flex items-center justify-center border-2 border-primary">
          {getStatusIcon(activity.status)}
        </div>
      </div>

      <div className="ml-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold capitalize dark:text-foreground">{activity.action}</span>
            {activity.from_ai && activity.to_ai && (
              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                <span className="font-mono text-xs bg-secondary px-1.5 py-0.5 rounded">{activity.from_ai}</span>
                <Send className="h-3 w-3" />
                <span className="font-mono text-xs bg-secondary px-1.5 py-0.5 rounded">{activity.to_ai}</span>
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            {new Date(activity.timestamp).toLocaleTimeString('ko-KR')}
          </div>
        </div>

        <div className="text-xs text-muted-foreground mt-1">
          {activity.duration_ms && (
            <span className="text-blue-500">{activity.duration_ms}ms</span>
          )}
        </div>

        <button
          onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
          className="text-xs text-primary mt-2 flex items-center gap-1"
        >
          {isDetailsExpanded ? t('messageMonitor.hideDetails') : t('messageMonitor.showDetails')} {isDetailsExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </button>

        {isDetailsExpanded && (
          <div className="mt-2 space-y-2 border-l-2 pl-4 py-2 dark:border-border">
            {activity.message && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground mb-1">{t('messageMonitor.message')}:</div>
                <div className="bg-muted/50 rounded p-2 text-sm dark:text-foreground whitespace-pre-wrap font-mono text-xs">
                  {activity.message}
                </div>
              </div>
            )}
            {activity.response && (
              <div>
                <div className="text-xs font-semibold text-muted-foreground mb-1">{t('messageMonitor.response')}:</div>
                <div className="bg-muted/50 rounded p-2 text-sm dark:text-foreground whitespace-pre-wrap font-mono text-xs">
                  {activity.response}
                </div>
              </div>
            )}
            {activity.error && (
              <div>
                <div className="text-xs font-semibold text-destructive mb-1">{t('common.error')}:</div>
                <div className="bg-destructive/10 rounded p-2 text-sm text-destructive whitespace-pre-wrap font-mono text-xs">
                  {activity.error}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageMonitorPage;