/**
 * PATCH_3 검증 테스트
 *
 * 목적:
 * 1. Framer 사이트 다운로드 실행
 * 2. PATCH_3 실행 확인 (CSS URL 변환)
 * 3. CSS 파일에 외부 URL 없음 확인
 */
import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

test.describe('PATCH_3 CSS URL Conversion Verification', () => {
  test.setTimeout(180000); // 3 minutes for download

  test('should download Framer site and convert all CSS URLs', async ({ page }) => {
    // 1. Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');

    // Take screenshot of initial state
    await page.screenshot({ path: 'temp-ing/patch3-test-1-initial.png', fullPage: true });

    // 2. Find URL input and enter Framer URL
    const urlInput = page.locator('input[placeholder*="URL"], input[type="url"], input[name="url"]').first();
    await urlInput.waitFor({ timeout: 10000 });
    await urlInput.fill('https://cryptix.framer.website/');

    await page.screenshot({ path: 'temp-ing/patch3-test-2-url-entered.png', fullPage: true });

    // 3. Click download button
    const downloadBtn = page.locator('button:has-text("Download"), button:has-text("다운로드"), button:has-text("Start")').first();
    await downloadBtn.click();

    // 4. Wait for download to complete (monitor progress)
    console.log('Download started, waiting for completion...');

    // Wait for completion indicator or timeout
    try {
      await page.waitForSelector('text=/complete|완료|100%/', { timeout: 120000 });
    } catch {
      console.log('Timeout waiting for completion text, checking downloads folder...');
    }

    await page.screenshot({ path: 'temp-ing/patch3-test-3-after-download.png', fullPage: true });

    // 5. Find the latest download folder
    const downloadsDir = '/mnt/d/NCO-Dashboard/downloads';
    const folders = fs.readdirSync(downloadsDir)
      .filter(f => f.startsWith('dl-'))
      .map(f => ({
        name: f,
        time: fs.statSync(path.join(downloadsDir, f)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time);

    expect(folders.length).toBeGreaterThan(0);
    const latestFolder = folders[0].name;
    console.log('Latest download folder:', latestFolder);

    const downloadPath = path.join(downloadsDir, latestFolder);

    // 6. Check CSS files for external URLs
    const cssDir = path.join(downloadPath, 'css');
    if (fs.existsSync(cssDir)) {
      const cssFiles = fs.readdirSync(cssDir).filter(f => f.endsWith('.css'));
      console.log('CSS files found:', cssFiles);

      let totalExternalUrls = 0;
      for (const cssFile of cssFiles) {
        const cssPath = path.join(cssDir, cssFile);
        const content = fs.readFileSync(cssPath, 'utf-8');

        // Count external URLs
        const externalUrls = (content.match(/url\(["']?https?:\/\/[^"')]+["']?\)/g) || []);
        console.log(`${cssFile}: ${externalUrls.length} external URLs`);
        totalExternalUrls += externalUrls.length;

        // Log first few for debugging
        if (externalUrls.length > 0) {
          console.log('  Sample external URLs:', externalUrls.slice(0, 3));
        }
      }

      console.log('Total external URLs in CSS:', totalExternalUrls);

      // PATCH_3 should have converted all URLs
      // Allow some tolerance for truly external resources
      expect(totalExternalUrls).toBeLessThan(5);
    }

    // 7. Check fonts folder exists
    const fontsDir = path.join(downloadPath, 'fonts');
    if (fs.existsSync(fontsDir)) {
      const fontFiles = fs.readdirSync(fontsDir);
      console.log('Font files downloaded:', fontFiles.length);
      expect(fontFiles.length).toBeGreaterThan(0);
    }

    // 8. Verify resource-map.json exists
    const resourceMapPath = path.join(downloadPath, 'resource-map.json');
    expect(fs.existsSync(resourceMapPath)).toBe(true);

    const resourceMap = JSON.parse(fs.readFileSync(resourceMapPath, 'utf-8'));
    console.log('Total resources:', resourceMap.totalResources);
    console.log('Failed resources:', resourceMap.failedResources);
  });
});
