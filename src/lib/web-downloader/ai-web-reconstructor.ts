import type { Browser } from 'playwright';
import { extractWebPage, closeBrowser } from './runtime/browser-engine';
import { captureInteractiveStates, enrichComponentsWithStates } from './runtime/state-recorder';
import { extractDesignTokens } from './analysis/design-token-extractor';
import type { AIReadyWebSnapshot, ExtractionResult } from './types/ai-snapshot.schema';

import { systemLogger } from '../logger';
export interface SnapshotOptions {
  headless?: boolean;
  viewport?: { width: number; height: number };
  timeout?: number;
  captureInteractions?: boolean;
  extractDesignSystem?: boolean;
  maxDepth?: number; 
  maxPages?: number; 
}

export interface MultiPageSnapshot {
  pages: ExtractionResult[];
  sitemap: { url: string; links: string[] }[];
}

export class AIWebReconstructor {
  
  async crawl(startUrl: string, options: SnapshotOptions = {}): Promise<MultiPageSnapshot> {
    const maxDepth = options.maxDepth || 0;
    const maxPages = options.maxPages || 5;
    const visited = new Set<string>();
    const queue: { url: string; depth: number }[] = [{ url: startUrl, depth: 0 }];
    const results: ExtractionResult[] = [];
    const sitemap: { url: string; links: string[] }[] = [];

    systemLogger.info(`[Crawler] Starting crawl from ${startUrl} (Depth: ${maxDepth}, MaxPages: ${maxPages})`);

    while (queue.length > 0 && visited.size < maxPages) {
      const { url, depth } = queue.shift()!;
      
      if (visited.has(url)) continue;
      visited.add(url);

      try {
        systemLogger.info(`[Crawler] Processing ${url} (Depth: ${depth})...`);
        const result = await this.snapshot(url, options);
        results.push(result);

        const links = this.extractLinks(result.snapshot.components);
        sitemap.push({ url, links });

        if (depth < maxDepth) {
          const baseUrl = new URL(startUrl).origin;
          const newLinks = links
            .filter(link => link.startsWith('/') || link.startsWith(baseUrl))
            .map(link => link.startsWith('/') ? `${baseUrl}${link}` : link)
            .filter(link => !visited.has(link));
            
          for (const link of newLinks) {
            queue.push({ url: link, depth: depth + 1 });
          }
        }
      } catch (e) {
        systemLogger.error(`[Crawler] Failed to process ${url}:`, e);
      }
    }

    return { pages: results, sitemap };
  }

  private extractLinks(components: any[]): string[] {
    const links = new Set<string>();
    for (const comp of components) {
      if (comp.props?.href) {
        links.add(comp.props.href);
      }
    }
    return Array.from(links);
  }

  async snapshot(url: string, options: SnapshotOptions = {}): Promise<ExtractionResult> {
    const startTime = Date.now();
    const headless = options.headless ?? true;
    const captureInteractions = options.captureInteractions ?? true;
    const extractDesignSystem = options.extractDesignSystem ?? true;
    
    let browserInstance: Browser | null = null;
    let browserContext: any = null;
    
    try {
      systemLogger.info(`[AIWebReconstructor] Starting snapshot for: ${url}`);
      
      const { nodes, browser, context, page } = await extractWebPage(url, {
        headless,
        viewport: options.viewport,
        timeout: options.timeout,
      });
      
      browserInstance = browser;
      browserContext = context;
      
      if (captureInteractions) {
        systemLogger.info('[AIWebReconstructor] Phase 2: Capturing interactive states...');
        
        const selector = 'button, a, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
        const elements = await page.$$(selector);
        
        systemLogger.info(`[AIWebReconstructor] Found ${elements.length} potentially interactive elements`);
        
        const statesMap = await captureInteractiveStates(page, elements, {
          captureHover: true,
          captureFocus: true,
          captureAnimations: true,
          captureScreenshots: false 
        });
        
        enrichComponentsWithStates(nodes, statesMap);
      }
      
      let designTokens;
      if (extractDesignSystem) {
        systemLogger.info('[AIWebReconstructor] Phase 3: Analyzing design system...');
        designTokens = extractDesignTokens(nodes);
      } else {
        designTokens = {
            colors: {},
            typography: {},
            spacing: [],
            shadows: [],
            borderRadius: [],
            breakpoints: []
        };
      }
      
      systemLogger.info('[AIWebReconstructor] Phase 4: Finalizing snapshot...');
      const title = await page.title();
      const viewport = page.viewportSize() || { width: 1920, height: 1080 };
      
      const fullPageScreenshot = await page.screenshot({ 
        fullPage: true, 
        type: 'jpeg', 
        quality: 80 
      });
      
      const viewportScreenshot = await page.screenshot({ 
        fullPage: false, 
        type: 'jpeg', 
        quality: 80 
      });
      
      const snapshot: AIReadyWebSnapshot = {
        metadata: {
          url,
          timestamp: Date.now(),
          viewport,
          title,
          engine: 'playwright',
          version: '2.0.0',
        },
        designTokens,
        components: nodes,
      };
      
      const endTime = Date.now();
      const extractionTimeMs = endTime - startTime;
      
      const jsonStr = JSON.stringify(snapshot);
      const tokenCountApprox = Math.ceil(jsonStr.length / 4);
      
      systemLogger.info(`[AIWebReconstructor] Snapshot complete in ${extractionTimeMs}ms. Approx ${tokenCountApprox} tokens.`);
      
      return {
        snapshot,
        screenshots: {
          fullPage: fullPageScreenshot.toString('base64'),
          viewport: viewportScreenshot.toString('base64'),
          components: {}, 
        },
        statistics: {
          nodeCount: nodes.length,
          depth: this.calculateMaxDepth(nodes),
          extractionTimeMs,
          tokenCountApprox,
        },
      };
      
    } catch (error) {
      systemLogger.error('[AIWebReconstructor] Snapshot failed:', error);
      throw error;
    } finally {
      if (browserInstance && browserContext) {
        await closeBrowser(browserInstance, browserContext);
      }
    }
  }
  
  private calculateMaxDepth(nodes: any[]): number {
    const depthMap = new Map<string, number>();
    let maxDepth = 0;
    
    for (const node of nodes) {
      if (!node.parentId) {
        depthMap.set(node.id, 1);
        maxDepth = Math.max(maxDepth, 1);
      }
    }
    
    let changed = true;
    let iterations = 0;
    while (changed && iterations < 10) { 
      changed = false;
      iterations++;
      
      for (const node of nodes) {
        if (node.parentId && depthMap.has(node.parentId)) {
          const parentDepth = depthMap.get(node.parentId)!;
          const newDepth = parentDepth + 1;
          
          if (!depthMap.has(node.id) || depthMap.get(node.id) !== newDepth) {
            depthMap.set(node.id, newDepth);
            maxDepth = Math.max(maxDepth, newDepth);
            changed = true;
          }
        }
      }
    }
    
    return maxDepth;
  }
}
