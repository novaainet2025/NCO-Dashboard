/**
import { Code } from 'lucide-react';

 * Chat Session Manager
 *
 * Cursor 2.0 / Claude Code / Windsurf 스타일의 세션 관리 시스템
 * - 세션 생성/전환/삭제
 * - 대화 히스토리 영속성
 * - 체크포인트 (대화 + 코드 상태 스냅샷)
 * - Git 통합
 * - 컨텍스트 압축
 */

import type { ChatMessage } from '../types/chat';
import type { AIProvider } from './nco-client';

// ============================================================================
// Types
// ============================================================================

/** 세션 모드 */
export type SessionMode = 'individual' | 'parallel' | 'discussion' | 'agent';

/** 체크포인트 타입 */
export type CheckpointType =
  | 'auto'          // 자동 생성 (일정 메시지 수마다)
  | 'manual'        // 사용자가 명시적으로 생성
  | 'git_commit'    // Git 커밋과 연동
  | 'milestone';    // 중요 마일스톤

/** 체크포인트 */
export interface ChatCheckpoint {
  id: string;
  sessionId: string;
  timestamp: number;
  type: CheckpointType;
  label?: string;

  // 대화 상태
  messageIndex: number;        // 이 체크포인트까지의 메시지 인덱스
  messageCount: number;        // 총 메시지 수
  conversationSummary?: string; // 대화 요약

  // 코드 상태
  codeState?: {
    gitCommit?: string;        // 연결된 Git 커밋 해시
    gitBranch?: string;        // 브랜치
    modifiedFiles?: string[];   // 수정된 파일 목록
    fileSnapshots?: Record<string, string>; // 파일 스냅샷 (작은 파일만)
  };

  // 컨텍스트
  context?: {
    activeFile?: string;
    selectedCode?: string;
    workingDirectory?: string;
  };

  // 메타데이터
  metadata?: {
    createdBy?: 'user' | 'system' | AIProvider;
    reason?: string;
    tags?: string[];
  };
}

/** 세션 통계 */
export interface SessionStats {
  messageCount: number;
  userMessageCount: number;
  assistantMessageCount: number;
  tokenEstimate: number;
  duration: number;  // ms
  checkpointCount: number;
  lastActivity: number;
}

/** 세션 출처 정보 */
export interface SessionSource {
  type: 'dashboard' | 'cli' | 'api' | 'hook' | 'auto_trigger' | 'slash_command';
  /** 출처 상세: CLI 명령어, API endpoint, 훅 이름 등 */
  detail?: string;
  /** 관련 Task ID */
  taskId?: string;
  /** AI Provider (CLI에서 생성된 경우) */
  provider?: AIProvider;
}

/** 채팅 세션 */
export interface ChatSession {
  id: string;
  title: string;
  mode: SessionMode;
  workspaceId: string;

  // 출처 정보
  source?: SessionSource;

  // 타임스탬프
  createdAt: number;
  updatedAt: number;
  lastAccessedAt: number;

  // 상태
  isActive: boolean;
  isPinned: boolean;
  isArchived: boolean;

  // 대화
  messages: ChatMessage[];
  checkpoints: ChatCheckpoint[];

  // AI 설정
  primaryAI?: AIProvider;
  participatingAIs?: AIProvider[];

  // 컨텍스트
  context?: {
    currentFile?: string;
    selectedCode?: string;
    relatedFiles?: string[];
    projectContext?: string;
  };

  // 통계
  stats: SessionStats;

  // 태그 및 메타데이터
  tags?: string[];
  metadata?: Record<string, unknown>;
}

/** 세션 목록 아이템 (경량 버전) */
export interface SessionListItem {
  id: string;
  title: string;
  mode: SessionMode;
  source?: SessionSource;
  lastMessage?: string;
  lastActivity: number;
  messageCount: number;
  isPinned: boolean;
  isArchived: boolean;
  primaryAI?: AIProvider;
}

