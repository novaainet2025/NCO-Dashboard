import { test, expect } from '@playwright/test';

test.describe('Component Preview Final Verification', () => {
  test('컴포넌트 미리보기 최종 확인 (캐시 무시)', async ({ page, context }) => {
    // 캐시 비활성화
    await context.route('**/*', (route, request) => {
      route.continue({
        headers: {
          ...request.headers(),
          'cache-control': 'no-cache, no-store',
        },
      });
    });

    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded' });

    // 강제 새로고침
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // 컴포넌트 탭 클릭
    const compTab = page.locator('button').filter({ hasText: '컴포넌트' }).first();
    await compTab.click();
    await page.waitForTimeout(8000);

    // 스크린샷
    await page.screenshot({ path: 'temp-ing/final-comp-1-overview.png', fullPage: true });

    // 전체 DOM에서 aspect-video 찾기
    const aspectVideoCount = await page.locator('.aspect-video').count();
    console.log('aspect-video 요소 수:', aspectVideoCount);

    // 모든 iframe srcDoc 시작 부분 확인
    const iframeSrcDocs = await page.evaluate(() => {
      const iframes = document.querySelectorAll('iframe');
      return Array.from(iframes).slice(0, 5).map(iframe => {
        const srcDoc = iframe.getAttribute('srcdoc') || '';
        return srcDoc.substring(0, 150);
      });
    });
    console.log('iframe srcDoc 샘플:', iframeSrcDocs);

    // 컴포넌트 그리드의 첫 번째 카드 분석
    const firstCardAnalysis = await page.evaluate(() => {
      // 그리드 내의 첫 번째 motion.div 찾기
      const grid = document.querySelector('.grid');
      if (!grid) return { error: 'grid not found' };

      const firstCard = grid.querySelector('div[class*="bg-card"]');
      if (!firstCard) return { error: 'first card not found' };

      const thumbArea = firstCard.querySelector('div[class*="aspect-video"], div[class*="bg-gray-800"], div[class*="bg-gray-900"]');
      const iframe = firstCard.querySelector('iframe');
      const img = firstCard.querySelector('img');

      return {
        cardClasses: firstCard.className,
        hasThumbArea: !!thumbArea,
        thumbAreaClasses: thumbArea?.className || 'none',
        hasIframe: !!iframe,
        iframeSrcDoc: iframe?.getAttribute('srcdoc')?.substring(0, 100) || 'none',
        hasImg: !!img,
        cardHTML: firstCard.innerHTML.substring(0, 500),
      };
    });
    console.log('첫 번째 카드 분석:', JSON.stringify(firstCardAnalysis, null, 2));

    // 스킬 라이브러리도 확인
    const skillTab = page.locator('button').filter({ hasText: '스킬 라이브러리' }).first();
    await skillTab.click();
    await page.waitForTimeout(5000);

    await page.screenshot({ path: 'temp-ing/final-skill-1-overview.png', fullPage: true });

    // 스킬 카테고리 클릭해서 확장
    const firstCategory = page.locator('.bg-card.rounded-lg.overflow-hidden').first();
    if (await firstCategory.count() > 0) {
      await firstCategory.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'temp-ing/final-skill-2-expanded.png', fullPage: true });

      // 첫 번째 스킬 클릭
      const firstSkill = page.locator('[class*="hover:bg-gray-700"]').first();
      if (await firstSkill.count() > 0) {
        await firstSkill.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'temp-ing/final-skill-3-selected.png', fullPage: true });
      }
    }

    // 검증
    expect(aspectVideoCount).toBeGreaterThan(0);
  });
});
