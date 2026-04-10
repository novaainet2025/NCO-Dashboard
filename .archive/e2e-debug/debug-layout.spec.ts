import { test, expect } from '@playwright/test';

test('Debug Files + Diagram layout', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/file-tree');
  await page.waitForTimeout(3000);

  // Disable Editor
  const editorBtn = page
    .locator('button')
    .filter({ hasText: /Editor|편집기/ })
    .first();
  if ((await editorBtn.getAttribute('class'))?.includes('bg-green')) {
    await editorBtn.click();
    await page.waitForTimeout(300);
  }

  // Disable Terminal
  const terminalBtn = page
    .locator('button')
    .filter({ hasText: /Terminal|터미널/ })
    .first();
  if ((await terminalBtn.getAttribute('class'))?.includes('bg-purple')) {
    await terminalBtn.click();
    await page.waitForTimeout(300);
  }

  // Enable Diagram
  const diagramBtn = page
    .locator('button')
    .filter({ hasText: /Diagram|다이어그램/ })
    .first();
  if (!(await diagramBtn.getAttribute('class'))?.includes('bg-indigo')) {
    await diagramBtn.click();
    await page.waitForTimeout(300);
  }

  await page.waitForTimeout(2000);

  // Debug: Get all elements with bg-gray-900
  const diagramPanels = await page.locator('[class*="bg-gray-900"]').all();
  console.log('Elements with bg-gray-900:', diagramPanels.length);

  for (let i = 0; i < Math.min(diagramPanels.length, 5); i++) {
    const el = diagramPanels[i];
    const box = await el.boundingBox();
    const classes = await el.getAttribute('class');
    console.log(
      `Element ${i}: ${box?.width}x${box?.height} classes: ${classes?.substring(0, 80)}...`
    );
  }

  // Look for flex-1 class specifically
  const flexElements = await page.locator('[class*="flex-1"]').all();
  console.log('Elements with flex-1:', flexElements.length);

  // Find the main content wrapper
  const mainWrapper = page.locator('.flex-1.flex.overflow-hidden').first();
  const mainBox = await mainWrapper.boundingBox();
  console.log('Main wrapper:', mainBox);

  // Find DiagramPanel specifically - look for "Diagram Visualization" header
  const diagramHeader = page.locator('text=Diagram Visualization, text=다이어그램 시각화').first();
  const headerParent = diagramHeader.locator('..').locator('..');
  const headerBox = await diagramHeader.boundingBox();
  console.log('Diagram header:', headerBox);

  // Go up to find the main diagram panel container
  const diagramContainer = page.locator('.h-full.flex.flex-col.bg-gray-900.border-l').first();
  const containerBox = await diagramContainer.boundingBox();
  const containerClasses = await diagramContainer.getAttribute('class');
  console.log('Diagram container:', containerBox);
  console.log('Container classes:', containerClasses);

  await page.screenshot({ path: 'debug-layout.png', fullPage: true });
});
