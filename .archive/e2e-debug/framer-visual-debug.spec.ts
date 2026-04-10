import { test, expect } from '@playwright/test';

test.describe('Framer Download Visual Debug', () => {
  test('Check preview for animation, image, style, and link issues', async ({ page }) => {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');

    // Take initial screenshot
    await page.screenshot({
      path: 'temp-ing/framer-debug-1-initial.png',
      fullPage: true,
    });

    // Find the download task in the list (dl-1766402935327-97zon8l)
    const taskId = 'dl-1766402935327-97zon8l';

    // Look for the task card or entry
    const taskEntry = page
      .locator(`[data-task-id="${taskId}"], [class*="task"]:has-text("${taskId}")`)
      .first();

    if (await taskEntry.isVisible({ timeout: 3000 }).catch(() => false)) {
      await taskEntry.click();
      await page.waitForTimeout(1000);

      await page.screenshot({
        path: 'temp-ing/framer-debug-2-task-selected.png',
        fullPage: true,
      });
    }

    // Try to find and click the preview button
    const previewBtn = page
      .locator('button:has-text("Preview"), button:has-text("미리보기"), [class*="preview"]')
      .first();

    if (await previewBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await previewBtn.click();
      await page.waitForTimeout(2000);

      await page.screenshot({
        path: 'temp-ing/framer-debug-3-preview-clicked.png',
        fullPage: true,
      });
    }

    // Check for iframe or new tab
    const previewFrame = page
      .frameLocator('iframe[src*="downloader"], iframe[class*="preview"]')
      .first();
    const frameContent = await previewFrame
      .locator('body')
      .textContent()
      .catch(() => null);

    console.log('[DEBUG] Preview frame content:', frameContent?.substring(0, 200));

    // Take screenshot of any visible content
    await page.screenshot({
      path: 'temp-ing/framer-debug-4-final.png',
      fullPage: true,
    });

    // Also directly check the downloaded HTML file
    await page.goto(`file:///mnt/d/NCO-Dashboard/downloads/${taskId}/index.html`);
    await page.waitForTimeout(2000);

    await page.screenshot({
      path: 'temp-ing/framer-debug-5-direct-file.png',
      fullPage: true,
    });

    // Check for hidden elements
    const hiddenElements = await page.evaluate(() => {
      const elements = document.querySelectorAll('*');
      const hidden: string[] = [];
      elements.forEach((el, i) => {
        const style = window.getComputedStyle(el);
        if (style.opacity === '0' || style.visibility === 'hidden' || style.display === 'none') {
          const tag = el.tagName.toLowerCase();
          const id = el.id ? `#${el.id}` : '';
          const cls = el.className ? `.${el.className.toString().split(' ').join('.')}` : '';
          hidden.push(
            `${tag}${id}${cls} (opacity:${style.opacity}, vis:${style.visibility}, display:${style.display})`
          );
        }
      });
      return hidden.slice(0, 20); // First 20
    });

    console.log('[DEBUG] Hidden elements:', hidden);

    // Check for broken images
    const brokenImages = await page.evaluate(() => {
      const imgs = document.querySelectorAll('img');
      const broken: string[] = [];
      imgs.forEach((img) => {
        if (!img.complete || img.naturalWidth === 0) {
          broken.push(img.src);
        }
      });
      return broken;
    });

    console.log('[DEBUG] Broken images:', brokenImages);

    // Check links
    const links = await page.evaluate(() => {
      const anchors = document.querySelectorAll('a[href]');
      const linkList: { href: string; text: string }[] = [];
      anchors.forEach((a) => {
        linkList.push({
          href: (a as HTMLAnchorElement).href,
          text: (a as HTMLAnchorElement).textContent?.trim().substring(0, 30) || '',
        });
      });
      return linkList.slice(0, 20);
    });

    console.log('[DEBUG] Links:', links);
  });
});
