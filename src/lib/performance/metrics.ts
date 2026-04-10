/**
import { Check, Layout, Send } from 'lucide-react';

 * Performance Metrics Collection
 * TASK-P6-004: Performance Optimization
 *
 * Collects Core Web Vitals and custom performance metrics:
 * - FCP (First Contentful Paint): < 1.5s
 * - LCP (Largest Contentful Paint): < 2.5s
 * - CLS (Cumulative Layout Shift): < 0.1
 * - FID (First Input Delay): < 100ms
 * - TTFB (Time to First Byte): < 600ms
 * - TTI (Time to Interactive): < 3.5s
 * 
 * Enhanced with API request tracking and correlation IDs for observability.
 */

export interface PerformanceMetric {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  timestamp: number;
  correlationId?: string;
}

export interface APIPerformanceMetric {
  endpoint: string;
  method: string;
  duration: number;
  status: number;
  timestamp: number;
  correlationId?: string;
  error?: string;
}

export interface WebVitals {
  FCP?: PerformanceMetric;
  LCP?: PerformanceMetric;
  CLS?: PerformanceMetric;
  FID?: PerformanceMetric;
  TTFB?: PerformanceMetric;
  TTI?: PerformanceMetric;
}

// Thresholds based on Core Web Vitals recommendations
const THRESHOLDS = {
  FCP: { good: 1500, poor: 3000 },
  LCP: { good: 2500, poor: 4000 },
  CLS: { good: 0.1, poor: 0.25 },
  FID: { good: 100, poor: 300 },
  TTFB: { good: 600, poor: 1500 },
  TTI: { good: 3500, poor: 7000 },
};

type MetricName = keyof typeof THRESHOLDS;

function getRating(name: MetricName, value: number): 'good' | 'needs-improvement' | 'poor' {
  const threshold = THRESHOLDS[name];
  if (value <= threshold.good) return 'good';
  if (value <= threshold.poor) return 'needs-improvement';
  return 'poor';
}

/**
 * Performance observer for collecting metrics
 */
class PerformanceMonitor {
  private metrics: WebVitals = {};
  private observers: PerformanceObserver[] = [];
  private reportCallback?: (metrics: WebVitals) => void;

  constructor() {
    this.initObservers();
  }

  private initObservers() {
    // Observe paint timing (FCP)
    if ('PerformanceObserver' in window) {
      try {
        const paintObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.name === 'first-contentful-paint') {
              this.recordMetric('FCP', entry.startTime);
            }
          }
        });
        paintObserver.observe({ entryTypes: ['paint'] });
        this.observers.push(paintObserver);
      } catch (e) {
        // [REMOVED] console.warn('Paint observer not supported:', e);
      }

      // Observe Largest Contentful Paint (LCP)
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as any;
          if (lastEntry) {
            this.recordMetric('LCP', lastEntry.renderTime || lastEntry.loadTime);
          }
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
        this.observers.push(lcpObserver);
      } catch (e) {
        // [REMOVED] console.warn('LCP observer not supported:', e);
      }

      // Observe Cumulative Layout Shift (CLS)
      try {
        let clsValue = 0;
        const clsObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as any[]) {
            if (!entry.hadRecentInput) {
              clsValue += entry.value;
              this.recordMetric('CLS', clsValue);
            }
          }
        });
        clsObserver.observe({ entryTypes: ['layout-shift'] });
        this.observers.push(clsObserver);
      } catch (e) {
        // [REMOVED] console.warn('CLS observer not supported:', e);
      }

      // Observe First Input Delay (FID)
      try {
        const fidObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as any[]) {
            if (entry.name === 'first-input') {
              this.recordMetric('FID', entry.processingStart - entry.startTime);
            }
          }
        });
        fidObserver.observe({ entryTypes: ['first-input'] });
        this.observers.push(fidObserver);
      } catch (e) {
        // [REMOVED] console.warn('FID observer not supported:', e);
      }

      // Observe Navigation Timing (TTFB, TTI)
      try {
        const navigationObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const navEntry = entry as PerformanceNavigationTiming;
            // TTFB
            const ttfb = navEntry.responseStart - navEntry.requestStart;
            this.recordMetric('TTFB', ttfb);

            // TTI (approximation using domInteractive)
            const tti = navEntry.domInteractive - navEntry.fetchStart;
            this.recordMetric('TTI', tti);
          }
        });
        navigationObserver.observe({ entryTypes: ['navigation'] });
        this.observers.push(navigationObserver);
      } catch (e) {
        // [REMOVED] console.warn('Navigation observer not supported:', e);
      }
    }
  }

  private recordMetric(name: MetricName, value: number) {
    const metric: PerformanceMetric = {
      name,
      value,
      rating: getRating(name, value),
      timestamp: Date.now(),
    };

    this.metrics[name] = metric;

    // Trigger callback if registered
    if (this.reportCallback) {
      this.reportCallback(this.metrics);
    }
  }

  /**
   * Get all collected metrics
   */
  getMetrics(): WebVitals {
    return { ...this.metrics };
  }

  /**
   * Register a callback for real-time metric updates
   */
  onMetricUpdate(callback: (metrics: WebVitals) => void) {
    this.reportCallback = callback;
  }

  /**
   * Get a summary of all metrics
   */
  getSummary() {
    const metrics = this.getMetrics();
    const summary = {
      timestamp: new Date().toISOString(),
      metrics: {} as Record<string, { value: string; rating: string }>,
      overallRating: 'good' as 'good' | 'needs-improvement' | 'poor',
    };

    let poorCount = 0;
    let needsImprovementCount = 0;

    Object.entries(metrics).forEach(([key, metric]) => {
      if (metric) {
        summary.metrics[key] = {
          value: this.formatValue(key as MetricName, metric.value),
          rating: metric.rating,
        };

        if (metric.rating === 'poor') poorCount++;
        else if (metric.rating === 'needs-improvement') needsImprovementCount++;
      }
    });

    // Determine overall rating
    if (poorCount > 0) {
      summary.overallRating = 'poor';
    } else if (needsImprovementCount > 0) {
      summary.overallRating = 'needs-improvement';
    }

    return summary;
  }

  private formatValue(name: MetricName, value: number): string {
    if (name === 'CLS') {
      return value.toFixed(3);
    }
    return `${Math.round(value)}ms`;
  }

  /**
   * Send metrics to analytics endpoint
   */
  async sendToAnalytics(endpoint?: string) {
    const summary = this.getSummary();

    if (endpoint) {
      try {
        const { getCorrelationId, getCorrelationIdHeader } = await import('../observability/correlation-id');
        await fetch(endpoint, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            [getCorrelationIdHeader()]: getCorrelationId(),
          },
          body: JSON.stringify(summary),
        });
      } catch (error) {
        // [REMOVED] console.error('Failed to send metrics to analytics:', error);
      }
    }

    // Also log to console in development
    if (import.meta.env.DEV) {
      console.group('Performance Metrics');
      console.table(summary.metrics);
      // [REMOVED] console.log('Overall Rating:', summary.overallRating);
      console.groupEnd();
    }
  }

  /**
   * Log metrics to console
   */
  logMetrics() {
    const summary = this.getSummary();
    console.group('Core Web Vitals');
    console.table(summary.metrics);
    // [REMOVED] console.log('Overall Rating:', summary.overallRating);
    console.groupEnd();
  }

  /**
   * Clean up observers
   */
  disconnect() {
    this.observers.forEach(observer => observer.disconnect());
    this.observers = [];
  }
}

