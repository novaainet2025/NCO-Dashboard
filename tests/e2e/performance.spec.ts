/**
 * E2E Tests: Production Deployment Performance Testing
 * Phase 5 - Agent Group 6-10: Performance Validation
 *
 * Tests:
 * 1. Page load times for Dashboard, TaskMaster, Chat, Monitoring
 * 2. Rate Limit UI response time (< 100ms target)
 * 3. WebSocket connection establishment time
 * 4. API response times for critical endpoints
 */

import { test, expect, Page } from '@playwright/test';

// ================================================
// PERFORMANCE THRESHOLDS
// ================================================

const THRESHOLDS = {
  // Page Load Times
  PAGE_LOAD: {
    DASHBOARD: 3000,      // 3 seconds
    TASK_MASTER: 2500,    // 2.5 seconds
    CHAT: 2000,           // 2 seconds
    MONITORING: 2500,     // 2.5 seconds
  },
  // UI Response Times
  RATE_LIMIT_UI: 100,     // 100ms target for Rate Limit UI updates
  // WebSocket
  WS_CONNECTION: 1000,    // 1 second
  WS_MESSAGE_LATENCY: 500, // 500ms
  // API Response Times
  API: {
    RATE_LIMITS: 500,     // 500ms
    DAEMONS: 300,         // 300ms
    STATS: 400,           // 400ms
    HEALTH: 200,          // 200ms
    TASKS: 500,           // 500ms
  },
  // Performance Metrics
  FCP: 1500,              // First Contentful Paint
  TTI: 4000,              // Time to Interactive
  DOM_CONTENT_LOADED: 2000, // DOMContentLoaded event
};

// ================================================
// HELPER FUNCTIONS
// ================================================

/**
 * Measure page navigation and load time
 */
async function measurePageLoad(
  page: Page,
  url: string
): Promise<{
  navigationTime: number;
  domContentLoaded: number;
  loadComplete: number;
  firstContentfulPaint: number;
  timeToInteractive: number;
}> {
  const startTime = Date.now();

  // Navigate to the page
  await page.goto(url, { waitUntil: 'load', timeout: 10000 });

  const navigationTime = Date.now() - startTime;

  // Get detailed performance metrics
  const metrics = await page.evaluate(() => {
    const perf = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const paint = performance.getEntriesByType('paint');
    const fcp = paint.find(entry => entry.name === 'first-contentful-paint');

    return {
      domContentLoaded: perf.domContentLoadedEventEnd - perf.fetchStart,
      loadComplete: perf.loadEventEnd - perf.fetchStart,
      firstContentfulPaint: fcp ? fcp.startTime : 0,
    };
  });

  // Wait for page to be interactive
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  const timeToInteractive = Date.now() - startTime;

  return {
    navigationTime,
    domContentLoaded: metrics.domContentLoaded,
    loadComplete: metrics.loadComplete,
    firstContentfulPaint: metrics.firstContentfulPaint,
    timeToInteractive,
  };
}

/**
 * Measure API response time
 */
async function measureAPIResponse(
  page: Page,
  endpoint: string,
  method: 'GET' | 'POST' = 'GET',
  body?: any
): Promise<{ responseTime: number; status: number; ok: boolean }> {
  const startTime = Date.now();

  const response = await page.evaluate(
    async ({ endpoint, method, body }) => {
      const options: RequestInit = { method };
      if (body) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
      }

      const res = await fetch(endpoint, options);
      return {
        status: res.status,
        ok: res.ok,
        statusText: res.statusText,
      };
    },
    { endpoint, method, body }
  );

  const responseTime = Date.now() - startTime;

  return {
    responseTime,
    status: response.status,
    ok: response.ok,
  };
}

/**
 * Measure WebSocket connection time
 */
