/**
import { Check, Component, Download, Group } from 'lucide-react';

 * Performance Summary Utilities
 *
 * Generate comprehensive performance reports for the NCO Dashboard
 */

import { getPerformanceMonitor, getMemoryUsage, getResourceTiming } from './metrics';
import { getAllComponentMetrics, getSlowestComponents, exportComponentMetrics } from '@/hooks/useComponentPerformance';

export interface PerformanceSummary {
  timestamp: string;
  webVitals: {
    LCP?: number;
    FID?: number;
    CLS?: number;
    FCP?: number;
    TTFB?: number;
    TTI?: number;
    overallRating: 'good' | 'needs-improvement' | 'poor';
  };
  components: {
    totalTracked: number;
    totalRenders: number;
    averageRenderTime: number;
    slowest: Array<{
      name: string;
      avgTime: number;
      renderCount: number;
    }>;
  };
  api: {
    totalRequests: number;
    averageResponseTime: number;
    slowestEndpoints: Array<{
      endpoint: string;
      avgTime: number;
      requestCount: number;
    }>;
    errorRate: number;
  };
  resources: {
    totalResources: number;
    totalSize: number;
    slowestResources: Array<{
      name: string;
      duration: number;
      size: number;
    }>;
  };
  memory?: {
    usedMB: number;
    totalMB: number;
    limitMB: number;
    usagePercent: number;
  };
}

/**
 * Generate a comprehensive performance summary
 */
export function generatePerformanceSummary(): PerformanceSummary {
  const monitor = getPerformanceMonitor();
  const webVitals = monitor?.getMetrics() || {};
  const componentMetrics = getAllComponentMetrics();
  const memoryUsage = getMemoryUsage();
  const resources = getResourceTiming();

  // Calculate Web Vitals overall rating
  let poorCount = 0;
  let needsImprovementCount = 0;

  Object.values(webVitals).forEach((metric) => {
    if (metric?.rating === 'poor') poorCount++;
    else if (metric?.rating === 'needs-improvement') needsImprovementCount++;
  });

  const overallRating: 'good' | 'needs-improvement' | 'poor' =
    poorCount > 0 ? 'poor' : needsImprovementCount > 0 ? 'needs-improvement' : 'good';

  // Component metrics
  const totalRenders = componentMetrics.reduce((sum, m) => sum + m.renderCount, 0);
  const averageRenderTime =
    componentMetrics.length > 0
      ? componentMetrics.reduce((sum, m) => sum + m.averageRenderTime, 0) / componentMetrics.length
      : 0;

  const slowestComponents = getSlowestComponents(5).map((m) => ({
    name: m.componentName,
    avgTime: Math.round(m.averageRenderTime * 100) / 100,
    renderCount: m.renderCount,
  }));

  // API metrics
  const apiMetrics = getAPIMetrics();
  const totalRequests = apiMetrics.length;
  const averageResponseTime =
    totalRequests > 0
      ? Math.round(apiMetrics.reduce((sum, m) => sum + m.duration, 0) / totalRequests)
      : 0;

  const errorCount = apiMetrics.filter((m) => m.status >= 400 || m.status === 0).length;
  const errorRate = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0;

  // Group API metrics by endpoint
  const endpointStats = apiMetrics.reduce((acc, metric) => {
    if (!acc[metric.endpoint]) {
      acc[metric.endpoint] = { total: 0, count: 0 };
    }
    acc[metric.endpoint].total += metric.duration;
    acc[metric.endpoint].count++;
    return acc;
  }, {} as Record<string, { total: number; count: number }>);

  const slowestEndpoints = Object.entries(endpointStats)
    .map(([endpoint, stats]) => ({
      endpoint,
      avgTime: Math.round(stats.total / stats.count),
      requestCount: stats.count,
    }))
    .sort((a, b) => b.avgTime - a.avgTime)
    .slice(0, 5);

  // Resource metrics
  const totalSize = resources.reduce((sum, r) => sum + r.size, 0);
  const slowestResources = resources
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 5)
    .map((r) => ({
      name: r.name.split('/').pop() || r.name,
      duration: Math.round(r.duration),
      size: r.size,
    }));

  // Memory metrics
  let memory: PerformanceSummary['memory'] = undefined;
  if (memoryUsage) {
    const usedMB = memoryUsage.usedJSHeapSize / 1024 / 1024;
    const totalMB = memoryUsage.totalJSHeapSize / 1024 / 1024;
    const limitMB = memoryUsage.jsHeapSizeLimit / 1024 / 1024;

    memory = {
      usedMB: Math.round(usedMB * 10) / 10,
      totalMB: Math.round(totalMB * 10) / 10,
      limitMB: Math.round(limitMB * 10) / 10,
      usagePercent: Math.round((usedMB / limitMB) * 100),
    };
  }

  return {
    timestamp: new Date().toISOString(),
    webVitals: {
      LCP: webVitals.LCP?.value,
      FID: webVitals.FID?.value,
      CLS: webVitals.CLS?.value,
      FCP: webVitals.FCP?.value,
      TTFB: webVitals.TTFB?.value,
      TTI: webVitals.TTI?.value,
      overallRating,
    },
    components: {
      totalTracked: componentMetrics.length,
      totalRenders,
      averageRenderTime: Math.round(averageRenderTime * 100) / 100,
      slowest: slowestComponents,
    },
    api: {
      totalRequests,
      averageResponseTime,
      slowestEndpoints,
      errorRate: Math.round(errorRate * 10) / 10,
    },
    resources: {
      totalResources: resources.length,
      totalSize,
      slowestResources,
    },
    memory,
  };
}

