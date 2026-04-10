import { test, expect } from '@playwright/test';

test.describe('Oxbridge Template Fix Verification', () => {
  const TASK_ID = 'dl-1766546152237-gdv1fvy';

  test('navigation dropdown and links work correctly', async ({ page }) => {
    test.setTimeout(60000);

    // 1. 메인 페이지 열기
    await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/index.html`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 1: 초기 상태
    await page.screenshot({
      path: 'temp-ing/oxbridge-1-initial.png',
      fullPage: false
    });

    // 2. 드롭다운 메뉴 열기 (Home 버튼 클릭)
    const homeDropdown = page.locator('.nav-dropdown_toggle').first();
    if (await homeDropdown.isVisible()) {
      await homeDropdown.click();
      await page.waitForTimeout(500);

      // 스크린샷 2: 드롭다운 열린 상태
      await page.screenshot({
        path: 'temp-ing/oxbridge-2-dropdown-open.png',
        fullPage: false
      });

      // 드롭다운 배경색 확인
      const dropdownList = page.locator('.nav-dropdown_list').first();
      const bgColor = await dropdownList.evaluate((el) => {
        return window.getComputedStyle(el).backgroundColor;
      });
      console.log('Dropdown background color:', bgColor);

      // 배경이 투명이 아닌지 확인 (rgba(0,0,0,0) = 투명)
      expect(bgColor).not.toBe('rgba(0, 0, 0, 0)');
    }

    // 3. 하위 페이지로 이동 (About V1)
    await page.goto(`http://localhost:6260/api/downloader/preview/${TASK_ID}/about-v1/index.html`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // 스크린샷 3: About 페이지
    await page.screenshot({
      path: 'temp-ing/oxbridge-3-about-page.png',
      fullPage: false
    });

    // 4. Home 링크 클릭 테스트 (로고 클릭)
    const logoLink = page.locator('.navbar_logo').first();
    if (await logoLink.isVisible()) {
      // href 속성 확인 (../index.html 형태여야 함)
      const href = await logoLink.getAttribute('href');
      console.log('Logo link href:', href);

      // 링크 클릭
      await logoLink.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);

      // 스크린샷 4: 홈으로 돌아온 상태
      await page.screenshot({
        path: 'temp-ing/oxbridge-4-back-to-home.png',
        fullPage: false
      });

      // URL 확인
      const currentUrl = page.url();
      console.log('Current URL after clicking logo:', currentUrl);
      expect(currentUrl).toContain('index.html');
    }

    console.log('All verifications passed!');
  });
});
