/**
 * File Tree Simple Test
 */
import { test, expect } from '@playwright/test';

test.describe('File Tree Simple', () => {
  test.setTimeout(60000);

  test('API test - hidden files', async ({ request }) => {
    // Test API directly without page context
    const response1 = await request.get('http://localhost:6260/api/file-tree/tree?workspace=NCO-Dashboard');
    expect(response1.ok()).toBe(true);
    const data1 = await response1.json();
    console.log(`Normal API - ${data1.tree?.children?.length} items`);

    const response2 = await request.get('http://localhost:6260/api/file-tree/tree?workspace=NCO-Dashboard&showHidden=true&showExcluded=true');
    expect(response2.ok()).toBe(true);
    const data2 = await response2.json();
    console.log(`With showHidden - ${data2.tree?.children?.length} items`);

    // Verify hidden directories are included
    const normalNames = data1.tree?.children?.map((c: { name: string }) => c.name) || [];
    const hiddenNames = data2.tree?.children?.map((c: { name: string }) => c.name) || [];

    console.log('Normal:', normalNames.slice(0, 10));
    console.log('Hidden:', hiddenNames.slice(0, 15));

    // Check hidden folders exist
    expect(hiddenNames).toContain('.claude');
    expect(hiddenNames).toContain('.nco-workspace');
    expect(hiddenNames).toContain('.git');
    expect(hiddenNames).toContain('node_modules');
  });

  test('file tree page renders', async ({ page }) => {
    await page.goto('http://localhost:6260/file-tree', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // Screenshot
    await page.screenshot({ path: 'temp-ing/file-tree-simple.png', fullPage: true });

    // Verify page loaded - use more specific selector
    const heading = await page.getByRole('heading', { name: 'File Explorer' }).textContent();
    console.log('Page heading:', heading);
    expect(heading).toContain('Explorer');
  });
});
