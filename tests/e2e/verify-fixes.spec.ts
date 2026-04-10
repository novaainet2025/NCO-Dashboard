import { test, expect } from '@playwright/test';

test('Verify AI Analysis Viewer UI Fixes', async ({ page }) => {
  // 1. API 데이터 모킹 (서버 재시작 없이 프론트엔드 검증)
  await page.route('**/api/web-downloader/analysis/all', async route => {
    await route.fulfill({
      json: {
        pages: [{
          id: 'test-1',
          url: 'http://test.com',
          snapshot: {
            metadata: { title: 'Test', url: 'http://test.com', viewport: {width: 1000, height: 1000} },
            designTokens: { colors: {}, typography: {} },
            components: [
              {
                id: 'comp-1',
                type: 'button',
                props: { 
                  tagName: 'button', 
                  classes: ['bg-blue-500', 'text-white', 'animate-spin'], // 스킬 분석용 클래스
                  attributes: {} 
                },
                styles: { 
                  boxModel: { x: 50, y: 50, width: 200, height: 100 },
                  computed: { display: 'flex' } 
                }
              }
            ]
          }
        }]
      }
    });
  });

  // 2. 페이지 이동 및 분석기 열기
  await page.goto('http://localhost:5173/web-downloader'); // 포트는 환경에 맞게 조정 필요
  
  // 분석 트리거 모킹
  await page.route('**/api/web-downloader/analyze-all', async route => {
    await route.fulfill({ json: { message: 'ok' } });
  });

  // "AI Web Analysis Result" 버튼 클릭 (Sparkles 아이콘)
  await page.getByTitle('AI Web Analysis Result').click();

  // 3. [검증 1] 오버레이 스타일 확인 (High Contrast)
  // 요소 클릭
  const overlay = page.locator('#overlay-comp-1');
  await overlay.click({ force: true });

  // 선택된 요소가 'ring-magenta-500' 클래스를 가지고 있는지 확인
  // 이것이 확인되면 코드가 확실히 수정된 것입니다.
  await expect(overlay).toHaveClass(/ring-magenta-500/);
  console.log('✅ Verified: High-contrast Magenta Ring is applied.');

  // 4. [검증 2] 스킬 분석 확인 (Inference Logic)
  // 'Detected Frontend Skills' 섹션에 'Tailwind Colors' 등이 뜨는지 확인
  await page.getByText('Skills').click();
  await expect(page.locator('text=Tailwind Colors')).toBeVisible();
  await expect(page.locator('text=CSS Animations')).toBeVisible(); // animate-spin 덕분
  console.log('✅ Verified: Skill Inference is working.');

  // 5. [검증 3] Iframe 미리보기 확인
  await page.getByText('Preview').click();
  const iframe = page.frameLocator('iframe[title="Component Preview"]');
  await expect(iframe.locator('button')).toHaveClass(/bg-blue-500/);
  console.log('✅ Verified: Iframe Preview is rendering injected code.');
});