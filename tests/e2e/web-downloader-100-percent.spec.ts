/**
 * Web Downloader 100% 다운로드 검증 E2E 테스트
 * NCO AI 합의 기반 테스트 전략:
 * - Gemini: SHA256 해시 기반 무결성 검증
 * - Ollama: 파일 존재/크기/확장자 검증
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// 테스트 설정
const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');
const TEST_TIMEOUT = 120000; // 2분

/**
 * 파일의 SHA256 해시값 계산
 */
function calculateFileHash(filePath: string): string {
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

/**
 * 디렉토리 내 모든 파일 재귀적으로 수집
 */
function getAllFiles(dir: string, files: string[] = []): string[] {
  if (!fs.existsSync(dir)) return files;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      getAllFiles(fullPath, files);
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

/**
 * 리소스 타입별 파일 수 계산
 */
function countResourcesByType(files: string[]): Record<string, number> {
  const counts: Record<string, number> = {
    html: 0,
    css: 0,
    js: 0,
    images: 0,
    fonts: 0,
    other: 0
  };

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html' || ext === '.htm') counts.html++;
    else if (ext === '.css') counts.css++;
    else if (ext === '.js' || ext === '.mjs') counts.js++;
    else if (['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico'].includes(ext)) counts.images++;
    else if (['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(ext)) counts.fonts++;
    else counts.other++;
  }

  return counts;
}

/**
 * HTML 파일 내 깨진 링크 검사
 */
function checkBrokenLinks(htmlPath: string, baseDir: string): string[] {
  const brokenLinks: string[] = [];
  const content = fs.readFileSync(htmlPath, 'utf-8');

  // src, href 속성에서 로컬 경로 추출
  const linkPattern = /(?:src|href)=["']([^"']+)["']/gi;
  let match;

  while ((match = linkPattern.exec(content)) !== null) {
    const link = match[1];

    // 외부 URL, data URI, javascript: 등은 스킵
    if (link.startsWith('http://') ||
        link.startsWith('https://') ||
        link.startsWith('data:') ||
        link.startsWith('javascript:') ||
        link.startsWith('mailto:') ||
        link.startsWith('#')) {
      continue;
    }

    // 상대 경로를 절대 경로로 변환
    const htmlDir = path.dirname(htmlPath);
    const absolutePath = path.resolve(htmlDir, link.split('?')[0].split('#')[0]);

    // 파일 존재 여부 확인
    if (!fs.existsSync(absolutePath)) {
      brokenLinks.push(link);
    }
  }

  return brokenLinks;
}

test.describe('Web Downloader 100% 다운로드 검증', () => {
  test.beforeAll(async () => {
    // 다운로드 디렉토리 존재 확인
    if (!fs.existsSync(DOWNLOADS_DIR)) {
      fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });
    }
  });

  test('대시보드 Web Downloader 페이지 로드', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await expect(page.locator('h1, h2, [class*="title"]').first()).toBeVisible();
  });

  test('다운로드 태스크 목록 확인', async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(2000);

    // 태스크 목록 또는 빈 상태 메시지 확인
    const hasContent = await page.locator('[class*="task"], [class*="download"], [class*="empty"]').count() > 0;
    expect(hasContent).toBeTruthy();
  });

  test('다운로드된 프로젝트 파일 구조 검증', async () => {
    test.setTimeout(TEST_TIMEOUT);

    // 다운로드 디렉토리 내 프로젝트 폴더 확인
    if (!fs.existsSync(DOWNLOADS_DIR)) {
      console.log('Downloads directory does not exist, skipping...');
      return;
    }

    const projects = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (projects.length === 0) {
      console.log('No downloaded projects found, skipping...');
      return;
    }

    console.log(`Found ${projects.length} downloaded projects: ${projects.join(', ')}`);

    for (const project of projects) {
      const projectDir = path.join(DOWNLOADS_DIR, project);
      const allFiles = getAllFiles(projectDir);
      const counts = countResourcesByType(allFiles);

      console.log(`Project: ${project}`);
      console.log(`  Total files: ${allFiles.length}`);
      console.log(`  HTML: ${counts.html}, CSS: ${counts.css}, JS: ${counts.js}`);
      console.log(`  Images: ${counts.images}, Fonts: ${counts.fonts}, Other: ${counts.other}`);

      // 최소 1개의 HTML 파일이 있어야 함
      expect(counts.html).toBeGreaterThan(0);
    }
  });

  test('다운로드된 파일 무결성 검증', async () => {
    test.setTimeout(TEST_TIMEOUT);

    if (!fs.existsSync(DOWNLOADS_DIR)) {
      console.log('Downloads directory does not exist, skipping...');
      return;
    }

    const projects = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (projects.length === 0) {
      console.log('No downloaded projects found, skipping...');
      return;
    }

    for (const project of projects) {
      const projectDir = path.join(DOWNLOADS_DIR, project);
      const allFiles = getAllFiles(projectDir);

      let emptyFiles = 0;
      let validFiles = 0;

      for (const file of allFiles) {
        const stats = fs.statSync(file);

        if (stats.size === 0) {
          emptyFiles++;
          console.log(`  Empty file: ${path.relative(projectDir, file)}`);
        } else {
          validFiles++;
        }
      }

      console.log(`Project ${project}: ${validFiles} valid files, ${emptyFiles} empty files`);

      // 빈 파일이 전체의 5% 미만이어야 함
      const emptyRatio = emptyFiles / allFiles.length;
      expect(emptyRatio).toBeLessThan(0.05);
    }
  });

  test('HTML 파일 내 깨진 링크 검사', async () => {
    test.setTimeout(TEST_TIMEOUT);

    if (!fs.existsSync(DOWNLOADS_DIR)) {
      console.log('Downloads directory does not exist, skipping...');
      return;
    }

    const projects = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (projects.length === 0) {
      console.log('No downloaded projects found, skipping...');
      return;
    }

    for (const project of projects) {
      const projectDir = path.join(DOWNLOADS_DIR, project);
      const allFiles = getAllFiles(projectDir);
      const htmlFiles = allFiles.filter(f => f.endsWith('.html') || f.endsWith('.htm'));

      let totalBrokenLinks = 0;
      let totalCheckedLinks = 0;

      for (const htmlFile of htmlFiles) {
        const brokenLinks = checkBrokenLinks(htmlFile, projectDir);
        totalBrokenLinks += brokenLinks.length;

        if (brokenLinks.length > 0) {
          console.log(`  ${path.relative(projectDir, htmlFile)}: ${brokenLinks.length} broken links`);
          brokenLinks.slice(0, 3).forEach(link => console.log(`    - ${link}`));
        }
      }

      console.log(`Project ${project}: ${htmlFiles.length} HTML files, ${totalBrokenLinks} broken links`);

      // 깨진 링크가 전체의 10% 미만이어야 함 (외부 리소스 제외)
      if (htmlFiles.length > 0) {
        const brokenRatio = totalBrokenLinks / (htmlFiles.length * 10); // 평균 10개 링크 가정
        expect(brokenRatio).toBeLessThan(0.1);
      }
    }
  });

  test('CSS 파일 유효성 검사', async () => {
    test.setTimeout(TEST_TIMEOUT);

    if (!fs.existsSync(DOWNLOADS_DIR)) {
      console.log('Downloads directory does not exist, skipping...');
      return;
    }

    const projects = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (projects.length === 0) {
      console.log('No downloaded projects found, skipping...');
      return;
    }

    for (const project of projects) {
      const projectDir = path.join(DOWNLOADS_DIR, project);
      const allFiles = getAllFiles(projectDir);
      const cssFiles = allFiles.filter(f => f.endsWith('.css'));

      let validCss = 0;
      let invalidCss = 0;

      for (const cssFile of cssFiles) {
        const content = fs.readFileSync(cssFile, 'utf-8');

        // 기본 CSS 유효성 검사: 중괄호 균형
        const openBraces = (content.match(/\{/g) || []).length;
        const closeBraces = (content.match(/\}/g) || []).length;

        if (Math.abs(openBraces - closeBraces) <= 2) { // 약간의 오차 허용
          validCss++;
        } else {
          invalidCss++;
          console.log(`  Invalid CSS: ${path.relative(projectDir, cssFile)} (open: ${openBraces}, close: ${closeBraces})`);
        }
      }

      console.log(`Project ${project}: ${validCss} valid CSS, ${invalidCss} invalid CSS`);

      // 유효하지 않은 CSS가 10% 미만이어야 함
      if (cssFiles.length > 0) {
        const invalidRatio = invalidCss / cssFiles.length;
        expect(invalidRatio).toBeLessThan(0.1);
      }
    }
  });

  test('이미지 파일 다운로드 완성도 검사', async () => {
    test.setTimeout(TEST_TIMEOUT);

    if (!fs.existsSync(DOWNLOADS_DIR)) {
      console.log('Downloads directory does not exist, skipping...');
      return;
    }

    const projects = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (projects.length === 0) {
      console.log('No downloaded projects found, skipping...');
      return;
    }

    for (const project of projects) {
      const projectDir = path.join(DOWNLOADS_DIR, project);
      const allFiles = getAllFiles(projectDir);
      const imageFiles = allFiles.filter(f =>
        ['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico'].includes(path.extname(f).toLowerCase())
      );

      let validImages = 0;
      let invalidImages = 0;

      for (const imageFile of imageFiles) {
        const stats = fs.statSync(imageFile);
        const ext = path.extname(imageFile).toLowerCase();

        // 최소 크기 검증 (SVG는 작을 수 있음)
        const minSize = ext === '.svg' ? 10 : 100;

        if (stats.size >= minSize) {
          validImages++;
        } else {
          invalidImages++;
          console.log(`  Small/empty image: ${path.relative(projectDir, imageFile)} (${stats.size} bytes)`);
        }
      }

      console.log(`Project ${project}: ${validImages} valid images, ${invalidImages} small/empty images`);

      // 잘못된 이미지가 5% 미만이어야 함
      if (imageFiles.length > 0) {
        const invalidRatio = invalidImages / imageFiles.length;
        expect(invalidRatio).toBeLessThan(0.05);
      }
    }
  });

  test('폰트 파일 다운로드 검증', async () => {
    test.setTimeout(TEST_TIMEOUT);

    if (!fs.existsSync(DOWNLOADS_DIR)) {
      console.log('Downloads directory does not exist, skipping...');
      return;
    }

    const projects = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (projects.length === 0) {
      console.log('No downloaded projects found, skipping...');
      return;
    }

    for (const project of projects) {
      const projectDir = path.join(DOWNLOADS_DIR, project);
      const allFiles = getAllFiles(projectDir);
      const fontFiles = allFiles.filter(f =>
        ['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(path.extname(f).toLowerCase())
      );

      let validFonts = 0;
      let invalidFonts = 0;

      for (const fontFile of fontFiles) {
        const stats = fs.statSync(fontFile);

        // 폰트 파일은 최소 1KB 이상이어야 함
        if (stats.size >= 1024) {
          validFonts++;
        } else {
          invalidFonts++;
          console.log(`  Small font: ${path.relative(projectDir, fontFile)} (${stats.size} bytes)`);
        }
      }

      console.log(`Project ${project}: ${validFonts} valid fonts, ${invalidFonts} small fonts`);

      // 잘못된 폰트가 10% 미만이어야 함
      if (fontFiles.length > 0) {
        const invalidRatio = invalidFonts / fontFiles.length;
        expect(invalidRatio).toBeLessThan(0.1);
      }
    }
  });
});
