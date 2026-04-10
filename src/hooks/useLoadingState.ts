/**
import { Map } from 'lucide-react';

 * Loading State Hook
 *
 * 표준화된 로딩 상태 관리
 * @module useLoadingState
 */

import { useState, useCallback, useRef, useMemo } from 'react';

// ============================================================================
// Types
// ============================================================================

export type LoadingStatus = 'idle' | 'loading' | 'success' | 'error';

export interface LoadingState<TError = Error> {
  status: LoadingStatus;
  isIdle: boolean;
  isLoading: boolean;
  isSuccess: boolean;
  isError: boolean;
  error: TError | null;
  /** 로딩 시작 시간 (ms) */
  startTime: number | null;
  /** 로딩 소요 시간 (ms) */
  duration: number | null;
}

export interface UseLoadingStateOptions {
  /** 초기 상태 */
  initialStatus?: LoadingStatus;
  /** 최소 로딩 시간 (ms) - UX를 위해 최소 시간 보장 */
  minLoadingTime?: number;
  /** 자동 리셋 시간 (ms) - success/error 후 idle로 복귀 */
  autoResetDelay?: number;
  /** 에러 시 자동 리셋 여부 */
  autoResetOnError?: boolean;
}

export interface UseLoadingStateReturn<TError = Error> extends LoadingState<TError> {
  /** 로딩 시작 */
  start: () => void;
  /** 성공으로 완료 */
  success: () => void;
  /** 에러로 완료 */
  fail: (error: TError) => void;
  /** idle로 리셋 */
  reset: () => void;
  /** 비동기 함수 래핑 실행 */
  execute: <T>(fn: () => Promise<T>) => Promise<T | null>;
}

// ============================================================================
// Hook
// ============================================================================

export function useLoadingState<TError = Error>(
  options: UseLoadingStateOptions = {}
): UseLoadingStateReturn<TError> {
  const {
    initialStatus = 'idle',
    minLoadingTime = 0,
    autoResetDelay,
    autoResetOnError = false,
  } = options;

  const [status, setStatus] = useState<LoadingStatus>(initialStatus);
  const [error, setError] = useState<TError | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);

  const autoResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const minLoadingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup timers
  const clearTimers = useCallback(() => {
    if (autoResetTimerRef.current) {
      clearTimeout(autoResetTimerRef.current);
      autoResetTimerRef.current = null;
    }
    if (minLoadingTimerRef.current) {
      clearTimeout(minLoadingTimerRef.current);
      minLoadingTimerRef.current = null;
    }
  }, []);

  // Schedule auto reset
  const scheduleAutoReset = useCallback(() => {
    if (autoResetDelay && autoResetDelay > 0) {
      clearTimers();
      autoResetTimerRef.current = setTimeout(() => {
        setStatus('idle');
        setError(null);
        setDuration(null);
      }, autoResetDelay);
    }
  }, [autoResetDelay, clearTimers]);

  const start = useCallback(() => {
    clearTimers();
    setStatus('loading');
    setError(null);
    setStartTime(Date.now());
    setDuration(null);
  }, [clearTimers]);

  const success = useCallback(() => {
    const endTime = Date.now();
    const elapsed = startTime ? endTime - startTime : 0;

    const complete = () => {
      setStatus('success');
      setDuration(elapsed);
      scheduleAutoReset();
    };

    // Ensure minimum loading time
    if (minLoadingTime > 0 && elapsed < minLoadingTime) {
      minLoadingTimerRef.current = setTimeout(complete, minLoadingTime - elapsed);
    } else {
      complete();
    }
  }, [startTime, minLoadingTime, scheduleAutoReset]);

  const fail = useCallback((err: TError) => {
    const endTime = Date.now();
    const elapsed = startTime ? endTime - startTime : 0;

    const complete = () => {
      setStatus('error');
      setError(err);
      setDuration(elapsed);
      if (autoResetOnError) {
        scheduleAutoReset();
      }
    };

    // Ensure minimum loading time even for errors
    if (minLoadingTime > 0 && elapsed < minLoadingTime) {
      minLoadingTimerRef.current = setTimeout(complete, minLoadingTime - elapsed);
    } else {
      complete();
    }
  }, [startTime, minLoadingTime, autoResetOnError, scheduleAutoReset]);

  const reset = useCallback(() => {
    clearTimers();
    setStatus('idle');
    setError(null);
    setStartTime(null);
    setDuration(null);
  }, [clearTimers]);

  const execute = useCallback(async <T>(fn: () => Promise<T>): Promise<T | null> => {
    start();
    try {
      const result = await fn();
      success();
      return result;
    } catch (err) {
      fail(err as TError);
      return null;
    }
  }, [start, success, fail]);

  // Computed states
  const state = useMemo<LoadingState<TError>>(() => ({
    status,
    isIdle: status === 'idle',
    isLoading: status === 'loading',
    isSuccess: status === 'success',
    isError: status === 'error',
    error,
    startTime,
    duration,
  }), [status, error, startTime, duration]);

  return {
    ...state,
    start,
    success,
    fail,
    reset,
    execute,
  };
}