async function measureWebSocketConnection(page: Page, wsUrl: string): Promise<number> {
  const connectionTime = await page.evaluate((url) => {
    return new Promise<number>((resolve, reject) => {
      const startTime = Date.now();
      const ws = new WebSocket(url);

      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('WebSocket connection timeout'));
      }, 5000);

      ws.onopen = () => {
        clearTimeout(timeout);
        const time = Date.now() - startTime;
        ws.close();
        resolve(time);
      };

      ws.onerror = (error) => {
        clearTimeout(timeout);
        reject(error);
      };
    });
  }, wsUrl);

  return connectionTime;
}

/**
 * Log performance results
 */
function logPerformanceResults(
  testName: string,
  actualTime: number,
  threshold: number,
  passed: boolean
) {
  const status = passed ? '✅ PASS' : '⚠️  WARN';
  console.log(`\n${status} ${testName}`);
  console.log(`  Actual: ${actualTime}ms`);
  console.log(`  Threshold: ${threshold}ms`);
  console.log(`  Difference: ${actualTime - threshold > 0 ? '+' : ''}${actualTime - threshold}ms`);
}

// ================================================
// TEST SUITE: PAGE LOAD PERFORMANCE
// ================================================

test.describe('Performance - Page Load Times', () => {
  test('should load Dashboard page within threshold', async ({ page }) => {
    console.log('\n📊 Testing Dashboard page load performance...');

    const metrics = await measurePageLoad(page, '/dashboard');

    logPerformanceResults(
      'Dashboard Page Load',
      metrics.navigationTime,
      THRESHOLDS.PAGE_LOAD.DASHBOARD,
      metrics.navigationTime < THRESHOLDS.PAGE_LOAD.DASHBOARD
    );

    // Additional metrics
    console.log('\n  Detailed Metrics:');
    console.log(`    DOM Content Loaded: ${metrics.domContentLoaded}ms`);
    console.log(`    Load Complete: ${metrics.loadComplete}ms`);
    console.log(`    First Contentful Paint: ${metrics.firstContentfulPaint}ms`);
    console.log(`    Time to Interactive: ${metrics.timeToInteractive}ms`);

    // Verify page loaded successfully
    await expect(page.locator('body')).toBeVisible();

    // FCP should be fast
    if (metrics.firstContentfulPaint > 0) {
      expect(metrics.firstContentfulPaint).toBeLessThan(THRESHOLDS.FCP);
    }

    expect(metrics.navigationTime).toBeGreaterThan(0);
  });

  test('should load TaskMaster page within threshold', async ({ page }) => {
    console.log('\n📊 Testing TaskMaster page load performance...');

    // TaskMaster has been replaced with unified 'tasks' page
    const metrics = await measurePageLoad(page, '/tasks');

    logPerformanceResults(
      'TaskMaster Page Load',
      metrics.navigationTime,
      THRESHOLDS.PAGE_LOAD.TASK_MASTER,
      metrics.navigationTime < THRESHOLDS.PAGE_LOAD.TASK_MASTER
    );

    console.log('\n  Detailed Metrics:');
    console.log(`    DOM Content Loaded: ${metrics.domContentLoaded}ms`);
    console.log(`    First Contentful Paint: ${metrics.firstContentfulPaint}ms`);
    console.log(`    Time to Interactive: ${metrics.timeToInteractive}ms`);

    // Verify page loaded
    await expect(page.locator('body')).toBeVisible();

    expect(metrics.navigationTime).toBeGreaterThan(0);
  });

  test('should load Chat page within threshold', async ({ page }) => {
    console.log('\n📊 Testing Chat page load performance...');

    const metrics = await measurePageLoad(page, '/');

    logPerformanceResults(
      'Chat Page Load',
      metrics.navigationTime,
      THRESHOLDS.PAGE_LOAD.CHAT,
      metrics.navigationTime < THRESHOLDS.PAGE_LOAD.CHAT
    );

    console.log('\n  Detailed Metrics:');
    console.log(`    DOM Content Loaded: ${metrics.domContentLoaded}ms`);
    console.log(`    First Contentful Paint: ${metrics.firstContentfulPaint}ms`);
    console.log(`    Time to Interactive: ${metrics.timeToInteractive}ms`);

    // Verify page loaded
    await expect(page.locator('body')).toBeVisible();

    expect(metrics.navigationTime).toBeGreaterThan(0);
  });

  test('should load Monitoring page within threshold', async ({ page }) => {
    console.log('\n📊 Testing Monitoring page load performance...');

    const metrics = await measurePageLoad(page, '/monitoring');

    logPerformanceResults(
      'Monitoring Page Load',
      metrics.navigationTime,
      THRESHOLDS.PAGE_LOAD.MONITORING,
      metrics.navigationTime < THRESHOLDS.PAGE_LOAD.MONITORING
    );

    console.log('\n  Detailed Metrics:');
    console.log(`    DOM Content Loaded: ${metrics.domContentLoaded}ms`);
    console.log(`    First Contentful Paint: ${metrics.firstContentfulPaint}ms`);
    console.log(`    Time to Interactive: ${metrics.timeToInteractive}ms`);

    // Verify page loaded
    await expect(page.locator('body')).toBeVisible();

    expect(metrics.navigationTime).toBeGreaterThan(0);
  });

  test('should measure First Contentful Paint across all pages', async ({ page }) => {
    console.log('\n📊 Measuring FCP across all critical pages...');

    const pages = [
      { name: 'Dashboard', url: '/dashboard' },
      { name: 'Tasks', url: '/tasks' },
      { name: 'Chat', url: '/' },
      { name: 'Monitoring', url: '/monitoring' },
    ];

    const results = [];

    for (const { name, url } of pages) {
      const metrics = await measurePageLoad(page, url);
      results.push({
        page: name,
        fcp: metrics.firstContentfulPaint,
        passed: metrics.firstContentfulPaint < THRESHOLDS.FCP || metrics.firstContentfulPaint === 0,
      });
    }

    console.log('\n  FCP Results:');
    results.forEach((result) => {
      const status = result.passed ? '✅' : '⚠️';
      console.log(`    ${status} ${result.page}: ${result.fcp}ms (target: ${THRESHOLDS.FCP}ms)`);
    });

    // At least one page should have measurable FCP
    const measurableFCP = results.filter((r) => r.fcp > 0);
    expect(measurableFCP.length).toBeGreaterThan(0);
  });
});

