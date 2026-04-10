import { test } from '@playwright/test';

test('JS error check', async ({ page }) => {
  const jsErrors: string[] = [];
  const networkErrors: string[] = [];

  page.on('pageerror', (err) => jsErrors.push(err.message));
  page.on('requestfailed', (req) => networkErrors.push(req.url()));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n', {
    timeout: 30000,
  });
  await page.waitForTimeout(5000);

  console.log('JS Errors:', jsErrors.length);
  jsErrors.slice(0, 5).forEach((e) => console.log('-', e.substring(0, 120)));

  console.log('\nNetwork Failures:', networkErrors.length);
  networkErrors.slice(0, 10).forEach((e) => console.log('-', e.split('/').slice(-2).join('/')));

  const framerStatus = await page.evaluate(() => {
    const w = window as any;
    return {
      framer: !!w.__framer,
      React: !!w.React,
      motion: !!w.motion,
      framerImport: !!w.__framer_importFromPackage,
      moduleScripts: document.querySelectorAll('script[type="module"]').length,
    };
  });

  console.log('\nFramer Runtime:');
  console.log('  __framer:', framerStatus.framer);
  console.log('  React:', framerStatus.React);
  console.log('  motion:', framerStatus.motion);
  console.log('  importFromPackage:', framerStatus.framerImport);
  console.log('  module scripts:', framerStatus.moduleScripts);
});
