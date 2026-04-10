/**
import { Save } from 'lucide-react';

 * useChatSession - Chat Session Management Hook
 * Phase 4: Session Management - Chat history and resume
 *
 * Features:
 * - Persist chat sessions to localStorage
 * - Resume previous sessions
 * - Session list management
 * - Export/Import sessions
 * - Auto-save functionality
 */

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import type { ChatMessage } from '@/types/chat';
import type { ChatMode } from './useModeController';

// ============================================================================
// Types
// ============================================================================

export interface ChatSession {
  id: string;
  title: string;
  mode: ChatMode;
  messages: ChatMessage[];
  selectedAIs: string[];
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

export interface SessionListItem {
  id: string;
  title: string;
  mode: ChatMode;
  messageCount: number;
  lastMessage?: string;
  createdAt: number;
  updatedAt: number;
}

export interface UseChatSessionOptions {
  storageKey?: string;
  maxSessions?: number;
  autoSaveInterval?: number;
  onSessionChange?: (session: ChatSession | null) => void;
}

export interface ChatSessionState {
  currentSession: ChatSession | null;
  sessionList: SessionListItem[];
  isLoading: boolean;
  error: string | null;
  isDirty: boolean;
}

export interface ChatSessionActions {
  // Session management
  createSession: (mode: ChatMode, title?: string) => ChatSession;
  loadSession: (sessionId: string) => ChatSession | null;
  saveSession: () => void;
  deleteSession: (sessionId: string) => void;
  renameSession: (sessionId: string, title: string) => void;
  duplicateSession: (sessionId: string) => ChatSession | null;

  // Message management
  addMessage: (message: ChatMessage) => void;
  updateMessage: (messageId: string, updates: Partial<ChatMessage>) => void;
  deleteMessage: (messageId: string) => void;
  clearMessages: () => void;

  // Session state
  setMode: (mode: ChatMode) => void;
  setSelectedAIs: (aiIds: string[]) => void;
  setMetadata: (metadata: Record<string, unknown>) => void;

  // Import/Export
  exportSession: (sessionId?: string) => string;
  exportAllSessions: () => string;
  importSession: (json: string) => ChatSession | null;
  importSessions: (json: string) => number;

