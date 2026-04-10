/**
import { Import, Save } from 'lucide-react';

 * Mode-specific Chat Storage
 * Provides persistent storage for chat messages per mode (Chat, Parallel, Discuss, etc.)
 * Each mode maintains its own message history that persists across sessions
 */

import type { ChatMessage } from '../types/chat';

export type ChatMode = 'individual' | 'parallel' | 'discussion' | 'consensus' | 'delegation' | 'agent';

const STORAGE_PREFIX = 'nco-chat-mode';
const MAX_MESSAGES_PER_MODE = 500;
const MESSAGE_INDEX_KEY = 'nco-chat-mode-index';

interface ModeMessageIndex {
  workspaceId: string;
  mode: ChatMode;
  messageCount: number;
  lastUpdated: number;
  firstMessageId?: string;
  lastMessageId?: string;
}

interface StoredModeData {
  messages: ChatMessage[];
  metadata: {
    mode: ChatMode;
    workspaceId: string;
    createdAt: number;
    updatedAt: number;
    version: number;
  };
}

/**
 * Get storage key for a specific mode
 */
function getStorageKey(workspaceId: string, mode: ChatMode): string {
  return `${STORAGE_PREFIX}-${workspaceId}-${mode}`;
}

/**
 * Get all mode indices
 */
function getModeIndices(): Map<string, ModeMessageIndex> {
  try {
    const stored = localStorage.getItem(MESSAGE_INDEX_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return new Map(Object.entries(parsed));
    }
  } catch (error) {
    // [REMOVED] console.warn('[ModeChatStorage] Failed to load mode indices:', error);
  }
  return new Map();
}

/**
 * Update mode index
 */
function updateModeIndex(workspaceId: string, mode: ChatMode, messages: ChatMessage[]): void {
  try {
    const indices = getModeIndices();
    const key = `${workspaceId}-${mode}`;

    indices.set(key, {
      workspaceId,
      mode,
      messageCount: messages.length,
      lastUpdated: Date.now(),
      firstMessageId: messages[0]?.id,
      lastMessageId: messages[messages.length - 1]?.id,
    });

    const indexObj: Record<string, ModeMessageIndex> = {};
    indices.forEach((value, k) => {
      indexObj[k] = value;
    });

    localStorage.setItem(MESSAGE_INDEX_KEY, JSON.stringify(indexObj));
  } catch (error) {
    // [REMOVED] console.warn('[ModeChatStorage] Failed to update mode index:', error);
  }
}

/**
 * Load messages for a specific mode
 */
export function loadModeMessages(workspaceId: string, mode: ChatMode): ChatMessage[] {
  try {
    const key = getStorageKey(workspaceId, mode);
    const stored = localStorage.getItem(key);

    if (stored) {
      const data: StoredModeData = JSON.parse(stored);
      // [REMOVED] console.log(`[ModeChatStorage] Loaded ${data.messages.length} messages for ${mode} mode`);
      return data.messages;
    }
  } catch (error) {
    // [REMOVED] console.warn(`[ModeChatStorage] Failed to load messages for ${mode}:`, error);
  }

  return [];
}

/**
 * Save messages for a specific mode
 */
export function saveModeMessages(
  workspaceId: string,
  mode: ChatMode,
  messages: ChatMessage[]
): void {
  try {
    const key = getStorageKey(workspaceId, mode);

    // Trim messages if exceeds max
    const trimmedMessages = messages.slice(-MAX_MESSAGES_PER_MODE);

    const data: StoredModeData = {
      messages: trimmedMessages,
      metadata: {
        mode,
        workspaceId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        version: 1,
      },
    };

    localStorage.setItem(key, JSON.stringify(data));
    updateModeIndex(workspaceId, mode, trimmedMessages);

    // [REMOVED] console.log(`[ModeChatStorage] Saved ${trimmedMessages.length} messages for ${mode} mode`);
  } catch (error) {
    // [REMOVED] console.warn(`[ModeChatStorage] Failed to save messages for ${mode}:`, error);

    // Try to clear old data if storage is full
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      cleanupOldModeData(workspaceId);
      // Retry with fewer messages
      const reducedMessages = messages.slice(-100);
      try {
        const key = getStorageKey(workspaceId, mode);
        localStorage.setItem(key, JSON.stringify({
          messages: reducedMessages,
          metadata: { mode, workspaceId, createdAt: Date.now(), updatedAt: Date.now(), version: 1 }
        }));
      } catch {
        // [REMOVED] console.error('[ModeChatStorage] Failed to save even reduced messages');
      }
    }
  }
}

