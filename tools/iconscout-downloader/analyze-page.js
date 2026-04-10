import { chromium } from 'playwright';
import fs from 'fs-extra';

async function analyzePage() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ acceptDownloads: true });

  const authState = await fs.readJSON('./auth-state.json');
  await context.addCookies(authState.cookies);

  const page = await context.newPage();

  // 개별 아이콘 페이지로 이동
  await page.goto('https://iconscout.com/icon/arrow-icon_3094378', {
    waitUntil: 'domcontentloaded',
    timeout: 30000
  });
  await page.waitForTimeout(3000);

  // downloadWrapper 내부 분석
  const downloadInfo = await page.evaluate(() => {
    const wrapper = document.querySelector('[class*="downloadWrapper"]');
    if (!wrapper) return { error: 'No download wrapper found' };

    // 모든 버튼과 링크 찾기
    const items = wrapper.querySelectorAll('button, a, [class*="item"], [class*="option"], [class*="format"]');

    return {
      wrapperHTML: wrapper.innerHTML,
      items: Array.from(items).map(item => ({
        tag: item.tagName,
        text: item.textContent ? item.textContent.trim().substring(0, 100) : '',
        classes: item.className,
        href: item.getAttribute('href') || ''
      }))
    };
  });

  console.log('=== Download Wrapper Items ===');
  console.log(JSON.stringify(downloadInfo.items, null, 2));

  console.log('\n=== Full Wrapper HTML ===');
  console.log(downloadInfo.wrapperHTML?.substring(0, 4000));

  await browser.close();
}

analyzePage().catch(console.error);
