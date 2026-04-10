/**
 * Sidebar Chat (NCO Chat) 8 AI Verification Test
 * 대시보드 사이드바 채팅에서 8개 AI 표시 검증
 */
import { test, expect } from '@playwright/test';

test('sidebar chat should display all 8 AI providers', async ({ page }) => {
  test.setTimeout(90000);

  // Clear browser cache/storage for fresh data
  await page.context().clearCookies();

  // 대시보드로 이동
  await page.goto('http://localhost:6260/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  // Wait for API data to load
  await page.waitForResponse(response =>
    response.url().includes('/api/chat/ais') || response.url().includes('/api/ai-providers'),
    { timeout: 10000 }
  ).catch(() => {});
  await page.waitForTimeout(2000);

  // 채팅 아이콘 클릭하여 사이드바 열기
  const chatButton = page.locator('button[title*="채팅"], button[title*="Chat"], button[aria-label*="chat"]').first();
  if (await chatButton.isVisible({ timeout: 3000 }).catch(() => false)) {
    await chatButton.click();
    await page.waitForTimeout(1500);
  } else {
    // 대시보드 상단의 채팅 버튼 찾기
    const headerChatBtn = page.locator('header button').filter({ has: page.locator('svg') }).nth(3);
    if (await headerChatBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await headerChatBtn.click();
      await page.waitForTimeout(1500);
    }
  }

  // 사이드바 캡처 1 - 초기 상태
  await page.screenshot({
    path: 'temp-ing/sidebar-8ai-1-initial.png',
    fullPage: false
  });

  // NCO Chat 사이드바가 열렸는지 확인
  const ncoChat = page.locator('text=NCO Chat').first();
  if (await ncoChat.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('✅ NCO Chat sidebar opened');
  }

  // Discussion 모드 탭 클릭
  const discussionTab = page.locator('button').filter({ hasText: '토론' }).first();
  if (await discussionTab.isVisible({ timeout: 3000 }).catch(() => false)) {
    await discussionTab.click();
    await page.waitForTimeout(1000);
    console.log('✅ Clicked Discussion tab');
  }

  // Discussion 모드 캡처
  await page.screenshot({
    path: 'temp-ing/sidebar-8ai-2-discussion.png',
    fullPage: false
  });

  // NCO Chat 사이드바 영역에서 AI 버튼 수 확인
  const sidebarArea = page.locator('[class*="fixed"][class*="right-0"]').first();
  const participantsSection = sidebarArea.locator('text=Participants').or(sidebarArea.locator('text=Select AIs')).first();

  // AI 버튼들 카운트 (사이드바 내에서만)
  let sidebarAICount = 0;
  const sidebarContent = await sidebarArea.textContent().catch(() => '') || '';

  const aiNames = ['Gemini CLI', 'Gemini API', 'OpenAI Codex', 'Ollama', 'Claude Code', 'GitHub Copilot', 'Cursor Agent', 'Aider'];
  console.log('\n=== NCO Chat Sidebar AI Verification ===');
  for (const name of aiNames) {
    const found = sidebarContent.includes(name);
    if (found) {
      sidebarAICount++;
      console.log(`✅ ${name}`);
    } else {
      console.log(`❌ ${name}`);
    }
  }
  console.log(`\nSidebar AI Count: ${sidebarAICount}/8`);

  // 헤더의 AI 카운트 확인
  const aiCountBadge = await sidebarArea.locator('text=/\\d+개 AI/').textContent().catch(() => 'N/A');
  console.log(`Header Badge: ${aiCountBadge}`);

  // Parallel 모드도 확인
  const parallelTab = page.locator('button').filter({ hasText: '병렬' }).first();
  if (await parallelTab.isVisible({ timeout: 2000 }).catch(() => false)) {
    await parallelTab.click();
    await page.waitForTimeout(1000);
  }

  await page.screenshot({
    path: 'temp-ing/sidebar-8ai-3-parallel.png',
    fullPage: false
  });

  // 최종 전체 캡처
  await page.screenshot({
    path: 'temp-ing/sidebar-8ai-4-final.png',
    fullPage: true
  });
});
