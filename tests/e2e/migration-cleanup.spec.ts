import { test } from '@playwright/test';

test('verify migration cleanup', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForSelector('.bg-card.rounded-lg.border.cursor-pointer', { timeout: 15000 });
  await page.waitForTimeout(1500);

  // Check if Migration tab exists
  const migrationTab = await page.locator('button:has-text("Migration")').count();
  console.log('Migration tab count:', migrationTab);

  // Click on first task
  await page.locator('.bg-card.rounded-lg.border.cursor-pointer').first().click();
  await page.waitForTimeout(1000);

  // Check quick action migration icon
  const quickMigration = await page.locator('button[title="Next.js 마이그레이션"]').count();
  console.log('Quick action migration icons:', quickMigration);

  await page.screenshot({ path: 'temp-ing/migration-cleanup.png' });
});
