/**
 * Performance Optimization Hooks
 * Phase 7: Performance Optimization
 *
 * Provides:
 * - useDebounce - Debounced value updates
 * - useThrottle - Throttled callbacks
 * - useMemoizedCallback - Stable callback references
 * - useIntersectionObserver - Lazy loading support
 * - useRequestAnimationFrame - Smooth animations
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

// ============================================================================
// useDebounce - Debounced value updates
// ============================================================================

/**
 * Returns a debounced version of the value that only updates after
 * the specified delay has passed without changes.
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

// ============================================================================
// useThrottle - Throttled callbacks
// ============================================================================

/**
 * Returns a throttled version of the callback that only executes
 * at most once per specified interval.
 */
export function useThrottle<T extends (...args: unknown[]) => unknown>(
  callback: T,
  delay: number
): T {
  const lastRan = useRef<number>(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const throttled = useCallback(
    (...args: Parameters<T>) => {
      const now = Date.now();

      if (now - lastRan.current >= delay) {
        callback(...args);
        lastRan.current = now;
      } else {
        // Schedule for later if within throttle window
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => {
          callback(...args);
          lastRan.current = Date.now();
        }, delay - (now - lastRan.current));
      }
    },
    [callback, delay]
  ) as T;

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return throttled;
}

// ============================================================================
// useDebouncedCallback - Debounced callback
// ============================================================================

/**
 * Returns a debounced version of the callback that only executes
 * after the specified delay has passed without calls.
 */
export function useDebouncedCallback<T extends (...args: unknown[]) => unknown>(
  callback: T,
  delay: number
): T {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const debounced = useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        callback(...args);
      }, delay);
    },
    [callback, delay]
  ) as T;

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return debounced;
}

// ============================================================================
// useIntersectionObserver - Lazy loading support
// ============================================================================

interface UseIntersectionObserverOptions {
  /** Root element for intersection calculation */
  root?: Element | null;
  /** Margin around root element */
  rootMargin?: string;
  /** Visibility threshold (0-1) */
  threshold?: number | number[];
  /** Freeze intersection state after becoming visible */
  freezeOnceVisible?: boolean;
}

interface IntersectionResult {
  isIntersecting: boolean;
  entry?: IntersectionObserverEntry;
}

/**
 * Observes element intersection with viewport for lazy loading.
 */
export function useIntersectionObserver(
  elementRef: React.RefObject<Element>,
  options: UseIntersectionObserverOptions = {}
): IntersectionResult {
  const {
    root = null,
    rootMargin = '0px',
    threshold = 0,
    freezeOnceVisible = false,
  } = options;

  const [entry, setEntry] = useState<IntersectionObserverEntry>();
  const frozen = useRef(false);

  const updateEntry = useCallback(
    ([newEntry]: IntersectionObserverEntry[]) => {
      if (frozen.current) return;

      setEntry(newEntry);

      if (freezeOnceVisible && newEntry.isIntersecting) {
        frozen.current = true;
      }
    },
    [freezeOnceVisible]
  );

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(updateEntry, {
      root,
      rootMargin,
      threshold,
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [elementRef, root, rootMargin, threshold, updateEntry]);

  return {
    isIntersecting: entry?.isIntersecting ?? false,
    entry,
  };
}

// ============================================================================
// useRequestAnimationFrame - Smooth animations
// ============================================================================

/**
 * Schedules callback on animation frame for smooth updates.
 */
export function useRequestAnimationFrame(
  callback: (deltaTime: number) => void,
  enabled: boolean = true
): void {
  const requestRef = useRef<number | undefined>(undefined);
  const previousTimeRef = useRef<number | undefined>(undefined);

  const animate = useCallback(
    (time: number) => {
      if (previousTimeRef.current !== undefined) {
        const deltaTime = time - previousTimeRef.current;
        callback(deltaTime);
      }
      previousTimeRef.current = time;
      requestRef.current = requestAnimationFrame(animate);
    },
    [callback]
  );

  useEffect(() => {
    if (enabled) {
      requestRef.current = requestAnimationFrame(animate);
    }
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [enabled, animate]);
}

// ============================================================================
// useStableCallback - Stable callback reference
// ============================================================================

/**
 * Returns a stable callback reference that always calls the latest
 * version of the provided callback.
 */
export function useStableCallback<T extends (...args: unknown[]) => unknown>(
  callback: T
): T {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  return useCallback(
    ((...args) => callbackRef.current(...args)) as T,
    []
  );
}

// ============================================================================
// usePrevious - Previous value tracking
// ============================================================================

/**
 * Returns the previous value of a variable.
 */
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);

  useEffect(() => {
    ref.current = value;
  }, [value]);

  return ref.current;
}

// ============================================================================
// useDeepMemo - Deep comparison memoization
// ============================================================================

/**
 * Like useMemo but with deep equality check for dependencies.
 */
export function useDeepMemo<T>(factory: () => T, deps: unknown[]): T {
  const ref = useRef<{ deps: unknown[]; value: T } | undefined>(undefined);

  const areEqual = (a: unknown[], b: unknown[]): boolean => {
    if (a.length !== b.length) return false;
    return a.every((item, index) => {
      return JSON.stringify(item) === JSON.stringify(b[index]);
    });
  };

  if (!ref.current || !areEqual(deps, ref.current.deps)) {
    ref.current = { deps, value: factory() };
  }

  return ref.current.value;
}

// ============================================================================
// useLazyLoad - Lazy loading component/data
// ============================================================================

interface UseLazyLoadOptions {
  /** Delay before loading (ms) */
  delay?: number;
  /** Root margin for intersection */
  rootMargin?: string;
}

interface LazyLoadResult<T> {
  data: T | null;
  isLoading: boolean;
  hasLoaded: boolean;
  error: Error | null;
}

/**
 * Lazy loads data when element comes into view.
 */
export function useLazyLoad<T>(
  loader: () => Promise<T>,
  elementRef: React.RefObject<Element>,
  options: UseLazyLoadOptions = {}
): LazyLoadResult<T> {
  const { delay = 0, rootMargin = '100px' } = options;

  const [state, setState] = useState<LazyLoadResult<T>>({
    data: null,
    isLoading: false,
    hasLoaded: false,
    error: null,
  });

  const { isIntersecting } = useIntersectionObserver(elementRef, {
    rootMargin,
    freezeOnceVisible: true,
  });

  useEffect(() => {
    if (!isIntersecting || state.hasLoaded || state.isLoading) return;

    const load = async () => {
      setState((prev) => ({ ...prev, isLoading: true }));

      try {
        if (delay > 0) {
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
        const data = await loader();
        setState({ data, isLoading: false, hasLoaded: true, error: null });
      } catch (error) {
        setState({
          data: null,
          isLoading: false,
          hasLoaded: true,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
    };

    load();
  }, [isIntersecting, loader, delay, state.hasLoaded, state.isLoading]);

  return state;
}

// ============================================================================
// useRenderCount - Development debugging
// ============================================================================

/**
 * Counts component renders (development only).
 */
export function useRenderCount(componentName?: string): number {
  const countRef = useRef(0);
  countRef.current++;

  if (process.env.NODE_ENV === 'development' && componentName) {
    // [REMOVED] console.log(`[RenderCount] ${componentName}: ${countRef.current}`);
  }

  return countRef.current;
}

// ============================================================================
// Export all hooks
// ============================================================================

export default {
  useDebounce,
  useThrottle,
  useDebouncedCallback,
  useIntersectionObserver,
  useRequestAnimationFrame,
  useStableCallback,
  usePrevious,
  useDeepMemo,
  useLazyLoad,
  useRenderCount,
};
