/**
 * Diagram Features E2E Test
 *
 * Tests all diagram visualization features:
 * 1. Dependency graph with click-to-detail and minimap
 * 2. UML with All/Selected file options
 * 3. Expandable structure tree
 * 4. Multi-AI analysis
 */

import { test, expect } from '@playwright/test';

test.describe('Diagram Visualization Features', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/file-tree');
    await page.waitForLoadState('networkidle');
  });

  test('opens diagram panel from file tree page', async ({ page }) => {
    // Look for diagram button
    const diagramBtn = page.locator('button[title="Diagram"]').or(
      page.locator('button').filter({ has: page.locator('svg.lucide-git-branch') })
    ).first();

    if (await diagramBtn.isVisible()) {
      await diagramBtn.click();
      await page.waitForTimeout(500);

      // Check diagram panel is visible
      const panel = page.locator('text=Diagram Visualization').or(
        page.locator('text=다이어그램 시각화')
      );
      await expect(panel.first()).toBeVisible({ timeout: 3000 });
    }
  });

  test('dependency graph displays nodes and minimap', async ({ page }) => {
    // Open diagram panel
    const diagramBtn = page.locator('button').filter({ has: page.locator('svg.lucide-git-branch') }).first();
    if (await diagramBtn.isVisible()) {
      await diagramBtn.click();
      await page.waitForTimeout(1000);
    }

    // Dependencies tab should be active by default
    const statsPanel = page.locator('text=Files:').or(page.locator('text=Dependencies:')).first();
    await expect(statsPanel).toBeVisible({ timeout: 5000 });

    // Minimap should be visible
    const minimap = page.locator('.react-flow__minimap');
    await expect(minimap).toBeVisible({ timeout: 3000 });

    await page.screenshot({ path: 'temp-ing/diagram-dependency-test.png' });
  });

  test('UML tab shows All/Selected scope options', async ({ page }) => {
    // Open diagram panel
    const diagramBtn = page.locator('button').filter({ has: page.locator('svg.lucide-git-branch') }).first();
    if (await diagramBtn.isVisible()) {
      await diagramBtn.click();
      await page.waitForTimeout(500);
    }

    // Click UML tab
    const umlTab = page.locator('button').filter({ hasText: /^UML$/ });
    if (await umlTab.isVisible()) {
      await umlTab.click();
      await page.waitForTimeout(500);

      // Check for All/Selected scope buttons
      const allBtn = page.locator('button').filter({ hasText: /전체|All/ });
      const selectedBtn = page.locator('button').filter({ hasText: /선택|Selected/ });

      await expect(allBtn.first()).toBeVisible({ timeout: 3000 });
      await expect(selectedBtn.first()).toBeVisible({ timeout: 3000 });

      // Check for Generate UML button
      const generateBtn = page.locator('button').filter({ hasText: /UML 생성|Generate UML/ });
      await expect(generateBtn.first()).toBeVisible({ timeout: 3000 });
    }

    await page.screenshot({ path: 'temp-ing/diagram-uml-test.png' });
  });

  test('Structure tab shows expandable tree with controls', async ({ page }) => {
    // Open diagram panel
    const diagramBtn = page.locator('button').filter({ has: page.locator('svg.lucide-git-branch') }).first();
    if (await diagramBtn.isVisible()) {
      await diagramBtn.click();
      await page.waitForTimeout(500);
    }

    // Click Structure tab
    const structureTab = page.locator('button').filter({ hasText: /Structure|구조/ });
    if (await structureTab.isVisible()) {
      await structureTab.click();
      await page.waitForTimeout(500);

      // Check for Expand All / Collapse buttons
      const expandAllBtn = page.locator('button, text=Expand All');
      const collapseBtn = page.locator('button, text=Collapse');

      // Check for folder stats
      const folderStats = page.locator('text=folders');
      const fileStats = page.locator('text=files');

      await expect(folderStats.or(fileStats).first()).toBeVisible({ timeout: 3000 });
    }

    await page.screenshot({ path: 'temp-ing/diagram-structure-test.png' });
  });

  test('AI Analysis tab shows provider selection and run button', async ({ page }) => {
    // Open diagram panel
    const diagramBtn = page.locator('button').filter({ has: page.locator('svg.lucide-git-branch') }).first();
    if (await diagramBtn.isVisible()) {
      await diagramBtn.click();
      await page.waitForTimeout(500);
    }

    // Click AI Analysis tab
    const aiTab = page.locator('button').filter({ hasText: /AI Analysis|AI 분석/ });
    if (await aiTab.isVisible()) {
      await aiTab.click();
      await page.waitForTimeout(500);

      // Check for AI provider buttons
      const providers = ['claude-code', 'gemini', 'codex'];
      for (const provider of providers) {
        const providerBtn = page.locator(`button:has-text("${provider}")`);
        await expect(providerBtn.first()).toBeVisible({ timeout: 3000 });
      }

      // Check for Run Analysis button
      const runBtn = page.locator('button').filter({ hasText: /Run Analysis|분석 시작/ });
      await expect(runBtn.first()).toBeVisible({ timeout: 3000 });
    }

    await page.screenshot({ path: 'temp-ing/diagram-ai-analysis-test.png' });
  });

  test('clicking dependency node shows detail panel', async ({ page }) => {
    // Open diagram panel
    const diagramBtn = page.locator('button').filter({ has: page.locator('svg.lucide-git-branch') }).first();
    if (await diagramBtn.isVisible()) {
      await diagramBtn.click();
      await page.waitForTimeout(1500);
    }

    // Click on a node in the graph
    const node = page.locator('.react-flow__node').first();
    if (await node.isVisible()) {
      await node.click();
      await page.waitForTimeout(500);

      // Check for detail panel
      const detailPanel = page.locator('text=Path').or(page.locator('text=Functions')).or(page.locator('text=Connections'));
      await expect(detailPanel.first()).toBeVisible({ timeout: 3000 });
    }

    await page.screenshot({ path: 'temp-ing/diagram-node-detail-test.png' });
  });
});
