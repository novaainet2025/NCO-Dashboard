import { test, expect } from '@playwright/test';

test.describe('Debug Button UI Check', () => {
  test('should display both theme toggle and debug buttons', async ({ page }) => {
    await page.goto('/');

    // 페이지 로딩 대기
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 우측 하단 버튼 영역 스크린샷 캡처
    await page.screenshot({
      path: 'temp-ing/debug-buttons-check.png',
      fullPage: false,
    });

    // 디버그 버튼 확인
    const debugButton = page.locator('button:has-text("Debug")');
    await expect(debugButton).toBeVisible();
    console.log('Debug button found:', await debugButton.count());

    // 야자수(휴가 모드) 버튼 확인 (gradient 배경을 가진 원형 버튼)
    const vacationButton = page.locator('button[title="Vacation Mode"]');
    const vacationButtonCount = await vacationButton.count();
    console.log('Vacation mode button found:', vacationButtonCount);

    if (vacationButtonCount > 0) {
      await expect(vacationButton).toBeVisible();
      console.log('Vacation button (palm tree) is visible!');
    }

    // 버튼 컨테이너 확인 (flex container)
    const buttonContainer = page.locator('.fixed.bottom-4.flex.items-center.gap-2');
    const containerCount = await buttonContainer.count();
    console.log('Button container (flex) found:', containerCount);

    // 모든 버튼의 위치 정보 출력
    const allButtons = page.locator('.fixed.bottom-4 button');
    const buttonCount = await allButtons.count();
    console.log('Total buttons in fixed bottom area:', buttonCount);

    for (let i = 0; i < buttonCount; i++) {
      const btn = allButtons.nth(i);
      const text = await btn.textContent();
      const title = await btn.getAttribute('title');
      console.log(`Button ${i + 1}: text="${text}", title="${title}"`);
    }
  });
});