/**
 * Add a single message to a mode's history
 */
export function addModeMessage(
  workspaceId: string,
  mode: ChatMode,
  message: ChatMessage
): void {
  const messages = loadModeMessages(workspaceId, mode);
  messages.push(message);
  saveModeMessages(workspaceId, mode, messages);
}

/**
 * Clear messages for a specific mode
 */
export function clearModeMessages(workspaceId: string, mode: ChatMode): void {
  try {
    const key = getStorageKey(workspaceId, mode);
    localStorage.removeItem(key);

    // Update index
    const indices = getModeIndices();
    indices.delete(`${workspaceId}-${mode}`);
    const indexObj: Record<string, ModeMessageIndex> = {};
    indices.forEach((value, k) => {
      indexObj[k] = value;
    });
    localStorage.setItem(MESSAGE_INDEX_KEY, JSON.stringify(indexObj));

    // [REMOVED] console.log(`[ModeChatStorage] Cleared messages for ${mode} mode`);
  } catch (error) {
    // [REMOVED] console.warn(`[ModeChatStorage] Failed to clear messages for ${mode}:`, error);
  }
}

/**
 * Get message count for all modes
 */
export function getModeCounts(workspaceId: string): Record<ChatMode, number> {
  const modes: ChatMode[] = ['individual', 'parallel', 'discussion', 'consensus', 'delegation', 'agent'];
  const counts: Record<ChatMode, number> = {
    individual: 0,
    parallel: 0,
    discussion: 0,
    consensus: 0,
    delegation: 0,
    agent: 0,
  };

  const indices = getModeIndices();

  for (const mode of modes) {
    const index = indices.get(`${workspaceId}-${mode}`);
    if (index) {
      counts[mode] = index.messageCount;
    }
  }

  return counts;
}

/**
 * Export all mode data for backup
 */
export function exportAllModeData(workspaceId: string): Record<ChatMode, ChatMessage[]> {
  const modes: ChatMode[] = ['individual', 'parallel', 'discussion', 'consensus', 'delegation', 'agent'];
  const data: Record<ChatMode, ChatMessage[]> = {
    individual: [],
    parallel: [],
    discussion: [],
    consensus: [],
    delegation: [],
    agent: [],
  };

  for (const mode of modes) {
    data[mode] = loadModeMessages(workspaceId, mode);
  }

  return data;
}

/**
 * Import mode data from backup
 */
export function importAllModeData(
  workspaceId: string,
  data: Partial<Record<ChatMode, ChatMessage[]>>
): void {
  for (const [mode, messages] of Object.entries(data)) {
    if (messages && messages.length > 0) {
      saveModeMessages(workspaceId, mode as ChatMode, messages);
    }
  }
}

/**
 * Cleanup old mode data to free up storage
 */
function cleanupOldModeData(workspaceId: string): void {
  const indices = getModeIndices();
  const entries = Array.from(indices.entries())
    .filter(([key]) => key.startsWith(workspaceId))
    .sort((a, b) => a[1].lastUpdated - b[1].lastUpdated);

  // Remove oldest entries until we have space
  for (let i = 0; i < Math.min(2, entries.length); i++) {
    const [key, index] = entries[i];
    clearModeMessages(index.workspaceId, index.mode);
    // [REMOVED] console.log(`[ModeChatStorage] Cleaned up old data for ${index.mode} mode`);
  }
}

/**
 * Get total storage used by mode chat data (in bytes)
 */
export function getStorageUsage(): number {
  let totalSize = 0;

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      const value = localStorage.getItem(key);
      if (value) {
        totalSize += key.length + value.length;
      }
    }
  }

  return totalSize * 2; // UTF-16 encoding
}

/**
 * Format storage size for display
 */
export function formatStorageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
