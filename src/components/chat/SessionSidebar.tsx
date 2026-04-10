/**
 * Session Sidebar Component
 *
 * 세션 목록, 체크포인트 타임라인, 세션 관리 UI
 * Cursor 2.0 / Claude Code 스타일
 */

import React, { useState, useMemo, useCallback } from 'react';
import {
  Clock,
  MessageSquare,
  Pin,
  Archive,
  Trash2,
  Plus,
  Search,
  ChevronRight,
  ChevronDown,
  History,
  GitCommit,
  Flag,
  Bookmark,
  Bot,
  Users,
  Zap,
  MoreVertical,
  Download,
  Upload,
  RefreshCw,
  CheckSquare,
  Square,
  Combine,
  X,
} from 'lucide-react';
import MergeDiscussionModal, { type MergeDiscussionConfig } from './MergeDiscussionModal';
import {
  useChatSessions,
  useActiveSession,
  useCheckpoints,
  type SessionListItem,
  type ChatCheckpoint,
  type SessionMode,
} from '@/lib/chat-session-manager';

// ============================================================================
// Types
// ============================================================================

interface SessionSidebarProps {
  onSessionSelect?: (sessionId: string) => void;
  onCreateSession?: (mode: SessionMode) => void;
  onMergeDiscussion?: (config: MergeDiscussionConfig) => void;
  className?: string;
  collapsed?: boolean;
}

// ============================================================================
// Mode Icons & Colors
// ============================================================================

const DEFAULT_MODE_CONFIG = { icon: <Users className="h-3.5 w-3.5" />, color: 'text-green-500', label: '토론' };

const MODE_CONFIG: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  individual: { icon: <MessageSquare className="h-3.5 w-3.5" />, color: 'text-blue-500', label: '채팅' },
  parallel: { icon: <Zap className="h-3.5 w-3.5" />, color: 'text-yellow-500', label: '병렬' },
  discussion: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-green-500', label: '토론' },
  agent: { icon: <Bot className="h-3.5 w-3.5" />, color: 'text-purple-500', label: '에이전트' },
  consensus: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-orange-500', label: '합의' },
  delegation: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-cyan-500', label: '위임' },
  collaboration: { icon: <Users className="h-3.5 w-3.5" />, color: 'text-pink-500', label: '협업' },
  workflow: { icon: <Zap className="h-3.5 w-3.5" />, color: 'text-indigo-500', label: '워크플로우' },
};

// ============================================================================
// Session Item Component
// ============================================================================

