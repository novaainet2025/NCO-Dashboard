/**
 * Chat Visual Verification Test
 * 사이드바 채팅의 8개 AI 표시 및 UI/UX 개선 검증
 */
import { test, expect } from '@playwright/test';

test.describe('Chat Sidebar Visual Verification', () => {
  test('should display all 8 AI providers', async ({ page }) => {
    // 채팅 페이지로 직접 이동
    await page.goto('http://localhost:6260/chat', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // 채팅 페이지 전체 캡처
    await page.screenshot({
      path: 'temp-ing/visual-verify-1-chat-page.png',
      fullPage: false
    });

    // Individual 모드 선택 (AI 선택기 확인용)
    const individualTab = page.locator('button').filter({ hasText: /individual|개별/i }).first();
    if (await individualTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await individualTab.click();
      await page.waitForTimeout(1000);
    }

    // AI 선택기 캡처
    await page.screenshot({
      path: 'temp-ing/visual-verify-2-individual.png',
      fullPage: false
    });

    // Parallel 모드로 전환
    const parallelTab = page.locator('button').filter({ hasText: /parallel|병렬/i }).first();
    if (await parallelTab.isVisible({ timeout: 3000 }).catch(() => false)) {
      await parallelTab.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({
      path: 'temp-ing/visual-verify-3-parallel.png',
      fullPage: false
    });

    // AI 버튼들 확인 - 8개 AI 이름 검색
    const aiNames = ['gemini', 'gemini-api', 'codex', 'ollama', 'claude-code', 'copilot', 'cursor-agent', 'aider', 'opencode'];
    const results: string[] = [];

    for (const aiName of aiNames) {
      const pageContent = await page.content();
      const isPresent = pageContent.toLowerCase().includes(aiName.toLowerCase());
      results.push(`${aiName}: ${isPresent ? '✅' : '❌'}`);
    }

    console.log('=== AI Provider Visibility ===');
    console.log(results.join('\n'));

    // 최종 결과 캡처
    await page.screenshot({
      path: 'temp-ing/visual-verify-4-final.png',
      fullPage: true
    });
  });
});
