/**
 * Task Master 시각적 확인 테스트
 * 스크린샷을 촬영하여 결과를 시각적으로 확인합니다
 */

import { test, expect } from '@playwright/test';

test.describe('Task Master Visual Verification', () => {
  test('Dashboard with Task Results', async ({ page }) => {
    // 대시보드 페이지 로드
    await page.goto('http://localhost:6260/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 촬영
    await page.screenshot({
      path: 'temp-ing/task-master-01-dashboard.png',
      fullPage: true,
    });

    console.log('Screenshot 1: Dashboard captured');
  });

  test('Tasks Page', async ({ page }) => {
    // Tasks 페이지 로드
    await page.goto('http://localhost:6260/tasks');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 촬영
    await page.screenshot({
      path: 'temp-ing/task-master-02-tasks.png',
      fullPage: true,
    });

    console.log('Screenshot 2: Tasks page captured');
  });

  test('Task Master AI Page', async ({ page }) => {
    // Task Master AI 페이지 로드
    await page.goto('http://localhost:6260/task-master-ai');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 촬영
    await page.screenshot({
      path: 'temp-ing/task-master-03-ai.png',
      fullPage: true,
    });

    console.log('Screenshot 3: Task Master AI page captured');
  });

  test('Monitoring Page', async ({ page }) => {
    // 모니터링 페이지 로드
    await page.goto('http://localhost:6260/monitoring');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 촬영
    await page.screenshot({
      path: 'temp-ing/task-master-04-monitoring.png',
      fullPage: true,
    });

    console.log('Screenshot 4: Monitoring page captured');
  });
});
