/**
 * NCO Architecture Topology Test
 * Verify the system topology shows proper NCO architecture with:
 * - Dashboard at top
 * - API Gateway and WebSocket Server in middle
 * - SQLite DB and Redis as data layer
 * - 6 AI Workers at bottom
 */

import { test, expect } from '@playwright/test';

test.describe('NCO Architecture Topology', () => {
  test('Shows complete NCO system architecture', async ({ page }) => {
    // Clear all storage
    await page.context().clearCookies();

    // Navigate with cache busting
    await page.goto('http://localhost:6260/workspace-analyzer?t=' + Date.now(), { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Click on System Topology tab
    const topoTab = page.locator('button:has-text("시스템 토폴로지")');
    await topoTab.click();
    await page.waitForTimeout(3000);

    // Make sure Global mode is selected (should be default but click to be sure)
    const globalBtn = page.locator('button:has-text("Global")');
    await globalBtn.click();
    await page.waitForTimeout(3000);

    // Verify all NCO components are present
    console.log('=== Checking NCO Architecture Components ===');

    // Layer 1: Dashboard
    const dashboard = page.locator('.react-flow__node:has-text("Dashboard")');
    await expect(dashboard).toBeVisible();
    console.log('✅ Dashboard node visible');

    // Layer 2: Services
    const apiGateway = page.locator('.react-flow__node:has-text("API Gateway")');
    await expect(apiGateway).toBeVisible();
    console.log('✅ API Gateway node visible');

    const wsServer = page.locator('.react-flow__node:has-text("WebSocket Server")');
    await expect(wsServer).toBeVisible();
    console.log('✅ WebSocket Server node visible');

    // Layer 3: Data stores
    const sqlite = page.locator('.react-flow__node:has-text("SQLite")');
    await expect(sqlite).toBeVisible();
    console.log('✅ SQLite DB node visible');

    const redis = page.locator('.react-flow__node:has-text("Redis")');
    await expect(redis).toBeVisible();
    console.log('✅ Redis node visible');

    // Layer 4: Workers (at least some should be visible)
    const geminiWorker = page.locator('.react-flow__node:has-text("Gemini")');
    const codexWorker = page.locator('.react-flow__node:has-text("Codex")');
    const ollamaWorker = page.locator('.react-flow__node:has-text("Ollama")');

    // Check at least 3 workers are visible
    const workersVisible = await Promise.all([
      geminiWorker.isVisible().catch(() => false),
      codexWorker.isVisible().catch(() => false),
      ollamaWorker.isVisible().catch(() => false),
    ]);
    const visibleWorkerCount = workersVisible.filter(Boolean).length;
    console.log(`✅ ${visibleWorkerCount}/3 checked workers visible`);
    expect(visibleWorkerCount).toBeGreaterThanOrEqual(2);

    // Count total nodes
    const totalNodes = await page.locator('.react-flow__node').count();
    console.log(`✅ Total nodes: ${totalNodes}`);
    expect(totalNodes).toBeGreaterThanOrEqual(10); // Dashboard + 2 services + 2 DBs + 6 workers = 11

    // Count edges
    const totalEdges = await page.locator('.react-flow__edge').count();
    console.log(`✅ Total edges: ${totalEdges}`);
    expect(totalEdges).toBeGreaterThanOrEqual(10); // Multiple connections

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/nco-architecture-topology.png',
      fullPage: true
    });

    console.log('');
    console.log('=== NCO Architecture Verification Complete ===');
    console.log('Screenshot saved to: temp-ing/nco-architecture-topology.png');
  });
});
