import { test, expect } from '@playwright/test';

test('자동 추출 파이프라인 디버그', async ({ page, request }) => {
  test.setTimeout(90000);

  // 브라우저 콘솔 로그 전체 수집
  const allLogs: string[] = [];
  page.on('console', (msg) => {
    allLogs.push('[' + msg.type() + '] ' + msg.text());
  });

  console.log('=== 1. 완료된 태스크 확인 ===');
  const tasksRes = await request.get('http://localhost:6260/api/downloader/tasks');
  const tasks = await tasksRes.json();
  const completedTask = tasks.tasks?.find((t: any) => t.status === 'completed');

  if (!completedTask) {
    console.log('완료된 태스크 없음');
    expect(true).toBe(true);
    return;
  }

  console.log('태스크 ID:', completedTask.id);
  console.log('URL:', completedTask.url);

  console.log('\n=== 2. 추출 API 직접 호출 ===');
  const extractRes = await request.post(
    'http://localhost:6260/api/downloader/tasks/' + completedTask.id + '/extract-unified-assets'
  );
  const extractData = await extractRes.json();

  console.log('API 응답:');
  console.log('  success:', extractData.success);
  console.log('  html:', (extractData.html?.length || 0), 'chars');
  console.log('  css:', (extractData.css?.length || 0), 'chars');
  console.log('  js:', (extractData.js?.length || 0), 'chars');

  console.log('\n=== 3. 페이지 로드 ===');
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForSelector('text=Web Downloader', { timeout: 30000 });
  await page.waitForTimeout(3000);

  console.log('\n=== 4. 브라우저에서 추출 테스트 ===');
  // 브라우저에서 직접 getUnifiedSystem 테스트
  const testResult = await page.evaluate(async () => {
    try {
      // window에서 시스템 가져오기 시도
      // @ts-ignore
      const mod = await import('/src/lib/web-downloader/unified-system.ts');
      const system = mod.getUnifiedSystem();

      await system.waitForInit();

      const stats = system.getStatistics();
      const assetCount = system.assetCount;

      return {
        success: true,
        initialized: system.isInitialized,
        assetCount: assetCount,
        stats: stats,
      };
    } catch (error) {
      return {
        success: false,
        error: String(error),
      };
    }
  });

  console.log('테스트 결과:', JSON.stringify(testResult, null, 2));

  // 잠시 대기
  await page.waitForTimeout(2000);

  console.log('\n=== 5. 관련 콘솔 로그 ===');
  allLogs.filter(l =>
    l.includes('Unified') ||
    l.includes('System') ||
    l.includes('asset') ||
    l.includes('extract') ||
    l.includes('initialized')
  ).slice(0, 20).forEach(l => console.log(l));

  // 통합 자산 탭 확인
  console.log('\n=== 6. 통합 자산 탭 ===');
  const unifiedTab = page.locator('button').filter({ hasText: '통합 자산' }).first();
  if (await unifiedTab.isVisible()) {
    await unifiedTab.click();
    await page.waitForTimeout(2000);
  }

  await page.screenshot({ path: 'temp-ing/debug-extraction-result.png' });

  expect(testResult.success).toBe(true);
});
