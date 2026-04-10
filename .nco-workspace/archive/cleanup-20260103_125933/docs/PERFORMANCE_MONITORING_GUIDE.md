# NCO Dashboard - Performance Monitoring Guide

## Quick Start

### Accessing Performance Metrics

**Via Dashboard:**
```
http://localhost:6260/monitoring?tab=performance
```

**Via Console:**
```javascript
// Open browser DevTools console
import { logPerformanceSummary } from '@/lib/performance/performance-summary';
logPerformanceSummary();
```

---

## Features Implemented

### 1. Core Web Vitals Tracking ✅

**Metrics Tracked:**
- **LCP** (Largest Contentful Paint): < 2.5s
- **FID** (First Input Delay): < 100ms
- **CLS** (Cumulative Layout Shift): < 0.1
- **FCP** (First Contentful Paint): < 1.5s
- **TTFB** (Time to First Byte): < 600ms
- **TTI** (Time to Interactive): < 3.5s

**Location:** `/src/lib/performance/metrics.ts`

**Usage:**
```typescript
import { getPerformanceMonitor } from '@/lib/performance/metrics';

const monitor = getPerformanceMonitor();
const metrics = monitor?.getMetrics();
console.log('LCP:', metrics.LCP?.value, 'Rating:', metrics.LCP?.rating);
```

---

### 2. Component Render Time Tracking ✅

**Track any React component's render performance:**

```typescript
import { useComponentPerformance } from '@/hooks/useComponentPerformance';

function MyComponent() {
  // Automatically tracks render times
  useComponentPerformance('MyComponent', {
    threshold: 16,        // Warn if render > 16ms (60fps)
    enabled: true,        // Enable tracking
    logToConsole: true,   // Log slow renders
  });

  return <div>My content</div>;
}
```

**View Metrics:**
```typescript
import { getAllComponentMetrics, getSlowestComponents } from '@/hooks/useComponentPerformance';

// Get all tracked components
const allMetrics = getAllComponentMetrics();

// Get top 5 slowest
const slowest = getSlowestComponents(5);
slowest.forEach(m => {
  console.log(`${m.componentName}: ${m.averageRenderTime}ms avg`);
});
```

---

### 3. API Response Time Logging ✅

**Automatic tracking for all NCO API calls:**

All requests through `ncoClient` are automatically tracked with:
- Endpoint path
- HTTP method
- Response time
- Status code
- Error messages

**View API Metrics:**
```typescript
// Access from sessionStorage
const metrics = JSON.parse(sessionStorage.getItem('nco-api-metrics') || '[]');

// Filter slow requests
const slowRequests = metrics.filter(m => m.duration > 1000);
console.log('Slow API requests:', slowRequests);
```

**Location:** Enhanced in `/src/lib/nco-client.ts`

---

### 4. Performance Dashboard Component ✅

**Visual dashboard showing all metrics:**

```typescript
import { PerformanceMonitor } from '@/components/performance/PerformanceMonitor';

function MyPage() {
  return <PerformanceMonitor />;
}
```

**Features:**
- Real-time metric updates
- Color-coded performance ratings
- Expandable detailed view
- Memory usage (Chrome only)
- API request history

---

### 5. Performance Summary & Reports ✅

**Generate comprehensive performance reports:**

```typescript
import {
  generatePerformanceSummary,
  logPerformanceSummary,
  downloadPerformanceSummary,
  checkPerformanceThresholds,
} from '@/lib/performance/performance-summary';

// Generate summary object
const summary = generatePerformanceSummary();

// Log formatted summary to console
logPerformanceSummary();

// Download JSON report
downloadPerformanceSummary();

// Check if metrics meet thresholds
const { passed, warnings, errors } = checkPerformanceThresholds();
if (!passed) {
  console.warn('Performance issues detected:', errors);
}
```

**Summary Structure:**
```typescript
{
  timestamp: "2025-12-02T...",
  webVitals: {
    LCP: 1234,
    FID: 45,
    CLS: 0.05,
    overallRating: "good"
  },
  components: {
    totalTracked: 15,
    totalRenders: 342,
    averageRenderTime: 8.5,
    slowest: [...]
  },
  api: {
    totalRequests: 87,
    averageResponseTime: 234,
    slowestEndpoints: [...],
    errorRate: 2.3
  }
}
```

---

## Integration Examples

### Track a Page Component

```typescript
// src/pages/MyPage.tsx
import { useComponentPerformance } from '@/hooks/useComponentPerformance';

export function MyPage() {
  useComponentPerformance('MyPage');

  return (
    <div>
      {/* Page content */}
    </div>
  );
}
```

### Track a Complex Component

```typescript
// src/components/ComplexComponent.tsx
import { useComponentPerformance } from '@/hooks/useComponentPerformance';

export function ComplexComponent() {
  // Strict threshold for critical component
  useComponentPerformance('ComplexComponent', {
    threshold: 10,  // Warn if > 10ms
    enabled: import.meta.env.DEV,
  });

  // Complex rendering logic
  return <div>{/* ... */}</div>;
}
```

### Monitor API Performance

```typescript
// Automatically tracked, no code changes needed!
import { ncoClient } from '@/lib/nco-client';

// This is automatically tracked
const result = await ncoClient.submitTask({
  ai: 'gemini',
  prompt: 'Hello world'
});

// Check metrics in Performance Dashboard or:
const metrics = JSON.parse(sessionStorage.getItem('nco-api-metrics'));
console.log('Last API request:', metrics[metrics.length - 1]);
```

