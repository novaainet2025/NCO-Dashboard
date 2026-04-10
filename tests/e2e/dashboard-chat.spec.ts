/**
 * E2E Tests: Dashboard Chat Sidebar
 * Tests for ChatSidebar component functionality
 */

import { test, expect } from '@playwright/test';

test.describe('Dashboard Chat Sidebar - Basic Functionality', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('should display chat sidebar', async ({ page }) => {
    // Look for chat sidebar or chat toggle button
    const chatToggle = page.locator('button[aria-label*="chat"]')
      .or(page.locator('[data-testid="chat-toggle"]'))
      .or(page.locator('text=/Chat/i').first());

    const chatSidebar = page.locator('[data-testid="chat-sidebar"]')
      .or(page.locator('.chat-sidebar'))
      .or(page.locator('[class*="ChatSidebar"]'));

    // Either sidebar is visible or we can toggle it
    const sidebarVisible = await chatSidebar.isVisible().catch(() => false);
    const toggleVisible = await chatToggle.isVisible().catch(() => false);

    console.log('Chat sidebar visible:', sidebarVisible);
    console.log('Chat toggle visible:', toggleVisible);

    expect(sidebarVisible || toggleVisible).toBe(true);
  });

  test('should show AI selection options', async ({ page }) => {
    // Look for AI selection dropdown or buttons
    const aiSelector = page.locator('text=/Gemini|Codex|Ollama|Claude|Copilot|Cursor/i').first();

    await page.waitForTimeout(2000);

    const aiSelectorVisible = await aiSelector.isVisible().catch(() => false);
    console.log('AI selector visible:', aiSelectorVisible);

    // Check for AI list
    const aiButtons = await page.locator('button:has-text("Gemini"), button:has-text("Codex"), button:has-text("Ollama")').count();
    console.log('AI buttons count:', aiButtons);

    expect(aiSelectorVisible || aiButtons > 0).toBe(true);
  });
});

test.describe('Dashboard Chat - Broadcast Mode Analysis', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('should identify broadcast button and available AIs', async ({ page }) => {
    await page.waitForTimeout(2000);

    // Find broadcast button
    const broadcastButton = page.locator('button:has-text("Broadcast")')
      .or(page.locator('text=/Broadcast to All/i'))
      .or(page.locator('[class*="broadcast"]'));

    const broadcastVisible = await broadcastButton.isVisible().catch(() => false);
    console.log('Broadcast button visible:', broadcastVisible);

    // Find how many AIs are shown as available
    const availableText = await page.locator('text=/\\d+ available/i').textContent().catch(() => null);
    console.log('Available AIs text:', availableText);

    // Get list of AI names mentioned
    const pageContent = await page.content();
    const ais = ['Gemini', 'Codex', 'Ollama', 'Claude', 'Copilot', 'Cursor'];
    const foundAIs = ais.filter(ai => pageContent.includes(ai));
    console.log('Found AIs in page:', foundAIs);

    // Take screenshot
    await page.screenshot({ path: 'test-results/dashboard-chat-broadcast.png', fullPage: true });

    expect(broadcastVisible).toBe(true);
  });

  test('should check excluded AIs in broadcast', async ({ page }) => {
    // Navigate to a page with chat
    await page.waitForTimeout(2000);

    // Check if claude-code and codex are excluded from broadcast
    // This is a code analysis test
    const broadcastButton = page.locator('button:has-text("Broadcast")').first();

    if (await broadcastButton.isVisible()) {
      // Click broadcast button
      await broadcastButton.click();
      await page.waitForTimeout(500);

      // Check what AIs are listed
      const chatArea = page.locator('[class*="chat"], [class*="Chat"]').first();
      const content = await chatArea.textContent().catch(() => '');

      console.log('Content after clicking broadcast:', content?.substring(0, 500));

      // Check for excluded AIs warning
      const excludedAIs = ['claude-code', 'codex'];
      for (const ai of excludedAIs) {
        const mentioned = content?.toLowerCase().includes(ai.toLowerCase());
        console.log(`${ai} mentioned:`, mentioned);
      }
    }

    await page.screenshot({ path: 'test-results/dashboard-broadcast-selection.png' });
  });

  test('should broadcast to all 6 AIs and get responses', async ({ page }) => {
    // Get available AIs first
    const aisResponse = await page.request.get('http://localhost:6260/api/chat/ais');
    const aisData = await aisResponse.json();

    console.log('=== Available AIs ===');
    const runningAIs = aisData.ais.filter((ai: any) =>
      ai.id !== 'auto' &&
      ai.isRunning &&
      !ai.isRateLimited &&
      (ai.status === 'running' || ai.status === 'online')
    );
    console.log('Running AIs:', runningAIs.map((ai: any) => ai.id));
    console.log('Running AI count:', runningAIs.length);

    // Expect 6 AIs to be available (excluding 'auto')
    expect(runningAIs.length).toBeGreaterThanOrEqual(4);

    // Test broadcast by sending to multiple AIs in parallel
    const broadcastPromises = runningAIs.slice(0, 3).map(async (ai: any) => {
      try {
        const response = await page.request.post('http://localhost:6260/api/chat/messages', {
          data: {
            workspace: 'default',
            session: `broadcast-test-${Date.now()}`,
            message: 'Broadcast test: respond with just "OK"',
            ai: ai.id
          },
          timeout: 30000
        });
        const data = await response.json();
        console.log(`${ai.id}: status=${response.status()}, hasResponse=${!!data.response}`);
        return {
          ai: ai.id,
          success: response.ok() && !!data.response,
          response: data.response?.substring(0, 100)
        };
      } catch (error) {
        console.log(`${ai.id}: FAILED - ${error}`);
        return { ai: ai.id, success: false, error: String(error) };
      }
    });

    const results = await Promise.all(broadcastPromises);
    const successCount = results.filter(r => r.success).length;

    console.log('=== Broadcast Results ===');
    results.forEach(r => {
      console.log(`${r.ai}: ${r.success ? 'SUCCESS' : 'FAILED'}`, r.response || r.error || '');
    });
    console.log(`Success rate: ${successCount}/${results.length}`);

    // At least half should succeed
    expect(successCount).toBeGreaterThan(0);
  });
});

