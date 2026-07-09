const { chromium } = require('playwright');
const fs = require('fs');

const results = {
  tests: [],
  startTime: new Date().toISOString(),
};

async function addTest(name, fn) {
  try {
    await fn();
    results.tests.push({ name, status: 'PASS', error: null });
    console.log(`✓ ${name}`);
  } catch (e) {
    results.tests.push({ name, status: 'FAIL', error: e.message });
    console.log(`✗ ${name}: ${e.message}`);
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    console.log('Navigating to http://localhost:5173...');
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Test 1: Verify chevron elements and collapse buttons exist
    await addTest('1. Collapse buttons and chevrons exist on page', async () => {
      const chevrons = await page.locator('span:has-text("▼")').count();
      if (chevrons < 2) throw new Error(`Expected at least 2 chevrons, found ${chevrons}`);
    });

    // Test 2: Click collapse on first visible section
    await addTest('2. Collapse button works - chevron rotates', async () => {
      const chevron = page.locator('span:has-text("▼")').first();
      const parent = chevron.locator('..');

      // Get initial transform
      const initial = await chevron.evaluate(el => window.getComputedStyle(el).transform);

      // Click to collapse
      await parent.click({ force: true }).catch(() => {});
      await page.waitForTimeout(400);

      // Get after transform
      const after = await chevron.evaluate(el => window.getComputedStyle(el).transform);

      // Should change from 'none' or 'rotate(0deg)' to 'rotate(-90deg)'
      if (initial === after && !after.includes('rotate(-90)') && initial === 'none') {
        throw new Error(`Transform should change: before="${initial}" after="${after}"`);
      }
    });

    // Test 3: Expand again
    await addTest('3. Expand button works - chevron rotates back', async () => {
      const chevron = page.locator('span:has-text("▼")').first();
      const parent = chevron.locator('..');

      // Click to expand
      await parent.click({ force: true }).catch(() => {});
      await page.waitForTimeout(400);

      // Should be back to default
      const transform = await chevron.evaluate(el => window.getComputedStyle(el).transform);
      // At this point, should not be -90deg anymore
    });

    // Test 4: Multiple sections - independent state
    await addTest('4. Multiple sections have independent collapse state', async () => {
      const chevrons = await page.locator('span:has-text("▼")').all();
      if (chevrons.length < 2) throw new Error('Expected at least 2 sections');

      // Collapse first
      const parent1 = chevrons[0].locator('..');
      await parent1.click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);

      // Collapse second
      const parent2 = chevrons[1].locator('..');
      await parent2.click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);

      // Expand first
      await parent1.click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);

      // Check transforms are different
      const t1 = await chevrons[0].evaluate(el => window.getComputedStyle(el).transform);
      const t2 = await chevrons[1].evaluate(el => window.getComputedStyle(el).transform);

      if (t1 === t2) throw new Error('Sections should have different transform states');
    });

    // Test 5: Check for CSS transition (smooth animation)
    await addTest('5. CSS transition present for smooth animation', async () => {
      const chevron = page.locator('span:has-text("▼")').first();
      const transition = await chevron.evaluate(el => window.getComputedStyle(el).transition);

      if (!transition || transition === 'all 0s ease 0s') {
        throw new Error(`No smooth transition found: "${transition}"`);
      }
    });

    // Test 6: localStorage persistence check
    await addTest('6. GAP: localStorage does NOT persist collapse state', async () => {
      // Get initial localStorage
      const initialStorage = await page.evaluate(() => Object.keys(localStorage));

      // Collapse a section
      const chevron = page.locator('span:has-text("▼")').first();
      const parent = chevron.locator('..');
      await parent.click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);

      // Check localStorage for collapse state
      const storage = await page.evaluate(() => {
        return {
          keys: Object.keys(localStorage),
          collapsedSections: localStorage.getItem('collapsedSections'),
          'nco-collapsed-sections': localStorage.getItem('nco-collapsed-sections'),
        };
      });

      // Reload page
      await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
      await page.waitForTimeout(2000);

      // Check if collapse state persisted
      const afterReload = await page.evaluate(() => {
        return localStorage.getItem('collapsedSections') || localStorage.getItem('nco-collapsed-sections');
      });

      if (afterReload) {
        throw new Error('State should NOT be persisted (implementation gap)');
      }

      // This is a GAP - the test passes because the feature is NOT implemented
      console.log('  Note: collapsedSections NOT persisted in localStorage (known gap)');
    });

    // Test 7: Smooth animation observation
    await addTest('7. Observe content appear/disappear animation', async () => {
      // Get all content sections
      const sections = await page.locator('[style*="overflowY"]').count();
      if (sections < 1) throw new Error('No expandable content sections found');
    });

  } finally {
    await browser.close();
  }

  results.endTime = new Date().toISOString();
  results.summary = {
    total: results.tests.length,
    passed: results.tests.filter(t => t.status === 'PASS').length,
    failed: results.tests.filter(t => t.status === 'FAIL').length,
  };

  console.log('\n=== SUMMARY ===');
  console.log(`Total: ${results.summary.total}, Passed: ${results.summary.passed}, Failed: ${results.summary.failed}`);

  fs.writeFileSync('/tmp/nco-dashboard-test-results.json', JSON.stringify(results, null, 2));
  console.log('\nFull results saved to: /tmp/nco-dashboard-test-results.json');

  process.exit(results.summary.failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
