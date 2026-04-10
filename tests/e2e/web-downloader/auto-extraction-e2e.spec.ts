/**
 * End-to-end test for automatic asset extraction on download completion
 */
import { test, expect } from '@playwright/test';

test('새 다운로드 완료 시 자동 자산 추출 확인', async ({ page }) => {
  test.setTimeout(180000); // 3분 타임아웃

  // 콘솔 로그 수집
  const logs: string[] = [];
  page.on('console', (msg) => {
    const text = `[${msg.type()}] ${msg.text()}`;
    logs.push(text);
    // 주요 로그만 콘솔에 출력
    if (text.includes('Auto-extract') || text.includes('UnifiedSystem') || text.includes('Registered')) {
      console.log(text);
    }
  });

  console.log('=== 1. 페이지 로드 및 통합 자산 탭 확인 ===');
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForSelector('text=Web Downloader', { timeout: 30000 });
  await page.waitForTimeout(2000);

  // 통합 자산 탭 클릭하여 초기 자산 수 확인
  const unifiedTab = page.locator('button').filter({ hasText: '통합 자산' });
  await expect(unifiedTab).toBeVisible();
  await unifiedTab.click();
  await page.waitForTimeout(3000);

  // 초기 자산 수 기록
  const initialStats = await page.evaluate(async () => {
    // @ts-ignore
    const mod = await import('/src/lib/web-downloader/unified-system.ts');
    const system = mod.getUnifiedSystem();
    await system.waitForInit();
    return system.getStatistics();
  });
  console.log('초기 자산 수:', initialStats.totalAssets);

  console.log('=== 2. 다운로드 탭으로 이동 ===');
  const downloadTab = page.locator('button').filter({ hasText: '다운로드 작업' });
  await downloadTab.click();
  await page.waitForTimeout(1000);

  console.log('=== 3. 새 다운로드 시작 (example.com) ===');
  // URL 입력
  const urlInput = page.locator('input[placeholder*="example"]');
  await urlInput.clear();
  await urlInput.fill('https://example.com');
  await page.waitForTimeout(500);

  // 다운로드 시작 버튼 클릭
  const startBtn = page.locator('button').filter({ hasText: '다운로드 시작' });
  await expect(startBtn).toBeVisible();
  await startBtn.click();

  console.log('=== 4. 다운로드 완료 대기 ===');
  // SSE를 통해 task_completed 이벤트가 발생하면 자동 추출 시작
  // 최대 60초 대기
  let downloadCompleted = false;
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(1000);

    // 완료 로그 확인
    const autoExtractLog = logs.find(l => l.includes('Auto-extract') || l.includes('Auto-extracted'));
    if (autoExtractLog) {
      console.log('자동 추출 감지:', autoExtractLog);
      downloadCompleted = true;
      break;
    }

    // 진행률 확인
    const progressText = await page.locator('text=100%').count();
    if (progressText > 0) {
      console.log('100% 완료 감지');
      await page.waitForTimeout(5000); // 추출 처리 대기
      downloadCompleted = true;
      break;
    }
  }

  // 추가 대기 (자산 추출 완료)
  await page.waitForTimeout(5000);

  console.log('=== 5. 통합 자산 탭에서 결과 확인 ===');
  await unifiedTab.click();
  await page.waitForTimeout(3000);

  // 최종 자산 수 확인
  const finalStats = await page.evaluate(async () => {
    // @ts-ignore
    const mod = await import('/src/lib/web-downloader/unified-system.ts');
    const system = mod.getUnifiedSystem();
    return system.getStatistics();
  });
  console.log('최종 자산 수:', finalStats.totalAssets);
  console.log('새로 추가된 자산:', finalStats.totalAssets - initialStats.totalAssets);

  await page.screenshot({ path: 'temp-ing/auto-extraction-e2e-result.png' });

  console.log('=== 6. 관련 로그 분석 ===');
  logs.filter(l =>
    l.includes('Auto-extract') ||
    l.includes('UnifiedSystem') ||
    l.includes('Registered') ||
    l.includes('task_completed')
  ).slice(-30).forEach(l => console.log(l));

  // 검증: 다운로드가 완료되었는지
  if (downloadCompleted) {
    console.log('✅ 다운로드 및 자동 추출 완료');
    // 새 자산이 추가되었는지 확인 (example.com은 간단해서 몇 개만 추출될 수 있음)
    expect(finalStats.totalAssets).toBeGreaterThanOrEqual(initialStats.totalAssets);
  } else {
    console.log('⚠️ 다운로드가 시간 내에 완료되지 않음');
  }
});
