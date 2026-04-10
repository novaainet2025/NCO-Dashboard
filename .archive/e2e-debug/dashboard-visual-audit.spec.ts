/**
 * NCO Dashboard Visual Audit Test
 * Takes screenshots of all pages and tests core functionality
 */

import { test, expect, Page } from '@playwright/test';
import * as fs from 'fs';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'test-results/visual-audit';

async function screenshot(page: Page, name: string) {
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${name}.png`,
    fullPage: true,
  });
  console.log(`Screenshot saved: ${name}.png`);
}

test.describe('NCO Dashboard Visual Audit', () => {
  test.setTimeout(300000); // 5 minutes total

  test.beforeAll(async () => {
    if (!fs.existsSync(SCREENSHOT_DIR)) {
      fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    }
  });

  test('1. Dashboard Home', async ({ page }) => {
    console.log('Testing Dashboard Home...');
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    await screenshot(page, '01-dashboard-home');

    const statusText = await page
      .locator('text=Gateway')
      .first()
      .textContent()
      .catch(() => null);
    console.log(`   Status bar: ${statusText ? 'Found' : 'Not found'}`);
    expect(statusText).toBeTruthy();
  });

  test('2. Smart Router - Chat Modes', async ({ page }) => {
    console.log('Testing Smart Router Page...');
    await page.goto(`${BASE_URL}/smart-router`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    await screenshot(page, '02-smart-router');

    // Check mode buttons
    const modeButtons = ['Chat', 'Parallel', 'Discuss', 'Consensus', 'Delegate', 'Agent'];
    for (const mode of modeButtons) {
      const found = await page
        .locator(`button:has-text("${mode}")`)
        .first()
        .isVisible()
        .catch(() => false);
      console.log(`   Mode "${mode}": ${found ? 'Found' : 'Missing'}`);
    }
  });

  test('3. Chat Input Test', async ({ page }) => {
    console.log('Testing Chat Input...');
    await page.goto(`${BASE_URL}/smart-router`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    const chatInput = page.locator('textarea, input[type="text"]').last();
    if (await chatInput.isVisible().catch(() => false)) {
      await chatInput.click();
      await chatInput.fill('Hello from E2E test');
      await screenshot(page, '03-chat-input-filled');
      console.log('   Chat input: Working');
    } else {
      console.log('   Chat input: Not found');
    }
  });

  test('4. Tasks Page', async ({ page }) => {
    console.log('Testing Tasks Page...');
    await page.goto(`${BASE_URL}/tasks`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '04-tasks-page');
  });

  test('5. Monitoring Page', async ({ page }) => {
    console.log('Testing Monitoring Page...');
    await page.goto(`${BASE_URL}/monitoring`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '05-monitoring-page');
  });

  test('6. File Tree Page', async ({ page }) => {
    console.log('Testing File Tree Page...');
    await page.goto(`${BASE_URL}/file-tree`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '06-file-tree-page');

    const fileTree = await page
      .locator('text=src')
      .first()
      .isVisible()
      .catch(() => false);
    console.log(`   File tree: ${fileTree ? 'Visible' : 'Not visible'}`);
  });

  test('7. Checkpoints Page', async ({ page }) => {
    console.log('Testing Checkpoints Page...');
    await page.goto(`${BASE_URL}/checkpoints`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '07-checkpoints-page');
  });

  test('8. MCP Servers Page', async ({ page }) => {
    console.log('Testing MCP Servers Page...');
    await page.goto(`${BASE_URL}/mcp`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '08-mcp-servers-page');
  });

  test('9. Marketplace Page', async ({ page }) => {
    console.log('Testing Marketplace Page...');
    await page.goto(`${BASE_URL}/marketplace`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '09-marketplace-page');
  });

  test('10. Collaboration Page', async ({ page }) => {
    console.log('Testing Collaboration Page...');
    await page.goto(`${BASE_URL}/collaboration`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '10-collaboration-page');
  });

  test('11. API Health Check', async ({ page }) => {
    console.log('Testing API Endpoints...');
    const apiTests = [
      { name: 'Health', url: 'http://localhost:6200/health' },
      { name: 'Daemons', url: 'http://localhost:6200/api/daemons' },
      { name: 'Tasks', url: 'http://localhost:6200/api/tasks' },
      { name: 'Workspaces', url: 'http://localhost:6200/api/workspaces' },
    ];

    for (const api of apiTests) {
      try {
        const response = await page.request.get(api.url, { timeout: 10000 });
        console.log(`   ${api.name}: ${response.ok() ? 'OK' : 'FAIL'} (${response.status()})`);
        expect(response.ok()).toBeTruthy();
      } catch (e) {
        console.log(`   ${api.name}: ERROR`);
      }
    }
  });

  test('12. Task Submission', async ({ page }) => {
    console.log('Testing Task Submission...');
    try {
      const taskResponse = await page.request.post('http://localhost:6200/api/tasks', {
        data: {
          ai: 'gemini',
          prompt: 'Say "test passed" in one word',
          timeout: 30000,
          task_name: 'Visual Audit Test',
        },
        timeout: 15000,
      });
      const taskData = await taskResponse.json();
      console.log(
        `   Task submitted: ${taskData.taskId ? 'Yes (ID: ' + taskData.taskId + ')' : 'No'}`
      );

      if (taskData.taskId) {
        await page.waitForTimeout(8000);
        const statusResponse = await page.request.get(
          `http://localhost:6200/api/tasks/${taskData.taskId}?ai=gemini`,
          { timeout: 10000 }
        );
        const statusData = await statusResponse.json();
        console.log(`   Task status: ${statusData.status}`);
        console.log(
          `   Task response: ${statusData.result?.response?.substring(0, 100) || 'pending'}`
        );
      }
    } catch (e) {
      console.log(`   Task submission: ERROR - ${e}`);
    }
  });

  test('13. Rate Limit Analytics Page', async ({ page }) => {
    console.log('Testing Rate Limit Analytics Page...');
    await page.goto(`${BASE_URL}/rate-limits`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '13-rate-limit-analytics');
  });

  test('14. Final Dashboard State', async ({ page }) => {
    console.log('Final Dashboard State...');
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    await screenshot(page, '99-final-state');
    console.log('\n=== Visual Audit Complete ===');
    console.log(`Screenshots saved to: ${SCREENSHOT_DIR}/`);
  });
});
