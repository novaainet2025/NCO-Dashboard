/**
 * Debug Color Issue Test
 *
 * 실제로 어떤 클래스가 적용되고 있는지 확인합니다.
 */

import { test, expect } from '@playwright/test';

test.describe('Debug Color Issue', () => {
  test('실제 적용된 클래스 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Cursor Agent와 Claude Code 요소 찾기
    const cursorAgent = page.locator('text=/Cursor Agent/i').first();
    const claudeCode = page.locator('text=/Claude Code/i').first();

    if ((await cursorAgent.count()) > 0) {
      const classes = await cursorAgent.evaluate((el) => {
        return {
          className: el.className,
          computedColor: window.getComputedStyle(el).color,
          computedBg: window.getComputedStyle(el.parentElement || el).backgroundColor,
          allClasses: Array.from(el.classList),
        };
      });
      console.log('Cursor Agent:');
      console.log('  className:', classes.className);
      console.log('  allClasses:', classes.allClasses);
      console.log('  computedColor:', classes.computedColor);
      console.log('  computedBg:', classes.computedBg);
    }

    if ((await claudeCode.count()) > 0) {
      const classes = await claudeCode.evaluate((el) => {
        return {
          className: el.className,
          computedColor: window.getComputedStyle(el).color,
          computedBg: window.getComputedStyle(el.parentElement || el).backgroundColor,
          allClasses: Array.from(el.classList),
        };
      });
      console.log('Claude Code:');
      console.log('  className:', classes.className);
      console.log('  allClasses:', classes.allClasses);
      console.log('  computedColor:', classes.computedColor);
      console.log('  computedBg:', classes.computedBg);
    }

    // CSS 변수 확인
    const cssVars = await page.evaluate(() => {
      const root = document.documentElement;
      return {
        foreground: getComputedStyle(root).getPropertyValue('--foreground'),
        cardForeground: getComputedStyle(root).getPropertyValue('--card-foreground'),
        mutedForeground: getComputedStyle(root).getPropertyValue('--muted-foreground'),
        hasDarkClass: root.classList.contains('dark'),
      };
    });
    console.log('CSS Variables:');
    console.log('  --foreground:', cssVars.foreground);
    console.log('  --card-foreground:', cssVars.cardForeground);
    console.log('  --muted-foreground:', cssVars.mutedForeground);
    console.log('  hasDarkClass:', cssVars.hasDarkClass);
  });
});
