#!/usr/bin/env node
/**
 * Parallel Iconscout Downloader
 *
 * 여러 브라우저 인스턴스로 병렬 다운로드
 *
 * Usage:
 *   node parallel-download.js [워커수] [시작인덱스]
 *   node parallel-download.js 4        # 4개 병렬 실행
 *   node parallel-download.js 3 20     # 3개 병렬, 20번째 카테고리부터
 */

import { chromium } from 'playwright';
import fs from 'fs-extra';
import path from 'path';

const DOWNLOAD_DIR = '/mnt/b/@@@gif 아이콘/iconscout';
const AUTH_FILE = './auth-state.json';

// 모든 카테고리 (더 많이 추가)
const ALL_CATEGORIES = [
  // UI & Interface
  { query: 'arrow', limit: 300 },
  { query: 'button', limit: 200 },
  { query: 'menu', limit: 200 },
  { query: 'navigation', limit: 200 },
  { query: 'checkbox', limit: 100 },
  { query: 'radio', limit: 100 },
  { query: 'toggle', limit: 100 },
  { query: 'slider', limit: 100 },
  { query: 'input', limit: 150 },
  { query: 'form', limit: 150 },
  { query: 'dropdown', limit: 100 },
  { query: 'tab', limit: 100 },
  { query: 'modal', limit: 100 },
  { query: 'tooltip', limit: 50 },
  { query: 'scroll', limit: 100 },
  { query: 'cursor', limit: 100 },

  // Actions & Controls
  { query: 'play', limit: 150 },
  { query: 'pause', limit: 100 },
  { query: 'stop', limit: 100 },
  { query: 'forward', limit: 100 },
  { query: 'backward', limit: 100 },
  { query: 'refresh', limit: 100 },
  { query: 'reload', limit: 50 },
  { query: 'sync', limit: 100 },
  { query: 'download', limit: 200 },
  { query: 'upload', limit: 200 },
  { query: 'share', limit: 200 },
  { query: 'copy', limit: 150 },
  { query: 'paste', limit: 100 },
  { query: 'cut', limit: 100 },
  { query: 'undo', limit: 100 },
  { query: 'redo', limit: 100 },
  { query: 'zoom', limit: 150 },
  { query: 'expand', limit: 100 },
  { query: 'collapse', limit: 100 },
  { query: 'fullscreen', limit: 100 },
  { query: 'minimize', limit: 100 },
  { query: 'maximize', limit: 100 },

  // Business & Finance
  { query: 'chart', limit: 300 },
  { query: 'graph', limit: 200 },
  { query: 'money', limit: 200 },
  { query: 'dollar', limit: 150 },
  { query: 'euro', limit: 100 },
  { query: 'bitcoin', limit: 150 },
  { query: 'finance', limit: 200 },
  { query: 'bank', limit: 150 },
  { query: 'wallet', limit: 200 },
  { query: 'invoice', limit: 100 },
  { query: 'receipt', limit: 100 },
  { query: 'analytics', limit: 200 },
  { query: 'statistics', limit: 150 },
  { query: 'growth', limit: 100 },
  { query: 'profit', limit: 100 },
  { query: 'report', limit: 150 },

  // Technology
  { query: 'computer', limit: 300 },
  { query: 'laptop', limit: 200 },
  { query: 'desktop', limit: 150 },
  { query: 'monitor', limit: 150 },
  { query: 'keyboard', limit: 100 },
  { query: 'mouse', limit: 100 },
  { query: 'mobile', limit: 300 },
  { query: 'phone', limit: 300 },
  { query: 'smartphone', limit: 200 },
  { query: 'tablet', limit: 150 },
  { query: 'watch', limit: 150 },
  { query: 'smartwatch', limit: 100 },
  { query: 'cloud', limit: 300 },
  { query: 'server', limit: 200 },
  { query: 'database', limit: 200 },
  { query: 'storage', limit: 150 },
  { query: 'cpu', limit: 100 },
  { query: 'chip', limit: 100 },
  { query: 'code', limit: 200 },
  { query: 'programming', limit: 150 },
  { query: 'terminal', limit: 100 },
  { query: 'api', limit: 100 },
  { query: 'bug', limit: 100 },
  { query: 'wifi', limit: 150 },
  { query: 'bluetooth', limit: 100 },
  { query: 'network', limit: 200 },
  { query: 'internet', limit: 150 },
  { query: 'router', limit: 100 },
  { query: 'printer', limit: 100 },
  { query: 'scanner', limit: 50 },
  { query: 'usb', limit: 100 },
  { query: 'battery', limit: 150 },
  { query: 'power', limit: 150 },
  { query: 'robot', limit: 150 },
  { query: 'ai', limit: 200 },

  // Social & Communication
  { query: 'email', limit: 300 },
  { query: 'mail', limit: 200 },
  { query: 'inbox', limit: 100 },
  { query: 'send', limit: 150 },
  { query: 'chat', limit: 300 },
  { query: 'message', limit: 300 },
  { query: 'comment', limit: 200 },
  { query: 'conversation', limit: 100 },
  { query: 'notification', limit: 200 },
  { query: 'bell', limit: 150 },
  { query: 'alert', limit: 150 },
  { query: 'social', limit: 300 },
  { query: 'facebook', limit: 100 },
  { query: 'twitter', limit: 100 },
  { query: 'instagram', limit: 100 },
  { query: 'youtube', limit: 100 },
  { query: 'linkedin', limit: 100 },
  { query: 'tiktok', limit: 100 },
  { query: 'whatsapp', limit: 100 },
  { query: 'telegram', limit: 100 },
  { query: 'discord', limit: 100 },
  { query: 'slack', limit: 100 },
  { query: 'call', limit: 200 },
  { query: 'video call', limit: 100 },
  { query: 'microphone', limit: 150 },
  { query: 'speaker', limit: 150 },
  { query: 'headphone', limit: 150 },

  // Media & Entertainment
  { query: 'music', limit: 300 },
  { query: 'audio', limit: 200 },
  { query: 'sound', limit: 150 },
  { query: 'volume', limit: 150 },
  { query: 'video', limit: 300 },
  { query: 'movie', limit: 200 },
  { query: 'film', limit: 150 },
  { query: 'camera', limit: 300 },
  { query: 'photo', limit: 200 },
  { query: 'image', limit: 300 },
  { query: 'picture', limit: 200 },
  { query: 'gallery', limit: 150 },
  { query: 'album', limit: 100 },
  { query: 'game', limit: 200 },
  { query: 'gaming', limit: 150 },
  { query: 'controller', limit: 150 },
  { query: 'joystick', limit: 100 },
  { query: 'tv', limit: 150 },
  { query: 'television', limit: 100 },
  { query: 'screen', limit: 150 },
  { query: 'projector', limit: 100 },

  // E-commerce & Shopping
  { query: 'cart', limit: 300 },
  { query: 'shopping', limit: 300 },
  { query: 'bag', limit: 200 },
  { query: 'basket', limit: 150 },
  { query: 'store', limit: 200 },
  { query: 'shop', limit: 200 },
  { query: 'market', limit: 100 },
  { query: 'payment', limit: 200 },
  { query: 'credit card', limit: 200 },
  { query: 'debit card', limit: 100 },
  { query: 'visa', limit: 50 },
  { query: 'mastercard', limit: 50 },
  { query: 'paypal', limit: 50 },
  { query: 'discount', limit: 150 },
  { query: 'coupon', limit: 100 },
  { query: 'sale', limit: 150 },
  { query: 'price', limit: 100 },
  { query: 'tag', limit: 150 },
  { query: 'barcode', limit: 100 },
  { query: 'qr code', limit: 100 },
  { query: 'gift', limit: 200 },
  { query: 'delivery', limit: 150 },
  { query: 'shipping', limit: 150 },
  { query: 'package', limit: 200 },
  { query: 'box', limit: 200 },

  // Files & Documents
  { query: 'file', limit: 300 },
  { query: 'folder', limit: 300 },
  { query: 'document', limit: 300 },
  { query: 'pdf', limit: 150 },
  { query: 'word', limit: 100 },
  { query: 'excel', limit: 100 },
  { query: 'powerpoint', limit: 100 },
  { query: 'spreadsheet', limit: 100 },
  { query: 'presentation', limit: 100 },
  { query: 'text', limit: 150 },
  { query: 'note', limit: 200 },
  { query: 'notebook', limit: 150 },
  { query: 'clipboard', limit: 150 },
  { query: 'attachment', limit: 150 },
  { query: 'archive', limit: 150 },
  { query: 'zip', limit: 100 },
  { query: 'compress', limit: 100 },

  // Users & People
  { query: 'user', limit: 500 },
  { query: 'avatar', limit: 300 },
  { query: 'profile', limit: 200 },
  { query: 'account', limit: 200 },
  { query: 'person', limit: 300 },
  { query: 'people', limit: 300 },
  { query: 'team', limit: 200 },
  { query: 'group', limit: 200 },
  { query: 'community', limit: 100 },
  { query: 'contact', limit: 200 },
  { query: 'address book', limit: 100 },
  { query: 'business card', limit: 100 },
  { query: 'man', limit: 200 },
  { query: 'woman', limit: 200 },
  { query: 'child', limit: 100 },
  { query: 'family', limit: 150 },
  { query: 'employee', limit: 100 },
  { query: 'manager', limit: 100 },
  { query: 'admin', limit: 100 },

  // Settings & Security
  { query: 'settings', limit: 300 },
  { query: 'gear', limit: 200 },
  { query: 'cog', limit: 150 },
  { query: 'wrench', limit: 150 },
  { query: 'tool', limit: 200 },
  { query: 'configuration', limit: 100 },
  { query: 'preference', limit: 100 },
  { query: 'option', limit: 100 },
  { query: 'lock', limit: 300 },
  { query: 'unlock', limit: 150 },
  { query: 'key', limit: 200 },
  { query: 'password', limit: 150 },
  { query: 'security', limit: 300 },
  { query: 'shield', limit: 200 },
  { query: 'protection', limit: 100 },
  { query: 'firewall', limit: 100 },
  { query: 'antivirus', limit: 100 },
  { query: 'privacy', limit: 150 },
  { query: 'fingerprint', limit: 150 },
  { query: 'face id', limit: 100 },
  { query: 'verification', limit: 100 },
  { query: 'authentication', limit: 100 },

  // Search & Filter
  { query: 'search', limit: 300 },
  { query: 'find', limit: 150 },
  { query: 'magnifier', limit: 150 },
  { query: 'filter', limit: 200 },
  { query: 'sort', limit: 150 },
  { query: 'order', limit: 100 },

  // Edit & Modify
  { query: 'edit', limit: 300 },
  { query: 'pencil', limit: 200 },
  { query: 'pen', limit: 200 },
  { query: 'write', limit: 150 },
  { query: 'draw', limit: 150 },
  { query: 'paint', limit: 150 },
  { query: 'brush', limit: 150 },
  { query: 'eraser', limit: 100 },
  { query: 'crop', limit: 150 },
  { query: 'resize', limit: 100 },
  { query: 'rotate', limit: 150 },
  { query: 'flip', limit: 100 },
  { query: 'transform', limit: 100 },

  // Add & Remove
  { query: 'add', limit: 200 },
  { query: 'plus', limit: 200 },
  { query: 'create', limit: 150 },
  { query: 'new', limit: 150 },
  { query: 'remove', limit: 150 },
  { query: 'minus', limit: 150 },
  { query: 'delete', limit: 200 },
  { query: 'trash', limit: 200 },
  { query: 'bin', limit: 100 },
  { query: 'close', limit: 200 },
  { query: 'cancel', limit: 150 },
  { query: 'clear', limit: 100 },

  // Confirm & Status
  { query: 'check', limit: 300 },
  { query: 'checkmark', limit: 200 },
  { query: 'tick', limit: 150 },
  { query: 'done', limit: 150 },
  { query: 'complete', limit: 100 },
  { query: 'success', limit: 150 },
  { query: 'approved', limit: 100 },
  { query: 'verified', limit: 100 },
  { query: 'error', limit: 200 },
  { query: 'warning', limit: 200 },
  { query: 'danger', limit: 100 },
  { query: 'info', limit: 150 },
  { query: 'help', limit: 200 },
  { query: 'question', limit: 200 },
  { query: 'exclamation', limit: 100 },

  // Navigation & Location
  { query: 'home', limit: 300 },
  { query: 'house', limit: 200 },
  { query: 'building', limit: 200 },
  { query: 'office', limit: 150 },
  { query: 'location', limit: 300 },
  { query: 'pin', limit: 200 },
  { query: 'marker', limit: 150 },
  { query: 'map', limit: 300 },
  { query: 'compass', limit: 150 },
  { query: 'direction', limit: 150 },
  { query: 'route', limit: 100 },
  { query: 'gps', limit: 150 },
  { query: 'globe', limit: 200 },
  { query: 'world', limit: 200 },
  { query: 'earth', limit: 150 },
  { query: 'country', limit: 100 },
  { query: 'flag', limit: 200 },

  // Time & Date
  { query: 'time', limit: 200 },
  { query: 'clock', limit: 300 },
  { query: 'watch', limit: 150 },
  { query: 'timer', limit: 150 },
  { query: 'stopwatch', limit: 100 },
  { query: 'alarm', limit: 150 },
  { query: 'calendar', limit: 300 },
  { query: 'date', limit: 150 },
  { query: 'schedule', limit: 150 },
  { query: 'event', limit: 150 },
  { query: 'appointment', limit: 100 },
  { query: 'reminder', limit: 100 },
  { query: 'history', limit: 150 },

  // Weather & Nature
  { query: 'weather', limit: 300 },
  { query: 'sun', limit: 200 },
  { query: 'sunny', limit: 100 },
  { query: 'moon', limit: 200 },
  { query: 'star', limit: 300 },
  { query: 'cloud', limit: 200 },
  { query: 'cloudy', limit: 100 },
  { query: 'rain', limit: 150 },
  { query: 'snow', limit: 150 },
  { query: 'thunder', limit: 100 },
  { query: 'lightning', limit: 100 },
  { query: 'wind', limit: 100 },
  { query: 'temperature', limit: 100 },
  { query: 'thermometer', limit: 100 },
  { query: 'tree', limit: 200 },
  { query: 'leaf', limit: 200 },
  { query: 'flower', limit: 200 },
  { query: 'plant', limit: 150 },
  { query: 'mountain', limit: 100 },
  { query: 'water', limit: 150 },
  { query: 'fire', limit: 200 },
  { query: 'flame', limit: 150 },

  // Favorites & Rating
  { query: 'heart', limit: 300 },
  { query: 'love', limit: 200 },
  { query: 'like', limit: 200 },
  { query: 'favorite', limit: 200 },
  { query: 'bookmark', limit: 200 },
  { query: 'star rating', limit: 100 },
  { query: 'thumbs up', limit: 150 },
  { query: 'thumbs down', limit: 100 },
  { query: 'vote', limit: 100 },
  { query: 'review', limit: 100 },

  // Food & Drink
  { query: 'food', limit: 300 },
  { query: 'restaurant', limit: 150 },
  { query: 'meal', limit: 100 },
  { query: 'breakfast', limit: 100 },
  { query: 'lunch', limit: 100 },
  { query: 'dinner', limit: 100 },
  { query: 'pizza', limit: 100 },
  { query: 'burger', limit: 100 },
  { query: 'coffee', limit: 200 },
  { query: 'tea', limit: 100 },
  { query: 'drink', limit: 200 },
  { query: 'beer', limit: 100 },
  { query: 'wine', limit: 100 },
  { query: 'fruit', limit: 150 },
  { query: 'vegetable', limit: 100 },
  { query: 'cake', limit: 100 },
  { query: 'ice cream', limit: 100 },

  // Health & Medical
  { query: 'health', limit: 300 },
  { query: 'medical', limit: 200 },
  { query: 'hospital', limit: 150 },
  { query: 'doctor', limit: 150 },
  { query: 'nurse', limit: 100 },
  { query: 'medicine', limit: 150 },
  { query: 'pill', limit: 150 },
  { query: 'drug', limit: 100 },
  { query: 'pharmacy', limit: 100 },
  { query: 'first aid', limit: 100 },
  { query: 'ambulance', limit: 100 },
  { query: 'heart rate', limit: 100 },
  { query: 'fitness', limit: 200 },
  { query: 'gym', limit: 150 },
  { query: 'workout', limit: 150 },
  { query: 'exercise', limit: 150 },
  { query: 'yoga', limit: 100 },
  { query: 'meditation', limit: 100 },
  { query: 'sleep', limit: 100 },

  // Education & Learning
  { query: 'education', limit: 300 },
  { query: 'school', limit: 200 },
  { query: 'university', limit: 100 },
  { query: 'student', limit: 150 },
  { query: 'teacher', limit: 100 },
  { query: 'book', limit: 300 },
  { query: 'library', limit: 150 },
  { query: 'study', limit: 150 },
  { query: 'learning', limit: 100 },
  { query: 'course', limit: 100 },
  { query: 'graduation', limit: 100 },
  { query: 'certificate', limit: 150 },
  { query: 'diploma', limit: 100 },
  { query: 'exam', limit: 100 },
  { query: 'test', limit: 100 },
  { query: 'quiz', limit: 100 },
  { query: 'science', limit: 150 },
  { query: 'math', limit: 100 },
  { query: 'chemistry', limit: 100 },
  { query: 'physics', limit: 100 },
  { query: 'biology', limit: 100 },

  // Transport & Travel
  { query: 'car', limit: 300 },
  { query: 'vehicle', limit: 200 },
  { query: 'bus', limit: 150 },
  { query: 'train', limit: 150 },
  { query: 'subway', limit: 100 },
  { query: 'taxi', limit: 100 },
  { query: 'bike', limit: 200 },
  { query: 'bicycle', limit: 150 },
  { query: 'motorcycle', limit: 100 },
  { query: 'airplane', limit: 200 },
  { query: 'plane', limit: 150 },
  { query: 'flight', limit: 100 },
  { query: 'airport', limit: 100 },
  { query: 'ship', limit: 150 },
  { query: 'boat', limit: 150 },
  { query: 'travel', limit: 300 },
  { query: 'vacation', limit: 150 },
  { query: 'holiday', limit: 100 },
  { query: 'trip', limit: 100 },
  { query: 'luggage', limit: 150 },
  { query: 'suitcase', limit: 100 },
  { query: 'passport', limit: 100 },
  { query: 'ticket', limit: 150 },
  { query: 'hotel', limit: 150 },
  { query: 'beach', limit: 100 },

  // Sports
  { query: 'sports', limit: 300 },
  { query: 'football', limit: 200 },
  { query: 'soccer', limit: 150 },
  { query: 'basketball', limit: 150 },
  { query: 'baseball', limit: 100 },
  { query: 'tennis', limit: 100 },
  { query: 'golf', limit: 100 },
  { query: 'swimming', limit: 100 },
  { query: 'running', limit: 150 },
  { query: 'cycling', limit: 100 },
  { query: 'trophy', limit: 150 },
  { query: 'medal', limit: 150 },
  { query: 'award', limit: 200 },
  { query: 'winner', limit: 100 },
  { query: 'champion', limit: 100 },

  // Miscellaneous
  { query: 'light', limit: 200 },
  { query: 'lamp', limit: 150 },
  { query: 'bulb', limit: 150 },
  { query: 'idea', limit: 200 },
  { query: 'creative', limit: 100 },
  { query: 'innovation', limit: 100 },
  { query: 'magic', limit: 100 },
  { query: 'sparkle', limit: 100 },
  { query: 'crown', limit: 150 },
  { query: 'diamond', limit: 150 },
  { query: 'gem', limit: 100 },
  { query: 'ring', limit: 100 },
  { query: 'glasses', limit: 150 },
  { query: 'sunglasses', limit: 100 },
  { query: 'umbrella', limit: 150 },
  { query: 'puzzle', limit: 150 },
  { query: 'target', limit: 150 },
  { query: 'goal', limit: 100 },
  { query: 'flag', limit: 150 },
  { query: 'rocket', limit: 200 },
  { query: 'satellite', limit: 100 },
  { query: 'space', limit: 150 },
  { query: 'alien', limit: 100 },
  { query: 'ufo', limit: 100 },

  // Emojis & Expressions
  { query: 'emoji', limit: 300 },
  { query: 'smile', limit: 200 },
  { query: 'happy', limit: 150 },
  { query: 'sad', limit: 100 },
  { query: 'angry', limit: 100 },
  { query: 'laugh', limit: 100 },
  { query: 'cry', limit: 100 },
  { query: 'face', limit: 200 },
  { query: 'expression', limit: 100 },
];

