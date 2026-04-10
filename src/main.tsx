import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './context/ThemeContext'
import { FilterProvider } from './context/FilterContext'
import { ToastProvider } from './components/common/Toast'

// Optimized Query Client with tiered caching strategy
import { queryClient } from './lib/query-client-config'

// Defer non-critical initialization: debug utils, monitoring, observability
// These modules (~65KB source) are not needed before FCP
requestIdleCallback(() => {
  if (import.meta.env.DEV) {
    import('./lib/debug-utils');
    import('./lib/element-picker');
  }
  import('./lib/performance/metrics').then(({ initPerformanceMonitoring }) => {
    initPerformanceMonitoring({
      onMetricUpdate: (metrics) => {
        if (import.meta.env.DEV) {
          import('@/lib/logger').then(({ logger }) => {
            logger.debug('Performance metrics updated:', metrics);
          });
        }
      },
    });
  });
  import('./lib/observability').then(({ initObservability }) => {
    initObservability({
      logger: { enabled: true, maxEntries: 1000, logToConsole: import.meta.env.DEV },
      errorReporter: { enabled: true, endpoint: '/api/observability/errors', logToConsole: import.meta.env.DEV },
    });
  });
  if (import.meta.env.PROD) {
    import('./lib/performance/sw-register').then(({ registerServiceWorker }) => {
      registerServiceWorker().catch(() => {});
    });
  }
  // Web Vitals: measure FCP, LCP, CLS, INP after idle
  import('web-vitals').then(({ onFCP, onLCP, onCLS, onINP }) => {
    const report = import.meta.env.DEV
      ? (m: any) => console.log(`[WebVital] ${m.name}: ${m.value.toFixed(1)}ms (${m.rating})`)
      : (m: any) => navigator.sendBeacon('/api/observability/metrics', JSON.stringify(m));
    onFCP(report); onLCP(report); onCLS(report); onINP(report);
  });
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <FilterProvider>
            <App />
          </FilterProvider>
        </ToastProvider>
      </ThemeProvider>
      {/* React Query DevTools - only in development, positioned at bottom-left to avoid chat sidebar */}
      {import.meta.env.DEV && (
        <ReactQueryDevtools
          initialIsOpen={false}
          buttonPosition="bottom-left"
          position="bottom"
        />
      )}
    </QueryClientProvider>
  </StrictMode>,
)
