#!/usr/bin/env node
/**
 * Batch Download - Download icons from multiple categories
 *
 * Usage:
 *   node batch-download.js
 *
 * Configure categories in the CATEGORIES array below
 */

import { spawn } from 'child_process';
import chalk from 'chalk';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// Configuration - Add your desired categories here
// ============================================================================

const CATEGORIES = [
  // UI & Interface
  { name: 'ui', query: '', limit: 500 },
  { name: 'interface', query: '', limit: 500 },
  { name: 'arrow', query: 'arrow', limit: 200 },
  { name: 'button', query: 'button', limit: 200 },

  // Business & Finance
  { name: 'business', query: '', limit: 500 },
  { name: 'finance', query: '', limit: 300 },
  { name: 'money', query: 'money', limit: 200 },
  { name: 'chart', query: 'chart', limit: 200 },

  // Technology
  { name: 'technology', query: '', limit: 500 },
  { name: 'computer', query: 'computer', limit: 200 },
  { name: 'mobile', query: 'mobile', limit: 200 },
  { name: 'cloud', query: 'cloud', limit: 200 },

  // Social & Communication
  { name: 'social', query: '', limit: 300 },
  { name: 'communication', query: '', limit: 300 },
  { name: 'email', query: 'email', limit: 100 },
  { name: 'chat', query: 'chat', limit: 100 },

  // Media
  { name: 'media', query: '', limit: 300 },
  { name: 'music', query: 'music', limit: 200 },
  { name: 'video', query: 'video', limit: 200 },
  { name: 'camera', query: 'camera', limit: 100 },

  // E-commerce
  { name: 'ecommerce', query: '', limit: 300 },
  { name: 'shopping', query: 'shopping', limit: 200 },
  { name: 'cart', query: 'cart', limit: 100 },

  // Files & Documents
  { name: 'file', query: 'file', limit: 200 },
  { name: 'document', query: 'document', limit: 200 },
  { name: 'folder', query: 'folder', limit: 100 },

  // Navigation
  { name: 'navigation', query: '', limit: 200 },
  { name: 'map', query: 'map', limit: 100 },
  { name: 'location', query: 'location', limit: 100 },

  // Users & People
  { name: 'user', query: 'user', limit: 200 },
  { name: 'people', query: 'people', limit: 200 },
  { name: 'avatar', query: 'avatar', limit: 100 },

  // Settings & Tools
  { name: 'settings', query: 'settings', limit: 200 },
  { name: 'tool', query: 'tool', limit: 200 },
  { name: 'gear', query: 'gear', limit: 100 },

  // Miscellaneous
  { name: 'weather', query: 'weather', limit: 100 },
  { name: 'food', query: 'food', limit: 200 },
  { name: 'health', query: 'health', limit: 200 },
  { name: 'education', query: 'education', limit: 200 },
  { name: 'nature', query: 'nature', limit: 200 },
];

// Download settings
const SETTINGS = {
  format: 'svg',           // svg or png
  concurrent: 5,           // concurrent downloads per category
  outputDir: './downloads',
  delayBetweenCategories: 2000, // ms delay between categories
};

// ============================================================================
// Batch Downloader
// ============================================================================

async function downloadCategory(category) {
  return new Promise((resolve, reject) => {
    const args = [
      'index.js',
      '--format', SETTINGS.format,
      '--concurrent', SETTINGS.concurrent.toString(),
      '--output', SETTINGS.outputDir,
    ];

    if (category.query) {
      args.push('--query', category.query);
    }
    if (category.name && !category.query) {
      args.push('--category', category.name);
    }
    if (category.limit) {
      args.push('--limit', category.limit.toString());
    }

    console.log(chalk.blue(`\nRunning: node ${args.join(' ')}`));

    const child = spawn('node', args, {
      cwd: __dirname,
      stdio: 'inherit',
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Process exited with code ${code}`));
      }
    });

    child.on('error', reject);
  });
}

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log(chalk.bold.green('\n=== Iconscout Batch Downloader ===\n'));
  console.log(chalk.gray(`Categories to download: ${CATEGORIES.length}`));
  console.log(chalk.gray(`Output directory: ${SETTINGS.outputDir}`));
  console.log(chalk.gray(`Format: ${SETTINGS.format}`));

  const startTime = Date.now();
  const results = {
    success: [],
    failed: [],
  };

  for (let i = 0; i < CATEGORIES.length; i++) {
    const category = CATEGORIES[i];
    console.log(chalk.bold.yellow(`\n[${ i + 1}/${CATEGORIES.length}] Downloading: ${category.name}`));
    console.log(chalk.gray('─'.repeat(50)));

    try {
      await downloadCategory(category);
      results.success.push(category.name);
    } catch (error) {
      console.error(chalk.red(`Failed to download ${category.name}: ${error.message}`));
      results.failed.push(category.name);
    }

    // Delay between categories
    if (i < CATEGORIES.length - 1) {
      console.log(chalk.gray(`\nWaiting ${SETTINGS.delayBetweenCategories / 1000}s before next category...`));
      await delay(SETTINGS.delayBetweenCategories);
    }
  }

  // Summary
  const elapsed = Math.round((Date.now() - startTime) / 1000 / 60);
  console.log(chalk.bold.green('\n\n=== Batch Download Complete ==='));
  console.log(chalk.gray('─'.repeat(50)));
  console.log(chalk.white(`Total time: ${elapsed} minutes`));
  console.log(chalk.green(`Successful: ${results.success.length}`));
  console.log(chalk.red(`Failed: ${results.failed.length}`));

  if (results.failed.length > 0) {
    console.log(chalk.red(`\nFailed categories: ${results.failed.join(', ')}`));
  }

  // Count downloaded files
  const downloadDir = path.resolve(SETTINGS.outputDir);
  if (await fs.pathExists(downloadDir)) {
    const categories = await fs.readdir(downloadDir);
    let totalFiles = 0;
    for (const cat of categories) {
      const catPath = path.join(downloadDir, cat);
      const stat = await fs.stat(catPath);
      if (stat.isDirectory()) {
        const files = await fs.readdir(catPath);
        totalFiles += files.length;
      }
    }
    console.log(chalk.green(`\nTotal files downloaded: ${totalFiles}`));
  }
}

main().catch(error => {
  console.error(chalk.red('\nFatal error:'), error.message);
  process.exit(1);
});
