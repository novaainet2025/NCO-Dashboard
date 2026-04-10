import React from 'react';
import { X, AlertCircle, CheckCircle2, XCircle, Clock, Activity, Shield, Zap, Server } from 'lucide-react';

export interface EventDetail {
  id: string;
  type: string;
  timestamp: string;
  daemon?: string | null;
  pid?: string | null;
  exitCode?: string | null;
  exitReason?: string | null;
  taskId?: string | null;
  ai?: string | null;
  error?: string | null;
  issue?: string | null;
  severity?: string | null;
  newPid?: string | null;
  recoveryDuration?: string | null;
  failureCount?: string | null;
  workspace?: string | null;
  workspaceId?: string | null;
  raw?: Record<string, unknown> | null;
}

interface EventDetailModalProps {
  event: EventDetail | null;
  onClose: () => void;
}

const getEventIcon = (type: string) => {
  switch (type) {
    case 'daemon_death':
      return <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />;
    case 'daemon_recovered':
      return <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />;
    case 'daemon_health_degraded':
      return <AlertCircle className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />;
    case 'task_failed':
      return <XCircle className="h-6 w-6 text-red-600 dark:text-red-400" />;
    default:
      return <Activity className="h-6 w-6 text-blue-600 dark:text-blue-400" />;
  }
};

