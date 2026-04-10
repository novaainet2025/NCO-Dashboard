/**
 * Topology Comparison Test
 * Compare /topology vs /workspace-analyzer system topology
 */

import { test } from '@playwright/test';

test('Compare topology pages', async ({ page }) => {
  // Screenshot 1: /topology page (standalone)
  await page.goto('http://localhost:6260/topology');
  await page.waitForSelector('.react-flow__node', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/compare-topology-standalone.png', fullPage: true });
  console.log('✅ Standalone /topology captured');

  // Screenshot 2: /workspace-analyzer system topology tab
  await page.goto('http://localhost:6260/workspace-analyzer');
  await page.waitForTimeout(2000);
  const topoTab = page.locator('button:has-text("시스템 토폴로지")');
  await topoTab.click();
  await page.waitForSelector('.react-flow__node', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/compare-topology-analyzer.png', fullPage: true });
  console.log('✅ Workspace analyzer system topology captured');
});
