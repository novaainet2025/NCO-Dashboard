import { test, expect } from '@playwright/test';

test('Web Downloader - Complete Icon Feature Verification', async ({ page }) => {
  // Navigate and wait for full load
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForLoadState('domcontentloaded');

  // Wait for task list to appear
  await page.waitForSelector('.group', { timeout: 30000 });
  await page.waitForTimeout(2000);

  // Take initial screenshot
  await page.screenshot({ path: 'temp-ing/icon-verify-1-loaded.png', fullPage: true });

  // Find completed tasks
  const completedTasks = page.locator('.group').filter({ hasText: 'completed' });
  const taskCount = await completedTasks.count();
  console.log(`\n=== Found ${taskCount} completed tasks ===\n`);

  if (taskCount === 0) {
    console.log('No completed tasks found!');
    return;
  }

  // Click on first completed task
  await completedTasks.first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'temp-ing/icon-verify-2-selected.png', fullPage: true });

  // ===== Check Task Row Icons =====
  console.log('\n--- Task Row Icons ---');
  const firstTask = completedTasks.first();

  // Check each icon in task row
  const taskRowButtons = firstTask.locator('button');
  const buttonCount = await taskRowButtons.count();
  console.log(`Buttons in task row: ${buttonCount}`);

  // List all buttons with their content
  for (let i = 0; i < buttonCount; i++) {
    const btn = taskRowButtons.nth(i);
    const title = await btn.getAttribute('title');
    const hasEye = await btn
      .locator('svg')
      .evaluate((el) => el?.classList?.contains('lucide-eye') || el?.innerHTML?.includes('eye'))
      .catch(() => false);
    if (title) {
      console.log(`  Button ${i + 1}: "${title}"`);
    }
  }

  // ===== Check Property Panel Icons =====
  console.log('\n--- Property Panel ---');

  // Look for property panel on the right
  const rightPanel = page.locator('.w-80, [class*="border-l"]').last();
  const panelExists = (await rightPanel.count()) > 0;
  console.log(`Property panel found: ${panelExists}`);

  if (panelExists) {
    const panelButtons = rightPanel.locator('button');
    const panelBtnCount = await panelButtons.count();
    console.log(`Buttons in property panel: ${panelBtnCount}`);

    for (let i = 0; i < Math.min(panelBtnCount, 10); i++) {
      const btn = panelButtons.nth(i);
      const title = await btn.getAttribute('title');
      const text = await btn.textContent();
      if (title || text?.trim()) {
        console.log(`  Panel Button ${i + 1}: "${title || text?.trim().substring(0, 30)}"`);
      }
    }
  }

  // ===== Check Thumbnails =====
  console.log('\n--- Thumbnails ---');
  const thumbnails = page.locator('img[alt*="preview"], img[alt*="Preview"]');
  const thumbCount = await thumbnails.count();
  console.log(`Task thumbnails with images: ${thumbCount}`);

  // Check for placeholder icons
  const placeholders = page.locator('svg[class*="globe"], svg[class*="image-off"]');
  const placeholderCount = await placeholders.count();
  console.log(`Placeholder icons (no thumbnail): ${placeholderCount}`);

  // ===== Test Preview Button =====
  console.log('\n--- Testing Preview Button ---');
  const previewBtn = page
    .locator('button[title*="미리보기"], button[title*="preview"], button[title*="Preview"]')
    .first();
  if ((await previewBtn.count()) > 0) {
    console.log('Preview button found');
    await previewBtn.click();
    await page.waitForTimeout(2000);

    // Check if modal opened
    const modal = page.locator('.fixed.inset-0, [class*="fixed"][class*="inset"]');
    const modalVisible = await modal
      .first()
      .isVisible()
      .catch(() => false);
    console.log(`Preview modal opened: ${modalVisible}`);

    await page.screenshot({ path: 'temp-ing/icon-verify-3-preview.png', fullPage: true });

    // Close modal if opened
    if (modalVisible) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
  } else {
    console.log('Preview button not found directly, checking in panel...');
    // Look for 비교 보기 button which has Eye icon
    const compareViewBtn = page.locator('button:has-text("비교 보기")').first();
    if ((await compareViewBtn.count()) > 0) {
      console.log('Found "비교 보기" button');
    }
  }

  // ===== Test Folder Open Button =====
  console.log('\n--- Testing Folder Open Button ---');
  const folderBtn = page
    .locator('button[title*="탐색기"], button[title*="Folder"], button:has-text("탐색기")')
    .first();
  if ((await folderBtn.count()) > 0) {
    const isEnabled = await folderBtn.isEnabled();
    console.log(`Folder open button found, enabled: ${isEnabled}`);
  } else {
    console.log('Folder button not found');
  }

  // ===== Test Compare Button =====
  console.log('\n--- Testing Compare Button ---');
  const compareBtn = page.locator('button[title*="비교"], button:has-text("비교")').first();
  if ((await compareBtn.count()) > 0) {
    const isEnabled = await compareBtn.isEnabled();
    console.log(`Compare button found, enabled: ${isEnabled}`);
  } else {
    console.log('Compare button not found');
  }

  // ===== Test Restart Button =====
  console.log('\n--- Testing Restart Button ---');
  const restartBtn = page
    .locator('button[title*="다시 다운로드"], button[title*="restart"]')
    .first();
  if ((await restartBtn.count()) > 0) {
    const isEnabled = await restartBtn.isEnabled();
    console.log(`Restart button found, enabled: ${isEnabled}`);
  } else {
    console.log('Restart button not found');
  }

  // ===== Final Screenshot =====
  await page.screenshot({ path: 'temp-ing/icon-verify-4-final.png', fullPage: true });

  console.log('\n=== Icon Verification Complete ===\n');
});
