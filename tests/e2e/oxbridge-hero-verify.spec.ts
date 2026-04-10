/**
 * Oxbridge Hero Image Verification Test
 * 히어로 이미지 다운로드 및 표시 검증
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const DASHBOARD_URL = 'http://localhost:6260';
const OXBRIDGE_URL = 'https://oxbridge-template.webflow.io/';
const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');

test.describe('Oxbridge Hero Image Verification', () => {
  test.setTimeout(180000); // 3분

  test('다운로드 후 히어로 이미지 확인', async ({ page }) => {
    // 1. Web Downloader 페이지로 이동
    await page.goto(`${DASHBOARD_URL}/web-downloader`);
    await page.waitForTimeout(2000);

    // 스크린샷 1: 초기 상태
    await page.screenshot({ path: 'temp-ing/oxbridge-test-1-initial.png', fullPage: false });

    // 2. URL 입력
    const urlInput = page.locator('input[type="text"], input[type="url"], input[placeholder*="URL"], input[placeholder*="url"]').first();
    await urlInput.fill(OXBRIDGE_URL);
    await page.screenshot({ path: 'temp-ing/oxbridge-test-2-url-entered.png', fullPage: false });

    // 3. 다운로드 버튼 클릭
    const downloadBtn = page.locator('button:has-text("다운로드"), button:has-text("Download"), button:has-text("시작")').first();
    await downloadBtn.click();

    // 4. 다운로드 완료 대기 (최대 2분)
    console.log('Waiting for download to complete...');
    await page.waitForTimeout(5000);

    // 진행 상황 모니터링
    for (let i = 0; i < 24; i++) { // 최대 2분
      await page.waitForTimeout(5000);

      // 완료 확인
      const completed = await page.locator('text=완료, text=Complete, text=100%').count();
      if (completed > 0) {
        console.log('Download completed!');
        break;
      }

      // 에러 확인
      const error = await page.locator('text=오류, text=Error, text=실패').count();
      if (error > 0) {
        console.log('Download error detected');
        break;
      }

      console.log(`Waiting... ${(i + 1) * 5} seconds`);
    }

    await page.screenshot({ path: 'temp-ing/oxbridge-test-3-after-download.png', fullPage: false });

    // 5. 다운로드된 파일 확인
    const oxbridgeDir = path.join(DOWNLOADS_DIR, 'test-sites', 'oxbridge-template_webflow_io');
    const oxbridgeDirAlt = path.join(DOWNLOADS_DIR, 'oxbridge-template_webflow_io');

    let projectDir = '';
    if (fs.existsSync(oxbridgeDir)) {
      projectDir = oxbridgeDir;
    } else if (fs.existsSync(oxbridgeDirAlt)) {
      projectDir = oxbridgeDirAlt;
    }

    console.log('Project directory:', projectDir);

    if (projectDir && fs.existsSync(projectDir)) {
      // 이미지 폴더 확인
      const imagesDir = path.join(projectDir, 'images');
      if (fs.existsSync(imagesDir)) {
        const images = fs.readdirSync(imagesDir);
        console.log(`Found ${images.length} images`);

        // 히어로 이미지 확인
        const heroImages = images.filter(img =>
          img.includes('hero') || img.includes('poster') || img.includes('68c10c9e')
        );
        console.log('Hero images found:', heroImages);

        // 비디오 폴더 확인
        const videosDir = path.join(projectDir, 'videos');
        if (fs.existsSync(videosDir)) {
          const videos = fs.readdirSync(videosDir);
          console.log(`Found ${videos.length} videos`);
        }
      }

      // HTML 파일 내 CDN URL 확인
      const indexHtml = path.join(projectDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        const htmlContent = fs.readFileSync(indexHtml, 'utf-8');
        const cdnUrls = htmlContent.match(/cdn\.prod\.website-files\.com/g) || [];
        console.log(`Remaining CDN URLs in HTML: ${cdnUrls.length}`);

        // 히어로 이미지 경로 확인
        const heroRef = htmlContent.match(/68c10c9e[^"'\s)]+/g) || [];
        console.log('Hero image references:', heroRef.slice(0, 3));
      }
    }

    // 6. 프리뷰 확인 (가능한 경우)
    const previewBtn = page.locator('button:has-text("미리보기"), button:has-text("Preview"), button:has-text("보기")').first();
    if (await previewBtn.count() > 0) {
      await previewBtn.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'temp-ing/oxbridge-test-4-preview.png', fullPage: false });
    }
  });

  test('다운로드된 파일 구조 검증', async () => {
    // 다운로드 폴더 확인
    const possibleDirs = [
      path.join(DOWNLOADS_DIR, 'test-sites', 'oxbridge-template_webflow_io'),
      path.join(DOWNLOADS_DIR, 'oxbridge-template_webflow_io'),
      path.join(DOWNLOADS_DIR, 'oxbridge-template.webflow.io'),
    ];

    let projectDir = '';
    for (const dir of possibleDirs) {
      if (fs.existsSync(dir)) {
        projectDir = dir;
        break;
      }
    }

    if (!projectDir) {
      console.log('No oxbridge download found, skipping verification');
      return;
    }

    console.log('Verifying:', projectDir);

    // 필수 파일 확인
    const requiredFiles = ['index.html'];
    for (const file of requiredFiles) {
      const filePath = path.join(projectDir, file);
      expect(fs.existsSync(filePath), `${file} should exist`).toBeTruthy();
    }

    // 이미지 폴더 확인
    const imagesDir = path.join(projectDir, 'images');
    if (fs.existsSync(imagesDir)) {
      const images = fs.readdirSync(imagesDir);
      console.log(`Total images: ${images.length}`);
      expect(images.length).toBeGreaterThan(0);

      // 히어로 포스터 이미지 확인
      const heroImages = images.filter(img =>
        img.toLowerCase().includes('hero') ||
        img.toLowerCase().includes('poster') ||
        img.includes('68c10c9e')
      );
      console.log('Hero/poster images:', heroImages);
    }

    // HTML 내용 검증
    const indexHtml = path.join(projectDir, 'index.html');
    const htmlContent = fs.readFileSync(indexHtml, 'utf-8');

    // 트래킹 코드 제거 확인
    const hasGoogleAnalytics = htmlContent.includes('google-analytics') || htmlContent.includes('gtag');
    const hasWebflowEditor = htmlContent.includes('webflow') && htmlContent.includes('editor');

    console.log('Google Analytics removed:', !hasGoogleAnalytics);
    console.log('Webflow editor code removed:', !hasWebflowEditor);

    // HTML 포맷팅 확인 (들여쓰기 존재 여부)
    const hasIndentation = htmlContent.includes('\n  ') || htmlContent.includes('\n    ');
    console.log('HTML is formatted:', hasIndentation);
  });
});
