import { test } from '@playwright/test';

test('Final visual comparison', async ({ page, context }) => {
  console.log('=== Final Visual Comparison ===\n');

  // 1. Original site
  console.log('1. Capturing original site...');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('https://wallettemplate.framer.website/', { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/final-orig.png', fullPage: false });

  // Check hero text
  const origHeroText = await page.locator('h1:has-text("Reimagine")').count();
  console.log('   Hero text visible:', origHeroText > 0);

  // 2. Local preview
  console.log('2. Capturing local preview...');
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(
    'http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n',
    { timeout: 30000 }
  );
  await localPage.waitForTimeout(3000);
  await localPage.screenshot({ path: 'temp-ing/final-local.png', fullPage: false });

  // Check hero text on local
  const localHeroText = await localPage.locator('h1:has-text("Reimagine")').count();
  console.log('   Hero text visible:', localHeroText > 0);

  // 3. Check phone mockup visibility
  const origPhone = await page.locator('img[src*="M5BYpFV5ukCc6wJlq4Wqvkzw"]').count();
  const localPhone = await localPage.locator('img[src*="M5BYpFV5ukCc6wJlq4Wqvkzw"]').count();
  console.log('\n3. Phone mockup:');
  console.log('   Original:', origPhone > 0 ? 'visible' : 'not found');
  console.log('   Local:', localPhone > 0 ? 'visible' : 'not found');

  // 4. Check CSS computed styles
  const origStyles = await page.evaluate(() => {
    const hero = document.querySelector('h1');
    if (!hero) return null;
    const style = getComputedStyle(hero);
    return {
      fontSize: style.fontSize,
      opacity: style.opacity,
      display: style.display,
    };
  });

  const localStyles = await localPage.evaluate(() => {
    const hero = document.querySelector('h1');
    if (!hero) return null;
    const style = getComputedStyle(hero);
    return {
      fontSize: style.fontSize,
      opacity: style.opacity,
      display: style.display,
    };
  });

  console.log('\n4. Hero text styles:');
  console.log('   Original:', JSON.stringify(origStyles));
  console.log('   Local:', JSON.stringify(localStyles));

  await localPage.close();
  console.log('\n=== Screenshots saved to temp-ing/ ===');
});