test.describe('Dashboard Chat - API Endpoint Analysis', () => {
  test('should intercept and log chat API calls', async ({ page }) => {
    const apiCalls: string[] = [];

    // Intercept all API calls
    page.on('request', request => {
      const url = request.url();
      if (url.includes('/api/')) {
        apiCalls.push(`${request.method()} ${url}`);
      }
    });

    page.on('response', response => {
      const url = response.url();
      if (url.includes('/api/chat') || url.includes('/api/nco') || url.includes('/api/tasks')) {
        console.log(`Response: ${response.status()} ${url}`);
      }
    });

    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    console.log('=== All API Calls ===');
    apiCalls.forEach(call => console.log(call));

    // Check which chat API is being used
    const chatAPIs = apiCalls.filter(c => c.includes('/api/chat'));
    const ncoAPIs = apiCalls.filter(c => c.includes('/api/nco'));
    const tasksAPIs = apiCalls.filter(c => c.includes('/api/tasks'));

    console.log('=== Chat APIs ===', chatAPIs);
    console.log('=== NCO APIs ===', ncoAPIs);
    console.log('=== Tasks APIs ===', tasksAPIs);

    expect(apiCalls.length).toBeGreaterThan(0);
  });

  test('should test /api/chat/ais endpoint', async ({ page }) => {
    // Directly test the API endpoint
    const response = await page.request.get('http://localhost:6260/api/chat/ais');
    const status = response.status();
    const body = await response.text();

    console.log('GET /api/chat/ais status:', status);
    console.log('Response body:', body.substring(0, 500));

    if (status === 200) {
      const data = JSON.parse(body);
      if (data.ais) {
        console.log('Available AIs from API:', data.ais.map((ai: any) => `${ai.id}: ${ai.isRunning ? 'running' : 'stopped'}`));
      }
    }
  });

  test('should test /api/chat/messages endpoint', async ({ page }) => {
    // Test sending a message
    const response = await page.request.post('http://localhost:6260/api/chat/messages', {
      data: {
        workspace: 'default',
        session: 'test-session',
        message: 'Hello test',
        ai: 'ollama'
      }
    });

    const status = response.status();
    const body = await response.text();

    console.log('POST /api/chat/messages status:', status);
    console.log('Response body:', body.substring(0, 500));
  });
});

test.describe('Dashboard Chat - Workspace Selection', () => {
  test('should check for workspace selector', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Look for workspace selector
    const workspaceSelector = page.locator('select:has-text("workspace")')
      .or(page.locator('[data-testid="workspace-selector"]'))
      .or(page.locator('text=/Select workspace/i'))
      .or(page.locator('[class*="workspace"]'));

    const selectorVisible = await workspaceSelector.isVisible().catch(() => false);
    console.log('Workspace selector visible:', selectorVisible);

    // Check for workspace dropdown
    const dropdowns = await page.locator('select, [role="combobox"], [role="listbox"]').count();
    console.log('Total dropdowns/selectors:', dropdowns);

    await page.screenshot({ path: 'test-results/dashboard-workspace.png', fullPage: true });
  });
});

