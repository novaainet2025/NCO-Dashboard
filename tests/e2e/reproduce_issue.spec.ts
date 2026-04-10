
import { test, expect } from '@playwright/test';

test('Web Downloader - Previous Projects and File List', async ({ page }) => {
  await page.goto('http://localhost:6260/web-downloader');
  await expect(page.getByText('Web Downloader')).toBeVisible();

  await page.getByRole('button', { name: /다운로드 작업/i }).click();
  await page.waitForTimeout(500);
  const tasks = page.locator('.bg-card.rounded-lg.border.cursor-pointer');
  console.log(`Downloads count: ${await tasks.count()}`);
  
  const nextJsTabBtn = page.getByRole('button', { name: /Next.js|프로젝트/i }).last();
  if (await nextJsTabBtn.isVisible()) {
      await nextJsTabBtn.click();
      await page.waitForTimeout(1000);
      const projects = page.locator('.bg-card.rounded-lg.border');
      console.log(`Next.js Projects count: ${await projects.count()}`);
  } else {
      console.log('Next.js tab button not found');
  }
});

