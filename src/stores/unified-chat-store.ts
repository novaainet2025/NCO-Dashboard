/**
 * Unified Chat Store - React Context for Unified Multi-AI Chat
 * Consolidates all chat modes into a single intelligent agent interface
 *
 * NOTE: Messages are automatically synchronized to chat-store for backwards compatibility.
 */

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, startTransition, type ReactNode } from 'react';
import type { AIProvider } from '@/lib/nco-client';
import type { SessionSource } from '@/lib/chat-session-manager';
import { chatMessageToUnified, unifiedToChatMessage } from '@/lib/chat-message-converter';
import { chatSyncBus } from '@/lib/chat-sync-bus';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('unified-chat');

// Re-export AIProvider for convenience
export type { AIProvider };

// Types
export type OrchestrationPhase =
  | 'idle'
  | 'classifying'      // Analyzing user intent
  | 'dispatching'      // Sending to AIs
  | 'collecting'       // Gathering responses
  | 'voting'           // AIs voting on best response
  | 'synthesizing'     // Creating final answer
  | 'complete';

export type OrchestrationMode = 'individual' | 'parallel' | 'discussion' | 'consensus';

export interface RateLimitState {
  isLimited: boolean;
  resetTime: number;
  reason: string;
}

export interface UnifiedMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;

  // Multi-AI fields
  aiSource?: AIProvider;
  isConsensus?: boolean;
  contributingAIs?: AIProvider[];
  votes?: AIVote[];

  // Metadata
  orchestrationMode?: OrchestrationMode;
  orchestrationPhase?: OrchestrationPhase;
  latency?: number;
  isError?: boolean;
  errorMessage?: string;

  // Multi-AI Response Group (for parallel/sequential outputs)
  isGroupMessage?: boolean;
  groupId?: string;
  groupType?: 'sequential' | 'parallel';
  taskResults?: AITaskResult[];
  supervisorAI?: AIProvider;
}

// Individual AI task result within a group
export interface AITaskResult {
  id: string;
  ai: AIProvider;
  taskName?: string;
  content: string;
  status: 'pending' | 'streaming' | 'completed' | 'error';
  latency?: number;
  error?: string;
  timestamp: number;
  streamingContent?: string;
}

export interface AIVote {
  aiId: AIProvider;
  vote: 'approve' | 'reject';
  reason?: string;
}

export interface UnifiedSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  lastMessage?: string;
  isPinned: boolean;
  isArchived: boolean;
  /** 세션 출처 정보 */
  source?: SessionSource;
}

export interface OrchestrationDecision {
  mode: OrchestrationMode;
  selectedAIs: AIProvider[];
  reasoning: string;
  confidence: number;
}

export interface UnifiedChatState {
  // Session
  activeSessionId: string | null;
  sessions: UnifiedSession[];

  // Messages
  messages: UnifiedMessage[];
  streamingContent: string | null;

  // Orchestration
  orchestrationPhase: OrchestrationPhase;
  orchestrationMode: OrchestrationMode | null;
  activeAIs: AIProvider[];
  currentDecision: OrchestrationDecision | null;

  // Rate limits (centralized)
  rateLimits: Map<AIProvider, RateLimitState>;
  availableAICount: number;

  // UI State
  isProcessing: boolean;
  isSidebarOpen: boolean;
  error: string | null;

  // Input
  inputValue: string;
}

/** Maximum messages kept in memory to prevent unbounded growth */
const MAX_MESSAGES = 2000;

/** Cap an array to MAX_MESSAGES, keeping the most recent items */
function capMessages<T>(messages: T[], max: number = MAX_MESSAGES): T[] {
  return messages.length > max ? messages.slice(messages.length - max) : messages;
}

export interface UnifiedChatActions {
  // Messages
  addMessage: (message: UnifiedMessage) => void;
  /** Batch-add messages (optimized for high-frequency streaming) */
  addManyMessages: (messages: UnifiedMessage[]) => void;
  updateMessage: (id: string, updates: Partial<UnifiedMessage>) => void;
  clearMessages: () => void;
  setMessages: (messages: UnifiedMessage[]) => void;

  // Group Messages (Multi-AI)
  addGroupMessage: (message: UnifiedMessage) => void;
  updateTaskInGroup: (messageId: string, taskId: string, updates: Partial<AITaskResult>) => void;
  addTaskToGroup: (messageId: string, task: AITaskResult) => void;

  // Sessions
  createSession: (title?: string, source?: SessionSource) => string;
  switchSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  renameSession: (sessionId: string, title: string) => void;
  pinSession: (sessionId: string, pinned: boolean) => void;

