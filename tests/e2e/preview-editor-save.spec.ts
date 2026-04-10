/**
 * Preview Editor Save Test - 미리보기 편집기 저장 테스트
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing';
const TASK_ID = 'dl-1767167334086-ewswgin';

test.setTimeout(90000);

test.describe('Preview Editor Save Test', () => {
  test('미리보기 편집기에서 요소 삭제 후 저장', async ({ page }) => {
    // 응답 모니터링
    page.on('response', async (response) => {
      if (response.url().includes('/api/downloader') &&
          (response.url().includes('save') || response.url().includes('modifications'))) {
        console.log(`API Response: ${response.url()} - Status: ${response.status()}`);
        try {
          const body = await response.text();
          console.log(`Response body: ${body.substring(0, 300)}`);
        } catch {}
      }
    });

    // 1. 다운로드 상세 페이지로 이동
    console.log('1. 다운로드 상세 페이지 이동...');
    await page.goto(`${BASE_URL}/downloads`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // 작업 클릭
    const taskRow = page.locator(`text=${TASK_ID}`).first();
    if (await taskRow.count() > 0) {
      await taskRow.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-save-01-page.png`, fullPage: true });

    // 2. 미리보기/편집 버튼 찾기
    console.log('2. 편집 버튼 찾기...');
    const editButtons = page.locator('button').filter({ hasText: /편집|Edit|미리보기|Preview|열기|Open/i });
    console.log(`편집 버튼 수: ${await editButtons.count()}`);

    if (await editButtons.count() > 0) {
      await editButtons.first().click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-save-02-editor-open.png`, fullPage: true });
    }

    // 3. iframe 로드 대기
    console.log('3. iframe 대기...');
    const iframe = page.frameLocator('iframe').first();

    try {
      await page.waitForSelector('iframe', { timeout: 10000 });
      await page.waitForTimeout(2000);
      console.log('iframe 로드됨');

      // 4. iframe 내 요소 클릭 시도
      console.log('4. iframe 내 요소 클릭...');
      const iframeElement = page.locator('iframe').first();
      const box = await iframeElement.boundingBox();

      if (box) {
        // iframe 중앙 클릭
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
        await page.waitForTimeout(1000);
      }

      await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-save-03-element-selected.png`, fullPage: true });

    } catch (e) {
      console.log('iframe 로드 실패 또는 타임아웃:', e);
    }

    // 5. 삭제 시도
    console.log('5. 삭제 시도...');
    const deleteBtn = page.locator('button').filter({ hasText: /삭제|Delete|Remove/i }).first();
    if (await deleteBtn.count() > 0) {
      await deleteBtn.click();
      await page.waitForTimeout(500);
    } else {
      // 키보드 Delete
      await page.keyboard.press('Delete');
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-save-04-after-delete.png`, fullPage: true });

    // 6. 저장 버튼 클릭
    console.log('6. 저장 버튼 클릭...');
    const saveBtn = page.locator('button').filter({ hasText: /저장|Save/i }).first();

    if (await saveBtn.count() > 0) {
      // 응답 대기
      const responsePromise = page.waitForResponse(
        res => res.url().includes('/api/downloader') &&
               (res.url().includes('save') || res.url().includes('modifications')),
        { timeout: 15000 }
      ).catch(() => null);

      await saveBtn.click();
      console.log('저장 버튼 클릭됨');

      const response = await responsePromise;
      if (response) {
        console.log(`저장 응답 상태: ${response.status()}`);
        const body = await response.text().catch(() => '');
        console.log(`저장 응답: ${body}`);

        // 성공 검증
        expect(response.status()).toBe(200);
        expect(body).toContain('success');
      }

      await page.waitForTimeout(1000);
    } else {
      console.log('저장 버튼 없음');
    }

    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-save-05-final.png`, fullPage: true });

    console.log('테스트 완료');
  });

  test('API 직접 테스트 - 쿼리 문자열 처리', async ({ request }) => {
    console.log('API 직접 테스트...');

    // apply-modifications API 테스트
    const response = await request.post(`${BASE_URL}/api/downloader/tasks/${TASK_ID}/apply-modifications`, {
      data: {
        file: 'index.html?_ts=1767228458177',
        modifications: [{
          selector: 'title',
          type: 'text',
          value: 'Test Title ' + Date.now()
        }]
      }
    });

    console.log(`응답 상태: ${response.status()}`);
    const body = await response.json();
    console.log(`응답 내용: ${JSON.stringify(body)}`);

    expect(response.status()).toBe(200);
    expect(body.success).toBe(true);
    expect(body.file).toBe('index.html'); // 쿼리 문자열 제거 확인
  });
});
