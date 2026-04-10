import type { Page, Browser, BrowserContext } from 'playwright';
import type { AIComponentNode } from '../types/ai-snapshot.schema';
import fs from 'fs';
import path from 'path';

import { systemLogger } from '../../logger';
declare global {
  interface Window {
    extractPageStructureInBrowser: () => AIComponentNode[];
  }
}

export async function extractPageStructure(page: Page): Promise<AIComponentNode[]> {
  const scriptPath = path.resolve(process.cwd(), 'src/lib/web-downloader/runtime/browser-script.js');
  
  let scriptContent = '';
  
  try {
    scriptContent = fs.readFileSync(scriptPath, 'utf8');
  } catch (e) {
    systemLogger.error(`Failed to read browser script from ${scriptPath}:`, e);
    throw e;
  }

  await page.addScriptTag({ content: scriptContent });

  const result = await page.evaluate(() => {
    if (typeof window.extractPageStructureInBrowser !== 'function') {
      throw new Error('extractPageStructureInBrowser not defined on window');
    }
    return window.extractPageStructureInBrowser();
  });
  
  return result;
}

export async function extractWebPage(
  url: string,
  options: {
    headless?: boolean;
    viewport?: { width: number; height: number };
    timeout?: number;
  } = {}
): Promise<{
  nodes: AIComponentNode[];
  browser: Browser;
  context: BrowserContext;
  page: Page;
}> {
  const playwright = await import('playwright');
  
  const headless = options.headless ?? true;
  const viewport = options.viewport ?? { width: 1920, height: 1080 };
  const timeout = options.timeout ?? 30000;
  
  const browser = await playwright.chromium.launch({ headless });
  const context = await browser.newContext({
    viewport,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  });
  
  const page = await context.newPage();
  
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {
      // networkidle timeout is acceptable - page may have long-polling
    }); 
    
    const nodes = await extractPageStructure(page);
    
    return { nodes, browser, context, page };
  } catch (error) {
    await context.close();
    await browser.close();
    throw error;
  }
}

export async function closeBrowser(browser: Browser, context: BrowserContext): Promise<void> {
  await context.close();
  await browser.close();
}
