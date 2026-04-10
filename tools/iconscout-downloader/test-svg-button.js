import { chromium } from 'playwright';
import fs from 'fs-extra';

async function testSvgButton() {
  const browser = await chromium.launch({ headless: false }); // 시각적 확인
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

  console.log('Finding SVG button...');

  // SVG 버튼 찾기
  const svgButton = await page.$('[class*="downloadWrapper"] button:has-text("SVG")');

  if (svgButton) {
    console.log('SVG button found, clicking...');
    await svgButton.click();
    await page.waitForTimeout(3000);

    // 클릭 후 페이지 변화 확인
    const newElements = await page.evaluate(() => {
      // 새로운 모달이나 다이얼로그 확인
      const modals = document.querySelectorAll('[class*="modal"], [role="dialog"], [class*="Modal"]');
      const popups = document.querySelectorAll('[class*="popup"], [class*="Popup"]');

      // 다운로드 관련 새 버튼
      const downloadBtns = document.querySelectorAll('[class*="download"], button:has-text("Download")');

      // 성공 메시지나 토스트
      const toasts = document.querySelectorAll('[class*="toast"], [class*="Toast"], [class*="alert"], [class*="Alert"]');

      return {
        modalsCount: modals.length,
        modalsHTML: Array.from(modals).slice(0, 2).map(m => m.innerHTML.substring(0, 500)),
        popupsCount: popups.length,
        downloadBtns: Array.from(downloadBtns).map(b => ({
          text: b.textContent?.trim().substring(0, 50),
          classes: b.className
        })),
        toasts: Array.from(toasts).map(t => ({
          text: t.textContent?.trim().substring(0, 100),
          classes: t.className
        }))
      };
    });

    console.log('\n=== After SVG Button Click ===');
    console.log('Modals:', newElements.modalsCount);
    console.log('Popups:', newElements.popupsCount);
    console.log('Download buttons:', JSON.stringify(newElements.downloadBtns.slice(0, 5), null, 2));
    console.log('Toasts:', JSON.stringify(newElements.toasts, null, 2));

    if (newElements.modalsHTML.length > 0) {
      console.log('\n=== Modal Content ===');
      console.log(newElements.modalsHTML[0]);
    }
  } else {
    console.log('SVG button not found!');

    // 페이지에 있는 모든 버튼 출력
    const allButtons = await page.$$eval('button', btns =>
      btns.slice(0, 20).map(b => ({
        text: b.textContent?.trim().substring(0, 50),
        classes: b.className
      }))
    );
    console.log('Available buttons:', JSON.stringify(allButtons, null, 2));
  }

  await page.waitForTimeout(5000);
  await browser.close();
}

testSvgButton().catch(console.error);
