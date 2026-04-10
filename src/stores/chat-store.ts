/**
import { Check, Sidebar } from 'lucide-react';

 * Chat Store - React Context for Chat State Management
 * Manages messages, context, pending state, and localStorage persistence
 *
 * @deprecated Use unified-chat-store.ts instead.
 * This store is maintained for backward compatibility only.
 * Migration guide: see .nco-workspace/docs/P2-1-chat-store-migration.md
 *
 * NOTE: Messages are automatically synchronized to unified-chat-store for cross-store compatibility.
 */

import React, { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { ChatMessage, AIInfo } from '@/types/chat';
import type { FileContext } from '@/components/chat/ContextIndicator';
import { chatMessageToUnified, unifiedToChatMessage } from '@/lib/chat-message-converter';
import { chatSyncBus } from '@/lib/chat-sync-bus';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('chat-store');

export interface PendingMessage {
  taskId: string;
  ai: string;
  status: 'pending' | 'processing';
  timestamp: number;
}

export interface ChatState {
  messages: ChatMessage[];
  currentContext: FileContext | null;
  pendingMessages: Map<string, PendingMessage>;
  selectedAI: string;
  isConnected: boolean;
  isSidebarOpen: boolean;
  sessionId: string | null;
  sessionTitle: string;
}

export interface ChatActions {
  // Messages
  addMessage: (message: ChatMessage) => void;
  clearMessages: () => void;
  setMessages: (messages: ChatMessage[]) => void;

  // Context
  setContext: (context: FileContext | null) => void;
  clearContext: () => void;

  // Pending messages
  addPendingMessage: (taskId: string, ai: string) => void;
  removePendingMessage: (taskId: string) => void;
  clearPendingMessages: () => void;

  // AI selection
  setSelectedAI: (ai: string) => void;

  // Connection
  setIsConnected: (connected: boolean) => void;

  // Sidebar
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Session
  setSession: (sessionId: string | null, title?: string) => void;

  // Utility
  resetState: () => void;
}

export type ChatContextType = ChatState & ChatActions;

const STORAGE_KEY = 'chat-state';
const SIDEBAR_KEY = 'chat-sidebar-open';
const MODE_MESSAGES_KEY = 'chat-mode-messages';
const MAX_MESSAGES_PER_MODE = 200; // Increased from 50 to 200

// Storage key for mode-specific messages
const getModeStorageKey = (workspaceId: string, mode: string) =>
  `${MODE_MESSAGES_KEY}-${workspaceId}-${mode}`;

const DEFAULT_STATE: ChatState = {
  messages: [],
  currentContext: null,
  pendingMessages: new Map(),
  selectedAI: 'auto',
  isConnected: false,
  isSidebarOpen: false,
  sessionId: null,
  sessionTitle: 'Default Chat',
};

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export interface ChatProviderProps {
  children: ReactNode;
  workspaceId?: string;
  initialState?: Partial<ChatState>;
}

/**
 * @deprecated Use UnifiedChatProvider from unified-chat-store.ts instead
 */
export function ChatProvider({ children, workspaceId = 'default', initialState }: ChatProviderProps) {
  // Load initial state from localStorage
  const [state, setState] = useState<ChatState>(() => {
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY}-${workspaceId}`);
      const sidebarOpen = localStorage.getItem(SIDEBAR_KEY) === 'true';

      if (stored) {
        const parsed = JSON.parse(stored) as Partial<ChatState>;
        return {
          ...DEFAULT_STATE,
          ...parsed,
          ...initialState,
          // Don't persist these
          pendingMessages: new Map(),
          isConnected: false,
          isSidebarOpen: sidebarOpen,
        };
      }
    } catch (error) {
      log.warn('Failed to load chat state from localStorage', error);
    }
    return {
      ...DEFAULT_STATE,
      ...initialState,
      isSidebarOpen: localStorage.getItem(SIDEBAR_KEY) === 'true',
    };
  });

  // Persist state to localStorage (debounced)
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      try {
        const toStore = {
          messages: state.messages.slice(-50), // Keep last 50 messages
          currentContext: state.currentContext,
          selectedAI: state.selectedAI,
          sessionId: state.sessionId,
          sessionTitle: state.sessionTitle,
        };
        localStorage.setItem(`${STORAGE_KEY}-${workspaceId}`, JSON.stringify(toStore));
      } catch (error) {
        log.warn('Failed to save chat state to localStorage', error);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [state.messages, state.currentContext, state.selectedAI, state.sessionId, state.sessionTitle, workspaceId]);

  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, state.isSidebarOpen.toString());
  }, [state.isSidebarOpen]);

  // Subscribe to sync events from unified-chat-store
  useEffect(() => {
    const unsubscribe = chatSyncBus.subscribe((event) => {
      if (event.type === 'unified_to_legacy' && event.sessionId === workspaceId) {
        // Convert and add message without triggering another sync event
        chatSyncBus.withoutSync(() => {
          const chatMsg = unifiedToChatMessage(event.message, workspaceId);

          // Check if message already exists to prevent duplicates
          setState((prev) => {
            const exists = prev.messages.some(m => m.id === chatMsg.id);
            if (exists) return prev;

            return {
              ...prev,
              messages: [...prev.messages, chatMsg],
            };
          });
        });
      }
    });

    return () => unsubscribe();
  }, [workspaceId]);

  // Message actions
  const addMessage = useCallback((message: ChatMessage) => {
    setState((prev) => ({
      ...prev,
      messages: [...prev.messages, message],
    }));

    // Sync to unified-chat-store via event bus
    chatSyncBus.publish({
      type: 'legacy_to_unified',
      message,
      workspaceId,
    });
  }, [workspaceId]);

  const clearMessages = useCallback(() => {
    setState((prev) => ({
      ...prev,
      messages: [],
    }));
  }, []);

  const setMessages = useCallback((messages: ChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      messages,
    }));
  }, []);

  // Context actions
  const setContext = useCallback((context: FileContext | null) => {
    setState((prev) => ({
      ...prev,
      currentContext: context,
    }));
  }, []);

  const clearContext = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentContext: null,
    }));
  }, []);

  // Pending message actions
  const addPendingMessage = useCallback((taskId: string, ai: string) => {
    setState((prev) => {
      const newPending = new Map(prev.pendingMessages);
      newPending.set(taskId, {
        taskId,
        ai,
        status: 'pending',
        timestamp: Date.now(),
      });
      return {
        ...prev,
        pendingMessages: newPending,
      };
    });
  }, []);

  const removePendingMessage = useCallback((taskId: string) => {
    setState((prev) => {
      const newPending = new Map(prev.pendingMessages);
      newPending.delete(taskId);
      return {
        ...prev,
        pendingMessages: newPending,
      };
    });
  }, []);

  const clearPendingMessages = useCallback(() => {
    setState((prev) => ({
      ...prev,
      pendingMessages: new Map(),
    }));
  }, []);

  // AI selection
  const setSelectedAI = useCallback((ai: string) => {
    setState((prev) => ({
      ...prev,
      selectedAI: ai,
    }));
  }, []);

  // Connection
  const setIsConnected = useCallback((connected: boolean) => {
    setState((prev) => ({
      ...prev,
      isConnected: connected,
    }));
  }, []);

  // Sidebar
  const toggleSidebar = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isSidebarOpen: !prev.isSidebarOpen,
    }));
  }, []);

  const setSidebarOpen = useCallback((open: boolean) => {
    setState((prev) => ({
      ...prev,
      isSidebarOpen: open,
    }));
  }, []);

  // Session
  const setSession = useCallback((sessionId: string | null, title?: string) => {
    setState((prev) => ({
      ...prev,
      sessionId,
      sessionTitle: title || 'Default Chat',
    }));
  }, []);

  // Reset
  const resetState = useCallback(() => {
    setState(DEFAULT_STATE);
    localStorage.removeItem(`${STORAGE_KEY}-${workspaceId}`);
  }, [workspaceId]);

  const value: ChatContextType = {
    // State
    ...state,
    // Actions
    addMessage,
    clearMessages,
    setMessages,
    setContext,
    clearContext,
    addPendingMessage,
    removePendingMessage,
    clearPendingMessages,
    setSelectedAI,
    setIsConnected,
    toggleSidebar,
    setSidebarOpen,
    setSession,
    resetState,
  };

  return React.createElement(ChatContext.Provider, { value }, children);
}

/**
 * @deprecated Use useUnifiedChatStore from unified-chat-store.ts instead
 */
export function useChatStore(): ChatContextType {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChatStore must be used within ChatProvider');
  }
  return context;
}

/**
 * Convenience hook for accessing specific parts of chat state
 * @deprecated Use useUnifiedMessages from unified-chat-store.ts instead
 */
export function useChatMessages() {
  const { messages, addMessage, clearMessages, setMessages } = useChatStore();
  return { messages, addMessage, clearMessages, setMessages };
}

/**
 * @deprecated Legacy hook - context handling is now part of UnifiedMessage metadata
 */
export function useChatContext() {
  const { currentContext, setContext, clearContext } = useChatStore();
  return { currentContext, setContext, clearContext };
}

/**
 * @deprecated Pending state is now handled by useOrchestration in unified-chat-store.ts
 */
export function useChatPending() {
  const { pendingMessages, addPendingMessage, removePendingMessage, clearPendingMessages } =
    useChatStore();
  return {
    pendingMessages,
    addPendingMessage,
    removePendingMessage,
    clearPendingMessages,
    hasPending: pendingMessages.size > 0,
  };
}

/**
 * @deprecated Use useUnifiedSidebar from unified-chat-store.ts instead
 */
export function useChatSidebar() {
  const { isSidebarOpen, toggleSidebar, setSidebarOpen } = useChatStore();
  return { isSidebarOpen, toggleSidebar, setSidebarOpen };
}

/**
 * @deprecated AI selection is now handled by orchestration in unified-chat-store.ts
 */
export function useChatAI() {
  const { selectedAI, setSelectedAI } = useChatStore();
  return { selectedAI, setSelectedAI };
}

/**
 * @deprecated Connection state is tracked in component state, not in store
 */
export function useChatConnection() {
  const { isConnected, setIsConnected } = useChatStore();
  return { isConnected, setIsConnected };
}

/**
 * @deprecated Use useUnifiedSessions from unified-chat-store.ts instead
 */
export function useChatSession() {
  const { sessionId, sessionTitle, setSession } = useChatStore();
  return { sessionId, sessionTitle, setSession };
}
