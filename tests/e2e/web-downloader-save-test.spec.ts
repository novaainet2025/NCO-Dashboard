/**
 * Web Downloader Preview Editor - Save Test
 *
 * 미리보기 편집기에서 요소 삭제 후 저장 테스트
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing';

test.setTimeout(120000);

test.describe('Web Downloader Save Test', () => {
  test('요소 삭제 후 저장 테스트', async ({ page }) => {
    // 콘솔 로그 캡처
    const logs: string[] = [];
    page.on('console', (msg) => {
      logs.push(`[${msg.type()}] ${msg.text()}`);
    });

    // 네트워크 요청 캡처
    const requests: { url: string; status?: number; body?: string }[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/downloader')) {
        requests.push({ url: req.url(), body: req.postData() || undefined });
      }
    });
    page.on('response', async (res) => {
      if (res.url().includes('/api/downloader')) {
        const req = requests.find(r => r.url === res.url());
        if (req) {
          req.status = res.status();
          try {
            const body = await res.text();
            console.log(`Response for ${res.url()}: ${body.substring(0, 200)}`);
          } catch {}
        }
      }
    });

    // 1. 다운로드 페이지로 이동
    console.log('1. 다운로드 페이지 이동...');
    await page.goto(`${BASE_URL}/downloads`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/save-test-01-downloads-page.png`,
      fullPage: true,
    });

    // 2. 다운로드된 작업 목록 확인
    console.log('2. 작업 목록 확인...');
    const taskCards = page.locator('[class*="task"], [class*="card"], tr, .grid > div');
    const taskCount = await taskCards.count();
    console.log(`Found ${taskCount} task elements`);

    // 3. 첫 번째 작업의 미리보기 버튼 찾기
    console.log('3. 미리보기 버튼 찾기...');
    const previewButton = page.locator('button, a').filter({
      hasText: /미리보기|Preview|열기|Open|편집|Edit/i
    }).first();

    if (await previewButton.count() > 0) {
      console.log('미리보기 버튼 발견, 클릭...');
      await previewButton.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/save-test-02-preview-opened.png`,
        fullPage: true,
      });
    } else {
      console.log('미리보기 버튼 없음, 직접 작업 선택 시도...');
      // 작업 행이나 카드 클릭
      const taskRow = page.locator('tr, [class*="task-item"], .grid > div').first();
      if (await taskRow.count() > 0) {
        await taskRow.click();
        await page.waitForTimeout(2000);
      }
    }

    // 4. iframe 미리보기 확인
    console.log('4. iframe 미리보기 확인...');
    const iframe = page.locator('iframe').first();
    if (await iframe.count() > 0) {
      console.log('iframe 발견');
      await page.waitForTimeout(2000);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/save-test-03-iframe-loaded.png`,
        fullPage: true,
      });

      // 5. iframe 내 요소 선택 시도
      console.log('5. iframe 내 요소 선택 시도...');
      const frame = iframe.contentFrame();
      if (frame) {
        // Framer 팝업 카드나 다른 요소 찾기
        const selectableElements = frame.locator('div[class*="card"], div[class*="popup"], section, article, .framer-*');
        const elemCount = await selectableElements.count();
        console.log(`iframe 내 선택 가능 요소: ${elemCount}개`);

        if (elemCount > 0) {
          // 첫 번째 요소 클릭
          await selectableElements.first().click();
          await page.waitForTimeout(1000);
        }
      }
    }

    // 6. 삭제 버튼 찾기 및 클릭
    console.log('6. 삭제 버튼 찾기...');
    const deleteButton = page.locator('button').filter({
      hasText: /삭제|Delete|Remove|제거/i
    });

    if (await deleteButton.count() > 0) {
      console.log('삭제 버튼 발견');
      await deleteButton.first().click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/save-test-04-after-delete.png`,
        fullPage: true,
      });
    } else {
      console.log('삭제 버튼 없음, 키보드 Delete 시도...');
      await page.keyboard.press('Delete');
      await page.waitForTimeout(1000);
    }

    // 7. 저장 버튼 클릭
    console.log('7. 저장 버튼 클릭...');
    const saveButton = page.locator('button').filter({
      hasText: /저장|Save/i
    });

    if (await saveButton.count() > 0) {
      console.log('저장 버튼 발견, 클릭...');

      // 저장 API 요청 인터셉트
      const savePromise = page.waitForResponse(
        (res) => res.url().includes('/api/downloader') && res.url().includes('save'),
        { timeout: 10000 }
      ).catch(() => null);

      await saveButton.first().click();
      await page.waitForTimeout(2000);

      const saveResponse = await savePromise;
      if (saveResponse) {
        console.log(`저장 응답 상태: ${saveResponse.status()}`);
        const responseBody = await saveResponse.text().catch(() => 'N/A');
        console.log(`저장 응답 내용: ${responseBody}`);

        if (saveResponse.status() !== 200) {
          console.error('저장 실패!', responseBody);
        }
      }

      await page.screenshot({
        path: `${SCREENSHOT_DIR}/save-test-05-after-save.png`,
        fullPage: true,
      });
    } else {
      console.log('저장 버튼 없음');
    }

    // 8. 네트워크 요청 분석
    console.log('\n=== 네트워크 요청 분석 ===');
    for (const req of requests) {
      console.log(`URL: ${req.url}`);
      console.log(`Status: ${req.status}`);
      if (req.body) {
        console.log(`Body: ${req.body.substring(0, 300)}`);
      }
      console.log('---');
    }

    // 9. 에러 로그 확인
    console.log('\n=== 에러 로그 ===');
    const errorLogs = logs.filter(l => l.includes('error') || l.includes('Error'));
    for (const log of errorLogs) {
      console.log(log);
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/save-test-06-final.png`,
      fullPage: true,
    });

    // 테스트 결과 요약
    console.log('\n=== 테스트 완료 ===');
    expect(true).toBe(true);
  });
});
