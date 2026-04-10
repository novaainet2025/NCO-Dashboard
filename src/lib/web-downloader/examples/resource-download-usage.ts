/**
import { Download, Send } from 'lucide-react';

 * Resource Downloader - Usage Examples
 *
 * This file demonstrates how to use the ResourceDownloader
 * in the NCO Web Downloader plugin
 */

import { chromium, Page } from 'playwright';
import { ResourceDownloader, downloadPageResources } from '../resource-downloader';
import * as path from 'path';

import { systemLogger } from '../../logger';
/**
 * Example 1: Basic usage - Download all resources from a page
 */
export async function example1_basicDownload() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto('https://example.com');

  const result = await downloadPageResources(page, {
    downloadDir: path.join(process.cwd(), 'downloads', 'example-site'),
    baseUrl: 'https://example.com',
    onProgress: (progress) => {
      systemLogger.info(`Progress: ${progress.percentage}% (${progress.completed}/${progress.total})`);
      if (progress.current) {
        systemLogger.info(`  Downloading: ${progress.current}`);
      }
    },
  });

  systemLogger.info('Download Result:', {
    success: result.success,
    downloaded: result.downloaded,
    failed: result.failed,
    totalSize: result.resources.reduce((sum, r) => sum + (r.size || 0), 0),
  });

  await browser.close();
}

/**
 * Example 2: Download with custom concurrency and timeout
 */
export async function example2_customOptions() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto('https://example.com');

  const downloader = new ResourceDownloader({
    downloadDir: path.join(process.cwd(), 'downloads', 'example-site'),
    baseUrl: 'https://example.com',
    maxConcurrent: 20, // Download 20 files at once
    timeout: 60000, // 60 second timeout
    retries: 5, // Retry failed downloads 5 times
    onProgress: (progress) => {
      systemLogger.info(
        `[${progress.percentage}%] ${progress.completed}/${progress.total} completed, ${progress.failed} failed`
      );
    },
  });

  const resources = await downloader.extractResources(page);
  const result = await downloader.downloadAll(resources);

  // Get statistics
  const stats = downloader.getStats();
  systemLogger.info('Statistics:', stats);

  await browser.close();
}

/**
 * Example 3: Download specific resource types only
 */
export async function example3_selectiveDownload() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto('https://example.com');

  const downloader = new ResourceDownloader({
    downloadDir: path.join(process.cwd(), 'downloads', 'example-site'),
    baseUrl: 'https://example.com',
  });

  const allResources = await downloader.extractResources(page);

  // Download only images and stylesheets
  const imagesAndCss = allResources.filter((r) => r.type === 'image' || r.type === 'stylesheet');

  const result = await downloader.downloadAll(imagesAndCss);

  systemLogger.info(`Downloaded ${result.downloaded} images and stylesheets`);

  await browser.close();
}

/**
 * Example 4: Download with error handling and retry logic
 */
export async function example4_errorHandling() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  await page.goto('https://example.com');

  const downloader = new ResourceDownloader({
    downloadDir: path.join(process.cwd(), 'downloads', 'example-site'),
    baseUrl: 'https://example.com',
    retries: 3,
    onProgress: (progress) => {
      if (progress.failed > 0) {
        systemLogger.warn(`Warning: ${progress.failed} resources failed to download`);
      }
    },
  });

  const resources = await downloader.extractResources(page);
  const result = await downloader.downloadAll(resources);

  if (!result.success) {
    systemLogger.error('Some resources failed to download:');
    result.errors.forEach(({ url, error }) => {
      systemLogger.error(`  - ${url}: ${error}`);
    });

    // Retry failed resources
    const failedResources = result.resources.filter((r) => r.status === 'failed');
    if (failedResources.length > 0) {
      systemLogger.info(`Retrying ${failedResources.length} failed resources...`);

      // Reset status
      failedResources.forEach((r) => {
        r.status = 'pending';
        r.error = undefined;
      });

      const retryResult = await downloader.downloadAll(failedResources);
      systemLogger.info(
        `Retry result: ${retryResult.downloaded} succeeded, ${retryResult.failed} failed`
      );
    }
  }

  await browser.close();
}

/**
 * Example 5: Integration with Web Downloader Plugin
 */
export async function example5_pluginIntegration(page: Page, downloadDir: string, baseUrl: string) {
  systemLogger.info('[ResourceDownloader] Starting resource download...');

  const downloader = new ResourceDownloader({
    downloadDir,
    baseUrl,
    maxConcurrent: 10,
    timeout: 30000,
    retries: 3,
    onProgress: (progress) => {
      // Send progress to client via WebSocket
      systemLogger.info(`[ResourceDownloader] Progress: ${progress.percentage}%`);
    },
  });

  // Extract all resources
  const resources = await downloader.extractResources(page);

  systemLogger.info(`[ResourceDownloader] Found ${resources.length} resources:`);
  const stats = downloader.getStats();
  systemLogger.info('  - Images:', stats.byType.image || 0);
  systemLogger.info('  - Fonts:', stats.byType.font || 0);
  systemLogger.info('  - Stylesheets:', stats.byType.stylesheet || 0);
  systemLogger.info('  - Scripts:', stats.byType.script || 0);
  systemLogger.info('  - Media:', (stats.byType.video || 0) + (stats.byType.audio || 0));
  systemLogger.info(
    '  - Other:',
    (stats.byType.json || 0) + (stats.byType.xml || 0) + (stats.byType.other || 0)
  );

  // Download all resources
  const result = await downloader.downloadAll(resources);

  systemLogger.info(`[ResourceDownloader] Download complete:`);
  systemLogger.info(`  - Downloaded: ${result.downloaded}`);
  systemLogger.info(`  - Failed: ${result.failed}`);
  systemLogger.info(`  - Total size: ${(stats.totalSize / 1024 / 1024).toFixed(2)} MB`);

  if (result.errors.length > 0) {
    systemLogger.warn(`[ResourceDownloader] Errors encountered:`);
    result.errors.slice(0, 10).forEach(({ url, error }) => {
      systemLogger.warn(`  - ${url}: ${error}`);
    });

    if (result.errors.length > 10) {
      systemLogger.warn(`  ... and ${result.errors.length - 10} more`);
    }
  }

  return {
    success: result.success,
    stats,
    resources: result.resources,
    errors: result.errors,
  };
}

/**
 * Example 6: Download with real-time progress WebSocket
 */
export interface ProgressWebSocketHandler {
  send: (data: any) => void;
}

export async function example6_withWebSocket(
  page: Page,
  downloadDir: string,
  baseUrl: string,
  ws: ProgressWebSocketHandler
) {
  const downloader = new ResourceDownloader({
    downloadDir,
    baseUrl,
    maxConcurrent: 10,
    onProgress: (progress) => {
      // Send real-time progress to client
      ws.send({
        type: 'resource-download-progress',
        data: {
          total: progress.total,
          completed: progress.completed,
          failed: progress.failed,
          percentage: progress.percentage,
          current: progress.current,
        },
      });
    },
  });

  const resources = await downloader.extractResources(page);

  ws.send({
    type: 'resource-extraction-complete',
    data: {
      total: resources.length,
      stats: downloader.getStats(),
    },
  });

  const result = await downloader.downloadAll(resources);

  ws.send({
    type: 'resource-download-complete',
    data: {
      success: result.success,
      downloaded: result.downloaded,
      failed: result.failed,
      errors: result.errors,
    },
  });

  return result;
}
