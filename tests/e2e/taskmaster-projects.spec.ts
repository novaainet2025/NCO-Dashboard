import { test, expect } from '@playwright/test';

test.describe('Task Master Projects', () => {
  test('should display project list and navigate to project detail', async ({ page }) => {
    // Enable console logging
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.text().includes('TaskMaster')) {
        console.log(`[Browser ${msg.type()}]: ${msg.text()}`);
      }
    });

    // Navigate to Task Master view
    await page.goto('http://localhost:6261/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot of project list
    await page.screenshot({
      path: 'temp-ing/taskmaster-project-list.png',
      fullPage: true
    });

    // Check for project list header
    const projectHeader = page.locator('text=Task Master 프로젝트').first();
    const hasProjectList = await projectHeader.isVisible().catch(() => false);
    console.log(`Project list visible: ${hasProjectList}`);

    // Check for project cards
    const projectCards = page.locator('.bg-card.border.rounded-lg.p-4');
    const cardCount = await projectCards.count();
    console.log(`Found ${cardCount} project cards`);

    // Check for "새 프로젝트" button
    const newProjectBtn = page.locator('button:has-text("새 프로젝트")').first();
    const hasNewBtn = await newProjectBtn.isVisible().catch(() => false);
    console.log(`New Project button visible: ${hasNewBtn}`);

    // Click on first project if available
    if (cardCount > 0) {
      await projectCards.first().click();
      await page.waitForTimeout(2000);

      // Check if we're in detail view
      const backButton = page.locator('button:has-text("프로젝트 목록")').first();
      const inDetailView = await backButton.isVisible().catch(() => false);
      console.log(`In detail view: ${inDetailView}`);

      await page.screenshot({
        path: 'temp-ing/taskmaster-project-detail.png',
        fullPage: true
      });

      // Go back to list
      if (inDetailView) {
        await backButton.click();
        await page.waitForTimeout(1000);
      }
    }

    // Test create project modal
    if (hasNewBtn) {
      await newProjectBtn.click();
      await page.waitForTimeout(500);

      // Check for modal
      const modal = page.locator('text=새 프로젝트 만들기').first();
      const hasModal = await modal.isVisible().catch(() => false);
      console.log(`Create modal visible: ${hasModal}`);

      await page.screenshot({
        path: 'temp-ing/taskmaster-create-modal.png',
        fullPage: true
      });

      // Close modal
      const closeBtn = page.locator('button:has-text("취소")').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
      }
    }

    // Summary
    console.log('\n=== Task Master Projects Summary ===');
    console.log(`Project List: ${hasProjectList ? '✅' : '❌'}`);
    console.log(`Project Cards: ${cardCount}`);
    console.log(`New Project Button: ${hasNewBtn ? '✅' : '❌'}`);
  });
});
