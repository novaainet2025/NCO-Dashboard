import { test, expect } from '@playwright/test';

/**
 * Web Downloader - Preview Test
 * 실제 다운로드된 페이지가 제대로 표시되는지 확인
 */

test.describe('Web Downloader Preview Test', () => {

  test('verify buttons work and page preview', async ({ page }) => {
    // 1. Web Downloader 페이지로 이동
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // 스크린샷: 초기 상태
    await page.screenshot({
      path: 'tests/screenshots/wd-test-01-initial.png',
      fullPage: true
    });

    // 2. nomore-agency 작업 찾기 및 클릭
    const taskItem = page.locator('[class*="cursor-pointer"]').filter({
      hasText: 'nomore-agency'
    }).first();

    if (await taskItem.count() > 0) {
      await taskItem.click();
      await page.waitForTimeout(1000);

      // 스크린샷: 작업 선택 후
      await page.screenshot({
        path: 'tests/screenshots/wd-test-02-task-selected.png',
        fullPage: true
      });
    }

    // 3. 상세 정보 패널 확인
    const detailPanel = page.locator('text=상세 정보').first();
    console.log(`Detail panel visible: ${await detailPanel.isVisible().catch(() => false)}`);

    // 4. 링크 검증 버튼 클릭
    const verifyLinkBtn = page.locator('button:has-text("링크 검증")').first();
    if (await verifyLinkBtn.count() > 0) {
      console.log('링크 검증 버튼 발견 - 클릭');
      await verifyLinkBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷: 링크 검증 후
      await page.screenshot({
        path: 'tests/screenshots/wd-test-03-after-verify-links.png',
        fullPage: true
      });
    } else {
      console.log('링크 검증 버튼 없음');
    }

    // 5. 미리보기 버튼 클릭
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.count() > 0) {
      console.log('미리보기 버튼 발견 - 클릭');
      await previewBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷: 미리보기 열림
      await page.screenshot({
        path: 'tests/screenshots/wd-test-04-preview-open.png',
        fullPage: true
      });

      // iframe 확인
      const iframe = page.frameLocator('iframe').first();
      const iframeContent = iframe.locator('body');

      if (await iframeContent.count() > 0) {
        console.log('iframe 내용 확인됨');
      }
    }

    // 6. AI 복구 버튼 테스트
    const aiRepairBtn = page.locator('button:has-text("AI 복구")').first();
    if (await aiRepairBtn.count() > 0) {
      console.log('AI 복구 버튼 발견 - 클릭');
      await aiRepairBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷: AI 복구 후
      await page.screenshot({
        path: 'tests/screenshots/wd-test-05-after-ai-repair.png',
        fullPage: true
      });
    }

    // 7. 강화 버튼 테스트
    const enhanceBtn = page.locator('button:has-text("강화")').first();
    if (await enhanceBtn.count() > 0) {
      console.log('강화 버튼 발견 - 클릭');
      await enhanceBtn.click();
      await page.waitForTimeout(3000);

      // 스크린샷: 강화 후
      await page.screenshot({
        path: 'tests/screenshots/wd-test-06-after-enhance.png',
        fullPage: true
      });
    }

    // 8. 콘솔 에러 수집
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    // 최종 스크린샷
    await page.screenshot({
      path: 'tests/screenshots/wd-test-07-final.png',
      fullPage: true
    });

    console.log('Console errors:', errors.length);
    errors.slice(0, 10).forEach(e => console.log('  -', e));
  });

  test('direct preview page test', async ({ page }) => {
    // 직접 로컬 서버 미리보기 테스트
    await page.goto('/web-downloader', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // nomore-agency 작업 클릭
    const taskItem = page.locator('[class*="cursor-pointer"]').filter({
      hasText: 'nomore-agency'
    }).first();

    if (await taskItem.count() > 0) {
      await taskItem.click();
      await page.waitForTimeout(1000);

      // 로컬 서버 시작 버튼 찾기
      const localServerBtn = page.locator('button:has-text("로컬 서버")').first();
      if (await localServerBtn.count() > 0) {
        await localServerBtn.click();
        await page.waitForTimeout(2000);
      }
    }

    // 미리보기 버튼
    const previewBtn = page.locator('button:has-text("미리보기")').first();
    if (await previewBtn.count() > 0) {
      await previewBtn.click();
      await page.waitForTimeout(3000);
    }

    // 스크린샷
    await page.screenshot({
      path: 'tests/screenshots/wd-test-direct-preview.png',
      fullPage: true
    });
  });
});
