import { chromium, Browser, BrowserContext, Page, Response } from 'playwright';
import type { ResourceType } from '../types';

import { systemLogger } from '../../logger';
export interface DiscoveredResource {
  url: string;
  type: ResourceType;
  depth?: number;
  source: 'dom' | 'network' | 'manifest';
}

export interface DeepDiscoveryOptions {
  headless?: boolean;
  viewport?: { width: number; height: number };
  timeout?: number;
  maxConcurrency?: number;
  waitNetworkIdle?: boolean;
  userAgent?: string;
}

export class PlaywrightCrawler {
  private browser: Browser | null = null;
  private options: DeepDiscoveryOptions;

  constructor(options: DeepDiscoveryOptions = {}) {
    this.options = {
      headless: true,
      timeout: 30000,
      waitNetworkIdle: true,
      maxConcurrency: 2,
      ...options
    };
  }

  async init() {
    if (!this.browser) {
      this.browser = await chromium.launch({
        headless: this.options.headless
      });
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Deeply discover resources on a single page using full browser execution
   */
  async discover(url: string): Promise<DiscoveredResource[]> {
    if (!this.browser) await this.init();

    const context = await this.browser!.newContext({
      viewport: this.options.viewport || { width: 1920, height: 1080 },
      userAgent: this.options.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 NCO-Downloader'
    });

    const page = await context.newPage();
    const discovered = new Map<string, DiscoveredResource>();

    // 1. Network Tracing
    page.on('response', (response) => {
      this.handleResponse(response, discovered);
    });

    try {
      // 2. Navigation & Execution
      await page.goto(url, {
        waitUntil: this.options.waitNetworkIdle ? 'networkidle' : 'domcontentloaded',
        timeout: this.options.timeout
      });

      // 3. SPA/Interaction Wait (optional - could scroll)
      await this.autoScroll(page);

      // 4. DOM Extraction (after JS execution)
      await this.extractFromDOM(page, discovered);

    } catch (error) {
      systemLogger.warn(`[DeepDiscovery] Error crawling ${url}:`, error);
    } finally {
      await context.close();
    }

    return Array.from(discovered.values());
  }

  private handleResponse(response: Response, discovered: Map<string, DiscoveredResource>) {
    const url = response.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return;

    const type = this.mapResourceType(response.request().resourceType());
    
    // Only add if not exists (network trace might happen before DOM extraction)
    if (!discovered.has(url)) {
      discovered.set(url, {
        url,
        type,
        source: 'network'
      });
    }
  }

  private async extractFromDOM(page: Page, discovered: Map<string, DiscoveredResource>) {
    const extracted = await page.evaluate(() => {
      const resources: { url: string, type: string }[] = [];
      
      // Links (Navigation)
      document.querySelectorAll('a[href]').forEach(el => {
        const href = (el as HTMLAnchorElement).href;
        if (href) resources.push({ url: href, type: 'html' });
      });

      // Images
      document.querySelectorAll('img[src]').forEach(el => {
        const src = (el as HTMLImageElement).src;
        if (src) resources.push({ url: src, type: 'image' });
      });

      // Scripts
      document.querySelectorAll('script[src]').forEach(el => {
        const src = (el as HTMLScriptElement).src;
        if (src) resources.push({ url: src, type: 'js' });
      });

      // CSS
      document.querySelectorAll('link[rel="stylesheet"]').forEach(el => {
        const href = (el as HTMLLinkElement).href;
        if (href) resources.push({ url: href, type: 'css' });
      });

      // Videos
      document.querySelectorAll('video, source').forEach(el => {
        const src = (el as HTMLSourceElement).src;
        if (src) resources.push({ url: src, type: 'video' });
      });

      return resources;
    });

    for (const item of extracted) {
      const type = this.mapResourceType(item.type);
      // DOM extraction is often more accurate for 'type' context than network (e.g., link vs xhr)
      // but we respect existing network findings too.
      if (!discovered.has(item.url)) {
        discovered.set(item.url, {
          url: item.url,
          type: type as ResourceType,
          source: 'dom'
        });
      }
    }
  }

  private async autoScroll(page: Page) {
    await page.evaluate(async () => {
      await new Promise<void>((resolve) => {
        let totalHeight = 0;
        const distance = 100;
        const timer = setInterval(() => {
          const scrollHeight = document.body.scrollHeight;
          window.scrollBy(0, distance);
          totalHeight += distance;

          if (totalHeight >= scrollHeight || totalHeight > 5000) { // Limit scroll depth
            clearInterval(timer);
            resolve();
          }
        }, 100);
      });
    });
  }

  private mapResourceType(playwrightType: string): ResourceType {
    switch (playwrightType) {
      case 'document': return 'html';
      case 'stylesheet': return 'css';
      case 'image': return 'image';
      case 'media': return 'video';
      case 'font': return 'font';
      case 'script': return 'js';
      case 'xhr':
      case 'fetch':
        return 'other'; // Could be json, but we treat as generic resource for now
      default:
        // Try to map our DOM extractor types
        if (playwrightType === 'html') return 'html';
        if (playwrightType === 'css') return 'css';
        if (playwrightType === 'js') return 'js';
        if (playwrightType === 'video') return 'video';
        return 'other';
    }
  }
}