  // Utilities
  refreshSessionList: () => void;
  markDirty: () => void;
  clearError: () => void;
}

// ============================================================================
// Storage Keys
// ============================================================================

const DEFAULT_STORAGE_KEY = 'nco-chat-sessions';
const SESSION_INDEX_KEY = 'nco-chat-session-index';
const CURRENT_SESSION_KEY = 'nco-chat-current-session';

// ============================================================================
// Utilities
// ============================================================================

function generateSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function generateSessionTitle(mode: ChatMode, messages: ChatMessage[]): string {
  // Try to use first user message as title
  const firstUserMessage = messages.find(m => m.role === 'user');
  if (firstUserMessage) {
    const content = firstUserMessage.content.trim();
    return content.length > 50 ? content.slice(0, 47) + '...' : content;
  }

  // Fallback to mode-based title
  const modeNames: Record<ChatMode, string> = {
    individual: 'Individual Chat',
    parallel: 'Parallel Response',
    discussion: 'AI Discussion',
    consensus: 'Consensus Building',
    delegation: 'Smart Delegation',
    agent: 'Agent Mode',
    unified: 'Unified Mode',
  };

  return `${modeNames[mode]} - ${new Date().toLocaleDateString()}`;
}

function sessionToListItem(session: ChatSession): SessionListItem {
  const lastMessage = session.messages[session.messages.length - 1];
  return {
    id: session.id,
    title: session.title,
    mode: session.mode,
    messageCount: session.messages.length,
    lastMessage: lastMessage?.content.slice(0, 100),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useChatSession(
  options: UseChatSessionOptions = {}
): [ChatSessionState, ChatSessionActions] {
  const {
    storageKey = DEFAULT_STORAGE_KEY,
    maxSessions = 100,
    autoSaveInterval = 30000, // 30 seconds
    onSessionChange,
  } = options;

  // State
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [sessionList, setSessionList] = useState<SessionListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Refs
  const autoSaveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionChangeCallbackRef = useRef(onSessionChange);
  sessionChangeCallbackRef.current = onSessionChange;

  // ============================================================================
  // Storage Operations
  // ============================================================================

  const loadSessionIndex = useCallback((): string[] => {
    try {
      const index = localStorage.getItem(`${storageKey}-${SESSION_INDEX_KEY}`);
      return index ? JSON.parse(index) : [];
    } catch {
      return [];
    }
  }, [storageKey]);

  const saveSessionIndex = useCallback((index: string[]) => {
    try {
      localStorage.setItem(`${storageKey}-${SESSION_INDEX_KEY}`, JSON.stringify(index));
    } catch (e) {
      // [REMOVED] console.error('Failed to save session index:', e);
    }
  }, [storageKey]);

  const loadSessionFromStorage = useCallback((sessionId: string): ChatSession | null => {
    try {
      const data = localStorage.getItem(`${storageKey}-${sessionId}`);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }, [storageKey]);

  const saveSessionToStorage = useCallback((session: ChatSession) => {
    try {
      localStorage.setItem(`${storageKey}-${session.id}`, JSON.stringify(session));

      // Update index
      const index = loadSessionIndex();
      if (!index.includes(session.id)) {
        index.unshift(session.id);

        // Enforce max sessions limit
        if (index.length > maxSessions) {
          const removed = index.splice(maxSessions);
          removed.forEach(id => {
            try {
              localStorage.removeItem(`${storageKey}-${id}`);
            } catch {
              // Ignore
            }
          });
        }

        saveSessionIndex(index);
      }
    } catch (e) {
      // [REMOVED] console.error('Failed to save session:', e);
      setError('Failed to save session');
    }
  }, [storageKey, maxSessions, loadSessionIndex, saveSessionIndex]);

  const deleteSessionFromStorage = useCallback((sessionId: string) => {
    try {
      localStorage.removeItem(`${storageKey}-${sessionId}`);

      // Update index
      const index = loadSessionIndex();
      const newIndex = index.filter(id => id !== sessionId);
      saveSessionIndex(newIndex);
    } catch (e) {
      // [REMOVED] console.error('Failed to delete session:', e);
    }
  }, [storageKey, loadSessionIndex, saveSessionIndex]);

  // ============================================================================
  // Session List Operations
  // ============================================================================

  const refreshSessionList = useCallback(() => {
    try {
      const index = loadSessionIndex();
      const items: SessionListItem[] = [];

      for (const sessionId of index) {
        const session = loadSessionFromStorage(sessionId);
        if (session) {
          items.push(sessionToListItem(session));
        }
      }

      // Sort by updatedAt descending
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      setSessionList(items);
    } catch (e) {
      // [REMOVED] console.error('Failed to refresh session list:', e);
    }
  }, [loadSessionIndex, loadSessionFromStorage]);

  // ============================================================================
  // Session Management Actions
  // ============================================================================

  const createSession = useCallback((mode: ChatMode, title?: string): ChatSession => {
    const now = Date.now();
    const session: ChatSession = {
      id: generateSessionId(),
      title: title || `New ${mode} session`,
      mode,
      messages: [],
      selectedAIs: [],
      createdAt: now,
      updatedAt: now,
    };

    setCurrentSession(session);
    setIsDirty(true);
    saveSessionToStorage(session);
    refreshSessionList();
    sessionChangeCallbackRef.current?.(session);

    // Save current session reference
    try {
      localStorage.setItem(`${storageKey}-${CURRENT_SESSION_KEY}`, session.id);
    } catch {
      // Ignore
    }

    return session;
  }, [storageKey, saveSessionToStorage, refreshSessionList]);

  const loadSession = useCallback((sessionId: string): ChatSession | null => {
    const session = loadSessionFromStorage(sessionId);
    if (session) {
      setCurrentSession(session);
      setIsDirty(false);
      sessionChangeCallbackRef.current?.(session);

      // Save current session reference
      try {
        localStorage.setItem(`${storageKey}-${CURRENT_SESSION_KEY}`, sessionId);
      } catch {
        // Ignore
      }
    }
    return session;
  }, [storageKey, loadSessionFromStorage]);

  const saveSession = useCallback(() => {
    if (!currentSession) return;

    const updatedSession = {
      ...currentSession,
      updatedAt: Date.now(),
      title: currentSession.title === `New ${currentSession.mode} session`
        ? generateSessionTitle(currentSession.mode, currentSession.messages)
        : currentSession.title,
    };

    saveSessionToStorage(updatedSession);
    setCurrentSession(updatedSession);
    setIsDirty(false);
    refreshSessionList();
  }, [currentSession, saveSessionToStorage, refreshSessionList]);

  const deleteSession = useCallback((sessionId: string) => {
    deleteSessionFromStorage(sessionId);

    if (currentSession?.id === sessionId) {
      setCurrentSession(null);
      sessionChangeCallbackRef.current?.(null);
      try {
        localStorage.removeItem(`${storageKey}-${CURRENT_SESSION_KEY}`);
      } catch {
        // Ignore
      }
    }

    refreshSessionList();
  }, [storageKey, currentSession, deleteSessionFromStorage, refreshSessionList]);

  const renameSession = useCallback((sessionId: string, title: string) => {
    const session = loadSessionFromStorage(sessionId);
    if (session) {
      session.title = title;
      session.updatedAt = Date.now();
      saveSessionToStorage(session);

      if (currentSession?.id === sessionId) {
        setCurrentSession(session);
      }

      refreshSessionList();
    }
  }, [currentSession, loadSessionFromStorage, saveSessionToStorage, refreshSessionList]);

  const duplicateSession = useCallback((sessionId: string): ChatSession | null => {
    const original = loadSessionFromStorage(sessionId);
    if (!original) return null;

    const now = Date.now();
    const duplicate: ChatSession = {
      ...original,
      id: generateSessionId(),
      title: `${original.title} (copy)`,
      createdAt: now,
      updatedAt: now,
    };

    saveSessionToStorage(duplicate);
    refreshSessionList();
    return duplicate;
  }, [loadSessionFromStorage, saveSessionToStorage, refreshSessionList]);

  // ============================================================================
  // Message Management Actions
  // ============================================================================

  const addMessage = useCallback((message: ChatMessage) => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: [...prev.messages, message],
        updatedAt: Date.now(),
      };
    });
    setIsDirty(true);
  }, [currentSession]);