// ============================================================================
// Multi-Loading State (for parallel operations)
// ============================================================================

export interface MultiLoadingState<TKey extends string = string> {
  /** 전체 로딩 중 여부 */
  isAnyLoading: boolean;
  /** 전체 완료 여부 */
  isAllComplete: boolean;
  /** 개별 상태 조회 */
  getState: (key: TKey) => LoadingStatus;
  /** 특정 키 로딩 중 여부 */
  isLoading: (key: TKey) => boolean;
  /** 로딩 시작 */
  start: (key: TKey) => void;
  /** 성공으로 완료 */
  success: (key: TKey) => void;
  /** 에러로 완료 */
  fail: (key: TKey, error: Error) => void;
  /** 특정 키 리셋 */
  reset: (key: TKey) => void;
  /** 전체 리셋 */
  resetAll: () => void;
  /** 현재 상태 맵 */
  states: Map<TKey, LoadingStatus>;
  /** 에러 맵 */
  errors: Map<TKey, Error>;
}

export function useMultiLoadingState<TKey extends string = string>(): MultiLoadingState<TKey> {
  const [states, setStates] = useState<Map<TKey, LoadingStatus>>(new Map());
  const [errors, setErrors] = useState<Map<TKey, Error>>(new Map());

  const getState = useCallback((key: TKey): LoadingStatus => {
    return states.get(key) || 'idle';
  }, [states]);

  const isLoading = useCallback((key: TKey): boolean => {
    return states.get(key) === 'loading';
  }, [states]);

  const start = useCallback((key: TKey) => {
    setStates(prev => new Map(prev).set(key, 'loading'));
    setErrors(prev => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const success = useCallback((key: TKey) => {
    setStates(prev => new Map(prev).set(key, 'success'));
  }, []);

  const fail = useCallback((key: TKey, error: Error) => {
    setStates(prev => new Map(prev).set(key, 'error'));
    setErrors(prev => new Map(prev).set(key, error));
  }, []);

  const reset = useCallback((key: TKey) => {
    setStates(prev => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
    setErrors(prev => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const resetAll = useCallback(() => {
    setStates(new Map());
    setErrors(new Map());
  }, []);

  const isAnyLoading = useMemo(() => {
    return Array.from(states.values()).some(s => s === 'loading');
  }, [states]);

  const isAllComplete = useMemo(() => {
    if (states.size === 0) return false;
    return Array.from(states.values()).every(s => s === 'success' || s === 'error');
  }, [states]);

  return {
    isAnyLoading,
    isAllComplete,
    getState,
    isLoading,
    start,
    success,
    fail,
    reset,
    resetAll,
    states,
    errors,
  };
}

// ============================================================================
// Loading State Provider Pattern
// ============================================================================

export interface LoadingContextValue {
  /** 글로벌 로딩 상태 */
  globalLoading: boolean;
  /** 글로벌 로딩 시작 */
  startGlobalLoading: () => void;
  /** 글로벌 로딩 종료 */
  endGlobalLoading: () => void;
  /** 로딩 카운터 (여러 요청 동시 처리) */
  loadingCount: number;
}

// ============================================================================
// Export
// ============================================================================

export default useLoadingState;
