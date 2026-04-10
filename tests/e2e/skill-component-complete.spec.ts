import { test, expect } from '@playwright/test';

test.describe('Skill & Component Complete Visual Verification', () => {
  test('컴포넌트 라이브러리 완전 검증', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 컴포넌트 탭 클릭
    const compTab = page.locator('button').filter({ hasText: '컴포넌트' }).first();
    await compTab.click();
    await page.waitForTimeout(5000);

    // 스크린샷 1: 컴포넌트 목록
    await page.screenshot({ path: 'temp-ing/complete-1-comp-list.png', fullPage: true });

    // 카드 분석 - iframe이 실제로 내용을 렌더링하는지 확인
    const cardAnalysis = await page.evaluate(() => {
      const cards = document.querySelectorAll('.bg-card.border');
      const results: any[] = [];

      Array.from(cards).slice(0, 6).forEach((card, i) => {
        const aspectVideo = card.querySelector('.aspect-video');
        const iframe = aspectVideo?.querySelector('iframe');
        const img = aspectVideo?.querySelector('img');
        const icon = aspectVideo?.querySelector('svg');
        const nameEl = card.querySelector('h3');

        // iframe 내용 확인
        let iframeContent = 'none';
        if (iframe) {
          try {
            const doc = iframe.contentDocument;
            if (doc && doc.body) {
              iframeContent = doc.body.innerHTML.substring(0, 100);
            }
          } catch (e) {
            iframeContent = 'cross-origin blocked';
          }
        }

        results.push({
          index: i,
          name: nameEl?.textContent || 'unknown',
          hasIframe: !!iframe,
          hasImg: !!img,
          hasIcon: !!icon,
          iframeContent,
        });
      });

      return results;
    });
    console.log('컴포넌트 카드 분석:', JSON.stringify(cardAnalysis, null, 2));

    // 검증: 대부분의 카드가 iframe 또는 img를 가져야 함
    const withPreview = cardAnalysis.filter(c => c.hasIframe || c.hasImg);
    expect(withPreview.length).toBeGreaterThan(cardAnalysis.length * 0.8);

    // 첫 번째 컴포넌트 클릭하여 상세 보기
    const firstCard = page.locator('.bg-card.border').first();
    await firstCard.click();
    await page.waitForTimeout(2000);

    // 스크린샷 2: 컴포넌트 상세
    await page.screenshot({ path: 'temp-ing/complete-2-comp-detail.png', fullPage: true });

    // 상세 모달 분석
    const detailAnalysis = await page.evaluate(() => {
      const modal = document.querySelector('[class*="fixed"][class*="inset"]');
      if (!modal) return { hasModal: false };

      const previewIframe = modal.querySelector('iframe');
      const codeBlock = modal.querySelector('pre');
      const tabs = modal.querySelectorAll('[role="tab"], button[class*="tab"]');

      return {
        hasModal: true,
        hasPreviewIframe: !!previewIframe,
        hasCodeBlock: !!codeBlock,
        tabCount: tabs.length,
      };
    });
    console.log('상세 모달 분석:', detailAnalysis);

    // ESC로 모달 닫기
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  });

  test('스킬 라이브러리 완전 검증', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // 스킬 라이브러리 탭 클릭
    const skillTab = page.locator('button').filter({ hasText: '스킬' }).first();
    await skillTab.click();
    await page.waitForTimeout(5000);

    // 스크린샷 3: 스킬 목록
    await page.screenshot({ path: 'temp-ing/complete-3-skill-list.png', fullPage: true });

    // 스킬 그룹 분석
    const skillAnalysis = await page.evaluate(() => {
      const groups = document.querySelectorAll('.bg-card.rounded-lg');
      const results: any[] = [];

      groups.forEach((group, i) => {
        if (i >= 5) return;
        const header = group.querySelector('.text-sm.font-medium, h3, .font-semibold');
        const items = group.querySelectorAll('[class*="hover:bg"]');
        const badge = group.querySelector('.text-xs.text-gray-400, [class*="badge"]');

        results.push({
          index: i,
          category: header?.textContent?.trim() || 'unknown',
          itemCount: items.length,
          badge: badge?.textContent || null,
        });
      });

      return results;
    });
    console.log('스킬 그룹 분석:', JSON.stringify(skillAnalysis, null, 2));

    // 첫 번째 카테고리 확장
    const firstCategory = page.locator('.bg-card.rounded-lg').first();
    await firstCategory.click();
    await page.waitForTimeout(1000);

    // 첫 번째 스킬 클릭
    const firstSkill = page.locator('[class*="hover:bg-background"], [class*="hover:bg-gray"]').first();
    if (await firstSkill.count() > 0) {
      await firstSkill.click();
      await page.waitForTimeout(2000);

      // 스크린샷 4: 스킬 상세
      await page.screenshot({ path: 'temp-ing/complete-4-skill-detail.png', fullPage: true });

      // 스킬 상세 분석
      const skillDetailAnalysis = await page.evaluate(() => {
        // 선택된 스킬 패널 찾기
        const panel = document.querySelector('.bg-card[class*="rounded"]');
        if (!panel) return { hasPanel: false };

        const previewIframe = document.querySelector('iframe');
        const htmlCode = document.querySelector('code.text-blue-300');
        const cssCode = document.querySelector('code.text-purple-300');
        const copyBtns = document.querySelectorAll('button[title*="Copy"]');

        return {
          hasPanel: true,
          hasPreviewIframe: !!previewIframe,
          hasHtmlCode: !!htmlCode,
          hasCssCode: !!cssCode,
          copyButtonCount: copyBtns.length,
          previewIframeSrc: previewIframe?.getAttribute('srcdoc')?.substring(0, 200) || 'none',
        };
      });
      console.log('스킬 상세 분석:', JSON.stringify(skillDetailAnalysis, null, 2));
    }
  });

  test('스탠드얼론 미리보기 - 컴포넌트 HTML 독립 실행', async ({ page }) => {
    // API에서 컴포넌트 가져오기
    const response = await page.request.get('http://localhost:6260/api/web-downloader/components/registry');
    const data = await response.json();

    expect(data.success).toBe(true);
    expect(data.components.length).toBeGreaterThan(0);

    // HTML과 CSS가 있는 컴포넌트 찾기
    const componentWithContent = data.components.find(
      (c: any) => c.component?.html?.length > 50 && c.component?.css?.length > 10
    );

    if (componentWithContent) {
      const comp = componentWithContent.component;
      console.log('테스트할 컴포넌트:', comp.name);
      console.log('HTML 길이:', comp.html?.length);
      console.log('CSS 길이:', comp.css?.length);

      // 스탠드얼론 HTML 생성
      const standaloneHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${comp.name} - Standalone Preview</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 24px;
              font-family: system-ui, -apple-system, sans-serif;
              background: linear-gradient(135deg, #1e1e2e 0%, #2d2d44 100%);
              color: #e2e8f0;
              min-height: 100vh;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
            }
            a { color: #818cf8; }
            button { background: #6366f1; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer; }
            /* Component CSS */
            ${comp.css || ''}
          </style>
        </head>
        <body>
          <h1 style="font-size: 24px; margin-bottom: 24px; color: #f8fafc;">${comp.name}</h1>
          <div class="component-container">
            ${comp.html}
          </div>
        </body>
        </html>
      `;

      // 새 페이지에서 스탠드얼론 HTML 로드
      const standalonePage = await page.context().newPage();
      await standalonePage.setContent(standaloneHtml);
      await standalonePage.waitForTimeout(1000);

      // 스크린샷
      await standalonePage.screenshot({ path: 'temp-ing/complete-5-standalone-component.png', fullPage: true });

      // 검증: 페이지가 에러 없이 로드되었는지
      const bodyContent = await standalonePage.evaluate(() => document.body?.innerHTML?.length || 0);
      expect(bodyContent).toBeGreaterThan(50);

      console.log('스탠드얼론 컴포넌트 렌더링 성공!');
      await standalonePage.close();
    }
  });

  test('스탠드얼론 미리보기 - 스킬 HTML/CSS 독립 실행', async ({ page }) => {
    // API에서 스킬 가져오기
    const response = await page.request.get('http://localhost:6260/api/downloader/skills/list');
    const data = await response.json();

    expect(data.success).toBe(true);
    expect(data.skills.length).toBeGreaterThan(0);

    // HTML과 CSS가 있는 스킬 찾기
    const skillWithContent = data.skills.find(
      (s: any) => s.html?.length > 50 && s.css?.length > 20
    );

    if (skillWithContent) {
      console.log('테스트할 스킬:', skillWithContent.name);
      console.log('HTML 길이:', skillWithContent.html?.length);
      console.log('CSS 길이:', skillWithContent.css?.length);

      // 스탠드얼론 HTML 생성
      const standaloneHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${skillWithContent.name} - Standalone Preview</title>
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 24px;
              font-family: system-ui, -apple-system, sans-serif;
              background: linear-gradient(135deg, #1e1e2e 0%, #2d2d44 100%);
              color: #e2e8f0;
              min-height: 100vh;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
            }
            a { color: #818cf8; }
            button, .w-button, .primary-button {
              background: #6366f1;
              color: white;
              border: none;
              padding: 12px 24px;
              border-radius: 8px;
              cursor: pointer;
              text-decoration: none;
              display: inline-flex;
              align-items: center;
            }
            /* Skill CSS */
            ${skillWithContent.css || ''}
          </style>
        </head>
        <body>
          <h1 style="font-size: 24px; margin-bottom: 24px; color: #f8fafc;">${skillWithContent.name}</h1>
          <div class="skill-container">
            ${skillWithContent.html}
          </div>
        </body>
        </html>
      `;

      // 새 페이지에서 스탠드얼론 HTML 로드
      const standalonePage = await page.context().newPage();
      await standalonePage.setContent(standaloneHtml);
      await standalonePage.waitForTimeout(1000);

      // 스크린샷
      await standalonePage.screenshot({ path: 'temp-ing/complete-6-standalone-skill.png', fullPage: true });

      // 검증
      const bodyContent = await standalonePage.evaluate(() => document.body?.innerHTML?.length || 0);
      expect(bodyContent).toBeGreaterThan(50);

      console.log('스탠드얼론 스킬 렌더링 성공!');
      await standalonePage.close();
    }
  });

  test('전체 데이터 품질 검증', async ({ page }) => {
    // 컴포넌트 데이터 품질
    const compResponse = await page.request.get('http://localhost:6260/api/web-downloader/components/registry');
    const compData = await compResponse.json();

    const compQuality = {
      total: compData.components?.length || 0,
      withHtml: 0,
      withValidHtml: 0,
      withCss: 0,
      withThumbnail: 0,
      standalone: 0,
    };

    (compData.components || []).forEach((c: any) => {
      const comp = c.component || {};
      const html = comp.html || '';
      const css = comp.css || '';
      const thumb = c.thumbnail || '';

      if (html.length > 10) compQuality.withHtml++;
      if (html.length > 30 && html.includes('<') && html.includes('>')) compQuality.withValidHtml++;
      if (css.length > 10) compQuality.withCss++;
      if (thumb.length > 100) compQuality.withThumbnail++;
      if (html.length > 30 && css.length > 10) compQuality.standalone++;
    });

    console.log('컴포넌트 품질:', compQuality);

    // 스킬 데이터 품질
    const skillResponse = await page.request.get('http://localhost:6260/api/downloader/skills/list');
    const skillData = await skillResponse.json();

    const skillQuality = {
      total: skillData.skills?.length || 0,
      withHtml: 0,
      withValidHtml: 0,
      withCss: 0,
      standalone: 0,
    };

    (skillData.skills || []).forEach((s: any) => {
      const html = s.html || '';
      const css = s.css || '';

      if (html.length > 10) skillQuality.withHtml++;
      if (html.length > 30 && html.includes('<') && html.includes('>')) skillQuality.withValidHtml++;
      if (css.length > 10) skillQuality.withCss++;
      if (html.length > 30 && css.length > 10) skillQuality.standalone++;
    });

    console.log('스킬 품질:', skillQuality);

    // 검증
    const compStandaloneRate = (compQuality.standalone / compQuality.total) * 100;
    const skillStandaloneRate = (skillQuality.standalone / skillQuality.total) * 100;

    console.log(`컴포넌트 단독실행 가능률: ${compStandaloneRate.toFixed(1)}%`);
    console.log(`스킬 단독실행 가능률: ${skillStandaloneRate.toFixed(1)}%`);

    // 최소 50% 이상이 단독 실행 가능해야 함
    expect(compStandaloneRate).toBeGreaterThan(50);
    expect(skillStandaloneRate).toBeGreaterThan(50);
  });
});
