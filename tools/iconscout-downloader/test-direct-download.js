import { chromium } from 'playwright';
import fs from 'fs-extra';

async function testDirectDownload() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ acceptDownloads: true });

  const authState = await fs.readJSON('./auth-state.json');
  await context.addCookies(authState.cookies);

  const page = await context.newPage();

  // 다운로드 이벤트 리스너
  page.on('download', download => {
    console.log('🎉 Download event triggered!');
    console.log('  Filename:', download.suggestedFilename());
    console.log('  URL:', download.url());
  });

  // 네트워크 요청 모니터링
  page.on('response', response => {
    const url = response.url();
    if (url.includes('.svg') || url.includes('download') || url.includes('blob')) {
      console.log('📡 Response:', response.status(), url.substring(0, 100));
    }
  });

  // 개별 아이콘 페이지로 이동
  await page.goto('https://iconscout.com/icon/arrow-icon_3094378', {
    waitUntil: 'domcontentloaded',
    timeout: 30000
  });
  await page.waitForTimeout(3000);

  // 메인 다운로드 버튼의 왼쪽 부분 클릭 (Download SVG 텍스트 부분)
  console.log('Looking for Download SVG button...');

  // 방법 1: 텍스트로 찾기
  const downloadSvgBtn = await page.$('button:has-text("Download SVG")');
  if (downloadSvgBtn) {
    console.log('Found "Download SVG" button');

    // 클릭 전 버튼 정보
    const btnInfo = await downloadSvgBtn.evaluate(el => ({
      text: el.textContent,
      classes: el.className,
      tag: el.tagName
    }));
    console.log('Button info:', JSON.stringify(btnInfo));

    // 클릭
    console.log('Clicking Download SVG button...');
    await downloadSvgBtn.click();
    await page.waitForTimeout(3000);
  } else {
    console.log('"Download SVG" button not found, trying alternative...');

    // 방법 2: 클래스로 찾기
    const altBtn = await page.$('.btnDownload_UEEna');
    if (altBtn) {
      console.log('Found button by class');
      await altBtn.click();
      await page.waitForTimeout(3000);
    }
  }

  // 스크린샷
  await page.screenshot({ path: 'after-click.png' });
  console.log('Screenshot saved: after-click.png');

  // 페이지에 새로운 다운로드 링크가 생겼는지 확인
  const downloadLinks = await page.$$eval('a[download], a[href*=".svg"], a[href*="blob"]', links =>
    links.map(l => ({
      href: l.href?.substring(0, 100),
      download: l.download,
      text: l.textContent?.substring(0, 50)
    }))
  );
  console.log('Download links found:', JSON.stringify(downloadLinks, null, 2));

  await page.waitForTimeout(5000);
  await browser.close();
}

testDirectDownload().catch(console.error);
