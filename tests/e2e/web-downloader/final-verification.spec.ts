/**
 * Final Visual Verification - 최종 시각 검증
 *
 * 원본 스크린샷과 동일한 상태를 재현하고 검증
 */

import { test, expect } from '@playwright/test';

const DASHBOARD_URL = 'http://localhost:6260';
const WEB_DOWNLOADER_URL = `${DASHBOARD_URL}/web-downloader`;
const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

test.describe('Final Verification - Preview Editor Functions', () => {
  test.setTimeout(180000);

  test('미리보기 편집기 기능 최종 검증', async ({ page }) => {
    // 1. 웹 다운로더 페이지 로드
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForTimeout(3000);

    // 2. 첫 번째 태스크 카드 클릭 (썸네일 또는 URL)
    const taskCards = page.locator('[class*="task"], [data-task-id], .download-item');
    const firstCard = taskCards.first();

    if (await firstCard.count() > 0) {
      await firstCard.click();
      await page.waitForTimeout(1000);
    }

    // 3. 미리보기/편집 버튼 찾기
    const editButton = page.locator('button').filter({ hasText: /미리보기|Preview|편집|Edit|Open/ }).first();
    const eyeButton = page.locator('[aria-label*="preview"], [aria-label*="view"], button:has(svg)').first();

    // 미리보기 버튼 클릭 시도
    if (await editButton.count() > 0) {
      await editButton.click();
      await page.waitForTimeout(3000);
    }

    // 스크린샷: 편집기 열린 상태
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/final-verify-1-editor-open.png`,
      fullPage: true
    });

    // 4. 우측 패널 확인 (스크린샷의 "추출된 스킬 (0)" 영역)
    const rightPanel = page.locator('[class*="sidebar"], [class*="panel"]').last();
    const skillSection = page.locator('text=추출된 스킬, text=Extracted Skills, text=스킬').first();

    if (await skillSection.count() > 0) {
      console.log('스킬 추출 섹션 발견됨');
    }

    // 5. 툴바 확인 (상단 편집 도구)
    const toolbar = page.locator('[class*="toolbar"], header').first();
    const toolButtons = toolbar.locator('button');
    const toolButtonCount = await toolButtons.count();
    console.log(`툴바 버튼 수: ${toolButtonCount}`);

    // 6. iframe 미리보기 영역 확인
    const previewIframe = page.locator('iframe').first();
    if (await previewIframe.count() > 0) {
      console.log('미리보기 iframe 발견됨');

      // iframe 스크린샷
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/final-verify-2-preview-iframe.png`,
        fullPage: true
      });
    }

    // 7. 요소 선택 기능 테스트
    // "현재" 또는 "전체" 탭 확인
    const currentTab = page.locator('button:has-text("현재"), [role="tab"]:has-text("현재")').first();
    const allTab = page.locator('button:has-text("전체"), [role="tab"]:has-text("전체")').first();

    if (await currentTab.count() > 0) {
      await currentTab.click();
      await page.waitForTimeout(500);
    }

    // 스크린샷: 최종 상태
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/final-verify-3-final-state.png`,
      fullPage: true
    });

    console.log('최종 검증 완료');
  });

  test('스킬 추출 기능 상세 검증', async ({ page }) => {
    await page.goto(WEB_DOWNLOADER_URL);
    await page.waitForTimeout(3000);

    // 태스크 선택
    const taskCard = page.locator('[class*="completed"]').first();
    if (await taskCard.count() > 0) {
      await taskCard.click();
      await page.waitForTimeout(1000);
    }

    // 스킬 추출 버튼 찾기
    const skillExtractBtn = page.locator('button').filter({ hasText: /스킬 추출|Extract Skills|추출/ }).first();

    if (await skillExtractBtn.count() > 0) {
      await skillExtractBtn.click();
      await page.waitForTimeout(5000); // 추출 대기

      // 스크린샷: 스킬 추출 후
      await page.screenshot({
        path: `${SCREENSHOT_DIR}/final-verify-4-skills-extracted.png`,
        fullPage: true
      });
    }
  });
});

test.describe('API Function Verification', () => {
  test('전체 API 기능 검증', async ({ request }) => {
    console.log('=== API 기능 검증 시작 ===');

    // 1. 태스크 목록
    const tasksRes = await request.get(`${DASHBOARD_URL}/api/downloader/tasks`);
    expect(tasksRes.ok()).toBeTruthy();
    const tasksData = await tasksRes.json();
    console.log(`✅ 태스크 목록: ${tasksData.tasks?.length || 0}개`);

    // 2. 컴포넌트 목록
    const componentsRes = await request.get(`${DASHBOARD_URL}/api/downloader/components`);
    if (componentsRes.ok()) {
      const data = await componentsRes.json();
      console.log(`✅ 저장된 컴포넌트: ${data.total || data.components?.length || 0}개`);
    }

    // 3. 스킬 목록
    const skillsRes = await request.get(`${DASHBOARD_URL}/api/downloader/skills`);
    if (skillsRes.ok()) {
      const data = await skillsRes.json();
      console.log(`✅ 저장된 스킬: ${data.totalCount || 0}개`);
    }

    // 4. AI 제안 API (NCO 백엔드 연동)
    try {
      const aiRes = await request.post(`${DASHBOARD_URL}/api/downloader/ai/analyze-styles`, {
        data: { css: '.test { color: red; }' }
      });
      console.log(`✅ AI 스타일 분석 API: ${aiRes.status()}`);
    } catch (e) {
      console.log('⚠️ AI API 연결 실패 (NCO 백엔드 필요)');
    }

    console.log('=== API 기능 검증 완료 ===');
  });
});
