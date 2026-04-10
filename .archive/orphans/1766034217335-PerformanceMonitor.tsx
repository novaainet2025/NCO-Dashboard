/**
 * Performance Monitor Component
 *
 * Displays comprehensive performance metrics including:
 * - Core Web Vitals (LCP, FID, CLS, FCP, TTFB, TTI)
 * - Component render times
 * - API response times
 * - System resource usage
 */

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import {
  getPerformanceMonitor,
  getMemoryUsage,
  getResourceTiming,
  type WebVitals,
} from '@/lib/performance/metrics';
import {
  getAllComponentMetrics,
  getSlowestComponents,
  type RenderMetrics,
} from '@/hooks/useComponentPerformance';
import { Activity, Zap, Clock, Database, TrendingUp } from 'lucide-react';

interface APIMetric {
  endpoint: string;
  method: string;
  duration: number;
  status: number;
  error: string | null;
  timestamp: number;
}

export function PerformanceMonitor() {
  const [webVitals, setWebVitals] = useState<WebVitals>({});
  const [componentMetrics, setComponentMetrics] = useState<RenderMetrics[]>([]);
  const [apiMetrics, setApiMetrics] = useState<APIMetric[]>([]);
  const [memoryUsage, setMemoryUsage] = useState<ReturnType<typeof getMemoryUsage>>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    // Get initial metrics
    updateMetrics();

    // Setup real-time updates
    const monitor = getPerformanceMonitor();
    if (monitor) {
      monitor.onMetricUpdate((metrics) => {
        setWebVitals(metrics);
      });
    }

    // Update metrics every 2 seconds
    const interval = setInterval(updateMetrics, 2000);

    return () => clearInterval(interval);
  }, []);

  const updateMetrics = () => {
    const monitor = getPerformanceMonitor();
    if (monitor) {
      setWebVitals(monitor.getMetrics());
    }

    setComponentMetrics(getAllComponentMetrics());

    // Get API metrics from session storage
    try {
      const stored = sessionStorage.getItem('nco-api-metrics');
      if (stored) {
        setApiMetrics(JSON.parse(stored));
      }
    } catch (e) {
      // Ignore
    }

    setMemoryUsage(getMemoryUsage());
  };

  const getRatingColor = (rating?: 'good' | 'needs-improvement' | 'poor') => {
    switch (rating) {
      case 'good':
        return 'text-green-500';
      case 'needs-improvement':
        return 'text-yellow-500';
      case 'poor':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  const getRatingBadge = (rating?: 'good' | 'needs-improvement' | 'poor') => {
    switch (rating) {
      case 'good':
        return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'needs-improvement':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'poor':
        return 'bg-red-500/10 text-red-500 border-red-500/20';
      default:
        return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
    }
  };

  const formatValue = (metric?: { value: number; name: string }) => {
    if (!metric) return 'N/A';
    if (metric.name === 'CLS') {
      return metric.value.toFixed(3);
    }
    return `${Math.round(metric.value)}ms`;
  };

  const slowestComponents = getSlowestComponents(5);
  const recentAPIMetrics = apiMetrics.slice(-10).reverse();
  const avgAPIResponseTime =
    apiMetrics.length > 0
      ? Math.round(apiMetrics.reduce((sum, m) => sum + m.duration, 0) / apiMetrics.length)
      : 0;

  return (
    <div className="space-y-4">
      {/* Compact Summary */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Activity className="h-5 w-5 text-primary" />
            <div>
              <h3 className="font-semibold">Performance Monitor</h3>
              <p className="text-sm text-muted-foreground">
                Web Vitals, Components, API Response Times
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-4 py-2 text-sm bg-primary/10 hover:bg-primary/20 rounded-md transition-colors"
          >
            {isExpanded ? 'Hide Details' : 'Show Details'}
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
          <div className="text-center">
            <div className={`text-2xl font-bold ${getRatingColor(webVitals.LCP?.rating)}`}>
              {formatValue(webVitals.LCP)}
            </div>
            <div className="text-xs text-muted-foreground">LCP</div>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${getRatingColor(webVitals.FID?.rating)}`}>
              {formatValue(webVitals.FID)}
            </div>
            <div className="text-xs text-muted-foreground">FID</div>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${getRatingColor(webVitals.CLS?.rating)}`}>
              {formatValue(webVitals.CLS)}
            </div>
            <div className="text-xs text-muted-foreground">CLS</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-500">{avgAPIResponseTime}ms</div>
            <div className="text-xs text-muted-foreground">Avg API</div>
          </div>
        </div>
      </Card>

      {/* Detailed Metrics */}
      {isExpanded && (
        <>
          {/* Core Web Vitals */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Core Web Vitals</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(webVitals).map(([key, metric]) => (
                <div key={key} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">{key}</div>
                    <div className={`text-xl font-bold ${getRatingColor(metric?.rating)}`}>
                      {formatValue(metric)}
                    </div>
                  </div>
                  <div className={`px-2 py-1 text-xs border rounded ${getRatingBadge(metric?.rating)}`}>
                    {metric?.rating || 'pending'}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Component Performance */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Component Render Times</h3>
              <span className="text-sm text-muted-foreground">
                ({componentMetrics.length} tracked)
              </span>
            </div>
            {slowestComponents.length > 0 ? (
              <div className="space-y-2">
                {slowestComponents.map((metric) => (
                  <div
                    key={metric.componentName}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="font-medium">{metric.componentName}</div>
                      <div className="text-sm text-muted-foreground">
                        {metric.renderCount} renders
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-bold ${
                          metric.averageRenderTime > 16
                            ? 'text-red-500'
                            : metric.averageRenderTime > 10
                            ? 'text-yellow-500'
                            : 'text-green-500'
                        }`}
                      >
                        {metric.averageRenderTime.toFixed(2)}ms
                      </div>
                      <div className="text-xs text-muted-foreground">
                        peak: {metric.slowestRenderTime.toFixed(2)}ms
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No component metrics collected yet
              </div>
            )}
          </Card>

          {/* API Response Times */}
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Recent API Requests</h3>
              <span className="text-sm text-muted-foreground">
                (last {recentAPIMetrics.length} of {apiMetrics.length})
              </span>
            </div>
            {recentAPIMetrics.length > 0 ? (
              <div className="space-y-2">
                {recentAPIMetrics.map((metric, idx) => (
                  <div
                    key={`${metric.endpoint}-${metric.timestamp}-${idx}`}
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg text-sm"
                  >
                    <div className="flex-1">
                      <div className="font-medium">
                        <span className="text-muted-foreground">{metric.method}</span> {metric.endpoint}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(metric.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`font-bold ${
                          metric.duration > 1000
                            ? 'text-red-500'
                            : metric.duration > 500
                            ? 'text-yellow-500'
                            : 'text-green-500'
                        }`}
                      >
                        {metric.duration}ms
                      </div>
                      <div
                        className={`text-xs ${
                          metric.status >= 500
                            ? 'text-red-500'
                            : metric.status >= 400
                            ? 'text-yellow-500'
                            : metric.status > 0
                            ? 'text-green-500'
                            : 'text-gray-500'
                        }`}
                      >
                        {metric.status > 0 ? `HTTP ${metric.status}` : 'Failed'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                No API requests tracked yet
              </div>
            )}
          </Card>

          {/* Memory Usage (Chrome only) */}
          {memoryUsage && (
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <Database className="h-5 w-5 text-primary" />
                <h3 className="font-semibold">Memory Usage</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="text-sm text-muted-foreground">Used JS Heap</div>
                  <div className="text-xl font-bold">
                    {(memoryUsage.usedJSHeapSize / 1024 / 1024).toFixed(1)} MB
                  </div>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="text-sm text-muted-foreground">Total JS Heap</div>
                  <div className="text-xl font-bold">
                    {(memoryUsage.totalJSHeapSize / 1024 / 1024).toFixed(1)} MB
                  </div>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="text-sm text-muted-foreground">JS Heap Limit</div>
                  <div className="text-xl font-bold">
                    {(memoryUsage.jsHeapSizeLimit / 1024 / 1024).toFixed(1)} MB
                  </div>
                </div>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