const getEventTitle = (type: string) => {
  switch (type) {
    case 'daemon_death':
      return 'Daemon Death';
    case 'daemon_recovered':
      return 'Daemon Recovered';
    case 'daemon_health_degraded':
      return 'Health Degraded';
    case 'task_failed':
      return 'Task Failed';
    default:
      return type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
};

const getEventColor = (type: string, severity?: string | null) => {
  if (severity === 'critical') {
    return 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800';
  }
  if (severity === 'warning') {
    return 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800';
  }

  switch (type) {
    case 'daemon_death':
    case 'task_failed':
      return 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800';
    case 'daemon_recovered':
      return 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800';
    case 'daemon_health_degraded':
      return 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800';
    default:
      return 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800';
  }
};

export const EventDetailModal: React.FC<EventDetailModalProps> = ({ event, onClose }) => {
  if (!event) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 dark:bg-black/70"
        onClick={onClose}
        aria-label="Close modal"
      />

      {/* Modal */}
      <div className="relative bg-card border rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col dark:border-border">
        {/* Header */}
        <div className={`flex items-center justify-between p-6 border-b ${getEventColor(event.type, event.severity)} dark:border-border`}>
          <div className="flex items-center gap-3">
            {getEventIcon(event.type)}
            <div>
              <h3 className="text-xl font-semibold dark:text-foreground">{getEventTitle(event.type)}</h3>
              <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                <Clock className="h-3 w-3" />
                {new Date(event.timestamp).toLocaleString()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-md transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Event Type</label>
              <p className="mt-1 font-medium dark:text-foreground">{event.type}</p>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Timestamp</label>
              <p className="mt-1 font-medium dark:text-foreground">{new Date(event.timestamp).toLocaleString()}</p>
            </div>
          </div>

          {/* Daemon Info */}
          {(event.daemon || event.pid || event.newPid) && (
            <div className="border rounded-lg p-4 dark:border-border">
              <h4 className="font-semibold mb-3 flex items-center gap-2 dark:text-foreground">
                <Server className="h-4 w-4" />
                Daemon Information
              </h4>
              <div className="grid grid-cols-2 gap-4">
                {event.daemon && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Daemon</label>
                    <p className="mt-1 font-medium capitalize dark:text-foreground">{event.daemon}</p>
                  </div>
                )}
                {event.pid && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Old PID</label>
                    <p className="mt-1 font-mono text-sm dark:text-foreground">{event.pid}</p>
                  </div>
                )}
                {event.newPid && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">New PID</label>
                    <p className="mt-1 font-mono text-sm text-green-600 dark:text-green-400">{event.newPid}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Exit Info */}
          {(event.exitCode || event.exitReason) && (
            <div className="border rounded-lg p-4 dark:border-border">
              <h4 className="font-semibold mb-3 flex items-center gap-2 dark:text-foreground">
                <AlertCircle className="h-4 w-4" />
                Exit Information
              </h4>
              <div className="grid grid-cols-2 gap-4">
                {event.exitCode && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Exit Code</label>
                    <p className="mt-1 font-mono text-sm dark:text-foreground">{event.exitCode}</p>
                  </div>
                )}
                {event.exitReason && (
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-muted-foreground">Exit Reason</label>
                    <p className="mt-1 text-sm dark:text-foreground">{event.exitReason}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Task Info */}
          {event.taskId && (
            <div className="border rounded-lg p-4 dark:border-border">
              <h4 className="font-semibold mb-3 flex items-center gap-2 dark:text-foreground">
                <Activity className="h-4 w-4" />
                Task Information
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Task ID</label>
                  <p className="mt-1 font-mono text-sm dark:text-foreground">{event.taskId}</p>
                </div>
                {event.ai && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">AI</label>
                    <p className="mt-1 font-medium capitalize dark:text-foreground">{event.ai}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error Info */}
          {event.error && (
            <div className="border rounded-lg p-4 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10">
              <h4 className="font-semibold mb-3 flex items-center gap-2 text-red-600 dark:text-red-400">
                <XCircle className="h-4 w-4" />
                Error
              </h4>
              <p className="text-sm font-mono whitespace-pre-wrap break-words text-red-800 dark:text-red-200">
                {event.error}
              </p>
            </div>
          )}

          {/* Health Info */}
          {(event.issue || event.severity) && (
            <div className="border rounded-lg p-4 dark:border-border">
              <h4 className="font-semibold mb-3 flex items-center gap-2 dark:text-foreground">
                <Shield className="h-4 w-4" />
                Health Information
              </h4>
              <div className="grid grid-cols-2 gap-4">
                {event.issue && (
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-muted-foreground">Issue</label>
                    <p className="mt-1 text-sm dark:text-foreground">{event.issue}</p>
                  </div>
                )}
                {event.severity && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Severity</label>
                    <p className={`mt-1 font-medium capitalize ${
                      event.severity === 'critical' ? 'text-red-600 dark:text-red-400' :
                      event.severity === 'warning' ? 'text-yellow-600 dark:text-yellow-400' :
                      'text-gray-600 dark:text-gray-400'
                    }`}>
                      {event.severity}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Recovery Info */}
          {(event.recoveryDuration || event.failureCount) && (
            <div className="border rounded-lg p-4 border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/10">
              <h4 className="font-semibold mb-3 flex items-center gap-2 text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-4 w-4" />
                Recovery Information
              </h4>
              <div className="grid grid-cols-2 gap-4">
                {event.recoveryDuration && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Recovery Duration</label>
                    <p className="mt-1 font-medium text-green-600 dark:text-green-400">{event.recoveryDuration}ms</p>
                  </div>
                )}
                {event.failureCount && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Failure Count</label>
                    <p className="mt-1 font-medium dark:text-foreground">{event.failureCount}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Workspace Info */}
          {(event.workspace || event.workspaceId) && (
            <div className="border rounded-lg p-4 dark:border-border">
              <h4 className="font-semibold mb-3 flex items-center gap-2 dark:text-foreground">
                <Zap className="h-4 w-4" />
                Workspace Information
              </h4>
              <div className="grid grid-cols-1 gap-4">
                {event.workspace && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Workspace Path</label>
                    <p className="mt-1 text-sm font-mono break-all dark:text-foreground">{event.workspace}</p>
                  </div>
                )}
                {event.workspaceId && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Workspace ID</label>
                    <p className="mt-1 text-sm font-mono dark:text-foreground">{event.workspaceId}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Raw Event Data */}
          {event.raw && (
            <details className="border rounded-lg p-4 dark:border-border">
              <summary className="font-semibold cursor-pointer dark:text-foreground">
                Raw Event Data
              </summary>
              <pre className="mt-3 text-xs overflow-auto bg-muted p-3 rounded dark:bg-muted/50">
                {String(JSON.stringify(event.raw, null, 2))}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
};

export default EventDetailModal;
