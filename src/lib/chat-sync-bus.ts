/**
import { Bus } from 'lucide-react';

 * Chat Sync Bus - Event-based synchronization between stores
 *
 * Prevents circular dependencies by using an event emitter pattern.
 * Both chat-store and unified-chat-store can publish/subscribe to sync events.
 */

import type { ChatMessage } from '../types/sse-events';
import type { UnifiedMessage } from '@/stores/unified-chat-store';

// Event types
export type SyncEventType = 'legacy_to_unified' | 'unified_to_legacy';

export interface LegacyToUnifiedEvent {
  type: 'legacy_to_unified';
  message: ChatMessage;
  workspaceId: string;
}

export interface UnifiedToLegacyEvent {
  type: 'unified_to_legacy';
  message: UnifiedMessage;
  sessionId: string;
}

export type SyncEvent = LegacyToUnifiedEvent | UnifiedToLegacyEvent;

type SyncListener = (event: SyncEvent) => void;

/**
 * Simple event bus for chat store synchronization
 */
class ChatSyncBus {
  private listeners: Set<SyncListener> = new Set();
  private isEnabled = true;

  /**
   * Subscribe to sync events
   */
  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Publish a sync event to all listeners
   */
  publish(event: SyncEvent): void {
    if (!this.isEnabled) return;

    // Notify all listeners asynchronously to prevent recursive loops
    setTimeout(() => {
      this.listeners.forEach(listener => {
        try {
          listener(event);
        } catch (error) {
          // [REMOVED] console.error('[ChatSyncBus] Listener error:', error);
        }
      });
    }, 0);
  }

  /**
   * Temporarily disable sync to prevent loops during batch operations
   */
  disable(): void {
    this.isEnabled = false;
  }

  /**
   * Re-enable sync
   */
  enable(): void {
    this.isEnabled = true;
  }

  /**
   * Execute a function with sync temporarily disabled
   */
  withoutSync<T>(fn: () => T): T {
    this.disable();
    try {
      return fn();
    } finally {
      this.enable();
    }
  }
}

// Singleton instance
export const chatSyncBus = new ChatSyncBus();
