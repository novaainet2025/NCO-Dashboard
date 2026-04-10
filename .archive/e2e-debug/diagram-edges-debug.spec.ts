/**
 * Debug edge rendering
 */

import { test, expect } from '@playwright/test';

test('debug edge rendering', async ({ page }) => {
  const consoleLogs: string[] = [];

  page.on('console', (msg) => {
    const text = msg.text();
    if (
      text.includes('Dependency') ||
      text.includes('Graph') ||
      text.includes('edge') ||
      text.includes('Edge') ||
      text.includes('Data') ||
      text.includes('nodes')
    ) {
      consoleLogs.push(`[${msg.type()}] ${text}`);
    }
  });

  // Navigate to file tree
  await page.goto('/file-tree');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);

  // Click diagram button
  const diagramBtn = page.locator('button[title*="Diagram"], button[title*="다이어그램"]').first();
  await diagramBtn.click();
  await page.waitForTimeout(3000);

  // Screenshot
  await page.screenshot({ path: 'temp-ing/diagram-edges-debug.png', fullPage: true });

  // Log captured console messages
  console.log('Console logs:', consoleLogs);

  // Check edge count in DOM
  const edges = await page.locator('.react-flow__edge').count();
  const edgePaths = await page.locator('.react-flow__edge path').count();
  console.log(`DOM Edge elements: ${edges}, Edge paths: ${edgePaths}`);

  // Check nodes
  const nodes = await page.locator('.react-flow__node').count();
  console.log(`DOM Node elements: ${nodes}`);

  // Get stats from panel
  const filesText = await page
    .locator('text=Files:')
    .textContent()
    .catch(() => 'N/A');
  const depsText = await page
    .locator('text=Dependencies:')
    .textContent()
    .catch(() => 'N/A');
  console.log(`Stats - ${filesText}, ${depsText}`);
});
