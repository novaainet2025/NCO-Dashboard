import { test, expect } from '@playwright/test';

test.describe('Component Preview Visual Verification', () => {
  test('컴포넌트 미리보기 렌더링 확인', async ({ page }) => {
    // 콘솔 메시지 수집
    const consoleMessages: string[] = [];
    page.on('console', msg => consoleMessages.push(`[${msg.type()}] ${msg.text()}`));

    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // 컴포넌트 탭 클릭
    const compTab = page.locator('button.px-4.py-2').filter({ hasText: '컴포넌트' });
    await compTab.click();
    await page.waitForTimeout(10000); // 충분히 기다림

    // 스크린샷 1: 컴포넌트 라이브러리
    await page.screenshot({ path: 'temp-ing/verify-comp-1-list.png', fullPage: true });

    // iframe 존재 확인
    const iframes = await page.locator('iframe').count();
    console.log('iframe 수:', iframes);

    // 카드 내부 구조 확인
    const cardAnalysis = await page.evaluate(() => {
      const cards = document.querySelectorAll('.bg-card.border');
      const results: any[] = [];

      cards.forEach((card, i) => {
        if (i >= 4) return; // 처음 4개만
        const thumbnail = card.querySelector('.aspect-video');
        const iframe = thumbnail?.querySelector('iframe');
        const img = thumbnail?.querySelector('img');
        const icon = thumbnail?.querySelector('svg');

        results.push({
          index: i,
          hasThumbnailArea: !!thumbnail,
          hasIframe: !!iframe,
          hasImg: !!img,
          hasIcon: !!icon,
          iframeSrc: iframe?.getAttribute('srcdoc')?.substring(0, 100) || 'none',
        });
      });

      return results;
    });
    console.log('카드 분석:', JSON.stringify(cardAnalysis, null, 2));

    // 첫 번째 컴포넌트 클릭해서 상세 모달 열기
    const firstCard = page.locator('.bg-card.border').first();
    await firstCard.click();
    await page.waitForTimeout(3000);

    // 스크린샷 2: 상세 모달
    await page.screenshot({ path: 'temp-ing/verify-comp-2-detail.png', fullPage: true });

    // 모달에서 미리보기 확인
    const modalPreview = await page.evaluate(() => {
      const modal = document.querySelector('[class*="fixed"]');
      const preview = modal?.querySelector('iframe, .preview, [class*="aspect-video"]');
      return {
        hasModal: !!modal,
        hasPreview: !!preview,
        previewType: preview?.tagName || 'none',
      };
    });
    console.log('모달 미리보기:', modalPreview);

    // 콘솔 에러 출력
    const errors = consoleMessages.filter(m => m.includes('[error]'));
    if (errors.length > 0) {
      console.log('콘솔 에러:', errors.slice(0, 5));
    }
  });

  test('HTML 컴포넌트 미리보기 직접 테스트', async ({ page }) => {
    // 테스트용 HTML 미리보기가 작동하는지 확인
    const testHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { margin: 0; padding: 8px; font-family: system-ui; background: #1a1a2e; color: #fff; }
          .btn { background: #6366f1; padding: 8px 16px; border-radius: 8px; border: none; color: white; }
        </style>
      </head>
      <body>
        <button class="btn">Test Button</button>
      </body>
      </html>
    `;

    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');

    // 테스트 iframe 삽입
    await page.evaluate((html) => {
      const testDiv = document.createElement('div');
      testDiv.id = 'test-preview';
      testDiv.style.cssText = 'position:fixed;top:10px;right:10px;width:300px;height:200px;z-index:9999;border:2px solid green;';
      testDiv.innerHTML = `<iframe srcdoc="${html.replace(/"/g, '&quot;')}" style="width:100%;height:100%;border:0;"></iframe>`;
      document.body.appendChild(testDiv);
    }, testHtml);

    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/verify-comp-3-test-iframe.png', fullPage: true });

    // 테스트 iframe 렌더링 확인
    const testIframeRendered = await page.evaluate(() => {
      const testDiv = document.getElementById('test-preview');
      const iframe = testDiv?.querySelector('iframe');
      return {
        exists: !!iframe,
        contentLoaded: iframe?.contentDocument?.body?.innerHTML?.length > 0,
      };
    });
    console.log('테스트 iframe 렌더링:', testIframeRendered);
  });
});
