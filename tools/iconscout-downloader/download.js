#!/usr/bin/env node
/**
 * Iconscout Downloader v5
 *
 * 1. 검색 페이지에서 아이콘 URL 수집
 * 2. 각 아이콘 상세 페이지에서 드롭다운 열고 SVG 다운로드
 *
 * Usage:
 *   node download-v5.js "arrow" 50
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';

const DOWNLOAD_DIR = '/mnt/b/@@@gif 아이콘/iconscout';
const AUTH_FILE = './auth-state.json';

async function downloadIcons(query, limit = 50) {
  console.log(`\n🔍 검색어: "${query}", 최대: ${limit}개\n`);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    acceptDownloads: true,
  });

  // 쿠키 로드
  const authState = await fs.readJSON(AUTH_FILE);
  await context.addCookies(authState.cookies);
  console.log('✓ 쿠키 로드 완료');

  const page = await context.newPage();

  // 출력 폴더 생성
  const outputDir = path.join(DOWNLOAD_DIR, query.replace(/\s+/g, '-'));
  await fs.ensureDir(outputDir);
  console.log(`📁 저장 폴더: ${outputDir}\n`);

  // 검색 페이지로 이동
  const searchUrl = `https://iconscout.com/search?query=${encodeURIComponent(query)}&asset=icon`;
  console.log('검색 페이지 로딩...');
  await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // 기존 파일 체크
  const existingFiles = await fs.readdir(outputDir).catch(() => []);
  const downloadedIds = new Set();
  existingFiles.forEach(f => {
    const id = f.replace('.svg', '').split('-').pop();
    downloadedIds.add(id);
  });

  if (existingFiles.length > 0) {
    console.log(`기존 파일: ${existingFiles.length}개 (건너뜀)`);
  }

  let downloaded = existingFiles.length;
  let scrollCount = 0;
  const maxScrolls = Math.ceil(limit / 20) + 10;
  const collectedUrls = [];

  // 1단계: 아이콘 URL 수집
  console.log('\n📋 아이콘 URL 수집 중...');
  while (collectedUrls.length < limit && scrollCount < maxScrolls) {
    const links = await page.$$eval('a[href*="/icon/"]', anchors =>
      anchors.map(a => a.getAttribute('href')).filter(Boolean)
    );

    for (const href of links) {
      if (collectedUrls.length >= limit) break;

      const iconId = href.split('/').pop()?.split('_').pop();
      if (!iconId || downloadedIds.has(iconId)) continue;
      if (collectedUrls.find(u => u.includes(iconId))) continue;

      collectedUrls.push(href);
    }

    // 스크롤
    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
    await page.waitForTimeout(1000);
    scrollCount++;

    // Load More 버튼
    const loadMore = await page.$('button:has-text("Load More")');
    if (loadMore) {
      await loadMore.click().catch(() => {});
      await page.waitForTimeout(2000);
    }

    process.stdout.write(`\r  수집: ${collectedUrls.length}/${limit} URL`);
  }

  console.log(`\n\n📦 총 ${collectedUrls.length}개 새 아이콘 발견\n`);

  // 2단계: 각 아이콘 다운로드
  for (let i = 0; i < collectedUrls.length; i++) {
    const href = collectedUrls[i];
    const iconId = href.split('/').pop()?.split('_').pop();
    const iconName = href.split('/').pop()?.replace(`_${iconId}`, '') || 'icon';

    try {
      const iconUrl = `https://iconscout.com${href}`;
      await page.goto(iconUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(1500);

      // 메인 다운로드 버튼 클릭 (드롭다운 열기)
      const mainBtn = await page.$('button[class*="btnDownload"]');
      if (!mainBtn) {
        process.stdout.write(`\r⚠ 다운로드 버튼 없음: ${iconName}                    `);
        continue;
      }

      await mainBtn.click();
      await page.waitForTimeout(500);

      // SVG 옵션 클릭 (드롭다운 내)
      const svgOption = await page.$('button:has-text("SVG"):visible');
      if (!svgOption) {
        // 드롭다운이 안 열렸으면 다시 시도
        await mainBtn.click();
        await page.waitForTimeout(500);
      }

      // 다운로드 이벤트 대기
      const downloadPromise = page.waitForEvent('download', { timeout: 10000 });

      // SVG 버튼 클릭
      const svgBtn = await page.$('button:has-text("SVG"):visible');
      if (svgBtn) {
        await svgBtn.click();

        const download = await downloadPromise;
        const fileName = `${iconName}-${iconId}.svg`;
        const filePath = path.join(outputDir, fileName);
        await download.saveAs(filePath);

        downloaded++;
        downloadedIds.add(iconId);
        process.stdout.write(`\r✓ 다운로드: ${downloaded}/${existingFiles.length + collectedUrls.length} - ${fileName}                    `);
      } else {
        process.stdout.write(`\r⚠ SVG 옵션 없음: ${iconName}                    `);
      }
    } catch (e) {
      process.stdout.write(`\r✗ 실패: ${iconName} (${e.message.substring(0, 30)})                    `);
    }

    // 요청 간 딜레이
    await page.waitForTimeout(300);
  }

  console.log(`\n\n✅ 완료! 총 ${downloaded}개 아이콘`);
  console.log(`📁 저장 위치: ${outputDir}\n`);

  await browser.close();
}

// 실행
const query = process.argv[2] || 'arrow';
const limit = parseInt(process.argv[3]) || 50;

downloadIcons(query, limit).catch(console.error);
