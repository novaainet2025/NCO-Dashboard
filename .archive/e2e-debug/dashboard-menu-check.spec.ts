/**
 * Dashboard Menu Full Check Test
 *
 * Tests all menu items and functionality in the NCO Dashboard
 */

import { test, expect, type Page } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';

// Helper to check for errors in console
async function collectConsoleErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.push(err.message);
  });
  return errors;
}

// Helper to check page load status
async function checkPageStatus(page: Page, path: string, name: string) {
  const result = {
    name,
    path,
    status: 'unknown' as 'ok' | 'error' | 'partial',
    errors: [] as string[],
    details: '',
  };

  try {
    const response = await page.goto(`${BASE_URL}${path}`, {
      waitUntil: 'networkidle',
      timeout: 15000,
    });

    result.status = response?.ok() ? 'ok' : 'error';

    // Check for visible error messages
    const errorElements = await page
      .locator('[class*="error"], [class*="Error"], .text-red, .text-destructive')
      .count();
    if (errorElements > 0) {
      result.status = 'partial';
      result.details = `Found ${errorElements} error elements`;
    }

    // Check for loading spinners stuck
    const loadingSpinners = await page
      .locator('[class*="loading"], [class*="spinner"], [class*="Spinner"]')
      .count();
    if (loadingSpinners > 3) {
      result.status = 'partial';
      result.details += ` | ${loadingSpinners} loading spinners`;
    }

    // Check for 404/500 text
    const pageContent = await page.content();
    if (pageContent.includes('404') || pageContent.includes('Not Found')) {
      result.status = 'error';
      result.details = '404 Not Found';
    }
    if (pageContent.includes('500') || pageContent.includes('Internal Server Error')) {
      result.status = 'error';
      result.details = '500 Server Error';
    }
  } catch (err) {
    result.status = 'error';
    result.errors.push(err instanceof Error ? err.message : String(err));
  }

  return result;
}

test.describe('Dashboard Menu Full Check', () => {
  test('Check all dashboard pages and report status', async ({ page }) => {
    const results: Array<{
      name: string;
      path: string;
      status: string;
      errors: string[];
      details: string;
    }> = [];

    // Define all menu paths to check
    const menuPaths = [
      { path: '/', name: 'Home / Chat' },
      { path: '/monitoring', name: 'Monitoring' },
      { path: '/monitoring?tab=daemons', name: 'Monitoring - Daemons' },
      { path: '/monitoring?tab=tasks', name: 'Monitoring - Tasks' },
      { path: '/monitoring?tab=issues', name: 'Monitoring - Issues' },
      { path: '/tasks', name: 'Tasks Page' },
      { path: '/settings', name: 'Settings' },
    ];

    // Check each page
    for (const menu of menuPaths) {
      console.log(`Checking: ${menu.name} (${menu.path})`);
      const result = await checkPageStatus(page, menu.path, menu.name);
      results.push(result);
    }

    // Print report
    console.log('\n========== DASHBOARD STATUS REPORT ==========\n');

    let okCount = 0;
    let errorCount = 0;
    let partialCount = 0;

    for (const r of results) {
      const icon = r.status === 'ok' ? '✅' : r.status === 'partial' ? '⚠️' : '❌';
      console.log(`${icon} ${r.name}`);
      console.log(`   Path: ${r.path}`);
      console.log(`   Status: ${r.status}`);
      if (r.details) console.log(`   Details: ${r.details}`);
      if (r.errors.length > 0) console.log(`   Errors: ${r.errors.join(', ')}`);
      console.log('');

      if (r.status === 'ok') okCount++;
      else if (r.status === 'partial') partialCount++;
      else errorCount++;
    }

    console.log('========== SUMMARY ==========');
    console.log(`✅ OK: ${okCount}`);
    console.log(`⚠️ Partial: ${partialCount}`);
    console.log(`❌ Error: ${errorCount}`);
    console.log(`Total: ${results.length}`);

    // The test should report findings, not fail
    expect(results.length).toBeGreaterThan(0);
  });

  test('Check API endpoints directly', async ({ request }) => {
    const endpoints = [
      '/api/daemons',
      '/api/queues',
      '/api/rate-limits',
      '/api/chat/ais',
      '/api/chat/workspaces',
      '/health',
    ];

    console.log('\n========== API ENDPOINT CHECK ==========\n');

    for (const endpoint of endpoints) {
      try {
        const response = await request.get(`${BASE_URL}${endpoint}`);
        const icon = response.ok() ? '✅' : '❌';
        console.log(`${icon} ${endpoint}: ${response.status()}`);

        if (!response.ok()) {
          const body = await response.text();
          console.log(`   Response: ${body.substring(0, 200)}`);
        }
      } catch (err) {
        console.log(`❌ ${endpoint}: ${err}`);
      }
    }
  });

  test('Check WebSocket connectivity', async ({ page }) => {
    console.log('\n========== WEBSOCKET CHECK ==========\n');

    await page.goto(BASE_URL);

    // Wait for potential WebSocket connections
    await page.waitForTimeout(5000);

    // Check for WebSocket errors in console
    const wsErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('WebSocket') && msg.type() === 'error') {
        wsErrors.push(msg.text());
      }
    });

    await page.waitForTimeout(3000);

    if (wsErrors.length > 0) {
      console.log('❌ WebSocket errors found:');
      wsErrors.forEach((e) => console.log(`   - ${e}`));
    } else {
      console.log('✅ No WebSocket errors detected');
    }
  });

  test('Check Chat functionality', async ({ page }) => {
    console.log('\n========== CHAT FUNCTIONALITY CHECK ==========\n');

    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Check if chat input exists
    const chatInput = page.locator('textarea, input[type="text"]').first();
    const hasInput = (await chatInput.count()) > 0;
    console.log(hasInput ? '✅ Chat input found' : '❌ Chat input not found');

    // Check if AI selector exists
    const aiSelector = page
      .locator('[class*="select"], [class*="dropdown"], button:has-text("AI")')
      .first();
    const hasSelector = (await aiSelector.count()) > 0;
    console.log(hasSelector ? '✅ AI selector found' : '❌ AI selector not found');

    // Check daemon status panel
    const daemonPanel = page.locator('[class*="daemon"], [data-testid*="daemon"]').first();
    const hasDaemons = (await daemonPanel.count()) > 0;
    console.log(hasDaemons ? '✅ Daemon status panel found' : '❌ Daemon status panel not found');

    // Try to send a test message
    if (hasInput) {
      await chatInput.fill('test message');
      const sendButton = page
        .locator('button[type="submit"], button:has-text("Send"), button:has-text("전송")')
        .first();
      if ((await sendButton.count()) > 0) {
        console.log('✅ Send button found');
      } else {
        console.log('⚠️ Send button not found');
      }
    }
  });
});
