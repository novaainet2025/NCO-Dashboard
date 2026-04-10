/**
 * Rate Limit 표시 확인 테스트
 *
 * 실제 브라우저에서 Rate limit이 제대로 표시되는지 확인합니다.
 */

import { test, expect } from '@playwright/test';
import * as path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'temp-ing', 'rate-limit-verification');

test.describe('Rate Limit 표시 확인', () => {
  test('시스템 상태 섹션에서 Rate Limit 확인', async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(5000);

    // 시스템 상태 섹션 찾기
    const systemStatusSection = page.locator('text=/시스템 상태|System Status/i').first();

    if ((await systemStatusSection.count()) === 0) {
      console.log('⚠️ 시스템 상태 섹션을 찾을 수 없습니다');
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'no-system-status.png'),
        fullPage: true,
      });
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

    // Claude Code 요소 찾기
    const claudeCodeElement = page.locator('text=/Claude Code/i').first();

    if ((await claudeCodeElement.count()) > 0) {
      // Claude Code 카드의 모든 정보 확인
      const claudeCard = claudeCodeElement.locator('..').first();

      const cardInfo = await claudeCard.evaluate((el) => {
        const text = el.textContent || '';
        const html = el.innerHTML;
        return {
          text,
          hasRateLimit:
            text.includes('LIMITED') || text.includes('제한') || text.includes('Rate Limit'),
          hasYellowBadge: html.includes('yellow') || html.includes('bg-yellow'),
          html: html.substring(0, 500),
        };
      });

      console.log('Claude Code 카드 정보:');
      console.log('  텍스트:', cardInfo.text.substring(0, 200));
      console.log('  Rate Limit 표시:', cardInfo.hasRateLimit ? '✅' : '❌');
      console.log('  노란색 배지:', cardInfo.hasYellowBadge ? '✅' : '❌');

      // Rate limit 관련 요소 찾기
      const rateLimitElements = await page.locator('text=/LIMITED|제한|Rate Limit/i').all();
      console.log(`\nRate Limit 관련 요소 개수: ${rateLimitElements.length}`);

      for (let i = 0; i < Math.min(rateLimitElements.length, 5); i++) {
        const text = await rateLimitElements[i].textContent();
        const color = await rateLimitElements[i].evaluate((el) => {
          const style = window.getComputedStyle(el);
          return {
            color: style.color,
            backgroundColor: style.backgroundColor,
          };
        });
        console.log(
          `  요소 #${i + 1}: "${text}" - 색상: ${color.color}, 배경: ${color.backgroundColor}`
        );
      }
    } else {
      console.log('⚠️ Claude Code 요소를 찾을 수 없습니다');
    }

    // API에서 실제 Rate Limit 상태 확인
    const apiStatus = await page.evaluate(async () => {
      try {
        const response = await fetch('/api/rate-limits/state');
        const data = await response.json();
        return data.state?.providers?.['claude-code'] || null;
      } catch (e) {
        return { error: String(e) };
      }
    });

    console.log('\nAPI Rate Limit 상태:');
    console.log(JSON.stringify(apiStatus, null, 2));
  });
});
