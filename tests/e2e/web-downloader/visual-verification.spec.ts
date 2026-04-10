/**
 * Visual Verification Test - 스크린샷 기반 기능 검증
 *
 * 웹 다운로더 미리보기 편집기의 모든 기능을 시각적으로 검증
 */

import { test, expect, type Page } from '@playwright/test';

const DASHBOARD_URL = 'http://localhost:6260';
const WEB_DOWNLOADER_URL = `${DASHBOARD_URL}/web-downloader`;

// 스크린샷 저장 경로
const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

test.describe('Visual Verification - Web Downloader Preview Editor', () => {
  test.setTimeout(120000); // 2분 타임아웃

  test('1. 요소 선택 기능 검증', async ({ page }) => {
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForLoadState('networkidle');

    // 스크린샷 1: 초기 상태
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/verify-1-initial.png`,
      fullPage: true
    });

    // 기존 다운로드 작업 있는지 확인
    const taskList = page.locator('[data-testid="task-list"], .task-list, .download-tasks');
    const taskExists = await taskList.count() > 0;

    if (taskExists) {
      // 첫 번째 태스크 클릭
      const firstTask = taskList.locator('> *').first();
      if (await firstTask.count() > 0) {
        await firstTask.click();
        await page.waitForTimeout(1000);

        // 스크린샷 2: 태스크 선택 후
        await page.screenshot({
          path: `${SCREENSHOT_DIR}/verify-2-task-selected.png`,
          fullPage: true
        });
      }
    }

    // 미리보기 영역 확인
    const previewArea = page.locator('iframe, .preview-container, [data-testid="preview"]').first();
    const hasPreview = await previewArea.count() > 0;
    expect(hasPreview).toBeTruthy();
  });

  test('2. 스킬 추출 버튼 검증', async ({ page }) => {
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForLoadState('networkidle');

    // 스킬 추출 관련 버튼 찾기
    const skillButtons = page.locator('button:has-text("스킬"), button:has-text("Skill"), button:has-text("추출")');
    const skillButtonCount = await skillButtons.count();

    // 스크린샷: 스킬 추출 UI
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/verify-3-skill-ui.png`,
      fullPage: true
    });

    // 버튼이 있으면 클릭
    if (skillButtonCount > 0) {
      await skillButtons.first().click();
      await page.waitForTimeout(1000);

      // 스크린샷: 스킬 추출 후
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/verify-4-skill-extracted.png`,
        fullPage: true
      });
    }
  });

  test('3. 드래그앤드롭 UI 검증', async ({ page }) => {
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForLoadState('networkidle');

    // 드래그 가능한 요소 확인
    const draggables = page.locator('[draggable="true"], .draggable, [data-draggable]');
    const draggableCount = await draggables.count();

    // 스크린샷: 드래그앤드롭 UI
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/verify-5-dnd-ui.png`,
      fullPage: true
    });

    // 드롭 영역 확인
    const dropZones = page.locator('[data-drop-zone], .drop-zone, .droppable');
    const dropZoneCount = await dropZones.count();

    console.log(`Draggable elements: ${draggableCount}, Drop zones: ${dropZoneCount}`);
  });

  test('4. 컴포넌트 라이브러리 검증', async ({ page }) => {
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForLoadState('networkidle');

    // 컴포넌트 라이브러리 탭/버튼 찾기
    const libraryButtons = page.locator('button:has-text("컴포넌트"), button:has-text("Component"), button:has-text("Library")');

    if (await libraryButtons.count() > 0) {
      await libraryButtons.first().click();
      await page.waitForTimeout(1000);

      // 스크린샷: 컴포넌트 라이브러리
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/verify-6-component-library.png`,
        fullPage: true
      });
    }

    // 사이드바 확인
    const sidebar = page.locator('[data-testid="component-sidebar"], .component-library, .sidebar');
    const hasSidebar = await sidebar.count() > 0;

    // 스크린샷: 전체 UI
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/verify-7-full-ui.png`,
      fullPage: true
    });
  });

  test('5. 툴바 기능 검증', async ({ page }) => {
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForLoadState('networkidle');

    // 툴바 버튼들 확인
    const toolbar = page.locator('.toolbar, [data-testid="toolbar"], header');

    // 스크린샷: 툴바 상태
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/verify-8-toolbar.png`,
      fullPage: true
    });

    // 각 편집 모드 버튼 테스트
    const modeButtons = page.locator('button[data-mode], [role="tab"]');
    const buttonCount = await modeButtons.count();

    for (let i = 0; i < Math.min(buttonCount, 5); i++) {
      const button = modeButtons.nth(i);
      if (await button.isVisible()) {
        await button.click();
        await page.waitForTimeout(500);
      }
    }

    // 스크린샷: 모드 변경 후
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/verify-9-mode-changed.png`,
      fullPage: true
    });
  });
});

test.describe('API Integration Tests', () => {
  test('스킬 추출 API 테스트', async ({ request }) => {
    // 기존 태스크 목록 가져오기
    const tasksResponse = await request.get(`${DASHBOARD_URL}/api/downloader/tasks`);
    expect(tasksResponse.ok()).toBeTruthy();

    const tasksData = await tasksResponse.json();

    if (tasksData.tasks && tasksData.tasks.length > 0) {
      const taskId = tasksData.tasks[0].id;

      // 스킬 추출 API 호출
      const extractResponse = await request.post(
        `${DASHBOARD_URL}/api/downloader/tasks/${taskId}/extract-all-skills`,
        {
          data: { file: 'index.html' }
        }
      );

      if (extractResponse.ok()) {
        const extractData = await extractResponse.json();
        console.log('Extracted skills:', extractData.skills?.length || 0);
      }
    }
  });

  test('컴포넌트 저장 API 테스트', async ({ request }) => {
    const testComponent = {
      id: `test-${Date.now()}`,
      name: 'Visual Test Component',
      html: '<div class="test">Test Component</div>',
      css: '.test { color: blue; }',
      category: 'test'
    };

    const response = await request.post(`${DASHBOARD_URL}/api/downloader/components`, {
      data: testComponent
    });

    expect(response.ok()).toBeTruthy();
  });

  test('스킬 저장 API 테스트', async ({ request }) => {
    const testSkills = {
      skills: [{
        id: `skill-${Date.now()}`,
        name: 'Test Color Palette',
        type: 'style',
        category: 'color-palette',
        css: ':root { --primary: #3B82F6; }',
        tags: ['color', 'test']
      }]
    };

    const response = await request.post(`${DASHBOARD_URL}/api/downloader/skills`, {
      data: testSkills
    });

    expect(response.ok()).toBeTruthy();
  });
});
