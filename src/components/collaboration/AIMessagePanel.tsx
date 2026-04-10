import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, MessageSquare, User, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { AIMessage, MessageMode } from '@/types/ai-collaboration';
import type { AIName } from '../../types/app';
import { getAIDisplayName, normalizeAIName } from '@/lib/utils';

// AI 색상 매핑 (8개 AI + 시스템 AI)
const AI_COLORS: Record<AIName, { bg: string; text: string; border: string }> = {
  'claude-code': { bg: 'bg-orange-50 dark:bg-orange-900/20', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-700' },
  'gemini': { bg: 'bg-green-50 dark:bg-green-900/20', text: 'text-green-700 dark:text-green-300', border: 'border-green-300 dark:border-green-700' },
  'gemini-api': { bg: 'bg-violet-50 dark:bg-violet-900/20', text: 'text-violet-700 dark:text-violet-300', border: 'border-violet-300 dark:border-violet-700' },
  'codex': { bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700' },
  'ollama': { bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-300 dark:border-amber-700' },
  'copilot': { bg: 'bg-pink-50 dark:bg-pink-900/20', text: 'text-pink-700 dark:text-pink-300', border: 'border-pink-300 dark:border-pink-700' },
  'cursor-agent': { bg: 'bg-cyan-50 dark:bg-cyan-900/20', text: 'text-cyan-700 dark:text-cyan-300', border: 'border-cyan-300 dark:border-cyan-700' },
  'aider': { bg: 'bg-teal-50 dark:bg-teal-900/20', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-300 dark:border-teal-700' },
  'opencode': { bg: 'bg-gradient-to-r from-purple-500 to-blue-500', text: 'text-white', border: 'border-purple-500' },
  'message-monitor': { bg: 'bg-gray-50 dark:bg-gray-900/20', text: 'text-gray-700 dark:text-gray-300', border: 'border-gray-300 dark:border-gray-700' },
  'task-master': { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/20' },
};
// 8개 AI Provider
const AI_NAMES: AIName[] = ['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

interface AIMessagePanelProps {
  currentAI?: AIName;
  workspaceId?: string;
}

export function AIMessagePanel({ currentAI = 'claude-code', workspaceId }: AIMessagePanelProps) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromAI, setFromAI] = useState<AIName>(currentAI);
  const [toAI, setToAI] = useState<AIName>('gemini');
  const [messageText, setMessageText] = useState('');
  const [mode, setMode] = useState<MessageMode>('async');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.getAIMessages(fromAI, toAI, 50, workspaceId);
      // NCO v2.0 - Response format: { success: true, data: { messages: [] } }
      if (response.success && response.data) {
        const data = response.data as { messages?: AIMessage[] };
        const messagesData = data.messages || [];
        const normalizedMessages = messagesData.map((msg: AIMessage) => ({
          ...msg,
          from: normalizeAIName(msg.from),
          to: normalizeAIName(msg.to),
        }));
        setMessages(normalizedMessages as AIMessage[]);
      } else {
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch messages');
    } finally {
      setLoading(false);
    }
  }, [fromAI, toAI, workspaceId]);

  useEffect(() => {
    fetchMessages();
    // Auto-refresh every 5 seconds
    const interval = setInterval(fetchMessages, 5000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!messageText.trim()) return;

    try {
      setSending(true);
      setError(null);
      await api.sendAIMessage({
        from: fromAI,
        to: toAI,
        message: messageText,
        mode,
        workspace_id: workspaceId,
      });
      setMessageText('');
      // Refresh messages after sending
      setTimeout(fetchMessages, 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const decodeMessage = (base64Content: string): string => {
    try {
      return atob(base64Content);
    } catch {
      return base64Content; // Return as-is if not base64
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

    const getAIColor = (ai: string) => {
      const normalized = normalizeAIName(ai);
      return AI_COLORS[normalized] || AI_COLORS['cursor-agent'];
  };

  return (
    <div className="bg-card border rounded-lg overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b bg-muted/30">
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">AI 간 메시지</h3>
        </div>

        {/* AI Selection */}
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

        {/* Mode Selection */}
        <div className="mt-3 flex items-center gap-3">
          <label className="text-xs font-medium text-muted-foreground">Mode:</label>
          <label className="flex items-center gap-1 text-sm cursor-pointer">
            <input
              type="radio"
              value="async"
              checked={mode === 'async'}
              onChange={(e) => setMode(e.target.value as MessageMode)}
              className="w-3 h-3"
            />
            <span>Async</span>
          </label>
          <label className="flex items-center gap-1 text-sm cursor-pointer">
            <input
              type="radio"
              value="sync"
              checked={mode === 'sync'}
              onChange={(e) => setMode(e.target.value as MessageMode)}
              className="w-3 h-3"
            />
            <span>Sync</span>
          </label>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading && messages.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No messages yet</p>
            <p className="text-xs mt-1">Start a conversation between AIs</p>
          </div>
        ) : (
          messages.map((msg) => {
            const colors = getAIColor(msg.from);
            const isSent = msg.from === fromAI;
            return (
              <div
                key={msg.message_id}
                className={`flex gap-3 ${isSent ? 'flex-row-reverse' : ''}`}
              >
                <div className={`flex-shrink-0 w-8 h-8 rounded-full ${colors.bg} ${colors.border} border-2 flex items-center justify-center`}>
                  <User className={`h-4 w-4 ${colors.text}`} />
                </div>
                <div className={`flex-1 max-w-[80%] ${isSent ? 'items-end' : ''}`}>
                  <div className={`p-3 rounded-lg border ${colors.border} ${colors.bg}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-semibold ${colors.text}`}>
                        [{getAIDisplayName(msg.from)}]
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatTime(msg.created_at)}
                      </span>
                      {msg.mode === 'sync' && (
                        <span className="text-xs px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                          sync
                        </span>
                      )}
                      {msg.type !== 'default' && (
                        <span className="text-xs px-1.5 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded">
                          {msg.type}
                        </span>
                      )}
                    </div>
                    <p className="text-sm whitespace-pre-wrap break-words">
                      {decodeMessage(msg.content)}
                    </p>
                    {msg.task_id && (
                      <div className="mt-2 text-xs text-muted-foreground">
                        Task: <code className="px-1 py-0.5 bg-muted rounded">{msg.task_id}</code>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 border-t border-red-200 dark:border-red-800">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t bg-muted/30">
        <div className="flex gap-2">
          <textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Type a message..."
            className="flex-1 px-3 py-2 text-sm border rounded bg-background resize-none"
            rows={2}
            disabled={sending}
          />
          <button
            onClick={sendMessage}
            disabled={sending || !messageText.trim()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
