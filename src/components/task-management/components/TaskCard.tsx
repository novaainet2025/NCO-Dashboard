import React, { useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, GitBranch, ChevronDown, ChevronRight, User, Calendar, MoreVertical, ExternalLink, Send, RefreshCw, Download } from 'lucide-react';

interface TaskCardProps {
  task: {
    id: string;
    title: string;
    description: string;
    status: 'pending' | 'in-progress' | 'delegated' | 'done' | 'blocked';
    assignedAI: string;
    priority: string;
    createdAt: number;
    updatedAt: number;
    workspace?: string;  // NEW: workspace info
    parentTaskId?: string;
    subtasks?: string[];
    ipc_task_id?: string;  // NEW: IPC task ID reference
    delegationHistory?: Array<{
      from: string;
      to: string;
      reason: string;
      timestamp: number;
    }>;
  };
  onDelegate?: (taskId: string, targetAI: string, reason: string) => void;
  onStatusChange?: (taskId: string, newStatus: string, note: string) => void;
  onSendToAI?: (taskId: string, aiName: string) => Promise<void>;  // NEW
  onCheckIPCStatus?: (taskId: string) => Promise<void>;  // NEW
  onCopyIPCResult?: (taskId: string) => Promise<void>;  // NEW
  onClick?: () => void;
  depth?: number;
}

