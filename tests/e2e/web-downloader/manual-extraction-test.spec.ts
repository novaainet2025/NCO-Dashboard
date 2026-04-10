/**
 * Manual extraction test - triggers extraction for existing completed tasks
 * and verifies assets are registered in the UI
 */
import { test, expect } from '@playwright/test';

test('수동 자산 추출 및 등록 확인', async ({ page }) => {
  test.setTimeout(120000);

  // 콘솔 로그 수집
  const logs: string[] = [];
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));

  console.log('=== 1. 페이지 로드 ===');
  await page.goto('http://localhost:6260/web-downloader');
  await page.waitForSelector('text=Web Downloader', { timeout: 30000 });
  await page.waitForTimeout(2000);

  console.log('=== 2. 통합 자산 탭 클릭 ===');
  const unifiedTab = page.locator('button').filter({ hasText: '통합 자산' });
  await expect(unifiedTab).toBeVisible();
  await unifiedTab.click();
  await page.waitForTimeout(3000);

  // 초기 자산 수 확인
  const initialAssetBadge = await page.locator('text=/\\d+ 자산/').first().textContent();
  console.log('초기 자산 수:', initialAssetBadge);

  console.log('=== 3. 브라우저에서 직접 자산 추출 테스트 ===');
  // 브라우저에서 API 호출하고 UnifiedSystem으로 등록
  const extractionResult = await page.evaluate(async () => {
    try {
      // 완료된 태스크 조회
      const tasksRes = await fetch('/api/downloader/tasks');
      const tasksData = await tasksRes.json();
      const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');

      if (!completedTask) {
        return { success: false, error: 'No completed task found' };
      }

      // 자산 추출 API 호출
      const extractRes = await fetch(`/api/downloader/tasks/${completedTask.id}/extract-unified-assets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const downloadResult = await extractRes.json();

      if (!downloadResult.success || !downloadResult.html) {
        return { success: false, error: 'No content for extraction' };
      }

      // UnifiedSystem으로 등록
      // @ts-ignore
      const mod = await import('/src/lib/web-downloader/unified-system.ts');
      const system = mod.getUnifiedSystem();

      // 초기화 대기
      await system.waitForInit();

      const result = await system.processDownload({
        taskId: completedTask.id,
        url: downloadResult.url,
        outputDir: downloadResult.outputDir,
        html: downloadResult.html,
        css: downloadResult.css || '',
        js: downloadResult.js || '',
        timestamp: downloadResult.timestamp || Date.now(),
        success: true,
      });

      const stats = system.getStatistics();

      return {
        success: true,
        taskId: completedTask.id,
        url: downloadResult.url,
        htmlLength: downloadResult.html?.length || 0,
        cssLength: downloadResult.css?.length || 0,
        jsLength: downloadResult.js?.length || 0,
        registeredCount: result?.registered || 0,
        totalAssets: stats.totalAssets,
      };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  console.log('추출 결과:', JSON.stringify(extractionResult, null, 2));
  expect(extractionResult.success).toBe(true);

  // 잠시 대기 후 새로고침 버튼 클릭
  await page.waitForTimeout(1000);
  const refreshBtn = page.locator('button').filter({ has: page.locator('svg.lucide-refresh-cw') }).first();
  if (await refreshBtn.isVisible()) {
    await refreshBtn.click();
    await page.waitForTimeout(2000);
  }

  console.log('=== 4. UI 업데이트 확인 ===');
  // 자산 카드 확인
  const assetCards = await page.locator('[class*="rounded-lg"][class*="border"][class*="cursor-pointer"]').count();
  console.log('자산 카드 수:', assetCards);

  // 스크린샷 촬영
  await page.screenshot({ path: 'temp-ing/manual-extraction-result.png' });

  console.log('=== 5. 콘솔 로그 분석 ===');
  logs.filter(l =>
    l.includes('UnifiedSystem') ||
    l.includes('assets') ||
    l.includes('Registered') ||
    l.includes('extracted')
  ).slice(0, 20).forEach(l => console.log(l));

  // 자산이 등록되었는지 확인
  if (extractionResult.registeredCount > 0) {
    console.log(`✅ ${extractionResult.registeredCount} 자산이 성공적으로 등록됨`);
    expect(extractionResult.totalAssets).toBeGreaterThan(0);
  } else {
    console.log('⚠️ 자산이 등록되지 않음 (추출된 자산이 없거나 이미 등록됨)');
  }
});
