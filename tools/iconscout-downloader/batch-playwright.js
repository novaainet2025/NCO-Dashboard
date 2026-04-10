#!/usr/bin/env node
/**
 * Batch Playwright Downloader
 *
 * 여러 카테고리/검색어를 순차적으로 다운로드합니다.
 *
 * Usage:
 *   node batch-playwright.js
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import cliProgress from 'cli-progress';

// ============================================================================
// Configuration - 원하는 카테고리/검색어 설정
// ============================================================================

const DOWNLOAD_TASKS = [
  // UI & Interface
  { type: 'category', value: 'ui', limit: 500 },
  { type: 'category', value: 'interface', limit: 300 },
  { type: 'search', value: 'arrow', limit: 200 },
  { type: 'search', value: 'button', limit: 200 },
  { type: 'search', value: 'menu', limit: 150 },
  { type: 'search', value: 'navigation', limit: 150 },

  // Business & Finance
  { type: 'category', value: 'business', limit: 400 },
  { type: 'category', value: 'finance', limit: 300 },
  { type: 'search', value: 'chart', limit: 200 },
  { type: 'search', value: 'graph', limit: 150 },
  { type: 'search', value: 'money', limit: 150 },

  // Technology
  { type: 'category', value: 'technology', limit: 400 },
  { type: 'search', value: 'computer', limit: 200 },
  { type: 'search', value: 'mobile', limit: 200 },
  { type: 'search', value: 'cloud', limit: 150 },
  { type: 'search', value: 'server', limit: 100 },
  { type: 'search', value: 'database', limit: 100 },

  // Social & Communication
  { type: 'category', value: 'social-media', limit: 300 },
  { type: 'search', value: 'email', limit: 100 },
  { type: 'search', value: 'chat', limit: 100 },
  { type: 'search', value: 'message', limit: 100 },
  { type: 'search', value: 'phone', limit: 100 },

  // Media
  { type: 'category', value: 'multimedia', limit: 300 },
  { type: 'search', value: 'music', limit: 150 },
  { type: 'search', value: 'video', limit: 150 },
  { type: 'search', value: 'camera', limit: 100 },
  { type: 'search', value: 'image', limit: 100 },

  // E-commerce
  { type: 'category', value: 'e-commerce', limit: 300 },
  { type: 'search', value: 'cart', limit: 100 },
  { type: 'search', value: 'shopping', limit: 150 },
  { type: 'search', value: 'payment', limit: 100 },

  // Files & Documents
  { type: 'search', value: 'file', limit: 200 },
  { type: 'search', value: 'folder', limit: 100 },
  { type: 'search', value: 'document', limit: 150 },
  { type: 'search', value: 'pdf', limit: 50 },

  // Users & People
  { type: 'search', value: 'user', limit: 200 },
  { type: 'search', value: 'avatar', limit: 100 },
  { type: 'search', value: 'profile', limit: 100 },
  { type: 'search', value: 'team', limit: 100 },

  // Settings & Security
  { type: 'search', value: 'settings', limit: 150 },
  { type: 'search', value: 'gear', limit: 100 },
  { type: 'search', value: 'lock', limit: 100 },
  { type: 'search', value: 'security', limit: 150 },

  // Weather & Nature
  { type: 'category', value: 'weather', limit: 200 },
  { type: 'category', value: 'nature', limit: 200 },

  // Others
  { type: 'category', value: 'food-drinks', limit: 200 },
  { type: 'category', value: 'health', limit: 200 },
  { type: 'category', value: 'education', limit: 200 },
  { type: 'category', value: 'sports', limit: 200 },
  { type: 'category', value: 'travel', limit: 200 },
];

const CONFIG = {
  baseUrl: 'https://iconscout.com',
  downloadDir: '/mnt/b/@@@gif 아이콘/iconscout',
  authFile: './auth-state.json',
  format: 'svg',
  delayBetweenTasks: 3000,  // ms
  headless: true,
};

// ============================================================================
// Downloader Class
// ============================================================================

class BatchDownloader {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
    this.stats = { success: 0, failed: 0, total: 0 };
  }

  async init() {
    // Check auth file
    if (!await fs.pathExists(CONFIG.authFile)) {
      console.log(chalk.red('\n❌ 로그인이 필요합니다.'));
      console.log(chalk.yellow('  먼저 실행: npm run login'));
      process.exit(1);
    }

    console.log(chalk.blue('\n🚀 브라우저 시작...'));

    this.browser = await chromium.launch({
      headless: CONFIG.headless,
    });

    this.context = await this.browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: CONFIG.authFile,
    });

    this.page = await this.context.newPage();

    // Verify login
    await this.page.goto(CONFIG.baseUrl);
    await this.page.waitForLoadState('networkidle');

    const loggedIn = await this.page.$('[class*="avatar"], [class*="user-menu"], [data-testid="user"]');
    if (!loggedIn) {
      console.log(chalk.red('\n❌ 세션이 만료되었습니다. 다시 로그인하세요.'));
      console.log(chalk.yellow('  npm run login'));
      await this.browser.close();
      process.exit(1);
    }

    console.log(chalk.green('✓ 로그인 확인됨\n'));
  }

  async downloadTask(task) {
    const { type, value, limit } = task;
    const destDir = path.join(CONFIG.downloadDir, value.replace(/\s+/g, '-'));
    await fs.ensureDir(destDir);

    // Navigate to page
    let url;
    if (type === 'category') {
      url = `${CONFIG.baseUrl}/icons/${value}`;
    } else {
      url = `${CONFIG.baseUrl}/search?query=${encodeURIComponent(value)}&asset=icon`;
    }

    await this.page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });

    // Collect and download icons
    const downloaded = await this.scrollAndDownload(destDir, limit);
    return downloaded;
  }

  async scrollAndDownload(destDir, maxIcons) {
    const downloadedSet = new Set();
    let noNewCount = 0;

    while (downloadedSet.size < maxIcons && noNewCount < 3) {
      // Get icon links
      const iconLinks = await this.page.$$eval(
        'a[href*="/icon/"], a[href*="/free-icon/"]',
        links => links.map(a => ({
          href: a.getAttribute('href'),
          name: a.textContent?.trim() || '',
        }))
      );

      let newThisRound = 0;

      for (const { href, name } of iconLinks) {
        if (downloadedSet.size >= maxIcons) break;

        const iconId = this.extractIconId(href);
        if (!iconId || downloadedSet.has(iconId)) continue;

        const safeName = this.sanitizeName(name || iconId);
        const filepath = path.join(destDir, `${safeName}.${CONFIG.format}`);

        if (await fs.pathExists(filepath)) {
          downloadedSet.add(iconId);
          continue;
        }

        try {
          const iconUrl = `${CONFIG.baseUrl}${href}`;
          const success = await this.downloadIcon(iconUrl, filepath);
          if (success) {
            downloadedSet.add(iconId);
            newThisRound++;
            process.stdout.write(`\r  Downloaded: ${downloadedSet.size}/${maxIcons}`);
          }
        } catch (e) {
          // Skip errors
        }
      }

      if (newThisRound === 0) noNewCount++;
      else noNewCount = 0;

      // Scroll and load more
      await this.page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
      await this.page.waitForTimeout(1500);

      // Click load more if exists
      const loadMore = await this.page.$('button:has-text("Load More"), button:has-text("더 보기")');
      if (loadMore) {
        await loadMore.click().catch(() => {});
        await this.page.waitForTimeout(2000);
        noNewCount = 0;
      }
    }

    console.log(); // newline after progress
    return downloadedSet.size;
  }

  async downloadIcon(iconUrl, filepath) {
    const iconPage = await this.context.newPage();

    try {
      await iconPage.goto(iconUrl, { waitUntil: 'networkidle', timeout: 15000 });

      // Find download button
      const downloadBtn = await iconPage.$([
        'button:has-text("Download")',
        'button:has-text("Free Download")',
        '[data-testid="download"]',
        '[class*="download-btn"]',
      ].join(', '));

      if (downloadBtn) {
        // Setup download handler
        const downloadPromise = iconPage.waitForEvent('download', { timeout: 10000 }).catch(() => null);
        await downloadBtn.click();

        const download = await downloadPromise;
        if (download) {
          await download.saveAs(filepath);
          await iconPage.close();
          return true;
        }
      }

      // Fallback: try to get SVG directly
      const svg = await iconPage.$('svg[class*="preview"], .icon-preview svg, [class*="asset-preview"] svg');
      if (svg && CONFIG.format === 'svg') {
        const svgContent = await svg.evaluate(el => el.outerHTML);
        await fs.writeFile(filepath, svgContent);
        await iconPage.close();
        return true;
      }

      await iconPage.close();
      return false;

    } catch (e) {
      await iconPage.close();
      return false;
    }
  }

  extractIconId(href) {
    if (!href) return null;
    const match = href.match(/\/(?:free-)?icon\/([^/?]+)/);
    return match ? match[1] : null;
  }

  sanitizeName(name) {
    return name
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 80);
  }

  async run() {
    await this.init();

    console.log(chalk.bold(`📦 총 ${DOWNLOAD_TASKS.length}개 작업 시작\n`));

    const startTime = Date.now();

    for (let i = 0; i < DOWNLOAD_TASKS.length; i++) {
      const task = DOWNLOAD_TASKS[i];
      console.log(chalk.yellow(`\n[${i + 1}/${DOWNLOAD_TASKS.length}] ${task.type}: ${task.value} (max: ${task.limit})`));
      console.log(chalk.gray('─'.repeat(50)));

      try {
        const count = await this.downloadTask(task);
        this.stats.success++;
        this.stats.total += count;
        console.log(chalk.green(`  ✓ ${count}개 다운로드 완료`));
      } catch (error) {
        this.stats.failed++;
        console.log(chalk.red(`  ✗ 실패: ${error.message}`));
      }

      // Delay between tasks
      if (i < DOWNLOAD_TASKS.length - 1) {
        await this.page.waitForTimeout(CONFIG.delayBetweenTasks);
      }
    }

    const elapsed = Math.round((Date.now() - startTime) / 1000 / 60);

    console.log(chalk.bold.green('\n\n═══ 배치 다운로드 완료 ═══'));
    console.log(chalk.gray('─'.repeat(30)));
    console.log(chalk.white(`소요 시간: ${elapsed}분`));
    console.log(chalk.green(`성공: ${this.stats.success}/${DOWNLOAD_TASKS.length} 작업`));
    console.log(chalk.cyan(`총 아이콘: ${this.stats.total}개`));
    if (this.stats.failed > 0) {
      console.log(chalk.red(`실패: ${this.stats.failed}개 작업`));
    }

    await this.browser.close();
  }
}

// ============================================================================
// Main
// ============================================================================

const downloader = new BatchDownloader();
downloader.run().catch(error => {
  console.error(chalk.red('\n❌ Fatal error:'), error.message);
  process.exit(1);
});