/** 세션 필터 */
export interface SessionFilter {
  mode?: SessionMode;
  isPinned?: boolean;
  isArchived?: boolean;
  searchQuery?: string;
  tags?: string[];
  dateRange?: { start: number; end: number };
}

/** 컨텍스트 압축 옵션 */
export interface CompressOptions {
  maxMessages?: number;
  maxTokens?: number;
  keepCheckpoints?: boolean;
  summarizeOlderThan?: number; // ms
}

// ============================================================================
// Storage Keys
// ============================================================================

const STORAGE_KEYS = {
  SESSIONS_INDEX: 'nco-chat-sessions-index',
  SESSION_PREFIX: 'nco-chat-session-',
  ACTIVE_SESSION: 'nco-chat-active-session',
  CHECKPOINTS_PREFIX: 'nco-chat-checkpoints-',
} as const;

// ============================================================================
// Session Manager Class
// ============================================================================

class ChatSessionManager {
  private sessionsCache: Map<string, ChatSession> = new Map();
  private indexCache: SessionListItem[] | null = null;
  private listeners: Set<(sessions: SessionListItem[]) => void> = new Set();
  private autoCheckpointInterval = 10; // 10 메시지마다 자동 체크포인트

  // -------------------------------------------------------------------------
  // Session CRUD
  // -------------------------------------------------------------------------

  /**
   * 새 세션 생성
   */
  createSession(options: {
    title?: string;
    mode: SessionMode;
    workspaceId?: string;
    primaryAI?: AIProvider;
    participatingAIs?: AIProvider[];
    context?: ChatSession['context'];
    source?: SessionSource;
  }): ChatSession {
    const id = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = Date.now();

    // 제목 생성 (출처 포함)
    const generatedTitle = options.title || this.generateTitle(options.mode, options.source);

    const session: ChatSession = {
      id,
      title: generatedTitle,
      mode: options.mode,
      workspaceId: options.workspaceId || 'default',
      source: options.source,
      createdAt: now,
      updatedAt: now,
      lastAccessedAt: now,
      isActive: true,
      isPinned: false,
      isArchived: false,
      messages: [],
      checkpoints: [],
      primaryAI: options.primaryAI,
      participatingAIs: options.participatingAIs,
      context: options.context,
      stats: {
        messageCount: 0,
        userMessageCount: 0,
        assistantMessageCount: 0,
        tokenEstimate: 0,
        duration: 0,
        checkpointCount: 0,
        lastActivity: now,
      },
    };

    // 캐시 및 저장
    this.sessionsCache.set(id, session);
    this.saveSession(session);
    this.updateIndex();
    this.setActiveSession(id);

    return session;
  }

