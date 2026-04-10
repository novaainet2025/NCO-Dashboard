/**
 * 작업 목록 아이콘 시각 검증 테스트
 *
 * Tasks 페이지의 아이콘들이 올바르게 렌더링되고 작동하는지 확인
 */

import { test, expect } from '@playwright/test';

test.describe('작업 목록 아이콘 시각 검증', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');
  });

  test('1. Tasks 페이지 아이콘 렌더링 확인', async ({ page }) => {
    // Tasks 페이지로 이동
    await page.click('a[href="/tasks"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // 스크린샷: Tasks 페이지 전체
    await page.screenshot({
      path: 'temp-ing/task-icons-1-page.png',
      fullPage: true,
    });

    // 아이콘 존재 확인 (lucide-react 아이콘들)
    const icons = await page.locator('svg').count();
    console.log(`Total SVG icons found: ${icons}`);
    expect(icons).toBeGreaterThan(0);

    // 주요 액션 버튼들 확인
    const actionButtons = await page.locator('button').count();
    console.log(`Total buttons found: ${actionButtons}`);
  });

  test('2. 작업 상태 아이콘 확인', async ({ page }) => {
    await page.click('a[href="/tasks"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    // 상태별 아이콘 클래스 확인
    // pending, running, completed, failed 등
    const statusIndicators = await page
      .locator('[class*="status"], [class*="badge"], [class*="indicator"]')
      .count();
    console.log(`Status indicators found: ${statusIndicators}`);

    // 체크 아이콘 (완료 상태)
    const checkIcons = await page.locator('svg[class*="check"], [data-lucide="check"]').count();
    console.log(`Check icons: ${checkIcons}`);

    // 로딩/스피너 아이콘
    const spinnerIcons = await page
      .locator('[class*="spin"], [class*="loader"], [class*="loading"]')
      .count();
    console.log(`Spinner/Loading icons: ${spinnerIcons}`);

    await page.screenshot({
      path: 'temp-ing/task-icons-2-status.png',
      fullPage: false,
    });
  });

  test('3. 작업 액션 아이콘 클릭 테스트', async ({ page }) => {
    await page.click('a[href="/tasks"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    // 새로고침 버튼 찾기 및 클릭
    const refreshButton = page
      .locator('button:has(svg)')
      .filter({ hasText: /refresh|새로고침/i })
      .first();
    if ((await refreshButton.count()) > 0) {
      await refreshButton.click();
      await page.waitForTimeout(500);
      console.log('Refresh button clicked');
    }

    // 필터 버튼 찾기
    const filterButton = page
      .locator('button:has(svg)')
      .filter({ hasText: /filter|필터/i })
      .first();
    if ((await filterButton.count()) > 0) {
      await filterButton.click();
      await page.waitForTimeout(300);
      console.log('Filter button clicked');

      await page.screenshot({
        path: 'temp-ing/task-icons-3-filter-open.png',
      });

      // 필터 닫기
      await page.keyboard.press('Escape');
    }

    await page.screenshot({
      path: 'temp-ing/task-icons-3-actions.png',
    });
  });

  test('4. Daemon Tasks 페이지 아이콘 확인', async ({ page }) => {
    // Daemon Tasks 페이지로 이동
    await page.click('a[href="/daemon-tasks"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // AI 데몬 카드들의 아이콘 확인
    const daemonCards = await page.locator('[class*="card"], [class*="daemon"]').count();
    console.log(`Daemon cards found: ${daemonCards}`);

    // 상태 아이콘들
    const onlineIcons = await page
      .locator('[class*="green"], [class*="success"], [class*="online"]')
      .count();
    const offlineIcons = await page
      .locator('[class*="red"], [class*="error"], [class*="offline"]')
      .count();
    console.log(`Online indicators: ${onlineIcons}, Offline indicators: ${offlineIcons}`);

    await page.screenshot({
      path: 'temp-ing/task-icons-4-daemons.png',
      fullPage: true,
    });
  });

  test('5. Task Master 페이지 아이콘 확인', async ({ page }) => {
    // Task Master 페이지로 이동
    await page.click('a[href="/taskmaster"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Task Master 관련 아이콘들
    const taskMasterIcons = await page.locator('svg').count();
    console.log(`Task Master SVG icons: ${taskMasterIcons}`);

    // 진행률 표시
    const progressBars = await page.locator('[class*="progress"], [role="progressbar"]').count();
    console.log(`Progress bars: ${progressBars}`);

    await page.screenshot({
      path: 'temp-ing/task-icons-5-taskmaster.png',
      fullPage: true,
    });
  });

  test('6. 사이드바 네비게이션 아이콘 확인', async ({ page }) => {
    // 사이드바 아이콘들 확인
    const sidebarLinks = page.locator('nav a, aside a');
    const linkCount = await sidebarLinks.count();
    console.log(`Sidebar navigation links: ${linkCount}`);

    // 각 네비게이션 아이템에 아이콘이 있는지 확인
    for (let i = 0; i < Math.min(linkCount, 10); i++) {
      const link = sidebarLinks.nth(i);
      const hasIcon = (await link.locator('svg').count()) > 0;
      const text = await link.textContent();
      console.log(`Link ${i + 1}: "${text?.trim()}" - Has icon: ${hasIcon}`);
    }

    await page.screenshot({
      path: 'temp-ing/task-icons-6-sidebar.png',
    });
  });

  test('7. 호버 상태 아이콘 변화 확인', async ({ page }) => {
    await page.click('a[href="/tasks"]');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    // 버튼에 호버
    const firstButton = page.locator('button:has(svg)').first();
    if ((await firstButton.count()) > 0) {
      await firstButton.hover();
      await page.waitForTimeout(300);

      await page.screenshot({
        path: 'temp-ing/task-icons-7-hover.png',
      });

      console.log('Hover state captured');
    }
  });

  test('8. 아이콘 크기 및 정렬 확인', async ({ page }) => {
    await page.click('a[href="/tasks"]');
    await page.waitForLoadState('networkidle');

    // 첫 번째 SVG 아이콘의 크기 확인
    const firstIcon = page.locator('svg').first();
    if ((await firstIcon.count()) > 0) {
      const box = await firstIcon.boundingBox();
      if (box) {
        console.log(`First icon size: ${box.width}x${box.height}`);
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
      }
    }

    // 버튼 내 아이콘 정렬 확인
    const buttonWithIcon = page.locator('button:has(svg)').first();
    if ((await buttonWithIcon.count()) > 0) {
      const buttonBox = await buttonWithIcon.boundingBox();
      const iconInButton = buttonWithIcon.locator('svg').first();
      const iconBox = await iconInButton.boundingBox();

      if (buttonBox && iconBox) {
        console.log(`Button size: ${buttonBox.width}x${buttonBox.height}`);
        console.log(`Icon in button size: ${iconBox.width}x${iconBox.height}`);
      }
    }

    await page.screenshot({
      path: 'temp-ing/task-icons-8-sizing.png',
    });
  });
});