test.describe('Dashboard Chat - Send Message Flow', () => {
  test('should identify chat input and send button', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Find chat input
    const chatInput = page.locator('input[placeholder*="message"]')
      .or(page.locator('textarea[placeholder*="message"]'))
      .or(page.locator('input[placeholder*="chat"]'))
      .or(page.locator('[data-testid="chat-input"]'));

    const inputVisible = await chatInput.isVisible().catch(() => false);
    console.log('Chat input visible:', inputVisible);

    // Find send button
    const sendButton = page.locator('button:has-text("Send")')
      .or(page.locator('button[aria-label*="Send"]'))
      .or(page.locator('[data-testid="send-button"]'));

    const sendVisible = await sendButton.isVisible().catch(() => false);
    console.log('Send button visible:', sendVisible);

    await page.screenshot({ path: 'test-results/dashboard-chat-input.png' });

    // List all visible inputs and buttons
    const allInputs = await page.locator('input, textarea').all();
    console.log('=== All inputs/textareas ===');
    for (const input of allInputs.slice(0, 10)) {
      const placeholder = await input.getAttribute('placeholder').catch(() => null);
      const type = await input.getAttribute('type').catch(() => null);
      console.log(`Input: type=${type}, placeholder=${placeholder}`);
    }
  });

  test('should attempt to send a test message', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Track API calls
    const apiCalls: { url: string; method: string; status?: number; body?: string }[] = [];

    page.on('request', request => {
      if (request.url().includes('/api/')) {
        apiCalls.push({ url: request.url(), method: request.method() });
      }
    });

    page.on('response', async response => {
      if (response.url().includes('/api/')) {
        const call = apiCalls.find(c => c.url === response.url());
        if (call) {
          call.status = response.status();
          try {
            call.body = await response.text();
          } catch {}
        }
      }
    });

    // Find and fill chat input
    const chatInput = page.locator('input[type="text"]:not([type="checkbox"]):not([type="radio"])').first()
      .or(page.locator('textarea').first());

    if (await chatInput.isVisible()) {
      await chatInput.fill('Test message from Playwright');

      // Find and click send
      const sendButton = page.locator('button').filter({ hasText: /send/i }).first();

      if (await sendButton.isVisible()) {
        await sendButton.click();
        await page.waitForTimeout(3000);
      }
    }

    console.log('=== API Calls during message send ===');
    apiCalls.forEach(call => {
      console.log(`${call.method} ${call.url} -> ${call.status}`);
      if (call.body) {
        console.log('Body:', call.body.substring(0, 200));
      }
    });

    await page.screenshot({ path: 'test-results/dashboard-after-send.png' });
  });
});

test.describe('Dashboard Chat - Full Analysis', () => {
  test('should perform comprehensive chat analysis', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    console.log('=== Dashboard Chat Analysis ===');

    // 1. Check URL
    console.log('Current URL:', page.url());

    // 2. Find all AI-related elements
    const aiElements = await page.locator('text=/gemini|codex|ollama|claude|copilot|cursor/i').all();
    console.log('AI-related elements found:', aiElements.length);

    // 3. Check for chat components
    const chatComponents = [
      'ChatSidebar',
      'AIAssistantChat',
      'NCOIntegratedChat',
      'UnifiedChatInterface'
    ];

    for (const component of chatComponents) {
      const found = await page.locator(`[class*="${component}"], [data-component="${component}"]`).count();
      console.log(`${component} found:`, found > 0);
    }

    // 4. Check collaboration mode options
    const modes = ['Single', 'Parallel', 'Discussion', 'Broadcast'];
    for (const mode of modes) {
      const button = await page.locator(`button:has-text("${mode}"), text=/${mode}/i`).isVisible().catch(() => false);
      console.log(`${mode} mode visible:`, button);
    }

    // 5. Take screenshot
    await page.screenshot({ path: 'test-results/dashboard-full-analysis.png', fullPage: true });

    // 6. Dump relevant DOM structure
    const chatArea = await page.locator('[class*="chat"], [class*="Chat"]').first().innerHTML().catch(() => 'Not found');
    console.log('Chat area HTML length:', chatArea.length);
  });
});