---

## Performance Thresholds

### Web Vitals
| Metric | Good | Needs Improvement | Poor |
|--------|------|-------------------|------|
| LCP    | ≤ 2.5s | ≤ 4s | > 4s |
| FID    | ≤ 100ms | ≤ 300ms | > 300ms |
| CLS    | ≤ 0.1 | ≤ 0.25 | > 0.25 |
| FCP    | ≤ 1.5s | ≤ 3s | > 3s |
| TTFB   | ≤ 600ms | ≤ 1.5s | > 1.5s |
| TTI    | ≤ 3.5s | ≤ 7s | > 7s |

### Component Rendering
- **60fps Target:** ≤ 16ms per render
- **Acceptable:** ≤ 50ms
- **Critical:** > 50ms

### API Response
- **Fast:** ≤ 500ms
- **Acceptable:** ≤ 1000ms
- **Slow:** > 1000ms
- **Critical:** > 2000ms

---

## Testing the Implementation

### 1. Start Development Server
```bash
npm run dev
```

### 2. Navigate to Performance Dashboard
```
http://localhost:6260/monitoring?tab=performance
```

### 3. Interact with the Application
- Navigate between pages
- Submit tasks
- Use different components

### 4. View Metrics

**In Dashboard:**
- Core Web Vitals with ratings
- Component render times
- API response times
- Memory usage

**In Console:**
```javascript
// Generate and log report
import { logPerformanceSummary } from '@/lib/performance/performance-summary';
logPerformanceSummary();

// Check specific metrics
import { getAllComponentMetrics } from '@/hooks/useComponentPerformance';
console.table(getAllComponentMetrics());
```

---

## Browser Compatibility

**Core Web Vitals:**
- ✅ Chrome, Edge, Firefox, Safari (modern versions)
- Graceful degradation if APIs unavailable

**Memory Metrics:**
- ✅ Chrome, Edge
- ❌ Firefox, Safari (feature not available)

**Performance Marks:**
- ✅ All modern browsers

---

## File Locations

```
src/
├── hooks/
│   └── useComponentPerformance.ts        # Component tracking hook
├── lib/
│   ├── nco-client.ts                     # API tracking (enhanced)
│   └── performance/
│       ├── metrics.ts                    # Core Web Vitals
│       └── performance-summary.ts        # Reporting utilities
├── components/
│   └── performance/
│       └── PerformanceMonitor.tsx        # Dashboard component
└── pages/
    └── unified/
        ├── UnifiedMonitoringDashboard.tsx  # Tab integration
        └── tabs/
            └── PerformanceTab.tsx        # Performance page
```

---

## Best Practices

### 1. Production Considerations
```typescript
// Only track in development
useComponentPerformance('MyComponent', {
  enabled: import.meta.env.DEV,
  logToConsole: import.meta.env.DEV,
});
```

### 2. Critical Components Only
Don't track every component - focus on:
- Page-level components
- Heavy rendering components
- Known performance bottlenecks
- Data visualization components

### 3. Set Appropriate Thresholds
```typescript
// Critical interactive component
useComponentPerformance('Button', { threshold: 5 });

// Complex data table
useComponentPerformance('DataTable', { threshold: 50 });

// Background component
useComponentPerformance('Background', { threshold: 100 });
```

### 4. Regular Monitoring
- Check Performance Dashboard weekly
- Review slow components monthly
- Set up alerts for critical thresholds
- Export reports for historical analysis

---

## Troubleshooting

### Metrics Not Appearing

**Check 1:** Performance monitoring initialized?
```typescript
// Should be in src/main.tsx
initPerformanceMonitoring({ ... });
```

**Check 2:** Component tracking enabled?
```typescript
useComponentPerformance('Component', { enabled: true });
```

**Check 3:** Browser supports Performance API?
```javascript
console.log('Performance API:', 'performance' in window);
console.log('PerformanceObserver:', 'PerformanceObserver' in window);
```

### Slow Performance Detected

**For Components:**
1. Check render count - too many re-renders?
2. Review dependencies in useEffect/useMemo
3. Consider React.memo for expensive components
4. Use lazy loading for heavy components

**For APIs:**
1. Check network tab for slow requests
2. Review NCO engine performance
3. Consider request debouncing/throttling
4. Implement request caching

---

## Related Documentation

- [Performance Monitoring Summary](./.nco-workspace/docs/performance/PERFORMANCE_MONITORING_SUMMARY.md)
- [NCO Dashboard Architecture](./CLAUDE.md)
- [Core Web Vitals](https://web.dev/vitals/)

---

## Summary

**Status:** ✅ Fully Implemented

**Features:**
- ✅ Core Web Vitals (LCP, FID, CLS, FCP, TTFB, TTI)
- ✅ Component render tracking
- ✅ API response time logging
- ✅ Visual performance dashboard
- ✅ Comprehensive reporting
- ✅ Threshold validation
- ✅ Export capabilities

**Access:** `http://localhost:6260/monitoring?tab=performance`

**Next Steps:**
1. Start using the Performance Dashboard
2. Add tracking to critical components
3. Monitor and optimize slow components
4. Set up performance budgets
5. Regular performance reviews

---

**Happy Performance Monitoring!** 🚀
