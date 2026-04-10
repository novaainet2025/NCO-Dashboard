/**
 * Agent Command Execution Test
 *
 * 에이전트 모드에서 명령을 실행하고 결과를 시각적으로 확인
 */

import { test, expect } from '@playwright/test';

test.describe('Agent Command Execution', () => {
  test('execute agent command and capture results', async ({ page }) => {
    // Navigate to n8n control page
    await page.goto('http://localhost:6260/n8n', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    // 1. Go to Commands tab
    await page.click('button:has-text("자연어 명령")');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/exec-1-commands-tab.png', fullPage: true });

    // 2. Enable Agent Mode
    await page.click('button:has-text("에이전트 모드")');
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/exec-2-agent-mode.png', fullPage: true });

    // 3. Enter the command
    const agentInput = page.locator('input[placeholder*="자연어로 명령을 입력"]');
    await expect(agentInput).toBeVisible();

    const testCommand = '에이전트가 명령을 분석하고 단계별로 실행합니다. 에러 발생 시 스마트하게 해결합니다.';
    await agentInput.fill(testCommand);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/exec-3-command-entered.png', fullPage: true });

    // 4. Click send button
    const sendButton = page.locator('button:has(svg.lucide-send), button:has(svg.lucide-loader-2)').first();
    await sendButton.click();

    // 5. Wait and capture multiple states
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/exec-4-after-click-500ms.png', fullPage: true });

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/exec-5-after-click-1500ms.png', fullPage: true });

    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'temp-ing/exec-6-after-click-3000ms.png', fullPage: true });

    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/exec-7-final-state.png', fullPage: true });

    // 6. Log any visible text
    const pageContent = await page.textContent('body');
    console.log('=== Page contains ===');
    if (pageContent?.includes('분석')) console.log('- 분석 text found');
    if (pageContent?.includes('계획')) console.log('- 계획 text found');
    if (pageContent?.includes('실행')) console.log('- 실행 text found');
    if (pageContent?.includes('완료')) console.log('- 완료 text found');
    if (pageContent?.includes('실패')) console.log('- 실패 text found');
    if (pageContent?.includes('에러')) console.log('- 에러 text found');
    if (pageContent?.includes('대기')) console.log('- 대기 text found');

    console.log('Test completed - check screenshots in temp-ing/exec-*.png');
  });
});