  const updateMessage = useCallback((messageId: string, updates: Partial<ChatMessage>) => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: prev.messages.map(m =>
          m.id === messageId ? { ...m, ...updates } : m
        ),
        updatedAt: Date.now(),
      };
    });
    setIsDirty(true);
  }, [currentSession]);

  const deleteMessage = useCallback((messageId: string) => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: prev.messages.filter(m => m.id !== messageId),
        updatedAt: Date.now(),
      };
    });
    setIsDirty(true);
  }, [currentSession]);

  const clearMessages = useCallback(() => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: [],
        updatedAt: Date.now(),
      };
    });
    setIsDirty(true);
  }, [currentSession]);

  // ============================================================================
  // Session State Actions
  // ============================================================================

  const setMode = useCallback((mode: ChatMode) => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return { ...prev, mode, updatedAt: Date.now() };
    });
    setIsDirty(true);
  }, [currentSession]);

  const setSelectedAIs = useCallback((aiIds: string[]) => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return { ...prev, selectedAIs: aiIds, updatedAt: Date.now() };
    });
    setIsDirty(true);
  }, [currentSession]);

  const setMetadata = useCallback((metadata: Record<string, unknown>) => {
    if (!currentSession) return;

    setCurrentSession(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        metadata: { ...prev.metadata, ...metadata },
        updatedAt: Date.now(),
      };
    });
    setIsDirty(true);
  }, [currentSession]);

  // ============================================================================
  // Import/Export Actions
  // ============================================================================

  const exportSession = useCallback((sessionId?: string): string => {
    const session = sessionId
      ? loadSessionFromStorage(sessionId)
      : currentSession;

    if (!session) {
      throw new Error('No session to export');
    }

    return JSON.stringify(session, null, 2);
  }, [currentSession, loadSessionFromStorage]);

  const exportAllSessions = useCallback((): string => {
    const index = loadSessionIndex();
    const sessions: ChatSession[] = [];

    for (const sessionId of index) {
      const session = loadSessionFromStorage(sessionId);
      if (session) {
        sessions.push(session);
      }
    }

    return JSON.stringify({ sessions, exportedAt: Date.now() }, null, 2);
  }, [loadSessionIndex, loadSessionFromStorage]);

  const importSession = useCallback((json: string): ChatSession | null => {
    try {
      const session: ChatSession = JSON.parse(json);

      // Validate required fields
      if (!session.id || !session.mode || !Array.isArray(session.messages)) {
        throw new Error('Invalid session format');
      }

      // Generate new ID to avoid conflicts
      session.id = generateSessionId();
      session.createdAt = Date.now();
      session.updatedAt = Date.now();
      session.title = `${session.title} (imported)`;

      saveSessionToStorage(session);
      refreshSessionList();
      return session;
    } catch (e) {
      // [REMOVED] console.error('Failed to import session:', e);
      setError('Failed to import session: invalid format');
      return null;
    }
  }, [saveSessionToStorage, refreshSessionList]);

  const importSessions = useCallback((json: string): number => {
    try {
      const data = JSON.parse(json);
      const sessions: ChatSession[] = data.sessions || [];
      let imported = 0;

      for (const session of sessions) {
        if (session.id && session.mode && Array.isArray(session.messages)) {
          session.id = generateSessionId();
          session.createdAt = Date.now();
          session.updatedAt = Date.now();
          saveSessionToStorage(session);
          imported++;
        }
      }

      refreshSessionList();
      return imported;
    } catch (e) {
      // [REMOVED] console.error('Failed to import sessions:', e);
      setError('Failed to import sessions: invalid format');
      return 0;
    }
  }, [saveSessionToStorage, refreshSessionList]);

  // ============================================================================
  // Utility Actions
  // ============================================================================

  const markDirty = useCallback(() => {
    setIsDirty(true);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // ============================================================================
  // Effects
  // ============================================================================

  // Initial load
  useEffect(() => {
    setIsLoading(true);
    try {
      refreshSessionList();

      // Try to load last session
      const lastSessionId = localStorage.getItem(`${storageKey}-${CURRENT_SESSION_KEY}`);
      if (lastSessionId) {
        loadSession(lastSessionId);
      }
    } catch (e) {
      // [REMOVED] console.error('Failed to initialize sessions:', e);
    } finally {
      setIsLoading(false);
    }
  }, [storageKey, refreshSessionList, loadSession]);

  // Auto-save
  useEffect(() => {
    if (autoSaveInterval > 0 && isDirty) {
      autoSaveTimerRef.current = setInterval(() => {
        if (isDirty && currentSession) {
          saveSession();
        }
      }, autoSaveInterval);

      return () => {
        if (autoSaveTimerRef.current) {
          clearInterval(autoSaveTimerRef.current);
        }
      };
    }
  }, [autoSaveInterval, isDirty, currentSession, saveSession]);

  // Save on unmount
  useEffect(() => {
    return () => {
      if (isDirty && currentSession) {
        const session = {
          ...currentSession,
          updatedAt: Date.now(),
        };
        try {
          localStorage.setItem(`${storageKey}-${session.id}`, JSON.stringify(session));
        } catch {
          // Ignore
        }
      }
    };
  }, [storageKey, isDirty, currentSession]);

  // ============================================================================
  // Return State and Actions
  // ============================================================================

  const state = useMemo<ChatSessionState>(() => ({
    currentSession,
    sessionList,
    isLoading,
    error,
    isDirty,
  }), [currentSession, sessionList, isLoading, error, isDirty]);

  const actions = useMemo<ChatSessionActions>(() => ({
    createSession,
    loadSession,
    saveSession,
    deleteSession,
    renameSession,
    duplicateSession,
    addMessage,
    updateMessage,
    deleteMessage,
    clearMessages,
    setMode,
    setSelectedAIs,
    setMetadata,
    exportSession,
    exportAllSessions,
    importSession,
    importSessions,
    refreshSessionList,
    markDirty,
    clearError,
  }), [
    createSession,
    loadSession,
    saveSession,
    deleteSession,
    renameSession,
    duplicateSession,
    addMessage,
    updateMessage,
    deleteMessage,
    clearMessages,
    setMode,
    setSelectedAIs,
    setMetadata,
    exportSession,
    exportAllSessions,
    importSession,
    importSessions,
    refreshSessionList,
    markDirty,
    clearError,
  ]);

  return [state, actions];
}

export default useChatSession;
