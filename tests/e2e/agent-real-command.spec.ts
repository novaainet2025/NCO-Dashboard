/**
 * Agent Real Command Test
 *
 * 실제 워크플로우 명령을 실행하고 단계별 진행 확인
 */

import { test, expect } from '@playwright/test';

test.describe('Agent Real Command', () => {
  test.setTimeout(60000); // Increase timeout

  test('execute workflow list command', async ({ page }) => {
    await page.goto('http://localhost:6260/n8n', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Enable Agent Mode
    await page.click('button:has-text("자연어 명령")');
    await page.waitForTimeout(300);
    await page.click('button:has-text("에이전트 모드")');
    await page.waitForTimeout(500);

    // Enter real command
    const agentInput = page.locator('input[placeholder*="자연어로 명령을 입력"]');
    await agentInput.fill('모든 워크플로우 목록 보여줘');
    await page.screenshot({ path: 'temp-ing/real-1-command.png', fullPage: true });

    // Click send
    await page.click('button:has(svg.lucide-send)');

    // Capture multiple states
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'temp-ing/real-2-executing.png', fullPage: true });

    await page.waitForTimeout(700);
    await page.screenshot({ path: 'temp-ing/real-3-progress.png', fullPage: true });

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/real-4-result.png', fullPage: true });

    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/real-5-final.png', fullPage: true });

    console.log('Real command test completed');
  });

  test('execute workflow activate command', async ({ page }) => {
    await page.goto('http://localhost:6260/n8n', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Enable Agent Mode
    await page.click('button:has-text("자연어 명령")');
    await page.waitForTimeout(300);
    await page.click('button:has-text("에이전트 모드")');
    await page.waitForTimeout(500);

    // Enter activate command
    const agentInput = page.locator('input[placeholder*="자연어로 명령을 입력"]');
    await agentInput.fill('test 워크플로우 실행해줘');
    await page.screenshot({ path: 'temp-ing/activate-1-command.png', fullPage: true });

    // Click send
    await page.click('button:has(svg.lucide-send)');

    // Capture states
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/activate-2-executing.png', fullPage: true });

    await page.waitForTimeout(1500);
    await page.screenshot({ path: 'temp-ing/activate-3-progress.png', fullPage: true });

    await page.waitForTimeout(3000);
    await page.screenshot({ path: 'temp-ing/activate-4-final.png', fullPage: true });

    console.log('Activate command test completed');
  });
});