  // Orchestration
  setOrchestrationPhase: (phase: OrchestrationPhase) => void;
  setOrchestrationMode: (mode: OrchestrationMode | null) => void;
  setActiveAIs: (ais: AIProvider[]) => void;
  setCurrentDecision: (decision: OrchestrationDecision | null) => void;

  // Rate limits
  updateRateLimit: (ai: AIProvider, state: RateLimitState | null) => void;
  setAvailableAICount: (count: number) => void;

  // UI
  setIsProcessing: (processing: boolean) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setError: (error: string | null) => void;
  setStreamingContent: (content: string | null) => void;

  // Input
  setInputValue: (value: string) => void;

  // Utility
  resetState: () => void;
}

export type UnifiedChatContextType = UnifiedChatState & UnifiedChatActions;

// Storage keys
const STORAGE_KEY = 'unified-chat-state';
const SESSIONS_KEY = 'unified-chat-sessions';
const MESSAGES_KEY = 'unified-chat-messages';
const SIDEBAR_KEY = 'unified-chat-sidebar';

const DEFAULT_STATE: UnifiedChatState = {
  activeSessionId: null,
  sessions: [],
  messages: [],
  streamingContent: null,
  orchestrationPhase: 'idle',
  orchestrationMode: null,
  activeAIs: [],
  currentDecision: null,
  rateLimits: new Map(),
  availableAICount: 0,
  isProcessing: false,
  isSidebarOpen: true,
  error: null,
  inputValue: '',
};

const UnifiedChatContext = createContext<UnifiedChatContextType | undefined>(undefined);

// Generate unique ID
const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

// 출처 접두사 생성
const getSourcePrefix = (source?: SessionSource): string => {
  if (!source) return '';
  switch (source.type) {
    case 'cli':
      return source.detail ? `[CLI:${source.detail}] ` : '[CLI] ';
    case 'slash_command':
      return source.detail ? `[${source.detail}] ` : '[슬래시] ';
    case 'api':
      return '[API] ';
    case 'hook':
      return source.detail ? `[Hook:${source.detail}] ` : '[Hook] ';
    case 'auto_trigger':
      return '[Auto] ';
    case 'dashboard':
    default:
      return '';
  }
};

// Generate auto-title from first message (preserving source prefix)
const generateTitle = (content: string, source?: SessionSource): string => {
  const trimmed = content.trim();
  const sourcePrefix = getSourcePrefix(source);

  // 접두사 길이를 고려한 최대 길이
  const maxContentLen = 50 - sourcePrefix.length;

  if (trimmed.length <= maxContentLen) return sourcePrefix + trimmed;

  // Find natural break point
  const sentence = trimmed.match(/^[^.!?]+[.!?]/)?.[0];
  if (sentence && sentence.length <= maxContentLen + 10) return sourcePrefix + sentence;

  return sourcePrefix + trimmed.slice(0, maxContentLen - 3) + '...';
};

export interface UnifiedChatProviderProps {
  children: ReactNode;
}

