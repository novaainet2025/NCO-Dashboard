import { test, expect } from '@playwright/test';

test('FINAL: Test workflow editor with edges', async ({ page }) => {
  // Log FlowEditor debug messages
  page.on('console', msg => {
    const text = msg.text();
    if (text.includes('[FlowEditor]') || text.includes('[NCOFlowEditor]')) {
      console.log(text);
    }
  });

  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Check if workflows loaded
  const editBtns = page.locator('button:has-text("NCO 편집")');
  const btnCount = await editBtns.count();
  console.log('Edit buttons found: ' + btnCount);

  if (btnCount === 0) {
    await page.screenshot({ path: 'temp-ing/final-no-workflows.png' });
    throw new Error('No workflows found in list');
  }

  // Click first edit button
  await editBtns.first().click();
  await page.waitForTimeout(3000);

  // Screenshot
  await page.screenshot({ path: 'temp-ing/final-editor.png' });

  // Count nodes and edges
  const nodes = await page.locator('.react-flow__node').count();
  const edges = await page.locator('.react-flow__edge').count();

  console.log('=== FINAL RESULT ===');
  console.log('Nodes: ' + nodes);
  console.log('Edges: ' + edges);

  expect(nodes).toBeGreaterThanOrEqual(3);
  expect(edges).toBeGreaterThanOrEqual(2);
});
