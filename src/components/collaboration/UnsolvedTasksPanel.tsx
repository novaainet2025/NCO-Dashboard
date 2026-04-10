import { useState, useEffect, useCallback } from 'react';
import { AlertCircle, Send, Clock, Loader2, RefreshCw, CheckCircle, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import type { TaskStatusInfo, DelegationPriority } from '@/types/ai-collaboration';
import type { AIName } from '../../types/app';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

// AI 색상 매핑
const AI_COLORS: Record<AIName, { bg: string; text: string; border: string }> = {
  'gemini': { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700' },
  'gemini-api': { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700' },
  'codex': { bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-700 dark:text-green-300', border: 'border-green-300 dark:border-green-700' },
  'ollama': { bg: 'bg-yellow-50 dark:bg-yellow-900/20', text: 'text-yellow-700 dark:text-yellow-300', border: 'border-yellow-300 dark:border-yellow-700' },
  'claude-code': { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-700' },
  'cursor-agent': { bg: 'bg-gray-50 dark:bg-background/20', text: 'text-gray-700 dark:text-gray-300', border: 'border-gray-300 dark:border-border' },
  'copilot': { bg: 'bg-indigo-50 dark:bg-indigo-900/20', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-300 dark:border-indigo-700' },
  'aider': { bg: 'bg-purple-50 dark:bg-purple-900/20', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-300 dark:border-purple-700' },
  'opencode': { bg: 'bg-gradient-to-r from-purple-500 to-blue-500', text: 'text-white', border: 'border-purple-500' },
  'message-monitor': { bg: 'bg-pink-50 dark:bg-pink-900/20', text: 'text-pink-700 dark:text-pink-300', border: 'border-pink-300 dark:border-pink-700' },
  'task-master': { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
};

// 8개 AI Provider
const AI_NAMES: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

interface UnsolvedTasksPanelProps {
  currentAI?: AIName;
  workspaceId?: string;
}

export function UnsolvedTasksPanel({ currentAI = 'claude-code', workspaceId }: UnsolvedTasksPanelProps) {
  const [tasks, setTasks] = useState<TaskStatusInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [delegating, setDelegating] = useState<string | null>(null);

  // Delegation form
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [toAI, setToAI] = useState<AIName>('gemini');
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState<DelegationPriority>('medium');

  const fetchUnsolvedTasks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.getUnsolvedTasks(50, workspaceId);
      // NCO v2.0 - Response format: { success: true, data: { tasks: [], total: number } }
      if (response.success && response.data) {
        const data = response.data as { tasks?: TaskStatusInfo[]; total?: number };
        if (data.tasks && Array.isArray(data.tasks)) {
          const normalizedTasks = data.tasks.map((task: TaskStatusInfo) => ({
            ...task,
            ai_name: normalizeAIName(task.ai_name),
          }));
          setTasks(normalizedTasks as TaskStatusInfo[]);
        } else {
          setTasks([]);
        }
      } else {
        setTasks([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch unsolved tasks');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    fetchUnsolvedTasks();
    // Auto-refresh every 10 seconds
    const interval = setInterval(fetchUnsolvedTasks, 10000);
    return () => clearInterval(interval);
  }, [fetchUnsolvedTasks]);

  const handleDelegate = async (taskId: string) => {
    if (!reason.trim()) {
      setError('Reason is required for delegation');
      return;
    }

    try {
      setDelegating(taskId);
      setError(null);
      await api.delegateTask({
        task_id: taskId,
        from_ai: currentAI,
        to_ai: toAI,
        reason,
        priority,
        workspace_id: workspaceId,
      });
      // Reset form
      setSelectedTaskId(null);
      setReason('');
      // Refresh tasks
      setTimeout(fetchUnsolvedTasks, 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delegate task');
    } finally {
      setDelegating(null);
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString('ko-KR');
  };

    const getAIColor = (ai: string) => {
      const normalized = normalizeAIName(ai);
      return AI_COLORS[normalized] || AI_COLORS['cursor-agent'];
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'solved':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'unsolved':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      case 'in_progress':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      case 'pending':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-background/30 dark:text-gray-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'solved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'unsolved':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'in_progress':
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  // Base64 decode function
  const decodeContent = (content: string, encoding?: string): string => {
    if (!content) return '';
    if (encoding === 'base64') {
      try {
        return atob(content);
      } catch (e) {
        // [REMOVED] console.error('Failed to decode base64:', e);
        return content;
      }
    }
    return content;
  };

  return (
    <div className="bg-card border rounded-lg overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">미해결 작업</h3>
          </div>
          <button
            onClick={fetchUnsolvedTasks}
            disabled={loading}
            className="p-1.5 hover:bg-muted rounded transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="text-sm text-muted-foreground">
          {tasks.length} unsolved task{tasks.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Tasks */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading && tasks.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-50 text-green-500" />
            <p>No unsolved tasks</p>
            <p className="text-xs mt-1">All tasks are resolved!</p>
          </div>
        ) : (
          tasks.map((task) => {
            const aiColors = getAIColor(task.ai_name);
            const isDelegating = delegating === task.task_id;
            const showForm = selectedTaskId === task.task_id;

            return (
              <div
                key={task.task_id}
                className="p-4 border rounded-lg hover:border-primary/50 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {getStatusIcon(task.status)}
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(task.status)}`}>
                        {task.status}
                      </span>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${aiColors.bg} ${aiColors.text} border ${aiColors.border}`}>
                        {getAIDisplayName(task.ai_name)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatTime(task.updated_at)}
                      </span>
                    </div>

                    <div className="mb-2">
                      <span className="text-xs font-medium text-muted-foreground">Task ID:</span>
                      <code className="ml-1 px-1.5 py-0.5 bg-muted rounded text-xs">{task.task_id}</code>
                    </div>

                    {task.reason && (
                      <p className="text-sm mb-2">{task.reason}</p>
                    )}

                    {/* Task Description/Content */}
                    {(task as any).description && (
                      <div className="mt-2 p-3 bg-muted/50 rounded-md text-xs">
                        <div className="font-medium text-muted-foreground mb-1.5">작업 내용:</div>
                        <p className="whitespace-pre-wrap line-clamp-4 text-foreground/90 leading-relaxed">
                          {decodeContent((task as any).description, (task as any).description_encoding)}
                        </p>
                      </div>
                    )}

                    {task.solved_by && (
                      <div className="text-xs text-muted-foreground">
                        Solved by: <span className="font-medium">{task.solved_by}</span>
                        {task.solved_at && ` at ${formatTime(task.solved_at)}`}
                      </div>
                    )}
                  </div>

                  {task.status === 'unsolved' && (
                    <button
                      onClick={() => setSelectedTaskId(selectedTaskId === task.task_id ? null : task.task_id)}
                      disabled={isDelegating}
                      className="ml-4 px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1"
                    >
                      <Send className="h-3 w-3" />
                      Delegate
                    </button>
                  )}
                </div>

                {/* Delegation Form */}
                {showForm && task.status === 'unsolved' && (
                  <div className="mt-3 pt-3 border-t space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Delegate To:</label>
                        <select
                          value={toAI}
                          onChange={(e) => setToAI(e.target.value as AIName)}
                          className="w-full px-2 py-1 text-sm border rounded bg-background"
                          disabled={isDelegating}
                        >
                          {AI_NAMES.filter((ai) => ai !== currentAI).map((ai) => (
                            <option key={ai} value={ai}>
                              {getAIDisplayName(ai)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">Priority:</label>
                        <select
                          value={priority}
                          onChange={(e) => setPriority(e.target.value as DelegationPriority)}
                          className="w-full px-2 py-1 text-sm border rounded bg-background"
                          disabled={isDelegating}
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="urgent">Urgent</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Reason:</label>
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Why are you delegating this task?"
                        className="w-full px-2 py-1 text-sm border rounded bg-background resize-none"
                        rows={2}
                        disabled={isDelegating}
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDelegate(task.task_id)}
                        disabled={isDelegating || !reason.trim()}
                        className="flex-1 px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        {isDelegating ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Delegating...
                          </>
                        ) : (
                          <>
                            <Send className="h-3 w-3" />
                            Confirm Delegation
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setSelectedTaskId(null);
                          setReason('');
                        }}
                        disabled={isDelegating}
                        className="px-3 py-1.5 bg-muted text-muted-foreground text-xs rounded hover:bg-muted/80 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 border-t border-red-200 dark:border-red-800">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}
    </div>
  );
}
