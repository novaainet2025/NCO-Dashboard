/**
 * Dashboard AI Providers Visual Check
 */
import { test } from '@playwright/test';

test('capture dashboard AI providers', async ({ page }) => {
  // 대시보드 페이지로 직접 이동
  await page.goto('http://localhost:6260/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  await page.screenshot({
    path: 'temp-ing/dashboard-ai-check-1-dashboard.png',
    fullPage: false
  });

  // 스크롤 다운
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(500);

  await page.screenshot({
    path: 'temp-ing/dashboard-ai-check-2-scrolled.png',
    fullPage: false
  });

  // AI 카드 영역 찾기
  const aiSection = page.locator('text=AI Workers').or(page.locator('text=Daemons')).first();
  if (await aiSection.isVisible({ timeout: 2000 }).catch(() => false)) {
    await aiSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'temp-ing/dashboard-ai-check-3-ai-section.png',
      fullPage: false
    });
  }

  // 페이지 전체 캡처
  await page.screenshot({
    path: 'temp-ing/dashboard-ai-check-4-full.png',
    fullPage: true
  });

  // AI 이름 검색
  const content = await page.content();
  console.log('=== Dashboard AI Check ===');

  const displayNames = [
    'Gemini', 'Gemini API', 'Gemini api', 'gemini-api',
    'Codex', 'OpenAI Codex',
    'Ollama', 'Ollama (Local)',
    'Claude', 'Claude Code', 'claude-code',
    'Copilot', 'GitHub Copilot',
    'Cursor', 'Cursor Agent', 'cursor-agent',
    'Aider', 'aider'
  ];

  for (const name of displayNames) {
    const found = content.includes(name);
    if (found) console.log(`✅ ${name}`);
  }
});