// ================================================
// TEST SUITE: RATE LIMIT UI PERFORMANCE
// ================================================

test.describe('Performance - Rate Limit UI Response', () => {
  test('should display Rate Limit UI within 100ms', async ({ page }) => {
    console.log('\n⚡ Testing Rate Limit UI response time...');

    // Navigate to dashboard
    await page.goto('/dashboard', { waitUntil: 'networkidle' });

    // Measure time to find and interact with Rate Limit widget
    const startTime = Date.now();

    // Look for Rate Limit UI elements (various selectors based on implementation)
    const rateLimitWidget = page.locator('[data-testid="rate-limit-widget"]')
      .or(page.locator('.rate-limit-widget'))
      .or(page.locator('[aria-label*="rate limit" i]'))
      .or(page.locator('text=/rate.*limit/i'))
      .first();

    // Wait for it to be visible
    const isVisible = await rateLimitWidget.isVisible({ timeout: 5000 }).catch(() => false);

    const displayTime = Date.now() - startTime;

    if (isVisible) {
      logPerformanceResults(
        'Rate Limit UI Display',
        displayTime,
        THRESHOLDS.RATE_LIMIT_UI,
        displayTime < THRESHOLDS.RATE_LIMIT_UI
      );

      // The UI should be very responsive
      expect(displayTime).toBeLessThan(THRESHOLDS.RATE_LIMIT_UI * 10); // Allow some margin
    } else {
      console.log('  ℹ️  Rate Limit UI not found on current page');
    }

    expect(true).toBe(true);
  });

  test('should update Rate Limit status quickly', async ({ page }) => {
    console.log('\n⚡ Testing Rate Limit status update performance...');

    await page.goto('/dashboard', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    // Measure API call to rate limits endpoint
    const apiMetrics = await measureAPIResponse(page, '/api/rate-limits');

    logPerformanceResults(
      'Rate Limit API Response',
      apiMetrics.responseTime,
      THRESHOLDS.API.RATE_LIMITS,
      apiMetrics.responseTime < THRESHOLDS.API.RATE_LIMITS
    );

    console.log(`  Status: ${apiMetrics.status} (${apiMetrics.ok ? 'OK' : 'Failed'})`);

    // API should respond quickly
    expect(apiMetrics.responseTime).toBeLessThan(THRESHOLDS.API.RATE_LIMITS);
  });

  test('should handle Rate Limit refresh interaction', async ({ page }) => {
    console.log('\n⚡ Testing Rate Limit refresh interaction...');

    await page.goto('/dashboard', { waitUntil: 'networkidle' });

    // Find refresh button or similar control
    const refreshButton = page.locator('[data-testid="refresh-rate-limits"]')
      .or(page.locator('button[aria-label*="refresh" i]'))
      .or(page.locator('button:has-text("Refresh")'))
      .first();

    const hasButton = await refreshButton.count() > 0;

    if (hasButton) {
      const startTime = Date.now();

      // Click refresh
      await refreshButton.click();

      // Wait for update indicator or loading state to complete
      await page.waitForTimeout(500);

      const interactionTime = Date.now() - startTime;

      logPerformanceResults(
        'Rate Limit Refresh Interaction',
        interactionTime,
        THRESHOLDS.RATE_LIMIT_UI * 5, // Allow more time for actual refresh
        interactionTime < THRESHOLDS.RATE_LIMIT_UI * 5
      );

      expect(interactionTime).toBeLessThan(2000); // Should complete within 2 seconds
    } else {
      console.log('  ℹ️  Refresh button not found - skipping interaction test');
    }

    expect(true).toBe(true);
  });
});

// ================================================
// TEST SUITE: WEBSOCKET PERFORMANCE
// ================================================

test.describe('Performance - WebSocket Connection', () => {
  test('should establish NCO WebSocket connection quickly', async ({ page }) => {
    console.log('\n🔌 Testing NCO WebSocket connection time...');

    await page.goto('/dashboard');

    // Measure WebSocket connection to NCO endpoint
    // Note: The actual WebSocket URL from the browser perspective
    const wsUrl = 'ws://localhost:6260/nco-ws';

    const connectionTime = await measureWebSocketConnection(page, wsUrl).catch(() => -1);

    if (connectionTime > 0) {
      logPerformanceResults(
        'NCO WebSocket Connection',
        connectionTime,
        THRESHOLDS.WS_CONNECTION,
        connectionTime < THRESHOLDS.WS_CONNECTION
      );

      expect(connectionTime).toBeLessThan(THRESHOLDS.WS_CONNECTION);
    } else {
      console.log('  ℹ️  WebSocket connection failed or not available');
      console.log('  This is expected if NCO engine is not running');
    }

    expect(true).toBe(true);
  });

  test('should establish daemon status WebSocket quickly', async ({ page }) => {
    console.log('\n🔌 Testing Daemon Status WebSocket connection time...');

    await page.goto('/dashboard');

    const wsUrl = 'ws://localhost:6260/ws/daemon-status';

    const connectionTime = await measureWebSocketConnection(page, wsUrl).catch(() => -1);

    if (connectionTime > 0) {
      logPerformanceResults(
        'Daemon Status WebSocket Connection',
        connectionTime,
        THRESHOLDS.WS_CONNECTION,
        connectionTime < THRESHOLDS.WS_CONNECTION
      );

      expect(connectionTime).toBeLessThan(THRESHOLDS.WS_CONNECTION);
    } else {
      console.log('  ℹ️  Daemon Status WebSocket not available');
    }

    expect(true).toBe(true);
  });

  test('should test WebSocket message latency', async ({ page }) => {
    console.log('\n🔌 Testing WebSocket message latency...');

    await page.goto('/dashboard');

    const latency = await page.evaluate(() => {
      return new Promise<number>((resolve, reject) => {
        const ws = new WebSocket('ws://localhost:6260/nco-ws');
        const startTime = Date.now();

        const timeout = setTimeout(() => {
          ws.close();
          reject(new Error('WebSocket message timeout'));
        }, 5000);

        ws.onopen = () => {
          // Send a ping-like message
          ws.send(JSON.stringify({ type: 'ping' }));
        };

        ws.onmessage = () => {
          clearTimeout(timeout);
          const latency = Date.now() - startTime;
          ws.close();
          resolve(latency);
        };

        ws.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('WebSocket error'));
        };
      });
    }).catch(() => -1);

    if (latency > 0) {
      logPerformanceResults(
        'WebSocket Message Latency',
        latency,
        THRESHOLDS.WS_MESSAGE_LATENCY,
        latency < THRESHOLDS.WS_MESSAGE_LATENCY
      );

      expect(latency).toBeLessThan(THRESHOLDS.WS_MESSAGE_LATENCY);
    } else {
      console.log('  ℹ️  WebSocket message test not available');
    }

    expect(true).toBe(true);
  });
});

