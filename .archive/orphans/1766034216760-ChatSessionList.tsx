/**
 * ChatSessionList - Session Management Component
 * Displays list of chat sessions with ability to create new, switch, and delete sessions
 */

import React, { useState, useEffect } from 'react';
import { Plus, MessageSquare, Trash2, Clock, Hash } from 'lucide-react';

interface ChatSession {
  id: string;
  workspaceId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  lastMessage: string | null;
  metadata: Record<string, any>;
}

interface ChatSessionListProps {
  workspaceId: string;
  currentSessionId: string | null;
  onSessionSelect: (sessionId: string | null) => void;
  onNewSession: () => void;
}

export default function ChatSessionList({
  workspaceId,
  currentSessionId,
  onSessionSelect,
  onNewSession
}: ChatSessionListProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load sessions
  const loadSessions = async () => {
    try {
      const response = await fetch(`/api/chat/sessions?workspace=${workspaceId}&limit=50`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSessions(data.sessions);
        }
      }
    } catch (error) {
      console.error('[ChatSessionList] Failed to load sessions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
    // 🔥 자동 새로고침 비활성화 - 채팅 내용 유지
    // const interval = setInterval(loadSessions, 5000);
    // return () => clearInterval(interval);
  }, [workspaceId]);

  // Delete session
  const handleDelete = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!confirm('Delete this chat session? This will remove all messages.')) return;

    try {
      const response = await fetch(`/api/chat/sessions/${sessionId}?workspace=${workspaceId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          onSessionSelect(null);
        }
      }
    } catch (error) {
      console.error('[ChatSessionList] Failed to delete session:', error);
    }
  };

  // Format time
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b bg-muted/30">
        <button
          onClick={onNewSession}
          className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center p-8 text-muted-foreground">
            <Clock className="h-4 w-4 animate-spin mr-2" />
            Loading sessions...
          </div>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-muted-foreground">
            <MessageSquare className="h-12 w-12 mb-2 opacity-50" />
            <p className="text-sm">No chat sessions</p>
            <p className="text-xs">Click "New Chat" to start</p>
          </div>
        ) : (
          <div className="divide-y">
            {/* No Session Option */}
            <button
              onClick={() => onSessionSelect(null)}
              className={`w-full p-4 hover:bg-muted/50 transition-colors text-left ${
                currentSessionId === null ? 'bg-muted/70' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-medium text-sm">Default Chat</span>
                <span className="text-xs text-muted-foreground">No session</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Messages without session
              </p>
            </button>

            {/* Session List */}
            {sessions.map(session => (
              <button
                key={session.id}
                onClick={() => onSessionSelect(session.id)}
                className={`w-full p-4 hover:bg-muted/50 transition-colors text-left relative ${
                  currentSessionId === session.id ? 'bg-muted/70' : ''
                }`}
              >
                <div className="flex items-start justify-between mb-1">
                  <span className="font-medium text-sm truncate pr-8">{session.title}</span>
                  <button
                    onClick={(e) => handleDelete(session.id, e)}
                    className="absolute top-4 right-4 p-1 hover:bg-destructive/20 hover:text-destructive rounded transition-colors"
                    title="Delete session"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                {session.lastMessage && (
                  <p className="text-xs text-muted-foreground truncate mb-2">
                    {session.lastMessage}
                  </p>
                )}

                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Hash className="h-3 w-3" />
                    {session.messageCount} messages
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatTime(session.updatedAt)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
