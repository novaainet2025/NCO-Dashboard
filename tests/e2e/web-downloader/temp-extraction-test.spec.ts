/**
 * End-to-end test for automatic asset extraction on download completion
 */
import { test, expect } from '@playwright/test';

const SITES_TO_TEST = [
  { name: 'BootstrapExamples', url: 'https://getbootstrap.com/docs/5.3/examples/' },
  { name: 'TailwindCSS', url: 'https://tailwindcss.com/' },
  { name: 'Stripe', url: 'https://stripe.com/' },
];

for (const site of SITES_TO_TEST) {
  test(`새 다운로드 완료 시 자동 자산 추출 확인: ${site.name}`, async ({ page }) => {
    test.setTimeout(300000); // 5분 타임아웃

    const logs: string[] = [];
    page.on('console', (msg) => {
      const text = `[${msg.type()}] ${msg.text()}`;
      logs.push(text);
      if (text.includes('Auto-extract') || text.includes('UnifiedSystem') || text.includes('Registered') || text.includes('component-extractor') || text.includes('Error')) {
        console.log(text);
      }
    });

    console.log(`=== [${site.name}] 1. 페이지 로드 및 UI 대기 ===`);
    await page.goto('http://localhost:6260/web-downloader', { timeout: 60000 });
    
    // 1. 가장 기본적인 UI 요소가 렌더링될 때까지 대기
    await expect(page.locator('h1:has-text("Web Downloader")')).toBeVisible({ timeout: 45000 });
    console.log(`[${site.name}] Web Downloader 페이지 H1 로드 완료.`);

    // 2. 탭 버튼들이 나타날 때까지 대기
    const unifiedTab = page.locator('button:has-text("통합 자산")');
    const downloadTab = page.locator('button:has-text("다운로드 작업")');
    await expect(unifiedTab).toBeVisible({ timeout: 20000 });
    await expect(downloadTab).toBeVisible({ timeout: 20000 });
    console.log(`[${site.name}] 탭 버튼들 확인.`);

    // 3. 초기 자산 수 기록
    await unifiedTab.click();
    await page.waitForTimeout(5000); // 데이터 로드 대기
    const initialStats = await page.evaluate(async () => {
      // @ts-ignore
      const mod = await import('/src/lib/web-downloader/unified-system.ts');
      const system = mod.getUnifiedSystem();
      await system.waitForInit();
      return system.getStatistics();
    });
    console.log(`[${site.name}] 초기 자산 수:`, initialStats.totalAssets);

    // 4. 다운로드 탭으로 이동
    await downloadTab.click();

    // 5. 다운로드 시작
    console.log(`=== [${site.name}] 2. 다운로드 시작 (${site.url}) ===`);
    const urlInput = page.locator('input[placeholder*="example"]');
    await expect(urlInput).toBeVisible({ timeout: 15000 });
    await urlInput.clear();
    await urlInput.fill(site.url);

    const startBtn = page.locator('button:has-text("다운로드 시작")');
    await expect(startBtn).toBeEnabled({ timeout: 15000 });
    await startBtn.click();
    console.log(`[${site.name}] 다운로드 시작됨.`);

    // 6. 다운로드 완료 대기
    console.log(`=== [${site.name}] 3. 다운로드 완료 및 추출 대기 ===`);
    await expect(page.locator(`text=${site.url}`)).toBeVisible({ timeout: 20000 });

    await expect(page.locator('text=Completed').or(page.locator('text=100%'))).toHaveCount(1, { timeout: 240000 });
    console.log(`[${site.name}] 다운로드 100% 완료. 자동 추출 대기...`);

    // 자동 추출이 완료되었음을 나타내는 UI 변경 대기 (예: 통합 자산 수 증가)
    await page.waitForFunction(async (initialCount) => {
        // @ts-ignore
        const mod = await import('/src/lib/web-downloader/unified-system.ts');
        const system = mod.getUnifiedSystem();
        const currentStats = system.getStatistics();
        return currentStats.totalAssets > initialCount;
    }, initialStats.totalAssets, { timeout: 60000 });
    console.log(`[${site.name}] 자산 수 증가 감지.`);

    // 7. 최종 결과 확인
    console.log(`=== [${site.name}] 4. 최종 결과 확인 ===`);
    await unifiedTab.click();
    await page.waitForTimeout(5000);

    const finalStats = await page.evaluate(async () => {
      // @ts-ignore
      const mod = await import('/src/lib/web-downloader/unified-system.ts');
      const system = mod.getUnifiedSystem();
      return system.getStatistics();
    });
    console.log(`[${site.name}] 최종 자산 수:`, finalStats.totalAssets);
    const newAssets = finalStats.totalAssets - initialStats.totalAssets;
    console.log(`[${site.name}] 새로 추가된 자산:`, newAssets);

    await page.screenshot({ path: `temp-ing/auto-extraction-${site.name}.png` });

    // 검증
    expect(newAssets).toBeGreaterThan(5);
  });
}