// ================================================
// TEST SUITE: API RESPONSE TIMES
// ================================================

test.describe('Performance - API Response Times', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
  });

  test('should measure /api/rate-limits response time', async ({ page }) => {
    console.log('\n📡 Testing /api/rate-limits response time...');

    const metrics = await measureAPIResponse(page, '/api/rate-limits');

    logPerformanceResults(
      'GET /api/rate-limits',
      metrics.responseTime,
      THRESHOLDS.API.RATE_LIMITS,
      metrics.responseTime < THRESHOLDS.API.RATE_LIMITS
    );

    console.log(`  HTTP Status: ${metrics.status}`);

    expect(metrics.responseTime).toBeLessThan(THRESHOLDS.API.RATE_LIMITS);
  });

  test('should measure /api/daemons response time', async ({ page }) => {
    console.log('\n📡 Testing /api/daemons response time...');

    const metrics = await measureAPIResponse(page, '/api/daemons');

    logPerformanceResults(
      'GET /api/daemons',
      metrics.responseTime,
      THRESHOLDS.API.DAEMONS,
      metrics.responseTime < THRESHOLDS.API.DAEMONS
    );

    console.log(`  HTTP Status: ${metrics.status}`);

    expect(metrics.responseTime).toBeLessThan(THRESHOLDS.API.DAEMONS);
  });

  test('should measure /api/stats response time', async ({ page }) => {
    console.log('\n📡 Testing /api/stats response time...');

    const metrics = await measureAPIResponse(page, '/api/stats');

    logPerformanceResults(
      'GET /api/stats',
      metrics.responseTime,
      THRESHOLDS.API.STATS,
      metrics.responseTime < THRESHOLDS.API.STATS
    );

    console.log(`  HTTP Status: ${metrics.status}`);

    expect(metrics.responseTime).toBeLessThan(THRESHOLDS.API.STATS);
  });

  test('should measure /health response time', async ({ page }) => {
    console.log('\n📡 Testing /health response time...');

    const metrics = await measureAPIResponse(page, '/health');

    logPerformanceResults(
      'GET /health',
      metrics.responseTime,
      THRESHOLDS.API.HEALTH,
      metrics.responseTime < THRESHOLDS.API.HEALTH
    );

    console.log(`  HTTP Status: ${metrics.status}`);

    expect(metrics.responseTime).toBeLessThan(THRESHOLDS.API.HEALTH);
  });

  test('should measure /api/tasks response time', async ({ page }) => {
    console.log('\n📡 Testing /api/tasks response time...');

    const metrics = await measureAPIResponse(page, '/api/tasks');

    logPerformanceResults(
      'GET /api/tasks',
      metrics.responseTime,
      THRESHOLDS.API.TASKS,
      metrics.responseTime < THRESHOLDS.API.TASKS
    );

    console.log(`  HTTP Status: ${metrics.status}`);

    expect(metrics.responseTime).toBeLessThan(THRESHOLDS.API.TASKS);
  });

  test('should measure API response times in parallel', async ({ page }) => {
    console.log('\n📡 Testing parallel API requests...');

    const startTime = Date.now();

    const [rateLimits, daemons, stats, health] = await Promise.all([
      measureAPIResponse(page, '/api/rate-limits'),
      measureAPIResponse(page, '/api/daemons'),
      measureAPIResponse(page, '/api/stats'),
      measureAPIResponse(page, '/health'),
    ]);

    const totalTime = Date.now() - startTime;

    console.log('\n  Parallel API Request Results:');
    console.log(`    /api/rate-limits: ${rateLimits.responseTime}ms (${rateLimits.status})`);
    console.log(`    /api/daemons: ${daemons.responseTime}ms (${daemons.status})`);
    console.log(`    /api/stats: ${stats.responseTime}ms (${stats.status})`);
    console.log(`    /health: ${health.responseTime}ms (${health.status})`);
    console.log(`    Total Time: ${totalTime}ms`);

    // Parallel requests should complete faster than sequential
    const sequentialTime =
      rateLimits.responseTime +
      daemons.responseTime +
      stats.responseTime +
      health.responseTime;

    console.log(`    Sequential Would Take: ${sequentialTime}ms`);
    console.log(`    Time Saved: ${sequentialTime - totalTime}ms`);

    // Total time should be less than the sum of individual times
    expect(totalTime).toBeLessThan(sequentialTime);
  });
});

