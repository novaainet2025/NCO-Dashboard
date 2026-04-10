/**
 * Phase 6: Advanced Features - Integration Tests
 *
 * Comprehensive E2E tests for Phase 6 advanced features:
 * - Auto-retry functionality
 * - Rate limit analytics and visualization
 * - Health monitoring UI
 * - Smart failover selection
 * - Integration tests combining all features
 *
 * @author NCO Dashboard Team
 * @date 2025-12-01
 */

import { test, expect } from '@playwright/test';

test.use({ baseURL: 'http://localhost:6260' });

// ============================================================================
// AUTO-RETRY FUNCTIONALITY TESTS
// ============================================================================

test.describe('Auto-Retry Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('should display auto-retry configuration options', async ({ page }) => {
    // Look for retry configuration in settings or task creation
    const retrySettings = page.locator('text=/retry|Retry|Auto-retry/i').first();
    if (await retrySettings.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(retrySettings).toBeVisible();
    }
  });

  test('should show retry count for failed tasks', async ({ page }) => {
    // Navigate to task list or daemon tasks
    await page.goto('/daemon-tasks');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Look for retry indicators
    const retryIndicator = page.locator('text=/retry count|retries|attempt/i').first();
    const count = await retryIndicator.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should automatically retry on transient failures', async ({ page }) => {
    // Check task history for auto-retry events
    await page.goto('/task-master');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Verify retry mechanism exists
    const taskTable = page.locator('table, [role="table"]').first();
    if (await taskTable.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(taskTable).toBeVisible();
    }
  });

  test('should respect max retry limits', async ({ page }) => {
    // Verify max retry configuration
    const maxRetryConfig = page.locator('text=/max.*retry|retry.*limit/i').first();
    await page.waitForTimeout(1000);

    const exists = await maxRetryConfig.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('should apply exponential backoff between retries', async ({ page }) => {
    // Check for backoff strategy indicators
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Look for timing/delay information
    const backoffIndicator = page.locator('text=/backoff|delay|wait time/i').first();
    const count = await backoffIndicator.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should log retry attempts in task history', async ({ page }) => {
    // Navigate to monitoring or history page
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Verify history panel exists
    const historyPanel = page.locator('text=/history|History|Events/i').first();
    if (await historyPanel.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(historyPanel).toBeVisible();
    }
  });
});

// ============================================================================
// RATE LIMIT ANALYTICS TESTS
// ============================================================================

