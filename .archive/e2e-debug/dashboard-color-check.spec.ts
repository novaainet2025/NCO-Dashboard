/**
 * Dashboard Color Check Test
 *
 * 대시보드의 색상 문제를 확인합니다:
 * - 흰색 배경에 흰색 글씨 문제
 * - 다크 모드 가독성 확인
 */

import { test, expect } from '@playwright/test';
import * as path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'temp-ing', 'color-check');

test.describe('Dashboard Color Check', () => {
  test('라이트 모드 색상 확인', async ({ page }) => {
    // 라이트 모드로 설정
    await page.addInitScript(() => {
      document.documentElement.classList.remove('dark');
    });

    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 저장
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'light-mode-dashboard.png'),
      fullPage: true,
    });

    // 텍스트 가독성 확인
    const textElements = await page
      .locator('text=/AI Availability|Rate Limit|Queue Status/i')
      .all();
    console.log(`Found ${textElements.length} text elements`);

    for (const elem of textElements) {
      const color = await elem.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          color: style.color,
          backgroundColor: style.backgroundColor,
        };
      });
      console.log(`Element color: ${color.color}, bg: ${color.backgroundColor}`);
    }
  });

  test('다크 모드 색상 확인', async ({ page }) => {
    // 다크 모드로 설정
    await page.addInitScript(() => {
      document.documentElement.classList.add('dark');
    });

    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 스크린샷 저장
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dark-mode-dashboard.png'),
      fullPage: true,
    });

    // 텍스트 가독성 확인
    const textElements = await page
      .locator('text=/AI Availability|Rate Limit|Queue Status/i')
      .all();
    console.log(`Found ${textElements.length} text elements in dark mode`);

    for (const elem of textElements) {
      const color = await elem.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          color: style.color,
          backgroundColor: style.backgroundColor,
        };
      });
      console.log(`Dark mode element color: ${color.color}, bg: ${color.backgroundColor}`);
    }
  });

  test('AIStatusPanel 색상 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // AIStatusPanel 찾기
    const aiStatusPanel = page.locator('text=/AI Availability Status/i').first();

    if ((await aiStatusPanel.count()) > 0) {
      // AIStatusPanel 섹션 스크린샷
      const panel = aiStatusPanel.locator('..').first();
      await panel.screenshot({
        path: path.join(SCREENSHOT_DIR, 'ai-status-panel.png'),
      });

      // 텍스트 색상 확인
      const texts = await panel.locator('text=/gemini|codex|claude/i').all();
      for (const text of texts) {
        const color = await text.evaluate((el) => window.getComputedStyle(el).color);
        const bg = await text.evaluate(
          (el) => window.getComputedStyle(el.parentElement || el).backgroundColor
        );
        console.log(`Text: ${await text.textContent()}, Color: ${color}, BG: ${bg}`);
      }
    }
  });
});
