/**
 * Real-time Synchronization System
 *
 * WebSocket 기반 실시간 동기화:
 * - Discussion ↔ Plan ↔ Kanban 양방향 실시간 업데이트
 * - 충돌 방지 및 순서 보장
 * - 병렬/순차/단일 처리 모드 지원
 */

import type { AIProvider } from '../../types/ai-provider';

import { taskLogger } from '../logger';
export type SyncMode = 'parallel' | 'sequential' | 'single';
export type SyncDirection = 'discussion-to-plan' | 'plan-to-kanban' | 'kanban-to-plan' | 'kanban-to-discussion';

export interface SyncEvent {
  id: string;
  type: 'sync';
  direction: SyncDirection;
  sourceId: string;
  targetId: string;
  data: unknown;
  timestamp: number;
  correlationId?: string;
}

export interface SyncConflict {
  eventId: string;
  sourceId: string;
  targetId: string;
  conflictType: 'version' | 'state' | 'dependency';
  resolution: 'merge' | 'overwrite' | 'manual';
}

/**
 * Real-time Sync Manager
 * 
 * 충돌 방지 및 순서 보장을 위한 동기화 관리자
 */
export class RealtimeSyncManager {
  private ws: WebSocket | null = null;
  private syncQueue: SyncEvent[] = [];
  private processing = false;
  private mode: SyncMode = 'sequential';
  private conflictResolver: ((conflict: SyncConflict) => Promise<'merge' | 'overwrite' | 'manual'>) | null = null;

  constructor(
    private wsUrl: string = 'ws://localhost:6201',
    private modeConfig: SyncMode = 'sequential'
  ) {
    this.mode = modeConfig;
  }

  /**
   * Connect to WebSocket for real-time sync
   */
  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(`${this.wsUrl}/sync`);

        this.ws.onopen = () => {
          taskLogger.info('[RealtimeSync] WebSocket connected');
          this.processQueue();
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            this.handleSyncMessage(data);
          } catch (error) {
            taskLogger.error('[RealtimeSync] Failed to parse message:', error);
          }
        };

        this.ws.onerror = (error) => {
          taskLogger.error('[RealtimeSync] WebSocket error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          taskLogger.info('[RealtimeSync] WebSocket closed, reconnecting...');
          setTimeout(() => this.connect(), 3000);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Send sync event
   */
  async sync(
    direction: SyncDirection,
    sourceId: string,
    targetId: string,
    data: unknown,
    correlationId?: string
  ): Promise<void> {
    const event: SyncEvent = {
      id: `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'sync',
      direction,
      sourceId,
      targetId,
      data,
      timestamp: Date.now(),
      correlationId,
    };

    // Add to queue
    this.syncQueue.push(event);

    // Process based on mode
    if (this.mode === 'parallel') {
      this.processParallel(event);
    } else if (this.mode === 'sequential') {
      this.processQueue();
    } else {
      // single mode - wait for current to complete
      await this.processSingle(event);
    }
  }

  /**
   * Process queue sequentially (prevents conflicts)
   */
  private async processQueue(): Promise<void> {
    if (this.processing || this.syncQueue.length === 0) {
      return;
    }

    this.processing = true;

    while (this.syncQueue.length > 0) {
      const event = this.syncQueue.shift();
      if (!event) break;

      try {
        await this.sendSyncEvent(event);
        // Small delay to prevent overwhelming
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        taskLogger.error('[RealtimeSync] Failed to sync event:', error);
        // Re-queue on failure
        this.syncQueue.unshift(event);
        break;
      }
    }

    this.processing = false;
  }

  /**
   * Process in parallel mode (with conflict detection)
   */
  private async processParallel(event: SyncEvent): Promise<void> {
    // Check for conflicts before sending
    const hasConflict = await this.checkConflict(event);
    
    if (hasConflict) {
      taskLogger.warn('[RealtimeSync] Conflict detected, queuing for resolution:', event.id);
      // Queue for sequential processing
      this.syncQueue.push(event);
      this.processQueue();
      return;
    }

    // Send immediately
    await this.sendSyncEvent(event);
  }

  /**
   * Process in single mode (one at a time, wait for completion)
   */
  private async processSingle(event: SyncEvent): Promise<void> {
    if (this.processing) {
      // Wait for current to complete
      while (this.processing) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    this.processing = true;
    try {
      await this.sendSyncEvent(event);
    } finally {
      this.processing = false;
    }
  }

  /**
   * Send sync event via WebSocket
   */
  private async sendSyncEvent(event: SyncEvent): Promise<void> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket not connected');
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Sync timeout'));
      }, 10000);

      const handler = (response: MessageEvent) => {
        try {
          const data = JSON.parse(response.data);
          if (data.id === event.id) {
            clearTimeout(timeout);
            this.ws?.removeEventListener('message', handler);
            
            if (data.error) {
              reject(new Error(data.error));
            } else {
              resolve();
            }
          }
        } catch {
          // Not our response, ignore
        }
      };

      this.ws?.addEventListener('message', handler);
      this.ws?.send(JSON.stringify(event));
    });
  }

  /**
   * Check for conflicts
   */
  private async checkConflict(event: SyncEvent): Promise<boolean> {
    // Check if target is currently being modified
    // This would typically query the server for current state
    try {
      const response = await fetch(`/api/sync/check-conflict?targetId=${event.targetId}`);
      if (response.ok) {
        const data = await response.json();
        return data.hasConflict || false;
      }
    } catch (error) {
      taskLogger.warn('[RealtimeSync] Conflict check failed:', error);
    }
    return false;
  }

  /**
   * Handle incoming sync message
   */
  private handleSyncMessage(data: unknown): void {
    if (typeof data === 'object' && data !== null && 'type' in data) {
      const message = data as { type: string; [key: string]: unknown };
      
      if (message.type === 'sync_conflict') {
        this.handleConflict(message as unknown as SyncConflict);
      } else if (message.type === 'sync_ack') {
        // Acknowledgment received
        taskLogger.info('[RealtimeSync] Sync acknowledged:', message);
      }
    }
  }

  /**
   * Handle sync conflict
   */
  private async handleConflict(conflict: SyncConflict): Promise<void> {
    if (this.conflictResolver) {
      const resolution = await this.conflictResolver(conflict);
      
      // Send resolution back
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({
          type: 'sync_resolution',
          conflictId: conflict.eventId,
          resolution,
        }));
      }
    } else {
      // Default: manual resolution required
      taskLogger.warn('[RealtimeSync] Conflict requires manual resolution:', conflict);
    }
  }

  /**
   * Set conflict resolver
   */
  setConflictResolver(
    resolver: (conflict: SyncConflict) => Promise<'merge' | 'overwrite' | 'manual'>
  ): void {
    this.conflictResolver = resolver;
  }

  /**
   * Set sync mode
   */
  setMode(mode: SyncMode): void {
    this.mode = mode;
  }

  /**
   * Disconnect
   */
  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

// Singleton instance
let syncManagerInstance: RealtimeSyncManager | null = null;

/**
 * Get or create sync manager instance
 */
export function getSyncManager(
  wsUrl?: string,
  mode?: SyncMode
): RealtimeSyncManager {
  if (!syncManagerInstance) {
    syncManagerInstance = new RealtimeSyncManager(
      wsUrl || 'ws://localhost:6201',
      mode || 'sequential'
    );
  }
  return syncManagerInstance;
}
