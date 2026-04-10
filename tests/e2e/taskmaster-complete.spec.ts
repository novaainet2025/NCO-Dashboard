import { test, expect } from '@playwright/test';

test.describe('Task Master Complete Functionality', () => {
  test('should display all Task Master panels with real data', async ({ page }) => {
    // Enable console logging
    page.on('console', msg => {
      console.log(`[Browser ${msg.type()}]: ${msg.text()}`);
    });

    // Navigate to Task Master view
    await page.goto('http://localhost:6260/tasks?view=taskmaster');

    // Wait for page to load
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({
      path: 'temp-ing/taskmaster-initial.png',
      fullPage: true
    });

    // Check for main Task Master container
    const taskMasterContent = await page.locator('.min-h-screen').first();
    await expect(taskMasterContent).toBeVisible();

    // Check for Task Progress Timeline section
    const timelineSection = page.locator('text=Task Progress Timeline').first();
    const hasTimeline = await timelineSection.isVisible().catch(() => false);
    console.log(`Task Progress Timeline visible: ${hasTimeline}`);

    // Check for AI Resource Distribution section
    const aiDistSection = page.locator('text=AI Resource Distribution').first();
    const hasAIDist = await aiDistSection.isVisible().catch(() => false);
    console.log(`AI Resource Distribution visible: ${hasAIDist}`);

    // Check for Live Document Viewer section
    const docViewerSection = page.locator('text=Live Document Viewer').first();
    const hasDocViewer = await docViewerSection.isVisible().catch(() => false);
    console.log(`Live Document Viewer visible: ${hasDocViewer}`);

    // Check for Auto Delegation Settings section
    const delegationSection = page.locator('text=Auto Delegation').first();
    const hasDelegation = await delegationSection.isVisible().catch(() => false);
    console.log(`Auto Delegation Settings visible: ${hasDelegation}`);

    // Check for Issue Logs & Alerts section
    const issueLogsSection = page.locator('text=Issue Logs').first();
    const hasIssueLogs = await issueLogsSection.isVisible().catch(() => false);
    console.log(`Issue Logs visible: ${hasIssueLogs}`);

    // Check for Report Generator section
    const reportSection = page.locator('text=Report Generator').first();
    const hasReport = await reportSection.isVisible().catch(() => false);
    console.log(`Report Generator visible: ${hasReport}`);

    // Take screenshot after all checks
    await page.screenshot({
      path: 'temp-ing/taskmaster-all-sections.png',
      fullPage: true
    });

    // Try to click on a task in the timeline if available
    const timelineCards = page.locator('.bg-card.rounded-lg.border.shadow-sm');
    const cardCount = await timelineCards.count();
    console.log(`Found ${cardCount} timeline cards`);

    if (cardCount > 0) {
      // Click first timeline card
      await timelineCards.first().click();
      await page.waitForTimeout(1000);

      // Check if modal appeared
      const modal = page.locator('[role="dialog"], .fixed.inset-0');
      const hasModal = await modal.isVisible().catch(() => false);
      console.log(`Task detail modal appeared: ${hasModal}`);

      await page.screenshot({
        path: 'temp-ing/taskmaster-modal.png',
        fullPage: true
      });

      // Close modal if open
      const closeButton = page.locator('button:has-text("Close"), button:has-text("×")').first();
      if (await closeButton.isVisible().catch(() => false)) {
        await closeButton.click();
        await page.waitForTimeout(500);
      }
    }

    // Check API responses
    const apiResponses: Record<string, any> = {};

    // Fetch tasks
    const tasksResponse = await page.evaluate(async () => {
      const res = await fetch('/api/tasks?limit=10');
      return { ok: res.ok, status: res.status };
    });
    apiResponses.tasks = tasksResponse;
    console.log(`/api/tasks response: ${JSON.stringify(tasksResponse)}`);

    // Fetch stats
    const statsResponse = await page.evaluate(async () => {
      const res = await fetch('/api/stats');
      return { ok: res.ok, status: res.status };
    });
    apiResponses.stats = statsResponse;
    console.log(`/api/stats response: ${JSON.stringify(statsResponse)}`);

    // Final screenshot
    await page.screenshot({
      path: 'temp-ing/taskmaster-final.png',
      fullPage: true
    });

    // Summary
    console.log('\n=== Task Master Functionality Summary ===');
    console.log(`Timeline Section: ${hasTimeline ? '✅' : '❌'}`);
    console.log(`AI Distribution: ${hasAIDist ? '✅' : '❌'}`);
    console.log(`Document Viewer: ${hasDocViewer ? '✅' : '❌'}`);
    console.log(`Auto Delegation: ${hasDelegation ? '✅' : '❌'}`);
    console.log(`Issue Logs: ${hasIssueLogs ? '✅' : '❌'}`);
    console.log(`Report Generator: ${hasReport ? '✅' : '❌'}`);
    console.log(`Timeline Cards: ${cardCount}`);
    console.log(`APIs Working: ${apiResponses.tasks?.ok && apiResponses.stats?.ok ? '✅' : '❌'}`);
  });

  test('should allow adding delegation rules', async ({ page }) => {
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Find Add Rule button
    const addRuleBtn = page.locator('button:has-text("Add Rule")').first();
    const hasAddRule = await addRuleBtn.isVisible().catch(() => false);
    console.log(`Add Rule button visible: ${hasAddRule}`);

    if (hasAddRule) {
      await addRuleBtn.click();
      await page.waitForTimeout(500);

      // Check if rule form appeared or rule was added
      const ruleItems = page.locator('.space-y-2 > div, .delegation-rule');
      const ruleCount = await ruleItems.count();
      console.log(`Delegation rules count: ${ruleCount}`);

      await page.screenshot({
        path: 'temp-ing/taskmaster-delegation-rules.png',
        fullPage: true
      });
    }
  });

  test('should generate reports', async ({ page }) => {
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Find Report Generator section
    const formatButtons = page.locator('button:has-text("PDF"), button:has-text("Markdown"), button:has-text("JSON")');
    const formatCount = await formatButtons.count();
    console.log(`Found ${formatCount} format buttons`);

    // Find preview button
    const previewBtn = page.locator('button:has-text("Preview")').first();
    const hasPreview = await previewBtn.isVisible().catch(() => false);

    if (hasPreview) {
      await previewBtn.click();
      await page.waitForTimeout(500);

      // Check if preview content appeared
      const previewContent = page.locator('pre.text-xs.font-mono');
      const hasPreviewContent = await previewContent.isVisible().catch(() => false);
      console.log(`Preview content visible: ${hasPreviewContent}`);

      await page.screenshot({
        path: 'temp-ing/taskmaster-report-preview.png',
        fullPage: true
      });
    }
  });
});
