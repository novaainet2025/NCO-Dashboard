import { useState, useEffect, useCallback, useMemo } from 'react';
import { Send, CheckCircle, XCircle, Clock, AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import type { Delegation, DelegationPriority } from '@/types/ai-collaboration';
import type { AIName } from '../../types/app';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';
import { useAIProviders } from '@/context/AIProviderContext';

// AI 색상 매핑 (기본값)
const DEFAULT_AI_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'gemini': { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700' },
  'codex': { bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-700 dark:text-green-300', border: 'border-green-300 dark:border-green-700' },
  'ollama': { bg: 'bg-yellow-50 dark:bg-yellow-900/20', text: 'text-yellow-700 dark:text-yellow-300', border: 'border-yellow-300 dark:border-yellow-700' },
  'claude-code': { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-700' },
  'cursor-agent': { bg: 'bg-gray-50 dark:bg-background/20', text: 'text-gray-700 dark:text-gray-300', border: 'border-gray-300 dark:border-border' },
  'copilot': { bg: 'bg-indigo-50 dark:bg-indigo-900/20', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-300 dark:border-indigo-700' },
  'message-monitor': { bg: 'bg-pink-50 dark:bg-pink-900/20', text: 'text-pink-700 dark:text-pink-300', border: 'border-pink-300 dark:border-pink-700' },
  'task-master': { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
};

// Default AI names (8 providers)
const DEFAULT_AI_NAMES: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

interface TaskDelegationPanelProps {
  currentAI?: AIName;
  workspaceId?: string;
}

export function TaskDelegationPanel({ currentAI = 'claude-code', workspaceId }: TaskDelegationPanelProps) {
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Get enabled providers from context
  const { enabledProviders, isProviderEnabled } = useAIProviders();

  // Build AI_NAMES from enabled providers
  const AI_NAMES = useMemo<AIName[]>(() => {
    if (enabledProviders.length === 0) {
      return DEFAULT_AI_NAMES;
    }
    return enabledProviders.map(p => p.id as AIName);
  }, [enabledProviders]);

  // Build AI_COLORS from context + defaults
  const AI_COLORS = useMemo(() => {
    return DEFAULT_AI_COLORS;
  }, []);

  // Delegation form
  const [taskId, setTaskId] = useState('');
  const [fromAI, setFromAI] = useState<AIName>(currentAI);
  const [toAI, setToAI] = useState<AIName>(AI_NAMES[0] || 'gemini');
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState<DelegationPriority>('medium');
  const [delegating, setDelegating] = useState(false);

  const fetchDelegations = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.getPendingDelegations(currentAI, 50, workspaceId);
      // NCO v2.0 - Response format: { success: true, data: { delegations: [] } }
      if (response.success && response.data) {
        const data = response.data as { delegations?: Delegation[] };
        const delegationsData = data.delegations || [];
        const normalizedDelegations = delegationsData.map((delegation: Delegation) => ({
          ...delegation,
          from_ai: normalizeAIName(delegation.from_ai),
          to_ai: normalizeAIName(delegation.to_ai),
        }));
        setDelegations(normalizedDelegations as Delegation[]);
      } else {
        setDelegations([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch delegations');
    } finally {
      setLoading(false);
    }
  }, [currentAI, workspaceId]);

  useEffect(() => {
    fetchDelegations();
    // Auto-refresh every 10 seconds
    const interval = setInterval(fetchDelegations, 10000);
    return () => clearInterval(interval);
  }, [fetchDelegations]);

  const handleDelegate = async () => {
    if (!taskId.trim() || !reason.trim()) {
      setError('Task ID and reason are required');
      return;
    }

    try {
      setDelegating(true);
      setError(null);
      await api.delegateTask({
        task_id: taskId,
        from_ai: fromAI,
        to_ai: toAI,
        reason,
        priority,
        workspace_id: workspaceId,
      });
      // Reset form
      setTaskId('');
      setReason('');
      // Refresh delegations
      setTimeout(fetchDelegations, 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delegate task');
    } finally {
      setDelegating(false);
    }
  };

  const handleAccept = async (delegationId: string) => {
    try {
      await api.acceptDelegation(delegationId, {
        ai_name: currentAI,
        workspace_id: workspaceId,
      });
      fetchDelegations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept delegation');
    }
  };

  const handleReject = async (delegationId: string, rejectionReason?: string) => {
    try {
      await api.rejectDelegation(delegationId, {
        ai_name: currentAI,
        rejection_reason: rejectionReason || 'No reason provided',
        workspace_id: workspaceId,
      });
      fetchDelegations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject delegation');
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString('ko-KR');
  };

  const getPriorityColor = (priority: DelegationPriority) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      case 'high':
        return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
      case 'medium':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'low':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-background/30 dark:text-gray-300';
    }
  };

  const getAIColor = (ai: AIName) => {
      return AI_COLORS[ai] || DEFAULT_AI_COLORS['cursor-agent'];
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
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Send className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold">작업 위임</h3>
          </div>
          <button
            onClick={fetchDelegations}
            disabled={loading}
            className="p-1.5 hover:bg-muted rounded transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Delegation Form */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Task ID:</label>
              <input
                type="text"
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                placeholder="task_123"
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Priority:</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as DelegationPriority)}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">From:</label>
              <select
                value={fromAI}
                onChange={(e) => setFromAI(e.target.value as AIName)}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              >
                {AI_NAMES.map((ai) => (
                  <option key={ai} value={ai}>
                    {getAIDisplayName(ai)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">To:</label>
              <select
                value={toAI}
                onChange={(e) => setToAI(e.target.value as AIName)}
                className="w-full px-2 py-1 text-sm border rounded bg-background"
              >
                {AI_NAMES.filter((ai) => ai !== fromAI).map((ai) => (
                  <option key={ai} value={ai}>
                    {getAIDisplayName(ai)}
                  </option>
                ))}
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
            />
          </div>

          <button
            onClick={handleDelegate}
            disabled={delegating || !taskId.trim() || !reason.trim()}
            className="w-full px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {delegating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Delegating...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                Delegate Task
              </>
            )}
          </button>
        </div>
      </div>

      {/* Pending Delegations */}
      <div className="flex-1 overflow-y-auto p-4">
        <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Pending Delegations ({delegations.length})
        </h4>

        {loading && delegations.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : delegations.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No pending delegations</p>
          </div>
        ) : (
          <div className="space-y-3">
            {delegations.map((delegation) => {
              const fromColors = getAIColor(delegation.from_ai);
              const toColors = getAIColor(delegation.to_ai);
              const isForMe = delegation.to_ai === currentAI;

              return (
                <div
                  key={delegation.delegation_id}
                  className={`p-4 border rounded-lg ${
                    isForMe ? 'bg-blue-50 dark:bg-blue-900/10 border-blue-300 dark:border-blue-700' : ''
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${getPriorityColor(delegation.priority)}`}>
                          {delegation.priority}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatTime(delegation.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${fromColors.bg} ${fromColors.text} border ${fromColors.border}`}>
                          {getAIDisplayName(delegation.from_ai)}
                        </span>
                        <span className="text-muted-foreground">→</span>
                        <span className={`px-2 py-1 rounded text-xs font-medium ${toColors.bg} ${toColors.text} border ${toColors.border}`}>
                          {getAIDisplayName(delegation.to_ai)}
                        </span>
                      </div>

                      <div className="mb-2">
                        <span className="text-xs font-medium text-muted-foreground">Task ID:</span>
                        <code className="ml-1 px-1.5 py-0.5 bg-muted rounded text-xs">{delegation.task_id}</code>
                      </div>

                      <p className="text-sm mb-2">{delegation.reason}</p>

                      {/* Task Content/Description */}
                      {((delegation as any).description || delegation.task_message) && (
                        <div className="mt-2 p-3 bg-muted/50 rounded-md text-xs">
                          <div className="font-medium text-muted-foreground mb-1.5">작업 내용:</div>
                          <p className="whitespace-pre-wrap line-clamp-4 text-foreground/90 leading-relaxed">
                            {(delegation as any).description
                              ? decodeContent((delegation as any).description, (delegation as any).description_encoding)
                              : delegation.task_message
                            }
                          </p>
                        </div>
                      )}
                    </div>

                    {isForMe && delegation.status === 'pending' && (
                      <div className="flex gap-2 ml-4">
                        <button
                          onClick={() => handleAccept(delegation.delegation_id)}
                          className="px-3 py-1.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 flex items-center gap-1"
                        >
                          <CheckCircle className="h-3 w-3" />
                          Accept
                        </button>
                        <button
                          onClick={() => handleReject(delegation.delegation_id)}
                          className="px-3 py-1.5 bg-red-600 text-white text-xs rounded hover:bg-red-700 flex items-center gap-1"
                        >
                          <XCircle className="h-3 w-3" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>

                  {delegation.status !== 'pending' && (
                    <div className="mt-2 pt-2 border-t">
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        delegation.status === 'accepted'
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                      }`}>
                        {delegation.status === 'accepted' ? '✓ Accepted' : '✗ Rejected'}
                        {delegation.accepted_at && ` at ${formatTime(delegation.accepted_at)}`}
                        {delegation.rejected_at && ` at ${formatTime(delegation.rejected_at)}`}
                      </span>
                      {delegation.rejection_reason && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Reason: {delegation.rejection_reason}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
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
