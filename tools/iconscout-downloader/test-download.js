import { chromium } from 'playwright';
import fs from 'fs-extra';

async function test() {
  console.log('테스트 시작...\n');

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  // 쿠키 추가
  const authState = await fs.readJSON('./auth-state.json');
  await context.addCookies(authState.cookies);
  console.log('✓ 쿠키 로드:', authState.cookies.length);

  const page = await context.newPage();

  // 페이지 로드
  console.log('페이지 로딩...');
  await page.goto('https://iconscout.com/icons/arrow', {
    waitUntil: 'domcontentloaded',
    timeout: 60000
  });

  console.log('✓ 페이지 로드 완료!');
  console.log('  URL:', page.url());

  // 아이콘 링크 찾기
  await page.waitForTimeout(3000);
  const icons = await page.$$('a[href*="/icon/"]');
  console.log('✓ 아이콘 개수:', icons.length);

  if (icons.length > 0) {
    // 첫 번째 아이콘 정보 가져오기
    const firstIcon = icons[0];
    const href = await firstIcon.getAttribute('href');
    console.log('  첫 번째 아이콘:', href);
  }

  await browser.close();
  console.log('\n✅ 테스트 성공! 다운로드 준비 완료.');
}

test().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
