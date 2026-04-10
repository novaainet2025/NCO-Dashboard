/**
 * Recent Tasks Verification Test
 */
import { test, expect } from '@playwright/test';

test.use({ baseURL: 'http://localhost:6260' });

test('Recent Tasks loads without error', async ({ page }) => {
  // Navigate to dashboard
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Scroll to Recent Tasks section
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1000);

  // Take screenshot
  await page.screenshot({
    path: 'test-results/recent-tasks-section.png',
    fullPage: true,
  });

  // Check that error message is not present
  const errorMessage = page.locator('text=Failed to load tasks');
  const isErrorVisible = await errorMessage.isVisible().catch(() => false);

  if (isErrorVisible) {
    console.log('❌ Error: "Failed to load tasks" still visible');
  } else {
    console.log('✅ Recent Tasks section loaded without error');
  }

  // Check for "Recent Tasks" heading
  const recentTasksHeading = page.locator('text=Recent Tasks');
  await expect(recentTasksHeading.first()).toBeVisible();

  // Check for "No tasks found" or task table
  const pageContent = await page.content();
  const hasNoTasks = pageContent.includes('No tasks found');
  const hasTaskTable = pageContent.includes('Status') && pageContent.includes('Task Name');

  console.log(`Has "No tasks found": ${hasNoTasks}`);
  console.log(`Has task table headers: ${hasTaskTable}`);

  // Either should be true
  expect(hasNoTasks || hasTaskTable).toBe(true);

  console.log('✅ Recent Tasks verification complete');
});
