import { test, expect } from '@playwright/test';

test('Verify new download visual match', async ({ page, context }) => {
  // Use the newly downloaded task
  const taskId = 'dl-1766651546782-f08yop4';
  const testUrl = 'https://wallettemplate.framer.website/';

  console.log('=== Verifying Visual Match ===');
  console.log('Task ID:', taskId);

  // 1. Capture original
  console.log('\n1. Capturing original site...');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(testUrl, { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/verify-new-orig.png', fullPage: false });

  const origStyles = await page.evaluate(() => {
    const hero = document.querySelector('h1');
    if (!hero) return null;
    return {
      opacity: getComputedStyle(hero).opacity,
      text: hero.textContent?.slice(0, 30),
    };
  });
  console.log('   Original hero:', origStyles);

  // 2. Capture local preview
  console.log('\n2. Capturing local preview...');
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`, {
    timeout: 30000,
  });
  await localPage.waitForTimeout(4000); // Extra wait for visibility script
  await localPage.screenshot({ path: 'temp-ing/verify-new-local.png', fullPage: false });

  const localStyles = await localPage.evaluate(() => {
    const hero = document.querySelector('h1');
    if (!hero) return null;
    return {
      opacity: getComputedStyle(hero).opacity,
      text: hero.textContent?.slice(0, 30),
    };
  });
  console.log('   Local hero:', localStyles);

  // 3. Check phone mockup
  const localPhone = await localPage.locator('img').first().isVisible();
  console.log('\n3. Phone mockup visible:', localPhone);

  await localPage.close();

  // 4. Results
  console.log('\n=== Results ===');
  console.log('Hero text visible:', !!localStyles?.text);
  console.log('Original opacity:', origStyles?.opacity);
  console.log('Local opacity:', localStyles?.opacity);
  console.log('Opacity match:', origStyles?.opacity === localStyles?.opacity);
  console.log('\nScreenshots saved to temp-ing/');

  // Assert
  expect(localStyles?.opacity).toBe('1');
});
