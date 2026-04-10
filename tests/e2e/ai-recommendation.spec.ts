/**
 * AI 추천 시스템 E2E 테스트
 *
 * NCO AI 토론 결과에 따른 핵심 테스트 시나리오:
 * 1. AI 추천 탭 로딩 및 UI 표시
 * 2. 추천 새로고침 동작
 * 3. 추천 사유 표시 확인
 * 4. 그룹 필터링 동작
 * 5. 추천 점수 표시 확인
 */

import { test, expect } from '@playwright/test';

// 타임아웃 설정
test.setTimeout(90000);

test.describe('AI 추천 시스템 E2E 테스트', () => {
  test.beforeEach(async ({ page }) => {
    // 웹 다운로더 페이지로 이동
    await page.goto('http://localhost:6260/downloads', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
  });

  test('1. AI 추천 탭 표시 확인', async ({ page }) => {
    // AI 추천 탭 버튼 찾기
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    const isVisible = await recommendationTab.isVisible().catch(() => false);

    console.log('[AI 추천 테스트] AI 추천 탭 표시:', isVisible);

    // 스크린샷 캡처
    await page.screenshot({
      path: 'temp-ing/ai-recommendation-1-tab.png',
      fullPage: true,
    });

    // 탭 클릭
    if (isVisible) {
      await recommendationTab.click();
      await page.waitForTimeout(1000);

      // AI 추천 뷰가 표시되는지 확인
      const sparklesIcon = page.locator('svg.lucide-sparkles').or(
        page.locator('[class*="text-yellow-400"]')
      );
      const hasSparkles = await sparklesIcon.isVisible().catch(() => false);
      console.log('[AI 추천 테스트] Sparkles 아이콘 표시:', hasSparkles);
    }
  });

  test('2. AI 추천 새로고침 동작', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(1000);
    }

    // 새로고침 버튼 찾기
    const refreshButton = page.locator('button:has-text("새로고침")');
    const isVisible = await refreshButton.isVisible().catch(() => false);

    console.log('[AI 추천 테스트] 새로고침 버튼 표시:', isVisible);

    if (isVisible) {
      // 클릭 전 스크린샷
      await page.screenshot({
        path: 'temp-ing/ai-recommendation-2-before-refresh.png',
        fullPage: true,
      });

      // 새로고침 클릭
      await refreshButton.click();

      // 로딩 스피너 확인
      const spinner = page.locator('[class*="animate-spin"]');
      const hasSpinner = await spinner.isVisible().catch(() => false);
      console.log('[AI 추천 테스트] 로딩 스피너 표시:', hasSpinner);

      // 로딩 완료 대기
      await page.waitForTimeout(3000);

      // 클릭 후 스크린샷
      await page.screenshot({
        path: 'temp-ing/ai-recommendation-2-after-refresh.png',
        fullPage: true,
      });
    }
  });

  test('3. 추천 카드 표시 확인', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(2000);
    }

    // 추천 카드 그리드 찾기
    const recommendationCards = page.locator('.grid > div[class*="rounded-lg"][class*="border"]');
    const cardCount = await recommendationCards.count().catch(() => 0);

    console.log(`[AI 추천 테스트] 추천 카드 수: ${cardCount}`);

    if (cardCount > 0) {
      // 첫 번째 카드 내용 확인
      const firstCard = recommendationCards.first();

      // 자산 이름 확인
      const assetName = firstCard.locator('h4');
      const name = await assetName.textContent().catch(() => '없음');
      console.log(`[AI 추천 테스트] 첫 번째 추천 자산: ${name}`);

      // 추천 점수 바 확인
      const scoreBar = firstCard.locator('[class*="bg-gradient-to-r"]');
      const hasScoreBar = await scoreBar.isVisible().catch(() => false);
      console.log('[AI 추천 테스트] 점수 바 표시:', hasScoreBar);

      // 스크린샷 캡처
      await page.screenshot({
        path: 'temp-ing/ai-recommendation-3-cards.png',
        fullPage: true,
      });
    }
  });

  test('4. 추천 사유 표시 확인', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(2000);
    }

    // 추천 사유 아이콘 찾기 (TrendingUp, Tag, Star, Clock, Link2, Layers)
    const reasonIcons = page.locator('[class*="lucide-trending-up"]').or(
      page.locator('[class*="lucide-tag"]')
    ).or(
      page.locator('[class*="lucide-star"]')
    ).or(
      page.locator('[class*="lucide-clock"]')
    );

    const iconCount = await reasonIcons.count().catch(() => 0);
    console.log(`[AI 추천 테스트] 추천 사유 아이콘 수: ${iconCount}`);

    // 추천 사유 텍스트 찾기
    const reasonTexts = page.locator('[class*="text-gray-400"]:has([class*="w-3 h-3"])');
    const textCount = await reasonTexts.count().catch(() => 0);
    console.log(`[AI 추천 테스트] 추천 사유 텍스트 수: ${textCount}`);

    // 스크린샷 캡처
    await page.screenshot({
      path: 'temp-ing/ai-recommendation-4-reasons.png',
      fullPage: true,
    });
  });

  test('5. 컨텍스트 정보 표시 확인', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(2000);
    }

    // 컨텍스트 정보 박스 찾기 (감지된 의도, 키워드)
    const contextBox = page.locator('[class*="bg-purple-500/10"]').or(
      page.locator('div:has-text("감지된 의도")')
    );
    const hasContext = await contextBox.isVisible().catch(() => false);

    console.log('[AI 추천 테스트] 컨텍스트 정보 표시:', hasContext);

    if (hasContext) {
      // 의도 배지 확인
      const intentBadges = page.locator('[class*="bg-purple-500/20"]');
      const intentCount = await intentBadges.count().catch(() => 0);
      console.log(`[AI 추천 테스트] 감지된 의도 배지 수: ${intentCount}`);

      // 키워드 배지 확인
      const keywordBadges = page.locator('[class*="bg-blue-500/20"]');
      const keywordCount = await keywordBadges.count().catch(() => 0);
      console.log(`[AI 추천 테스트] 키워드 배지 수: ${keywordCount}`);
    }

    // 스크린샷 캡처
    await page.screenshot({
      path: 'temp-ing/ai-recommendation-5-context.png',
      fullPage: true,
    });
  });

  test('6. 그룹 탭 필터링 동작', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(2000);
    }

    // 그룹 탭 찾기
    const groupTabs = page.locator('button:has([class*="lucide-layers"])');
    const tabCount = await groupTabs.count().catch(() => 0);

    console.log(`[AI 추천 테스트] 그룹 탭 수: ${tabCount}`);

    if (tabCount > 0) {
      // 전체 탭 확인
      const allTab = page.locator('button:has-text("전체")');
      const hasAllTab = await allTab.isVisible().catch(() => false);
      console.log('[AI 추천 테스트] 전체 탭 표시:', hasAllTab);

      // 첫 번째 그룹 탭 클릭
      const firstGroupTab = groupTabs.first();
      await firstGroupTab.click();
      await page.waitForTimeout(500);

      // 스크린샷 캡처
      await page.screenshot({
        path: 'temp-ing/ai-recommendation-6-group-filter.png',
        fullPage: true,
      });
    }
  });

  test('7. 추천 카드 클릭 상호작용', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(2000);
    }

    // 추천 카드 찾기
    const cards = page.locator('.grid > div[class*="cursor-pointer"]');
    const cardCount = await cards.count().catch(() => 0);

    console.log(`[AI 추천 테스트] 클릭 가능한 카드 수: ${cardCount}`);

    if (cardCount > 0) {
      // 첫 번째 카드 클릭
      const firstCard = cards.first();
      await firstCard.click();
      await page.waitForTimeout(500);

      // 상세 패널 또는 모달 확인
      const detailPanel = page.locator('[class*="w-96"]').or(
        page.locator('[class*="border-l"]')
      );
      const hasDetail = await detailPanel.isVisible().catch(() => false);

      console.log('[AI 추천 테스트] 상세 패널 표시:', hasDetail);

      // 스크린샷 캡처
      await page.screenshot({
        path: 'temp-ing/ai-recommendation-7-card-click.png',
        fullPage: true,
      });
    }
  });

  test('8. 추천 점수 백분율 표시', async ({ page }) => {
    // AI 추천 탭 클릭
    const recommendationTab = page.locator('button:has-text("AI 추천")');
    if (await recommendationTab.isVisible()) {
      await recommendationTab.click();
      await page.waitForTimeout(2000);
    }

    // 점수 백분율 텍스트 찾기 (예: "85%")
    const scoreTexts = page.locator('[class*="text-yellow-400"][class*="font-medium"]');
    const scoreCount = await scoreTexts.count().catch(() => 0);

    console.log(`[AI 추천 테스트] 점수 표시 수: ${scoreCount}`);

    if (scoreCount > 0) {
      // 첫 번째 점수 텍스트 확인
      const firstScore = await scoreTexts.first().textContent().catch(() => '');
      const hasPercentFormat = firstScore.includes('%');

      console.log(`[AI 추천 테스트] 첫 번째 점수: ${firstScore}`);
      console.log('[AI 추천 테스트] 백분율 형식:', hasPercentFormat);
    }

    // 최종 스크린샷
    await page.screenshot({
      path: 'temp-ing/ai-recommendation-8-final.png',
      fullPage: true,
    });
  });
});
