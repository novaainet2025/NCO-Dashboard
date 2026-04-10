import { test, expect } from '@playwright/test';

/**
 * Web Downloader - 실제 버튼 동작 테스트
 */

test.describe('Web Downloader Real Button Test', () => {

  test('nomore-agency 버튼 테스트', async ({ page }) => {
    // 콘솔 로그 수집
    const logs: string[] = [];
    page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));

    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // nomore-agency 작업 클릭
    const nomoreTask = page.locator('text=nomore-agency').first();
    if (await nomoreTask.count() > 0) {
      await nomoreTask.click();
      await page.waitForTimeout(1000);
      console.log('nomore-agency 선택됨');
    }

    // 스크린샷 1: 선택 후
    await page.screenshot({
      path: 'tests/screenshots/real-test-01-selected.png',
      fullPage: true
    });

    // 링크 검증 버튼 찾기 및 클릭
    const verifyBtn = page.locator('button:has-text("링크 검증")').first();
    if (await verifyBtn.count() > 0) {
      // 버튼 활성화 상태 확인
      const isDisabled = await verifyBtn.isDisabled();
      console.log(`링크 검증 버튼 disabled: ${isDisabled}`);

      if (!isDisabled) {
        // API 응답 모니터링
        const responsePromise = page.waitForResponse(
          response => response.url().includes('/verify-links'),
          { timeout: 30000 }
        ).catch(() => null);

        await verifyBtn.click();
        console.log('링크 검증 버튼 클릭됨');

        const response = await responsePromise;
        if (response) {
          const json = await response.json().catch(() => null);
          console.log('API 응답:', JSON.stringify(json));
        }

        await page.waitForTimeout(3000);
      }
    }

    // 스크린샷 2: 링크 검증 후
    await page.screenshot({
      path: 'tests/screenshots/real-test-02-verify-links.png',
      fullPage: true
    });

    // 강화 버튼 테스트
    const enhanceBtn = page.locator('button:has-text("강화")').first();
    if (await enhanceBtn.count() > 0 && !await enhanceBtn.isDisabled()) {
      const responsePromise = page.waitForResponse(
        response => response.url().includes('/enhance') || response.url().includes('/enhancement'),
        { timeout: 30000 }
      ).catch(() => null);

      await enhanceBtn.click();
      console.log('강화 버튼 클릭됨');

      const response = await responsePromise;
      if (response) {
        const json = await response.json().catch(() => null);
        console.log('강화 API 응답:', JSON.stringify(json));
      }

      await page.waitForTimeout(3000);
    }

    // 스크린샷 3: 강화 후
    await page.screenshot({
      path: 'tests/screenshots/real-test-03-enhance.png',
      fullPage: true
    });

    // AI 복구 버튼 테스트
    const aiRepairBtn = page.locator('button:has-text("AI 복구")').first();
    if (await aiRepairBtn.count() > 0 && !await aiRepairBtn.isDisabled()) {
      const responsePromise = page.waitForResponse(
        response => response.url().includes('/ai-repair'),
        { timeout: 30000 }
      ).catch(() => null);

      await aiRepairBtn.click();
      console.log('AI 복구 버튼 클릭됨');

      const response = await responsePromise;
      if (response) {
        const json = await response.json().catch(() => null);
        console.log('AI 복구 API 응답:', JSON.stringify(json));
      }

      await page.waitForTimeout(3000);
    }

    // 스크린샷 4: AI 복구 후
    await page.screenshot({
      path: 'tests/screenshots/real-test-04-ai-repair.png',
      fullPage: true
    });

    // 미리보기 열기
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.count() > 0 && !await previewBtn.isDisabled()) {
      await previewBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷 5: 미리보기
      await page.screenshot({
        path: 'tests/screenshots/real-test-05-preview.png',
        fullPage: true
      });

      // 미리보기 닫기
      const closeBtn = page.locator('button:has(svg.lucide-x)').first();
      if (await closeBtn.count() > 0) {
        await closeBtn.click({ force: true });
        await page.waitForTimeout(500);
      }
    }

    // 콘솔 로그 출력
    console.log('\n=== Console Logs ===');
    logs.filter(l => l.includes('error') || l.includes('Error') || l.includes('[NCO]')).forEach(l => console.log(l));
  });

  test('oxbridge 버튼 테스트', async ({ page }) => {
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // oxbridge 작업 클릭
    const oxbridgeTask = page.locator('text=oxbridge').first();
    if (await oxbridgeTask.count() > 0) {
      await oxbridgeTask.click();
      await page.waitForTimeout(1000);
      console.log('oxbridge 선택됨');
    }

    // 스크린샷
    await page.screenshot({
      path: 'tests/screenshots/real-test-oxbridge-01.png',
      fullPage: true
    });

    // 미리보기 열기
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.count() > 0 && !await previewBtn.isDisabled()) {
      await previewBtn.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: 'tests/screenshots/real-test-oxbridge-02-preview.png',
        fullPage: true
      });
    }
  });
});