const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onDelegate,
  onStatusChange,
  onSendToAI,
  onCheckIPCStatus,
  onCopyIPCResult,
  onClick,
  depth = 0
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showDelegateForm, setShowDelegateForm] = useState(false);
  const [delegateTarget, setDelegateTarget] = useState('gemini');
  const [delegateReason, setDelegateReason] = useState('');
  const [showIPCForm, setShowIPCForm] = useState(false);  // NEW
  const [ipcAI, setIpcAI] = useState('gemini');  // NEW
  const [isProcessing, setIsProcessing] = useState(false);  // NEW

  const getStatusIcon = () => {
    switch (task.status) {
      case 'done':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'in-progress':
        return <Clock className="w-5 h-5 text-blue-500 animate-pulse" />;
      case 'blocked':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case 'delegated':
        return <GitBranch className="w-5 h-5 text-purple-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = () => {
    switch (task.status) {
      case 'done':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'blocked':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'delegated':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-foreground';
    }
  };

  const getPriorityColor = () => {
    switch (task.priority) {
      case 'critical':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'high':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
      case 'medium':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'low':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-foreground';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleDelegate = () => {
    if (onDelegate && delegateTarget && delegateReason) {
      onDelegate(task.id, delegateTarget, delegateReason);
      setShowDelegateForm(false);
      setDelegateReason('');
    }
  };

  const handleStatusClick = () => {
    if (!onStatusChange) return;

    const statusFlow: Record<string, string> = {
      pending: 'in-progress',
      'in-progress': 'done',
      delegated: 'in-progress',
      blocked: 'pending',
      done: 'pending',
    };

    const newStatus = statusFlow[task.status];
    onStatusChange(task.id, newStatus, `Status changed from ${task.status} to ${newStatus}`);
  };

  // NEW: IPC Integration handlers
  const handleSendToIPC = async () => {
    if (!onSendToAI) return;
    setIsProcessing(true);
    try {
      await onSendToAI(task.id, ipcAI);
      setShowIPCForm(false);
    } catch (error) {
      // [REMOVED] console.error('Failed to send to IPC AI:', error);
      alert('Failed to send task to AI. Check console for details.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCheckIPCStatus = async () => {
    if (!onCheckIPCStatus) return;
    setIsProcessing(true);
    try {
      await onCheckIPCStatus(task.id);
    } catch (error) {
      // [REMOVED] console.error('Failed to check IPC status:', error);
      alert('Failed to check status. Check console for details.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyIPCResult = async () => {
    if (!onCopyIPCResult) return;
    setIsProcessing(true);
    try {
      await onCopyIPCResult(task.id);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy IPC result:', error);
      alert('Failed to copy result. Check console for details.');
    } finally {
      setIsProcessing(false);
    }
  };

  const marginLeft = depth * 24;

  return (
    <div className="border-l-4 border-blue-500" style={{ marginLeft: `${marginLeft}px` }}>
      <div
        className="bg-card rounded-r-lg border border-l-0 dark:border-border hover:shadow-md transition-shadow cursor-pointer"
        onClick={onClick}
      >
        <div className="p-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              {/* Status Icon */}
              <button
                onClick={handleStatusClick}
                className="mt-1 hover:scale-110 transition-transform flex-shrink-0"
                title={`Click to change status (current: ${task.status})`}
              >
                {getStatusIcon()}
              </button>

              {/* Task Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <h4 className="font-semibold dark:text-foreground">{task.title}</h4>
                  {task.subtasks && task.subtasks.length > 0 && (
                    <button
                      onClick={() => setExpanded(!expanded)}
                      className="flex-shrink-0 p-1 hover:bg-gray-100 dark:hover:bg-card rounded"
                    >
                      {expanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                {task.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {task.description}
                  </p>
                )}

                {/* Badges */}
                <div className="flex flex-wrap gap-2 mt-2">
                  <span className={`px-2 py-1 text-xs font-medium rounded ${getStatusColor()}`}>
                    {task.status?.toUpperCase() || 'PENDING'}
                  </span>
                  <span className={`px-2 py-1 text-xs font-medium rounded ${getPriorityColor()}`}>
                    {task.priority?.toUpperCase() || 'MEDIUM'}
                  </span>
                  <span className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-foreground rounded flex items-center gap-1">
                    <User className="w-3 h-3" />
                    {task.assignedAI}
                  </span>
                  {task.workspace && (
                    <span className="px-2 py-1 text-xs bg-purple-100 dark:bg-purple-900/20 text-purple-800 dark:text-purple-300 rounded flex items-center gap-1">
                      📁 {task.workspace}
                    </span>
                  )}
                  <span className="px-2 py-1 text-xs text-muted-foreground flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(task.createdAt * 1000).toLocaleString()}
                  </span>
                  {task.subtasks && task.subtasks.length > 0 && (
                    <span className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded">
                      {task.subtasks.length} subtasks
                    </span>
                  )}
                </div>

                {/* Delegation History */}
                {task.delegationHistory && task.delegationHistory.length > 0 && expanded && (
                  <div className="mt-3 p-3 bg-gray-50 dark:bg-card rounded-md">
                    <div className="text-xs font-medium text-muted-foreground mb-2">
                      Delegation History:
                    </div>
                    <div className="space-y-1">
                      {task.delegationHistory.map((delegation, idx) => (
                        <div key={idx} className="text-xs text-muted-foreground">
                          {delegation.from} → {delegation.to}: {delegation.reason}
                          <span className="ml-2 text-gray-400">
                            ({new Date(delegation.timestamp).toLocaleString()})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-1 flex-shrink-0">
              {/* NEW: Send to IPC AI button (only for non-delegated tasks) */}
              {task.status !== 'delegated' && !task.ipc_task_id && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowIPCForm(!showIPCForm);
                  }}
                  className="p-2 hover:bg-green-100 dark:hover:bg-green-900 rounded text-green-600 dark:text-green-400"
                  title="Send to NCO AI"
                  disabled={isProcessing}
                >
                  <Send className="w-4 h-4" />
                </button>
              )}

              {/* NEW: Check IPC Status button (only for delegated tasks with IPC ID) */}
              {task.ipc_task_id && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCheckIPCStatus();
                    }}
                    className="p-2 hover:bg-blue-100 dark:hover:bg-blue-900 rounded text-blue-600 dark:text-blue-400"
                    title="Check IPC Status"
                    disabled={isProcessing}
                  >
                    <RefreshCw className={`w-4 h-4 ${isProcessing ? 'animate-spin' : ''}`} />
                  </button>

                  {/* NEW: Copy IPC Result button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyIPCResult();
                    }}
                    className="p-2 hover:bg-purple-100 dark:hover:bg-purple-900 rounded text-purple-600 dark:text-purple-400"
                    title="Copy AI Result"
                    disabled={isProcessing}
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDelegateForm(!showDelegateForm);
                }}
                className="p-2 hover:bg-gray-100 dark:hover:bg-card rounded"
                title="Delegate task"
              >
                <GitBranch className="w-4 h-4" />
              </button>
              <button
                className="p-2 hover:bg-gray-100 dark:hover:bg-card rounded"
                title="View details"
                onClick={(e) => {
                  e.stopPropagation();
                  onClick?.();
                }}
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Delegation Form */}
          {showDelegateForm && (
            <div className="mt-4 p-4 bg-gray-50 dark:bg-card rounded-md space-y-3">
              <div className="text-sm font-medium dark:text-foreground">Delegate Task</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1 dark:text-foreground">
                    Target AI
                  </label>
                  <select
                    value={delegateTarget}
                    onChange={(e) => setDelegateTarget(e.target.value)}
                    className="w-full px-2 py-1 text-sm border rounded dark:bg-gray-700 dark:border-border dark:text-foreground"
                  >
                    <option value="gemini">Gemini</option>
                    <option value="codex">Codex</option>
                    <option value="ollama">Ollama</option>
                    <option value="cursor-agent">Cursor Agent</option>
                    <option value="claude-code">Claude Code</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1 dark:text-foreground">
                    Reason
                  </label>
                  <input
                    type="text"
                    value={delegateReason}
                    onChange={(e) => setDelegateReason(e.target.value)}
                    placeholder="Why delegate?"
                    className="w-full px-2 py-1 text-sm border rounded dark:bg-gray-700 dark:border-border dark:text-foreground"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleDelegate}
                  disabled={!delegateReason}
                  className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Delegate
                </button>
                <button
                  onClick={() => {
                    setShowDelegateForm(false);
                    setDelegateReason('');
                  }}
                  className="px-3 py-1 text-sm border rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* NEW: IPC AI Integration Form */}
          {showIPCForm && (
            <div className="mt-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-md space-y-3 border-2 border-green-200 dark:border-green-800">
              <div className="text-sm font-medium text-green-800 dark:text-green-200 flex items-center gap-2">
                <Send className="w-4 h-4" />
                Send to NCO AI
              </div>
              <div className="text-xs text-muted-foreground">
                This will send the task to an AI worker daemon via NCO for processing.
              </div>
              <div>
                <label className="block text-xs font-medium mb-1 text-green-800 dark:text-green-200">
                  Select AI Worker
                </label>
                <select
                  value={ipcAI}
                  onChange={(e) => setIpcAI(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-green-300 dark:border-green-700 rounded dark:bg-card dark:text-foreground focus:ring-2 focus:ring-green-500"
                  disabled={isProcessing}
                >
                  <option value="gemini">Gemini (Fast, 8-12s)</option>
                  <option value="codex">Codex (Code, 20-30s)</option>
                  <option value="ollama">Ollama (Editing, 7-10s)</option>
                  <option value="cursor-agent">Cursor Agent (Analysis)</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleSendToIPC}
                  disabled={isProcessing}
                  className="px-4 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send Task
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowIPCForm(false);
                  }}
                  disabled={isProcessing}
                  className="px-4 py-2 text-sm border border-gray-300 dark:border-border rounded hover:bg-gray-100 dark:hover:bg-gray-700 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* NEW: IPC Status Info (show if task has IPC ID) */}
          {task.ipc_task_id && (
            <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-200 dark:border-blue-800">
              <div className="text-xs font-medium text-blue-800 dark:text-blue-200 mb-1">
                NCO Integration
              </div>
              <div className="text-xs text-muted-foreground">
                IPC Task ID: <code className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded">{task.ipc_task_id}</code>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Assigned AI: <span className="font-medium">{task.assignedAI}</span>
              </div>
              <div className="flex gap-2 mt-2">
                <button
                  onClick={handleCheckIPCStatus}
                  disabled={isProcessing}
                  className="px-3 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded hover:bg-blue-200 dark:hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${isProcessing ? 'animate-spin' : ''}`} />
                  Check Status
                </button>
                <button
                  onClick={handleCopyIPCResult}
                  disabled={isProcessing}
                  className="px-3 py-1 text-xs bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded hover:bg-purple-200 dark:hover:bg-purple-800 disabled:opacity-50 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  Copy Result
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TaskCard;