// Singleton instance
let performanceMonitor: PerformanceMonitor | null = null;

/**
 * Initialize performance monitoring
 */
export function initPerformanceMonitoring(options?: {
  analyticsEndpoint?: string;
  onMetricUpdate?: (metrics: WebVitals) => void;
}) {
  if (typeof window === 'undefined') return null;

  if (!performanceMonitor) {
    performanceMonitor = new PerformanceMonitor();

    if (options?.onMetricUpdate) {
      performanceMonitor.onMetricUpdate(options.onMetricUpdate);
    }

    // Send metrics when page is hidden (user navigates away)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        performanceMonitor?.sendToAnalytics(options?.analyticsEndpoint);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Send metrics before page unload
    window.addEventListener('beforeunload', () => {
      performanceMonitor?.sendToAnalytics(options?.analyticsEndpoint);
    });
  }

  return performanceMonitor;
}

/**
 * Get the current performance monitor instance
 */
export function getPerformanceMonitor() {
  return performanceMonitor;
}

/**
 * Custom performance mark
 */
export function mark(name: string) {
  if ('performance' in window && 'mark' in performance) {
    performance.mark(name);
  }
}

/**
 * Measure time between two marks
 */
export function measure(name: string, startMark: string, endMark?: string) {
  if ('performance' in window && 'measure' in performance) {
    try {
      if (endMark) {
        performance.measure(name, startMark, endMark);
      } else {
        performance.measure(name, startMark);
      }
      const measures = performance.getEntriesByName(name, 'measure');
      if (measures.length > 0) {
        return measures[measures.length - 1].duration;
      }
    } catch (error) {
      // [REMOVED] console.warn(`Failed to measure ${name}:`, error);
    }
  }
  return 0;
}

/**
 * Get resource timing information
 */
export function getResourceTiming() {
  if ('performance' in window && 'getEntriesByType' in performance) {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    return resources.map(resource => ({
      name: resource.name,
      type: resource.initiatorType,
      duration: resource.duration,
      size: (resource as any).transferSize || 0,
    }));
  }
  return [];
}

/**
 * Get memory usage (Chrome only)
 */
export function getMemoryUsage() {
  const performance = window.performance as any;
  if (performance?.memory) {
    return {
      usedJSHeapSize: performance.memory.usedJSHeapSize,
      totalJSHeapSize: performance.memory.totalJSHeapSize,
      jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
    };
  }
  return null;
}

/**
 * Check if performance API is supported
 */
export function isPerformanceSupported() {
  return (
    typeof window !== 'undefined' &&
    'performance' in window &&
    'PerformanceObserver' in window
  );
}
