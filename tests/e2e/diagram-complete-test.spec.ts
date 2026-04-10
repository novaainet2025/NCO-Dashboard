/**
 * Complete diagram features visual test
 */

import { test, expect } from '@playwright/test';

test('complete diagram feature verification', async ({ page }) => {
  // Navigate to file tree
  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Screenshot 1: Initial file tree page
  await page.screenshot({ path: 'temp-ing/diagram-complete-01-initial.png', fullPage: true });

  // Find and click the diagram button (has title containing Diagram or 다이어그램)
  const diagramBtn = page.locator('button[title*="Diagram"], button[title*="다이어그램"]').first();
  await expect(diagramBtn).toBeVisible({ timeout: 3000 });
  await diagramBtn.click();
  await page.waitForTimeout(1500);

  // Screenshot 2: Diagram panel opened with Dependencies tab
  await page.screenshot({ path: 'temp-ing/diagram-complete-02-dependencies.png', fullPage: true });

  // Verify Dependencies tab content
  const statsPanel = page.locator('text=Files:');
  await expect(statsPanel).toBeVisible({ timeout: 5000 });

  // Check minimap is visible
  const minimap = page.locator('.react-flow__minimap');
  await expect(minimap).toBeVisible({ timeout: 3000 });

  // Click on a node if available
  const node = page.locator('.react-flow__node').first();
  if (await node.isVisible()) {
    await node.click();
    await page.waitForTimeout(500);
    // Screenshot 3: Node detail panel
    await page.screenshot({ path: 'temp-ing/diagram-complete-03-node-detail.png', fullPage: true });
  }

  // Click UML tab
  const umlTab = page.locator('button').filter({ hasText: 'UML' });
  await umlTab.click();
  await page.waitForTimeout(500);

  // Screenshot 4: UML tab with scope options
  await page.screenshot({ path: 'temp-ing/diagram-complete-04-uml.png', fullPage: true });

  // Verify All/Selected scope buttons are visible
  const allBtn = page.locator('button').filter({ hasText: /전체|All/ }).first();
  const selectedBtn = page.locator('button').filter({ hasText: /선택|Selected/ }).first();
  await expect(allBtn).toBeVisible();
  await expect(selectedBtn).toBeVisible();

  // Click Structure tab
  const structureTab = page.locator('button').filter({ hasText: /Structure|구조/ });
  await structureTab.click();
  await page.waitForTimeout(500);

  // Screenshot 5: Structure tab with expandable tree
  await page.screenshot({ path: 'temp-ing/diagram-complete-05-structure.png', fullPage: true });

  // Check for Expand All button
  const expandAllBtn = page.locator('text=Expand All').or(page.locator('text=Expand'));
  const hasExpandBtn = await expandAllBtn.isVisible().catch(() => false);
  console.log(`Has Expand All button: ${hasExpandBtn}`);

  // Click AI Analysis tab
  const aiTab = page.locator('button').filter({ hasText: /AI Analysis|AI 분석/ });
  await aiTab.click();
  await page.waitForTimeout(500);

  // Screenshot 6: AI Analysis tab with provider selection
  await page.screenshot({ path: 'temp-ing/diagram-complete-06-ai-analysis.png', fullPage: true });

  // Verify AI provider buttons
  const claudeBtn = page.locator('button:has-text("claude-code")');
  const geminiBtn = page.locator('button:has-text("gemini")');
  await expect(claudeBtn).toBeVisible();
  await expect(geminiBtn).toBeVisible();

  // Verify Run Analysis button
  const runBtn = page.locator('button').filter({ hasText: /Run Analysis|분석 시작/ });
  await expect(runBtn).toBeVisible();

  // Close panel
  const closeBtn = page.locator('button[title="Close"]');
  if (await closeBtn.isVisible()) {
    await closeBtn.click();
    await page.waitForTimeout(300);
  }

  // Screenshot 7: Final state
  await page.screenshot({ path: 'temp-ing/diagram-complete-07-final.png', fullPage: true });

  console.log('All diagram features verified successfully!');
});
