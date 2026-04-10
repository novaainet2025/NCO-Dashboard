#!/usr/bin/env node
/**
 * Iconscout Playwright Downloader
 *
 * 유료 구독 계정으로 웹사이트에서 직접 아이콘을 다운로드합니다.
 *
 * Usage:
 *   node playwright-downloader.js --login              # 최초 로그인 (세션 저장)
 *   node playwright-downloader.js --category ui        # 카테고리별 다운로드
 *   node playwright-downloader.js --search "arrow"     # 검색어로 다운로드
 *   node playwright-downloader.js --pack "feather"     # 아이콘 팩 다운로드
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import { program } from 'commander';
import cliProgress from 'cli-progress';

// ============================================================================
// Configuration
// ============================================================================

const CONFIG = {
  baseUrl: 'https://iconscout.com',
  downloadDir: '/mnt/b/@@@gif 아이콘/iconscout',
  authFile: './auth-state.json',
  format: 'svg',  // svg, png
  maxIcons: 1000,
  headless: true,
  slowMo: 100,    // ms between actions
};

// ============================================================================
// Iconscout Scraper
// ============================================================================

class IconscoutScraper {
  constructor(options = {}) {
    this.config = { ...CONFIG, ...options };
    this.browser = null;
    this.context = null;
    this.page = null;
    this.downloadedCount = 0;
  }

  async init() {
    console.log(chalk.blue('\nLaunching browser...'));

    this.browser = await chromium.launch({
      headless: this.config.headless,
      slowMo: this.config.slowMo,
    });

    const contextOptions = {
      viewport: { width: 1920, height: 1080 },
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };

    this.context = await this.browser.newContext(contextOptions);

    // Load cookies using addCookies (storageState doesn't work reliably)
    if (await fs.pathExists(this.config.authFile)) {
      console.log(chalk.gray('Loading saved session...'));
      try {
        const authState = await fs.readJSON(this.config.authFile);
        if (authState.cookies && authState.cookies.length > 0) {
          // Ensure domain starts with dot for subdomain matching
          const cookies = authState.cookies.map(c => ({
            ...c,
            domain: c.domain.startsWith('.') ? c.domain : `.${c.domain}`,
          }));
          await this.context.addCookies(cookies);
          console.log(chalk.gray(`  Loaded ${cookies.length} cookies`));
        }
      } catch (e) {
        console.log(chalk.yellow(`  Warning: Could not load cookies: ${e.message}`));
      }
    }

    this.page = await this.context.newPage();

    // Set download behavior
    await fs.ensureDir(this.config.downloadDir);
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }

  /**
   * Interactive login - saves session for future use
   */
  async login() {
    console.log(chalk.yellow('\n=== Iconscout Login ==='));
    console.log(chalk.gray('브라우저에서 로그인해주세요. 완료되면 자동으로 세션이 저장됩니다.\n'));

    // Launch visible browser for login
    const browser = await chromium.launch({ headless: false });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    await page.goto('https://iconscout.com/login');

    // Wait for user to complete login
    console.log(chalk.cyan('로그인을 완료하고 메인 페이지로 이동하면 자동 감지됩니다...'));

    try {
      // Wait for successful login (dashboard or home page)
      await page.waitForURL(url => {
        const path = new URL(url).pathname;
        return path === '/' || path.includes('/dashboard') || path.includes('/icons');
      }, { timeout: 300000 }); // 5 minute timeout

      // Save authentication state
      await context.storageState({ path: this.config.authFile });
      console.log(chalk.green('\n✓ 로그인 성공! 세션이 저장되었습니다.'));
      console.log(chalk.gray(`  저장 위치: ${this.config.authFile}`));
    } catch (error) {
      console.error(chalk.red('\n로그인 시간 초과 또는 실패'));
    }

    await browser.close();
  }

  /**
   * Check if logged in
   */
  async isLoggedIn() {
    await this.page.goto(this.config.baseUrl, { waitUntil: 'networkidle' });
    await this.page.waitForTimeout(2000);

    // Check for various logged-in indicators
    const loggedInIndicators = [
      '[data-testid="user-menu"]',
      '.user-avatar',
      '.avatar-wrapper',
      '[class*="UserMenu"]',
      '[class*="user-menu"]',
      '[class*="avatar"]',
      '[class*="Avatar"]',
      '.user-dropdown',
      '[class*="UserDropdown"]',
      '[class*="profile-menu"]',
      'img[alt*="avatar"]',
      'img[alt*="profile"]',
    ];

    for (const selector of loggedInIndicators) {
      const el = await this.page.$(selector);
      if (el) {
        console.log(chalk.gray(`  Found login indicator: ${selector}`));
        return true;
      }
    }

    // Also check if we have valid cookies as fallback
    const cookies = await this.context.cookies();
    const hasSessionCookie = cookies.some(c =>
      c.name.includes('iconscout_session') ||
      c.name.includes('iconscout_token') ||
      c.name.includes('auth')
    );

    if (hasSessionCookie) {
      console.log(chalk.gray('  Found session cookies, assuming logged in'));
      return true;
    }

    return false;
  }

  /**
   * Download icons by category
   */
  async downloadByCategory(category, options = {}) {
    const { maxIcons = this.config.maxIcons, format = this.config.format } = options;

    console.log(chalk.blue(`\nDownloading category: ${category}`));

    const categoryDir = path.join(this.config.downloadDir, category);
    await fs.ensureDir(categoryDir);

    // Navigate to category page
    const url = `${this.config.baseUrl}/icons/${category}`;
    await this.page.goto(url, { waitUntil: 'networkidle' });

    await this.scrollAndCollectIcons(categoryDir, maxIcons, format);
  }

  /**
   * Download icons by search query
   */
  async downloadBySearch(query, options = {}) {
    const { maxIcons = this.config.maxIcons, format = this.config.format } = options;

    console.log(chalk.blue(`\nSearching and downloading: "${query}"`));

    const searchDir = path.join(this.config.downloadDir, query.replace(/\s+/g, '-'));
    await fs.ensureDir(searchDir);

    // Navigate to search page
    const url = `${this.config.baseUrl}/search?query=${encodeURIComponent(query)}&asset=icon`;
    await this.page.goto(url, { waitUntil: 'networkidle' });

    await this.scrollAndCollectIcons(searchDir, maxIcons, format);
  }

  /**
   * Download entire icon pack
   */
  async downloadIconPack(packName, options = {}) {
    const { format = this.config.format } = options;

    console.log(chalk.blue(`\nDownloading icon pack: ${packName}`));

    const packDir = path.join(this.config.downloadDir, `pack-${packName}`);
    await fs.ensureDir(packDir);

    // Navigate to pack page
    const url = `${this.config.baseUrl}/icon-pack/${packName}`;
    await this.page.goto(url, { waitUntil: 'networkidle' });

    // Try to find "Download All" button first
    const downloadAllBtn = await this.page.$('button:has-text("Download All"), button:has-text("Download Pack"), [data-testid="download-all"]');

    if (downloadAllBtn) {
      console.log(chalk.green('Found "Download All" button!'));
      await this.handlePackDownload(downloadAllBtn, packDir, format);
    } else {
      // Fall back to individual downloads
      console.log(chalk.yellow('No bulk download, downloading individually...'));
      await this.scrollAndCollectIcons(packDir, 9999, format);
    }
  }

  /**
   * Scroll page and collect/download icons
   */
  async scrollAndCollectIcons(destDir, maxIcons, format) {
    const downloadedSet = new Set();
    let lastHeight = 0;
    let noNewIconsCount = 0;

    // Progress bar
    const progressBar = new cliProgress.SingleBar({
      format: '{bar} {percentage}% | {value} icons | {status}',
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
    }, cliProgress.Presets.shades_classic);

    progressBar.start(maxIcons, 0, { status: 'Scanning...' });

    while (downloadedSet.size < maxIcons && noNewIconsCount < 5) {
      // Find all icon cards/items on page
      const iconElements = await this.page.$$('[data-testid="asset-card"], .asset-card, .icon-card, [class*="AssetCard"], [class*="IconCard"], a[href*="/icon/"], a[href*="/free-icon/"]');

      let newIconsThisRound = 0;

      for (const iconEl of iconElements) {
        if (downloadedSet.size >= maxIcons) break;

        try {
          // Get icon URL/ID
          const href = await iconEl.getAttribute('href');
          const iconId = href ? this.extractIconId(href) : null;

          if (!iconId || downloadedSet.has(iconId)) continue;

          // Get icon name
          const nameEl = await iconEl.$('[class*="name"], [class*="title"], h3, h4, span');
          const iconName = nameEl ? await nameEl.textContent() : iconId;
          const safeName = this.sanitizeFilename(iconName || iconId);

          const filepath = path.join(destDir, `${safeName}.${format}`);

          // Skip if already downloaded
          if (await fs.pathExists(filepath)) {
            downloadedSet.add(iconId);
            continue;
          }

          // Click to open detail/download modal
          await iconEl.click();
          await this.page.waitForTimeout(500);

          // Try to download
          const downloaded = await this.downloadCurrentIcon(filepath, format);

          if (downloaded) {
            downloadedSet.add(iconId);
            newIconsThisRound++;
            progressBar.update(downloadedSet.size, { status: safeName });
          }

          // Close modal if open
          await this.closeModal();
          await this.page.waitForTimeout(200);

        } catch (error) {
          // Skip failed icons
          continue;
        }
      }

      if (newIconsThisRound === 0) {
        noNewIconsCount++;
      } else {
        noNewIconsCount = 0;
      }

      // Scroll down
      const currentHeight = await this.page.evaluate(() => document.body.scrollHeight);
      if (currentHeight === lastHeight) {
        noNewIconsCount++;
      }
      lastHeight = currentHeight;

      await this.page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await this.page.waitForTimeout(1000);

      // Check for "Load More" button
      const loadMoreBtn = await this.page.$('button:has-text("Load More"), button:has-text("Show More"), [data-testid="load-more"]');
      if (loadMoreBtn) {
        await loadMoreBtn.click();
        await this.page.waitForTimeout(1500);
        noNewIconsCount = 0;
      }
    }

    progressBar.stop();
    console.log(chalk.green(`\n✓ Downloaded ${downloadedSet.size} icons to ${destDir}`));
  }

  /**
   * Download the currently opened icon
   */
  async downloadCurrentIcon(filepath, format) {
    try {
      // Wait for modal/detail view
      await this.page.waitForTimeout(300);

      // Find download button
      const downloadBtn = await this.page.$([
        'button:has-text("Download")',
        'button:has-text("Free Download")',
        '[data-testid="download-button"]',
        '[class*="download-btn"]',
        '[class*="DownloadButton"]',
        'a[download]',
      ].join(', '));

      if (!downloadBtn) {
        // Try alternate: right-click save on SVG
        const svgEl = await this.page.$('svg.icon-preview, [class*="preview"] svg, .asset-preview svg');
        if (svgEl && format === 'svg') {
          const svgContent = await svgEl.evaluate(el => el.outerHTML);
          await fs.writeFile(filepath, svgContent);
          return true;
        }
        return false;
      }

      // Check if format selector exists
      const formatSelector = await this.page.$('[data-testid="format-select"], select[name="format"], [class*="format-dropdown"]');
      if (formatSelector) {
        await formatSelector.selectOption(format.toUpperCase());
        await this.page.waitForTimeout(200);
      }

      // Setup download handler
      const [download] = await Promise.all([
        this.page.waitForEvent('download', { timeout: 10000 }).catch(() => null),
        downloadBtn.click(),
      ]);

      if (download) {
        await download.saveAs(filepath);
        return true;
      }

      // Alternative: check for direct SVG/PNG in response
      return false;

    } catch (error) {
      return false;
    }
  }

  /**
   * Handle pack download
   */
  async handlePackDownload(downloadBtn, destDir, format) {
    // Check for format selector
    const formatSelector = await this.page.$('select[name="format"], [class*="format"]');
    if (formatSelector) {
      await formatSelector.selectOption(format.toUpperCase());
    }

    console.log(chalk.cyan('Starting pack download...'));

    const [download] = await Promise.all([
      this.page.waitForEvent('download', { timeout: 60000 }),
      downloadBtn.click(),
    ]);

    if (download) {
      const zipPath = path.join(destDir, 'pack.zip');
      await download.saveAs(zipPath);
      console.log(chalk.green(`✓ Pack downloaded to ${zipPath}`));
      console.log(chalk.gray('  Unzip manually or use: unzip pack.zip'));
    }
  }

  /**
   * Close any open modal
   */
  async closeModal() {
    const closeBtn = await this.page.$([
      'button[aria-label="Close"]',
      'button:has-text("Close")',
      '[data-testid="modal-close"]',
      '[class*="close-btn"]',
      '[class*="CloseButton"]',
      '.modal-overlay',
    ].join(', '));

    if (closeBtn) {
      await closeBtn.click().catch(() => {});
    }

    // Press Escape as fallback
    await this.page.keyboard.press('Escape').catch(() => {});
  }

  extractIconId(href) {
    if (!href) return null;
    // /icon/arrow-123456 or /free-icon/arrow-123456
    const match = href.match(/\/(?:free-)?icon\/([^/?]+)/);
    return match ? match[1] : null;
  }

  sanitizeFilename(name) {
    return name
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 80);
  }
}

