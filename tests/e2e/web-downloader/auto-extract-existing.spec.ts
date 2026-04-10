/**
 * 기존 다운로드에서 자동 자산 추출 테스트
 */
import { test, expect } from '@playwright/test';

test('기존 다운로드에서 자동 자산 추출', async ({ page }) => {
  test.setTimeout(120000);

  // 모든 콘솔 로그 수집
  const logs: string[] = [];
  page.on('console', (msg) => {
    const text = `[${msg.type()}] ${msg.text()}`;
    logs.push(text);
    // 실시간 출력
    if (text.includes('UnifiedAssetPanel') || text.includes('UnifiedSystem') || text.includes('extract')) {
      console.log(text);
    }
  });

  console.log('=== 1. 페이지 로드 ===');
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForSelector('text=Web Downloader', { timeout: 30000 });
  await page.waitForTimeout(2000);

  console.log('=== 2. 통합 자산 탭 클릭 ===');
  const unifiedTab = page.locator('button').filter({ hasText: '통합 자산' });
  await expect(unifiedTab).toBeVisible();
  await unifiedTab.click();

  console.log('=== 3. 자동 추출 대기 (최대 30초) ===');
  // 자동 추출이 완료될 때까지 대기
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);

    // 자산이 로드되었는지 확인
    const assetBadge = await page.locator('span').filter({ hasText: /\d+ 자산/ }).first().textContent().catch(() => '0 자산');
    console.log(`대기 ${i+1}초: ${assetBadge}`);

    // 자산이 있으면 중단
    const match = assetBadge?.match(/(\d+) 자산/);
    if (match && parseInt(match[1]) > 0) {
      console.log('✅ 자산 발견!');
      break;
    }
  }

  console.log('=== 4. 최종 상태 확인 ===');
  await page.waitForTimeout(2000);

  // 스크린샷 촬영
  await page.screenshot({ path: 'temp-ing/auto-extract-existing-result.png' });

  // 자산 수 확인
  const finalAssetBadge = await page.locator('span').filter({ hasText: /\d+ 자산/ }).first().textContent().catch(() => '0 자산');
  console.log('최종 자산 수:', finalAssetBadge);

  // 자산 카드 수 확인
  const assetCards = await page.locator('[class*="cursor-pointer"][class*="rounded-lg"][class*="border"]').count();
  console.log('자산 카드 수:', assetCards);

  console.log('=== 5. 관련 로그 ===');
  logs.filter(l =>
    l.includes('UnifiedAssetPanel') ||
    l.includes('UnifiedSystem') ||
    l.includes('extract') ||
    l.includes('Registered')
  ).forEach(l => console.log(l));

  // 자산이 있어야 함 (기존 다운로드가 있다면)
  const hasAssets = finalAssetBadge?.includes('0 자산') === false;
  console.log('자산 존재:', hasAssets);
});
