/**
 * useBatchFix Hook
 * 전체/병렬 수정 기능을 위한 React Hook
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getBatchFixEngine,
  type BatchFixSession,
  type BatchFixConfig,
  type BatchFixProgress,
  type BatchFixMode,
} from '@/lib/security/batch-fix-engine';
import type { VulnerabilityFinding } from '@/lib/security/types';

// =======================
// Main Hook
// =======================

export function useBatchFix() {
  const [session, setSession] = useState<BatchFixSession | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [history, setHistory] = useState<BatchFixSession[]>([]);

  const engine = useMemo(() => getBatchFixEngine(), []);

  // Subscribe to session updates
  useEffect(() => {
    const unsubscribe = engine.onUpdate((updatedSession) => {
      setSession({ ...updatedSession });
      setIsRunning(
        updatedSession.status === 'preparing' ||
        updatedSession.status === 'backing_up' ||
        updatedSession.status === 'running'
      );
    });

    // Load initial state
    setSession(engine.getCurrentSession());
    setHistory(engine.getSessionHistory());

    return unsubscribe;
  }, [engine]);

  // =======================
  // Actions
  // =======================

  /**
   * 전체 수정 시작 (순차)
   */
  const startSequentialFix = useCallback(
    async (findings: VulnerabilityFinding[], config?: Partial<BatchFixConfig>) => {
      const result = await engine.startBatchFix(findings, {
        ...config,
        mode: 'sequential',
      });
      setHistory(engine.getSessionHistory());
      return result;
    },
    [engine]
  );

  /**
   * 병렬 수정 시작
   */
  const startParallelFix = useCallback(
    async (
      findings: VulnerabilityFinding[],
      parallelLimit = 4,
      config?: Partial<BatchFixConfig>
    ) => {
      const result = await engine.startBatchFix(findings, {
        ...config,
        mode: 'parallel',
        parallelLimit,
      });
      setHistory(engine.getSessionHistory());
      return result;
    },
    [engine]
  );

  /**
   * 수정 세션 취소
   */
  const cancelFix = useCallback(() => {
    engine.cancelBatchFix();
  }, [engine]);

  /**
   * 이력 새로고침
   */
  const refreshHistory = useCallback(() => {
    setHistory(engine.getSessionHistory());
  }, [engine]);

  // =======================
  // Computed Values
  // =======================

  const progress: BatchFixProgress | null = session?.progress || null;

  const logs = session?.logs || [];

  const gitBackup = session?.gitBackup || null;

  const canStart = !isRunning;

  const statusText = useMemo(() => {
    if (!session) return '대기';
    switch (session.status) {
      case 'idle':
        return '대기';
      case 'preparing':
        return '준비 중...';
      case 'backing_up':
        return 'Git 백업 중...';
      case 'running':
        return `실행 중 (${session.progress.completed}/${session.progress.total})`;
      case 'completed':
        return '완료';
      case 'failed':
        return '실패';
      case 'cancelled':
        return '취소됨';
      default:
        return session.status;
    }
  }, [session]);

  return {
    // State
    session,
    isRunning,
    progress,
    logs,
    gitBackup,
    history,
    canStart,
    statusText,

    // Actions
    startSequentialFix,
    startParallelFix,
    cancelFix,
    refreshHistory,
  };
}

// =======================
// Simplified Hooks
// =======================

/**
 * 배치 수정 진행률만 필요한 경우
 */
export function useBatchFixProgress() {
  const { progress, isRunning, statusText } = useBatchFix();
  return { progress, isRunning, statusText };
}

/**
 * 배치 수정 이력만 필요한 경우
 */
export function useBatchFixHistory() {
  const { history, refreshHistory } = useBatchFix();
  return { history, refreshHistory };
}
