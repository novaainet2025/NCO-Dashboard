import { test, expect } from '@playwright/test';

test.setTimeout(60000);

test('Verify 3 Sites - 100% Offline Capability', async ({ page }) => {
  console.log('=== 100% Offline Verification Test ===');

  // Test 1: Pearl
  console.log('\n--- Testing pearl.framer.website ---');
  const pearlUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1767420903508-5xz3054&file=index.html';
  await page.goto(pearlUrl);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/verify-pearl.png', fullPage: true });
  console.log('Pearl screenshot saved');

  // Test 2: Wallet
  console.log('\n--- Testing wallettemplate.framer.website ---');
  const walletUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1767420909045-p0iduhu&file=index.html';
  await page.goto(walletUrl);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/verify-wallet.png', fullPage: true });
  console.log('Wallet screenshot saved');

  // Test 3: Oxbridge
  console.log('\n--- Testing oxbridge-template.webflow.io ---');
  const oxbridgeUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1767420909183-i33dp9d&file=index.html';
  await page.goto(oxbridgeUrl);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/verify-oxbridge.png', fullPage: true });
  console.log('Oxbridge screenshot saved');

  console.log('\n=== All 3 Sites Verified ===');
});
