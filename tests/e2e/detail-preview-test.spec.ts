import { test, expect } from '@playwright/test';

test.describe('Component Detail Preview Fix', () => {
  test('상세 모달 미리보기 확인', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 컴포넌트 탭 클릭
    const compTab = page.locator('button').filter({ hasText: '컴포넌트' }).first();
    await compTab.click();
    await page.waitForTimeout(5000);

    // 스크린샷 1: 컴포넌트 목록
    await page.screenshot({ path: 'temp-ing/detail-1-list.png', fullPage: true });

    // 그리드 내의 카드 클릭 (더 정확한 선택자 사용)
    const grid = page.locator('.grid');
    const cards = grid.locator('> div').filter({ has: page.locator('h3') });
    const cardCount = await cards.count();
    console.log('카드 수:', cardCount);

    if (cardCount > 0) {
      // 첫 번째 카드의 Eye 버튼 또는 카드 자체 클릭
      const firstCard = cards.first();
      await firstCard.hover();
      await page.waitForTimeout(500);

      // Eye 아이콘 버튼 찾기
      const eyeBtn = firstCard.locator('button').filter({ has: page.locator('svg') }).first();
      if (await eyeBtn.count() > 0) {
        await eyeBtn.click();
      } else {
        await firstCard.click();
      }
    }
    await page.waitForTimeout(3000);

    // 스크린샷 2: 상세 모달 Preview
    await page.screenshot({ path: 'temp-ing/detail-2-preview.png', fullPage: true });

    // iframe 내용 분석
    const iframeAnalysis = await page.evaluate(() => {
      const modal = document.querySelector('.fixed.inset-0');
      if (!modal) return { error: 'Modal not found' };

      const iframe = modal.querySelector('iframe');
      if (!iframe) return { error: 'No iframe in modal' };

      const srcDoc = iframe.getAttribute('srcdoc') || '';

      // Check what styles are included
      const hasWebflowClasses = srcDoc.includes('.w-button') || srcDoc.includes('.w-tab');
      const hasBaseStyles = srcDoc.includes('box-sizing: border-box');
      const hasComponentCSS = srcDoc.includes('Component CSS');

      // Check iframe content
      let content = 'unable to access';
      let bodyBg = 'unknown';
      try {
        const doc = iframe.contentDocument;
        if (doc && doc.body) {
          content = doc.body.innerHTML.substring(0, 200);
          bodyBg = window.getComputedStyle(doc.body).backgroundColor;
        }
      } catch (e) {
        content = 'cross-origin blocked';
      }

      return {
        srcDocLength: srcDoc.length,
        hasWebflowClasses,
        hasBaseStyles,
        hasComponentCSS,
        content,
        bodyBg,
      };
    });
    console.log('iframe 분석:', JSON.stringify(iframeAnalysis, null, 2));

    // Light 모드로 전환
    const lightBtn = page.locator('button').filter({ hasText: 'Light' });
    if (await lightBtn.count() > 0) {
      await lightBtn.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'temp-ing/detail-3-light-mode.png', fullPage: true });
    }

    // 검증
    expect(iframeAnalysis.hasWebflowClasses).toBe(true);
    expect(iframeAnalysis.hasBaseStyles).toBe(true);
    expect(iframeAnalysis.srcDocLength).toBeGreaterThan(1000);
  });
});
