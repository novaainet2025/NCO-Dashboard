/**
 * Component Performance Tracking Hook
 *
 * Tracks component render times and provides performance metrics
 * for monitoring component-level performance.
 *
 * IMPORTANT: This hook measures INITIAL RENDER time, not component lifecycle.
 * The measurement is taken from the start of the render phase to after
 * useLayoutEffect runs (which is the actual render completion).
 */

import { useEffect, useLayoutEffect, useRef } from 'react';
import { mark, measure } from '@/lib/performance/metrics';

interface PerformanceOptions {
  enabled?: boolean;
  threshold?: number; // Warn if render takes longer than this (ms)
  logToConsole?: boolean;
}

export interface RenderMetrics {
  componentName: string;
  renderCount: number;
  averageRenderTime: number;
  lastRenderTime: number;
  slowestRenderTime: number;
}

// Store for component metrics
const componentMetrics = new Map<string, RenderMetrics>();

// Track render start times (set during render phase, before hooks run)
const renderStartTimes = new Map<string, number>();

/**
 * Hook to track component render performance
 *
 * @param componentName - Name of the component being tracked
 * @param options - Performance tracking options
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   useComponentPerformance('MyComponent', { threshold: 16 });
 *   // ... component code
 * }
 * ```
 */
export function useComponentPerformance(
  componentName: string,
  options: PerformanceOptions = {}
) {
  const {
    enabled = import.meta.env.DEV,
    threshold = 16, // 60fps = ~16ms per frame
    logToConsole = import.meta.env.DEV,
  } = options;

  const renderCountRef = useRef(0);
  const hasReportedRef = useRef(false);

  // Record start time during render phase (this runs synchronously during render)
  if (enabled && !hasReportedRef.current) {
    const key = `${componentName}-${renderCountRef.current}`;
    if (!renderStartTimes.has(key)) {
      renderStartTimes.set(key, performance.now());
    }
  }

  // useLayoutEffect runs synchronously after DOM mutations but before paint
  // This is the actual "render complete" time
  useLayoutEffect(() => {
    if (!enabled) return;

    const key = `${componentName}-${renderCountRef.current}`;
    const startTime = renderStartTimes.get(key);

    if (startTime && !hasReportedRef.current) {
      const duration = performance.now() - startTime;
      renderStartTimes.delete(key);

      // Only report reasonable render times (< 5 seconds)
      // Anything longer is likely a measurement error
      if (duration > 0 && duration < 5000) {
        updateMetrics(componentName, duration);

        // Warn if render time exceeds threshold
        if (duration > threshold && logToConsole) {
          console.warn(
            `[Performance] ${componentName} render took ${duration.toFixed(2)}ms (threshold: ${threshold}ms)`
          );
        }
      }

      hasReportedRef.current = true;
    }
  });

  // Reset for next render cycle
  useEffect(() => {
    // This runs after paint, prepare for next render
    return () => {
      hasReportedRef.current = false;
      renderCountRef.current++;
    };
  });
}

function updateMetrics(componentName: string, renderTime: number) {
  const existing = componentMetrics.get(componentName);

  if (existing) {
    const totalTime = existing.averageRenderTime * existing.renderCount + renderTime;
    const newCount = existing.renderCount + 1;

    componentMetrics.set(componentName, {
      componentName,
      renderCount: newCount,
      averageRenderTime: totalTime / newCount,
      lastRenderTime: renderTime,
      slowestRenderTime: Math.max(existing.slowestRenderTime, renderTime),
    });
  } else {
    componentMetrics.set(componentName, {
      componentName,
      renderCount: 1,
      averageRenderTime: renderTime,
      lastRenderTime: renderTime,
      slowestRenderTime: renderTime,
    });
  }
}

/**
 * Get performance metrics for a specific component
 */
export function getComponentMetrics(componentName: string): RenderMetrics | null {
  return componentMetrics.get(componentName) || null;
}

/**
 * Get all component performance metrics
 */
export function getAllComponentMetrics(): RenderMetrics[] {
  return Array.from(componentMetrics.values());
}

/**
 * Clear all component metrics
 */
export function clearComponentMetrics() {
  componentMetrics.clear();
}

/**
 * Get slowest rendering components
 */
export function getSlowestComponents(limit = 10): RenderMetrics[] {
  return Array.from(componentMetrics.values())
    .sort((a, b) => b.averageRenderTime - a.averageRenderTime)
    .slice(0, limit);
}

/**
 * Export metrics for analysis
 */
export function exportComponentMetrics() {
  const metrics = getAllComponentMetrics();
  const summary = {
    timestamp: new Date().toISOString(),
    totalComponents: metrics.length,
    totalRenders: metrics.reduce((sum, m) => sum + m.renderCount, 0),
    averageRenderTime: metrics.reduce((sum, m) => sum + m.averageRenderTime, 0) / metrics.length,
    slowestComponents: getSlowestComponents(5),
    components: metrics,
  };

  return summary;
}
