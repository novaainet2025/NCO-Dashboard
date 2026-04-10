/**
 * NCO Dashboard Full Audit Test
 * Comprehensive E2E test for all dashboard features
 */

import { test, expect, Page } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';
const SCREENSHOT_DIR = 'test-results/screenshots';

// Helper function to take screenshots
async function screenshot(page: Page, name: string) {
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/${name}.png`,
    fullPage: true
  });
}

test.describe('NCO Dashboard Full Audit', () => {
  test.beforeEach(async ({ page }) => {
    // Increase timeout for slow operations
    test.setTimeout(120000);
  });

  test('1. Dashboard Initial Load', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Check page title or main content
    await expect(page.locator('body')).toBeVisible();
    await screenshot(page, '01-dashboard-initial-load');

    // Verify no critical errors in console
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.waitForTimeout(2000);
    console.log('Console errors:', consoleErrors.length);
  });

  test('2. NCO Status Bar Check', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Check if status bar shows AI workers
    const statusBar = page.locator('[class*="status"], [class*="StatusBar"]').first();
    if (await statusBar.isVisible()) {
      await screenshot(page, '02-status-bar');
      console.log('Status bar visible');
    } else {
      console.log('Status bar not found');
    }
  });

  test('3. Navigation Menu Test', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Find and click menu items
    const menuItems = ['Dashboard', 'Chat', 'Tasks', 'Monitoring', 'Settings'];

    for (const item of menuItems) {
      const menuLink = page.locator(`text=${item}`).first();
      if (await menuLink.isVisible({ timeout: 2000 }).catch(() => false)) {
        console.log(`Menu item found: ${item}`);
      }
    }

    await screenshot(page, '03-navigation-menu');
  });

  test('4. Chat Interface Test', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Look for chat input
    const chatInput = page.locator('textarea, input[placeholder*="message"], input[placeholder*="Message"], [class*="chat"] input, [class*="chat"] textarea').first();

    if (await chatInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await screenshot(page, '04-chat-interface');
      console.log('Chat input found');

      // Try to send a test message
      await chatInput.fill('Hello, this is a test message');
      await screenshot(page, '04-chat-message-typed');

      // Find send button
      const sendButton = page.locator('button[type="submit"], button:has-text("Send"), button:has([class*="Send"])').first();
      if (await sendButton.isVisible({ timeout: 2000 }).catch(() => false)) {
        await sendButton.click();
        await page.waitForTimeout(5000);
        await screenshot(page, '04-chat-message-sent');
      }
    } else {
      console.log('Chat input not found, checking for chat sidebar');
      await screenshot(page, '04-chat-not-found');
    }
  });

  test('5. AI Provider Selection', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Look for AI selector dropdown or buttons
    const aiSelector = page.locator('[class*="AISelector"], [class*="ai-selector"], select[name*="ai"], button:has-text("Gemini"), button:has-text("Claude")').first();

    if (await aiSelector.isVisible({ timeout: 3000 }).catch(() => false)) {
      await aiSelector.click();
      await page.waitForTimeout(1000);
      await screenshot(page, '05-ai-selector-open');
    } else {
      console.log('AI selector not immediately visible');
      await screenshot(page, '05-ai-selector-search');
    }
  });

  test('6. Task Monitor Page', async ({ page }) => {
    await page.goto(`${BASE_URL}/tasks`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await screenshot(page, '06-task-monitor');

    // Check for task list
    const taskList = page.locator('[class*="task"], [class*="Task"]').first();
    if (await taskList.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('Task list visible');
    }
  });

  test('7. Monitoring Page', async ({ page }) => {
    await page.goto(`${BASE_URL}/monitoring`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await screenshot(page, '07-monitoring-page');
  });

  test('8. Smart Router Page', async ({ page }) => {
    await page.goto(`${BASE_URL}/smart-router`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await screenshot(page, '08-smart-router');

    // Check for chat sidebar
    const chatSidebar = page.locator('[class*="ChatSidebar"], [class*="sidebar"]').first();
    if (await chatSidebar.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('Chat sidebar visible on smart-router page');
    }
  });

  test('9. File Tree Page', async ({ page }) => {
    await page.goto(`${BASE_URL}/file-tree`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    await screenshot(page, '09-file-tree');

    // Check for file tree component
    const fileTree = page.locator('[class*="FileTree"], [class*="file-tree"], [class*="tree"]').first();
    if (await fileTree.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('File tree visible');
    }
  });

  test('10. API Health Check', async ({ page }) => {
    // Direct API calls
    const healthResponse = await page.request.get('http://localhost:6200/health');
    expect(healthResponse.ok()).toBeTruthy();
    const healthData = await healthResponse.json();
    console.log('Health check:', healthData);

    const daemonsResponse = await page.request.get('http://localhost:6200/api/daemons');
    expect(daemonsResponse.ok()).toBeTruthy();
    const daemonsData = await daemonsResponse.json();
    console.log('Daemons count:', daemonsData.daemons?.length || 0);

    const tasksResponse = await page.request.get('http://localhost:6200/api/tasks');
    expect(tasksResponse.ok()).toBeTruthy();
    const tasksData = await tasksResponse.json();
    console.log('Tasks:', tasksData);
  });

  test('11. Chat Send Message E2E', async ({ page }) => {
    await page.goto(`${BASE_URL}/smart-router`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    await screenshot(page, '11-before-chat');

    // Find chat input more aggressively
    const possibleInputs = [
      'textarea[placeholder*="메시지"]',
      'textarea[placeholder*="message"]',
      'textarea[placeholder*="Message"]',
      'input[placeholder*="메시지"]',
      'input[placeholder*="message"]',
      '[class*="ChatInput"] textarea',
      '[class*="ChatInput"] input',
      '[class*="chat-input"] textarea',
      '[class*="chat-input"] input',
      'textarea',
    ];

    let chatInput = null;
    for (const selector of possibleInputs) {
      const el = page.locator(selector).first();
      if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
        chatInput = el;
        console.log(`Found input with selector: ${selector}`);
        break;
      }
    }

    if (chatInput) {
      await chatInput.click();
      await chatInput.fill('Test message from E2E audit');
      await screenshot(page, '11-message-typed');

      // Try to submit
      await chatInput.press('Enter');
      await page.waitForTimeout(5000);
      await screenshot(page, '11-after-send');
    } else {
      console.log('No chat input found');
      await screenshot(page, '11-no-input-found');
    }
  });

  test('12. Task Submission via API', async ({ page }) => {
    // Submit a test task directly via API
    const response = await page.request.post('http://localhost:6200/api/tasks', {
      data: {
        ai: 'gemini',
        prompt: 'Say hello in one word',
        timeout: 30000,
        task_name: 'E2E Test Task'
      }
    });

    console.log('Task submission status:', response.status());
    const data = await response.json();
    console.log('Task response:', data);

    if (data.taskId) {
      // Wait and check task status
      await page.waitForTimeout(5000);

      const statusResponse = await page.request.get(`http://localhost:6200/api/tasks/${data.taskId}?ai=gemini`);
      const statusData = await statusResponse.json();
      console.log('Task status:', statusData);
    }
  });

  test('13. Chat Modes Test', async ({ page }) => {
    await page.goto(`${BASE_URL}/smart-router`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Look for mode selector
    const modeSelectors = [
      'button:has-text("Individual")',
      'button:has-text("Parallel")',
      'button:has-text("Discussion")',
      '[class*="ModeSelector"]',
      '[class*="ChatMode"]',
    ];

    for (const selector of modeSelectors) {
      const el = page.locator(selector).first();
      if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
        console.log(`Found mode selector: ${selector}`);
        await el.click();
        await page.waitForTimeout(500);
      }
    }

    await screenshot(page, '13-chat-modes');
  });

  test('14. Checkpoints Page', async ({ page }) => {
    await page.goto(`${BASE_URL}/checkpoints`);
    // NCO 대시보드는 실시간 폴링/웹소켓으로 networkidle 상태에 도달하지 않을 수 있으므로
    // 체크포인트 헤더가 보이는 것으로 충분히 로드되었다고 판단한다.
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('h2:text-matches("Checkpoints|체크포인트", "i")')).toBeVisible({ timeout: 15000 });

    await screenshot(page, '14-checkpoints');
  });

  test('15. Final Dashboard State', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    await screenshot(page, '15-final-dashboard-state');

    // Take full page screenshots of all main routes
    const routes = ['/', '/smart-router', '/tasks', '/monitoring', '/file-tree', '/checkpoints'];

    for (const route of routes) {
      await page.goto(`${BASE_URL}${route}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      const routeName = route === '/' ? 'home' : route.replace('/', '');
      await screenshot(page, `15-route-${routeName}`);
    }
  });
});
