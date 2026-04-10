/**
 * NCO Web Downloader - Test Sites Download Script
 * 14개 테스트 사이트 다운로드 및 검증
 */

import { chromium, Browser, Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as http from 'http';

interface DownloadResult {
  url: string;
  status: 'success' | 'failed' | 'pending';
  downloadDir: string;
  filesCount: number;
  duration: number;
  error?: string;
}

interface ResourceInfo {
  url: string;
  type: 'html' | 'css' | 'js' | 'image' | 'font' | 'other';
  localPath: string;
}

const TEST_SITES = {
  webflow: [
    'https://congra-temlis.webflow.io/',
    'https://oxbridge-template.webflow.io/',
    'https://vrtxs.webflow.io/',
    'https://awakeagency.webflow.io/',
    'https://vistraa.webflow.io/',
    'https://unusually.webflow.io/',
    'https://kitpro-audrey.webflow.io/',
    'https://ritovex.webflow.io/',
  ],
  framer: [
    'https://wallettemplate.framer.website/',
    'https://fitflow-template.framer.website/',
    'https://cryptix.framer.website/',
    'https://fizens.framer.ai/',
    'https://viral-sma.framer.website/',
    'https://pearl.framer.website/',
  ],
};

const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads', 'test-sites');

async function ensureDir(dir: string): Promise<void> {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getSiteName(url: string): string {
  const hostname = new URL(url).hostname;
  return hostname.replace(/\./g, '_');
}

async function downloadFile(url: string, destPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    const protocol = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(destPath);

    protocol.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        if (redirectUrl) {
          downloadFile(redirectUrl, destPath).then(resolve);
          return;
        }
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve(true);
      });
    }).on('error', (err) => {
      fs.unlink(destPath, () => {});
      console.error(`  Download error for ${url}: ${err.message}`);
      resolve(false);
    });
  });
}

