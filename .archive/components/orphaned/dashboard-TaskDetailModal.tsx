import { X, Copy, Check, ExternalLink, Calendar, Clock, User, Target, Zap } from 'lucide-react';
import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { StatusBadge } from '@/components/common/StatusBadge';
import type { Task } from '@/types/api';

interface TaskDetailModalProps {
  task: Task;
  onClose: () => void;
}

export function TaskDetailModal({ task, onClose }: TaskDetailModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (text: string, fieldName: string) => {
    if (!text) {
      alert('Nothing to copy - field is empty');
      return;
    }

    try {
      // Check if Clipboard API is available
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for browsers without Clipboard API
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
          document.execCommand('copy');
          textArea.remove();
        } catch (err) {
          textArea.remove();
          throw err;
        }
      }
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
      alert(`Failed to copy ${fieldName}: ${err instanceof Error ? err.message : 'Unknown error'}\n\nPlease check browser permissions for clipboard access.`);
    }
  };

  const formatDuration = (ms?: number) => {
    if (!ms) return 'N/A';
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const CopyButton = ({ text, fieldName }: { text: string; fieldName: string }) => (
    <button
      onClick={() => handleCopy(text, fieldName)}
      className="p-1.5 hover:bg-muted rounded transition-colors"
      title={`Copy ${fieldName}`}
    >
      {copiedField === fieldName ? (
        <Check className="h-4 w-4 text-green-600" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
    </button>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-card rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b bg-muted/30">
          <div className="flex items-center gap-3">
            <ExternalLink className="h-6 w-6 text-primary" />
            <div>
              <h2 className="text-xl font-bold text-foreground">
                {task.task_name || 'Untitled Task'}
              </h2>
              <p className="text-sm text-muted-foreground">Task ID: {task.id}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status Overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Target className="h-3 w-3" />
                Status
              </div>
              <StatusBadge status={task.status} />
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <User className="h-3 w-3" />
                AI Agent
              </div>
              <div className="font-medium capitalize">{task.to}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Duration
              </div>
              <div className="font-medium">{formatDuration(task.duration_ms)}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Zap className="h-3 w-3" />
                Progress
              </div>
              <div className="font-medium">{task.progress || 0}%</div>
            </div>
          </div>

          {/* Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <User className="h-3 w-3" />
                From
              </div>
              <div className="font-medium capitalize">{task.from}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Workspace
              </div>
              <div className="font-medium">{task.workspace_name || task.workspace_id || 'N/A'}</div>
            </div>
            <div className="space-y-1">
              <div className="text-sm text-muted-foreground">Created</div>
              <div className="font-medium text-sm">
                {(() => {
                  try {
                    if (!task.created_at) return 'N/A';
                    const date = new Date(task.created_at);
                    if (isNaN(date.getTime())) return 'Invalid date';
                    return formatDistanceToNow(date, { addSuffix: true });
                  } catch (e) {
                    return 'Invalid date';
                  }
                })()}
              </div>
            </div>
            {task.updated_at && (
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Updated</div>
                <div className="font-medium text-sm">
                  {(() => {
                    try {
                      const date = new Date(task.updated_at);
                      if (isNaN(date.getTime())) return 'Invalid date';
                      return formatDistanceToNow(date, { addSuffix: true });
                    } catch (e) {
                      return 'Invalid date';
                    }
                  })()}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {task.description && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Description</h3>
                <CopyButton text={task.description} fieldName="description" />
              </div>
              <div className="bg-muted/50 rounded-lg p-4 text-sm whitespace-pre-wrap break-words">
                {task.description}
              </div>
            </div>
          )}

          {/* Error */}
          {task.error && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-destructive flex items-center gap-2">
                  <X className="h-4 w-4" />
                  Error
                </h3>
                <CopyButton text={task.error} fieldName="error" />
              </div>
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 text-sm text-destructive whitespace-pre-wrap break-words">
                {task.error}
              </div>
            </div>
          )}

          {/* Result - support both 'result' (legacy) and 'response' (NCO backend) fields */}
          {(task.result || task.response) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-600" />
                  Result
                  <span className="text-xs text-muted-foreground font-normal">
                    ({(task.result || task.response || '').length.toLocaleString()} characters)
                  </span>
                </h3>
                <CopyButton text={task.result || task.response || ''} fieldName="result" />
              </div>
              <div className="bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800 rounded-lg p-4 text-sm whitespace-pre-wrap break-words max-h-96 overflow-y-auto">
                {task.result || task.response}
              </div>
            </div>
          )}

          {/* No Result/Error */}
          {!task.result && !task.response && !task.error && task.status === 'completed' && (
            <div className="bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4 text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ Task completed but no result was returned
            </div>
          )}

          {!task.result && !task.response && !task.error && (task.status === 'pending' || task.status === 'running' || task.status === 'queued' || task.status === 'processing') && (
            <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 rounded-lg p-4 text-sm text-blue-800 dark:text-blue-200">
              ⏳ Task is {task.status}... Results will appear here when complete
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t bg-muted/30">
          <button
            onClick={() => handleCopy(JSON.stringify(task, null, 2), 'full-task')}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            {copiedField === 'full-task' ? (
              <>
                <Check className="h-4 w-4" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Full Task JSON
              </>
            )}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-card border rounded-lg hover:bg-accent transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
