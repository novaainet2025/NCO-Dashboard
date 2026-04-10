import { test, expect } from '@playwright/test';

test('통합 자산 탭 및 패널 확인', async ({ page }) => {
  test.setTimeout(60000);

  // 콘솔 로그 수집
  const logs: string[] = [];
  page.on('console', (msg) => logs.push(msg.text()));

  await page.goto('http://localhost:6260/web-downloader');
  
  // 페이지 완전 로드 대기
  await page.waitForSelector('text=Web Downloader', { timeout: 30000 });
  await page.waitForTimeout(3000);

  console.log('페이지 로드 완료');

  // 통합 자산 탭 찾기 (여러 방식)
  let unifiedTab = page.locator('button:has-text("통합 자산")');
  let visible = await unifiedTab.isVisible().catch(() => false);

  if (!visible) {
    // 대체 셀렉터
    unifiedTab = page.locator('button').filter({ hasText: '통합 자산' }).first();
    visible = await unifiedTab.isVisible().catch(() => false);
  }

  if (!visible) {
    // 모든 버튼 확인
    const buttons = await page.locator('button').allTextContents();
    console.log('버튼 목록:', buttons.filter(b => b.trim()).slice(0, 15));
  }

  await page.screenshot({ path: 'temp-ing/quick-asset-01-loaded.png' });

  // 탭 클릭 시도
  if (visible) {
    console.log('통합 자산 탭 발견 - 클릭');
    await unifiedTab.click();
    await page.waitForTimeout(4000);
    
    await page.screenshot({ path: 'temp-ing/quick-asset-02-tab-clicked.png' });

    // 패널 내용 확인
    const content = await page.content();
    console.log('라이브러리 포함:', content.includes('라이브러리'));
    console.log('자산 포함:', content.includes('자산'));
    console.log('초기화 중 포함:', content.includes('초기화 중'));
  }

  // 관련 콘솔 로그 출력
  const relatedLogs = logs.filter(l => 
    l.includes('Unified') || l.includes('initialized') || l.includes('assets')
  );
  console.log('\n관련 로그:');
  relatedLogs.slice(0, 15).forEach(l => console.log('  ', l));

  expect(visible).toBe(true);
});