async function extractResources(page: Page, baseUrl: string): Promise<ResourceInfo[]> {
  const resources: ResourceInfo[] = [];
  const baseUrlObj = new URL(baseUrl);

  // Extract from HTML
  const urls = await page.evaluate(() => {
    const collected: { url: string; type: string }[] = [];

    // Images
    document.querySelectorAll('img[src]').forEach((img) => {
      collected.push({ url: (img as HTMLImageElement).src, type: 'image' });
    });

    // CSS
    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      collected.push({ url: (link as HTMLLinkElement).href, type: 'css' });
    });

    // Scripts
    document.querySelectorAll('script[src]').forEach((script) => {
      collected.push({ url: (script as HTMLScriptElement).src, type: 'js' });
    });

    // Fonts (from CSS)
    const styles = Array.from(document.styleSheets);
    styles.forEach((sheet) => {
      try {
        const rules = Array.from(sheet.cssRules || []);
        rules.forEach((rule) => {
          if (rule instanceof CSSFontFaceRule) {
            const match = rule.cssText.match(/url\(['"]?([^'"]+)['"]?\)/g);
            if (match) {
              match.forEach((m) => {
                const url = m.replace(/url\(['"]?/, '').replace(/['"]?\)/, '');
                collected.push({ url, type: 'font' });
              });
            }
          }
        });
      } catch (e) {
        // Cross-origin stylesheet
      }
    });

    return collected;
  });

  for (const { url, type } of urls) {
    try {
      const urlObj = new URL(url, baseUrl);
      const pathname = urlObj.pathname;
      const localPath = pathname.startsWith('/') ? pathname.slice(1) : pathname;

      resources.push({
        url: urlObj.href,
        type: type as ResourceInfo['type'],
        localPath: localPath || 'index.html',
      });
    } catch (e) {
      // Invalid URL
    }
  }

  return resources;
}

async function downloadSite(browser: Browser, url: string): Promise<DownloadResult> {
  const startTime = Date.now();
  const siteName = getSiteName(url);
  const siteDir = path.join(DOWNLOADS_DIR, siteName);

  console.log(`\n📥 Downloading: ${url}`);
  console.log(`   → ${siteDir}`);

  try {
    await ensureDir(siteDir);
    await ensureDir(path.join(siteDir, 'images'));
    await ensureDir(path.join(siteDir, 'css'));
    await ensureDir(path.join(siteDir, 'js'));
    await ensureDir(path.join(siteDir, 'fonts'));

    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      viewport: { width: 1920, height: 1080 },
    });

    const page = await context.newPage();

    // Navigate and wait for network idle
    await page.goto(url, {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    // Wait for animations to complete
    await page.waitForTimeout(2000);

    // Get HTML content
    const html = await page.content();
    fs.writeFileSync(path.join(siteDir, 'index.html'), html, 'utf-8');

    // Take screenshot
    await page.screenshot({
      path: path.join(siteDir, 'screenshot.png'),
      fullPage: true
    });

    // Extract and download resources
    const resources = await extractResources(page, url);
    let downloadedCount = 1; // index.html

    console.log(`   Found ${resources.length} resources`);

    for (const resource of resources.slice(0, 50)) { // Limit to 50 resources for speed
      try {
        let localDir = siteDir;
        if (resource.type === 'image') localDir = path.join(siteDir, 'images');
        else if (resource.type === 'css') localDir = path.join(siteDir, 'css');
        else if (resource.type === 'js') localDir = path.join(siteDir, 'js');
        else if (resource.type === 'font') localDir = path.join(siteDir, 'fonts');

        const fileName = path.basename(resource.localPath) || `resource_${downloadedCount}`;
        const destPath = path.join(localDir, fileName);

        if (!fs.existsSync(destPath)) {
          const success = await downloadFile(resource.url, destPath);
          if (success) downloadedCount++;
        }
      } catch (e) {
        // Skip failed resources
      }
    }

    await context.close();

    const duration = Date.now() - startTime;
    console.log(`   ✅ Downloaded ${downloadedCount} files in ${(duration / 1000).toFixed(1)}s`);

    return {
      url,
      status: 'success',
      downloadDir: siteDir,
      filesCount: downloadedCount,
      duration,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.log(`   ❌ Failed: ${errorMessage}`);

    return {
      url,
      status: 'failed',
      downloadDir: siteDir,
      filesCount: 0,
      duration,
      error: errorMessage,
    };
  }
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║     NCO Web Downloader - Test Sites Download               ║');
  console.log('║     14개 테스트 사이트 다운로드                            ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  await ensureDir(DOWNLOADS_DIR);

  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const results: DownloadResult[] = [];

  // Download Webflow sites
  console.log('\n═══ Webflow Sites (8) ═══');
  for (const url of TEST_SITES.webflow) {
    const result = await downloadSite(browser, url);
    results.push(result);
  }

  // Download Framer sites
  console.log('\n═══ Framer Sites (6) ═══');
  for (const url of TEST_SITES.framer) {
    const result = await downloadSite(browser, url);
    results.push(result);
  }

  await browser.close();

  // Summary
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                    DOWNLOAD SUMMARY                        ║');
  console.log('╚════════════════════════════════════════════════════════════╝');

  const successful = results.filter(r => r.status === 'success');
  const failed = results.filter(r => r.status === 'failed');

  console.log(`\n✅ Successful: ${successful.length}/14`);
  console.log(`❌ Failed: ${failed.length}/14`);

  if (failed.length > 0) {
    console.log('\nFailed sites:');
    failed.forEach(r => console.log(`  - ${r.url}: ${r.error}`));
  }

  console.log('\nDownloaded sites:');
  successful.forEach(r => {
    console.log(`  - ${getSiteName(r.url)}: ${r.filesCount} files`);
  });

  // Save results
  const resultsPath = path.join(DOWNLOADS_DIR, 'download-results.json');
  fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2), 'utf-8');
  console.log(`\nResults saved to: ${resultsPath}`);

  return results;
}

main().catch(console.error);