// 워커별로 카테고리 다운로드
async function workerDownload(workerId, categories, authState) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addCookies(authState.cookies);

  let totalDownloaded = 0;

  for (const { query, limit } of categories) {
    const outputDir = path.join(DOWNLOAD_DIR, query.replace(/\s+/g, '-'));
    await fs.ensureDir(outputDir);

    // 이미 다운로드된 파일 체크
    const existingFiles = await fs.readdir(outputDir).catch(() => []);
    if (existingFiles.length >= limit * 0.9) {
      console.log(`[W${workerId}] "${query}" 건너뜀 (이미 ${existingFiles.length}개 존재)`);
      continue;
    }

    console.log(`[W${workerId}] "${query}" 시작 (목표: ${limit}개)`);

    try {
      const page = await context.newPage();
      const searchUrl = `https://iconscout.com/search?query=${encodeURIComponent(query)}&asset=icon`;
      await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(2000);

      let downloaded = existingFiles.length;
      let scrollCount = 0;
      const maxScrolls = Math.ceil(limit / 15) + 5;
      const downloadedIds = new Set(existingFiles.map(f => f.replace('.svg', '')));

      while (downloaded < limit && scrollCount < maxScrolls) {
        const iconLinks = await page.$$eval('a[href*="/icon/"]', links =>
          links.map(a => a.getAttribute('href')).filter(Boolean)
        );

        for (const href of iconLinks) {
          if (downloaded >= limit) break;

          const iconId = href.split('/').pop();
          if (downloadedIds.has(iconId)) continue;
          downloadedIds.add(iconId);

          try {
            const iconUrl = `https://iconscout.com${href}`;
            const iconPage = await context.newPage();
            await iconPage.goto(iconUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
            await iconPage.waitForTimeout(500);

            const svg = await iconPage.$('svg.icon-preview, [class*="preview"] svg, .asset-preview svg, svg[class*="Icon"]');

            if (svg) {
              const svgContent = await svg.evaluate(el => el.outerHTML);
              const filePath = path.join(outputDir, `${iconId}.svg`);
              await fs.writeFile(filePath, svgContent);
              downloaded++;
              totalDownloaded++;
            }

            await iconPage.close();
          } catch (e) {
            // 무시
          }
        }

        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 2));
        await page.waitForTimeout(800);
        scrollCount++;

        const loadMore = await page.$('button:has-text("Load More")');
        if (loadMore) {
          await loadMore.click().catch(() => {});
          await page.waitForTimeout(1000);
        }
      }

      await page.close();
      console.log(`[W${workerId}] "${query}" 완료: ${downloaded}개`);

    } catch (e) {
      console.log(`[W${workerId}] "${query}" 오류: ${e.message}`);
    }
  }

  await browser.close();
  return totalDownloaded;
}

