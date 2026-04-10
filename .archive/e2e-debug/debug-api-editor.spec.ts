import { test, expect } from '@playwright/test';

test('DEBUG: Check API response and editor rendering', async ({ page }) => {
  const logs: string[] = [];

  page.on('console', (msg) => {
    logs.push('[' + msg.type() + '] ' + msg.text());
  });

  // Intercept API calls to see data
  let apiResponse: any = null;
  await page.route('/api/n8n/workflows', async (route) => {
    const response = await route.fetch();
    apiResponse = await response.json();
    console.log('API Response workflows count: ' + apiResponse.workflows?.length);
    await route.fulfill({ response });
  });

  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Check what API returned
  console.log('=== API Response ===');
  console.log(
    'Workflows: ' +
      JSON.stringify(
        apiResponse?.workflows?.map((w: any) => ({
          id: w.id,
          name: w.name,
          nodeCount: w.nodes?.length,
        }))
      )
  );

  // Screenshot list view
  await page.screenshot({ path: 'temp-ing/api-debug-1-list.png', fullPage: true });

  // Check if workflows are in the list
  const workflowNames = await page.locator('h3').allTextContents();
  console.log('Visible workflow names: ' + JSON.stringify(workflowNames));

  // Click the first NCO 편집 button
  const editBtn = page.locator('button:has-text("NCO 편집")').first();
  if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('Clicking NCO 편집 button...');
    await editBtn.click();
    await page.waitForTimeout(3000);

    // Screenshot editor
    await page.screenshot({ path: 'temp-ing/api-debug-2-editor.png', fullPage: true });

    // Count nodes and edges
    const nodeCount = await page.locator('.react-flow__node').count();
    const edgeCount = await page.locator('.react-flow__edge').count();
    console.log('React Flow nodes: ' + nodeCount);
    console.log('React Flow edges: ' + edgeCount);

    // Get node contents
    const nodeContents = await page.locator('.react-flow__node').allTextContents();
    console.log('Node contents: ' + JSON.stringify(nodeContents));
  }

  // Print all logs
  console.log('=== All Console Logs ===');
  logs.slice(-20).forEach((l) => console.log(l));
});
