import { test, expect } from '@playwright/test';

test.describe('Framer Download Full Verification', () => {
  test.setTimeout(180000); // 3 minutes for full test

  test('Download Framer site and verify animations, images, links', async ({ page }) => {
    // 1. Navigate to Web Downloader
    console.log('[TEST] Step 1: Navigate to Web Downloader');
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');

    await page.screenshot({
      path: 'temp-ing/verify-framer-1-initial.png',
      fullPage: true
    });

    // 2. Enter URL and start download
    console.log('[TEST] Step 2: Start download of neura.framer.ai');
    const urlInput = page.locator('input[placeholder*="URL"], input[type="url"], input[name="url"]').first();
    await urlInput.fill('https://neura.framer.ai');

    await page.screenshot({
      path: 'temp-ing/verify-framer-2-url-entered.png',
      fullPage: true
    });

    // Find and click download button
    const downloadBtn = page.locator('button:has-text("Download"), button:has-text("다운로드"), button[type="submit"]').first();
    await downloadBtn.click();

    // 3. Wait for download to complete
    console.log('[TEST] Step 3: Waiting for download to complete...');

    // Wait for progress or completion indicators
    await page.waitForTimeout(5000);

    await page.screenshot({
      path: 'temp-ing/verify-framer-3-downloading.png',
      fullPage: true
    });

    // Wait for download to finish (check for completed status or preview button)
    let downloadComplete = false;
    for (let i = 0; i < 60; i++) {
      const completedIndicator = page.locator('text=완료, text=Complete, text=100%, [data-status="completed"]').first();
      const previewBtn = page.locator('button:has-text("Preview"), button:has-text("미리보기")').first();

      if (await completedIndicator.isVisible({ timeout: 1000 }).catch(() => false) ||
          await previewBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        downloadComplete = true;
        console.log(`[TEST] Download completed after ${(i+1)*2} seconds`);
        break;
      }
      await page.waitForTimeout(2000);
    }

    await page.screenshot({
      path: 'temp-ing/verify-framer-4-download-complete.png',
      fullPage: true
    });

    if (!downloadComplete) {
      console.log('[TEST] WARNING: Download may not have completed, proceeding anyway');
    }

    // 4. Click preview button
    console.log('[TEST] Step 4: Opening preview');
    const previewBtn = page.locator('button:has-text("Preview"), button:has-text("미리보기"), [class*="preview"]').first();

    if (await previewBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await previewBtn.click();
      await page.waitForTimeout(3000);
    }

    await page.screenshot({
      path: 'temp-ing/verify-framer-5-preview-opened.png',
      fullPage: true
    });

    // 5. Check preview iframe for hidden elements
    console.log('[TEST] Step 5: Analyzing preview for issues');

    const previewFrame = page.frameLocator('iframe').first();

    // Check for hidden elements in preview
    const hiddenElementsResult = await page.evaluate(() => {
      const iframe = document.querySelector('iframe') as HTMLIFrameElement;
      if (!iframe?.contentDocument) return { error: 'Cannot access iframe' };

      const doc = iframe.contentDocument;
      const allElements = doc.querySelectorAll('*');
      const hidden: string[] = [];
      const visible: string[] = [];

      allElements.forEach(el => {
        const style = window.getComputedStyle(el);
        const tag = el.tagName.toLowerCase();
        if (style.opacity === '0' || style.visibility === 'hidden') {
          hidden.push(`${tag}#${el.id || ''}.${el.className || ''} (opacity:${style.opacity})`);
        }
      });

      // Check images
      const images = doc.querySelectorAll('img');
      const brokenImages: string[] = [];
      const loadedImages: string[] = [];
      images.forEach(img => {
        if (!img.complete || img.naturalWidth === 0) {
          brokenImages.push(img.src);
        } else {
          loadedImages.push(img.src);
        }
      });

      // Check links
      const links = doc.querySelectorAll('a[href]');
      const linkList: { href: string; text: string }[] = [];
      links.forEach(a => {
        const anchor = a as HTMLAnchorElement;
        linkList.push({
          href: anchor.href,
          text: anchor.textContent?.trim().substring(0, 30) || ''
        });
      });

      return {
        hiddenCount: hidden.length,
        hiddenSample: hidden.slice(0, 10),
        brokenImagesCount: brokenImages.length,
        brokenImages: brokenImages.slice(0, 5),
        loadedImagesCount: loadedImages.length,
        linksCount: linkList.length,
        linksSample: linkList.slice(0, 10)
      };
    });

    console.log('[TEST] Preview Analysis:', JSON.stringify(hiddenElementsResult, null, 2));

    // 6. Take final screenshots
    await page.screenshot({
      path: 'temp-ing/verify-framer-6-final-analysis.png',
      fullPage: true
    });

    // 7. Compare with original site
    console.log('[TEST] Step 7: Fetching original site for comparison');
    const originalPage = await page.context().newPage();
    await originalPage.goto('https://neura.framer.ai', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});

    await originalPage.screenshot({
      path: 'temp-ing/verify-framer-7-original-site.png',
      fullPage: true
    });

    // Get original site stats
    const originalStats = await originalPage.evaluate(() => {
      const images = document.querySelectorAll('img');
      const links = document.querySelectorAll('a[href]');
      return {
        imageCount: images.length,
        linkCount: links.length
      };
    });

    console.log('[TEST] Original site stats:', originalStats);
    await originalPage.close();

    // 8. Generate report
    console.log('\n========== VERIFICATION REPORT ==========');
    console.log('Hidden elements:', hiddenElementsResult.hiddenCount || 'N/A');
    console.log('Broken images:', hiddenElementsResult.brokenImagesCount || 'N/A');
    console.log('Loaded images:', hiddenElementsResult.loadedImagesCount || 'N/A');
    console.log('Links found:', hiddenElementsResult.linksCount || 'N/A');
    console.log('Original site images:', originalStats.imageCount);
    console.log('Original site links:', originalStats.linkCount);
    console.log('==========================================\n');

    // Save report to file
    const report = {
      timestamp: new Date().toISOString(),
      preview: hiddenElementsResult,
      original: originalStats,
      status: hiddenElementsResult.hiddenCount === 0 ? 'SUCCESS' : 'ISSUES_FOUND'
    };

    console.log('[TEST] Full report:', JSON.stringify(report, null, 2));
  });
});