/**
 * Get API metrics from session storage
 */
function getAPIMetrics(): Array<{
  endpoint: string;
  method: string;
  duration: number;
  status: number;
  error: string | null;
  timestamp: number;
}> {
  try {
    const stored = sessionStorage.getItem('nco-api-metrics');
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    // Ignore
  }
  return [];
}

/**
 * Export performance summary as JSON
 */
export function exportPerformanceSummaryAsJSON(): string {
  const summary = generatePerformanceSummary();
  return JSON.stringify(summary, null, 2);
}

/**
 * Download performance summary as a file
 */
export function downloadPerformanceSummary() {
  const summary = exportPerformanceSummaryAsJSON();
  const blob = new Blob([summary], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `performance-summary-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Log performance summary to console
 */
export function logPerformanceSummary() {
  const summary = generatePerformanceSummary();

  console.group('🚀 NCO Dashboard Performance Summary');
  // [REMOVED] console.log('Timestamp:', summary.timestamp);

  console.group('📊 Web Vitals');
  // [REMOVED] console.log('Overall Rating:', summary.webVitals.overallRating);
  // [REMOVED] console.log('LCP:', summary.webVitals.LCP ? `${Math.round(summary.webVitals.LCP)}ms` : 'N/A');
  // [REMOVED] console.log('FID:', summary.webVitals.FID ? `${Math.round(summary.webVitals.FID)}ms` : 'N/A');
  // [REMOVED] console.log('CLS:', summary.webVitals.CLS ? summary.webVitals.CLS.toFixed(3) : 'N/A');
  // [REMOVED] console.log('FCP:', summary.webVitals.FCP ? `${Math.round(summary.webVitals.FCP)}ms` : 'N/A');
  // [REMOVED] console.log('TTFB:', summary.webVitals.TTFB ? `${Math.round(summary.webVitals.TTFB)}ms` : 'N/A');
  // [REMOVED] console.log('TTI:', summary.webVitals.TTI ? `${Math.round(summary.webVitals.TTI)}ms` : 'N/A');
  console.groupEnd();

  console.group('⚛️ Component Performance');
  // [REMOVED] console.log('Total Components Tracked:', summary.components.totalTracked);
  // [REMOVED] console.log('Total Renders:', summary.components.totalRenders);
  // [REMOVED] console.log('Average Render Time:', `${summary.components.averageRenderTime}ms`);
  // [REMOVED] console.log('Slowest Components:');
  console.table(summary.components.slowest);
  console.groupEnd();

  console.group('🌐 API Performance');
  // [REMOVED] console.log('Total Requests:', summary.api.totalRequests);
  // [REMOVED] console.log('Average Response Time:', `${summary.api.averageResponseTime}ms`);
  // [REMOVED] console.log('Error Rate:', `${summary.api.errorRate}%`);
  // [REMOVED] console.log('Slowest Endpoints:');
  console.table(summary.api.slowestEndpoints);
  console.groupEnd();

  console.group('📦 Resource Loading');
  // [REMOVED] console.log('Total Resources:', summary.resources.totalResources);
  // [REMOVED] console.log('Total Size:', `${(summary.resources.totalSize / 1024).toFixed(2)} KB`);
  // [REMOVED] console.log('Slowest Resources:');
  console.table(summary.resources.slowestResources);
  console.groupEnd();

  if (summary.memory) {
    console.group('💾 Memory Usage');
    // [REMOVED] console.log('Used:', `${summary.memory.usedMB} MB`);
    // [REMOVED] console.log('Total:', `${summary.memory.totalMB} MB`);
    // [REMOVED] console.log('Limit:', `${summary.memory.limitMB} MB`);
    // [REMOVED] console.log('Usage:', `${summary.memory.usagePercent}%`);
    console.groupEnd();
  }

  console.groupEnd();
}

/**
 * Check if performance is within acceptable thresholds
 */
export function checkPerformanceThresholds(): {
  passed: boolean;
  warnings: string[];
  errors: string[];
} {
  const summary = generatePerformanceSummary();
  const warnings: string[] = [];
  const errors: string[] = [];

  // Check Web Vitals
  if (summary.webVitals.LCP && summary.webVitals.LCP > 4000) {
    errors.push(`LCP is poor: ${Math.round(summary.webVitals.LCP)}ms (target: < 2500ms)`);
  } else if (summary.webVitals.LCP && summary.webVitals.LCP > 2500) {
    warnings.push(`LCP needs improvement: ${Math.round(summary.webVitals.LCP)}ms (target: < 2500ms)`);
  }

  if (summary.webVitals.FID && summary.webVitals.FID > 300) {
    errors.push(`FID is poor: ${Math.round(summary.webVitals.FID)}ms (target: < 100ms)`);
  } else if (summary.webVitals.FID && summary.webVitals.FID > 100) {
    warnings.push(`FID needs improvement: ${Math.round(summary.webVitals.FID)}ms (target: < 100ms)`);
  }

  if (summary.webVitals.CLS && summary.webVitals.CLS > 0.25) {
    errors.push(`CLS is poor: ${summary.webVitals.CLS.toFixed(3)} (target: < 0.1)`);
  } else if (summary.webVitals.CLS && summary.webVitals.CLS > 0.1) {
    warnings.push(`CLS needs improvement: ${summary.webVitals.CLS.toFixed(3)} (target: < 0.1)`);
  }

  // Check component performance
  if (summary.components.averageRenderTime > 50) {
    errors.push(`Average component render time is high: ${summary.components.averageRenderTime}ms`);
  } else if (summary.components.averageRenderTime > 16) {
    warnings.push(`Average component render time above 60fps target: ${summary.components.averageRenderTime}ms`);
  }

  // Check API performance
  if (summary.api.averageResponseTime > 2000) {
    errors.push(`Average API response time is high: ${summary.api.averageResponseTime}ms`);
  } else if (summary.api.averageResponseTime > 1000) {
    warnings.push(`Average API response time is slow: ${summary.api.averageResponseTime}ms`);
  }

  if (summary.api.errorRate > 10) {
    errors.push(`API error rate is high: ${summary.api.errorRate}%`);
  } else if (summary.api.errorRate > 5) {
    warnings.push(`API error rate is elevated: ${summary.api.errorRate}%`);
  }

  // Check memory usage
  if (summary.memory && summary.memory.usagePercent > 90) {
    errors.push(`Memory usage is critical: ${summary.memory.usagePercent}%`);
  } else if (summary.memory && summary.memory.usagePercent > 70) {
    warnings.push(`Memory usage is high: ${summary.memory.usagePercent}%`);
  }

  return {
    passed: errors.length === 0,
    warnings,
    errors,
  };
}
