/**
 * Video Download Debug Test
 *
 * Directly tests the download API and captures all logs
 * to identify exactly why videos are not being downloaded.
 */

import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const DASHBOARD_URL = 'http://localhost:6260';
const DOWNLOADS_DIR = '/mnt/d/NCO-Dashboard/downloads';

test.describe('Video Download Debug', () => {

  test('Start new download and capture all SSE events', async ({ request }) => {
    console.log('\n🚀 Starting new download...\n');

    // Start download via API
    const startResponse = await request.post(`${DASHBOARD_URL}/api/web-downloader/start`, {
      data: {
        url: 'https://oxbridge-template.webflow.io/',
        options: {
          includeSubPages: false,
          depth: 0
        }
      }
    });

    expect(startResponse.ok()).toBe(true);
    const startData = await startResponse.json();
    const taskId = startData.taskId || startData.id;

    console.log('📋 Task ID:', taskId);
    console.log('📋 Start response:', JSON.stringify(startData, null, 2));

    // Poll for completion and collect logs
    const allLogs: string[] = [];
    let completed = false;
    let attempts = 0;
    const maxAttempts = 120; // 2 minutes max

    while (!completed && attempts < maxAttempts) {
      attempts++;
      await new Promise(r => setTimeout(r, 1000));

      const statusResponse = await request.get(`${DASHBOARD_URL}/api/web-downloader/status/${taskId}`);
      if (!statusResponse.ok()) {
        console.log(`⚠️ Status check failed: ${statusResponse.status()}`);
        continue;
      }

      const status = await statusResponse.json();

      if (status.status === 'completed' || status.status === 'failed') {
        completed = true;
        console.log('\n✅ Download finished!');
        console.log('📊 Final status:', JSON.stringify(status, null, 2));
      }

      // Log progress
      if (attempts % 10 === 0) {
        console.log(`⏳ Progress: ${status.progress || 0}%, Status: ${status.status}`);
      }
    }

    // Check the download directory
    const downloadPath = path.join(DOWNLOADS_DIR, taskId);
    console.log('\n📁 Checking download directory:', downloadPath);

    if (fs.existsSync(downloadPath)) {
      // List all files
      const listFiles = (dir: string, indent = ''): void => {
        try {
          const items = fs.readdirSync(dir);
          for (const item of items) {
            const fullPath = path.join(dir, item);
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
              console.log(`${indent}📁 ${item}/`);
              if (!item.startsWith('.') && item !== 'node_modules') {
                listFiles(fullPath, indent + '  ');
              }
            } else {
              const size = (stat.size / 1024).toFixed(1);
              const ext = path.extname(item).toLowerCase();
              const icon = ['.mp4', '.webm'].includes(ext) ? '🎬' :
                          ['.js'].includes(ext) ? '📜' :
                          ['.css'].includes(ext) ? '🎨' :
                          ['.html'].includes(ext) ? '📄' : '📎';
              console.log(`${indent}${icon} ${item} (${size}KB)`);
            }
          }
        } catch (e) {
          console.log(`${indent}❌ Error reading directory: ${e}`);
        }
      };

      listFiles(downloadPath);

      // Check for media folder specifically
      const mediaPath = path.join(downloadPath, 'media');
      if (fs.existsSync(mediaPath)) {
        console.log('\n✅ media/ folder EXISTS');
        const mediaFiles = fs.readdirSync(mediaPath);
        console.log('  Files:', mediaFiles);
      } else {
        console.log('\n❌ media/ folder DOES NOT EXIST');
      }

      // Check resource-map.json for video entries
      const resourceMapPath = path.join(downloadPath, 'resource-map.json');
      if (fs.existsSync(resourceMapPath)) {
        const resourceMap = JSON.parse(fs.readFileSync(resourceMapPath, 'utf-8'));
        console.log('\n📊 Resource Map Analysis:');
        console.log('  Total resources:', resourceMap.resources?.length || 0);
        console.log('  Failed resources:', resourceMap.failedResources || 0);

        // Find video entries
        const videoResources = (resourceMap.resources || []).filter((r: any) => {
          return r.type === 'media' ||
                 r.relativePath?.includes('media') ||
                 r.url?.includes('.mp4') ||
                 r.url?.includes('.webm');
        });

        console.log('\n🎬 Video resources in map:', videoResources.length);
        videoResources.forEach((v: any) => {
          console.log(`  URL: ${v.url?.substring(0, 80)}...`);
          console.log(`  Path: ${v.relativePath}`);
        });

        // Check for video URLs that might be mapped incorrectly
        const videoUrlResources = (resourceMap.resources || []).filter((r: any) => {
          return r.url?.includes('transcode') || r.url?.includes('video');
        });

        if (videoUrlResources.length > 0) {
          console.log('\n📹 Resources with "video" or "transcode" in URL:');
          videoUrlResources.forEach((v: any) => {
            console.log(`  ${v.url?.substring(0, 60)}... → ${v.relativePath}`);
          });
        }
      }

      // Check index.html for data-video-urls
      const indexPath = path.join(downloadPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        const html = fs.readFileSync(indexPath, 'utf-8');
        const videoUrlMatches = html.match(/data-video-urls\s*=\s*["']([^"']+)["']/gi);

        console.log('\n📝 data-video-urls in index.html:');
        if (videoUrlMatches) {
          console.log('  Found:', videoUrlMatches.length, 'occurrences');
          videoUrlMatches.slice(0, 5).forEach((m, i) => {
            const content = m.match(/=\s*["']([^"']+)["']/)?.[1] || '';
            console.log(`  [${i}]: ${content.substring(0, 100)}...`);

            // Check if it's a JS file (BUG!)
            if (content.includes('.js')) {
              console.log(`      ⚠️ BUG: Contains .js file!`);
            }
            // Check if it's a video file (CORRECT)
            if (content.includes('.mp4') || content.includes('.webm')) {
              console.log(`      ✅ Contains video file`);
            }
          });
        } else {
          console.log('  No data-video-urls found');
        }
      }
    } else {
      console.log('❌ Download directory does not exist:', downloadPath);
    }

    expect(completed).toBe(true);
  });

  test('Verify video URLs are extracted and queued for download', async ({ page }) => {
    // Navigate to the source site directly
    console.log('\n🌐 Navigating to source site...');

    await page.goto('https://oxbridge-template.webflow.io/', {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    // Extract video URLs from DOM
    const videoData = await page.evaluate(() => {
      const results: {
        dataVideoUrls: string[];
        videoSrcElements: string[];
        networkVideoRequests: string[];
      } = {
        dataVideoUrls: [],
        videoSrcElements: [],
        networkVideoRequests: []
      };

      // 1. Extract from data-video-urls attributes
      document.querySelectorAll('[data-video-urls]').forEach(el => {
        const urls = el.getAttribute('data-video-urls');
        if (urls) {
          urls.split(',').forEach(url => {
            const trimmed = url.trim();
            if (trimmed && trimmed.startsWith('http')) {
              results.dataVideoUrls.push(trimmed);
            }
          });
        }
      });

      // 2. Extract from video/source src
      document.querySelectorAll('video source, video[src]').forEach(el => {
        const src = el.getAttribute('src');
        if (src) {
          results.videoSrcElements.push(src);
        }
      });

      return results;
    });

    console.log('\n📹 Video URLs from DOM:');
    console.log('  data-video-urls:', videoData.dataVideoUrls.length);
    videoData.dataVideoUrls.slice(0, 5).forEach((url, i) => {
      console.log(`    [${i}] ${url.substring(0, 80)}...`);
    });

    console.log('  video/source src:', videoData.videoSrcElements.length);

    // Test if the video URLs are actually downloadable
    console.log('\n📥 Testing video URL accessibility...');

    for (const url of videoData.dataVideoUrls.slice(0, 2)) {
      try {
        const response = await page.request.head(url, { timeout: 10000 });
        console.log(`  ${url.substring(0, 60)}...`);
        console.log(`    Status: ${response.status()}`);
        console.log(`    Content-Type: ${response.headers()['content-type']}`);
        console.log(`    Size: ${response.headers()['content-length']} bytes`);
      } catch (e) {
        console.log(`  ❌ Failed to access: ${url.substring(0, 60)}...`);
        console.log(`     Error: ${e}`);
      }
    }

    expect(videoData.dataVideoUrls.length).toBeGreaterThan(0);
  });
});