  /**
   * 세션 로드
   */
  getSession(sessionId: string): ChatSession | null {
    // 캐시 확인
    if (this.sessionsCache.has(sessionId)) {
      return this.sessionsCache.get(sessionId)!;
    }

    // 스토리지에서 로드
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SESSION_PREFIX + sessionId);
      if (stored) {
        const session = JSON.parse(stored) as ChatSession;
        this.sessionsCache.set(sessionId, session);
        return session;
      }
    } catch (error) {
      // [REMOVED] logger.error('[SessionManager] Failed to load session:', error);
    }

    return null;
  }

  /**
   * 세션 업데이트
   */
  updateSession(sessionId: string, updates: Partial<ChatSession>): ChatSession | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const updated: ChatSession = {
      ...session,
      ...updates,
      updatedAt: Date.now(),
      stats: {
        ...session.stats,
        ...(updates.stats || {}),
      },
    };

    this.sessionsCache.set(sessionId, updated);
    this.saveSession(updated);
    this.updateIndex();

    return updated;
  }

  /**
   * 세션 삭제
   */
  deleteSession(sessionId: string): boolean {
    try {
      localStorage.removeItem(STORAGE_KEYS.SESSION_PREFIX + sessionId);
      localStorage.removeItem(STORAGE_KEYS.CHECKPOINTS_PREFIX + sessionId);
      this.sessionsCache.delete(sessionId);
      this.updateIndex();

      // 활성 세션이면 다른 세션으로 전환
      if (this.getActiveSessionId() === sessionId) {
        const sessions = this.listSessions();
        if (sessions.length > 0) {
          this.setActiveSession(sessions[0].id);
        } else {
          localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
        }
      }

      return true;
    } catch (error) {
      // [REMOVED] logger.error('[SessionManager] Failed to delete session:', error);
      return false;
    }
  }

  /**
   * 세션 아카이브
   */
  archiveSession(sessionId: string): ChatSession | null {
    return this.updateSession(sessionId, { isArchived: true, isActive: false });
  }

  /**
   * 세션 고정
   */
  togglePinSession(sessionId: string): ChatSession | null {
    const session = this.getSession(sessionId);
    if (!session) return null;
    return this.updateSession(sessionId, { isPinned: !session.isPinned });
  }

  // -------------------------------------------------------------------------
  // Session List
  // -------------------------------------------------------------------------

  /**
   * 세션 목록 조회
   */
  listSessions(filter?: SessionFilter): SessionListItem[] {
    const index = this.getIndex();

    let filtered = index;

    if (filter) {
      if (filter.mode) {
        filtered = filtered.filter(s => s.mode === filter.mode);
      }
      if (filter.isPinned !== undefined) {
        filtered = filtered.filter(s => s.isPinned === filter.isPinned);
      }
      if (filter.isArchived !== undefined) {
        filtered = filtered.filter(s => s.isArchived === filter.isArchived);
      }
      if (filter.searchQuery) {
        const query = filter.searchQuery.toLowerCase();
        filtered = filtered.filter(s =>
          s.title.toLowerCase().includes(query) ||
          s.lastMessage?.toLowerCase().includes(query)
        );
      }
    }

    // 정렬: 고정 먼저, 그 다음 최근 활동순
    return filtered.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return b.lastActivity - a.lastActivity;
    });
  }

  /**
   * 활성 세션 ID
   */
  getActiveSessionId(): string | null {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_SESSION);
  }

  /**
   * 활성 세션 설정
   */
  setActiveSession(sessionId: string): void {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SESSION, sessionId);

    // 마지막 접근 시간 업데이트
    const session = this.getSession(sessionId);
    if (session) {
      this.updateSession(sessionId, { lastAccessedAt: Date.now(), isActive: true });
    }

    this.notifyListeners();
  }

  /**
   * 활성 세션 가져오기
   */
  getActiveSession(): ChatSession | null {
    const id = this.getActiveSessionId();
    return id ? this.getSession(id) : null;
  }

  // -------------------------------------------------------------------------
  // Messages
  // -------------------------------------------------------------------------

  /**
   * 메시지 추가
   */
  addMessage(sessionId: string, message: ChatMessage): ChatSession | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const messages = [...session.messages, message];
    const isUser = message.role === 'user';

    const stats: SessionStats = {
      ...session.stats,
      messageCount: messages.length,
      userMessageCount: session.stats.userMessageCount + (isUser ? 1 : 0),
      assistantMessageCount: session.stats.assistantMessageCount + (isUser ? 0 : 1),
      tokenEstimate: session.stats.tokenEstimate + this.estimateTokens(message.content),
      lastActivity: Date.now(),
    };

    // 자동 체크포인트 확인
    let checkpoints = session.checkpoints;
    if (messages.length > 0 && messages.length % this.autoCheckpointInterval === 0) {
      const checkpoint = this.createCheckpointInternal(session, messages, 'auto');
      checkpoints = [...checkpoints, checkpoint];
      stats.checkpointCount = checkpoints.length;
    }

    // 제목 자동 생성 (첫 메시지인 경우)
    let title = session.title;
    if (messages.length === 1 && isUser) {
      title = this.generateTitleFromMessage(message.content);
    }

    return this.updateSession(sessionId, { messages, checkpoints, stats, title });
  }

  /**
   * 메시지 목록 설정
   */
  setMessages(sessionId: string, messages: ChatMessage[]): ChatSession | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const userCount = messages.filter(m => m.role === 'user').length;
    const assistantCount = messages.filter(m => m.role === 'assistant').length;

    return this.updateSession(sessionId, {
      messages,
      stats: {
        ...session.stats,
        messageCount: messages.length,
        userMessageCount: userCount,
        assistantMessageCount: assistantCount,
        tokenEstimate: messages.reduce((sum, m) => sum + this.estimateTokens(m.content), 0),
        lastActivity: Date.now(),
      },
    });
  }

  /**
   * 메시지 클리어
   */
  clearMessages(sessionId: string): ChatSession | null {
    return this.updateSession(sessionId, {
      messages: [],
      stats: {
        messageCount: 0,
        userMessageCount: 0,
        assistantMessageCount: 0,
        tokenEstimate: 0,
        duration: 0,
        checkpointCount: 0,
        lastActivity: Date.now(),
      },
    });
  }

  // -------------------------------------------------------------------------
  // Checkpoints (Claude Code /rewind 스타일)
  // -------------------------------------------------------------------------

  /**
   * 체크포인트 생성
   */
  createCheckpoint(
    sessionId: string,
    options?: {
      type?: CheckpointType;
      label?: string;
      gitCommit?: string;
      modifiedFiles?: string[];
    }
  ): ChatCheckpoint | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    const checkpoint = this.createCheckpointInternal(
      session,
      session.messages,
      options?.type || 'manual',
      options
    );

    const checkpoints = [...session.checkpoints, checkpoint];
    this.updateSession(sessionId, {
      checkpoints,
      stats: { ...session.stats, checkpointCount: checkpoints.length },
    });

    return checkpoint;
  }

  /**
   * 체크포인트로 되감기 (rewind)
   */
  async rewindToCheckpoint(
    sessionId: string,
    checkpointId: string,
    options?: {
      restoreCode?: boolean;
      restoreConversation?: boolean;
    }
  ): Promise<{ success: boolean; session?: ChatSession; checkpoint?: ChatCheckpoint; error?: string }> {
    const session = this.getSession(sessionId);
    if (!session) return { success: false };

    const checkpoint = session.checkpoints.find(c => c.id === checkpointId);
    if (!checkpoint) return { success: false };

    const restoreConversation = options?.restoreConversation ?? true;
    const restoreCode = options?.restoreCode ?? false;

    let updatedSession = session;

    // 대화 복원
    if (restoreConversation) {
      const messages = session.messages.slice(0, checkpoint.messageIndex + 1);
      const checkpoints = session.checkpoints.filter(c => c.timestamp <= checkpoint.timestamp);

      updatedSession = this.updateSession(sessionId, {
        messages,
        checkpoints,
        stats: {
          ...session.stats,
          messageCount: messages.length,
          checkpointCount: checkpoints.length,
        },
      })!;
    }

    // 코드 복원 (Git 사용)
    if (restoreCode && checkpoint.codeState?.gitCommit) {
      try {
        const gitCommit = checkpoint.codeState.gitCommit;
        logger.info('[SessionManager] Restoring git to:', gitCommit);

        // Execute git checkout via terminal API
        const response = await fetch('/api/terminal/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            command: `git checkout ${gitCommit}`,
            cwd: '/mnt/d/NCO-Dashboard',
            timeout: 30000,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          logger.error('[SessionManager] Git checkout failed:', errorText);
          return {
            success: false,
            error: `Git checkout failed: ${errorText}`,
            session: updatedSession,
            checkpoint,
          };
        }

        const result = await response.json();
        logger.info('[SessionManager] Git checkout successful:', result);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        logger.error('[SessionManager] Git checkout error:', errorMsg);
        return {
          success: false,
          error: `Git checkout error: ${errorMsg}`,
          session: updatedSession,
          checkpoint,
        };
      }
    }

    return { success: true, session: updatedSession, checkpoint };
  }

  /**
   * 체크포인트 목록
   */
  listCheckpoints(sessionId: string): ChatCheckpoint[] {
    const session = this.getSession(sessionId);
    return session?.checkpoints || [];
  }

  /**
   * 체크포인트 삭제
   */
  deleteCheckpoint(sessionId: string, checkpointId: string): boolean {
    const session = this.getSession(sessionId);
    if (!session) return false;

    const checkpoints = session.checkpoints.filter(c => c.id !== checkpointId);
    this.updateSession(sessionId, {
      checkpoints,
      stats: { ...session.stats, checkpointCount: checkpoints.length },
    });

    return true;
  }

  // -------------------------------------------------------------------------
  // Context Compression (/compact 스타일)
  // -------------------------------------------------------------------------

  /**
   * 대화 컨텍스트 압축
   */
  async compressContext(sessionId: string, options?: CompressOptions): Promise<{
    success: boolean;
    originalTokens: number;
    compressedTokens: number;
    summary?: string;
  }> {
    const session = this.getSession(sessionId);
    if (!session) return { success: false, originalTokens: 0, compressedTokens: 0 };

    const maxMessages = options?.maxMessages ?? 20;
    const keepCheckpoints = options?.keepCheckpoints ?? true;

    const originalTokens = session.stats.tokenEstimate;

    // 최근 메시지만 유지
    const recentMessages = session.messages.slice(-maxMessages);
    const olderMessages = session.messages.slice(0, -maxMessages);

    // 이전 대화 요약 생성
    let summary: string | undefined;
    if (olderMessages.length > 0) {
      summary = this.generateConversationSummary(olderMessages);

      // 요약을 assistant 메시지로 추가 (ChatMessage role은 user/assistant만 허용)
      const summaryMessage: ChatMessage = {
        id: `summary_${Date.now()}`,
        workspaceId: session.workspaceId,
        role: 'assistant',
        content: `[이전 대화 요약]\n${summary}`,
        timestamp: recentMessages[0]?.timestamp || Date.now(),
        metadata: { isCompressedSummary: true, isSystemMessage: true },
      };

      recentMessages.unshift(summaryMessage);
    }

    // 체크포인트 정리
    let checkpoints = session.checkpoints;
    if (!keepCheckpoints) {
      checkpoints = checkpoints.filter(c => c.type === 'manual' || c.type === 'git_commit');
    }

    const compressedTokens = recentMessages.reduce(
      (sum, m) => sum + this.estimateTokens(m.content),
      0
    );

    this.updateSession(sessionId, {
      messages: recentMessages,
      checkpoints,
      stats: {
        ...session.stats,
        messageCount: recentMessages.length,
        tokenEstimate: compressedTokens,
      },
    });

    return { success: true, originalTokens, compressedTokens, summary };
  }

  // -------------------------------------------------------------------------
  // Subscriptions
  // -------------------------------------------------------------------------

  /**
   * 세션 변경 구독
   */
  subscribe(listener: (sessions: SessionListItem[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // -------------------------------------------------------------------------
  // Private Helpers
  // -------------------------------------------------------------------------

  private saveSession(session: ChatSession): void {
    try {
      localStorage.setItem(
        STORAGE_KEYS.SESSION_PREFIX + session.id,
        JSON.stringify(session)
      );
    } catch (error) {
      // [REMOVED] logger.error('[SessionManager] Failed to save session:', error);
    }
  }

  private getIndex(): SessionListItem[] {
    if (this.indexCache) return this.indexCache;

    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SESSIONS_INDEX);
      this.indexCache = stored ? JSON.parse(stored) : [];
    } catch {
      this.indexCache = [];
    }

    return this.indexCache!;
  }

  private updateIndex(): void {
    const sessions: SessionListItem[] = [];

    // 모든 세션 키 찾기
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(STORAGE_KEYS.SESSION_PREFIX)) {
        try {
          const session = JSON.parse(localStorage.getItem(key)!) as ChatSession;
          sessions.push({
            id: session.id,
            title: session.title,
            mode: session.mode,
            source: session.source,
            lastMessage: session.messages[session.messages.length - 1]?.content.slice(0, 100),
            lastActivity: session.stats.lastActivity,
            messageCount: session.stats.messageCount,
            isPinned: session.isPinned,
            isArchived: session.isArchived,
            primaryAI: session.primaryAI,
          });
        } catch {
          // Skip invalid entries
        }
      }
    }

    this.indexCache = sessions;
    localStorage.setItem(STORAGE_KEYS.SESSIONS_INDEX, JSON.stringify(sessions));
    this.notifyListeners();
  }

  private notifyListeners(): void {
    const sessions = this.listSessions();
    this.listeners.forEach(l => l(sessions));
  }

  private generateTitle(mode: SessionMode, source?: SessionSource): string {
    const now = new Date();
    const date = now.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
    const time = now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });

    const modeNames: Record<SessionMode, string> = {
      individual: '채팅',
      parallel: '병렬',
      discussion: '토론',
      agent: '에이전트',
    };

    // 출처 접두사 생성
    let sourcePrefix = '';
    if (source) {
      switch (source.type) {
        case 'cli':
          sourcePrefix = source.detail ? `[CLI:${source.detail}] ` : '[CLI] ';
          break;
        case 'slash_command':
          sourcePrefix = source.detail ? `[${source.detail}] ` : '[슬래시] ';
          break;
        case 'api':
          sourcePrefix = '[API] ';
          break;
        case 'hook':
          sourcePrefix = source.detail ? `[Hook:${source.detail}] ` : '[Hook] ';
          break;
        case 'auto_trigger':
          sourcePrefix = '[Auto] ';
          break;
        case 'dashboard':
        default:
          // 대시보드는 기본값이므로 접두사 없음
          break;
      }
    }

    return `${sourcePrefix}${modeNames[mode]} - ${date} ${time}`;
  }

  private generateTitleFromMessage(content: string): string {
    // 첫 줄 또는 첫 50자
    const firstLine = content.split('\n')[0];
    return firstLine.length > 50 ? firstLine.slice(0, 50) + '...' : firstLine;
  }

  private estimateTokens(text: string): number {
    // 대략적인 토큰 추정 (4자당 1토큰)
    return Math.ceil(text.length / 4);
  }

  private createCheckpointInternal(
    session: ChatSession,
    messages: ChatMessage[],
    type: CheckpointType,
    options?: {
      label?: string;
      gitCommit?: string;
      modifiedFiles?: string[];
    }
  ): ChatCheckpoint {
    return {
      id: `checkpoint_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      sessionId: session.id,
      timestamp: Date.now(),
      type,
      label: options?.label,
      messageIndex: messages.length - 1,
      messageCount: messages.length,
      conversationSummary: this.generateConversationSummary(messages.slice(-5)),
      codeState: options?.gitCommit ? {
        gitCommit: options.gitCommit,
        modifiedFiles: options.modifiedFiles,
      } : undefined,
      context: session.context ? {
        activeFile: session.context.currentFile,
        selectedCode: session.context.selectedCode,
      } : undefined,
      metadata: {
        createdBy: type === 'auto' ? 'system' : 'user',
      },
    };
  }

  private generateConversationSummary(messages: ChatMessage[]): string {
    if (messages.length === 0) return '';

    const userMessages = messages.filter(m => m.role === 'user');
    const topics = userMessages.map(m => {
      const content = m.content.slice(0, 100);
      return content.length < m.content.length ? content + '...' : content;
    });

    return `주요 주제: ${topics.slice(0, 3).join(', ')}`;
  }

  // -------------------------------------------------------------------------
  // Export/Import
  // -------------------------------------------------------------------------

  /**
   * 세션 내보내기
   */
  exportSession(sessionId: string): string | null {
    const session = this.getSession(sessionId);
    if (!session) return null;

    return JSON.stringify(session, null, 2);
  }

  /**
   * 세션 가져오기
   */
  importSession(jsonData: string): ChatSession | null {
    try {
      const session = JSON.parse(jsonData) as ChatSession;

      // 새 ID 할당하여 충돌 방지
      session.id = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      session.createdAt = Date.now();
      session.updatedAt = Date.now();

      this.sessionsCache.set(session.id, session);
      this.saveSession(session);
      this.updateIndex();

      return session;
    } catch (error) {
      // [REMOVED] logger.error('[SessionManager] Failed to import session:', error);
      return null;
    }
  }
}

// Singleton instance
export const chatSessionManager = new ChatSessionManager();

// ============================================================================
// React Hooks
// ============================================================================

import { useState, useEffect, useCallback } from 'react';

import { logger } from './logger';
/**
 * 세션 목록 훅
 */
export function useChatSessions(filter?: SessionFilter) {
  const [sessions, setSessions] = useState<SessionListItem[]>(() =>
    chatSessionManager.listSessions(filter)
  );

  useEffect(() => {
    const unsubscribe = chatSessionManager.subscribe((updated) => {
      setSessions(filter ? chatSessionManager.listSessions(filter) : updated);
    });
    return unsubscribe;
  }, [filter]);

  return sessions;
}

/**
 * 현재 세션 훅
 */
export function useActiveSession() {
  const [session, setSession] = useState<ChatSession | null>(() =>
    chatSessionManager.getActiveSession()
  );

  useEffect(() => {
    const unsubscribe = chatSessionManager.subscribe(() => {
      setSession(chatSessionManager.getActiveSession());
    });
    return unsubscribe;
  }, []);

  const createSession = useCallback((options: Parameters<typeof chatSessionManager.createSession>[0]) => {
    const newSession = chatSessionManager.createSession(options);
    setSession(newSession);
    return newSession;
  }, []);

  const switchSession = useCallback((sessionId: string) => {
    chatSessionManager.setActiveSession(sessionId);
    setSession(chatSessionManager.getSession(sessionId));
  }, []);

  const addMessage = useCallback((message: ChatMessage) => {
    if (session) {
      const updated = chatSessionManager.addMessage(session.id, message);
      if (updated) setSession(updated);
    }
  }, [session]);

  const createCheckpoint = useCallback((options?: Parameters<typeof chatSessionManager.createCheckpoint>[1]) => {
    if (session) {
      return chatSessionManager.createCheckpoint(session.id, options);
    }
    return null;
  }, [session]);

  const rewind = useCallback(async (checkpointId: string, options?: Parameters<typeof chatSessionManager.rewindToCheckpoint>[2]) => {
    if (session) {
      const result = await chatSessionManager.rewindToCheckpoint(session.id, checkpointId, options);
      if (result.session) setSession(result.session);
      return result;
    }
    return { success: false };
  }, [session]);

  const compress = useCallback(async (options?: CompressOptions) => {
    if (session) {
      const result = await chatSessionManager.compressContext(session.id, options);
      if (result.success) {
        setSession(chatSessionManager.getSession(session.id));
      }
      return result;
    }
    return { success: false, originalTokens: 0, compressedTokens: 0 };
  }, [session]);

  return {
    session,
    createSession,
    switchSession,
    addMessage,
    createCheckpoint,
    rewind,
    compress,
    deleteSession: (id: string) => chatSessionManager.deleteSession(id),
    archiveSession: (id: string) => chatSessionManager.archiveSession(id),
    togglePin: (id: string) => chatSessionManager.togglePinSession(id),
  };
}

/**
 * 체크포인트 훅
 */
export function useCheckpoints(sessionId: string | null) {
  const [checkpoints, setCheckpoints] = useState<ChatCheckpoint[]>([]);

  useEffect(() => {
    if (sessionId) {
      setCheckpoints(chatSessionManager.listCheckpoints(sessionId));

      const unsubscribe = chatSessionManager.subscribe(() => {
        setCheckpoints(chatSessionManager.listCheckpoints(sessionId));
      });
      return unsubscribe;
    }
    setCheckpoints([]);
  }, [sessionId]);

  return checkpoints;
}
