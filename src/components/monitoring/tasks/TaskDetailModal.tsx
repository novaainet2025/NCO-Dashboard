import { useState, useEffect } from 'react';
import { X, Clock, CheckCircle2, XCircle, Send, GitBranch, TrendingUp } from 'lucide-react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';

interface TaskDetail {
  task: {
    id: string;
    name: string;
    status: string;
    from: string;
    to: string;
    workspace_id: string;
    created_at: string;
    started_at?: string;
    completed_at?: string;
    duration_ms: number | null;
    progress: number;
    description?: string;
    result?: string;
    error?: string;
  };
  timeline: Array<{
    timestamp: string;
    action: string;
    from_ai?: string;
    to_ai?: string;
    status: string;
    message?: string;
    response?: string;
  }>;
}

interface TaskDetailModalProps {
  taskId: string;
  onClose: () => void;
}

export function TaskDetailModal({ taskId, onClose }: TaskDetailModalProps) {
  const [details, setDetails] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const res = await fetch(`/api/monitor/task/${taskId}/details`);
        if (!res.ok) throw new Error('Failed to fetch task details');

        const data = await res.json();
        if (data.success) {
          setDetails(data);
          setError(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        // [REMOVED] console.error('Error fetching task details:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDetails();
  }, [taskId]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'running':
        return <TrendingUp className="h-5 w-5 text-blue-500 animate-pulse" />;
      default:
        return <Clock className="h-5 w-5 text-yellow-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
      running: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
      completed: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
      failed: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
    };

    return (
      <span className={`px-3 py-1 rounded-full text-sm font-medium ${colors[status] || 'bg-gray-100 text-gray-800'}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-card border dark:border-border rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col m-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b dark:border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <GitBranch className="h-6 w-6 text-primary" />
            <div>
              <h2 className="text-2xl font-bold dark:text-foreground">Task Details</h2>
              <p className="text-sm text-muted-foreground font-mono">{taskId}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            aria-label="Close modal"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <LoadingSpinner size="lg" />
            </div>
          ) : error || !details ? (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
              <div className="flex items-center gap-2 text-destructive">
                <XCircle className="h-5 w-5" />
                <span>Error: {error || 'No data available'}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Task Overview */}
              <div className="bg-muted/50 dark:bg-muted/20 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-semibold dark:text-foreground">{details.task.name}</h3>
                  {getStatusBadge(details.task.status)}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">From:</p>
                    <p className="font-mono text-sm font-medium dark:text-foreground">{details.task.from}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">To:</p>
                    <p className="font-mono text-sm font-medium dark:text-foreground">{details.task.to}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Created:</p>
                    <p className="text-sm dark:text-foreground">
                      {new Date(details.task.created_at).toLocaleString('ko-KR')}
                    </p>
                  </div>
                  {details.task.completed_at && (
                    <div>
                      <p className="text-sm text-muted-foreground">Completed:</p>
                      <p className="text-sm dark:text-foreground">
                        {new Date(details.task.completed_at).toLocaleString('ko-KR')}
                      </p>
                    </div>
                  )}
                  {details.task.duration_ms !== null && (
                    <div>
                      <p className="text-sm text-muted-foreground">Duration:</p>
                      <p className="text-sm font-medium dark:text-foreground">
                        {(details.task.duration_ms / 1000).toFixed(1)}s
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-muted-foreground">Progress:</p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-primary h-full rounded-full transition-all"
                          style={{ width: `${details.task.progress}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium dark:text-foreground">{details.task.progress}%</span>
                    </div>
                  </div>
                </div>

                {details.task.description && (
                  <div className="mt-4">
                    <p className="text-sm text-muted-foreground mb-1">Description:</p>
                    <p className="text-sm dark:text-foreground">{details.task.description}</p>
                  </div>
                )}

                {details.task.error && (
                  <div className="mt-4 bg-destructive/10 border border-destructive/20 rounded-lg p-4">
                    <p className="text-sm font-semibold text-destructive mb-2">Error:</p>
                    <pre className="text-xs text-destructive whitespace-pre-wrap font-mono">
                      {details.task.error}
                    </pre>
                  </div>
                )}
              </div>

              {/* Timeline */}
              <div>
                <h3 className="text-lg font-semibold mb-4 dark:text-foreground">Task Timeline</h3>
                {details.timeline.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No timeline events</p>
                  </div>
                ) : (
                  <div className="relative pl-8">
                    {/* Vertical line */}
                    <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-border"></div>

                    {details.timeline.map((event, index) => (
                      <div key={index} className="relative pb-8">
                        {/* Timeline dot */}
                        <div className="absolute left-0 top-0 -translate-x-1/2">
                          <div className="h-6 w-6 bg-background rounded-full flex items-center justify-center border-2 border-primary">
                            {getStatusIcon(event.status)}
                          </div>
                        </div>

                        {/* Event content */}
                        <div className="ml-4 bg-muted/50 dark:bg-muted/20 rounded-lg p-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-semibold capitalize dark:text-foreground">{event.action}</span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(event.timestamp).toLocaleTimeString('ko-KR')}
                            </span>
                          </div>

                          {(event.from_ai || event.to_ai) && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                              {event.from_ai && (
                                <span className="font-mono text-xs bg-secondary px-2 py-1 rounded">
                                  {event.from_ai}
                                </span>
                              )}
                              {event.from_ai && event.to_ai && <Send className="h-3 w-3" />}
                              {event.to_ai && (
                                <span className="font-mono text-xs bg-secondary px-2 py-1 rounded">
                                  {event.to_ai}
                                </span>
                              )}
                            </div>
                          )}

                          {event.message && (
                            <div className="mt-2">
                              <p className="text-xs font-semibold text-muted-foreground mb-1">Message:</p>
                              <div className="bg-background rounded p-2 text-xs font-mono dark:text-foreground max-h-32 overflow-y-auto">
                                {event.message}
                              </div>
                            </div>
                          )}

                          {event.response && (
                            <div className="mt-2">
                              <p className="text-xs font-semibold text-muted-foreground mb-1">Response:</p>
                              <div className="bg-background rounded p-2 text-xs font-mono dark:text-foreground max-h-32 overflow-y-auto">
                                {event.response}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t dark:border-border bg-muted/30">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default TaskDetailModal;