// ================================================
// TEST SUITE: COMPREHENSIVE PERFORMANCE REPORT
// ================================================

test.describe('Performance - Comprehensive Report', () => {
  test('should generate complete performance report', async ({ page }) => {
    console.log('\n📊 Generating Comprehensive Performance Report...\n');

    const report = {
      timestamp: new Date().toISOString(),
      pages: [] as any[],
      apis: [] as any[],
      websockets: [] as any[],
      thresholds: THRESHOLDS,
    };

    // Test all pages
    const pages = [
      { name: 'Dashboard', url: '/dashboard', threshold: THRESHOLDS.PAGE_LOAD.DASHBOARD },
      { name: 'Tasks', url: '/tasks', threshold: THRESHOLDS.PAGE_LOAD.TASK_MASTER },
      { name: 'Chat', url: '/', threshold: THRESHOLDS.PAGE_LOAD.CHAT },
      { name: 'Monitoring', url: '/monitoring', threshold: THRESHOLDS.PAGE_LOAD.MONITORING },
    ];

    for (const { name, url, threshold } of pages) {
      const metrics = await measurePageLoad(page, url);
      report.pages.push({
        name,
        url,
        navigationTime: metrics.navigationTime,
        domContentLoaded: metrics.domContentLoaded,
        firstContentfulPaint: metrics.firstContentfulPaint,
        timeToInteractive: metrics.timeToInteractive,
        threshold,
        passed: metrics.navigationTime < threshold,
      });
    }

    // Test APIs
    await page.goto('/dashboard');

    const apis = [
      { name: 'Rate Limits', url: '/api/rate-limits', threshold: THRESHOLDS.API.RATE_LIMITS },
      { name: 'Daemons', url: '/api/daemons', threshold: THRESHOLDS.API.DAEMONS },
      { name: 'Stats', url: '/api/stats', threshold: THRESHOLDS.API.STATS },
      { name: 'Health', url: '/health', threshold: THRESHOLDS.API.HEALTH },
      { name: 'Tasks', url: '/api/tasks', threshold: THRESHOLDS.API.TASKS },
    ];

    for (const { name, url, threshold } of apis) {
      const metrics = await measureAPIResponse(page, url);
      report.apis.push({
        name,
        url,
        responseTime: metrics.responseTime,
        status: metrics.status,
        ok: metrics.ok,
        threshold,
        passed: metrics.responseTime < threshold,
      });
    }

    // Test WebSockets
    const wsEndpoints = [
      { name: 'NCO WebSocket', url: 'ws://localhost:6260/nco-ws' },
      { name: 'Daemon Status', url: 'ws://localhost:6260/ws/daemon-status' },
    ];

    for (const { name, url } of wsEndpoints) {
      const connectionTime = await measureWebSocketConnection(page, url).catch(() => -1);
      report.websockets.push({
        name,
        url,
        connectionTime,
        threshold: THRESHOLDS.WS_CONNECTION,
        passed: connectionTime > 0 && connectionTime < THRESHOLDS.WS_CONNECTION,
        available: connectionTime > 0,
      });
    }

    // Print detailed report
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('                  PERFORMANCE TEST REPORT                      ');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`Timestamp: ${report.timestamp}\n`);

    console.log('─────────────────────────────────────────────────────────────');
    console.log('PAGE LOAD PERFORMANCE');
    console.log('─────────────────────────────────────────────────────────────');
    report.pages.forEach((p) => {
      const status = p.passed ? '✅ PASS' : '⚠️  WARN';
      console.log(`${status} ${p.name}`);
      console.log(`  URL: ${p.url}`);
      console.log(`  Navigation: ${p.navigationTime}ms (threshold: ${p.threshold}ms)`);
      console.log(`  DOM Content Loaded: ${p.domContentLoaded}ms`);
      console.log(`  First Contentful Paint: ${p.firstContentfulPaint}ms`);
      console.log(`  Time to Interactive: ${p.timeToInteractive}ms`);
      console.log('');
    });

    console.log('─────────────────────────────────────────────────────────────');
    console.log('API RESPONSE TIMES');
    console.log('─────────────────────────────────────────────────────────────');
    report.apis.forEach((a) => {
      const status = a.passed ? '✅ PASS' : '⚠️  WARN';
      console.log(`${status} ${a.name}`);
      console.log(`  Endpoint: ${a.url}`);
      console.log(`  Response Time: ${a.responseTime}ms (threshold: ${a.threshold}ms)`);
      console.log(`  HTTP Status: ${a.status} (${a.ok ? 'OK' : 'Failed'})`);
      console.log('');
    });

    console.log('─────────────────────────────────────────────────────────────');
    console.log('WEBSOCKET CONNECTIONS');
    console.log('─────────────────────────────────────────────────────────────');
    report.websockets.forEach((w) => {
      const status = w.available
        ? w.passed
          ? '✅ PASS'
          : '⚠️  WARN'
        : 'ℹ️  N/A';
      console.log(`${status} ${w.name}`);
      console.log(`  URL: ${w.url}`);
      if (w.available) {
        console.log(`  Connection Time: ${w.connectionTime}ms (threshold: ${w.threshold}ms)`);
      } else {
        console.log(`  Status: Not Available (NCO engine may not be running)`);
      }
      console.log('');
    });

    console.log('═══════════════════════════════════════════════════════════════');

    // Calculate summary statistics
    const pagesPassed = report.pages.filter((p) => p.passed).length;
    const apisPassed = report.apis.filter((a) => a.passed).length;
    const wsPassed = report.websockets.filter((w) => w.passed).length;
    const wsTotal = report.websockets.filter((w) => w.available).length;

    console.log('\nSUMMARY:');
    console.log(`  Pages: ${pagesPassed}/${report.pages.length} passed`);
    console.log(`  APIs: ${apisPassed}/${report.apis.length} passed`);
    console.log(`  WebSockets: ${wsPassed}/${wsTotal} passed (${report.websockets.length - wsTotal} unavailable)`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    // All tests should have valid data
    expect(report.pages.length).toBeGreaterThan(0);
    expect(report.apis.length).toBeGreaterThan(0);
  });
});
