/**
 * Rate Limit Display Test
 * 
 * Claude Code rate limit 표시가 제대로 되는지 확인합니다.
 */

import { test, expect } from '@playwright/test';

test.describe('Rate Limit Display', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
    await page.waitForLoadState('networkidle');
  });

  test('Claude Code rate limit 표시 확인', async ({ page }) => {
    // Rate limit 이벤트 생성 (테스트용)
    await page.evaluate(async () => {
      await fetch('/api/rate-limits/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'claude-code',
          cooldownMs: 300000, // 5분
          errorMessage: 'Rate limit exceeded',
          source: 'test',
        }),
      });
    });

    // 상태 동기화 대기
    await page.waitForTimeout(2000);

    // Rate limit 상태 확인
    const rateLimitState = await page.evaluate(async () => {
      const res = await fetch('/api/rate-limits/state');
      return res.json();
    });

    console.log('Rate limit state:', JSON.stringify(rateLimitState, null, 2));

    // Claude Code가 rate limited인지 확인
    const claudeCodeState = rateLimitState.state?.providers?.['claude-code'];
    console.log('Claude Code state:', claudeCodeState);

    // 대시보드에서 Claude Code rate limit 표시 확인
    const claudeCodeElement = page.locator('text=/claude.*code/i').or(
      page.locator('[data-testid*="claude"]')
    ).first();

    if (await claudeCodeElement.count() > 0) {
      // Rate limit 배지나 표시 확인
      const rateLimitBadge = page.locator('text=/rate.*limit/i').or(
        page.locator('text=/limited/i')
      ).first();

      const hasRateLimitBadge = await rateLimitBadge.count() > 0;
      console.log('Rate limit badge found:', hasRateLimitBadge);

      // 스크린샷 저장
      await page.screenshot({
        path: 'temp-ing/rate-limit-claude-display.png',
        fullPage: true,
      });
    }

    // Chat 페이지에서 확인
    await page.goto('/chat');
    await page.waitForLoadState('networkidle');

    // AI 선택 드롭다운에서 Claude Code 확인
    const aiSelector = page.locator('select').or(
      page.locator('[role="combobox"]')
    ).first();

    if (await aiSelector.count() > 0) {
      const options = await aiSelector.locator('option').all();
      for (const option of options) {
        const text = await option.textContent();
        if (text?.toLowerCase().includes('claude')) {
          const isDisabled = await option.getAttribute('disabled');
          console.log(`Claude option: ${text}, disabled: ${isDisabled}`);
        }
      }
    }

    // 스크린샷 저장
    await page.screenshot({
      path: 'temp-ing/rate-limit-chat-page.png',
      fullPage: true,
    });
  });

  test('Rate limit API 응답 확인', async ({ page }) => {
    // /api/rate-limits/state 확인
    const stateResponse = await page.evaluate(async () => {
      const res = await fetch('/api/rate-limits/state');
      return res.json();
    });

    expect(stateResponse.success).toBe(true);
    expect(stateResponse.state).toBeDefined();
    expect(stateResponse.state.providers).toBeDefined();

    console.log('Rate limit state providers:', Object.keys(stateResponse.state.providers));

    // /api/chat/ais 확인
    const aisResponse = await page.evaluate(async () => {
      const res = await fetch('/api/chat/ais');
      return res.json();
    });

    expect(aisResponse.ais).toBeDefined();
    
    const claudeCodeAI = aisResponse.ais?.find((ai: any) => ai.id === 'claude-code');
    console.log('Claude Code AI:', claudeCodeAI);

    if (claudeCodeAI) {
      console.log('isRateLimited:', claudeCodeAI.isRateLimited);
      console.log('rateLimitInfo:', claudeCodeAI.rateLimitInfo);
    }
  });
});
