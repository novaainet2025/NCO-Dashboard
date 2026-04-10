/**
 * ChatSidebar - Claude Code / Cursor style session sidebar
 * Phase 4: Session Management - Chat history and resume
 *
 * Features:
 * - Session list with search
 * - Create/Delete/Rename sessions
 * - Import/Export functionality
 * - Mode indicators
 * - Date grouping
 */

import React, { memo, useState, useCallback, useMemo } from 'react';
import {
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Download,
  Upload,
  Edit2,
  Copy,
  MessageSquare,
  Users,
  Vote,
  GitBranch,
  Bot,
  ChevronRight,
  X,
  Check,
} from 'lucide-react';
import type { ChatSession } from '@/hooks/useChatSession';
import type { ChatMode } from './ChatModeSelector';

// ============================================================================
// Types
// ============================================================================

export interface ChatSidebarProps {
  sessions: ChatSession[];
  currentSessionId: string | null;
  isCollapsed?: boolean;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onDuplicateSession: (sessionId: string) => void;
  onExportSession: (sessionId: string) => void;
  onExportAll: () => void;
  onImport: () => void;
  onToggleCollapse?: () => void;
  className?: string;
}

interface SessionGroup {
  label: string;
  sessions: ChatSession[];
}

// ============================================================================
// Mode Icons
// ============================================================================

const MODE_ICONS: Record<ChatMode, React.ReactNode> = {
  individual: <MessageSquare className="w-3.5 h-3.5" />,
  parallel: <Users className="w-3.5 h-3.5" />,
  discussion: <MessageSquare className="w-3.5 h-3.5" />,
  consensus: <Vote className="w-3.5 h-3.5" />,
  delegation: <GitBranch className="w-3.5 h-3.5" />,
  agent: <Bot className="w-3.5 h-3.5" />,
  unified: <Bot className="w-3.5 h-3.5" />,
  workflow: <GitBranch className="w-3.5 h-3.5" />,
};

const MODE_COLORS: Record<ChatMode, string> = {
  individual: 'text-blue-400',
  parallel: 'text-green-400',
  discussion: 'text-purple-400',
  consensus: 'text-amber-400',
  delegation: 'text-pink-400',
  agent: 'text-orange-400',
  unified: 'text-purple-400',
  workflow: 'text-cyan-400',
};

// ============================================================================
// Helper Functions
// ============================================================================

function groupSessionsByDate(sessions: ChatSession[]): SessionGroup[] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

  const groups: Record<string, ChatSession[]> = {
    Today: [],
    Yesterday: [],
    'This Week': [],
    Older: [],
  };

  sessions.forEach(session => {
    const sessionDate = new Date(session.updatedAt);
    if (sessionDate >= today) {
      groups.Today.push(session);
    } else if (sessionDate >= yesterday) {
      groups.Yesterday.push(session);
    } else if (sessionDate >= weekAgo) {
      groups['This Week'].push(session);
    } else {
      groups.Older.push(session);
    }
  });

  return Object.entries(groups)
    .filter(([, sessions]) => sessions.length > 0)
    .map(([label, sessions]) => ({
      label,
      sessions: sessions.sort((a, b) => b.updatedAt - a.updatedAt),
    }));
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60 * 1000) return 'Just now';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}h ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ============================================================================
// Session Item Component
// ============================================================================

interface SessionItemProps {
  session: ChatSession;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onRename: (newTitle: string) => void;
  onDuplicate: () => void;
  onExport: () => void;
}

