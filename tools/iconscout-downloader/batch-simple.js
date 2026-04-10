#!/usr/bin/env node
/**
 * Batch Iconscout Downloader
 *
 * 여러 카테고리를 순차적으로 다운로드합니다.
 *
 * Usage:
 *   node batch-simple.js
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';

const DOWNLOAD_DIR = '/mnt/b/@@@gif 아이콘/iconscout';
const AUTH_FILE = './auth-state.json';

// ============================================================================
// 다운로드할 카테고리/검색어 설정
// ============================================================================
const DOWNLOADS = [
  // UI & Interface
  { query: 'arrow', limit: 200 },
  { query: 'button', limit: 100 },
  { query: 'menu', limit: 100 },
  { query: 'navigation', limit: 100 },
  { query: 'checkbox', limit: 50 },
  { query: 'radio button', limit: 50 },
  { query: 'toggle', limit: 50 },
  { query: 'slider', limit: 50 },

  // Business
  { query: 'chart', limit: 100 },
  { query: 'graph', limit: 100 },
  { query: 'money', limit: 100 },
  { query: 'dollar', limit: 50 },
  { query: 'finance', limit: 100 },
  { query: 'bank', limit: 50 },

  // Technology
  { query: 'computer', limit: 100 },
  { query: 'laptop', limit: 50 },
  { query: 'mobile', limit: 100 },
  { query: 'phone', limit: 100 },
  { query: 'cloud', limit: 100 },
  { query: 'server', limit: 50 },
  { query: 'database', limit: 50 },
  { query: 'code', limit: 50 },

  // Social & Communication
  { query: 'email', limit: 100 },
  { query: 'chat', limit: 100 },
  { query: 'message', limit: 100 },
  { query: 'notification', limit: 50 },
  { query: 'social media', limit: 100 },

  // Media
  { query: 'music', limit: 100 },
  { query: 'video', limit: 100 },
  { query: 'camera', limit: 100 },
  { query: 'image', limit: 100 },
  { query: 'photo', limit: 50 },
  { query: 'play', limit: 50 },
  { query: 'pause', limit: 30 },

  // E-commerce
  { query: 'cart', limit: 100 },
  { query: 'shopping', limit: 100 },
  { query: 'payment', limit: 50 },
  { query: 'credit card', limit: 50 },
  { query: 'bag', limit: 50 },

  // Files & Documents
  { query: 'file', limit: 150 },
  { query: 'folder', limit: 100 },
  { query: 'document', limit: 100 },
  { query: 'pdf', limit: 30 },
  { query: 'download', limit: 50 },
  { query: 'upload', limit: 50 },

  // Users & People
  { query: 'user', limit: 150 },
  { query: 'avatar', limit: 100 },
  { query: 'profile', limit: 50 },
  { query: 'team', limit: 50 },
  { query: 'people', limit: 100 },

  // Settings & Security
  { query: 'settings', limit: 100 },
  { query: 'gear', limit: 50 },
  { query: 'lock', limit: 100 },
  { query: 'key', limit: 50 },
  { query: 'security', limit: 100 },
  { query: 'shield', limit: 50 },

  // Actions
  { query: 'search', limit: 100 },
  { query: 'edit', limit: 100 },
  { query: 'delete', limit: 50 },
  { query: 'add', limit: 50 },
  { query: 'remove', limit: 30 },
  { query: 'save', limit: 50 },
  { query: 'close', limit: 50 },
  { query: 'check', limit: 100 },

  // Others
  { query: 'home', limit: 100 },
  { query: 'star', limit: 100 },
  { query: 'heart', limit: 100 },
  { query: 'calendar', limit: 100 },
  { query: 'clock', limit: 100 },
  { query: 'location', limit: 100 },
  { query: 'map', limit: 50 },
  { query: 'weather', limit: 100 },
  { query: 'sun', limit: 50 },
  { query: 'moon', limit: 50 },
];

async function downloadCategory(context, query, limit) {
  const page = await context.newPage();
  const outputDir = path.join(DOWNLOAD_DIR, query.replace(/\s+/g, '-'));
  await fs.ensureDir(outputDir);

  // 검색 페이지로 이동
  const searchUrl = `https://iconscout.com/search?query=${encodeURIComponent(query)}&asset=icon`;
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  let downloaded = 0;
  let scrollCount = 0;
  const maxScrolls = Math.ceil(limit / 20) + 5;
  const downloadedIds = new Set();

  // 기존 파일 체크
  const existingFiles = await fs.readdir(outputDir).catch(() => []);
  existingFiles.forEach(f => downloadedIds.add(f.replace('.svg', '')));

  while (downloaded < limit && scrollCount < maxScrolls) {
    const iconLinks = await page.$$eval('a[href*="/icon/"]', links =>
      links.map(a => a.getAttribute('href')).filter(Boolean)
    );

    for (const href of iconLinks) {
      if (downloaded >= limit) break;

      const iconId = href.split('/').pop();
      if (downloadedIds.has(iconId)) continue;
      downloadedIds.add(iconId);

      try {
        const iconUrl = `https://iconscout.com${href}`;
        const iconPage = await context.newPage();
        await iconPage.goto(iconUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await iconPage.waitForTimeout(800);

        const svg = await iconPage.$('svg.icon-preview, [class*="preview"] svg, .asset-preview svg, svg[class*="Icon"]');

        if (svg) {
          const svgContent = await svg.evaluate(el => el.outerHTML);
          const filePath = path.join(outputDir, `${iconId}.svg`);
          await fs.writeFile(filePath, svgContent);
          downloaded++;
          process.stdout.write(`\r  다운로드: ${downloaded}/${limit}`);
        }

        await iconPage.close();
      } catch (e) {
        // 에러 무시
      }
    }

    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
    await page.waitForTimeout(1000);
    scrollCount++;

    const loadMore = await page.$('button:has-text("Load More")');
    if (loadMore) {
      await loadMore.click().catch(() => {});
      await page.waitForTimeout(1500);
    }
  }

  await page.close();
  return downloaded;
}

async function main() {
  console.log('\n═══════════════════════════════════════════════════');
  console.log('       Iconscout 배치 다운로더');
  console.log('═══════════════════════════════════════════════════\n');
  console.log(`📁 저장 위치: ${DOWNLOAD_DIR}`);
  console.log(`📦 카테고리: ${DOWNLOADS.length}개`);
  console.log(`📊 예상 아이콘: ${DOWNLOADS.reduce((sum, d) => sum + d.limit, 0)}개\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  // 쿠키 로드
  const authState = await fs.readJSON(AUTH_FILE);
  await context.addCookies(authState.cookies);
  console.log('✓ 로그인 세션 로드 완료\n');

  const startTime = Date.now();
  let totalDownloaded = 0;

  for (let i = 0; i < DOWNLOADS.length; i++) {
    const { query, limit } = DOWNLOADS[i];
    console.log(`[${i + 1}/${DOWNLOADS.length}] "${query}" (최대 ${limit}개)`);

    try {
      const count = await downloadCategory(context, query, limit);
      totalDownloaded += count;
      console.log(`\n  ✓ ${count}개 완료\n`);
    } catch (e) {
      console.log(`\n  ✗ 오류: ${e.message}\n`);
    }

    // 카테고리 간 휴식
    if (i < DOWNLOADS.length - 1) {
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  const elapsed = Math.round((Date.now() - startTime) / 1000 / 60);
  await browser.close();

  console.log('\n═══════════════════════════════════════════════════');
  console.log(`  ✅ 배치 다운로드 완료!`);
  console.log(`  📊 총 ${totalDownloaded}개 아이콘`);
  console.log(`  ⏱️  소요 시간: ${elapsed}분`);
  console.log(`  📁 저장 위치: ${DOWNLOAD_DIR}`);
  console.log('═══════════════════════════════════════════════════\n');
}

main().catch(console.error);
