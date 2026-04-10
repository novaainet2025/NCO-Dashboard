/**
import { Import } from 'lucide-react';

 * Debounce Utility for Real-time Updates
 *
 * Provides debouncing for high-frequency WebSocket/polling updates
 * to reduce unnecessary re-renders.
 *
 * @module lib/optimization/debounce
 */

import { useCallback, useEffect, useRef } from 'react';

/**
 * Debounce a callback function
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  waitMs: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return function debounced(...args: Parameters<T>) {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      func(...args);
      timeoutId = null;
    }, waitMs);
  };
}

/**
 * Throttle a callback function (limit execution frequency)
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limitMs: number
): (...args: Parameters<T>) => void {
  let lastRun = 0;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  return function throttled(...args: Parameters<T>) {
    const now = Date.now();

    if (now - lastRun >= limitMs) {
      lastRun = now;
      func(...args);
    } else {
      // Schedule execution after remaining time
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      const remaining = limitMs - (now - lastRun);
      timeoutId = setTimeout(() => {
        lastRun = Date.now();
        func(...args);
        timeoutId = null;
      }, remaining);
    }
  };
}

/**
 * React hook for debounced callback
 */
export function useDebounce<T extends (...args: any[]) => any>(
  callback: T,
  delayMs: number
): (...args: Parameters<T>) => void {
  const callbackRef = useRef(callback);

  // Update ref when callback changes
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  return useCallback(
    debounce((...args: Parameters<T>) => {
      callbackRef.current(...args);
    }, delayMs),
    [delayMs]
  );
}

/**
 * React hook for throttled callback
 */
export function useThrottle<T extends (...args: any[]) => any>(
  callback: T,
  limitMs: number
): (...args: Parameters<T>) => void {
  const callbackRef = useRef(callback);

  // Update ref when callback changes
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  return useCallback(
    throttle((...args: Parameters<T>) => {
      callbackRef.current(...args);
    }, limitMs),
    [limitMs]
  );
}

/**
 * Debounced value hook - useful for search inputs
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = React.useState(value);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timeoutId);
  }, [value, delayMs]);

  return debouncedValue;
}

// Import React for useDebouncedValue
import React from 'react';
