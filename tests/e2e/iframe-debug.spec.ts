/**
 * iframe Debug Test
 * iframe 렌더링 문제 디버그
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing';

test.setTimeout(60000);

test.describe('iframe Debug', () => {
  test('iframe 직접 로드 테스트', async ({ page }) => {
    // 콘솔 로그 수집
    const logs: string[] = [];
    page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));

    // 1. iframe URL 직접 접근
    const taskId = 'dl-1767239091130-pzqdsnb';
    const previewUrl = `${BASE_URL}/api/downloader/preview/${taskId}/index.html`;

    console.log('1. iframe URL 직접 접근:', previewUrl);
    await page.goto(previewUrl, { waitUntil: 'load', timeout: 30000 });

    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/iframe-01-direct.png`, fullPage: true });

    // 2. 페이지 내용 확인
    const bodyText = await page.locator('body').textContent();
    console.log('Body 텍스트 (첫 500자):', bodyText?.substring(0, 500));

    // 3. 이미지, 스크립트 로드 상태 확인
    const images = await page.locator('img').count();
    const scripts = await page.locator('script').count();
    console.log('이미지 수:', images);
    console.log('스크립트 수:', scripts);

    // 4. 콘솔 에러 출력
    console.log('\n=== 콘솔 로그 ===');
    const errorLogs = logs.filter(l => l.includes('[error]') || l.includes('Error') || l.includes('error'));
    errorLogs.slice(0, 15).forEach(log => console.log(log));

    // 5. 페이지 타이틀
    const title = await page.title();
    console.log('페이지 타이틀:', title);

    // 페이지가 정상 로드되었는지 확인
    expect(await page.locator('body').isVisible()).toBe(true);
  });

  test('미리보기 모달 iframe 로드 테스트', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));

    // 1. 웹 다운로더로 이동
    await page.goto(`${BASE_URL}/web-downloader`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // 2. 작업 선택
    const taskCard = page.locator('[class*="cursor-pointer"]').filter({ hasText: 'completed' }).first();
    if (await taskCard.count() > 0) {
      await taskCard.click();
      await page.waitForTimeout(500);
    }

    // 3. 미리보기 버튼 클릭 (Eye 아이콘)
    const eyeBtn = page.locator('button').filter({
      has: page.locator('svg.lucide-eye, [class*="lucide-eye"]')
    }).first();

    if (await eyeBtn.count() === 0) {
      // 대안: 버튼 텍스트로 찾기
      const previewBtn = page.locator('button').filter({ hasText: /미리보기|Preview/i }).first();
      if (await previewBtn.count() > 0) {
        await previewBtn.click();
      }
    } else {
      await eyeBtn.click();
    }

    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/iframe-02-modal.png`, fullPage: true });

    // 4. iframe 확인
    const iframe = page.locator('iframe').first();
    const iframeCount = await iframe.count();
    console.log('iframe 수:', iframeCount);

    if (iframeCount > 0) {
      const src = await iframe.getAttribute('src');
      console.log('iframe src:', src);

      // 5. iframe 내용 확인 (frameLocator)
      try {
        const iframeContent = page.frameLocator('iframe').first();
        const iframeBody = iframeContent.locator('body');

        // iframe body가 보이는지 확인
        const isVisible = await iframeBody.isVisible({ timeout: 10000 });
        console.log('iframe body 보임:', isVisible);

        if (isVisible) {
          const iframeText = await iframeBody.textContent();
          console.log('iframe body 텍스트 (첫 200자):', iframeText?.substring(0, 200));
        }
      } catch (e) {
        console.log('iframe 접근 실패:', e);
      }
    }

    // 6. 콘솔 에러
    console.log('\n=== 콘솔 에러 ===');
    const errorLogs = logs.filter(l => l.includes('[error]'));
    errorLogs.slice(0, 10).forEach(log => console.log(log));

    await page.screenshot({ path: `${SCREENSHOT_DIR}/iframe-03-final.png`, fullPage: true });
  });
});
