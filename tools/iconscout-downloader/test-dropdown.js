import { chromium } from 'playwright';
import fs from 'fs-extra';

async function testDropdown() {
  const browser = await chromium.launch({ headless: false });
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

  // 메인 다운로드 버튼 찾기 (드롭다운 토글)
  console.log('Looking for main download button...');

  const mainDownloadBtn = await page.$('button.btnDownload_UEEna, button[class*="btnDownload"]');

  if (mainDownloadBtn) {
    console.log('Main download button found, clicking to open dropdown...');
    await mainDownloadBtn.click();
    await page.waitForTimeout(1000);

    // 드롭다운이 열렸는지 확인
    const dropdown = await page.$('[class*="dropdown-menu"][class*="show"], [class*="Dropdown"][aria-expanded="true"], .show[class*="dropdown"]');
    console.log('Dropdown opened:', !!dropdown);

    // SVG 버튼 다시 찾기
    const svgButton = await page.$('button:has-text("SVG"):visible');
    if (svgButton) {
      console.log('SVG button now visible!');

      // 스크린샷
      await page.screenshot({ path: 'dropdown-open.png' });
      console.log('Screenshot saved: dropdown-open.png');

      // SVG 버튼 클릭 테스트
      console.log('Clicking SVG button...');

      // 다운로드 이벤트 리스너 설정
      page.on('download', download => {
        console.log('Download started:', download.suggestedFilename());
      });

      await svgButton.click();
      await page.waitForTimeout(5000);
    } else {
      // 드롭다운 내 모든 버튼 확인
      const dropdownBtns = await page.$$eval('[class*="downloadWrapper"] button, .dropdown-menu button', btns =>
        btns.map(b => ({
          text: b.textContent?.trim().substring(0, 50),
          visible: b.offsetParent !== null
        }))
      );
      console.log('Buttons in dropdown:', JSON.stringify(dropdownBtns, null, 2));
    }
  } else {
    console.log('Main download button not found!');

    // 페이지의 다운로드 관련 버튼 모두 출력
    const allDownloadBtns = await page.$$eval('[class*="download"], [class*="Download"]', btns =>
      btns.map(b => ({
        tag: b.tagName,
        text: b.textContent?.trim().substring(0, 50),
        classes: b.className,
        visible: b.offsetParent !== null
      }))
    );
    console.log('All download buttons:', JSON.stringify(allDownloadBtns.slice(0, 10), null, 2));
  }

  await page.waitForTimeout(3000);
  await browser.close();
}

testDropdown().catch(console.error);
