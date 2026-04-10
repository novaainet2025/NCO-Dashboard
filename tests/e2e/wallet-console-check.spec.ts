import { test, expect } from '@playwright/test';

test('wallettemplate 콘솔 에러 확인', async ({ page }) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const logs: string[] = [];

  // 콘솔 메시지 캡처
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      errors.push(text);
    } else if (msg.type() === 'warning') {
      warnings.push(text);
    } else {
      logs.push(text);
    }
  });

  // 페이지 에러 캡처
  page.on('pageerror', (err) => {
    errors.push(`PageError: ${err.message}`);
  });

  console.log('=== 로컬 미리보기 콘솔 확인 ===\n');
  await page.goto('http://localhost:6260/api/downloader/preview?taskId=dl-1766636139435-1puvpy1', {
    waitUntil: 'networkidle',
  });

  await page.waitForTimeout(3000);

  console.log('Errors:', errors.length);
  errors.forEach((e) => console.log('  ERROR:', e.substring(0, 200)));

  console.log('\nWarnings:', warnings.length);
  warnings.slice(0, 5).forEach((w) => console.log('  WARN:', w.substring(0, 150)));

  console.log('\nLogs (NCO/Framer related):');
  logs
    .filter((l) => l.includes('NCO') || l.includes('Framer') || l.includes('framer'))
    .forEach((l) => console.log('  LOG:', l.substring(0, 150)));

  // Framer 런타임 상태 확인
  const framerStatus = await page.evaluate(() => {
    return {
      hasFramerGlobal: typeof (window as any).__FRAMER__ !== 'undefined',
      hasFramerImport: typeof (window as any).__framer_importFromPackage !== 'undefined',
      hasHydrateData: !!document.querySelector('[data-framer-hydrate-v2]'),
      hasAppearContent: !!document.getElementById('__framer__appearAnimationsContent'),
      hasAnimator: typeof (window as any).animator !== 'undefined',
      documentClasses: document.documentElement.className,
    };
  });

  console.log('\nFramer Status:', JSON.stringify(framerStatus, null, 2));
});