interface SessionItemProps {
  session: SessionListItem;
  isActive: boolean;
  onSelect: () => void;
  onPin: () => void;
  onArchive: () => void;
  onDelete: () => void;
  showCheckpoints?: boolean;
  // Multi-select mode props
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

function SessionItem({
  session,
  isActive,
  onSelect,
  onPin,
  onArchive,
  onDelete,
  showCheckpoints,
  selectionMode,
  isSelected,
  onToggleSelect,
}: SessionItemProps) {
  const [expanded, setExpanded] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const checkpoints = useCheckpoints(expanded ? session.id : null);

  const modeConfig = MODE_CONFIG[session.mode] || DEFAULT_MODE_CONFIG;
  const timeAgo = getRelativeTime(session.lastActivity);

  const handleClick = () => {
    if (selectionMode && onToggleSelect) {
      onToggleSelect();
    } else {
      onSelect();
    }
  };

  return (
    <div className={`group relative ${isActive && !selectionMode ? 'bg-primary/10' : ''} ${isSelected ? 'bg-primary/20' : ''}`}>
      {/* Main Item */}
      <div
        className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors ${
          isActive && !selectionMode ? 'border-l-2 border-primary' : ''
        } ${isSelected ? 'border-l-2 border-green-500' : ''}`}
        onClick={handleClick}
      >
        {/* Selection Checkbox (multi-select mode) */}
        {selectionMode && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.();
            }}
            className="shrink-0 cursor-pointer"
          >
            {isSelected ? (
              <CheckSquare className="h-4 w-4 text-green-500" />
            ) : (
              <Square className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        )}

        {/* Expand Button (if has checkpoints) */}
        {showCheckpoints && !selectionMode && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="p-0.5 hover:bg-muted rounded opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {expanded ? (
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3 w-3 text-muted-foreground" />
            )}
          </button>
        )}

        {/* Mode Icon */}
        <div className={`shrink-0 ${modeConfig.color}`}>{modeConfig.icon}</div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            {session.isPinned && <Pin className="h-3 w-3 text-amber-500" />}
            <span className="text-sm font-medium truncate">{session.title}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{timeAgo}</span>
            <span>·</span>
            <span>{session.messageCount}개 메시지</span>
          </div>
        </div>

        {/* Menu Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(!showMenu);
          }}
          className="p-1 hover:bg-muted rounded opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <MoreVertical className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      {/* Dropdown Menu */}
      {showMenu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
          <div className="absolute right-2 top-full z-20 bg-popover border rounded-md shadow-lg py-1 min-w-[140px]">
            <button
              onClick={() => {
                onPin();
                setShowMenu(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted"
            >
              <Pin className="h-3.5 w-3.5" />
              {session.isPinned ? '고정 해제' : '고정'}
            </button>
            <button
              onClick={() => {
                onArchive();
                setShowMenu(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-sm hover:bg-muted"
            >
              <Archive className="h-3.5 w-3.5" />
              보관
            </button>
            <hr className="my-1 border-border" />
            <button
              onClick={() => {
                if (confirm('이 세션을 삭제하시겠습니까?')) {
                  onDelete();
                }
                setShowMenu(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              삭제
            </button>
          </div>
        </>
      )}

      {/* Checkpoints Timeline */}
      {expanded && checkpoints.length > 0 && (
        <div className="ml-8 border-l border-border">
          {checkpoints.slice(-5).map((cp) => (
            <CheckpointItem key={cp.id} checkpoint={cp} />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Checkpoint Item Component
// ============================================================================

interface CheckpointItemProps {
  checkpoint: ChatCheckpoint;
  onRewind?: (checkpointId: string) => void;
}

function CheckpointItem({ checkpoint, onRewind }: CheckpointItemProps) {
  const typeIcon = {
    auto: <Clock className="h-3 w-3" />,
    manual: <Bookmark className="h-3 w-3" />,
    git_commit: <GitCommit className="h-3 w-3" />,
    milestone: <Flag className="h-3 w-3" />,
  }[checkpoint.type];

  const typeColor = {
    auto: 'text-muted-foreground',
    manual: 'text-blue-500',
    git_commit: 'text-green-500',
    milestone: 'text-amber-500',
  }[checkpoint.type];

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted/30 cursor-pointer group"
      onClick={() => onRewind?.(checkpoint.id)}
      title="클릭하여 이 시점으로 되돌리기"
    >
      <div className={`shrink-0 ${typeColor}`}>{typeIcon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs truncate">
          {checkpoint.label || `메시지 ${checkpoint.messageCount}개`}
        </p>
        <p className="text-[10px] text-muted-foreground">
          {new Date(checkpoint.timestamp).toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </div>
      <button
        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-muted rounded transition-opacity"
        title="이 시점으로 되돌리기"
      >
        <History className="h-3 w-3 text-muted-foreground" />
      </button>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export default function SessionSidebar({
  onSessionSelect,
  onCreateSession,
  onMergeDiscussion,
  className = '',
  collapsed = false,
}: SessionSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedMode, setSelectedMode] = useState<SessionMode | null>(null);

  // Multi-select mode state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedSessionIds, setSelectedSessionIds] = useState<Set<string>>(new Set());
  const [showMergeModal, setShowMergeModal] = useState(false);

  const sessions = useChatSessions({
    isArchived: showArchived,
    mode: selectedMode || undefined,
    searchQuery: searchQuery || undefined,
  });

  const { session: activeSession, switchSession, deleteSession, archiveSession, togglePin } =
    useActiveSession();

  // Multi-select handlers
  const toggleSessionSelection = useCallback((sessionId: string) => {
    setSelectedSessionIds((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedSessionIds(new Set());
    setSelectionMode(false);
  }, []);

  const toggleSelectionMode = useCallback(() => {
    if (selectionMode) {
      clearSelection();
    } else {
      setSelectionMode(true);
    }
  }, [selectionMode, clearSelection]);

  const selectedSessions = useMemo(() => {
    return sessions.filter((s) => selectedSessionIds.has(s.id));
  }, [sessions, selectedSessionIds]);

  const handleMergeStart = useCallback((config: MergeDiscussionConfig) => {
    setShowMergeModal(false);
    clearSelection();
    onMergeDiscussion?.(config);
  }, [onMergeDiscussion, clearSelection]);

  // Group sessions by date
  const groupedSessions = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const groups: { label: string; sessions: SessionListItem[] }[] = [
      { label: '고정됨', sessions: [] },
      { label: '오늘', sessions: [] },
      { label: '어제', sessions: [] },
      { label: '이번 주', sessions: [] },
      { label: '이전', sessions: [] },
    ];

    sessions.forEach((s) => {
      if (s.isPinned) {
        groups[0].sessions.push(s);
      } else {
        const date = new Date(s.lastActivity);
        if (date >= today) {
          groups[1].sessions.push(s);
        } else if (date >= yesterday) {
          groups[2].sessions.push(s);
        } else if (date >= weekAgo) {
          groups[3].sessions.push(s);
        } else {
          groups[4].sessions.push(s);
        }
      }
    });

    return groups.filter((g) => g.sessions.length > 0);
  }, [sessions]);

  if (collapsed) {
    return (
      <div className={`w-12 bg-muted/30 border-r flex flex-col items-center py-4 gap-2 ${className}`}>
        {Object.entries(MODE_CONFIG).map(([mode, config]) => (
          <button
            key={mode}
            onClick={() => onCreateSession?.(mode as SessionMode)}
            className={`p-2 rounded-lg hover:bg-muted transition-colors ${config.color}`}
            title={`새 ${config.label} 세션`}
          >
            {config.icon}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={`w-64 bg-muted/30 border-r flex flex-col ${className}`}>
      {/* Header */}
      <div className="p-3 border-b">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm">세션</h3>
          <div className="flex items-center gap-1">
            {/* Multi-select mode toggle */}
            <button
              onClick={toggleSelectionMode}
              className={`p-1.5 rounded hover:bg-muted transition-colors ${
                selectionMode ? 'text-green-500 bg-green-500/10' : 'text-muted-foreground'
              }`}
              title={selectionMode ? '선택 모드 종료' : '다중 선택 모드'}
            >
              {selectionMode ? <X className="h-4 w-4" /> : <CheckSquare className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setShowArchived(!showArchived)}
              className={`p-1.5 rounded hover:bg-muted transition-colors ${
                showArchived ? 'text-primary bg-primary/10' : 'text-muted-foreground'
              }`}
              title={showArchived ? '활성 세션 보기' : '보관된 세션 보기'}
            >
              <Archive className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="세션 검색..."
            className="w-full pl-8 pr-3 py-1.5 text-sm bg-background border rounded-md"
          />
        </div>

        {/* Mode Filter */}
        <div className="flex gap-1 mt-2">
          <button
            onClick={() => setSelectedMode(null)}
            className={`px-2 py-1 text-xs rounded ${
              selectedMode === null
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
          >
            전체
          </button>
          {Object.entries(MODE_CONFIG).map(([mode, config]) => (
            <button
              key={mode}
              onClick={() => setSelectedMode(mode as SessionMode)}
              className={`p-1.5 rounded ${config.color} ${
                selectedMode === mode ? 'bg-primary/20' : 'hover:bg-muted'
              }`}
              title={config.label}
            >
              {config.icon}
            </button>
          ))}
        </div>
      </div>

      {/* New Session Buttons */}
      <div className="p-2 border-b">
        <div className="grid grid-cols-2 gap-1">
          {Object.entries(MODE_CONFIG).map(([mode, config]) => (
            <button
              key={mode}
              onClick={() => onCreateSession?.(mode as SessionMode)}
              className={`flex items-center gap-1.5 px-2 py-1.5 text-xs rounded hover:bg-muted transition-colors ${config.color}`}
            >
              <Plus className="h-3 w-3" />
              {config.label}
            </button>
          ))}
        </div>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto">
        {groupedSessions.length === 0 ? (
          <div className="p-4 text-center text-muted-foreground text-sm">
            {searchQuery ? '검색 결과가 없습니다' : '세션이 없습니다'}
          </div>
        ) : (
          groupedSessions.map((group) => (
            <div key={group.label}>
              <div className="px-3 py-2 text-xs font-medium text-muted-foreground bg-muted/50">
                {group.label}
              </div>
              {group.sessions.map((s) => (
                <SessionItem
                  key={s.id}
                  session={s}
                  isActive={activeSession?.id === s.id}
                  onSelect={() => {
                    switchSession(s.id);
                    onSessionSelect?.(s.id);
                  }}
                  onPin={() => togglePin(s.id)}
                  onArchive={() => archiveSession(s.id)}
                  onDelete={() => deleteSession(s.id)}
                  showCheckpoints
                  selectionMode={selectionMode}
                  isSelected={selectedSessionIds.has(s.id)}
                  onToggleSelect={() => toggleSessionSelection(s.id)}
                />
              ))}
            </div>
          ))
        )}
      </div>

      {/* Selection Status & Merge Button */}
      {selectionMode && selectedSessionIds.size > 0 && (
        <div className="p-2 border-t bg-green-500/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-green-600">
              {selectedSessionIds.size}개 세션 선택됨
            </span>
            <button
              onClick={clearSelection}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              선택 취소
            </button>
          </div>
          <button
            onClick={() => setShowMergeModal(true)}
            disabled={selectedSessionIds.size < 2}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-green-500 hover:bg-green-600 disabled:bg-muted disabled:text-muted-foreground text-white rounded-lg text-sm font-medium transition-colors disabled:cursor-not-allowed"
          >
            <Combine className="h-4 w-4" />
            통합 토론 시작
          </button>
          {selectedSessionIds.size < 2 && (
            <p className="text-xs text-center text-muted-foreground mt-1">
              최소 2개 세션을 선택해주세요
            </p>
          )}
        </div>
      )}

      {/* Footer Actions */}
      <div className="p-2 border-t flex items-center justify-between">
        <button
          className="flex items-center gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded"
          title="세션 내보내기"
        >
          <Download className="h-3 w-3" />
          내보내기
        </button>
        <button
          className="flex items-center gap-1 px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded"
          title="세션 가져오기"
        >
          <Upload className="h-3 w-3" />
          가져오기
        </button>
      </div>

      {/* Merge Discussion Modal */}
      {showMergeModal && (
        <MergeDiscussionModal
          selectedSessions={selectedSessions}
          onStart={handleMergeStart}
          onClose={() => setShowMergeModal(false)}
        />
      )}
    </div>
  );
}

// ============================================================================
// Helpers
// ============================================================================

function getRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (hours < 24) return `${hours}시간 전`;
  if (days < 7) return `${days}일 전`;

  return new Date(timestamp).toLocaleDateString('ko-KR', {
    month: 'short',
    day: 'numeric',
  });
}
