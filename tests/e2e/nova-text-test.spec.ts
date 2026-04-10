import { test, expect } from '@playwright/test';

test.describe('NOVA 텍스트 변경 테스트', () => {
  test('AI 수정으로 텍스트를 NOVA로 변경', async ({ page }) => {
    // 1. 대시보드 접속
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');
    
    // 2. Web Downloader 클릭
    await page.click('text=Web Downloader');
    await page.waitForTimeout(1000);
    
    // 스크린샷 1: 웹 다운로더 페이지
    await page.screenshot({ path: 'temp-ing/nova-test-1-page.png' });
    
    // 3. 첫 번째 작업 카드의 미리보기(눈) 버튼 클릭
    const eyeBtn = page.locator('button:has(svg[class*="eye"]), button[title*="미리보기"], button:has-text("Preview")').first();
    if (await eyeBtn.isVisible({ timeout: 3000 })) {
      await eyeBtn.click();
      await page.waitForTimeout(2000);
    }
    
    // 스크린샷 2: 미리보기 에디터
    await page.screenshot({ path: 'temp-ing/nova-test-2-editor.png' });
    
    // 4. iframe 내 요소 선택
    const iframe = page.frameLocator('iframe').first();
    const textElement = iframe.locator('p, h1, h2, span').first();
    
    try {
      await textElement.click({ timeout: 5000 });
      await page.waitForTimeout(500);
    } catch (e) {
      console.log('첫 번째 텍스트 요소 선택 시도...');
      // 대체 방법
      await page.keyboard.press('Tab');
    }
    
    // 스크린샷 3: 요소 선택 후
    await page.screenshot({ path: 'temp-ing/nova-test-3-selected.png' });
    
    // 5. AI 탭 클릭 (PropertyPanel)
    const aiTab = page.locator('button:has-text("AI"), button:has(svg[class*="wand"])').first();
    if (await aiTab.isVisible({ timeout: 2000 })) {
      await aiTab.click();
      await page.waitForTimeout(300);
    }
    
    // 6. AI 수정 텍스트 입력
    const textarea = page.locator('textarea').first();
    if (await textarea.isVisible({ timeout: 2000 })) {
      await textarea.fill('텍스트를 NOVA로 변경');
    }
    
    // 스크린샷 4: AI 입력 후
    await page.screenshot({ path: 'temp-ing/nova-test-4-input.png' });
    
    // 7. AI로 수정하기 버튼 클릭
    const aiModifyBtn = page.locator('button:has-text("AI로 수정하기")');
    if (await aiModifyBtn.isVisible({ timeout: 2000 })) {
      await aiModifyBtn.click();
      await page.waitForTimeout(3000); // AI 응답 대기
    }
    
    // 스크린샷 5: AI 수정 결과
    await page.screenshot({ path: 'temp-ing/nova-test-5-result.png' });
    
    // 8. 성공 메시지 확인
    const successToast = page.locator('text="적용 완료", text="텍스트 변경됨"');
    await expect(successToast.first()).toBeVisible({ timeout: 5000 });
    
    console.log('테스트 완료: NOVA 텍스트 변경 성공');
  });
});
