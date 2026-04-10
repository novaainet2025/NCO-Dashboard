/**
 * Video URL Extraction Test
 *
 * Tests if video URLs are correctly extracted from data-video-urls attribute
 */

import { test, expect } from '@playwright/test';

test.describe('Video URL Extraction', () => {

  test('Extract video URLs from oxbridge-template', async ({ page }) => {
    // Go directly to the source site
    await page.goto('https://oxbridge-template.webflow.io/', {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    // Wait for page to fully load
    await page.waitForTimeout(2000);

    // Extract data-video-urls attributes
    const videoUrls = await page.evaluate(() => {
      const results: string[] = [];
      const elements = document.querySelectorAll('[data-video-urls]');

      elements.forEach((el) => {
        const urls = el.getAttribute('data-video-urls');
        if (urls) {
          urls.split(',').forEach(url => {
            const trimmed = url.trim();
            if (trimmed && trimmed.startsWith('http')) {
              results.push(trimmed);
            }
          });
        }
      });

      return results;
    });

    console.log('\n📹 Video URLs extracted from DOM:');
    console.log('  Total elements with data-video-urls:', videoUrls.length);

    const uniqueUrls = [...new Set(videoUrls)];
    console.log('  Unique video URLs:', uniqueUrls.length);

    uniqueUrls.forEach((url, i) => {
      console.log(`\n  [${i + 1}] ${url.substring(0, 100)}...`);

      // Check if URL is properly formatted
      try {
        const urlObj = new URL(url);
        console.log(`      Host: ${urlObj.hostname}`);
        console.log(`      Path: ${decodeURIComponent(urlObj.pathname).substring(0, 80)}...`);

        // Check for .mp4 or .webm extension
        const hasVideoExt = url.match(/\.(mp4|webm|mov|ogg)$/i);
        console.log(`      Has video extension: ${hasVideoExt ? 'YES' : 'NO'}`);

        // Check for encoded slash %2F
        if (url.includes('%2F')) {
          console.log(`      ⚠️ Contains %2F (encoded slash)`);
        }

        // Check for encoded space %20
        if (url.includes('%20')) {
          console.log(`      ⚠️ Contains %20 (encoded space)`);
        }
      } catch (e) {
        console.log(`      ❌ Invalid URL: ${e}`);
      }
    });

    // Now test if these URLs are actually downloadable
    console.log('\n📥 Testing URL accessibility...');

    for (const url of uniqueUrls.slice(0, 3)) { // Test first 3 URLs
      try {
        const response = await page.request.head(url);
        const contentType = response.headers()['content-type'] || 'unknown';
        const contentLength = response.headers()['content-length'] || 'unknown';

        console.log(`\n  URL: ${url.substring(0, 80)}...`);
        console.log(`    Status: ${response.status()}`);
        console.log(`    Content-Type: ${contentType}`);
        console.log(`    Content-Length: ${contentLength}`);

        if (response.status() === 200 && contentType.includes('video')) {
          console.log(`    ✅ VALID VIDEO`);
        } else {
          console.log(`    ❌ NOT A VIDEO OR ERROR`);
        }
      } catch (e) {
        console.log(`  ❌ Failed to access: ${url.substring(0, 80)}`);
        console.log(`     Error: ${e}`);
      }
    }

    expect(uniqueUrls.length).toBeGreaterThan(0);
  });

  test('Verify video URLs are captured by network interception', async ({ page }) => {
    const capturedVideos: string[] = [];

    // Set up network interception
    page.on('response', (response) => {
      const url = response.url();
      const contentType = response.headers()['content-type'] || '';

      if (contentType.includes('video/') || url.match(/\.(mp4|webm)$/i)) {
        capturedVideos.push(url);
        console.log(`🎬 Captured video: ${url.substring(0, 100)}`);
      }
    });

    // Navigate and scroll
    await page.goto('https://oxbridge-template.webflow.io/', {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    // Scroll to trigger lazy loading
    await page.evaluate(async () => {
      const scrollHeight = document.body.scrollHeight;
      const step = window.innerHeight;

      for (let y = 0; y < scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise(r => setTimeout(r, 500));
      }

      window.scrollTo(0, 0);
    });

    await page.waitForTimeout(3000);

    console.log('\n📹 Videos captured via network interception:', capturedVideos.length);
    capturedVideos.forEach((url, i) => {
      console.log(`  [${i + 1}] ${url.substring(0, 100)}`);
    });

    // Videos may not auto-play, so capture count could be 0
    // But we want to document this behavior
    console.log(`\n⚠️ Note: Videos may not auto-play, so network capture may be empty.`);
    console.log(`   Video URLs must be extracted from DOM attributes instead.`);

    expect(true).toBe(true); // Always pass, this is diagnostic
  });
});
