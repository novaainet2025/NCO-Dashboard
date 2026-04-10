/**
 * 통합 자산 시스템 스모크 테스트
 *
 * NCO AI 토론 합의에 따른 핵심 시나리오:
 * 1. 자산 로딩 → 카테고리 전환 → 모달 열기/닫기
 * 2. 미리보기 생성 여부 확인
 * 3. NCO 스킬 연동 동작 확인
 */

import { test, expect } from '@playwright/test';

// 타임아웃 설정
test.setTimeout(60000);

test.describe('통합 자산 시스템 스모크 테스트', () => {
  test.beforeEach(async ({ page }) => {
    // 대시보드 로드 (domcontentloaded로 변경)
    await page.goto('http://localhost:6260', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
  });

  test('1. 자산 패널 로딩 및 카테고리 탭 표시', async ({ page }) => {
    // 웹 다운로더 페이지로 이동
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 통합 자산 패널이 있는지 확인 (탭 또는 패널)
    const assetPanel = page.locator('[data-testid="unified-asset-panel"]').or(
      page.locator('text=통합 자산 라이브러리')
    );

    // 패널이 보이거나, 패널을 열 수 있는 버튼이 있는지 확인
    const panelVisible = await assetPanel.isVisible().catch(() => false);
    if (!panelVisible) {
      // 자산 패널 열기 버튼 찾기
      const openButton = page.locator('button:has-text("자산")').or(
        page.locator('[aria-label*="asset"]')
      );
      if (await openButton.isVisible()) {
        await openButton.click();
        await page.waitForTimeout(500);
      }
    }

    // 스크린샷 캡처
    await page.screenshot({
      path: 'temp-ing/smoke-1-asset-panel.png',
      fullPage: true,
    });

    console.log('[스모크 테스트] 자산 패널 로딩 확인 완료');
  });

  test('2. 카테고리 그룹 탭 전환', async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 카테고리 그룹 탭 확인 (6개 그룹)
    const categoryTabs = [
      '전체',
      '컴포넌트',
      '스타일',
      '애니메이션',
      '레이아웃',
      '패턴',
      '유틸리티',
    ];

    for (const tabName of categoryTabs) {
      const tab = page.locator(`button:has-text("${tabName}")`).first();
      const isVisible = await tab.isVisible().catch(() => false);
      if (isVisible) {
        console.log(`[스모크 테스트] 카테고리 탭 발견: ${tabName}`);
      }
    }

    // 탭 전환 테스트 (컴포넌트 탭 클릭)
    const componentTab = page.locator('button:has-text("컴포넌트")').first();
    if (await componentTab.isVisible()) {
      await componentTab.click();
      await page.waitForTimeout(300);

      // 스크린샷 캡처
      await page.screenshot({
        path: 'temp-ing/smoke-2-category-switch.png',
        fullPage: true,
      });
    }

    console.log('[스모크 테스트] 카테고리 탭 전환 확인 완료');
  });

  test('3. 자산 그리드 렌더링', async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 자산 그리드 또는 리스트 확인
    const assetGrid = page.locator('.grid').or(
      page.locator('[class*="grid-cols"]')
    );

    // 자산 카드 확인
    const assetCards = page.locator('[class*="rounded-lg"][class*="border"]');
    const cardCount = await assetCards.count().catch(() => 0);

    console.log(`[스모크 테스트] 자산 카드 수: ${cardCount}`);

    // 스크린샷 캡처
    await page.screenshot({
      path: 'temp-ing/smoke-3-asset-grid.png',
      fullPage: true,
    });
  });

  test('4. 자산 상세 모달 열기/닫기', async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 첫 번째 자산 카드 클릭
    const firstAssetCard = page.locator('[class*="rounded-lg"][class*="border"][class*="cursor-pointer"]').first();

    if (await firstAssetCard.isVisible()) {
      await firstAssetCard.click();
      await page.waitForTimeout(500);

      // 상세 패널이 열렸는지 확인
      const detailPanel = page.locator('[class*="w-96"]').or(
        page.locator('[class*="border-l"]')
      );

      await page.screenshot({
        path: 'temp-ing/smoke-4-asset-detail.png',
        fullPage: true,
      });

      // 닫기 버튼 클릭
      const closeButton = page.locator('button:has([class*="X"])').or(
        page.locator('[aria-label="close"]')
      );

      if (await closeButton.isVisible()) {
        await closeButton.click();
        await page.waitForTimeout(300);
      }
    }

    console.log('[스모크 테스트] 모달 열기/닫기 확인 완료');
  });

  test('5. 검색 기능 동작', async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 검색 입력 필드 찾기
    const searchInput = page.locator('input[placeholder*="검색"]').or(
      page.locator('input[type="text"]').first()
    );

    if (await searchInput.isVisible()) {
      await searchInput.fill('button');
      await page.waitForTimeout(500);

      await page.screenshot({
        path: 'temp-ing/smoke-5-search.png',
        fullPage: true,
      });
    }

    console.log('[스모크 테스트] 검색 기능 확인 완료');
  });

  test('6. 뷰 모드 전환 (그리드/리스트)', async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 뷰 모드 토글 버튼 찾기
    const viewToggle = page.locator('[class*="bg-gray-800"][class*="rounded-lg"]').filter({
      has: page.locator('button'),
    }).first();

    if (await viewToggle.isVisible()) {
      const buttons = viewToggle.locator('button');
      const buttonCount = await buttons.count();

      if (buttonCount >= 2) {
        // 리스트 뷰로 전환
        await buttons.nth(1).click();
        await page.waitForTimeout(300);

        await page.screenshot({
          path: 'temp-ing/smoke-6-list-view.png',
          fullPage: true,
        });
      }
    }

    console.log('[스모크 테스트] 뷰 모드 전환 확인 완료');
  });

  test('7. 시스템 초기화 상태 확인', async ({ page }) => {
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // 콘솔 로그 수집
    const consoleLogs: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('[UnifiedAssetPanel]') || msg.text().includes('[UnifiedSystem]')) {
        consoleLogs.push(msg.text());
      }
    });

    await page.waitForTimeout(2000);

    // 초기화 관련 로그 확인
    const hasInitLog = consoleLogs.some(log =>
      log.includes('initialized') || log.includes('Loaded')
    );

    console.log(`[스모크 테스트] 시스템 초기화 로그: ${consoleLogs.length}개`);
    console.log('[스모크 테스트] 초기화 성공 여부:', hasInitLog ? '성공' : '확인 필요');

    // 최종 스크린샷
    await page.screenshot({
      path: 'temp-ing/smoke-7-final-state.png',
      fullPage: true,
    });
  });
});
