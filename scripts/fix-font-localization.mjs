#!/usr/bin/env node
/**
 * Font Localization Fix Script
 * Downloads missing fonts from HTML inline CSS and updates paths
 */

import { readFile, writeFile, mkdir } from 'fs/promises';
import { createWriteStream } from 'fs';
import { get as httpsGet } from 'https';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function downloadFont(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = createWriteStream(destPath);
    httpsGet(url, { timeout: 30000 }, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        downloadFont(response.headers.location, destPath).then(resolve).catch(reject);
        return;
      }
      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve(destPath);
      });
    }).on('error', reject);
  });
}

async function fixFontLocalization(downloadDir) {
  console.log(`\n=== Font Localization Fix ===`);
  console.log(`Directory: ${downloadDir}\n`);

  // 1. Read index.html
  const htmlPath = join(downloadDir, 'index.html');
  let html = await readFile(htmlPath, 'utf-8');
  console.log(`HTML size: ${html.length} bytes`);

  // 2. Extract all external font URLs (Framer + Google Fonts)
  const fontPatterns = [
    /url\((https:\/\/framerusercontent\.com\/assets\/[^)]+\.woff2)\)/g,
    /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/g,
  ];
  const fontUrls = new Set();
  for (const pattern of fontPatterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      fontUrls.add(match[1]);
    }
  }
  console.log(`Found ${fontUrls.size} unique external font URLs\n`);

  // 3. Create fonts directory
  const fontsDir = join(downloadDir, 'fonts');
  await mkdir(fontsDir, { recursive: true });

  // 4. Download each font and update HTML
  let downloaded = 0;
  let failed = 0;
  const urlMap = new Map();

  for (const url of fontUrls) {
    // Handle different URL formats
    let fileName = url.split('/').pop();
    // For Google Fonts, the filename might have query params
    fileName = fileName.split('?')[0];
    const localPath = `fonts/${fileName}`;
    const fullPath = join(downloadDir, localPath);

    try {
      await downloadFont(url, fullPath);
      urlMap.set(url, localPath);
      downloaded++;
      if (downloaded % 20 === 0) {
        console.log(`Progress: ${downloaded}/${fontUrls.size} fonts downloaded`);
      }
    } catch (err) {
      failed++;
      console.error(`Failed: ${fileName} - ${err.message}`);
    }
  }

  console.log(`\nDownloaded: ${downloaded}, Failed: ${failed}`);

  // 5. Update HTML with local paths
  let replacements = 0;
  for (const [originalUrl, localPath] of urlMap) {
    const before = html.length;
    html = html.split(originalUrl).join(localPath);
    if (html.length !== before) {
      replacements++;
    }
  }

  // 6. Save updated HTML
  await writeFile(htmlPath, html, 'utf-8');
  console.log(`\nUpdated ${replacements} URL references in HTML`);
  console.log(`Saved: ${htmlPath}`);

  // 7. Verify
  const remaining = (html.match(/url\(https:\/\/framerusercontent\.com\/assets\/[^)]+\.woff2\)/g) || []).length;
  console.log(`\nRemaining external font URLs: ${remaining}`);

  return { downloaded, failed, replacements, remaining };
}

// Run
const downloadDir = process.argv[2] || '/mnt/d/NCO-Dashboard/downloads/dl-1767359041820-rb7rr6o';
fixFontLocalization(downloadDir)
  .then(result => {
    console.log('\n=== Complete ===');
    console.log(JSON.stringify(result, null, 2));
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
