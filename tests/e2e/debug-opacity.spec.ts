import { test } from '@playwright/test';

test('Debug opacity source', async ({ page }) => {
  await page.goto('http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n', {
    timeout: 30000,
  });
  await page.waitForTimeout(3000);

  const opacityInfo = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    if (!h1) return { error: 'h1 not found' };

    const computed = getComputedStyle(h1);
    const inlineOpacity = h1.style.opacity;

    // Check parent chain
    let el: HTMLElement | null = h1;
    const chain: { tag: string; opacity: string; inlineOpacity: string }[] = [];
    while (el && chain.length < 10) {
      const s = getComputedStyle(el);
      chain.push({
        tag: el.tagName + (el.className ? '.' + el.className.split(' ')[0] : ''),
        opacity: s.opacity,
        inlineOpacity: el.style.opacity || 'none',
      });
      el = el.parentElement;
    }

    return {
      h1InlineOpacity: inlineOpacity,
      h1ComputedOpacity: computed.opacity,
      h1OuterHTML: h1.outerHTML.slice(0, 300),
      chain,
    };
  });

  console.log('=== Opacity Debug ===');
  console.log(JSON.stringify(opacityInfo, null, 2));
});
