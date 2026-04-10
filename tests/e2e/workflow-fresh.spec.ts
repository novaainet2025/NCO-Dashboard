import { test, expect } from '@playwright/test';

test.use({
  // Force no cache
  ignoreHTTPSErrors: true,
  bypassCSP: true,
});

test('Fresh: Create and save workflow', async ({ browser }) => {
  // Create a fresh context with no cache
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();

  // Debug all console logs
  page.on('console', msg => {
    console.log('CONSOLE:', msg.text());
  });

  // Navigate to workflow editor
  await page.goto('/workflow-editor', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  console.log('=== Step 1: Initial load ===');
  await page.screenshot({ path: 'temp-ing/fresh-1-initial.png' });

  // Click new workflow button
  console.log('=== Step 2: Create new workflow ===');
  const newBtn = page.locator('button:has-text("새 워크플로우")');
  await expect(newBtn).toBeVisible();
  await newBtn.click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/fresh-2-editor.png' });

  // Check nodes exist
  const nodeCount = await page.locator('.react-flow__node').count();
  console.log('Node count:', nodeCount);
  expect(nodeCount).toBe(3);

  // Change workflow name
  console.log('=== Step 3: Change name ===');
  const nameInput = page.locator('input[placeholder="워크플로우 이름"]');
  await nameInput.fill('Fresh Test ' + Date.now());
  await page.screenshot({ path: 'temp-ing/fresh-3-named.png' });

  // Click save button and wait for API call
  console.log('=== Step 4: Save workflow ===');

  // Listen for the API call
  const apiCallPromise = page.waitForResponse(resp =>
    resp.url().includes('/api/n8n/workflows') && resp.request().method() === 'POST'
  );

  await page.locator('button:has-text("저장")').click();

  // Wait for API response
  const apiResponse = await apiCallPromise;
  console.log('API response status:', apiResponse.status());
  const responseJson = await apiResponse.json();
  console.log('API response:', JSON.stringify(responseJson));

  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'temp-ing/fresh-4-after-save.png' });

  // Check if workflow was created
  const editButtons = await page.locator('button:has-text("NCO 편집")').count();
  console.log('Edit buttons found:', editButtons);

  await page.screenshot({ path: 'temp-ing/fresh-5-final.png' });

  expect(editButtons).toBeGreaterThanOrEqual(1);

  await context.close();
});