const SessionItem = memo(function SessionItem({
  session,
  isActive,
  onSelect,
  onDelete,
  onRename,
  onDuplicate,
  onExport,
}: SessionItemProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(session.title);

  const handleRename = useCallback(() => {
    if (renameValue.trim() && renameValue !== session.title) {
      onRename(renameValue.trim());
    }
    setIsRenaming(false);
  }, [renameValue, session.title, onRename]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleRename();
    } else if (e.key === 'Escape') {
      setRenameValue(session.title);
      setIsRenaming(false);
    }
  }, [handleRename, session.title]);

  return (
    <div
      className={`group relative flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all ${
        isActive
          ? 'bg-primary/10 border border-primary/30'
          : 'hover:bg-muted/50 border border-transparent'
      }`}
      onClick={() => !isRenaming && onSelect()}
    >
      {/* Mode Icon */}
      <span className={`flex-shrink-0 ${MODE_COLORS[session.mode]}`}>
        {MODE_ICONS[session.mode]}
      </span>

      {/* Title */}
      {isRenaming ? (
        <div className="flex-1 flex items-center gap-1">
          <input
            type="text"
            value={renameValue}
            onChange={e => setRenameValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleRename}
            autoFocus
            className="flex-1 bg-transparent border-b border-primary outline-none text-sm"
            onClick={e => e.stopPropagation()}
          />
          <button
            onClick={e => {
              e.stopPropagation();
              handleRename();
            }}
            className="p-0.5 hover:bg-primary/20 rounded"
          >
            <Check className="w-3 h-3 text-green-500" />
          </button>
          <button
            onClick={e => {
              e.stopPropagation();
              setRenameValue(session.title);
              setIsRenaming(false);
            }}
            className="p-0.5 hover:bg-primary/20 rounded"
          >
            <X className="w-3 h-3 text-red-500" />
          </button>
        </div>
      ) : (
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{session.title}</div>
          <div className="text-xs text-muted-foreground flex items-center gap-2">
            <span>{session.messages.length} messages</span>
            <span>•</span>
            <span>{formatTime(session.updatedAt)}</span>
          </div>
        </div>
      )}

      {/* Menu Button */}
      {!isRenaming && (
        <div className="relative">
          <button
            onClick={e => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            className={`p-1 rounded hover:bg-muted transition-opacity ${
              isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
          </button>

          {/* Dropdown Menu */}
          {isMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={e => {
                  e.stopPropagation();
                  setIsMenuOpen(false);
                }}
              />
              <div className="absolute right-0 top-full mt-1 z-50 w-40 py-1 bg-popover border border-border rounded-lg shadow-lg">
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setIsRenaming(true);
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Rename
                </button>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onDuplicate();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onExport();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
                <div className="h-px bg-border my-1" />
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onDelete();
                    setIsMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-500 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});

// ============================================================================
// Main Component
// ============================================================================

export const ChatSidebar = memo(function ChatSidebar({
  sessions,
  currentSessionId,
  isCollapsed = false,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onRenameSession,
  onDuplicateSession,
  onExportSession,
  onExportAll,
  onImport,
  onToggleCollapse,
  className = '',
}: ChatSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Filter sessions by search query
  const filteredSessions = useMemo(() => {
    if (!searchQuery.trim()) return sessions;
    const query = searchQuery.toLowerCase();
    return sessions.filter(
      session =>
        session.title.toLowerCase().includes(query) ||
        session.messages.some(m => m.content.toLowerCase().includes(query))
    );
  }, [sessions, searchQuery]);

  // Group sessions by date
  const groupedSessions = useMemo(
    () => groupSessionsByDate(filteredSessions),
    [filteredSessions]
  );

  // Collapsed state
  if (isCollapsed) {
    return (
      <div
        className={`w-12 h-full flex flex-col items-center py-4 bg-background border-r border-border ${className}`}
      >
        <button
          onClick={onToggleCollapse}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
          title="Expand sidebar"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
        <button
          onClick={onCreateSession}
          className="mt-4 p-2 rounded-lg hover:bg-muted transition-colors"
          title="New chat"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`w-64 h-full flex flex-col bg-background border-r border-border ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold">Chat History</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={onImport}
            className="p-1.5 rounded hover:bg-muted transition-colors"
            title="Import sessions"
          >
            <Upload className="w-4 h-4 text-muted-foreground" />
          </button>
          <button
            onClick={onExportAll}
            className="p-1.5 rounded hover:bg-muted transition-colors"
            title="Export all sessions"
          >
            <Download className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* New Chat Button */}
      <div className="px-3 py-2">
        <button
          onClick={onCreateSession}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span className="text-sm font-medium">New Chat</span>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search chats..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-muted/50 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-muted"
            >
              <X className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
        {groupedSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <MessageSquare className="w-10 h-10 text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">
              {searchQuery ? 'No matching chats' : 'No chat history'}
            </p>
            {!searchQuery && (
              <button
                onClick={onCreateSession}
                className="mt-2 text-sm text-primary hover:underline"
              >
                Start a new chat
              </button>
            )}
          </div>
        ) : (
          groupedSessions.map(group => (
            <div key={group.label}>
              <h3 className="px-3 py-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {group.label}
              </h3>
              <div className="space-y-1">
                {group.sessions.map(session => (
                  <SessionItem
                    key={session.id}
                    session={session}
                    isActive={session.id === currentSessionId}
                    onSelect={() => onSelectSession(session.id)}
                    onDelete={() => onDeleteSession(session.id)}
                    onRename={newTitle => onRenameSession(session.id, newTitle)}
                    onDuplicate={() => onDuplicateSession(session.id)}
                    onExport={() => onExportSession(session.id)}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Stats */}
      <div className="px-4 py-2 border-t border-border text-xs text-muted-foreground">
        {sessions.length} chat{sessions.length !== 1 ? 's' : ''} •{' '}
        {sessions.reduce((acc, s) => acc + s.messages.length, 0)} messages
      </div>
    </div>
  );
});

export default ChatSidebar;
