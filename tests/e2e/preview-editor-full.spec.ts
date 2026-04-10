/**
 * Preview Editor Full Test
 * 미리보기 편집기 전체 기능 테스트
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing';

test.setTimeout(120000);

test.describe('Preview Editor Full Test', () => {
  test('편집기 열기 및 iframe 로드 테스트', async ({ page }) => {
    // 콘솔 로그 수집
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    // 1. 웹 다운로더 페이지로 이동
    console.log('1. 웹 다운로더 페이지 이동...');
    await page.goto(`${BASE_URL}/web-downloader`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-full-01-list.png`, fullPage: true });

    // 2. 첫 번째 완료된 작업 찾기
    console.log('2. 완료된 작업 찾기...');
    const completedTask = page.locator('text=completed').first();
    const taskCount = await completedTask.count();
    console.log('완료된 작업 수:', taskCount);

    if (taskCount === 0) {
      console.log('완료된 작업 없음, 테스트 스킵');
      return;
    }

    // 3. 작업 카드 클릭하여 선택
    console.log('3. 작업 선택...');
    const taskCard = page.locator('[class*="cursor-pointer"]').filter({ hasText: 'completed' }).first();
    await taskCard.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-full-02-selected.png`, fullPage: true });

    // 4. 미리보기/편집 버튼 찾기
    console.log('4. 편집 버튼 찾기...');
    const editButton = page.locator('button').filter({
      hasText: /미리보기|Preview|편집|Edit|열기|Open/i
    });
    const editBtnCount = await editButton.count();
    console.log('편집 관련 버튼 수:', editBtnCount);

    // 버튼 텍스트 출력
    for (let i = 0; i < Math.min(editBtnCount, 5); i++) {
      const text = await editButton.nth(i).textContent();
      console.log(`  버튼 ${i + 1}: ${text}`);
    }

    // 5. Eye 아이콘 버튼 클릭 (미리보기 버튼)
    console.log('5. 미리보기 버튼 클릭...');
    const previewBtn = page.locator('button').filter({ has: page.locator('svg') }).nth(1);

    // 툴바 버튼들 확인
    const toolbarButtons = page.locator('.flex.items-center.gap-1 button, .flex.gap-1 button, .flex.gap-2 button');
    const tbCount = await toolbarButtons.count();
    console.log('툴바 버튼 수:', tbCount);

    // 미리보기 열기 시도
    try {
      // 눈 아이콘(Eye) 버튼 클릭
      const eyeButton = page.locator('button:has(svg[class*="lucide-eye"])').first();
      if (await eyeButton.count() > 0) {
        await eyeButton.click();
        console.log('Eye 버튼 클릭됨');
      } else {
        // 대안: 두 번째 버튼 (보통 미리보기)
        await toolbarButtons.nth(1).click();
        console.log('툴바 두 번째 버튼 클릭됨');
      }
    } catch (e) {
      console.log('미리보기 버튼 클릭 실패:', e);
    }

    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-full-03-preview-open.png`, fullPage: true });

    // 6. iframe 확인
    console.log('6. iframe 확인...');
    const iframe = page.locator('iframe');
    const iframeCount = await iframe.count();
    console.log('iframe 수:', iframeCount);

    if (iframeCount > 0) {
      const iframeSrc = await iframe.first().getAttribute('src');
      const iframeSrcdoc = await iframe.first().getAttribute('srcdoc');
      console.log('iframe src:', iframeSrc?.substring(0, 100));
      console.log('iframe srcdoc 길이:', iframeSrcdoc?.length || 0);
    }

    // 7. 고급 편집기 버튼 찾기 및 클릭
    console.log('7. 고급 편집기 열기...');
    const advancedBtn = page.locator('button').filter({ hasText: /고급|Advanced|편집기|Editor/i }).first();
    if (await advancedBtn.count() > 0) {
      await advancedBtn.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-full-04-advanced.png`, fullPage: true });
    }

    // 8. PreviewEditor 모달/페이지 확인
    console.log('8. PreviewEditor 확인...');
    const previewEditor = page.locator('[class*="preview"], [class*="editor"]');
    const peCount = await previewEditor.count();
    console.log('Preview/Editor 요소 수:', peCount);

    // 9. iframe 내용 접근 시도
    if (iframeCount > 0) {
      console.log('9. iframe 내용 확인...');
      try {
        const iframeElement = page.frameLocator('iframe').first();
        const body = iframeElement.locator('body');
        const bodyVisible = await body.isVisible({ timeout: 5000 });
        console.log('iframe body 보임:', bodyVisible);

        if (bodyVisible) {
          const bodyText = await body.textContent();
          console.log('iframe body 텍스트 (첫 200자):', bodyText?.substring(0, 200));
        }
      } catch (e) {
        console.log('iframe 접근 실패:', e);
      }
    }

    // 10. 에러 출력
    console.log('\n=== 콘솔 에러 ===');
    errors.slice(0, 10).forEach(err => console.log('ERROR:', err));

    await page.screenshot({ path: `${SCREENSHOT_DIR}/pe-full-05-final.png`, fullPage: true });
    console.log('\n테스트 완료');
  });

  test('API를 통한 미리보기 HTML 로드 테스트', async ({ request }) => {
    // 1. 작업 목록 가져오기
    const tasksRes = await request.get(`${BASE_URL}/api/downloader/tasks`);
    const tasksData = await tasksRes.json();

    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');
    if (!completedTask) {
      console.log('완료된 작업 없음');
      return;
    }

    const taskId = completedTask.id;
    console.log('테스트 작업 ID:', taskId);

    // 2. 미리보기 API 호출
    const previewRes = await request.get(
      `${BASE_URL}/api/downloader/tasks/${taskId}/preview?file=index.html`
    );

    console.log('미리보기 응답 상태:', previewRes.status());
    expect(previewRes.status()).toBe(200);

    const contentType = previewRes.headers()['content-type'];
    console.log('Content-Type:', contentType);

    const html = await previewRes.text();
    console.log('HTML 길이:', html.length);
    console.log('HTML 시작 (첫 500자):', html.substring(0, 500));

    expect(html.length).toBeGreaterThan(100);
    expect(html).toContain('<!DOCTYPE html>');
  });

  test('스타일 수정 API 테스트', async ({ request }) => {
    // 1. 작업 목록 가져오기
    const tasksRes = await request.get(`${BASE_URL}/api/downloader/tasks`);
    const tasksData = await tasksRes.json();

    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');
    if (!completedTask) {
      console.log('완료된 작업 없음');
      return;
    }

    const taskId = completedTask.id;
    console.log('테스트 작업 ID:', taskId);

    // 2. 스타일 수정 API 호출
    const modifyRes = await request.post(
      `${BASE_URL}/api/downloader/tasks/${taskId}/apply-modifications`,
      {
        data: {
          file: 'index.html',
          modifications: [{
            selector: 'body',
            type: 'style',
            property: 'background-color',
            value: '#ff0000'
          }]
        }
      }
    );

    console.log('수정 응답 상태:', modifyRes.status());
    const modifyData = await modifyRes.json();
    console.log('수정 응답:', JSON.stringify(modifyData, null, 2));

    expect(modifyRes.status()).toBe(200);
    expect(modifyData.success).toBe(true);
  });

  test('저장 API 테스트', async ({ request }) => {
    // 1. 작업 목록 가져오기
    const tasksRes = await request.get(`${BASE_URL}/api/downloader/tasks`);
    const tasksData = await tasksRes.json();

    const completedTask = tasksData.tasks?.find((t: any) => t.status === 'completed');
    if (!completedTask) {
      console.log('완료된 작업 없음');
      return;
    }

    const taskId = completedTask.id;
    console.log('테스트 작업 ID:', taskId);

    // 2. HTML 저장 API 호출
    const testHtml = '<!DOCTYPE html><html><head><title>Test</title></head><body>Test ' + Date.now() + '</body></html>';

    const saveRes = await request.post(
      `${BASE_URL}/api/downloader/tasks/${taskId}/save-html`,
      {
        data: {
          file: 'test-save.html',
          html: testHtml
        }
      }
    );

    console.log('저장 응답 상태:', saveRes.status());
    const saveData = await saveRes.json();
    console.log('저장 응답:', JSON.stringify(saveData, null, 2));

    expect(saveRes.status()).toBe(200);
    expect(saveData.success).toBe(true);
  });
});