async function main() {
  const numWorkers = parseInt(process.argv[2]) || 4;
  const startIndex = parseInt(process.argv[3]) || 0;

  console.log('\n═══════════════════════════════════════════════════');
  console.log('       Iconscout 병렬 다운로더');
  console.log('═══════════════════════════════════════════════════\n');

  const authState = await fs.readJSON(AUTH_FILE);

  // 시작 인덱스부터 카테고리 선택
  const categories = ALL_CATEGORIES.slice(startIndex);

  console.log(`📁 저장 위치: ${DOWNLOAD_DIR}`);
  console.log(`👷 워커 수: ${numWorkers}`);
  console.log(`📦 카테고리: ${categories.length}개`);
  console.log(`📊 예상 아이콘: ${categories.reduce((sum, c) => sum + c.limit, 0)}개\n`);

  // 카테고리를 워커들에게 분배
  const workerCategories = Array.from({ length: numWorkers }, () => []);
  categories.forEach((cat, i) => {
    workerCategories[i % numWorkers].push(cat);
  });

  const startTime = Date.now();

  // 병렬 실행
  const results = await Promise.all(
    workerCategories.map((cats, i) => workerDownload(i + 1, cats, authState))
  );

  const totalDownloaded = results.reduce((sum, r) => sum + r, 0);
  const elapsed = Math.round((Date.now() - startTime) / 1000 / 60);

  console.log('\n═══════════════════════════════════════════════════');
  console.log(`  ✅ 병렬 다운로드 완료!`);
  console.log(`  📊 총 ${totalDownloaded}개 아이콘`);
  console.log(`  ⏱️  소요 시간: ${elapsed}분`);
  console.log('═══════════════════════════════════════════════════\n');
}

main().catch(console.error);
