const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // Listen to console
  page.on('console', msg => {
    const text = msg.text();
    if (text.includes('plan') || text.includes('hydrat') || text.includes('Sync')) {
      console.log('Browser:', text);
    }
  });

  console.log('1. Navigating to /plan...');
  await page.goto('http://localhost:6260/plan', { waitUntil: 'domcontentloaded', timeout: 15000 });

  // Wait for hydration and sync
  console.log('2. Waiting for hydration...');
  await page.waitForTimeout(3000);

  // Check localStorage state
  const storeState = await page.evaluate(() => {
    const store = JSON.parse(window.localStorage.getItem('nco-plan-store') || '{}');
    return {
      hasHydrated: store?.state?._hasHydrated,
      planCount: store?.state?.plans?.length || 0,
      firstPlan: store?.state?.plans?.[0] ? {
        title: store.state.plans[0].title,
        workspace: store.state.plans[0].workspace,
        status: store.state.plans[0].status
      } : null
    };
  });
  console.log('3. Store state:', JSON.stringify(storeState, null, 2));

  // Wait for loading to finish (no spinning icon)
  await page.waitForTimeout(2000);

  // Check current filter value
  const currentFilter = await page.locator('select[aria-label="Workspace filter"]').inputValue();
  console.log('4. Current filter:', currentFilter);

  // Get all workspace options
  const options = await page.locator('select[aria-label="Workspace filter"] option').allTextContents();
  console.log('5. Available workspaces:', options);

  // Take initial screenshot
  await page.screenshot({ path: 'temp-ing/plan-page-initial.png', fullPage: true });

  // If filter is not NCO-Dashboard, select it
  if (currentFilter !== 'NCO-Dashboard') {
    console.log('6. Selecting NCO-Dashboard...');
    await page.locator('select[aria-label="Workspace filter"]').selectOption('NCO-Dashboard');
    await page.waitForTimeout(1000);
  }

  // Take final screenshot
  await page.screenshot({ path: 'temp-ing/plan-page-filtered.png', fullPage: true });

  // Check if plan is visible
  const planCards = await page.locator('h3:has-text("Web Downloader Skill Library")').count();
  console.log('7. Plan cards found:', planCards);

  // Get main content
  const mainContent = await page.locator('[class*="max-w"]').first().innerText();
  console.log('\n8. Page content (first 1000 chars):');
  console.log(mainContent.substring(0, 1000));

  await browser.close();

  // Summary
  console.log('\n=== Summary ===');
  if (planCards > 0) {
    console.log('SUCCESS: Plan is visible!');
  } else {
    console.log('ISSUE: Plan not visible. Check screenshots.');
  }
})();
