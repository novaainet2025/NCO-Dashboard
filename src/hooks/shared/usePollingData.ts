/**
 * usePollingData Hook
 *
 * Generic polling hook for fetching data at regular intervals.
 * Provides loading, error states, and manual refetch capability.
 */

import { useState, useEffect, useCallback, useRef } from 'react';

export interface UsePollingDataOptions {
  enabled?: boolean;
  onError?: (error: Error) => void;
  onSuccess?: (data: any) => void;
}

export interface UsePollingDataReturn<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * Hook for polling data at regular intervals
 *
 * @param fetchFn - Async function that fetches the data
 * @param interval - Polling interval in milliseconds
 * @param options - Additional options (enabled, callbacks)
 * @returns Object with data, loading state, error, and refetch function
 *
 * @example
 * ```typescript
 * const { data, loading, error, refetch } = usePollingData(
 *   async () => fetch('/api/status').then(r => r.json()),
 *   5000,
 *   {
 *     enabled: true,
 *     onError: (e) => // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] // [REMOVED] console.error('Poll failed:', e)
 *   }
 * );
 * ```
 */
export function usePollingData<T>(
  fetchFn: () => Promise<T>,
  interval: number,
  options: UsePollingDataOptions = {}
): UsePollingDataReturn<T> {
  const { enabled = true, onError, onSuccess } = options;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchFnRef = useRef(fetchFn);
  const onErrorRef = useRef(onError);
  const onSuccessRef = useRef(onSuccess);

  // Update refs when callbacks change
  useEffect(() => {
    fetchFnRef.current = fetchFn;
    onErrorRef.current = onError;
    onSuccessRef.current = onSuccess;
  }, [fetchFn, onError, onSuccess]);

  const refetch = useCallback(async () => {
    if (!enabled) return;

    try {
      setLoading(true);
      setError(null);
      const result = await fetchFnRef.current();
      setData(result);
      if (onSuccessRef.current) {
        onSuccessRef.current(result);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      if (onErrorRef.current) {
        onErrorRef.current(error);
      }
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  // Initial fetch
  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    refetch();
  }, [enabled, refetch]);

  // Polling interval
  useEffect(() => {
    if (!enabled) return;

    const intervalId = setInterval(() => {
      refetch();
    }, interval);

    return () => clearInterval(intervalId);
  }, [enabled, interval, refetch]);

  return {
    data,
    loading,
    error,
    refetch,
  };
}
