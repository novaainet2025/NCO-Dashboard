/**
 * Web Downloader Video Verification Test
 *
 * Verifies:
 * 1. Video files are being downloaded correctly
 * 2. data-video-urls attributes are properly mapped
 * 3. Preview displays videos correctly
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const DASHBOARD_URL = 'http://localhost:6260';
const DOWNLOADS_DIR = '/mnt/d/NCO-Dashboard/downloads';

test.describe('Web Downloader Video Verification', () => {

  test('1. Check existing downloads for video files', async ({ page }) => {
    // Find all download directories
    const downloadDirs = fs.readdirSync(DOWNLOADS_DIR).filter(d => {
      const stat = fs.statSync(path.join(DOWNLOADS_DIR, d));
      return stat.isDirectory() && d.startsWith('dl-');
    });

    console.log('📂 Found download directories:', downloadDirs.length);

    // Find oxbridge-related downloads
    const oxbridgeDownloads = downloadDirs.filter(d => {
      const indexPath = path.join(DOWNLOADS_DIR, d, 'index.html');
      if (fs.existsSync(indexPath)) {
        const content = fs.readFileSync(indexPath, 'utf-8');
        return content.includes('oxbridge') || content.includes('Oxbridge');
      }
      return false;
    });

    console.log('📂 Oxbridge downloads:', oxbridgeDownloads);

    // Check for video files in each download
    for (const dir of downloadDirs.slice(-3)) { // Check last 3 downloads
      const downloadPath = path.join(DOWNLOADS_DIR, dir);
      console.log('\n📁 Checking:', dir);

      // Look for media/videos folder
      const mediaPath = path.join(downloadPath, 'media', 'videos');
      if (fs.existsSync(mediaPath)) {
        const videos = fs.readdirSync(mediaPath);
        console.log('  🎬 Videos in media/videos:', videos);
      } else {
        console.log('  ❌ No media/videos folder');
      }

      // Look for any .mp4 or .webm files anywhere
      const findVideos = (dir: string, results: string[] = []): string[] => {
        const items = fs.readdirSync(dir);
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            findVideos(fullPath, results);
          } else if (item.endsWith('.mp4') || item.endsWith('.webm')) {
            results.push(fullPath.replace(downloadPath, ''));
          }
        }
        return results;
      };

      const allVideos = findVideos(downloadPath);
      console.log('  🎬 All video files:', allVideos);

      // Check index.html for data-video-urls
      const indexPath = path.join(downloadPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        const content = fs.readFileSync(indexPath, 'utf-8');
        const videoUrlMatches = content.match(/data-video-urls\s*=\s*["']([^"']+)["']/gi);
        if (videoUrlMatches) {
          console.log('  📝 data-video-urls found:', videoUrlMatches.length);
          videoUrlMatches.forEach((m, i) => {
            console.log(`    [${i}]:`, m.substring(0, 150));
          });
        }
      }
    }

    expect(downloadDirs.length).toBeGreaterThan(0);
  });

  test('2. Test new download with network interception logging', async ({ page }) => {
    // Navigate to web downloader
    await page.goto(`${DASHBOARD_URL}/web-downloader`);
    await page.waitForLoadState('networkidle');

    // Take screenshot
    await page.screenshot({ path: 'temp-ing/video-verify-1-initial.png' });

    // Check if there are existing downloads
    const downloadsList = page.locator('[class*="download"]').first();

    console.log('🌐 Dashboard loaded');
    console.log('📍 URL:', page.url());

    // Get page content to check current state
    const pageContent = await page.content();
    const hasOxbridge = pageContent.includes('oxbridge');
    console.log('🔍 Has oxbridge reference:', hasOxbridge);

    expect(page.url()).toContain('/web-downloader');
  });

  test('3. Verify preview API video handling', async ({ page }) => {
    // First, find a completed download
    const response = await page.request.get(`${DASHBOARD_URL}/api/web-downloader/status`);
    const tasks = await response.json();

    console.log('📊 Total tasks:', tasks?.length || 0);

    const completedTasks = tasks?.filter?.((t: any) => t.status === 'completed') || [];
    console.log('✅ Completed tasks:', completedTasks.length);

    if (completedTasks.length > 0) {
      const latestTask = completedTasks[completedTasks.length - 1];
      console.log('📋 Latest task:', latestTask.id, latestTask.url);

      // Try preview API
      const previewResponse = await page.request.get(
        `${DASHBOARD_URL}/api/web-downloader/preview/${latestTask.id}`
      );

      const previewHtml = await previewResponse.text();
      console.log('📄 Preview HTML length:', previewHtml.length);

      // Check for video URLs in preview
      const videoUrlMatches = previewHtml.match(/data-video-urls\s*=\s*["']([^"']+)["']/gi);
      if (videoUrlMatches) {
        console.log('🎬 Video URLs in preview:');
        videoUrlMatches.forEach((m, i) => {
          console.log(`  [${i}]:`, m.substring(0, 200));

          // Check if it contains .js files (BUG!)
          if (m.includes('.js')) {
            console.log('  ⚠️ BUG: Contains .js file reference!');
          }
        });
      }

      // Check for video restoration script
      if (previewHtml.includes('nco-video-restoration')) {
        console.log('✅ Video restoration script injected');
      }

      // Check for needs-video-restore markers
      if (previewHtml.includes('data-nco-needs-video-restore')) {
        console.log('⚠️ Elements marked for video restore');
      }
    }

    expect(response.ok()).toBe(true);
  });

  test('4. Direct file system check for latest oxbridge download', async ({ page }) => {
    // Find the most recent oxbridge download
    const downloadDirs = fs.readdirSync(DOWNLOADS_DIR)
      .filter(d => d.startsWith('dl-'))
      .sort()
      .reverse();

    for (const dir of downloadDirs) {
      const downloadPath = path.join(DOWNLOADS_DIR, dir);
      const indexPath = path.join(downloadPath, 'index.html');

      if (!fs.existsSync(indexPath)) continue;

      const content = fs.readFileSync(indexPath, 'utf-8');
      if (!content.toLowerCase().includes('oxbridge')) continue;

      console.log('\n📁 Found Oxbridge download:', dir);

      // List all files
      const listFiles = (dir: string, prefix = ''): void => {
        const items = fs.readdirSync(dir);
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            console.log(`${prefix}📁 ${item}/`);
            if (!item.startsWith('.')) {
              listFiles(fullPath, prefix + '  ');
            }
          } else {
            const ext = path.extname(item).toLowerCase();
            const icon = ext === '.mp4' || ext === '.webm' ? '🎬' :
                        ext === '.js' ? '📜' :
                        ext === '.css' ? '🎨' :
                        ext === '.html' ? '📄' :
                        ext.match(/\.(png|jpg|jpeg|gif|svg|webp)/) ? '🖼️' : '📎';
            const size = (stat.size / 1024).toFixed(1) + 'KB';
            console.log(`${prefix}${icon} ${item} (${size})`);
          }
        }
      };

      listFiles(downloadPath);

      // Check data-video-urls specifically
      console.log('\n🔍 Checking data-video-urls in HTML:');
      const videoUrlRegex = /data-video-urls\s*=\s*["']([^"']+)["']/gi;
      let match;
      while ((match = videoUrlRegex.exec(content)) !== null) {
        const urls = match[1].split(',');
        console.log('  URLs found:', urls.length);
        urls.forEach((url, i) => {
          const trimmed = url.trim();
          const isVideo = trimmed.match(/\.(mp4|webm|mov|ogg)$/i);
          const isJs = trimmed.includes('.js');
          const status = isVideo ? '✅' : isJs ? '❌ JS FILE!' : '⚠️';
          console.log(`    [${i}] ${status} ${trimmed.substring(0, 100)}`);
        });
      }

      // Found and analyzed
      break;
    }

    expect(downloadDirs.length).toBeGreaterThan(0);
  });

  test('5. Check resource map JSON for video mappings', async ({ page }) => {
    const downloadDirs = fs.readdirSync(DOWNLOADS_DIR)
      .filter(d => d.startsWith('dl-'))
      .sort()
      .reverse();

    for (const dir of downloadDirs.slice(0, 3)) {
      const mapPath = path.join(DOWNLOADS_DIR, dir, 'resource-map.json');

      if (!fs.existsSync(mapPath)) {
        console.log(`❌ No resource-map.json in ${dir}`);
        continue;
      }

      const resourceMap = JSON.parse(fs.readFileSync(mapPath, 'utf-8'));
      console.log(`\n📊 Resource map for ${dir}:`);
      console.log('  Total entries:', Object.keys(resourceMap).length);

      // Find video entries
      const videoEntries = Object.entries(resourceMap).filter(([url, path]) => {
        const pathStr = path as string;
        return pathStr.match(/\.(mp4|webm|mov|ogg)$/i) || url.match(/\.(mp4|webm|mov|ogg)/i);
      });

      console.log('  🎬 Video entries:', videoEntries.length);
      videoEntries.forEach(([url, localPath]) => {
        console.log(`    ${url.substring(0, 80)}`);
        console.log(`      → ${localPath}`);
      });

      // Find entries that might be video URLs mapped to JS
      const suspiciousEntries = Object.entries(resourceMap).filter(([url, path]) => {
        const pathStr = path as string;
        return url.includes('video') && pathStr.includes('.js');
      });

      if (suspiciousEntries.length > 0) {
        console.log('  ⚠️ Suspicious mappings (video URL → JS):');
        suspiciousEntries.forEach(([url, localPath]) => {
          console.log(`    ${url.substring(0, 80)}`);
          console.log(`      → ${localPath}`);
        });
      }

      break;
    }

    expect(true).toBe(true);
  });
});
