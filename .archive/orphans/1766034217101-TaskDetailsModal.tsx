import { useEffect } from 'react';
import { X, Clock, Calendar, Zap, AlertCircle, CheckCircle2, User, Copy, FileText } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useTask } from '@/lib/hooks';
import { useToast } from '@/components/common/Toast';
import { copyToClipboard, decodeTaskContent } from '@/lib/utils';

interface TaskDetailsModalProps {
  taskId: string | null;
  onClose: () => void;
}

export function TaskDetailsModal({ taskId, onClose }: TaskDetailsModalProps) {
  const { data: task, isLoading, error } = useTask(taskId || '');
  const toast = useToast();

  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (taskId) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [taskId, onClose]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await copyToClipboard(text);
      toast.success(`Copied ${label} to clipboard`);
    } catch (error) {
      toast.error('Failed to copy to clipboard');
    }
  };

  if (!taskId) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-card border rounded-lg shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b">
            <h2 className="text-2xl font-bold">Task Details</h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-muted rounded-md transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <LoadingSpinner size="lg" />
              </div>
            ) : error ? (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-destructive">
                Failed to load task details: {error.message}
              </div>
            ) : task ? (
              <div className="space-y-6">
                {/* Status and Progress */}
                <div className="flex items-start justify-between">
                  <div>
                    <StatusBadge status={task.status} />
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-muted-foreground mb-1">Progress</div>
                    <div className="flex items-center gap-3">
                      <div className="w-32 bg-muted rounded-full h-2.5 overflow-hidden">
                        <div
                          className="bg-primary h-full transition-all"
                          style={{ width: `${task.progress || 0}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium">{task.progress || 0}%</span>
                    </div>
                  </div>
                </div>

                {/* Task Information */}
                <div className="grid grid-cols-2 gap-4">
                  <InfoCard
                    icon={<User className="h-4 w-4" />}
                    label="AI Agent"
                    value={task.to}
                    className="capitalize"
                  />
                  <InfoCard
                    icon={<User className="h-4 w-4" />}
                    label="Requested By"
                    value={task.from}
                  />
                  <InfoCard
                    icon={<Calendar className="h-4 w-4" />}
                    label="Created"
                    value={format(new Date(task.created_at), 'PPpp')}
                    subtitle={formatDistanceToNow(new Date(task.created_at), { addSuffix: true })}
                  />
                  {task.updated_at && (
                    <InfoCard
                      icon={<Clock className="h-4 w-4" />}
                      label="Updated"
                      value={format(new Date(task.updated_at), 'PPpp')}
                      subtitle={formatDistanceToNow(new Date(task.updated_at), { addSuffix: true })}
                    />
                  )}
                  {task.duration_ms !== undefined && (
                    <InfoCard
                      icon={<Zap className="h-4 w-4" />}
                      label="Duration"
                      value={formatDuration(task.duration_ms)}
                    />
                  )}
                  {task.workspace_id && (
                    <InfoCard
                      icon={<CheckCircle2 className="h-4 w-4" />}
                      label="Workspace"
                      value={task.workspace_name || task.workspace_id}
                    />
                  )}
                </div>

                {/* Task Name & Description */}
                {task.task_name && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-sm font-medium text-muted-foreground">Task Name</h3>
                      <button
                        onClick={() => handleCopy(task.task_name, 'task name')}
                        className="p-1 hover:bg-muted rounded transition-colors"
                        title="Copy task name"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-base">{decodeTaskContent(task.task_name)}</p>
                  </div>
                )}

                {task.description && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="text-sm font-medium text-muted-foreground">Description</h3>
                      <button
                        onClick={() => handleCopy(decodeTaskContent(task.description || ''), 'description')}
                        className="p-1 hover:bg-muted rounded transition-colors"
                        title="Copy description"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-base whitespace-pre-wrap">{decodeTaskContent(task.description)}</p>
                  </div>
                )}

                {/* Result - support both 'result' (legacy) and 'response' (NCO backend) fields */}
                {(task.result || task.response) && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        Result
                        <span className="text-xs text-muted-foreground font-normal">
                          ({(task.result || task.response || '').length.toLocaleString()} characters)
                        </span>
                      </h3>
                      <button
                        onClick={() => handleCopy((task as any).result_text || decodeTaskContent(task.result || task.response || ''), 'result')}
                        className="p-1 hover:bg-muted rounded transition-colors"
                        title="Copy result"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="bg-muted/50 rounded-lg p-4 overflow-x-auto max-h-96 overflow-y-auto">
                      <pre className="text-sm whitespace-pre-wrap break-words">{(task as any).result_text || decodeTaskContent(task.result || task.response || '')}</pre>
                    </div>
                  </div>
                )}

                {/* Error */}
                {task.error && (
                  <div>
                    <h3 className="text-sm font-medium text-destructive mb-2 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      Error
                    </h3>
                    <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 overflow-x-auto">
                      <pre className="text-sm whitespace-pre-wrap break-words text-destructive">
                        {task.error}
                      </pre>
                    </div>
                  </div>
                )}

                {/* Task ID */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-sm font-medium text-muted-foreground">Task ID</h3>
                    <button
                      onClick={() => handleCopy(task.id, 'task ID')}
                      className="p-1 hover:bg-muted rounded transition-colors"
                      title="Copy task ID"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                  <code className="text-xs bg-muted px-2 py-1 rounded">{task.id}</code>
                </div>
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 p-6 border-t">
            {task && (
              <button
                onClick={() => {
                  const resultText = task.result || task.response;
                  const fullDetails = `Task ID: ${task.id}
Task Name: ${task.task_name || 'N/A'}
AI Agent: ${task.to}
Status: ${task.status}
Created: ${format(new Date(task.created_at), 'PPpp')}
${task.description ? `\nDescription:\n${decodeTaskContent(task.description)}` : ''}
${resultText ? `\nResult:\n${decodeTaskContent(resultText)}` : ''}
${task.error ? `\nError:\n${task.error}` : ''}`;
                  handleCopy(fullDetails, 'full task details');
                }}
                className="flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-muted transition-colors"
              >
                <FileText className="h-4 w-4" />
                Copy Full Details
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

interface InfoCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtitle?: string;
  className?: string;
}

function InfoCard({ icon, label, value, subtitle, className }: InfoCardProps) {
  return (
    <div className="bg-muted/30 rounded-lg p-4">
      <div className="flex items-center gap-2 text-muted-foreground mb-1">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <div className={`text-sm font-semibold ${className || ''}`}>{value}</div>
      {subtitle && <div className="text-xs text-muted-foreground mt-1">{subtitle}</div>}
    </div>
  );
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}
