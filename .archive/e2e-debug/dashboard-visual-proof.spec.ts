/**
 * Dashboard Visual Proof Test
 *
 * 재빌드 후 시각적 증명을 위한 스크린샷 테스트
 */

import { test, expect } from '@playwright/test';
import * as path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'temp-ing', 'visual-proof');

test.describe('Dashboard Visual Proof', () => {
  test.beforeEach(async ({ page }) => {
    // 다크 모드로 설정
    await page.addInitScript(() => {
      document.documentElement.classList.add('dark');
    });
  });

  test('대시보드 전체 스크린샷 (다크 모드)', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000); // 모든 데이터 로드 대기

    // 전체 페이지 스크린샷
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-full-dark.png'),
      fullPage: true,
    });

    console.log('✅ 대시보드 전체 스크린샷 저장 완료');
  });

  test('AIStatusPanel 스크린샷 (다크 모드)', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // AIStatusPanel 찾기
    const aiStatusSection = page.locator('text=/AI Availability Status/i').first();

    if ((await aiStatusSection.count()) > 0) {
      const panel = aiStatusSection.locator('..').first();
      await panel.screenshot({
        path: path.join(SCREENSHOT_DIR, 'ai-status-panel-dark.png'),
      });
      console.log('✅ AIStatusPanel 스크린샷 저장 완료');
    }
  });

  test('HealthDashboard 스크린샷 (다크 모드)', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // HealthDashboard 찾기
    const healthSection = page.locator('text=/Health Monitoring/i').first();

    if ((await healthSection.count()) > 0) {
      const panel = healthSection.locator('..').first();
      await panel.screenshot({
        path: path.join(SCREENSHOT_DIR, 'health-dashboard-dark.png'),
      });
      console.log('✅ HealthDashboard 스크린샷 저장 완료');
    }
  });

  test('라이트 모드 대시보드 스크린샷', async ({ page }) => {
    // 라이트 모드로 설정
    await page.addInitScript(() => {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    });

    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-full-light.png'),
      fullPage: true,
    });

    console.log('✅ 라이트 모드 대시보드 스크린샷 저장 완료');
  });

  test('텍스트 가독성 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 주요 텍스트 요소들의 색상 확인
    const textElements = [
      'AI Availability Status',
      'Rate Limit',
      'Queue Status',
      'Health Monitoring',
    ];

    for (const text of textElements) {
      const element = page.locator(`text=/${text}/i`).first();
      if ((await element.count()) > 0) {
        const color = await element.evaluate((el) => {
          const style = window.getComputedStyle(el);
          return {
            color: style.color,
            backgroundColor: style.backgroundColor,
            text: el.textContent?.substring(0, 50),
          };
        });
        console.log(
          `텍스트: "${color.text}", 색상: ${color.color}, 배경: ${color.backgroundColor}`
        );

        // 가독성 확인: 색상과 배경색이 다르면 통과
        expect(color.color).not.toBe(color.backgroundColor);
      }
    }
  });
});
