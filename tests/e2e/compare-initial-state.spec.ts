import { test, expect } from '@playwright/test';

test('Compare initial element states - Original vs Local', async ({ page, context }) => {
  const taskId = 'dl-1766655937657-w5dgmgt';
  const originalUrl = 'https://wallettemplate.framer.website/';
  const localUrl = `http://localhost:6260/api/downloader/preview?taskId=${taskId}`;

  console.log('=== Comparing Initial Element States ===\n');

  // Collect elements with opacity and transform from original
  console.log('1. Loading ORIGINAL site...');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(originalUrl, { timeout: 30000, waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  const originalElements = await page.evaluate(() => {
    const results: any[] = [];
    document.querySelectorAll('[style*="opacity"], [style*="transform"]').forEach((el, idx) => {
      if (idx > 50) return;
      const style = el.getAttribute('style') || '';
      const computed = getComputedStyle(el);
      const rect = el.getBoundingClientRect();

      // Only elements near the top of the page
      if (rect.top < 1500 && rect.bottom > -500) {
        const opacityMatch = style.match(/opacity:\s*([0-9.]+)/);
        const transformMatch = style.match(/transform:\s*([^;]+)/);

        if (opacityMatch || transformMatch) {
          results.push({
            tag: el.tagName,
            inlineOpacity: opacityMatch?.[1] || 'N/A',
            inlineTransform: transformMatch?.[1]?.slice(0, 50) || 'N/A',
            computedOpacity: computed.opacity,
            top: Math.round(rect.top),
          });
        }
      }
    });
    return results;
  });

  console.log(`Original elements: ${originalElements.length}`);
  originalElements.slice(0, 10).forEach((el, i) => {
    console.log(
      `  ${i}: ${el.tag} top=${el.top} inlineOp=${el.inlineOpacity} computedOp=${el.computedOpacity}`
    );
    console.log(`      transform: ${el.inlineTransform}`);
  });

  // Now check local preview
  console.log('\n2. Loading LOCAL preview...');
  const localPage = await context.newPage();
  await localPage.setViewportSize({ width: 1440, height: 900 });
  await localPage.goto(localUrl, { timeout: 30000, waitUntil: 'networkidle' });
  await localPage.waitForTimeout(2000);

  const localElements = await localPage.evaluate(() => {
    const results: any[] = [];
    document.querySelectorAll('[style*="opacity"], [style*="transform"]').forEach((el, idx) => {
      if (idx > 50) return;
      const style = el.getAttribute('style') || '';
      const computed = getComputedStyle(el);
      const rect = el.getBoundingClientRect();

      if (rect.top < 1500 && rect.bottom > -500) {
        const opacityMatch = style.match(/opacity:\s*([0-9.]+)/);
        const transformMatch = style.match(/transform:\s*([^;]+)/);

        if (opacityMatch || transformMatch) {
          results.push({
            tag: el.tagName,
            inlineOpacity: opacityMatch?.[1] || 'N/A',
            inlineTransform: transformMatch?.[1]?.slice(0, 50) || 'N/A',
            computedOpacity: computed.opacity,
            top: Math.round(rect.top),
            hasScrollLinkedClass:
              el.classList.contains('nco-scroll-linked') ||
              el.classList.contains('nco-scroll-linked-preserve'),
          });
        }
      }
    });
    return results;
  });

  console.log(`\nLocal elements: ${localElements.length}`);
  localElements.slice(0, 10).forEach((el, i) => {
    console.log(
      `  ${i}: ${el.tag} top=${el.top} inlineOp=${el.inlineOpacity} computedOp=${el.computedOpacity}`
    );
    console.log(`      transform: ${el.inlineTransform}`);
    console.log(`      scroll-linked: ${el.hasScrollLinkedClass}`);
  });

  // Compare key differences
  console.log('\n=== Key Differences ===');

  // Find elements with opacity < 1 in original but 1 in local
  const opacityDiffs: string[] = [];
  originalElements.forEach((orig, i) => {
    const local = localElements[i];
    if (local && orig.computedOpacity !== local.computedOpacity) {
      opacityDiffs.push(
        `${orig.tag} top=${orig.top}: orig=${orig.computedOpacity} local=${local.computedOpacity}`
      );
    }
  });

  if (opacityDiffs.length > 0) {
    console.log('Elements with different opacity:');
    opacityDiffs.slice(0, 5).forEach((d) => console.log(`  ${d}`));
  } else {
    console.log('All matched elements have same opacity');
  }

  await localPage.close();
});
