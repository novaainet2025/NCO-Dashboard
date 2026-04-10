import { test, expect } from '@playwright/test';

test('Fizens Next.js Migration Verification', async ({ page }) => {
  console.log('1. Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);

  console.log('2. Taking screenshot...');
  await page.screenshot({ path: 'temp-ing/fizens-test-1-main.png', fullPage: false });

  console.log('3. Checking page title...');
  const title = await page.title();
  console.log('   Page title:', title);
  expect(title).toContain('Fizens');

  console.log('4. Checking OG meta tags...');
  const ogTitle = await page.$eval('meta[property="og:title"]', el => el.getAttribute('content')).catch(() => 'NOT FOUND');
  const ogImage = await page.$eval('meta[property="og:image"]', el => el.getAttribute('content')).catch(() => 'NOT FOUND');
  console.log('   og:title:', ogTitle);
  console.log('   og:image:', ogImage);

  console.log('5. Checking iframe...');
  const iframe = await page.$('iframe');
  expect(iframe).toBeTruthy();
  if (iframe) {
    const src = await iframe.getAttribute('src');
    console.log('   iframe src:', src);
  }

  console.log('\n=== RESULT ===');
  if (ogImage && (ogImage as string).includes('og-image.png')) {
    console.log('✅ OG Image configured correctly!');
  } else {
    console.log('❌ OG Image NOT configured:', ogImage);
  }
  if (iframe) {
    console.log('✅ iframe approach working!');
  }
});