// ============================================================================
// CLI
// ============================================================================

async function main() {
  program
    .name('iconscout-playwright')
    .description('Playwright-based Iconscout downloader (for paid subscribers)')
    .version('1.0.0')
    .option('--login', 'Interactive login (saves session)')
    .option('-c, --category <name>', 'Download by category')
    .option('-s, --search <query>', 'Download by search query')
    .option('-p, --pack <name>', 'Download icon pack')
    .option('-f, --format <format>', 'Format: svg or png', 'svg')
    .option('-l, --limit <number>', 'Max icons to download', parseInt, 500)
    .option('-o, --output <dir>', 'Output directory', './downloads')
    .option('--headed', 'Run with visible browser')
    .option('--slow', 'Slow mode for debugging')
    .parse();

  const opts = program.opts();

  const scraper = new IconscoutScraper({
    downloadDir: opts.output,
    format: opts.format,
    maxIcons: opts.limit,
    headless: !opts.headed,
    slowMo: opts.slow ? 500 : 100,
  });

  try {
    // Login mode
    if (opts.login) {
      await scraper.login();
      return;
    }

    await scraper.init();

    // Check login status
    const loggedIn = await scraper.isLoggedIn();
    if (!loggedIn) {
      console.log(chalk.yellow('\n⚠ 로그인이 필요합니다.'));
      console.log(chalk.gray('  먼저 실행: node playwright-downloader.js --login'));
      await scraper.close();
      return;
    }

    console.log(chalk.green('✓ 로그인 확인됨'));

    // Execute requested action
    if (opts.category) {
      await scraper.downloadByCategory(opts.category, {
        maxIcons: opts.limit,
        format: opts.format,
      });
    } else if (opts.search) {
      await scraper.downloadBySearch(opts.search, {
        maxIcons: opts.limit,
        format: opts.format,
      });
    } else if (opts.pack) {
      await scraper.downloadIconPack(opts.pack, {
        format: opts.format,
      });
    } else {
      console.log(chalk.yellow('\n옵션을 지정해주세요:'));
      console.log(chalk.gray('  --category <name>  카테고리별 다운로드'));
      console.log(chalk.gray('  --search <query>   검색어로 다운로드'));
      console.log(chalk.gray('  --pack <name>      아이콘 팩 다운로드'));
      program.help();
    }

  } catch (error) {
    console.error(chalk.red('\nError:'), error.message);
  } finally {
    await scraper.close();
  }
}

main();
