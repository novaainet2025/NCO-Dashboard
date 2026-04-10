import { test, expect } from '@playwright/test';

test('DEBUG: Click NCO AI Chat (with UI) from list', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      errors.push('[ERROR] ' + text);
    }
  });
  page.on('pageerror', (err) => {
    errors.push('[PAGE ERROR] ' + err.message);
  });

  // Go to workflow editor list
  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Screenshot list view
  await page.screenshot({ path: 'temp-ing/real-debug-1-list.png', fullPage: true });

  // Find "NCO AI Chat" workflow card and click NCO 편집
  const chatCard = page.locator('text=NCO AI Chat').first();
  await expect(chatCard).toBeVisible({ timeout: 5000 });

  // Find the card container and click edit button
  const editBtn = page.locator('button:has-text("NCO 편집")').first();
  console.log('Clicking NCO 편집 for NCO AI Chat...');
  await editBtn.click();

  // Wait for editor to load
  await page.waitForTimeout(3000);

  // Screenshot after clicking edit
  await page.screenshot({ path: 'temp-ing/real-debug-2-after-edit.png', fullPage: true });

  // Check nodes
  const nodes = page.locator('.react-flow__node');
  const nodeCount = await nodes.count();
  console.log('=== Node count: ' + nodeCount);

  // Check edges
  const edges = page.locator('.react-flow__edge');
  const edgeCount = await edges.count();
  console.log('=== Edge count: ' + edgeCount);

  // List all node labels
  for (let i = 0; i < nodeCount; i++) {
    const nodeText = await nodes.nth(i).textContent();
    console.log('Node ' + i + ': ' + nodeText);
  }

  // Print errors
  console.log('=== ERRORS ===');
  const realErrors = errors.filter((e) => !e.includes('X-Frame-Options'));
  realErrors.forEach((e) => console.log(e));
  console.log('=== END ERRORS ===');

  // Verify we have correct number of nodes and edges
  expect(nodeCount).toBe(3); // Should have 3 nodes
  expect(edgeCount).toBe(2); // Should have 2 edges
});
