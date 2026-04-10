/**
 * Dashboard Color Verification Test
 *
 * 실제 브라우저에서 색상을 확인하고 스크린샷을 찍습니다.
 */

import { test, expect } from '@playwright/test';
import * as path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'temp-ing', 'color-verification');

test.describe('Dashboard Color Verification', () => {
  test('시스템 상태 섹션 색상 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // 시스템 상태 섹션 찾기
    const systemStatusSection = page.locator('text=/시스템 상태|System Status/i').first();

    if ((await systemStatusSection.count()) === 0) {
      console.log('⚠️ 시스템 상태 섹션을 찾을 수 없습니다');
      return;
    }

    // 전체 페이지 스크린샷
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'dashboard-full.png'),
      fullPage: true,
    });

    // 시스템 상태 섹션만 스크린샷
    const section = systemStatusSection.locator('..').first();
    await section.screenshot({
      path: path.join(SCREENSHOT_DIR, 'system-status-section.png'),
    });

    // 각 AI의 텍스트 색상 확인
    const aiNames = ['Gemini', 'Codex', 'Ollama', 'Cursor Agent', 'Claude Code'];

    for (const aiName of aiNames) {
      const aiElement = page.locator(`text=/${aiName}/i`).first();

      if ((await aiElement.count()) > 0) {
        const color = await aiElement.evaluate((el) => {
          const style = window.getComputedStyle(el);
          return {
            color: style.color,
            backgroundColor: style.backgroundColor,
            text: el.textContent?.trim(),
          };
        });

        console.log(`${aiName}:`);
        console.log(`  텍스트: "${color.text}"`);
        console.log(`  색상: ${color.color}`);
        console.log(`  배경: ${color.backgroundColor}`);
        console.log(`  가독성: ${color.color !== color.backgroundColor ? '✅' : '❌'}`);

        // 가독성 확인
        expect(color.color).not.toBe(color.backgroundColor);
      } else {
        console.log(`⚠️ ${aiName} 요소를 찾을 수 없습니다`);
      }
    }

    // "Running" 텍스트 색상 확인
    const runningTexts = await page.locator('text=/Running/i').all();
    console.log(`\n"Running" 텍스트 개수: ${runningTexts.length}`);

    for (let i = 0; i < Math.min(runningTexts.length, 5); i++) {
      const color = await runningTexts[i].evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          color: style.color,
          backgroundColor: window.getComputedStyle(el.parentElement || el).backgroundColor,
        };
      });
      console.log(`Running #${i + 1}: 색상=${color.color}, 배경=${color.backgroundColor}`);
    }
  });
});
