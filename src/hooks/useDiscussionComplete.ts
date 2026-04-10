/**
 * useDiscussionComplete Hook
 *
 * Discussion 완료 이벤트를 감지하고 Plan 생성 모달을 표시
 */

import { useState, useEffect, useCallback } from 'react';
import { eventBus } from '@/lib/workflow/event-bus';
import type { AIProvider } from '@/types/ai-provider';

import { logger } from '@/lib/logger';
export interface DiscussionCompleteData {
  sessionId: string;
  topic: string;
  participants: AIProvider[];
  conclusions: string[];
  suggestedPlan?: {
    title: string;
    phases: string[];
    tasks: string[];
  };
}

interface UseDiscussionCompleteReturn {
  completedDiscussion: DiscussionCompleteData | null;
  showCreatePlanModal: boolean;
  openCreatePlanModal: () => void;
  closeCreatePlanModal: () => void;
  clearCompletedDiscussion: () => void;
}

/**
 * Hook to detect discussion completion and manage Plan creation modal
 */
export function useDiscussionComplete(): UseDiscussionCompleteReturn {
  const [completedDiscussion, setCompletedDiscussion] = useState<DiscussionCompleteData | null>(null);
  const [showCreatePlanModal, setShowCreatePlanModal] = useState(false);

  // Listen for DISCUSSION_COMPLETED events
  useEffect(() => {
    const unsubscribe = eventBus.on('DISCUSSION_COMPLETED', (event) => {
      const payload = event.payload as DiscussionCompleteData;
      logger.info('[useDiscussionComplete] Discussion completed:', payload.sessionId);

      setCompletedDiscussion(payload);

      // Auto-show modal after a short delay
      setTimeout(() => {
        setShowCreatePlanModal(true);
      }, 500);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Also listen for localStorage events for cross-tab sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'nco_discussion_completed' && e.newValue) {
        try {
          const data = JSON.parse(e.newValue) as DiscussionCompleteData;
          setCompletedDiscussion(data);
          setShowCreatePlanModal(true);
        } catch (error) {
          logger.error('[useDiscussionComplete] Failed to parse storage event:', error);
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const openCreatePlanModal = useCallback(() => {
    if (completedDiscussion) {
      setShowCreatePlanModal(true);
    }
  }, [completedDiscussion]);

  const closeCreatePlanModal = useCallback(() => {
    setShowCreatePlanModal(false);
  }, []);

  const clearCompletedDiscussion = useCallback(() => {
    setCompletedDiscussion(null);
    setShowCreatePlanModal(false);

    // Clear localStorage marker
    localStorage.removeItem('nco_discussion_completed');
  }, []);

  return {
    completedDiscussion,
    showCreatePlanModal,
    openCreatePlanModal,
    closeCreatePlanModal,
    clearCompletedDiscussion,
  };
}

/**
 * Emit discussion completed event (call from Discussion components)
 */
export async function emitDiscussionCompleted(data: DiscussionCompleteData): Promise<void> {
  // Emit via event bus
  await eventBus.emit('DISCUSSION_COMPLETED', data, {
    sessionId: data.sessionId,
    workspaceId: 'NCO-Dashboard',
  });

  // Also store in localStorage for cross-tab sync
  localStorage.setItem('nco_discussion_completed', JSON.stringify(data));
}

export default useDiscussionComplete;
