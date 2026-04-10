/**
 * useModeChatStorage - Hook for mode-specific chat message persistence
 * Automatically saves and loads messages when switching between chat modes
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { ChatMessage } from '@/types/chat';
import {
  loadModeMessages,
  saveModeMessages,
  clearModeMessages,
  getModeCounts,
  type ChatMode,
} from '@/lib/mode-chat-storage';

interface UseModeChatStorageOptions {
  workspaceId?: string;
  autoSave?: boolean;
  saveDebounceMs?: number;
}

interface UseModeChatStorageReturn {
  messages: ChatMessage[];
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  clearMessages: () => void;
  currentMode: ChatMode;
  switchMode: (mode: ChatMode) => void;
  modeCounts: Record<ChatMode, number>;
  isLoading: boolean;
  saveNow: () => void;
}

export function useModeChatStorage(
  initialMode: ChatMode = 'individual',
  options: UseModeChatStorageOptions = {}
): UseModeChatStorageReturn {
  const {
    workspaceId = 'default',
    autoSave = true,
    saveDebounceMs = 1000,
  } = options;

  const [currentMode, setCurrentMode] = useState<ChatMode>(initialMode);
  const [messages, setMessagesInternal] = useState<ChatMessage[]>([]);
  const [modeCounts, setModeCounts] = useState<Record<ChatMode, number>>({
    individual: 0,
    parallel: 0,
    discussion: 0,
    consensus: 0,
    delegation: 0,
    agent: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const currentModeRef = useRef<ChatMode>(currentMode);

  // Keep refs in sync
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    currentModeRef.current = currentMode;
  }, [currentMode]);

  // Save messages with debounce
  const scheduleSave = useCallback(() => {
    if (!autoSave) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveModeMessages(workspaceId, currentModeRef.current, messagesRef.current);
    }, saveDebounceMs);
  }, [workspaceId, autoSave, saveDebounceMs]);

  // Force save now
  const saveNow = useCallback(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    saveModeMessages(workspaceId, currentModeRef.current, messagesRef.current);
  }, [workspaceId]);

  // Load messages for current mode
  useEffect(() => {
    setIsLoading(true);

    // Save previous mode's messages before switching
    if (messagesRef.current.length > 0) {
      saveModeMessages(workspaceId, currentModeRef.current, messagesRef.current);
    }

    // Load new mode's messages
    const loaded = loadModeMessages(workspaceId, currentMode);
    setMessagesInternal(loaded);

    // Update counts
    setModeCounts(getModeCounts(workspaceId));

    setIsLoading(false);
  }, [currentMode, workspaceId]);

  // Auto-save when messages change
  useEffect(() => {
    if (!isLoading && messages.length > 0) {
      scheduleSave();
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [messages, isLoading, scheduleSave]);

  // Save before unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (messagesRef.current.length > 0) {
        saveModeMessages(workspaceId, currentModeRef.current, messagesRef.current);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      // Save on unmount
      handleBeforeUnload();
    };
  }, [workspaceId]);

  // Set messages
  const setMessages = useCallback((newMessages: ChatMessage[]) => {
    setMessagesInternal(newMessages);
  }, []);

  // Add a single message
  const addMessage = useCallback((message: ChatMessage) => {
    setMessagesInternal((prev) => [...prev, message]);
  }, []);

  // Clear messages for current mode
  const clearMessages = useCallback(() => {
    setMessagesInternal([]);
    clearModeMessages(workspaceId, currentMode);
    setModeCounts(getModeCounts(workspaceId));
  }, [workspaceId, currentMode]);

  // Switch to a different mode
  const switchMode = useCallback((mode: ChatMode) => {
    if (mode === currentMode) return;

    // Save current mode's messages before switching
    saveNow();

    setCurrentMode(mode);
  }, [currentMode, saveNow]);

  return {
    messages,
    setMessages,
    addMessage,
    clearMessages,
    currentMode,
    switchMode,
    modeCounts,
    isLoading,
    saveNow,
  };
}

export default useModeChatStorage;
