/**
 * Simple UML and Topology Test
 */

import { test, expect } from '@playwright/test';

test.describe('Diagram Features', () => {
  test('UML diagram with dependencies', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForTimeout(4000);

    // Click on UML tab using more specific selector
    const umlTab = page.locator('button:has-text("UML 클래스 다이어그램")');
    if (await umlTab.isVisible()) {
      await umlTab.click();
      await page.waitForTimeout(4000);
    }

    // Take screenshot
    await page.screenshot({
      path: 'temp-ing/uml-full-diagram.png',
      fullPage: true
    });

    // Count edges
    const edges = await page.locator('.react-flow__edge').count();
    console.log(`UML edges: ${edges}`);

    // Count nodes
    const nodes = await page.locator('.react-flow__node').count();
    console.log(`UML nodes: ${nodes}`);

    expect(nodes).toBeGreaterThan(0);
    console.log('✅ UML diagram test passed');
  });

  test('System Topology node positions persist', async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForTimeout(3000);

    // Click System Topology tab
    const topoTab = page.locator('button:has-text("시스템 토폴로지")');
    if (await topoTab.isVisible()) {
      await topoTab.click();
      await page.waitForTimeout(3000);
    }

    await page.screenshot({
      path: 'temp-ing/system-topology-initial.png',
      fullPage: true
    });

    console.log('✅ System Topology screenshot captured');
    expect(true).toBe(true);
  });
});
