# Performance Monitoring - Quick Reference

## Access Dashboard
```
http://localhost:6260/monitoring?tab=performance
```

## Track Component Performance
```typescript
import { useComponentPerformance } from '@/hooks/useComponentPerformance';

function MyComponent() {
  useComponentPerformance('MyComponent');
  return <div>Content</div>;
}
```

## View Metrics in Console
```javascript
import { logPerformanceSummary } from '@/lib/performance/performance-summary';
logPerformanceSummary();
```

## Download Report
```javascript
import { downloadPerformanceSummary } from '@/lib/performance/performance-summary';
downloadPerformanceSummary();
```

## Get Specific Metrics
```javascript
// Web Vitals
import { getPerformanceMonitor } from '@/lib/performance/metrics';
const monitor = getPerformanceMonitor();
const metrics = monitor?.getMetrics();

// Components
import { getAllComponentMetrics, getSlowestComponents } from '@/hooks/useComponentPerformance';
const all = getAllComponentMetrics();
const slowest = getSlowestComponents(5);

// API
const apiMetrics = JSON.parse(sessionStorage.getItem('nco-api-metrics') || '[]');

// Memory
import { getMemoryUsage } from '@/lib/performance/metrics';
const memory = getMemoryUsage();
```

## Performance Thresholds

| Metric | Good | Warning | Critical |
|--------|------|---------|----------|
| LCP | ≤2.5s | ≤4s | >4s |
| FID | ≤100ms | ≤300ms | >300ms |
| CLS | ≤0.1 | ≤0.25 | >0.25 |
| Component Render | ≤16ms | ≤50ms | >50ms |
| API Response | ≤500ms | ≤1000ms | >1000ms |
| Memory Usage | <70% | 70-90% | >90% |

## Files to Know

- Hook: `src/hooks/useComponentPerformance.ts`
- Dashboard: `src/components/performance/PerformanceMonitor.tsx`
- Summary: `src/lib/performance/performance-summary.ts`
- Metrics: `src/lib/performance/metrics.ts`
- API Tracking: `src/lib/nco-client.ts`
