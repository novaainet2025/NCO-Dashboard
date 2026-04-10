import { test, expect } from '@playwright/test';

test.describe('Internal Link Navigation Test', () => {
  const baseUrl = 'http://localhost:8100';

  test('Navigation links work correctly', async ({ page }) => {
    console.log('1. Loading main page...');
    await page.goto(baseUrl);
    await page.waitForLoadState('networkidle');

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/link-test-1-initial.png' });
    console.log('Screenshot: link-test-1-initial.png');

    // Find and click STUDIO link
    console.log('\n2. Clicking STUDIO link...');
    const studioLink = page.locator('a:has-text("STUDIO")').first();

    if (await studioLink.count() > 0) {
      const href = await studioLink.getAttribute('href');
      console.log('   STUDIO href:', href);
      await studioLink.click();
      await page.waitForLoadState('networkidle');
      console.log('   Navigated to:', page.url());
      await page.screenshot({ path: 'temp-ing/link-test-2-studio.png' });
      console.log('Screenshot: link-test-2-studio.png');

      // Verify we navigated
      expect(page.url()).toContain('studio');
    }

    // Go back and try WORKS
    console.log('\n3. Going back and clicking WORKS link...');
    await page.goto(baseUrl);
    await page.waitForLoadState('networkidle');

    const worksLink = page.locator('a:has-text("WORKS")').first();
    if (await worksLink.count() > 0) {
      const href = await worksLink.getAttribute('href');
      console.log('   WORKS href:', href);
      await worksLink.click();
      await page.waitForLoadState('networkidle');
      console.log('   Navigated to:', page.url());
      await page.screenshot({ path: 'temp-ing/link-test-3-works.png' });
      console.log('Screenshot: link-test-3-works.png');

      // Verify we navigated
      expect(page.url()).toContain('works');
    }

    console.log('\n✅ Link navigation test complete!');
  });
});
