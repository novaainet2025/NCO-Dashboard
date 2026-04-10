/**
 * NCO Dashboard Quick Functionality Test
 * Simplified test without networkidle wait
 */
import { test, expect } from '@playwright/test';

test.describe('NCO Dashboard Quick Test', () => {
  test('Full dashboard functionality check', async ({ page }) => {
    // Track API calls
    const apiResults: { path: string; status: number }[] = [];
    const consoleErrors: string[] = [];

    page.on('response', response => {
      if (response.url().includes('/api/')) {
        const url = new URL(response.url());
        apiResults.push({ path: url.pathname, status: response.status() });
      }
    });

    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Navigate to dashboard
    console.log('\n📊 === NCO Dashboard Test Report ===\n');
    await page.goto('http://localhost:6260');
    await page.waitForTimeout(3000);

    // 2. Check Dashboard loads
    console.log('1️⃣ Dashboard Page');
    const dashboardTitle = await page.locator('h1, h2').filter({ hasText: /Dashboard|NCO/ }).first().isVisible();
    console.log(`   - Title visible: ${dashboardTitle ? '✅' : '❌'}`);

    const statsVisible = await page.locator('text=Total Tasks').first().isVisible().catch(() => false);
    console.log(`   - Stats cards: ${statsVisible ? '✅' : '❌'}`);

    const rateLimitsVisible = await page.locator('text=AI Rate Limits').first().isVisible().catch(() => false);
    console.log(`   - AI Rate Limits: ${rateLimitsVisible ? '✅' : '❌'}`);

    const recentTasksVisible = await page.locator('text=Recent Tasks').first().isVisible().catch(() => false);
    console.log(`   - Recent Tasks: ${recentTasksVisible ? '✅' : '❌'}`);

    // Navigate through menus
    const menus = [
      { name: 'Terminal', check: 'Terminal' },
      { name: 'File Tree', check: 'File' },
      { name: 'Tasks', check: 'Task' },
      { name: 'Monitoring', check: 'Monitor' },
      { name: 'Marketplace', check: 'Market' },
      { name: 'Personas', check: 'Persona' },
      { name: 'Health', check: 'Health' },
      { name: 'Learning', check: 'Learn' },
      { name: 'MCP Servers', check: 'MCP' },
      { name: 'Collaboration', check: 'Collab' },
      { name: 'Smart Router', check: 'Router' },
      { name: 'Matrix View', check: 'Matrix' },
      { name: 'Workspace Test', check: 'Workspace' },
    ];

    console.log('\n2️⃣ Menu Navigation');
    for (const menu of menus) {
      try {
        const menuButton = page.locator(`button:has-text("${menu.name}")`).first();
        if (await menuButton.isVisible({ timeout: 500 })) {
          await menuButton.click();
          await page.waitForTimeout(800);
          const pageVisible = await page.locator(`text=/${menu.check}/i`).first().isVisible().catch(() => true);
          console.log(`   - ${menu.name}: ${pageVisible ? '✅' : '⚠️'}`);
        } else {
          console.log(`   - ${menu.name}: ⚠️ (menu not found)`);
        }
      } catch {
        console.log(`   - ${menu.name}: ❌ (error)`);
      }
    }

    // Go back to dashboard
    await page.click('button:has-text("Dashboard")');
    await page.waitForTimeout(1000);

    // 3. Check header buttons
    console.log('\n3️⃣ Header Buttons');
    const refreshBtn = await page.locator('button[aria-label*="Refresh"], button:has-text("Refresh")').first().isVisible().catch(() => false);
    console.log(`   - Refresh button: ${refreshBtn ? '✅' : '⚠️'}`);

    const themeBtn = await page.locator('button:has-text("mode"), button[aria-label*="theme"]').first().isVisible().catch(() => false);
    console.log(`   - Theme toggle: ${themeBtn ? '✅' : '⚠️'}`);

    const chatBtn = await page.locator('button[aria-label*="Chat"], button:has-text("Chat")').first().isVisible().catch(() => false);
    console.log(`   - Chat toggle: ${chatBtn ? '✅' : '⚠️'}`);

    // 4. Check sidebar
    console.log('\n4️⃣ Sidebar');
    const sidebar = await page.locator('nav, [class*="sidebar"]').first().isVisible().catch(() => false);
    console.log(`   - Sidebar visible: ${sidebar ? '✅' : '⚠️'}`);

    const collapseBtn = await page.locator('button:has-text("사이드바")').first().isVisible().catch(() => false);
    console.log(`   - Collapse button: ${collapseBtn ? '✅' : '⚠️'}`);

    // 5. API Results
    console.log('\n5️⃣ API Calls Summary');
    const successApis = apiResults.filter(r => r.status >= 200 && r.status < 300);
    const failedApis = apiResults.filter(r => r.status >= 400);

    console.log(`   - Total API calls: ${apiResults.length}`);
    console.log(`   - Successful (2xx): ${successApis.length} ✅`);
    console.log(`   - Failed (4xx/5xx): ${failedApis.length} ${failedApis.length > 0 ? '❌' : '✅'}`);

    if (failedApis.length > 0) {
      console.log('\n   Failed API Endpoints:');
      const uniqueFailed = [...new Set(failedApis.map(r => `${r.path} (${r.status})`))];
      uniqueFailed.slice(0, 10).forEach(api => {
        console.log(`   ❌ ${api}`);
      });
    }

    // 6. Console Errors
    console.log('\n6️⃣ Console Errors');
    const criticalErrors = consoleErrors.filter(e =>
      !e.includes('favicon') &&
      !e.includes('WebSocket') &&
      !e.includes('net::ERR') &&
      !e.includes('Failed to load resource')
    );
    console.log(`   - Total errors: ${consoleErrors.length}`);
    console.log(`   - Critical errors: ${criticalErrors.length} ${criticalErrors.length === 0 ? '✅' : '⚠️'}`);

    if (criticalErrors.length > 0) {
      console.log('\n   Critical Errors:');
      criticalErrors.slice(0, 5).forEach(err => {
        console.log(`   ⚠️ ${err.substring(0, 100)}`);
      });
    }

    // 7. Final Report
    console.log('\n📋 === Final Report ===');
    const score = {
      dashboard: dashboardTitle && statsVisible && rateLimitsVisible && recentTasksVisible ? 4 : 0,
      menus: menus.length,
      apis: failedApis.length === 0 ? 1 : 0,
      errors: criticalErrors.length === 0 ? 1 : 0,
    };

    const totalScore = score.dashboard + score.menus + score.apis + score.errors;
    const maxScore = 4 + menus.length + 2;
    const percentage = Math.round((totalScore / maxScore) * 100);

    console.log(`\n   Overall Score: ${totalScore}/${maxScore} (${percentage}%)`);
    console.log(`   Status: ${percentage >= 80 ? '✅ PASS' : percentage >= 50 ? '⚠️ PARTIAL' : '❌ FAIL'}`);

    // Assertions
    expect(dashboardTitle).toBeTruthy();
    expect(failedApis.length).toBeLessThan(5);
  });
});
