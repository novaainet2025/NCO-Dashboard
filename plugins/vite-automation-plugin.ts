/**
 * Vite Automation Plugin with Real Puppeteer Integration
 * Provides Browser Automation APIs for the NCO Dashboard
 *
 * Features:
 * - Real browser automation using Puppeteer
 * - Session management with persistent browser contexts
 * - Screenshot capture and display in dashboard
 * - Navigation, clicking, typing, and scrolling actions
 * - AI chat integration for automated conversations
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

// Dynamic import for Puppeteer (to avoid bundling issues)
let puppeteer: typeof import('puppeteer') | null = null;
let browser: import('puppeteer').Browser | null = null;

interface BrowserSession {
  id: string;
  name: string;
  url: string;
  status: 'active' | 'idle' | 'closed';
  createdAt: string;
  lastActivity: string;
  currentUrl?: string;
  pageTitle?: string;
  page?: import('puppeteer').Page;
}

interface WebsitePreset {
  id: string;
  name: string;
  url: string;
  chatSelectors?: {
    inputField: string;
    sendButton: string;
    messagesContainer: string;
    messageItem: string;
  };
}

// In-memory state
let browserInitialized = false;
const sessions: Map<string, BrowserSession> = new Map();
const savedSessions: Set<string> = new Set();

// AI website presets
const presets: WebsitePreset[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chat.openai.com',
    chatSelectors: {
      inputField: 'textarea[data-id="root"]',
      sendButton: 'button[data-testid="send-button"]',
      messagesContainer: '.flex.flex-col.items-center',
      messageItem: '[data-message-author-role]',
    },
  },
  {
    id: 'claude',
    name: 'Claude',
    url: 'https://claude.ai',
    chatSelectors: {
      inputField: '[contenteditable="true"]',
      sendButton: 'button[aria-label="Send"]',
      messagesContainer: '.conversation-container',
      messageItem: '.message',
    },
  },
  {
    id: 'gemini',
    name: 'Gemini',
    url: 'https://gemini.google.com',
    chatSelectors: {
      inputField: 'rich-textarea',
      sendButton: 'button.send-button',
      messagesContainer: '.conversation-container',
      messageItem: '.message-content',
    },
  },
  {
    id: 'copilot',
    name: 'Microsoft Copilot',
    url: 'https://copilot.microsoft.com',
    chatSelectors: {
      inputField: 'textarea#searchbox',
      sendButton: 'button[aria-label="Submit"]',
      messagesContainer: '.cib-serp-main',
      messageItem: '.ac-container',
    },
  },
  {
    id: 'perplexity',
    name: 'Perplexity AI',
    url: 'https://www.perplexity.ai',
    chatSelectors: {
      inputField: 'textarea[placeholder]',
      sendButton: 'button[aria-label="Submit"]',
      messagesContainer: '.prose',
      messageItem: '.prose > div',
    },
  },
  {
    id: 'github',
    name: 'GitHub',
    url: 'https://github.com',
  },
  {
    id: 'stackoverflow',
    name: 'Stack Overflow',
    url: 'https://stackoverflow.com',
  },
  {
    id: 'google',
    name: 'Google',
    url: 'https://www.google.com',
  },
];

// Helper functions
function generateId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function parseBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, data: any, status = 200): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(data));
}

// Initialize Puppeteer
async function initializePuppeteer(headless: boolean = false): Promise<boolean> {
  try {
    if (!puppeteer) {
      puppeteer = await import('puppeteer');
    }

    if (browser) {
      await browser.close();
    }

    console.log(`[Automation] Launching browser (headless: ${headless})...`);

    browser = await puppeteer.default.launch({
      headless: headless ? 'shell' : false,
      defaultViewport: { width: 1280, height: 800 },
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--window-size=1280,800',
      ],
    });

    console.log('[Automation] Browser launched successfully');
    return true;
  } catch (error) {
    console.error('[Automation] Failed to launch browser:', error);
    return false;
  }
}

// Shutdown browser
async function shutdownBrowser(): Promise<void> {
  try {
    // Close all pages in sessions
    for (const session of sessions.values()) {
      if (session.page) {
        try {
          await session.page.close();
        } catch {
          // Page might already be closed
        }
      }
    }
    sessions.clear();

    if (browser) {
      await browser.close();
      browser = null;
    }
    browserInitialized = false;
    console.log('[Automation] Browser shutdown complete');
  } catch (error) {
    console.error('[Automation] Error during shutdown:', error);
  }
}

// Create a new session
async function createSession(name: string, presetId?: string): Promise<BrowserSession | null> {
  if (!browser) {
    return null;
  }

  try {
    const page = await browser.newPage();
    const preset = presets.find((p) => p.id === presetId);
    const url = preset?.url || 'about:blank';
    const now = new Date().toISOString();

    // Navigate to initial URL
    if (url !== 'about:blank') {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    }

    const session: BrowserSession = {
      id: generateId(),
      name,
      url,
      status: 'active',
      createdAt: now,
      lastActivity: now,
      currentUrl: page.url(),
      pageTitle: await page.title(),
      page,
    };

    sessions.set(session.id, session);
    console.log(`[Automation] Session created: ${session.id} -> ${url}`);

    return session;
  } catch (error) {
    console.error('[Automation] Failed to create session:', error);
    return null;
  }
}

// Take screenshot
async function takeScreenshot(sessionId: string): Promise<string | null> {
  const session = sessions.get(sessionId);
  if (!session?.page) {
    return null;
  }

  try {
    const screenshot = await session.page.screenshot({
      encoding: 'base64',
      type: 'png',
      fullPage: false,
    });

    // Update session info
    session.lastActivity = new Date().toISOString();
    session.currentUrl = session.page.url();
    session.pageTitle = await session.page.title();

    return screenshot as string;
  } catch (error) {
    console.error('[Automation] Screenshot failed:', error);
    return null;
  }
}

// Navigate to URL
async function navigateToUrl(sessionId: string, url: string): Promise<boolean> {
  const session = sessions.get(sessionId);
  if (!session?.page) {
    return false;
  }

  try {
    await session.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    session.url = url;
    session.currentUrl = session.page.url();
    session.pageTitle = await session.page.title();
    session.lastActivity = new Date().toISOString();
    console.log(`[Automation] Navigated: ${sessionId} -> ${url}`);
    return true;
  } catch (error) {
    console.error('[Automation] Navigation failed:', error);
    return false;
  }
}

// Execute action
async function executeAction(
  sessionId: string,
  actionType: string,
  selector?: string,
  value?: string
): Promise<{ success: boolean; data?: any; error?: string }> {
  const session = sessions.get(sessionId);
  if (!session?.page) {
    return { success: false, error: 'Session not found' };
  }

  try {
    session.lastActivity = new Date().toISOString();

    switch (actionType) {
      case 'click':
        if (!selector) {
          return { success: false, error: 'Selector required for click' };
        }
        await session.page.waitForSelector(selector, { timeout: 5000 });
        await session.page.click(selector);
        return { success: true, data: { action: 'click', selector } };

      case 'type':
        if (!selector || !value) {
          return { success: false, error: 'Selector and value required for type' };
        }
        await session.page.waitForSelector(selector, { timeout: 5000 });
        await session.page.type(selector, value);
        return { success: true, data: { action: 'type', selector, value } };

      case 'scroll':
        const scrollAmount = value === 'top' ? -10000 : value === 'bottom' ? 10000 : parseInt(value || '500');
        await session.page.evaluate((amount: number) => {
          (globalThis as any).scrollBy(0, amount);
        }, scrollAmount);
        return { success: true, data: { action: 'scroll', amount: scrollAmount } };

      case 'wait':
        const waitMs = parseInt(value || '1000');
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        return { success: true, data: { action: 'wait', duration: waitMs } };

      case 'extract':
        if (!selector) {
          return { success: false, error: 'Selector required for extract' };
        }
        const content = await session.page.$eval(selector, (el) => el.textContent);
        return { success: true, data: { action: 'extract', selector, content } };

      case 'screenshot':
        const screenshot = await takeScreenshot(sessionId);
        return { success: !!screenshot, data: { action: 'screenshot', hasImage: !!screenshot } };

      default:
        return { success: false, error: `Unknown action: ${actionType}` };
    }
  } catch (error) {
    console.error(`[Automation] Action failed (${actionType}):`, error);
    return { success: false, error: (error as Error).message };
  }
}

// Close session
async function closeSession(sessionId: string): Promise<boolean> {
  const session = sessions.get(sessionId);
  if (!session) {
    return false;
  }

  try {
    if (session.page) {
      await session.page.close();
    }
    sessions.delete(sessionId);
    console.log(`[Automation] Session closed: ${sessionId}`);
    return true;
  } catch (error) {
    console.error('[Automation] Failed to close session:', error);
    sessions.delete(sessionId);
    return false;
  }
}

export function automationPlugin(): Plugin {
  return {
    name: 'vite-automation-plugin',
    configureServer(server: ViteDevServer) {
      console.log('[Automation] Plugin initialized with Puppeteer support');

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // Handle CORS preflight
        if (req.method === 'OPTIONS' && url.startsWith('/api/automation')) {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          });
          res.end();
          return;
        }

        // ====================
        // GET /api/automation/sessions
        // ====================
        if (url === '/api/automation/sessions' && req.method === 'GET') {
          const sessionList = Array.from(sessions.values()).map((s) => ({
            id: s.id,
            name: s.name,
            url: s.url,
            status: s.status,
            createdAt: s.createdAt,
            lastActivity: s.lastActivity,
            currentUrl: s.currentUrl,
            pageTitle: s.pageTitle,
          }));
          sendJson(res, {
            success: true,
            sessions: sessionList,
            savedSessions: Array.from(savedSessions),
            browserInitialized,
          });
          return;
        }

        // ====================
        // GET /api/automation/presets
        // ====================
        if (url === '/api/automation/presets' && req.method === 'GET') {
          sendJson(res, {
            success: true,
            presets,
          });
          return;
        }

        // ====================
        // POST /api/automation/initialize
        // ====================
        if (url === '/api/automation/initialize' && req.method === 'POST') {
          const body = await parseBody(req);
          const headless = body.headless || false;

          const success = await initializePuppeteer(headless);
          if (success) {
            browserInitialized = true;
            sendJson(res, {
              success: true,
              message: 'Browser initialized successfully',
              headless,
            });
          } else {
            sendJson(res, {
              success: false,
              error: 'Failed to initialize browser. Make sure Puppeteer is installed correctly.',
            }, 500);
          }
          return;
        }

        // ====================
        // POST /api/automation/shutdown
        // ====================
        if (url === '/api/automation/shutdown' && req.method === 'POST') {
          await shutdownBrowser();
          sendJson(res, {
            success: true,
            message: 'Browser shutdown successfully',
          });
          return;
        }

        // ====================
        // POST /api/automation/sessions
        // ====================
        if (url === '/api/automation/sessions' && req.method === 'POST') {
          if (!browserInitialized || !browser) {
            sendJson(res, { success: false, error: 'Browser not initialized' }, 400);
            return;
          }

          const body = await parseBody(req);
          const session = await createSession(body.name || 'Untitled Session', body.preset);

          if (session) {
            sendJson(res, {
              success: true,
              session: {
                id: session.id,
                name: session.name,
                url: session.url,
                status: session.status,
                createdAt: session.createdAt,
                lastActivity: session.lastActivity,
                currentUrl: session.currentUrl,
                pageTitle: session.pageTitle,
              },
            });
          } else {
            sendJson(res, { success: false, error: 'Failed to create session' }, 500);
          }
          return;
        }

        // ====================
        // DELETE /api/automation/sessions/:id
        // ====================
        const deleteMatch = url.match(/^\/api\/automation\/sessions\/([^/?]+)/);
        if (deleteMatch && req.method === 'DELETE') {
          const sessionId = deleteMatch[1];
          const urlObj = new URL(url, 'http://localhost');
          const save = urlObj.searchParams.get('save') !== 'false';

          if (save) {
            savedSessions.add(sessionId);
          }

          const success = await closeSession(sessionId);
          if (success) {
            sendJson(res, { success: true, message: 'Session closed' });
          } else {
            sendJson(res, { success: false, error: 'Session not found' }, 404);
          }
          return;
        }

        // ====================
        // POST /api/automation/sessions/:id/save
        // ====================
        const saveMatch = url.match(/^\/api\/automation\/sessions\/([^/]+)\/save$/);
        if (saveMatch && req.method === 'POST') {
          const sessionId = saveMatch[1];
          if (sessions.has(sessionId)) {
            savedSessions.add(sessionId);
            sendJson(res, { success: true, message: 'Session saved' });
          } else {
            sendJson(res, { success: false, error: 'Session not found' }, 404);
          }
          return;
        }

        // ====================
        // GET /api/automation/sessions/:id/screenshot
        // ====================
        const screenshotMatch = url.match(/^\/api\/automation\/sessions\/([^/]+)\/screenshot$/);
        if (screenshotMatch && req.method === 'GET') {
          const sessionId = screenshotMatch[1];
          const screenshot = await takeScreenshot(sessionId);

          if (screenshot) {
            const session = sessions.get(sessionId);
            sendJson(res, {
              success: true,
              screenshot,
              currentUrl: session?.currentUrl,
              pageTitle: session?.pageTitle,
            });
          } else {
            sendJson(res, { success: false, error: 'Failed to take screenshot' }, 500);
          }
          return;
        }

        // ====================
        // POST /api/automation/sessions/:id/navigate
        // ====================
        const navigateMatch = url.match(/^\/api\/automation\/sessions\/([^/]+)\/navigate$/);
        if (navigateMatch && req.method === 'POST') {
          const sessionId = navigateMatch[1];
          const body = await parseBody(req);

          const success = await navigateToUrl(sessionId, body.url);
          if (success) {
            const session = sessions.get(sessionId);
            sendJson(res, {
              success: true,
              action: 'navigate',
              data: { url: body.url },
              currentUrl: session?.currentUrl,
              pageTitle: session?.pageTitle,
              timestamp: new Date().toISOString(),
            });
          } else {
            sendJson(res, { success: false, error: 'Navigation failed' }, 500);
          }
          return;
        }

        // ====================
        // POST /api/automation/sessions/:id/action
        // ====================
        const actionMatch = url.match(/^\/api\/automation\/sessions\/([^/]+)\/action$/);
        if (actionMatch && req.method === 'POST') {
          const sessionId = actionMatch[1];
          const body = await parseBody(req);

          const result = await executeAction(sessionId, body.type, body.selector, body.value);
          sendJson(res, {
            ...result,
            action: body.type,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        // ====================
        // POST /api/automation/sessions/:id/chat/converse
        // ====================
        const chatMatch = url.match(/^\/api\/automation\/sessions\/([^/]+)\/chat\/converse$/);
        if (chatMatch && req.method === 'POST') {
          const sessionId = chatMatch[1];
          const session = sessions.get(sessionId);

          if (!session?.page) {
            sendJson(res, { success: false, error: 'Session not found' }, 404);
            return;
          }

          const body = await parseBody(req);
          const preset = presets.find((p) => p.id === body.preset);

          if (!preset?.chatSelectors) {
            sendJson(res, { success: false, error: 'Preset not found or has no chat selectors' }, 400);
            return;
          }

          try {
            // Type message in input field
            await session.page.waitForSelector(preset.chatSelectors.inputField, { timeout: 10000 });
            await session.page.type(preset.chatSelectors.inputField, body.message);

            // Click send button
            await session.page.click(preset.chatSelectors.sendButton);

            // Wait for response
            await new Promise((resolve) => setTimeout(resolve, body.waitTime || 5000));

            session.lastActivity = new Date().toISOString();

            sendJson(res, {
              success: true,
              action: 'chat',
              data: {
                preset: body.preset,
                message: body.message,
                sent: true,
              },
              timestamp: new Date().toISOString(),
            });
          } catch (error) {
            sendJson(res, {
              success: false,
              action: 'chat',
              error: (error as Error).message,
              timestamp: new Date().toISOString(),
            });
          }
          return;
        }

        next();
      });
    },
  };
}