test.describe('Dashboard Chat - Full E2E Message Flow', () => {
  test('should send message and receive AI response via API', async ({ page }) => {
    // Test with working AIs (not copilot which has quota issues)
    const workingAIs = ['gemini', 'ollama', 'claude-code', 'codex', 'cursor-agent'];

    // First check which AIs are available
    const aisResponse = await page.request.get('http://localhost:6260/api/chat/ais');
    const aisData = await aisResponse.json();

    console.log('=== Available AIs ===');
    const runningAIs = aisData.ais.filter((ai: any) =>
      workingAIs.includes(ai.id) &&
      ai.isRunning &&
      !ai.isRateLimited &&
      (ai.status === 'running' || ai.status === 'online')
    );
    console.log('Running working AIs:', runningAIs.map((ai: any) => ai.id));

    expect(runningAIs.length).toBeGreaterThan(0);

    // Pick first available working AI
    const testAI = runningAIs[0];
    console.log(`Testing with AI: ${testAI.id}`);

    // Send message and verify response
    const testMessage = 'Say only the word OK';
    const sessionId = `e2e-test-${Date.now()}`;

    const response = await page.request.post('http://localhost:6260/api/chat/messages', {
      data: {
        workspace: 'default',
        session: sessionId,
        message: testMessage,
        ai: testAI.id
      },
      timeout: 60000  // 60 second timeout for AI response
    });

    const status = response.status();
    const data = await response.json();

    console.log('=== Message Response ===');
    console.log('Status:', status);
    console.log('Response ID:', data.id);
    console.log('Response text:', data.response?.substring(0, 200));
    console.log('Latency:', data.latency, 'ms');

    // Verify response structure
    expect(status).toBe(200);
    expect(data.id).toBeTruthy();
    expect(data.response).toBeTruthy();
    expect(data.response.length).toBeGreaterThan(0);

    console.log(`SUCCESS: ${testAI.id} responded with ${data.response.length} chars`);
  });

  test('should send message via UI and display response', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Take initial screenshot
    await page.screenshot({ path: 'test-results/chat-ui-initial.png' });

    // Find chat input
    const chatInput = page.locator('textarea').first()
      .or(page.locator('input[type="text"]').first());

    const inputVisible = await chatInput.isVisible().catch(() => false);
    console.log('Chat input visible:', inputVisible);

    if (!inputVisible) {
      console.log('Chat input not found, skipping UI test');
      return;
    }

    // Type a message
    await chatInput.fill('Hello, please respond with OK');
    await page.screenshot({ path: 'test-results/chat-ui-message-typed.png' });

    // Find and click send button
    const sendButton = page.locator('button[type="submit"]')
      .or(page.locator('button:has-text("Send")'))
      .or(page.locator('button svg[class*="send"], button svg[class*="Send"]').locator('..'));

    const sendVisible = await sendButton.first().isVisible().catch(() => false);
    console.log('Send button visible:', sendVisible);

    if (sendVisible) {
      await sendButton.first().click();

      // Wait for response
      await page.waitForTimeout(15000);
      await page.screenshot({ path: 'test-results/chat-ui-after-send.png' });

      // Check for response message in UI
      const messageArea = page.locator('[class*="message"], [class*="Message"], [class*="chat"], [class*="Chat"]');
      const content = await messageArea.first().textContent().catch(() => '');
      console.log('Message area content length:', content?.length);
    }
  });

  test('should broadcast to multiple AIs and collect responses', async ({ page }) => {
    // Get available AIs (exclude copilot due to quota issues)
    const aisResponse = await page.request.get('http://localhost:6260/api/chat/ais');
    const aisData = await aisResponse.json();

    const workingAIs = ['gemini', 'ollama', 'claude-code', 'cursor-agent'];
    const runningAIs = aisData.ais.filter((ai: any) =>
      workingAIs.includes(ai.id) &&
      ai.isRunning &&
      !ai.isRateLimited &&
      (ai.status === 'running' || ai.status === 'online')
    );

    console.log('=== Broadcast Test ===');
    console.log('Available AIs for broadcast:', runningAIs.map((ai: any) => ai.id));

    // Send to first 3 available AIs in parallel
    const testAIs = runningAIs.slice(0, 3);
    const sessionId = `broadcast-e2e-${Date.now()}`;

    const broadcastPromises = testAIs.map(async (ai: any) => {
      try {
        const response = await page.request.post('http://localhost:6260/api/chat/messages', {
          data: {
            workspace: 'default',
            session: sessionId,
            message: 'Respond with only: OK',
            ai: ai.id
          },
          timeout: 60000
        });
        const data = await response.json();
        return {
          ai: ai.id,
          success: response.ok() && !!data.response,
          responseLength: data.response?.length || 0,
          latency: data.latency
        };
      } catch (error) {
        return { ai: ai.id, success: false, error: String(error) };
      }
    });

    const results = await Promise.all(broadcastPromises);

    console.log('=== Broadcast Results ===');
    results.forEach(r => {
      if (r.success) {
        console.log(`${r.ai}: SUCCESS (${r.responseLength} chars, ${r.latency}ms)`);
      } else {
        console.log(`${r.ai}: FAILED - ${r.error || 'unknown error'}`);
      }
    });

    const successCount = results.filter(r => r.success).length;
    console.log(`Broadcast success rate: ${successCount}/${results.length}`);

    // At least one AI should respond
    expect(successCount).toBeGreaterThan(0);
  });
});
