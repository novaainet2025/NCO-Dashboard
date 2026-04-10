/**
 * Gemini API Integration Test
 *
 * Tests Gemini API key smart rotation across:
 * - NCO Dashboard
 * - n8n
 * - bolt.diy
 */

import { test, expect } from '@playwright/test';

test.describe('Gemini API Integration', () => {
  test.beforeEach(async ({ page }) => {
    // Increase timeout for API calls
    test.setTimeout(120000);
  });

  test('NCO Dashboard - Gemini Keys Status API', async ({ page }) => {
    // Test Gemini Keys Status endpoint
    const response = await page.request.get('http://localhost:6260/api/gemini-keys/stats');
    expect(response.ok()).toBe(true);

    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.stats).toBeDefined();
    expect(typeof data.stats.total).toBe('number');
    expect(typeof data.stats.available).toBe('number');
    expect(typeof data.stats.limited).toBe('number');

    console.log('[Gemini Keys Stats]', data.stats);
  });

  test('NCO Dashboard - Chat Page with AI Providers', async ({ page }) => {
    await page.goto('http://localhost:6260/chat');
    await page.waitForTimeout(3000); // Simple wait

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/gemini-01-chat-page.png',
      fullPage: true,
    });

    console.log('[Chat Page] Screenshot taken');
  });

  test('NCO Dashboard - Rate Limits Page', async ({ page }) => {
    // Navigate to rate limits or monitoring page
    await page.goto('http://localhost:6260/monitoring');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/gemini-03-monitoring-page.png',
      fullPage: true,
    });

    // Check rate limit API
    const response = await page.request.get('http://localhost:6260/api/rate-limits/state');
    if (response.ok()) {
      const data = await response.json();
      console.log('[Rate Limits] State:', JSON.stringify(data).substring(0, 200));
    }
  });

  test('NCO Dashboard - Health Check with Gemini Provider', async ({ page }) => {
    // Check health endpoint
    const response = await page.request.get('http://localhost:6260/api/health/status');
    if (response.ok()) {
      const data = await response.json();
      console.log('[Health] Status:', JSON.stringify(data).substring(0, 300));

      // Check if gemini provider is listed
      const hasGemini = JSON.stringify(data).toLowerCase().includes('gemini');
      console.log('[Health] Gemini provider detected:', hasGemini);
    }

    // Navigate to health page
    await page.goto('http://localhost:6260/health');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/gemini-04-health-page.png',
      fullPage: true,
    });
  });

  test('n8n - Check Workflow Automation Status', async ({ page }) => {
    // Check n8n health
    const healthResponse = await page.request.get('http://localhost:5678/healthz');
    expect(healthResponse.ok()).toBe(true);

    const healthData = await healthResponse.json();
    console.log('[n8n] Health:', healthData);

    // Try to access n8n (may require login)
    await page.goto('http://localhost:5678');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/gemini-05-n8n-page.png',
      fullPage: true,
    });
  });

  test('bolt.diy - Check Docker Status', async ({ page }) => {
    // Check if bolt.diy is running (default port 5173 or 3000)
    let boltRunning = false;
    let boltPort = 5173;

    for (const port of [5173, 3000, 3001]) {
      try {
        const response = await page.request.get(`http://localhost:${port}`, {
          timeout: 5000,
        });
        if (response.ok() || response.status() === 200) {
          boltRunning = true;
          boltPort = port;
          break;
        }
      } catch {
        continue;
      }
    }

    console.log('[bolt.diy] Running:', boltRunning, 'Port:', boltPort);

    if (boltRunning) {
      await page.goto(`http://localhost:${boltPort}`);
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: 'temp-ing/gemini-06-bolt-diy-page.png',
        fullPage: true,
      });
    } else {
      // Check Docker status for bolt.diy
      console.log('[bolt.diy] Not running on standard ports');
    }
  });

  test('API Integration - Full Gemini Keys Flow', async ({ page }) => {
    // 1. Get initial stats
    const statsResponse = await page.request.get('http://localhost:6260/api/gemini-keys/stats');
    const statsData = await statsResponse.json();
    console.log('[1] Initial stats:', statsData.stats);

    // 2. Get full status
    const statusResponse = await page.request.get('http://localhost:6260/api/gemini-keys/status');
    const statusData = await statusResponse.json();
    console.log('[2] Keys count:', statusData.keys?.length || 0);

    // 3. Test mark-limited endpoint (if keys exist)
    if (statusData.keys?.length > 0) {
      const limitResponse = await page.request.post('http://localhost:6260/api/gemini-keys/mark-limited', {
        data: {
          index: 0,
          error: 'Test rate limit',
          cooldownMs: 5000, // 5 seconds for testing
        },
      });

      if (limitResponse.ok()) {
        console.log('[3] Mark limited response:', await limitResponse.json());

        // Wait a moment
        await page.waitForTimeout(1000);

        // Check status again
        const newStatsResponse = await page.request.get('http://localhost:6260/api/gemini-keys/stats');
        const newStats = await newStatsResponse.json();
        console.log('[4] Stats after limit:', newStats.stats);

        // Reset
        const resetResponse = await page.request.post('http://localhost:6260/api/gemini-keys/reset');
        console.log('[5] Reset response:', await resetResponse.json());
      }
    }

    // Final screenshot
    await page.goto('http://localhost:6260/');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: 'temp-ing/gemini-07-final-dashboard.png',
      fullPage: true,
    });
  });
});
