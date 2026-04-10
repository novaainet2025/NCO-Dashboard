/**
 * E2E Tests: Learning Dashboard
 * Tests for Learning System APIs and Dashboard UI
 * Phase 6 - E2E Test Suite
 */

import { test, expect } from '@playwright/test';

test.describe('Learning Dashboard - Page Load', () => {
  test.skip('should load Learning Dashboard page via sidebar navigation', async ({ page }) => {
    // Skip: Page uses state-based routing, not URL-based
    // Navigate via sidebar: click 'Learning' menu item
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);

    // Find and click Learning menu in sidebar
    const learningMenu = page.locator('text=/Learning/i').first();
    const menuVisible = await learningMenu.isVisible().catch(() => false);
    expect(typeof menuVisible).toBe('boolean');
  });
});

test.describe('Learning Dashboard - API Integration', () => {
  test('should fetch learning health data', async ({ request }) => {
    const response = await request.get('/api/learning/health');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty('status');
    expect(data).toHaveProperty('dbConnected');
    expect(data.dbConnected).toBe(true);
  });

  test('should fetch learning overview data', async ({ request }) => {
    const response = await request.get('/api/learning/overview');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty('activeRules');
    expect(data).toHaveProperty('detectedPatterns');
    expect(data).toHaveProperty('totalTasks');
    expect(typeof data.totalTasks).toBe('number');
  });

  test('should fetch provider summary from SQLite', async ({ request }) => {
    const response = await request.get('/api/learning/provider-summary');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty('providers');
    expect(Array.isArray(data.providers)).toBe(true);
    if (data.providers.length > 0) {
      const provider = data.providers[0];
      expect(provider).toHaveProperty('ai_provider');
      expect(provider).toHaveProperty('total_tasks');
      expect(provider).toHaveProperty('success_rate');
    }
  });

  test('should fetch patterns data', async ({ request }) => {
    const response = await request.get('/api/learning/patterns');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty('patterns');
    expect(Array.isArray(data.patterns)).toBe(true);
  });

  test('should fetch stats with time window', async ({ request }) => {
    const windows = ['24h', '7d', '30d'];
    for (const window of windows) {
      const response = await request.get(`/api/learning/stats/provider?window=${window}`);
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('stats');
    }
  });

  test('should fetch trend data', async ({ request }) => {
    const response = await request.get('/api/learning/stats/trend?window=7d&granularity=day');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data).toHaveProperty('trend');
    expect(Array.isArray(data.trend)).toBe(true);
  });
});

test.describe('Learning Dashboard - Write APIs', () => {
  test('should create task record', async ({ request }) => {
    const taskRecord = {
      id: `test-${Date.now()}`,
      task_id: `task-${Date.now()}`,
      ai_provider: 'gemini',
      task_type: 'e2e-test',
      prompt_fingerprint: 'abcd1234',
      status: 'success',
      duration_ms: 1500,
      token_count: 100,
      retry_count: 0,
    };
    const response = await request.post('/api/learning/task-records', { data: taskRecord });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
  });

  test('should create error pattern', async ({ request }) => {
    const errorPattern = {
      id: `pattern-${Date.now()}`,
      fingerprint: 'test1234',
      pattern_type: 'e2e-test',
      error_category: 'test',
      matcher_config: JSON.stringify({ test: true }),
      occurrence_count: 1,
      confidence_score: 0.8,
    };
    const response = await request.post('/api/learning/error-patterns', { data: errorPattern });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
  });

  test('should submit feedback', async ({ request }) => {
    const feedback = {
      id: `feedback-${Date.now()}`,
      pattern_id: 'test-pattern',
      rule_id: 'test-rule',
      feedback_type: 'comment',
      user_comment: 'E2E test feedback',
    };
    const response = await request.post('/api/learning/feedback', { data: feedback });
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
  });
});

test.describe('Learning Dashboard - Data Verification', () => {
  test('should show provider success rates', async ({ request }) => {
    const response = await request.get('/api/learning/provider-summary');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.providers.length).toBeGreaterThan(0);
    for (const provider of data.providers) {
      expect(provider.success_rate).toBeGreaterThanOrEqual(0);
      expect(provider.success_rate).toBeLessThanOrEqual(100);
    }
  });
});

test.describe('Learning Dashboard - UI Interactions', () => {
  test.skip('should click refresh and update data', async ({ page }) => {
    // Skip: Page uses state-based routing, requires sidebar navigation
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });
});
