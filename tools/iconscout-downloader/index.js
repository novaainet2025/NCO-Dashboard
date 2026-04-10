#!/usr/bin/env node
/**
 * Iconscout Bulk Downloader
 *
 * Usage:
 *   node index.js --query "arrow" --category "ui" --format svg --limit 100
 *   node index.js --category "business" --download-all
 *   node index.js --list-categories
 */

import axios from 'axios';
import chalk from 'chalk';
import cliProgress from 'cli-progress';
import { program } from 'commander';
import dotenv from 'dotenv';
import fs from 'fs-extra';
import path from 'path';
import pLimit from 'p-limit';

dotenv.config();

// ============================================================================
// Configuration
// ============================================================================

const CONFIG = {
  baseUrl: 'https://api.iconscout.com/v3',
  clientId: process.env.ICONSCOUT_CLIENT_ID,
  clientSecret: process.env.ICONSCOUT_CLIENT_SECRET,
  downloadDir: process.env.DOWNLOAD_DIR || './downloads',
  format: process.env.DOWNLOAD_FORMAT || 'svg',
  concurrent: parseInt(process.env.CONCURRENT_DOWNLOADS) || 5,
};

// ============================================================================
// API Client
// ============================================================================

class IconscoutAPI {
  constructor(clientId, clientSecret) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.client = axios.create({
      baseURL: CONFIG.baseUrl,
      headers: {
        'Client-ID': clientId,
        'Accept': 'application/json',
      },
    });
  }

  /**
   * Search for icons
   */
  async search(options = {}) {
    const {
      query = '',
      asset = 'icon',
      category = '',
      style = '',
      price = '',
      page = 1,
      per_page = 100,
    } = options;

    const params = new URLSearchParams({
      asset,
      page: page.toString(),
      per_page: per_page.toString(),
    });

    if (query) params.append('query', query);
    if (category) params.append('category', category);
    if (style) params.append('style', style);
    if (price) params.append('price', price);

    try {
      const response = await this.client.get(`/search?${params.toString()}`);
      return response.data;
    } catch (error) {
      this.handleError(error, 'Search failed');
      return null;
    }
  }

  /**
   * Get all items with pagination
   */
  async searchAll(options = {}) {
    const allItems = [];
    let page = 1;
    const perPage = 100;
    let hasMore = true;

    console.log(chalk.blue('\nFetching all matching icons...'));

    while (hasMore) {
      const result = await this.search({ ...options, page, per_page: perPage });

      if (!result || !result.response || !result.response.items) {
        break;
      }

      const items = result.response.items.data || result.response.items || [];
      allItems.push(...items);

      const total = result.response.items.total || items.length;
      console.log(chalk.gray(`  Page ${page}: ${items.length} items (Total: ${allItems.length}/${total})`));

      if (items.length < perPage || allItems.length >= total) {
        hasMore = false;
      } else {
        page++;
        // Rate limit protection
        await this.delay(200);
      }
    }

    return allItems;
  }

  /**
   * Download a single icon
   */
  async download(itemUuid, format = 'svg') {
    try {
      const response = await this.client.post(
        `/items/${itemUuid}/api-download`,
        { format },
        {
          headers: {
            'Client-ID': this.clientId,
            'Client-Secret': this.clientSecret,
            'Content-Type': 'application/json',
          },
        }
      );
      return response.data;
    } catch (error) {
      this.handleError(error, `Download failed for ${itemUuid}`);
      return null;
    }
  }

  /**
   * Get icon pack details
   */
  async getIconPack(packId) {
    try {
      const response = await this.client.get(`/icon-packs/${packId}`);
      return response.data;
    } catch (error) {
      this.handleError(error, `Failed to get pack ${packId}`);
      return null;
    }
  }

  /**
   * List categories
   */
  async getCategories() {
    try {
      const response = await this.client.get('/categories', {
        params: { asset: 'icon' }
      });
      return response.data;
    } catch (error) {
      this.handleError(error, 'Failed to get categories');
      return null;
    }
  }

  handleError(error, context) {
    if (error.response) {
      console.error(chalk.red(`\n${context}:`));
      console.error(chalk.red(`  Status: ${error.response.status}`));
      console.error(chalk.red(`  Message: ${JSON.stringify(error.response.data)}`));
    } else {
      console.error(chalk.red(`\n${context}: ${error.message}`));
    }
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Downloader
// ============================================================================

class IconDownloader {
  constructor(api, options = {}) {
    this.api = api;
    this.downloadDir = options.downloadDir || CONFIG.downloadDir;
    this.format = options.format || CONFIG.format;
    this.concurrent = options.concurrent || CONFIG.concurrent;
    this.stats = {
      total: 0,
      success: 0,
      failed: 0,
      skipped: 0,
    };
  }

  /**
   * Download icons based on search criteria
   */
  async downloadBySearch(searchOptions, downloadOptions = {}) {
    const { limit = Infinity, skipExisting = true } = downloadOptions;

    // Get all matching items
    let items = await this.api.searchAll(searchOptions);

    if (!items || items.length === 0) {
      console.log(chalk.yellow('\nNo items found matching criteria.'));
      return;
    }

    // Apply limit
    if (limit < items.length) {
      items = items.slice(0, limit);
      console.log(chalk.blue(`\nLimited to first ${limit} items.`));
    }

    this.stats.total = items.length;

    // Create category folder
    const categoryDir = path.join(
      this.downloadDir,
      searchOptions.category || searchOptions.query || 'all'
    );
    await fs.ensureDir(categoryDir);

    console.log(chalk.green(`\nDownloading ${items.length} icons to: ${categoryDir}`));
    console.log(chalk.gray(`Format: ${this.format} | Concurrent: ${this.concurrent}\n`));

    // Progress bar
    const progressBar = new cliProgress.SingleBar({
      format: '{bar} {percentage}% | {value}/{total} | {status}',
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
    }, cliProgress.Presets.shades_classic);

    progressBar.start(items.length, 0, { status: 'Starting...' });

    // Download with concurrency limit
    const limit_fn = pLimit(this.concurrent);
    const downloadPromises = items.map((item, index) =>
      limit_fn(() => this.downloadItem(item, categoryDir, skipExisting, progressBar))
    );

    await Promise.all(downloadPromises);

    progressBar.stop();

    // Print summary
    this.printSummary();
  }

  /**
   * Download a single item
   */
  async downloadItem(item, destDir, skipExisting, progressBar) {
    const uuid = item.uuid;
    const name = this.sanitizeFilename(item.name || item.slug || uuid);
    const filename = `${name}.${this.format}`;
    const filepath = path.join(destDir, filename);

    // Skip if exists
    if (skipExisting && await fs.pathExists(filepath)) {
      this.stats.skipped++;
      progressBar.increment({ status: `Skipped: ${name}` });
      return;
    }

    try {
      const downloadResult = await this.api.download(uuid, this.format);

      if (downloadResult && downloadResult.response && downloadResult.response.download) {
        const downloadUrl = downloadResult.response.download.url;

        // Download the actual file
        const fileResponse = await axios.get(downloadUrl, {
          responseType: 'arraybuffer'
        });

        await fs.writeFile(filepath, fileResponse.data);
        this.stats.success++;
        progressBar.increment({ status: `Downloaded: ${name}` });
      } else {
        this.stats.failed++;
        progressBar.increment({ status: `Failed: ${name}` });
      }
    } catch (error) {
      this.stats.failed++;
      progressBar.increment({ status: `Error: ${name}` });
    }

    // Small delay to avoid rate limiting
    await this.delay(100);
  }

  sanitizeFilename(name) {
    return name
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 100);
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  printSummary() {
    console.log('\n' + chalk.bold('Download Summary'));
    console.log(chalk.gray('─'.repeat(40)));
    console.log(chalk.white(`Total:    ${this.stats.total}`));
    console.log(chalk.green(`Success:  ${this.stats.success}`));
    console.log(chalk.yellow(`Skipped:  ${this.stats.skipped}`));
    console.log(chalk.red(`Failed:   ${this.stats.failed}`));
    console.log(chalk.gray('─'.repeat(40)));
  }
}

// ============================================================================
// CLI
// ============================================================================

async function main() {
  program
    .name('iconscout-downloader')
    .description('Bulk download icons from Iconscout')
    .version('1.0.0')
    .option('-q, --query <query>', 'Search query (e.g., "arrow", "user")')
    .option('-c, --category <category>', 'Category filter (e.g., "ui", "business")')
    .option('-s, --style <style>', 'Style filter (line, solid, flat, etc.)')
    .option('-f, --format <format>', 'Download format (svg, png)', 'svg')
    .option('-l, --limit <number>', 'Max icons to download', parseInt)
    .option('-o, --output <dir>', 'Output directory', './downloads')
    .option('--concurrent <number>', 'Concurrent downloads', parseInt, 5)
    .option('--list-categories', 'List available categories')
    .option('--search-only', 'Only search, do not download')
    .option('--price <price>', 'Price filter (free, premium)')
    .parse();

  const opts = program.opts();

  // Validate credentials
  if (!CONFIG.clientId || !CONFIG.clientSecret) {
    console.error(chalk.red('\nError: Missing API credentials!'));
    console.log(chalk.yellow('\nPlease set up your .env file:'));
    console.log(chalk.gray('  1. Copy .env.example to .env'));
    console.log(chalk.gray('  2. Add your Iconscout API credentials'));
    console.log(chalk.gray('  3. Get API keys from: https://iconscout.com/api'));
    process.exit(1);
  }

  const api = new IconscoutAPI(CONFIG.clientId, CONFIG.clientSecret);

  // List categories
  if (opts.listCategories) {
    console.log(chalk.blue('\nFetching categories...'));
    const categories = await api.getCategories();
    if (categories && categories.response) {
      console.log(chalk.green('\nAvailable Categories:'));
      const cats = categories.response.categories || categories.response;
      if (Array.isArray(cats)) {
        cats.forEach(cat => {
          console.log(chalk.white(`  - ${cat.name || cat.slug} (${cat.count || 'N/A'} icons)`));
        });
      } else {
        console.log(JSON.stringify(cats, null, 2));
      }
    }
    return;
  }

  // Build search options
  const searchOptions = {
    query: opts.query || '',
    category: opts.category || '',
    style: opts.style || '',
    price: opts.price || '',
  };

  // Search only
  if (opts.searchOnly) {
    console.log(chalk.blue('\nSearching...'));
    const result = await api.search({ ...searchOptions, per_page: 20 });
    if (result && result.response) {
      const items = result.response.items?.data || result.response.items || [];
      console.log(chalk.green(`\nFound ${result.response.items?.total || items.length} icons:\n`));
      items.slice(0, 20).forEach((item, i) => {
        console.log(chalk.white(`  ${i + 1}. ${item.name || item.slug} (${item.uuid})`));
      });
    }
    return;
  }

  // Require query or category for download
  if (!opts.query && !opts.category) {
    console.error(chalk.red('\nError: Please provide --query or --category'));
    program.help();
    return;
  }

  // Download
  const downloader = new IconDownloader(api, {
    downloadDir: opts.output,
    format: opts.format,
    concurrent: opts.concurrent,
  });

  await downloader.downloadBySearch(searchOptions, {
    limit: opts.limit || Infinity,
    skipExisting: true,
  });
}

main().catch(error => {
  console.error(chalk.red('\nFatal error:'), error.message);
  process.exit(1);
});
