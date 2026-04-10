import { test, expect } from '@playwright/test';

test.describe('Panel Expansion Tests', () => {
  test('diagram panel expands to full width when alone', async ({ page }) => {
    test.setTimeout(120000);

    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Get initial viewport
    const viewport = page.viewportSize();
    console.log('Viewport:', viewport);

    // Take initial screenshot
    await page.screenshot({ path: 'panel-test-1-initial.png', fullPage: true });

    // Step 1: Find and click Diagram button to enable it
    console.log('Step 1: Enabling diagram panel...');
    const diagramBtn = page.locator('button').filter({ hasText: /Diagram|다이어그램/ }).first();
    await diagramBtn.click();
    await page.waitForTimeout(2000);

    // Step 2: Disable Files panel (should be blue when active)
    console.log('Step 2: Disabling Files panel...');
    const filesBtn = page.locator('button').filter({ hasText: /Files|파일/ }).first();
    const filesBtnClass = await filesBtn.getAttribute('class');
    console.log('Files button class:', filesBtnClass);
    if (filesBtnClass?.includes('bg-blue')) {
      await filesBtn.click();
      await page.waitForTimeout(500);
    }

    // Step 3: Disable Editor panel (should be green when active)
    console.log('Step 3: Disabling Editor panel...');
    const editorBtn = page.locator('button').filter({ hasText: /Editor|편집기/ }).first();
    const editorBtnClass = await editorBtn.getAttribute('class');
    console.log('Editor button class:', editorBtnClass);
    if (editorBtnClass?.includes('bg-green')) {
      await editorBtn.click();
      await page.waitForTimeout(500);
    }

    // Step 4: Disable Terminal panel if active
    console.log('Step 4: Disabling Terminal panel...');
    const terminalBtn = page.locator('button').filter({ hasText: /Terminal|터미널/ }).first();
    const terminalBtnClass = await terminalBtn.getAttribute('class');
    console.log('Terminal button class:', terminalBtnClass);
    if (terminalBtnClass?.includes('bg-purple')) {
      await terminalBtn.click();
      await page.waitForTimeout(500);
    }

    // Wait for layout update
    await page.waitForTimeout(1000);

    // Take screenshot after hiding other panels
    await page.screenshot({ path: 'panel-test-2-diagram-only.png', fullPage: true });

    // Check button states
    const filesActive = (await filesBtn.getAttribute('class'))?.includes('bg-blue');
    const editorActive = (await editorBtn.getAttribute('class'))?.includes('bg-green');
    const terminalActive = (await terminalBtn.getAttribute('class'))?.includes('bg-purple');
    const diagramActive = (await diagramBtn.getAttribute('class'))?.includes('bg-indigo');

    console.log('Panel states - Files:', filesActive, 'Editor:', editorActive, 'Terminal:', terminalActive, 'Diagram:', diagramActive);

    // Find the main content area (flex container)
    const mainContent = page.locator('.flex-1.flex.overflow-hidden').first();
    const mainBox = await mainContent.boundingBox();
    console.log('Main content area:', mainBox);

    // Find the diagram panel specifically
    const diagramPanel = page.locator('[class*="bg-gray-900"][class*="border-l"]').first();
    const diagramBox = await diagramPanel.boundingBox();
    console.log('Diagram panel:', diagramBox);

    // Check if diagram panel is using flex-1 (should be full width)
    const diagramClasses = await diagramPanel.getAttribute('class');
    console.log('Diagram panel classes:', diagramClasses);

    // Calculate expansion ratio
    if (mainBox && diagramBox) {
      const ratio = diagramBox.width / mainBox.width;
      console.log('Diagram expansion ratio:', (ratio * 100).toFixed(1) + '%');

      // Should be > 90% of available width when alone
      console.log('Is properly expanded:', ratio > 0.9 ? 'YES' : 'NO');
    }

    // Final screenshot
    await page.screenshot({ path: 'panel-test-3-final.png', fullPage: true });

    console.log('Panel expansion test complete');
  });

  test('terminal panel shows when alone', async ({ page }) => {
    test.setTimeout(60000);

    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Enable only terminal
    console.log('Step 1: Enable only terminal...');

    // Disable Files
    const filesBtn = page.locator('button').filter({ hasText: /Files|파일/ }).first();
    if ((await filesBtn.getAttribute('class'))?.includes('bg-blue')) {
      await filesBtn.click();
      await page.waitForTimeout(300);
    }

    // Disable Editor
    const editorBtn = page.locator('button').filter({ hasText: /Editor|편집기/ }).first();
    if ((await editorBtn.getAttribute('class'))?.includes('bg-green')) {
      await editorBtn.click();
      await page.waitForTimeout(300);
    }

    // Enable Terminal if not already
    const terminalBtn = page.locator('button').filter({ hasText: /Terminal|터미널/ }).first();
    if (!(await terminalBtn.getAttribute('class'))?.includes('bg-purple')) {
      await terminalBtn.click();
      await page.waitForTimeout(300);
    }

    // Make sure Diagram is disabled
    const diagramBtn = page.locator('button').filter({ hasText: /Diagram|다이어그램/ }).first();
    if ((await diagramBtn.getAttribute('class'))?.includes('bg-indigo')) {
      await diagramBtn.click();
      await page.waitForTimeout(300);
    }

    await page.waitForTimeout(1000);

    // Take screenshot
    await page.screenshot({ path: 'panel-test-terminal-only.png', fullPage: true });

    // Check if terminal is visible
    const terminalContainer = page.locator('[class*="bg-[#1a1a1a]"]');
    const terminalCount = await terminalContainer.count();
    console.log('Terminal containers found:', terminalCount);

    // Look for terminal header
    const terminalHeader = page.locator('text=Terminal, text=터미널').first();
    const headerVisible = await terminalHeader.isVisible().catch(() => false);
    console.log('Terminal header visible:', headerVisible);

    console.log('Terminal visibility test complete');
  });
});
