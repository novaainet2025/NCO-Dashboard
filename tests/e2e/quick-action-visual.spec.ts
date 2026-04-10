import { test, expect } from '@playwright/test';

test.describe('Quick Action Icons Visual Test', () => {
  test('should display quick action icons on completed tasks', async ({ page }) => {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(2000);

    // Screenshot 1: Initial page
    await page.screenshot({
      path: 'temp-ing/quick-action-1-initial.png',
      fullPage: false,
    });

    // Check for task cards
    const taskCards = await page.locator('.bg-card.rounded-lg.border.cursor-pointer').count();
    console.log(`Found ${taskCards} task cards`);

    // Check for quick action buttons
    const previewBtns = await page.locator('button[title="미리보기"]').count();
    const migrateBtns = await page.locator('button[title="Next.js 마이그레이션"]').count();
    const aiRecoveryBtns = await page.locator('button[title="AI 복구"]').count();
    const fileBtns = await page.locator('button[title="파일 보기"]').count();
    const compareBtns = await page.locator('button[title="비교 보기"]').count();
    const explorerBtns = await page.locator('button[title="탐색기로 열기"]').count();

    console.log(`Quick action buttons found:`);
    console.log(`  - 미리보기: ${previewBtns}`);
    console.log(`  - Next.js 마이그레이션: ${migrateBtns}`);
    console.log(`  - AI 복구: ${aiRecoveryBtns}`);
    console.log(`  - 파일 보기: ${fileBtns}`);
    console.log(`  - 비교 보기: ${compareBtns}`);
    console.log(`  - 탐색기로 열기: ${explorerBtns}`);

    if (previewBtns > 0) {
      // Hover over preview button
      const previewBtn = page.locator('button[title="미리보기"]').first();
      await previewBtn.hover();
      await page.waitForTimeout(300);

      // Screenshot 2: Hover state
      await page.screenshot({
        path: 'temp-ing/quick-action-2-hover.png',
        fullPage: false,
      });

      // Click preview
      await previewBtn.click();
      await page.waitForTimeout(1500);

      // Screenshot 3: Preview modal
      await page.screenshot({
        path: 'temp-ing/quick-action-3-preview.png',
        fullPage: false,
      });

      // Close modal
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);

      // Click AI Recovery
      const aiBtn = page.locator('button[title="AI 복구"]').first();
      await aiBtn.click();
      await page.waitForTimeout(1000);

      // Screenshot 4: AI Recovery
      await page.screenshot({
        path: 'temp-ing/quick-action-4-ai-recovery.png',
        fullPage: false,
      });

      console.log('✅ All screenshots captured successfully');
    } else {
      console.log('⚠️ No completed tasks with quick actions found');
    }
  });
});
