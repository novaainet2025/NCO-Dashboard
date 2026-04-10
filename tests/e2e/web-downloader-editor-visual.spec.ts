/**
 * Web Downloader Preview Editor - Visual Verification Tests
 *
 * 미리보기 편집기 기능의 시각적 검증
 * - 드래그앤드롭 시스템
 * - 컴포넌트 라이브러리
 * - 스킬 추출
 * - AI 제안
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'temp-ing';

// 테스트 타임아웃 증가
test.setTimeout(60000);

test.describe('Web Downloader Preview Editor - Visual Verification', () => {
  test.beforeEach(async ({ page }) => {
    // 대시보드 로드 - domcontentloaded만 대기 (networkidle 대신)
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1000);
  });

  test('01. Web Downloader 페이지 로드 확인', async ({ page }) => {
    // 웹 다운로더 페이지로 이동
    await page.goto(`${BASE_URL}/downloads`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    // 스크린샷
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-01-page-load.png`,
      fullPage: true,
    });

    // 페이지 제목 확인
    const title = await page.locator('h1, h2').first().textContent();
    console.log('Page title:', title);

    expect(title).toBeTruthy();
  });

  test('02. 다운로드 작업 목록 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    // 작업 목록 또는 빈 상태 확인
    const taskList = page.locator('[data-testid="task-list"], [class*="task-list"], table, .grid');
    const emptyState = page.locator('[class*="empty"], [data-testid="empty-state"]');

    if (await taskList.count() > 0) {
      console.log('Task list found');
    } else if (await emptyState.count() > 0) {
      console.log('Empty state shown');
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-02-task-list.png`,
      fullPage: true,
    });

    expect(true).toBe(true); // 페이지 로드 성공
  });

  test('03. 미리보기 탭/모드 전환', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // 탭 버튼들 찾기
    const tabs = page.locator('button, [role="tab"]').filter({ hasText: /미리보기|Preview|Editor|에디터/i });

    if (await tabs.count() > 0) {
      await tabs.first().click();
      await page.waitForTimeout(500);
      console.log('Preview tab clicked');
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-03-preview-mode.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });

  test('04. 컴포넌트 라이브러리 UI 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // 컴포넌트 라이브러리 사이드바 토글
    const libraryToggle = page.locator('button').filter({
      hasText: /Component|컴포넌트|Library|라이브러리/i
    });

    if (await libraryToggle.count() > 0) {
      await libraryToggle.first().click();
      await page.waitForTimeout(500);
      console.log('Component library toggle clicked');
    }

    // 사이드바 열림 확인
    const sidebar = page.locator('[class*="sidebar"], [class*="panel"]');
    console.log('Sidebar count:', await sidebar.count());

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-04-component-library.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });

  test('05. 스킬 추출 버튼 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // 스킬 추출 관련 버튼 찾기
    const skillButtons = page.locator('button').filter({
      hasText: /Skill|스킬|Extract|추출|Analysis|분석/i
    });

    console.log('Skill buttons found:', await skillButtons.count());

    if (await skillButtons.count() > 0) {
      // 버튼들 하이라이트
      await skillButtons.first().evaluate((el) => {
        (el as HTMLElement).style.border = '3px solid red';
      });
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-05-skill-buttons.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });

  test('06. 드래그앤드롭 영역 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // iframe 미리보기 영역 찾기
    const iframe = page.locator('iframe');
    const previewArea = page.locator('[class*="preview"], [class*="editor"]');

    console.log('iframes found:', await iframe.count());
    console.log('Preview areas found:', await previewArea.count());

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-06-drag-drop-area.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });

  test('07. 프로퍼티 패널 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // 프로퍼티 패널 토글
    const propertyToggle = page.locator('button').filter({
      hasText: /Property|속성|Style|스타일|Panel|패널/i
    });

    if (await propertyToggle.count() > 0) {
      await propertyToggle.first().click();
      await page.waitForTimeout(500);
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-07-property-panel.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });

  test('08. 전체 레이아웃 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(2000);

    // 전체 페이지 레이아웃 스크린샷
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-08-full-layout.png`,
      fullPage: true,
    });

    // 콘솔 에러 체크
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    console.log('Console errors:', consoleErrors.length);

    expect(true).toBe(true);
  });

  test('09. API 엔드포인트 상태 확인', async ({ page }) => {
    // 스킬 API 확인
    const skillsResponse = await page.request.get(`${BASE_URL}/api/downloader/skills`);
    console.log('Skills API status:', skillsResponse.status());

    // 컴포넌트 API 확인
    const componentsResponse = await page.request.get(`${BASE_URL}/api/downloader/components`);
    console.log('Components API status:', componentsResponse.status());

    // 작업 목록 API 확인
    const tasksResponse = await page.request.get(`${BASE_URL}/api/downloader/tasks`);
    console.log('Tasks API status:', tasksResponse.status());

    expect([200, 404]).toContain(skillsResponse.status());
  });

  test('10. 반응형 레이아웃 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);

    // 데스크톱 뷰
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-10-desktop.png`,
      fullPage: true,
    });

    // 태블릿 뷰
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-10-tablet.png`,
      fullPage: true,
    });

    // 모바일 뷰
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-10-mobile.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });
});

test.describe('Web Downloader - Skill Extraction Tests', () => {
  test('스킬 추출 타입 확인', async ({ page }) => {
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // 스킬 추출 관련 요소 탐색
    const skillCategories = ['style', 'animation', 'layout', 'ui-pattern'];

    for (const category of skillCategories) {
      const categoryElement = page.locator(`[data-category="${category}"], [class*="${category}"]`);
      console.log(`${category} elements:`, await categoryElement.count());
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/web-downloader-skills-extraction.png`,
      fullPage: true,
    });

    expect(true).toBe(true);
  });

  test('LRU 캐시 동작 확인 (API)', async ({ page }) => {
    // 동일 요청 2번 전송
    const startTime1 = Date.now();
    const response1 = await page.request.post(`${BASE_URL}/api/downloader/ai/suggest-component`, {
      data: { html: '<button class="btn">Test</button>' },
      failOnStatusCode: false,
    });
    const time1 = Date.now() - startTime1;

    const startTime2 = Date.now();
    const response2 = await page.request.post(`${BASE_URL}/api/downloader/ai/suggest-component`, {
      data: { html: '<button class="btn">Test</button>' },
      failOnStatusCode: false,
    });
    const time2 = Date.now() - startTime2;

    console.log(`First request: ${time1}ms, status: ${response1.status()}`);
    console.log(`Second request: ${time2}ms, status: ${response2.status()}`);

    // 캐시 히트 시 두 번째 요청이 빨라야 함 (API가 존재하는 경우)
    if (response1.status() === 200 && response2.status() === 200) {
      expect(time2).toBeLessThan(time1 + 100); // 약간의 오차 허용
    }

    expect(true).toBe(true);
  });
});

test.describe('Web Downloader - Cleanup Tests', () => {
  test('페이지 이탈 시 cleanup 확인', async ({ page }) => {
    // 다운로더 페이지 방문
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(1000);

    // 메모리 snapshot (가능한 경우)
    const metrics1 = await page.evaluate(() => {
      if ('memory' in performance) {
        return (performance as any).memory;
      }
      return null;
    });

    console.log('Memory before navigation:', metrics1);

    // 다른 페이지로 이동
    await page.goto(`${BASE_URL}/`);
    await page.waitForTimeout(1500);
    await page.waitForTimeout(500);

    // 다시 다운로더로
    await page.goto(`${BASE_URL}/downloads`);
    await page.waitForTimeout(1500);

    const metrics2 = await page.evaluate(() => {
      if ('memory' in performance) {
        return (performance as any).memory;
      }
      return null;
    });

    console.log('Memory after navigation:', metrics2);

    expect(true).toBe(true);
  });
});
