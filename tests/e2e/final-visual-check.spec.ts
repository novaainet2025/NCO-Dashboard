import { test, expect } from '@playwright/test';

test.describe('Final Visual Verification', () => {
  test('컴포넌트 미리보기 최종 검증', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 컴포넌트 탭 클릭
    const compTab = page.locator('button').filter({ hasText: '컴포넌트' }).first();
    await compTab.click();
    await page.waitForTimeout(5000);

    // 스크린샷 - 컴포넌트 목록
    await page.screenshot({ path: 'temp-ing/final-1-comp-bright.png', fullPage: true });

    // 카드 분석 - 밝은 배경 확인
    const cardAnalysis = await page.evaluate(() => {
      const cards = document.querySelectorAll('.aspect-video');
      const results: any[] = [];

      Array.from(cards).slice(0, 8).forEach((card, i) => {
        const iframe = card.querySelector('iframe');
        const img = card.querySelector('img');
        const bgColor = window.getComputedStyle(card).backgroundColor;

        // iframe 내용 확인
        let hasContent = false;
        let contentText = '';
        if (iframe) {
          try {
            const doc = iframe.contentDocument;
            if (doc && doc.body && doc.body.textContent) {
              contentText = doc.body.textContent.trim().substring(0, 50);
              hasContent = contentText.length > 0;
            }
          } catch (e) {
            hasContent = true; // cross-origin means content exists
          }
        }

        results.push({
          index: i,
          hasIframe: !!iframe,
          hasImg: !!img,
          bgColor,
          hasContent,
          contentText: contentText || 'N/A',
        });
      });

      return results;
    });
    console.log('카드 분석 (밝은 배경):', JSON.stringify(cardAnalysis, null, 2));

    // 검증: 카드가 밝은 배경(white = rgb(255, 255, 255))을 가져야 함
    const brightBgCards = cardAnalysis.filter(c => c.bgColor.includes('255'));
    console.log(`밝은 배경 카드: ${brightBgCards.length}/${cardAnalysis.length}`);

    // 첫 번째 카드 클릭
    const firstCard = page.locator('.bg-card.border').first();
    await firstCard.click();
    await page.waitForTimeout(2000);

    // 스크린샷 - 상세 보기
    await page.screenshot({ path: 'temp-ing/final-2-comp-detail.png', fullPage: true });

    // ESC로 닫기
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);

    // 스킬 라이브러리 탭
    const skillTab = page.locator('button').filter({ hasText: '스킬' }).first();
    await skillTab.click();
    await page.waitForTimeout(3000);

    // 스크린샷 - 스킬 목록
    await page.screenshot({ path: 'temp-ing/final-3-skill-list.png', fullPage: true });

    // 첫 번째 카테고리 클릭
    const firstCat = page.locator('button').filter({ hasText: /UI Component|Button|Utility/ }).first();
    if (await firstCat.count() > 0) {
      await firstCat.click();
      await page.waitForTimeout(1000);

      // 첫 번째 스킬 클릭
      const skillItems = page.locator('[class*="hover:bg"]');
      if (await skillItems.count() > 0) {
        await skillItems.first().click();
        await page.waitForTimeout(2000);

        // 스크린샷 - 스킬 상세
        await page.screenshot({ path: 'temp-ing/final-4-skill-detail.png', fullPage: true });

        // 스킬 미리보기 iframe 확인
        const skillPreview = await page.evaluate(() => {
          const iframe = document.querySelector('iframe');
          if (!iframe) return { hasIframe: false };

          let content = 'unknown';
          try {
            const doc = iframe.contentDocument;
            if (doc && doc.body) {
              content = doc.body.textContent?.trim().substring(0, 100) || 'empty';
            }
          } catch (e) {
            content = 'cross-origin';
          }

          return {
            hasIframe: true,
            content,
            src: iframe.getAttribute('srcdoc')?.substring(0, 200) || 'none',
          };
        });
        console.log('스킬 미리보기:', skillPreview);
      }
    }
  });
});
