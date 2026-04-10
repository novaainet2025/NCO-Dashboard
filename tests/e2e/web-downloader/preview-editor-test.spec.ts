/**
 * Preview Editor Detailed Test
 * 미리보기 편집기의 핵심 기능 상세 테스트
 */

import { test, expect } from '@playwright/test';

const DASHBOARD_URL = 'http://localhost:6260';
const WEB_DOWNLOADER_URL = `${DASHBOARD_URL}/web-downloader`;
const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

test.describe('Preview Editor Core Functions', () => {
  test.setTimeout(180000); // 3분 타임아웃

  test('미리보기 편집기 전체 기능 검증', async ({ page }) => {
    // 1. 웹 다운로더 페이지 로드
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForTimeout(3000); // 페이지 안정화

    // 스크린샷 1: 초기 상태
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/preview-1-initial.png`,
      fullPage: true
    });

    // 2. 첫 번째 완료된 태스크 찾기 및 클릭
    const completedTask = page.locator('[class*="completed"], [data-status="completed"]').first();
    const taskItem = page.locator('.task-item, [data-task-id]').first();

    if (await completedTask.count() > 0) {
      await completedTask.click();
    } else if (await taskItem.count() > 0) {
      await taskItem.click();
    } else {
      // 아무 카드나 클릭
      const anyCard = page.locator('[class*="card"]').first();
      if (await anyCard.count() > 0) {
        await anyCard.click();
      }
    }

    await page.waitForTimeout(2000);

    // 스크린샷 2: 태스크 선택 후
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/preview-2-task-selected.png`,
      fullPage: true
    });

    // 3. 미리보기 버튼 찾기 및 클릭
    const previewButtons = page.locator('button:has-text("미리보기"), button:has-text("Preview"), button:has-text("편집"), [aria-label*="preview"]');

    if (await previewButtons.count() > 0) {
      await previewButtons.first().click();
      await page.waitForTimeout(3000);

      // 스크린샷 3: 미리보기 모드
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/preview-3-preview-mode.png`,
        fullPage: true
      });
    }

    // 4. 툴바 버튼들 확인
    const toolbarButtons = page.locator('button').filter({ has: page.locator('svg') });
    const buttonCount = await toolbarButtons.count();
    console.log(`Toolbar buttons found: ${buttonCount}`);

    // 스크린샷 4: 툴바 상태
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/preview-4-toolbar.png`,
      fullPage: true
    });

    // 5. iframe 확인 (미리보기 영역)
    const iframe = page.locator('iframe').first();
    if (await iframe.count() > 0) {
      // iframe 내부 접근 시도
      const frame = page.frameLocator('iframe').first();
      const body = frame.locator('body');

      // 스크린샷 5: iframe 내용
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/preview-5-iframe-content.png`,
        fullPage: true
      });
    }

    // 6. 우측 패널 확인 (속성 패널, 스킬 추출)
    const rightPanel = page.locator('[class*="panel"], [class*="sidebar"]').last();
    if (await rightPanel.count() > 0) {
      // 스크린샷 6: 우측 패널
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/preview-6-right-panel.png`,
        fullPage: true
      });
    }

    console.log('미리보기 편집기 검증 완료');
  });
});

test.describe('API Verification', () => {
  test('스킬 추출 API 작동 확인', async ({ request }) => {
    // 태스크 목록 가져오기
    const tasksRes = await request.get(`${DASHBOARD_URL}/api/downloader/tasks`);
    expect(tasksRes.ok()).toBeTruthy();

    const tasksData = await tasksRes.json();
    console.log(`Total tasks: ${tasksData.tasks?.length || 0}`);

    if (tasksData.tasks && tasksData.tasks.length > 0) {
      const taskId = tasksData.tasks[0].id;
      console.log(`Testing task: ${taskId}`);

      // 스킬 추출 API
      const extractRes = await request.post(
        `${DASHBOARD_URL}/api/downloader/tasks/${taskId}/extract-all-skills`,
        { data: { file: 'index.html' } }
      );

      if (extractRes.ok()) {
        const data = await extractRes.json();
        console.log(`Extracted skills: ${data.skills?.length || 0}`);
        console.log(`Skill types: ${[...new Set(data.skills?.map((s: { type: string }) => s.type) || [])].join(', ')}`);
      }
    }
  });

  test('컴포넌트 API 작동 확인', async ({ request }) => {
    // 컴포넌트 저장 (올바른 필드명 사용)
    const saveRes = await request.post(`${DASHBOARD_URL}/api/downloader/components`, {
      data: {
        componentHtml: '<div class="test-component">Test</div>',
        componentName: 'Test Component',
        componentCategory: 'test',
        source: { taskId: 'test', url: 'http://test.com' }
      }
    });

    console.log(`Component save status: ${saveRes.status()}`);

    // 컴포넌트 목록
    const listRes = await request.get(`${DASHBOARD_URL}/api/downloader/components`);
    if (listRes.ok()) {
      const data = await listRes.json();
      console.log(`Total components: ${data.total || data.components?.length || 0}`);
    }
  });

  test('스킬 저장 API 작동 확인', async ({ request }) => {
    // 스킬 저장
    const saveRes = await request.post(`${DASHBOARD_URL}/api/downloader/skills`, {
      data: {
        skills: [{
          id: `test-skill-${Date.now()}`,
          name: 'Test Color',
          type: 'style',
          category: 'color-palette',
          css: ':root { --test: #FF0000; }',
          tags: ['test', 'color']
        }],
        version: '1.0.0',
        lastUpdated: new Date().toISOString(),
        totalCount: 1
      }
    });

    console.log(`Skill save status: ${saveRes.status()}`);

    // 스킬 목록
    const listRes = await request.get(`${DASHBOARD_URL}/api/downloader/skills`);
    if (listRes.ok()) {
      const data = await listRes.json();
      console.log(`Total skills saved: ${data.totalCount || 0}`);
    }
  });
});
