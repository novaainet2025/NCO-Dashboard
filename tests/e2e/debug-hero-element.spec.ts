import { test } from '@playwright/test';

const TASK_ID = 'dl-1766661392571-rf0oj3m';

test('h1 요소 상세 분석', async ({ browser }) => {
  const [origCtx, localCtx] = await Promise.all([
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
    browser.newContext({ viewport: { width: 1280, height: 800 } }),
  ]);

  const [origPage, localPage] = await Promise.all([origCtx.newPage(), localCtx.newPage()]);

  await Promise.all([
    origPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle', timeout: 60000 }),
    localPage.goto(
      `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}&file=index.html`,
      {
        waitUntil: 'networkidle',
        timeout: 30000,
      }
    ),
  ]);

  await Promise.all([origPage.waitForTimeout(3000), localPage.waitForTimeout(3000)]);

  // 스크롤 300px
  await Promise.all([
    origPage.evaluate(() => window.scrollTo(0, 300)),
    localPage.evaluate(() => window.scrollTo(0, 300)),
  ]);

  await Promise.all([origPage.waitForTimeout(500), localPage.waitForTimeout(500)]);

  // h1 요소 상세 분석
  const [origInfo, localInfo] = await Promise.all([
    origPage.evaluate(() => {
      const h1 = document.querySelector('h1');
      if (!h1) return { found: false };

      const style = getComputedStyle(h1);
      const parent = h1.parentElement;
      const grandparent = parent?.parentElement;

      return {
        found: true,
        h1: {
          opacity: style.opacity,
          transform: style.transform,
          innerHTML: h1.innerHTML.slice(0, 200),
          className: h1.className,
          style: h1.getAttribute('style'),
        },
        parent: parent
          ? {
              tag: parent.tagName,
              class: parent.className,
              opacity: getComputedStyle(parent).opacity,
              transform: getComputedStyle(parent).transform,
              style: parent.getAttribute('style'),
            }
          : null,
        grandparent: grandparent
          ? {
              tag: grandparent.tagName,
              class: grandparent.className,
              opacity: getComputedStyle(grandparent).opacity,
              transform: getComputedStyle(grandparent).transform,
              style: grandparent.getAttribute('style'),
            }
          : null,
      };
    }),
    localPage.evaluate(() => {
      const h1 = document.querySelector('h1');
      if (!h1) return { found: false };

      const style = getComputedStyle(h1);
      const parent = h1.parentElement;
      const grandparent = parent?.parentElement;

      return {
        found: true,
        h1: {
          opacity: style.opacity,
          transform: style.transform,
          innerHTML: h1.innerHTML.slice(0, 200),
          className: h1.className,
          style: h1.getAttribute('style'),
        },
        parent: parent
          ? {
              tag: parent.tagName,
              class: parent.className,
              opacity: getComputedStyle(parent).opacity,
              transform: getComputedStyle(parent).transform,
              style: parent.getAttribute('style'),
            }
          : null,
        grandparent: grandparent
          ? {
              tag: grandparent.tagName,
              class: grandparent.className,
              opacity: getComputedStyle(grandparent).opacity,
              transform: getComputedStyle(grandparent).transform,
              style: grandparent.getAttribute('style'),
            }
          : null,
      };
    }),
  ]);

  console.log('\n=== 원본 h1 정보 ===');
  console.log(JSON.stringify(origInfo, null, 2));

  console.log('\n=== 로컬 h1 정보 ===');
  console.log(JSON.stringify(localInfo, null, 2));

  await origCtx.close();
  await localCtx.close();
});
