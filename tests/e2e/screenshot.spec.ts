import { test, expect } from '@playwright/test';

test('capture NCO-Dashboard screenshot', async ({ page }) => {
  // 콘솔 로그 캡처
  const consoleLogs: string[] = [];
  const consoleErrors: string[] = [];

  page.on('console', msg => {
    const msgType = msg.type();
    if (msgType === 'error') {
      consoleErrors.push(msg.text());
    } else {
      consoleLogs.push('[' + msgType + '] ' + msg.text());
    }
  });

  page.on('pageerror', error => {
    consoleErrors.push('Page Error: ' + error.message);
  });

  await page.goto('http://localhost:6260/');
  await page.waitForTimeout(3000);

  // 전체 페이지 스크린샷
  await page.screenshot({ path: '/tmp/nco-dashboard-full.png', fullPage: true });

  // 페이지 타이틀 확인
  const title = await page.title();
  console.log('=== Page Info ===');
  console.log('Page Title:', title);
  console.log('Page URL:', page.url());

  // HTML 구조 확인
  const html = await page.content();
  console.log('\n=== HTML Structure ===');
  console.log('HTML length:', html.length);
  console.log('Has #root:', html.includes('id="root"'));

  // 주요 컴포넌트 확인
  console.log('\n=== Component Check ===');
  const root = page.locator('#root');
  const rootVisible = await root.isVisible().catch(() => false);
  console.log('#root visible:', rootVisible);

  const rootContent = await root.innerHTML().catch(() => 'N/A');
  console.log('#root content length:', rootContent.length);
  console.log('#root content preview:', rootContent.substring(0, 500));

  // 콘솔 에러 출력
  if (consoleErrors.length > 0) {
    console.log('\n=== Console Errors ===');
    consoleErrors.forEach(e => console.log(e));
  }

  console.log('\n=== Test Complete ===');
});