export function UnifiedChatProvider({ children }: UnifiedChatProviderProps) {
  const [state, setState] = useState<UnifiedChatState>(() => {
    try {
      // Load sessions
      const sessionsStr = localStorage.getItem(SESSIONS_KEY);
      const sessions: UnifiedSession[] = sessionsStr ? JSON.parse(sessionsStr) : [];

      // Load sidebar state
      const sidebarOpen = localStorage.getItem(SIDEBAR_KEY) !== 'false';

      // Get active session
      const activeSessionId = sessions.length > 0 ? sessions[0].id : null;

      // Load messages for active session
      let messages: UnifiedMessage[] = [];
      if (activeSessionId) {
        const messagesStr = localStorage.getItem(`${MESSAGES_KEY}-${activeSessionId}`);
        messages = messagesStr ? JSON.parse(messagesStr) : [];
      }

      return {
        ...DEFAULT_STATE,
        sessions,
        activeSessionId,
        messages,
        isSidebarOpen: sidebarOpen,
      };
    } catch {
      return DEFAULT_STATE;
    }
  });

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced save to localStorage
  const saveToStorage = useCallback((newState: UnifiedChatState) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      try {
        // Save sessions
        localStorage.setItem(SESSIONS_KEY, JSON.stringify(newState.sessions));

        // Save messages for active session
        if (newState.activeSessionId) {
          const messagesToSave = newState.messages.slice(-500); // Keep last 500 messages
          localStorage.setItem(
            `${MESSAGES_KEY}-${newState.activeSessionId}`,
            JSON.stringify(messagesToSave)
          );
        }

        // Save sidebar state
        localStorage.setItem(SIDEBAR_KEY, String(newState.isSidebarOpen));
      } catch (e) {
        log.error('Failed to save to localStorage', e);
      }
    }, 500);
  }, []);

  // Save state changes
  useEffect(() => {
    saveToStorage(state);
  }, [state, saveToStorage]);

  // Subscribe to sync events from chat-store
  useEffect(() => {
    const unsubscribe = chatSyncBus.subscribe((event) => {
      if (event.type === 'legacy_to_unified' && event.workspaceId === state.activeSessionId) {
        // Convert and add message without triggering another sync event
        chatSyncBus.withoutSync(() => {
          const unifiedMsg = chatMessageToUnified(event.message, state.activeSessionId || undefined);

          // Check if message already exists to prevent duplicates
          startTransition(() => {
          setState((prev) => {
            const exists = prev.messages.some(m => m.id === unifiedMsg.id);
            if (exists) return prev;

            const newMessages = capMessages([...prev.messages, unifiedMsg]);

            // Update session
            const updatedSessions = prev.sessions.map(s => {
              if (s.id === prev.activeSessionId) {
                return {
                  ...s,
                  messageCount: newMessages.length,
                  lastMessage: unifiedMsg.content.slice(0, 100),
                  updatedAt: Date.now(),
                  title: s.messageCount === 0 && unifiedMsg.role === 'user'
                    ? generateTitle(unifiedMsg.content, s.source)
                    : s.title,
                };
              }
              return s;
            });

            return {
              ...prev,
              messages: newMessages,
              sessions: updatedSessions,
            };
          });
          }); // end startTransition
        });
      }
    });

    return () => unsubscribe();
  }, [state.activeSessionId]);

  // Actions
  const addMessage = useCallback((message: UnifiedMessage) => {
    setState(prev => {
      const newMessages = capMessages([...prev.messages, message]);

      // Update session
      const updatedSessions = prev.sessions.map(s => {
        if (s.id === prev.activeSessionId) {
          return {
            ...s,
            messageCount: newMessages.length,
            lastMessage: message.content.slice(0, 100),
            updatedAt: Date.now(),
            // Auto-generate title from first user message (preserving source prefix)
            title: s.messageCount === 0 && message.role === 'user'
              ? generateTitle(message.content, s.source)
              : s.title,
          };
        }
        return s;
      });

      return {
        ...prev,
        messages: newMessages,
        sessions: updatedSessions,
      };
    });

    // Sync to chat-store via event bus
    if (state.activeSessionId) {
      chatSyncBus.publish({
        type: 'unified_to_legacy',
        message,
        sessionId: state.activeSessionId,
      });
    }
  }, [state.activeSessionId]);

  // Batch add messages (for Worker streaming - single state update for multiple messages)
  // Wrapped in startTransition so rapid batch updates don't block user interactions
  const addManyMessages = useCallback((messages: UnifiedMessage[]) => {
    if (messages.length === 0) return;

    startTransition(() => {
    setState(prev => {
      const newMessages = capMessages([...prev.messages, ...messages]);
      const lastMsg = messages[messages.length - 1];

      const updatedSessions = prev.sessions.map(s => {
        if (s.id === prev.activeSessionId) {
          return {
            ...s,
            messageCount: newMessages.length,
            lastMessage: lastMsg.content.slice(0, 100),
            updatedAt: Date.now(),
          };
        }
        return s;
      });

      return {
        ...prev,
        messages: newMessages,
        sessions: updatedSessions,
      };
    });
    }); // end startTransition
  }, []);

  const updateMessage = useCallback((id: string, updates: Partial<UnifiedMessage>) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(m => m.id === id ? { ...m, ...updates } : m),
    }));
  }, []);

  const clearMessages = useCallback(() => {
    setState(prev => {
      if (prev.activeSessionId) {
        localStorage.removeItem(`${MESSAGES_KEY}-${prev.activeSessionId}`);
      }
      return { ...prev, messages: [] };
    });
  }, []);

  const setMessages = useCallback((messages: UnifiedMessage[]) => {
    setState(prev => ({ ...prev, messages }));
  }, []);

  // Group message for multi-AI responses
  const addGroupMessage = useCallback((message: UnifiedMessage) => {
    setState(prev => {
      const newMessages = capMessages([...prev.messages, message]);

      // Update session
      const updatedSessions = prev.sessions.map(s => {
        if (s.id === prev.activeSessionId) {
          return {
            ...s,
            messageCount: newMessages.length,
            lastMessage: message.content.slice(0, 100),
            updatedAt: Date.now(),
          };
        }
        return s;
      });

      return {
        ...prev,
        messages: newMessages,
        sessions: updatedSessions,
      };
    });
  }, []);

  // Update a specific task within a group message
  const updateTaskInGroup = useCallback((messageId: string, taskId: string, updates: Partial<AITaskResult>) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(m => {
        if (m.id === messageId && m.taskResults) {
          return {
            ...m,
            taskResults: m.taskResults.map(t =>
              t.id === taskId ? { ...t, ...updates } : t
            ),
            // Update overall content summary
            content: m.taskResults
              .map(t => t.id === taskId ? { ...t, ...updates } : t)
              .filter(t => t.status === 'completed')
              .map(t => `[${t.ai}] ${t.content.slice(0, 100)}`)
              .join('\n') || m.content,
          };
        }
        return m;
      }),
    }));
  }, []);

  // Add a new task to an existing group message
  const addTaskToGroup = useCallback((messageId: string, task: AITaskResult) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(m => {
        if (m.id === messageId) {
          const newTaskResults = [...(m.taskResults || []), task];
          return {
            ...m,
            taskResults: newTaskResults,
            contributingAIs: [...new Set([...(m.contributingAIs || []), task.ai])],
          };
        }
        return m;
      }),
    }));
  }, []);

  const createSession = useCallback((title?: string, source?: SessionSource): string => {
    const id = generateId();

    const sourcePrefix = getSourcePrefix(source);
    const sessionTitle = title
      ? (sourcePrefix + title)
      : (sourcePrefix + 'New Chat');

    const newSession: UnifiedSession = {
      id,
      title: sessionTitle,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messageCount: 0,
      isPinned: false,
      isArchived: false,
      source,
    };

    setState(prev => ({
      ...prev,
      sessions: [newSession, ...prev.sessions],
      activeSessionId: id,
      messages: [],
    }));

    return id;
  }, []);

  const switchSession = useCallback((sessionId: string) => {
    setState(prev => {
      // Save current session messages
      if (prev.activeSessionId) {
        localStorage.setItem(
          `${MESSAGES_KEY}-${prev.activeSessionId}`,
          JSON.stringify(prev.messages.slice(-500))
        );
      }

      // Load new session messages
      let messages: UnifiedMessage[] = [];
      try {
        const messagesStr = localStorage.getItem(`${MESSAGES_KEY}-${sessionId}`);
        messages = messagesStr ? JSON.parse(messagesStr) : [];
      } catch {
        messages = [];
      }

      return {
        ...prev,
        activeSessionId: sessionId,
        messages,
        orchestrationPhase: 'idle',
        isProcessing: false,
        error: null,
      };
    });
  }, []);

  const deleteSession = useCallback((sessionId: string) => {
    setState(prev => {
      // Remove messages from storage
      localStorage.removeItem(`${MESSAGES_KEY}-${sessionId}`);

      const newSessions = prev.sessions.filter(s => s.id !== sessionId);
      const newActiveId = prev.activeSessionId === sessionId
        ? (newSessions[0]?.id || null)
        : prev.activeSessionId;

      // Load messages for new active session
      let messages: UnifiedMessage[] = [];
      if (newActiveId && newActiveId !== prev.activeSessionId) {
        try {
          const messagesStr = localStorage.getItem(`${MESSAGES_KEY}-${newActiveId}`);
          messages = messagesStr ? JSON.parse(messagesStr) : [];
        } catch {
          messages = [];
        }
      } else if (newActiveId === prev.activeSessionId) {
        messages = prev.messages;
      }

      return {
        ...prev,
        sessions: newSessions,
        activeSessionId: newActiveId,
        messages,
      };
    });
  }, []);

  const renameSession = useCallback((sessionId: string, title: string) => {
    setState(prev => ({
      ...prev,
      sessions: prev.sessions.map(s =>
        s.id === sessionId ? { ...s, title, updatedAt: Date.now() } : s
      ),
    }));
  }, []);

  const pinSession = useCallback((sessionId: string, pinned: boolean) => {
    setState(prev => ({
      ...prev,
      sessions: prev.sessions.map(s =>
        s.id === sessionId ? { ...s, isPinned: pinned } : s
      ),
    }));
  }, []);

  const setOrchestrationPhase = useCallback((phase: OrchestrationPhase) => {
    setState(prev => ({ ...prev, orchestrationPhase: phase }));
  }, []);

  const setOrchestrationMode = useCallback((mode: OrchestrationMode | null) => {
    setState(prev => ({ ...prev, orchestrationMode: mode }));
  }, []);

  const setActiveAIs = useCallback((ais: AIProvider[]) => {
    setState(prev => ({ ...prev, activeAIs: ais }));
  }, []);

  const setCurrentDecision = useCallback((decision: OrchestrationDecision | null) => {
    setState(prev => ({ ...prev, currentDecision: decision }));
  }, []);

  const updateRateLimit = useCallback((ai: AIProvider, rateLimit: RateLimitState | null) => {
    setState(prev => {
      const newRateLimits = new Map(prev.rateLimits);
      if (rateLimit) {
        newRateLimits.set(ai, rateLimit);
      } else {
        newRateLimits.delete(ai);
      }
      return { ...prev, rateLimits: newRateLimits };
    });
  }, []);

  const setAvailableAICount = useCallback((count: number) => {
    setState(prev => ({ ...prev, availableAICount: count }));
  }, []);

  const setIsProcessing = useCallback((processing: boolean) => {
    setState(prev => ({ ...prev, isProcessing: processing }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setState(prev => ({ ...prev, isSidebarOpen: !prev.isSidebarOpen }));
  }, []);

  const setSidebarOpen = useCallback((open: boolean) => {
    setState(prev => ({ ...prev, isSidebarOpen: open }));
  }, []);

  const setError = useCallback((error: string | null) => {
    setState(prev => ({ ...prev, error }));
  }, []);

  const setStreamingContent = useCallback((content: string | null) => {
    setState(prev => ({ ...prev, streamingContent: content }));
  }, []);

  const setInputValue = useCallback((value: string) => {
    setState(prev => ({ ...prev, inputValue: value }));
  }, []);

  const resetState = useCallback(() => {
    setState(DEFAULT_STATE);
    localStorage.removeItem(SESSIONS_KEY);
    localStorage.removeItem(SIDEBAR_KEY);
  }, []);

  const contextValue: UnifiedChatContextType = {
    ...state,
    addMessage,
    addManyMessages,
    updateMessage,
    clearMessages,
    setMessages,
    addGroupMessage,
    updateTaskInGroup,
    addTaskToGroup,
    createSession,
    switchSession,
    deleteSession,
    renameSession,
    pinSession,
    setOrchestrationPhase,
    setOrchestrationMode,
    setActiveAIs,
    setCurrentDecision,
    updateRateLimit,
    setAvailableAICount,
    setIsProcessing,
    toggleSidebar,
    setSidebarOpen,
    setError,
    setStreamingContent,
    setInputValue,
    resetState,
  };

  return React.createElement(UnifiedChatContext.Provider, { value: contextValue }, children);
}

// Hooks
export function useUnifiedChatStore(): UnifiedChatContextType {
  const context = useContext(UnifiedChatContext);
  if (!context) {
    throw new Error('useUnifiedChatStore must be used within UnifiedChatProvider');
  }
  return context;
}

// Convenience hooks
export function useUnifiedMessages() {
  const { messages, addMessage, addManyMessages, updateMessage, clearMessages, setMessages, streamingContent } = useUnifiedChatStore();
  return { messages, addMessage, addManyMessages, updateMessage, clearMessages, setMessages, streamingContent };
}

export function useUnifiedSessions() {
  const {
    sessions,
    activeSessionId,
    createSession,
    switchSession,
    deleteSession,
    renameSession,
    pinSession,
  } = useUnifiedChatStore();
  return { sessions, activeSessionId, createSession, switchSession, deleteSession, renameSession, pinSession };
}

export function useOrchestration() {
  const {
    orchestrationPhase,
    orchestrationMode,
    activeAIs,
    currentDecision,
    isProcessing,
    setOrchestrationPhase,
    setOrchestrationMode,
    setActiveAIs,
    setCurrentDecision,
    setIsProcessing,
  } = useUnifiedChatStore();
  return {
    phase: orchestrationPhase,
    mode: orchestrationMode,
    activeAIs,
    decision: currentDecision,
    isProcessing,
    setPhase: setOrchestrationPhase,
    setMode: setOrchestrationMode,
    setActiveAIs,
    setDecision: setCurrentDecision,
    setIsProcessing,
  };
}

export function useUnifiedRateLimits() {
  const { rateLimits, availableAICount, updateRateLimit, setAvailableAICount } = useUnifiedChatStore();
  return { rateLimits, availableAICount, updateRateLimit, setAvailableAICount };
}

export function useUnifiedSidebar() {
  const { isSidebarOpen, toggleSidebar, setSidebarOpen } = useUnifiedChatStore();
  return { isSidebarOpen, toggleSidebar, setSidebarOpen };
}
