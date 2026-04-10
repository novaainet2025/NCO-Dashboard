#!/usr/bin/env node
/**
 * Simple Iconscout Downloader
 *
 * Usage:
 *   node simple-download.js "arrow" 50
 *   node simple-download.js "ui" 100
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';

const DOWNLOAD_DIR = '/mnt/b/@@@gif 아이콘/iconscout';
const AUTH_FILE = './auth-state.json';

async function downloadIcons(query, limit = 50) {
  console.log(`\n🔍 검색어: "${query}", 최대: ${limit}개\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  // 쿠키 로드
  const authState = await fs.readJSON(AUTH_FILE);
  await context.addCookies(authState.cookies);
  console.log('✓ 쿠키 로드 완료');

  const page = await context.newPage();

  // 검색 페이지로 이동
  const searchUrl = `https://iconscout.com/search?query=${encodeURIComponent(query)}&asset=icon`;
  console.log('페이지 로딩...');
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // 출력 폴더 생성
  const outputDir = path.join(DOWNLOAD_DIR, query.replace(/\s+/g, '-'));
  await fs.ensureDir(outputDir);
  console.log(`📁 저장 폴더: ${outputDir}\n`);

  let downloaded = 0;
  let scrollCount = 0;
  const maxScrolls = 20;
  const downloadedIds = new Set();

  while (downloaded < limit && scrollCount < maxScrolls) {
    // 아이콘 링크 수집
    const iconLinks = await page.$$eval('a[href*="/icon/"]', links =>
      links.map(a => ({
        href: a.getAttribute('href'),
        name: a.querySelector('img')?.alt || a.textContent?.trim() || ''
      }))
    );

    for (const icon of iconLinks) {
      if (downloaded >= limit) break;
      if (!icon.href) continue;

      const iconId = icon.href.split('/').pop();
      if (downloadedIds.has(iconId)) continue;
      downloadedIds.add(iconId);

      try {
        // 아이콘 상세 페이지로 이동
        const iconUrl = `https://iconscout.com${icon.href}`;
        const iconPage = await context.newPage();
        await iconPage.goto(iconUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await iconPage.waitForTimeout(1000);

        // SVG 찾기
        const svg = await iconPage.$('svg.icon-preview, [class*="preview"] svg, .asset-preview svg, svg[class*="Icon"]');

        if (svg) {
          const svgContent = await svg.evaluate(el => el.outerHTML);
          const fileName = `${iconId}.svg`;
          const filePath = path.join(outputDir, fileName);

          await fs.writeFile(filePath, svgContent);
          downloaded++;
          process.stdout.write(`\r✓ 다운로드: ${downloaded}/${limit} - ${iconId}`);
        }

        await iconPage.close();
      } catch (e) {
        // 에러 무시하고 계속
      }
    }

    // 스크롤
    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
    await page.waitForTimeout(1500);
    scrollCount++;

    // Load More 버튼 클릭
    const loadMore = await page.$('button:has-text("Load More"), button:has-text("Show More")');
    if (loadMore) {
      await loadMore.click().catch(() => {});
      await page.waitForTimeout(2000);
    }
  }

  console.log(`\n\n✅ 완료! ${downloaded}개 아이콘 다운로드됨`);
  console.log(`📁 저장 위치: ${outputDir}\n`);

  await browser.close();
}

// 실행
const query = process.argv[2] || 'arrow';
const limit = parseInt(process.argv[3]) || 50;

downloadIcons(query, limit).catch(console.error);
