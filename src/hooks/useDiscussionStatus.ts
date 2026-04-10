/**
import { Map } from 'lucide-react';

 * useDiscussionStatus Hook
 *
 * Real-time discussion status tracking via WebSocket
 * Provides progress updates for ongoing AI discussions
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { ncoWebSocket, WebSocketEvent } from '@/lib/nco-websocket';

export interface ProviderProgress {
  ai: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  taskId?: string;
  executionTime?: number;
  responsePreview?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface DiscussionProgress {
  discussionId: string;
  sessionId?: string;
  topic?: string;
  status: 'idle' | 'started' | 'in_progress' | 'completed' | 'failed';
  currentRound: number;
  totalRounds: number;
  providers: string[];
  providerProgress: Map<string, ProviderProgress>;
  roundProgress: {
    round: number;
    successCount: number;
    failedCount: number;
    completed: boolean;
  }[];
  totalResponses: number;
  successfulResponses: number;
  startedAt?: number;
  completedAt?: number;
  lastUpdated: number;
}

const initialProgress: DiscussionProgress = {
  discussionId: '',
  status: 'idle',
  currentRound: 0,
  totalRounds: 0,
  providers: [],
  providerProgress: new Map(),
  roundProgress: [],
  totalResponses: 0,
  successfulResponses: 0,
  lastUpdated: 0,
};

export function useDiscussionStatus(discussionId?: string) {
  const [progress, setProgress] = useState<DiscussionProgress>(initialProgress);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track all discussions if no specific ID provided
  const [allDiscussions, setAllDiscussions] = useState<Map<string, DiscussionProgress>>(new Map());

  // Ref to track current discussion ID
  const currentDiscussionRef = useRef<string | undefined>(discussionId);

  useEffect(() => {
    currentDiscussionRef.current = discussionId;
  }, [discussionId]);

  const handleDiscussionEvent = useCallback((event: WebSocketEvent) => {
    const eventDiscussionId = event.discussionId;
    if (!eventDiscussionId) return;

    // If we're tracking a specific discussion and this isn't it, ignore
    if (currentDiscussionRef.current && currentDiscussionRef.current !== eventDiscussionId) {
      return;
    }

    setProgress((prev) => {
      const updated = { ...prev };
      updated.discussionId = eventDiscussionId;
      updated.sessionId = event.sessionId || prev.sessionId;
      updated.lastUpdated = Date.now();

      switch (event.type) {
        case 'discussion:started':
          updated.status = 'started';
          updated.topic = event.topic;
          updated.providers = event.providers || [];
          updated.totalRounds = event.totalRounds || 0;
          updated.currentRound = 0;
          updated.startedAt = event.timestamp;
          updated.providerProgress = new Map(
            (event.providers || []).map((ai) => [
              ai,
              { ai, status: 'pending' as const },
            ])
          );
          updated.roundProgress = [];
          break;

        case 'discussion:round_started':
          updated.status = 'in_progress';
          updated.currentRound = event.currentRound || 0;
          // Reset provider statuses for new round
          updated.providerProgress = new Map(
            updated.providers.map((ai) => [
              ai,
              { ai, status: 'pending' as const },
            ])
          );
          break;

        case 'discussion:provider_started':
          if (event.ai) {
            const providerStatus = updated.providerProgress.get(event.ai as string) || {
              ai: event.ai as string,
              status: 'pending' as const,
            };
            updated.providerProgress.set(event.ai as string, {
              ...providerStatus,
              status: 'processing',
              taskId: event.taskId,
              startedAt: event.timestamp,
            });
          }
          break;

        case 'discussion:provider_completed':
          if (event.ai) {
            const providerStatus = updated.providerProgress.get(event.ai as string) || {
              ai: event.ai as string,
              status: 'pending' as const,
            };
            updated.providerProgress.set(event.ai as string, {
              ...providerStatus,
              status: 'completed',
              executionTime: event.executionTime,
              responsePreview: event.responsePreview,
              completedAt: event.timestamp,
            });
          }
          break;

        case 'discussion:provider_failed':
          if (event.ai) {
            const providerStatus = updated.providerProgress.get(event.ai as string) || {
              ai: event.ai as string,
              status: 'pending' as const,
            };
            updated.providerProgress.set(event.ai as string, {
              ...providerStatus,
              status: 'failed',
              error: event.error,
              completedAt: event.timestamp,
            });
          }
          break;

        case 'discussion:round_completed':
          updated.roundProgress.push({
            round: event.currentRound || updated.currentRound,
            successCount: event.successCount || 0,
            failedCount: event.failedCount || 0,
            completed: true,
          });
          updated.totalResponses = event.totalResponses || 0;
          break;

        case 'discussion:completed':
          updated.status = 'completed';
          updated.totalResponses = event.totalResponses || 0;
          updated.successfulResponses = event.successfulResponses || 0;
          updated.completedAt = event.timestamp;
          break;
      }

      return updated;
    });

    // Also update allDiscussions map
    setAllDiscussions((prev) => {
      const updated = new Map(prev);
      const existing = updated.get(eventDiscussionId) || { ...initialProgress };
      // Apply the same updates...
      updated.set(eventDiscussionId, { ...existing, lastUpdated: Date.now() });
      return updated;
    });
  }, []);

  // Subscribe to WebSocket events
  useEffect(() => {
    const eventTypes: Array<WebSocketEvent['type']> = [
      'discussion:started',
      'discussion:round_started',
      'discussion:provider_started',
      'discussion:provider_completed',
      'discussion:provider_failed',
      'discussion:round_completed',
      'discussion:completed',
    ];

    const unsubscribes = eventTypes.map((eventType) =>
      ncoWebSocket.on(eventType, handleDiscussionEvent)
    );

    // Connection status
    const unsubConnect = ncoWebSocket.on('connected', () => setIsConnected(true));
    const unsubDisconnect = ncoWebSocket.on('disconnected', () => setIsConnected(false));
    const unsubError = ncoWebSocket.on('error', (e) => setError(e.error || 'Connection error'));

    // Connect if not already
    if (!ncoWebSocket.isConnected()) {
      ncoWebSocket.connect();
    } else {
      setIsConnected(true);
    }

    return () => {
      unsubscribes.forEach((unsub) => unsub());
      unsubConnect();
      unsubDisconnect();
      unsubError();
    };
  }, [handleDiscussionEvent]);

  // Reset progress
  const resetProgress = useCallback(() => {
    setProgress(initialProgress);
    setError(null);
  }, []);

  // Calculate progress percentage
  const getProgressPercentage = useCallback(() => {
    if (progress.status === 'idle') return 0;
    if (progress.status === 'completed') return 100;

    const roundProgress = (progress.currentRound - 1) / progress.totalRounds;
    const providersDone = Array.from(progress.providerProgress.values())
      .filter((p) => p.status === 'completed' || p.status === 'failed').length;
    const providersTotal = progress.providers.length || 1;
    const currentRoundProgress = providersDone / providersTotal / progress.totalRounds;

    return Math.round((roundProgress + currentRoundProgress) * 100);
  }, [progress]);

  // Get elapsed time
  const getElapsedTime = useCallback(() => {
    if (!progress.startedAt) return 0;
    const endTime = progress.completedAt || Date.now();
    return endTime - progress.startedAt;
  }, [progress]);

  return {
    progress,
    isConnected,
    error,
    allDiscussions,
    resetProgress,
    getProgressPercentage,
    getElapsedTime,
    // Convenience getters
    isIdle: progress.status === 'idle',
    isStarted: progress.status === 'started',
    isInProgress: progress.status === 'in_progress',
    isCompleted: progress.status === 'completed',
    isFailed: progress.status === 'failed',
    currentRound: progress.currentRound,
    totalRounds: progress.totalRounds,
    providerStatuses: Array.from(progress.providerProgress.values()),
  };
}

export default useDiscussionStatus;
