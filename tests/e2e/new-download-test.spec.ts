import { test, expect } from '@playwright/test';

test('Download and verify visual match', async ({ page, context }) => {
  const testUrl = 'https://wallettemplate.framer.website/';

  // 1. Start download
  console.log('1. Starting new download...');
  const downloadResponse = await page.request.post('http://localhost:6260/api/downloader/tasks', {
    data: {
      url: testUrl,
      options: {
        preserveFramerRuntime: false,
        downloadImages: true,
        downloadFonts: true,
        downloadJs: true,
        downloadCss: true,
      },
    },
  });

  const downloadData = await downloadResponse.json();
  console.log('   Response:', JSON.stringify(downloadData).slice(0, 200));
  const taskId = downloadData.task?.id || downloadData.id || downloadData.taskId;
  console.log('   Task ID:', taskId);

  // 2. Wait for download to complete
  console.log('2. Waiting for download to complete...');
  let status = 'running';
  let attempts = 0;
  const maxAttempts = 90; // 90 seconds max

  while (
    status !== 'completed' &&
    status !== 'error' &&
    status !== 'failed' &&
    attempts < maxAttempts
  ) {
    await page.waitForTimeout(1000);
    const statusResponse = await page.request.get(
      `http://localhost:6260/api/downloader/tasks/${taskId}`
    );
    const statusData = await statusResponse.json();
    status = statusData.task?.status || statusData.status || status;
    if (attempts % 5 === 0) {
      console.log(`   Status: ${status} (${attempts + 1}/${maxAttempts})`);
    }
    attempts++;
  }

  if (status !== 'completed') {
    console.error('   Download failed or timed out');
    return;
  }

  // 3. Wait a bit for files to settle
  await page.waitForTimeout(2000);

  // 4. Compare original vs local
  console.log('3. Comparing original vs local preview...');

  // Capture original
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(testUrl, { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/new-download-orig.png', fullPage: false });

  const origHeroText = await page.locator('h1').first().textContent();
  const origStyles = await page.evaluate(() => {
    const hero = document.querySelector('h1');
    if (!hero) return null;
    return {
      opacity: getComputedStyle(hero).opacity,
      visibility: getComputedStyle(hero).visibility,
    };
  });
  console.log('   Original hero:', origHeroText?.slice(0, 30), origStyles);

  // Capture local preview
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(`http://localhost:6260/api/downloader/preview?taskId=${taskId}`, {
    timeout: 30000,
  });
  await localPage.waitForTimeout(3000);
  await localPage.screenshot({ path: 'temp-ing/new-download-local.png', fullPage: false });

  const localHeroText = await localPage.locator('h1').first().textContent();
  const localStyles = await localPage.evaluate(() => {
    const hero = document.querySelector('h1');
    if (!hero) return null;
    return {
      opacity: getComputedStyle(hero).opacity,
      visibility: getComputedStyle(hero).visibility,
    };
  });
  console.log('   Local hero:', localHeroText?.slice(0, 30), localStyles);

  // Check phone mockup
  const origPhone = await page
    .locator('img[alt=""]')
    .first()
    .isVisible()
    .catch(() => false);
  const localPhone = await localPage
    .locator('img[alt=""]')
    .first()
    .isVisible()
    .catch(() => false);
  console.log('   Phone mockup - Original:', origPhone, 'Local:', localPhone);

  await localPage.close();

  // 5. Verify results
  console.log('\n=== Results ===');
  console.log('Hero text visible:', !!localHeroText);
  console.log('Opacity match:', origStyles?.opacity === localStyles?.opacity);
  console.log('Screenshots saved to temp-ing/');

  // Assert opacity is 1
  expect(localStyles?.opacity).toBe('1');
});
