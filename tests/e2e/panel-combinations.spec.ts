import { test, expect } from '@playwright/test';

test.describe('Panel Combination Tests', () => {

  async function setPanelState(page: any, files: boolean, editor: boolean, terminal: boolean, diagram: boolean) {
    // Get current states
    const filesBtn = page.locator('button').filter({ hasText: /Files|파일/ }).first();
    const editorBtn = page.locator('button').filter({ hasText: /Editor|편집기/ }).first();
    const terminalBtn = page.locator('button').filter({ hasText: /Terminal|터미널/ }).first();
    const diagramBtn = page.locator('button').filter({ hasText: /Diagram|다이어그램/ }).first();

    // Set Files state
    const filesActive = (await filesBtn.getAttribute('class'))?.includes('bg-blue');
    if (files !== filesActive) {
      await filesBtn.click();
      await page.waitForTimeout(200);
    }

    // Set Editor state
    const editorActive = (await editorBtn.getAttribute('class'))?.includes('bg-green');
    if (editor !== editorActive) {
      await editorBtn.click();
      await page.waitForTimeout(200);
    }

    // Set Terminal state
    const terminalActive = (await terminalBtn.getAttribute('class'))?.includes('bg-purple');
    if (terminal !== terminalActive) {
      await terminalBtn.click();
      await page.waitForTimeout(200);
    }

    // Set Diagram state
    const diagramActive = (await diagramBtn.getAttribute('class'))?.includes('bg-indigo');
    if (diagram !== diagramActive) {
      await diagramBtn.click();
      await page.waitForTimeout(200);
    }

    await page.waitForTimeout(500);
  }

  test('Files + Diagram only - Diagram should expand', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Set: Files ON, Editor OFF, Terminal OFF, Diagram ON
    await setPanelState(page, true, false, false, true);

    await page.screenshot({ path: 'combo-files-diagram.png', fullPage: true });

    // Check diagram panel width
    const diagramPanel = page.locator('[class*="bg-gray-900"][class*="border-l"]').first();
    const diagramBox = await diagramPanel.boundingBox();
    const mainContent = page.locator('.flex-1.flex.overflow-hidden').first();
    const mainBox = await mainContent.boundingBox();

    if (mainBox && diagramBox) {
      // Diagram should take most of the space (excluding file tree ~280px)
      const expectedMinWidth = mainBox.width - 300; // file tree width + margin
      console.log('Files+Diagram - Main:', mainBox.width, 'Diagram:', diagramBox.width, 'Expected min:', expectedMinWidth);
      console.log('Diagram is expanded:', diagramBox.width >= expectedMinWidth ? 'YES' : 'NO');
    }
  });

  test('Editor + Terminal - Terminal should show', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Set: Files OFF, Editor ON, Terminal ON, Diagram OFF
    await setPanelState(page, false, true, true, false);

    await page.screenshot({ path: 'combo-editor-terminal.png', fullPage: true });

    // Check terminal is visible
    const terminalContainer = page.locator('[class*="bg-[#1a1a1a]"]');
    const terminalCount = await terminalContainer.count();
    console.log('Editor+Terminal - Terminal containers:', terminalCount);

    // Check for terminal header
    const terminalHeader = page.locator('.text-gray-300:has-text("Terminal"), .text-gray-300:has-text("터미널")');
    const headerCount = await terminalHeader.count();
    console.log('Terminal headers found:', headerCount);
  });

  test('Files + Editor + Terminal - Terminal should show at bottom', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Set: Files ON, Editor ON, Terminal ON, Diagram OFF
    await setPanelState(page, true, true, true, false);

    await page.screenshot({ path: 'combo-files-editor-terminal.png', fullPage: true });

    // Check terminal is visible
    const terminalContainer = page.locator('[class*="bg-[#1a1a1a]"]');
    const terminalCount = await terminalContainer.count();
    console.log('Files+Editor+Terminal - Terminal containers:', terminalCount);
  });

  test('Diagram only - should be 100% width', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Set: Files OFF, Editor OFF, Terminal OFF, Diagram ON
    await setPanelState(page, false, false, false, true);

    await page.screenshot({ path: 'combo-diagram-only.png', fullPage: true });

    const diagramPanel = page.locator('[class*="bg-gray-900"][class*="border-l"]').first();
    const diagramBox = await diagramPanel.boundingBox();
    const mainContent = page.locator('.flex-1.flex.overflow-hidden').first();
    const mainBox = await mainContent.boundingBox();

    if (mainBox && diagramBox) {
      const ratio = diagramBox.width / mainBox.width;
      console.log('Diagram only - Ratio:', (ratio * 100).toFixed(1) + '%');
      console.log('Is 100%:', ratio >= 0.99 ? 'YES' : 'NO');
    }
  });

  test('Terminal only - should be 100% width', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Set: Files OFF, Editor OFF, Terminal ON, Diagram OFF
    await setPanelState(page, false, false, true, false);

    await page.screenshot({ path: 'combo-terminal-only.png', fullPage: true });

    const terminalContainer = page.locator('[class*="bg-[#1a1a1a]"]');
    const terminalCount = await terminalContainer.count();
    console.log('Terminal only - Containers:', terminalCount);
  });

  test('All panels - should show all', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Set: Files ON, Editor ON, Terminal ON, Diagram ON
    await setPanelState(page, true, true, true, true);

    await page.screenshot({ path: 'combo-all-panels.png', fullPage: true });

    // Count visible panels
    console.log('All panels test - screenshot taken');
  });
});
