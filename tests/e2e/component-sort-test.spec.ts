import { test, expect } from '@playwright/test';

test.describe('Component Preview Sort Test', () => {
  test('정렬 변경 후 썸네일 있는 컴포넌트 확인', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 컴포넌트 탭 클릭
    const compTab = page.locator('button').filter({ hasText: '컴포넌트' }).first();
    await compTab.click();
    await page.waitForTimeout(5000);

    // 스크린샷 1: 기본 정렬 (recent)
    await page.screenshot({ path: 'temp-ing/sort-1-recent.png', fullPage: true });

    // Sort 드롭다운 클릭
    const sortBtn = page.locator('button').filter({ hasText: 'Sort:' });
    await sortBtn.click();
    await page.waitForTimeout(1000);

    // Name 정렬 선택
    const nameOption = page.locator('button').filter({ hasText: 'Name' }).first();
    await nameOption.click();
    await page.waitForTimeout(3000);

    // 스크린샷 2: Name 정렬
    await page.screenshot({ path: 'temp-ing/sort-2-name.png', fullPage: true });

    // 첫 번째 카드 분석 (Name 정렬 후)
    const cardAnalysis = await page.evaluate(() => {
      const cards = document.querySelectorAll('.aspect-video');
      const results: any[] = [];

      cards.forEach((card, i) => {
        if (i >= 4) return;
        const parent = card.parentElement;
        const iframe = card.querySelector('iframe');
        const img = card.querySelector('img');
        const nameEl = parent?.querySelector('h3');

        results.push({
          index: i,
          name: nameEl?.textContent || 'unknown',
          hasIframe: !!iframe,
          hasImg: !!img,
          cardBg: card.className,
        });
      });

      return results;
    });
    console.log('Name 정렬 후 카드:', JSON.stringify(cardAnalysis, null, 2));

    // 검색으로 thumbnail 있는 컴포넌트 찾기
    const searchInput = page.locator('input[placeholder*="Search"]');
    await searchInput.fill('Test Button');
    await page.waitForTimeout(3000);

    // 스크린샷 3: 검색 결과
    await page.screenshot({ path: 'temp-ing/sort-3-search.png', fullPage: true });

    // 검색 결과 분석
    const searchResult = await page.evaluate(() => {
      const cards = document.querySelectorAll('.aspect-video');
      if (cards.length === 0) return { found: false };

      const firstCard = cards[0];
      const img = firstCard.querySelector('img');
      const iframe = firstCard.querySelector('iframe');

      return {
        found: true,
        cardCount: cards.length,
        hasImg: !!img,
        imgSrc: img?.src?.substring(0, 50) || 'none',
        hasIframe: !!iframe,
      };
    });
    console.log('Test Button 검색 결과:', searchResult);

    // 검증: Test Button은 thumbnail이 있어야 함
    if (searchResult.found) {
      expect(searchResult.hasImg || searchResult.hasIframe).toBe(true);
    }
  });
});
