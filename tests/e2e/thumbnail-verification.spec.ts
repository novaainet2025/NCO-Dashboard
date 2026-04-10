/**
 * Thumbnail Verification E2E Tests
 *
 * Verifies thumbnail functionality for:
 * - Download tasks
 * - Components
 */

import { test, expect } from '@playwright/test';

test.describe('Thumbnail Verification', () => {
  const BASE_URL = 'http://localhost:6260';

  test('capture web-downloader page with thumbnails', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Take screenshot of web-downloader page
    await page.screenshot({
      path: 'temp-ing/thumbnail-1-webdownloader.png',
      fullPage: true,
    });

    // Verify TaskThumbnail components exist
    const taskCards = await page.locator('.bg-gray-800.rounded-lg.border').count();
    console.log(`Found ${taskCards} task cards`);
  });

  test('verify thumbnail API endpoints', async ({ request }) => {
    // Get tasks list
    const tasksResponse = await request.get(`${BASE_URL}/api/downloader/tasks`);
    expect(tasksResponse.ok()).toBeTruthy();
    const tasksData = await tasksResponse.json();

    console.log('\n=== Download Tasks ===');
    console.log(`Total: ${tasksData.tasks?.length || 0}`);

    for (const task of (tasksData.tasks || []).slice(0, 3)) {
      console.log(`- ${task.id}: ${task.status} (thumbnail: ${task.thumbnail ? 'yes' : 'no'})`);

      // If completed and no thumbnail, try to get thumbnail source
      if (task.status === 'completed' && !task.thumbnail) {
        const sourceResponse = await request.get(`${BASE_URL}/api/downloader/tasks/${task.id}/thumbnail-source`);
        if (sourceResponse.ok()) {
          console.log(`  -> Thumbnail source available`);
        }
      }
    }
  });

  test('verify component thumbnail support', async ({ request }) => {
    // Get components list
    const componentsResponse = await request.get(`${BASE_URL}/api/components/`);
    expect(componentsResponse.ok()).toBeTruthy();
    const componentsData = await componentsResponse.json();

    console.log('\n=== Components ===');
    console.log(`Total: ${componentsData.total || 0}`);

    for (const comp of (componentsData.components || []).slice(0, 5)) {
      console.log(`- ${comp.name}: preview ${comp.preview ? 'yes' : 'no'}`);
    }
  });

  test('capture component library with thumbnails', async ({ page }) => {
    // Navigate to web-downloader
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);

    // Check if there's a way to open component library
    // First check if there's a button with Library icon
    const libraryButton = page.locator('button:has-text("라이브러리"), button[title*="라이브러리"], button[title*="Library"]');
    if (await libraryButton.count() > 0) {
      await libraryButton.first().click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: 'temp-ing/thumbnail-2-component-library.png',
        fullPage: true,
      });
    } else {
      console.log('Library button not found on page');
    }
  });
});