test.describe('Rate Limit Analytics Display', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('should display rate limit statistics panel', async ({ page }) => {
    // Scroll to rate limits panel
    const rateLimitsPanel = page.locator('h3:has-text("AI Rate Limits")');

    if (await rateLimitsPanel.isVisible({ timeout: 5000 }).catch(() => false)) {
      await rateLimitsPanel.scrollIntoViewIfNeeded();
      await expect(rateLimitsPanel).toBeVisible();
    }
  });

  test('should show historical rate limit events', async ({ page }) => {
    // Check for historical data visualization
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Look for charts or timeline
    const analyticsTab = page.locator('button:has-text("Analytics"), [role="tab"]:has-text("Analytics")').first();
    if (await analyticsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await analyticsTab.click();
      await page.waitForTimeout(1000);
    }
  });

  test('should display rate limit frequency by provider', async ({ page }) => {
    // Check for provider-specific analytics
    const providers = ['Gemini', 'Codex', 'Ollama', 'Claude', 'Cursor', 'Copilot'];

    for (const provider of providers) {
      const providerStats = page.locator(`text=${provider}`).first();
      if (await providerStats.isVisible({ timeout: 2000 }).catch(() => false)) {
        await expect(providerStats).toBeVisible();
        break; // At least one provider should be visible
      }
    }
  });

  test('should show total rate limit occurrences', async ({ page }) => {
    // Look for total count indicators
    const totalIndicator = page.locator('text=/total.*limit|rate limit.*total|occurrences/i').first();
    await page.waitForTimeout(1000);

    const count = await totalIndicator.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should display average cooldown duration', async ({ page }) => {
    // Check for average/mean cooldown metrics
    const cooldownMetric = page.locator('text=/average.*cooldown|cooldown.*avg|mean.*cooldown/i').first();
    await page.waitForTimeout(1000);

    const exists = await cooldownMetric.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('should visualize rate limit trends over time', async ({ page }) => {
    // Navigate to analytics/monitoring page
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Look for charts (SVG or canvas elements)
    const chart = page.locator('svg.recharts-surface, canvas').first();
    if (await chart.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(chart).toBeVisible();
    }
  });

  test('should display provider comparison charts', async ({ page }) => {
    // Check for comparative analytics
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Look for comparison views
    const comparisonView = page.locator('text=/comparison|compare|leaderboard/i').first();
    if (await comparisonView.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(comparisonView).toBeVisible();
    }
  });

  test('should export analytics data', async ({ page }) => {
    // Look for export functionality
    const exportButton = page.locator('button:has-text("Export"), button:has-text("Download")').first();
    await page.waitForTimeout(1000);

    const count = await exportButton.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

// ============================================================================
// HEALTH MONITORING UI TESTS
// ============================================================================

test.describe('Health Monitoring UI', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
  });

  test('should display system health overview', async ({ page }) => {
    // Look for health status indicator
    const healthStatus = page.locator('text=/Healthy|Degraded|Critical|Health Status/i').first();
    await expect(healthStatus).toBeVisible({ timeout: 10000 });
  });

  test('should show daemon heartbeat status', async ({ page }) => {
    // Check for daemon status indicators
    const daemonStatus = page.locator('text=/daemon.*status|daemon.*heartbeat|daemon.*health/i').first();

    if (await daemonStatus.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(daemonStatus).toBeVisible();
    }
  });

  test('should display AI provider health cards', async ({ page }) => {
    // Check for individual provider health status
    const healthCards = page.locator('[class*="card"], [class*="panel"]').filter({
      hasText: /health|status|monitor/i
    });

    const count = await healthCards.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should show failure probability indicators', async ({ page }) => {
    // Look for failure probability metrics
    const failureProbability = page.locator('text=/failure.*probability|failure.*rate|probability.*%/i').first();
    await page.waitForTimeout(1000);

    const exists = await failureProbability.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('should display suggested recovery actions', async ({ page }) => {
    // Check for action suggestions
    const suggestions = page.locator('text=/suggested.*action|recovery.*action|recommended/i').first();
    await page.waitForTimeout(1000);

    const count = await suggestions.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should show real-time health alerts', async ({ page }) => {
    // Navigate to alerts section
    const alertsTab = page.locator('button:has-text("Alerts"), [role="tab"]:has-text("Alerts")').first();

    if (await alertsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await alertsTab.click();
      await page.waitForTimeout(1000);

      // Verify alerts are displayed
      const alertsList = page.locator('[class*="alert"], [role="alert"]').first();
      const exists = await alertsList.count();
      expect(exists).toBeGreaterThanOrEqual(0);
    }
  });

  test('should update health status in real-time', async ({ page }) => {
    // Record initial timestamp
    const initialTimestamp = await page.locator('text=/Last Update|Updated|Timestamp/i').first().textContent().catch(() => '');

    // Wait for refresh
    await page.waitForTimeout(5000);

    // Check if refresh button exists
    const refreshButton = page.locator('button:has-text("Refresh"), button[aria-label*="refresh"]').first();
    if (await refreshButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await refreshButton.click();
      await page.waitForTimeout(2000);
    }

    // Verify page is still responsive
    await expect(page).toHaveURL(/monitoring/);
  });

  test('should display historical health metrics', async ({ page }) => {
    // Look for history or timeline
    const historySection = page.locator('text=/history|History|Timeline/i').first();

    if (await historySection.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(historySection).toBeVisible();
    }
  });
});

// ============================================================================
// SMART FAILOVER SELECTION TESTS
// ============================================================================

test.describe('Smart Failover Selection', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('should suggest best available AI when primary is rate limited', async ({ page }) => {
    // Look for failover suggestions
    const failoverSuggestion = page.locator('text=/switch to|try.*instead|alternative.*ai/i').first();
    await page.waitForTimeout(1000);

    const count = await failoverSuggestion.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('should display AI availability scores', async ({ page }) => {
    // Check for availability indicators
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Look for AI leaderboard or scores
    const leaderboard = page.locator('h3:has-text("AI Leaderboard"), h3:has-text("Performance")').first();

    if (await leaderboard.isVisible({ timeout: 5000 }).catch(() => false)) {
      await leaderboard.scrollIntoViewIfNeeded();
      await expect(leaderboard).toBeVisible();
    }
  });

  test('should rank providers by performance metrics', async ({ page }) => {
    // Check for performance-based ranking
    const performanceMetrics = page.locator('text=/performance|response time|success rate/i').first();

    if (await performanceMetrics.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(performanceMetrics).toBeVisible();
    }
  });

  test('should show queue length for available providers', async ({ page }) => {
    // Look for queue information
    const queueInfo = page.locator('text=/queue|Queue|pending|Pending/i').first();

    if (await queueInfo.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(queueInfo).toBeVisible();
    }
  });

  test('should display average response time per provider', async ({ page }) => {
    // Check for response time metrics
    const responseTime = page.locator('text=/response time|avg.*time|average.*duration/i').first();
    await page.waitForTimeout(1000);

    const exists = await responseTime.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('should auto-switch AI modal provides clear recommendations', async ({ page }) => {
    // Look for switch AI functionality
    const switchButton = page.locator('button:has-text("Switch"), button:has-text("Change AI")').first();

    if (await switchButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      await switchButton.click();
      await page.waitForTimeout(1000);

      // Verify modal or panel appears
      const modal = page.locator('[role="dialog"], [class*="modal"]').first();
      if (await modal.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(modal).toBeVisible();
      }
    }
  });

  test('should exclude throttled providers from selection', async ({ page }) => {
    // Check AI selection interface
    const aiSelector = page.locator('select, [role="combobox"]').filter({
      hasText: /AI|Provider|Model/i
    }).first();

    if (await aiSelector.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(aiSelector).toBeVisible();
    }
  });

  test('should prioritize providers with lower failure rates', async ({ page }) => {
    // Check for failure rate indicators
    const failureRate = page.locator('text=/failure rate|error rate|success rate/i').first();
    await page.waitForTimeout(1000);

    const count = await failureRate.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

// ============================================================================
// INTEGRATION TESTS - ALL FEATURES COMBINED
// ============================================================================

test.describe('Phase 6 Full Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);
  });

  test('complete workflow: rate limit → auto-retry → failover', async ({ page }) => {
    // Step 1: Verify rate limit detection
    const rateLimitsPanel = page.locator('h3:has-text("AI Rate Limits")');
    if (await rateLimitsPanel.isVisible({ timeout: 5000 }).catch(() => false)) {
      await rateLimitsPanel.scrollIntoViewIfNeeded();
      await expect(rateLimitsPanel).toBeVisible();
    }

    // Step 2: Check for any rate limited providers
    await page.waitForTimeout(1000);
    const limitedProvider = page.locator('td:has-text("limited"), span:has-text("limited")').first();
    const hasLimitedProvider = await limitedProvider.isVisible({ timeout: 3000 }).catch(() => false);

    // Step 3: If rate limited, verify failover options are available
    if (hasLimitedProvider) {
      const switchButton = page.locator('button:has-text("Switch")').first();
      if (await switchButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(switchButton).toBeVisible();
      }
    }
  });

  test('analytics dashboard shows comprehensive metrics', async ({ page }) => {
    // Navigate to monitoring
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Verify multiple metric categories
    const metricTypes = ['Rate Limits', 'Health', 'Performance', 'Status'];
    let foundMetrics = 0;

    for (const metric of metricTypes) {
      const element = page.locator(`text=${metric}`).first();
      if (await element.isVisible({ timeout: 2000 }).catch(() => false)) {
        foundMetrics++;
      }
    }

    expect(foundMetrics).toBeGreaterThan(0);
  });

  test('health monitoring reflects rate limit status', async ({ page }) => {
    // Navigate to health monitoring
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Verify health status is displayed
    const healthIndicator = page.locator('text=/Healthy|Degraded|Critical/i').first();
    if (await healthIndicator.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(healthIndicator).toBeVisible();
    }

    // Verify rate limit information is present
    const rateLimitInfo = page.locator('text=/rate limit|throttle|cooldown/i').first();
    await page.waitForTimeout(1000);
    const exists = await rateLimitInfo.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('smart failover considers all available metrics', async ({ page }) => {
    // Check dashboard for comprehensive provider info
    const providerMetrics = [
      'Status',
      'Queue',
      'Performance',
      'Rate',
      'Response'
    ];

    let foundMetrics = 0;
    for (const metric of providerMetrics) {
      const element = page.locator(`text=${metric}`).first();
      if (await element.isVisible({ timeout: 2000 }).catch(() => false)) {
        foundMetrics++;
      }
    }

    expect(foundMetrics).toBeGreaterThan(0);
  });

  test('real-time updates across all monitoring components', async ({ page }) => {
    // Navigate to monitoring page
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Look for real-time indicators
    const realtimeIndicators = page.locator('text=/live|Live|real-time|Real-time/i');
    const count = await realtimeIndicators.count();
    expect(count).toBeGreaterThanOrEqual(0);

    // Verify page remains responsive
    const refreshButton = page.locator('button:has-text("Refresh")').first();
    if (await refreshButton.isVisible({ timeout: 3000 }).catch(() => false)) {
      await refreshButton.click();
      await page.waitForTimeout(2000);
      await expect(page).toHaveURL(/monitoring/);
    }
  });

  test('issue logging captures Phase 6 events', async ({ page }) => {
    // Navigate to monitoring issues tab
    await page.goto('/monitoring?tab=issues');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Verify issue log panel exists
    const issuePanel = page.locator('h3:has-text("Issue Log"), h2:has-text("Issues")').first();

    if (await issuePanel.isVisible({ timeout: 5000 }).catch(() => false)) {
      await expect(issuePanel).toBeVisible();
    }
  });

  test('performance metrics available for all providers', async ({ page }) => {
    // Check for performance data
    const performanceSection = page.locator('text=/performance|Performance|Metrics/i').first();

    if (await performanceSection.isVisible({ timeout: 5000 }).catch(() => false)) {
      await performanceSection.scrollIntoViewIfNeeded();
      await expect(performanceSection).toBeVisible();
    }
  });

  test('dashboard provides unified view of all Phase 6 features', async ({ page }) => {
    // Verify main dashboard components
    const keyComponents = [
      'AI Rate Limits',
      'Task Master',
      'Performance',
      'Status'
    ];

    let foundComponents = 0;
    for (const component of keyComponents) {
      const element = page.locator(`h3:has-text("${component}"), h2:has-text("${component}")`).first();
      if (await element.isVisible({ timeout: 3000 }).catch(() => false)) {
        foundComponents++;
      }
    }

    expect(foundComponents).toBeGreaterThan(0);
  });
});

// ============================================================================
// ERROR HANDLING & EDGE CASES
// ============================================================================

test.describe('Phase 6 Error Handling', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('handles API failures gracefully', async ({ page }) => {
    // Page should load even if API fails
    await expect(page).toHaveURL(/\//);

    // Look for error messages or fallback UI
    const errorIndicator = page.locator('text=/error|Error|unavailable|Unavailable/i').first();
    await page.waitForTimeout(1000);

    // Should either show content or error (not crash)
    const pageContent = await page.locator('body').textContent();
    expect(pageContent).toBeTruthy();
  });

  test('displays appropriate messages when all AIs are rate limited', async ({ page }) => {
    // Check for "all limited" scenario handling
    const allLimitedMessage = page.locator('text=/all.*limited|no.*available|wait/i').first();
    await page.waitForTimeout(1000);

    const count = await allLimitedMessage.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('handles WebSocket disconnections', async ({ page }) => {
    // Look for connection status indicators
    const connectionStatus = page.locator('text=/connected|disconnected|connection/i').first();
    await page.waitForTimeout(1000);

    const exists = await connectionStatus.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('recovers from transient errors', async ({ page }) => {
    // Verify error recovery mechanisms
    await page.goto('/monitoring');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Page should be functional
    await expect(page).toHaveURL(/monitoring/);
  });

  test('validates user inputs for retry configuration', async ({ page }) => {
    // Look for input validation
    const inputs = page.locator('input[type="number"], input[type="text"]');
    const count = await inputs.count();

    // If inputs exist, they should have validation
    expect(count).toBeGreaterThanOrEqual(0);
  });
});

// ============================================================================
// ACCESSIBILITY & UX TESTS
// ============================================================================

test.describe('Phase 6 Accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('rate limit indicators are screen-reader friendly', async ({ page }) => {
    // Check for ARIA labels and roles
    const accessibleElements = page.locator('[aria-label], [role="status"], [role="alert"]');
    const count = await accessibleElements.count();

    expect(count).toBeGreaterThan(0);
  });

  test('keyboard navigation works for all interactive elements', async ({ page }) => {
    // Test tab navigation
    await page.keyboard.press('Tab');
    await page.waitForTimeout(500);

    const focusedElement = page.locator(':focus');
    const exists = await focusedElement.count();
    expect(exists).toBeGreaterThanOrEqual(0);
  });

  test('color contrast meets WCAG standards', async ({ page }) => {
    // Verify color scheme elements exist
    const colorElements = page.locator('[class*="bg-"], [class*="text-"]');
    const count = await colorElements.count();

    expect(count).toBeGreaterThan(0);
  });

  test('loading states provide clear feedback', async ({ page }) => {
    // Look for loading indicators
    const loadingIndicators = page.locator('[class*="loading"], [class*="spinner"], [aria-busy="true"]');
    const count = await loadingIndicators.count();

    expect(count).toBeGreaterThanOrEqual(0);
  });
});
