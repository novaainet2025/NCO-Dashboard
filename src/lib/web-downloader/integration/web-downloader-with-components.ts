/**
import { Component, Download } from 'lucide-react';

 * Web Downloader + Component Extraction Integration
 *
 * Integrates component extraction with the existing Web Downloader workflow
 */

import { chromium, Browser, Page } from 'playwright';
import { extractComponents } from '../component-extractor';
import { initializeRegistry, ComponentRegistry } from '../component-registry';
import type { ExtractionOptions } from '../component-extractor';

import { systemLogger } from '../../logger';
export interface DownloadWithComponentsOptions {
  url: string;
  outputDir?: string;
  extractionOptions?: ExtractionOptions;
  generateThumbnails?: boolean;
  autoRegister?: boolean;
}

export interface DownloadWithComponentsResult {
  downloadPath: string;
  componentsExtracted: number;
  componentsRegistered: number;
  registry: ComponentRegistry;
  screenshots: {
    full: string;
    components: Record<string, string>;
  };
}

/**
 * Download website with automatic component extraction
 */
export async function downloadWithComponents(
  options: DownloadWithComponentsOptions
): Promise<DownloadWithComponentsResult> {
  const {
    url,
    outputDir = './downloads',
    extractionOptions = {},
    generateThumbnails = true,
    autoRegister = true,
  } = options;

  let browser: Browser | null = null;
  let page: Page | null = null;

  try {
    // 1. Launch browser
    systemLogger.info('Launching browser...');
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage();

    // 2. Navigate to URL
    systemLogger.info(`Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'networkidle' });

    // 3. Get page HTML
    const html = await page.content();

    // 4. Take full page screenshot
    const fullScreenshotPath = `${outputDir}/full-page.png`;
    await page.screenshot({
      path: fullScreenshotPath,
      fullPage: true,
    });

    // 5. Extract components
    systemLogger.info('Extracting components...');
    const extractionResult = await extractComponents(html, {
      detectPatterns: true,
      minPatternCount: 2,
      ...extractionOptions,
    });

    systemLogger.info(`Extracted ${extractionResult.components.length} components`);

    // 6. Initialize registry
    const registry = await initializeRegistry('.nco-workspace/components');

    // 7. Register components
    let registeredCount = 0;
    const componentScreenshots: Record<string, string> = {};

    if (autoRegister) {
      for (const component of extractionResult.components) {
        const entry = await registry.register(component, {
          sourceUrl: url,
          generateThumbnail: generateThumbnails,
          page: generateThumbnails ? page : undefined,
        });

        if (entry.thumbnail) {
          componentScreenshots[component.id] = entry.thumbnail;
        }

        registeredCount++;
      }

      systemLogger.info(`Registered ${registeredCount} components`);
    }

    return {
      downloadPath: outputDir,
      componentsExtracted: extractionResult.components.length,
      componentsRegistered: registeredCount,
      registry,
      screenshots: {
        full: fullScreenshotPath,
        components: componentScreenshots,
      },
    };
  } finally {
    if (page) await page.close();
    if (browser) await browser.close();
  }
}

/**
 * Batch download multiple websites with component extraction
 */
export async function batchDownloadWithComponents(
  urls: string[],
  options?: Partial<DownloadWithComponentsOptions>
): Promise<DownloadWithComponentsResult[]> {
  const results: DownloadWithComponentsResult[] = [];

  for (const url of urls) {
    try {
      systemLogger.info(`\nProcessing ${url}...`);
      const result = await downloadWithComponents({
        url,
        ...options,
      });
      results.push(result);
    } catch (error) {
      systemLogger.error(`Failed to process ${url}:`, error);
    }
  }

  return results;
}

/**
 * Compare components across multiple websites
 */
export async function compareWebsiteComponents(urls: string[]): Promise<{
  commonCategories: string[];
  commonTags: string[];
  uniqueToSite: Record<string, string[]>;
  qualityComparison: Record<string, number>;
}> {
  const results = await batchDownloadWithComponents(urls);

  const categoriesBySite = new Map<string, Set<string>>();
  const tagsBySite = new Map<string, Set<string>>();
  const qualityBySite = new Map<string, number[]>();

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const result = results[i];

    if (!result) continue;

    const categories = new Set<string>();
    const tags = new Set<string>();
    const qualities: number[] = [];

    const components = result.registry.getAll();
    for (const entry of components) {
      categories.add(entry.component.category);
      entry.component.tags.forEach((tag) => tags.add(tag));
      qualities.push(entry.quality.score);
    }

    categoriesBySite.set(url, categories);
    tagsBySite.set(url, tags);
    qualityBySite.set(url, qualities);
  }

  // Find common categories
  const allCategories = Array.from(categoriesBySite.values());
  const commonCategories =
    allCategories.length > 0
      ? Array.from(allCategories[0]).filter((cat) => allCategories.every((set) => set.has(cat)))
      : [];

  // Find common tags
  const allTags = Array.from(tagsBySite.values());
  const commonTags =
    allTags.length > 0
      ? Array.from(allTags[0]).filter((tag) => allTags.every((set) => set.has(tag)))
      : [];

  // Find unique categories per site
  const uniqueToSite: Record<string, string[]> = {};
  for (const [url, categories] of categoriesBySite) {
    const unique = Array.from(categories).filter((cat) => !commonCategories.includes(cat));
    if (unique.length > 0) {
      uniqueToSite[url] = unique;
    }
  }

  // Calculate average quality per site
  const qualityComparison: Record<string, number> = {};
  for (const [url, qualities] of qualityBySite) {
    const avg = qualities.reduce((sum, q) => sum + q, 0) / qualities.length;
    qualityComparison[url] = Math.round(avg * 10) / 10;
  }

  return {
    commonCategories,
    commonTags,
    uniqueToSite,
    qualityComparison,
  };
}

/**
 * Example usage
 */
export async function exampleUsage() {
  // Single website download with components
  const result = await downloadWithComponents({
    url: 'https://example.com',
    outputDir: './downloads/example',
    extractionOptions: {
      minComplexity: 2,
      detectPatterns: true,
    },
    generateThumbnails: true,
    autoRegister: true,
  });

  systemLogger.info('Download completed:');
  systemLogger.info(`  Path: ${result.downloadPath}`);
  systemLogger.info(`  Components extracted: ${result.componentsExtracted}`);
  systemLogger.info(`  Components registered: ${result.componentsRegistered}`);

  // Get high-quality components
  const highQuality = result.registry.getTopQuality(5);
  systemLogger.info('\nTop 5 components:');
  highQuality.forEach((entry, i) => {
    systemLogger.info(`  ${i + 1}. ${entry.component.name} - ${entry.quality.score}/100`);
  });

  // Batch download
  const batchResults = await batchDownloadWithComponents([
    'https://example.com',
    'https://example.org',
    'https://example.net',
  ]);

  systemLogger.info(`\nBatch download completed: ${batchResults.length} sites`);

  // Compare components
  const comparison = await compareWebsiteComponents(['https://example.com', 'https://example.org']);

  systemLogger.info('\nComponent comparison:');
  systemLogger.info(`  Common categories: ${comparison.commonCategories.join(', ')}`);
  systemLogger.info(`  Quality comparison:`, comparison.qualityComparison);
}

// Export integration functions
export { ComponentExtractor } from '../component-extractor';
export { initializeRegistry, ComponentRegistry } from '../component-registry';
export type { ComponentRegistryEntry } from '../component-registry';
