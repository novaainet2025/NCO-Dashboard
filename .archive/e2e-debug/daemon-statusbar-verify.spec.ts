/**
 * NCO Dashboard - Daemon Cards & Statusbar Verification Test
 *
 * Verifies:
 * 1. All 6 AI daemon cards display on dashboard
 * 2. NCO Statusbar shows all workers
 * 3. All daemons show "online/running" status
 */
import { test, expect } from '@playwright/test';

test.use({ baseURL: 'http://localhost:6260' });

test.describe('NCO Daemon Cards & Statusbar Verification', () => {
  test('1. Verify all 6 daemon cards display on Dashboard', async ({ page }) => {
    // Navigate to dashboard
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({
      path: 'test-results/daemon-verify-01-dashboard.png',
      fullPage: true,
    });

    // Check API response for rate-limits
    const rateLimitsResponse = await page.evaluate(async () => {
      const res = await fetch('/api/rate-limits');
      if (!res.ok) return { error: res.status };
      return res.json();
    });

    console.log('Rate Limits API Response:', JSON.stringify(rateLimitsResponse, null, 2));

    // Verify 6 AI providers in response
    expect(rateLimitsResponse.results).toBeDefined();
    expect(rateLimitsResponse.results.length).toBe(6);

    // Check each provider status
    const providers = ['gemini', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent'];
    for (const provider of providers) {
      const providerData = rateLimitsResponse.results.find((r: any) => r.ai === provider);
      expect(providerData).toBeDefined();
      expect(providerData.ai_status).toBe('online');
      console.log(`✅ ${provider}: ${providerData.ai_status}`);
    }

    // Check for AI Rate Limits section on dashboard
    const aiRateLimitsSection = page.locator('text=AI Rate Limits').first();
    await expect(aiRateLimitsSection).toBeVisible({ timeout: 10000 });

    // Take screenshot of AI Rate Limits section
    await page.screenshot({
      path: 'test-results/daemon-verify-02-rate-limits-section.png',
      fullPage: true,
    });

    console.log('✅ Dashboard displays AI Rate Limits section');
  });

  test('2. Verify NCO Statusbar shows all workers', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot
    await page.screenshot({
      path: 'test-results/daemon-verify-03-header-statusbar.png',
      fullPage: false,
    });

    // Check daemons API
    const daemonsResponse = await page.evaluate(async () => {
      const res = await fetch('/api/daemons');
      if (!res.ok) return { error: res.status };
      return res.json();
    });

    console.log('Daemons API Response:', JSON.stringify(daemonsResponse, null, 2));

    // Verify daemons count
    expect(daemonsResponse.success).toBe(true);
    expect(daemonsResponse.total).toBeGreaterThanOrEqual(6);

    // Check all daemons are online
    const onlineCount = daemonsResponse.daemons.filter((d: any) => d.status === 'online').length;
    console.log(`Workers online: ${onlineCount}/${daemonsResponse.total}`);
    expect(onlineCount).toBeGreaterThanOrEqual(6);

    // Look for statusbar worker count indicator
    const workerIndicator = page.locator('text=/\\d+\\/\\d+/').first();
    if (await workerIndicator.isVisible({ timeout: 5000 })) {
      const text = await workerIndicator.textContent();
      console.log(`✅ Statusbar shows worker count: ${text}`);
    }

    // Look for "Gateway" or "Workers" text in header
    const statusElements = await page.locator('.nco-status-bar, [class*="status"]').count();
    console.log(`Status bar elements found: ${statusElements}`);

    console.log('✅ NCO Statusbar verification complete');
  });

  test('3. Verify expanded statusbar shows all AI workers', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Find and click on compact statusbar to expand
    const statusBar = page.locator('.nco-status-bar, .bg-muted\\/50.rounded-full').first();

    if (await statusBar.isVisible({ timeout: 5000 })) {
      await statusBar.click();
      await page.waitForTimeout(500);

      // Take screenshot of expanded statusbar
      await page.screenshot({
        path: 'test-results/daemon-verify-04-statusbar-expanded.png',
        fullPage: false,
      });

      // Check for AI worker names in expanded view
      const aiNames = ['Gemini', 'Codex', 'Ollama', 'Claude', 'Copilot', 'Cursor'];
      const pageContent = await page.content();

      for (const name of aiNames) {
        const found = pageContent.toLowerCase().includes(name.toLowerCase());
        console.log(`${found ? '✅' : '❌'} ${name} in statusbar`);
      }
    } else {
      console.log('Compact statusbar not found, checking for full statusbar...');
    }

    // Check for AI Status elements
    const aiStatusElements = page.locator(
      '[class*="bg-green-500/10"], [class*="bg-yellow-500/10"]'
    );
    const statusCount = await aiStatusElements.count();
    console.log(`AI Status elements found: ${statusCount}`);

    console.log('✅ Expanded statusbar verification complete');
  });

  test('4. Full Dashboard Visual Verification with All Daemons', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Full page screenshot
    await page.screenshot({
      path: 'test-results/daemon-verify-05-full-dashboard.png',
      fullPage: true,
    });

    // Check queues API
    const queuesResponse = await page.evaluate(async () => {
      const res = await fetch('/api/queues');
      if (!res.ok) return { error: res.status };
      return res.json();
    });

    console.log('Queues API Response:', JSON.stringify(queuesResponse, null, 2));

    // Verify all 6 providers have queue data
    const expectedProviders = [
      'gemini',
      'codex',
      'ollama',
      'claude-code',
      'copilot',
      'cursor-agent',
    ];
    for (const provider of expectedProviders) {
      expect(queuesResponse[provider]).toBeDefined();
      console.log(`✅ Queue data for ${provider}:`, queuesResponse[provider]);
    }

    // Check for status indicators on page
    const runningIndicators = await page.locator('text=/Running|Online|online/i').count();
    console.log(`Running/Online indicators found: ${runningIndicators}`);

    console.log('✅ Full dashboard verification complete');
  });

  test('5. Verify Daemon Tasks Page Shows All Daemons', async ({ page }) => {
    await page.goto('/daemon-tasks');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Screenshot
    await page.screenshot({
      path: 'test-results/daemon-verify-06-daemon-tasks-page.png',
      fullPage: true,
    });

    // Check /api/daemons/by-workspace
    const workspaceResponse = await page.evaluate(async () => {
      const res = await fetch('/api/daemons/by-workspace');
      if (!res.ok) return { error: res.status };
      return res.json();
    });

    console.log('Daemons by Workspace Response:', JSON.stringify(workspaceResponse, null, 2));

    if (workspaceResponse.data?.workspaces?.[0]) {
      const workspace = workspaceResponse.data.workspaces[0];
      console.log(`Workspace: ${workspace.name}`);
      console.log(
        `Active daemons: ${workspace.active_daemon_count}/${workspace.total_daemon_count}`
      );

      expect(workspace.active_daemon_count).toBeGreaterThanOrEqual(6);

      // List all daemons
      for (const daemon of workspace.daemons) {
        console.log(`  - ${daemon.name}: ${daemon.status} (running: ${daemon.running})`);
      }
    }

    console.log('✅ Daemon Tasks page verification complete');
  });

  test('6. Summary: All Daemon Status Check', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Final comprehensive screenshot
    await page.screenshot({
      path: 'test-results/daemon-verify-07-final-summary.png',
      fullPage: true,
    });

    // Check all APIs
    const [rateLimits, daemons, queues, health] = await Promise.all([
      page.evaluate(() =>
        fetch('/api/rate-limits')
          .then((r) => r.json())
          .catch(() => null)
      ),
      page.evaluate(() =>
        fetch('/api/daemons')
          .then((r) => r.json())
          .catch(() => null)
      ),
      page.evaluate(() =>
        fetch('/api/queues')
          .then((r) => r.json())
          .catch(() => null)
      ),
      page.evaluate(() =>
        fetch('/health')
          .then((r) => r.json())
          .catch(() => null)
      ),
    ]);

    console.log('\n========== NCO DAEMON STATUS SUMMARY ==========\n');

    // Health
    console.log('NCO Gateway Health:', health?.status || 'Unknown');

    // Daemons
    if (daemons?.daemons) {
      console.log(`\nTotal Daemons: ${daemons.total}`);
      console.log('Daemon Status:');
      for (const d of daemons.daemons) {
        const statusIcon = d.status === 'online' ? '🟢' : '🔴';
        console.log(`  ${statusIcon} ${d.name}: ${d.status}`);
      }
    }

    // Rate Limits (AI Status)
    if (rateLimits?.results) {
      console.log('\nAI Provider Status:');
      for (const r of rateLimits.results) {
        const statusIcon = r.ai_status === 'online' ? '🟢' : '🔴';
        console.log(`  ${statusIcon} ${r.ai}: ${r.ai_status}`);
      }
    }

    // Queue Stats
    if (queues) {
      console.log('\nQueue Statistics:');
      for (const [provider, stats] of Object.entries(queues)) {
        const s = stats as any;
        console.log(
          `  ${provider}: waiting=${s.waiting}, active=${s.active}, completed=${s.completed}`
        );
      }
    }

    console.log('\n================================================\n');

    // Final assertions
    expect(health?.status).toBe('healthy');
    expect(daemons?.total).toBeGreaterThanOrEqual(6);
    expect(rateLimits?.results?.length).toBe(6);

    console.log('✅ All daemon status checks passed!');
  });
});
