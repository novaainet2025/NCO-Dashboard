#!/usr/bin/env node
/**
 * 다운로드된 사이트 완전 수정 스크립트
 * - 모든 외부 URL → 로컬 상대 경로
 * - 모든 /api/downloader/file → 상대 경로
 * - 모든 절대 경로 (/) → 상대 경로
 */

const fs = require('fs');
const path = require('path');

const taskId = process.argv[2];
if (!taskId) {
  console.error('Usage: node fix-downloaded-site.js <taskId>');
  process.exit(1);
}

const saveDir = path.join('/mnt/d/NCO-Dashboard/downloads', taskId);
if (!fs.existsSync(saveDir)) {
  console.error('Directory not found:', saveDir);
  process.exit(1);
}

// resource-map.json에서 baseUrl 추출
let baseUrl = '';
let baseHost = '';
try {
  const resourceMap = JSON.parse(fs.readFileSync(path.join(saveDir, 'resource-map.json'), 'utf-8'));
  baseUrl = resourceMap.baseUrl;
  baseHost = new URL(baseUrl).hostname;
  console.log('Base URL:', baseUrl);
  console.log('Base Host:', baseHost);
} catch (e) {
  console.error('Failed to read resource-map.json:', e.message);
  process.exit(1);
}

// 재귀적으로 HTML 파일 찾기
function findHtmlFiles(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && !['node_modules', 'screenshots', '.git'].includes(entry.name)) {
      files.push(...findHtmlFiles(fullPath));
    } else if (entry.name.endsWith('.html') || entry.name.endsWith('.htm')) {
      files.push(fullPath);
    }
  }
  return files;
}

const htmlFiles = findHtmlFiles(saveDir);
console.log(`Found ${htmlFiles.length} HTML files\n`);

let totalStats = {
  absoluteUrls: 0,
  apiPaths: 0,
  rootPaths: 0,
  filesModified: 0
};

for (const filePath of htmlFiles) {
  let html = fs.readFileSync(filePath, 'utf-8');
  const original = html;

  // 현재 파일의 상대 경로 깊이 계산
  const relativePath = path.relative(saveDir, filePath);
  const depth = relativePath.split(path.sep).length - 1;
  const prefix = depth > 0 ? '../'.repeat(depth) : './';

  let stats = { absoluteUrls: 0, apiPaths: 0, rootPaths: 0 };

  // 1. 절대 URL 변환 (href/src="https://baseHost/...")
  const escapedHost = baseHost.replace(/\./g, '\\.');
  const absolutePattern = new RegExp(
    `(href|src)=["'](https?://${escapedHost})(/[^"'#?]*)?([#?][^"']*)?["']`,
    'gi'
  );

  html = html.replace(absolutePattern, (match, attr, origin, urlPath, extra) => {
    stats.absoluteUrls++;

    // 경로가 없거나 루트
    if (!urlPath || urlPath === '/') {
      return `${attr}="${prefix}index.html${extra || ''}"`;
    }

    // 경로 정리
    let cleanPath = urlPath.replace(/^\//, '').replace(/\/$/, '');

    // 이미 확장자가 있으면 그대로
    if (/\.(html?|css|js|png|jpg|jpeg|gif|svg|webp|mp4|webm|woff2?|ttf|eot|pdf)$/i.test(cleanPath)) {
      return `${attr}="${prefix}${cleanPath}${extra || ''}"`;
    }

    // 디렉토리 → path/index.html
    return `${attr}="${prefix}${cleanPath}/index.html${extra || ''}"`;
  });

  // 2. /api/downloader/file?path=... 변환
  html = html.replace(/(href|src)=["']\/api\/downloader\/file\?path=([^"'\s>]+)["']/g, (match, attr, encodedPath) => {
    stats.apiPaths++;
    const decodedPath = decodeURIComponent(encodedPath);
    if (decodedPath.startsWith(saveDir)) {
      const relPath = decodedPath.substring(saveDir.length + 1);
      return `${attr}="${prefix}${relPath}"`;
    }
    return match;
  });

  // 3. 루트 경로 변환 (href="/about" → href="./about/index.html")
  // 단, #anchor나 javascript:는 제외
  html = html.replace(/(href|src)=["']\/([^"'#?][^"']*)["']/g, (match, attr, urlPath) => {
    // 이미 api나 특수 경로는 제외
    if (urlPath.startsWith('api/') || urlPath.startsWith('@')) {
      return match;
    }
    stats.rootPaths++;

    let cleanPath = urlPath.replace(/\/$/, '');

    // 확장자가 있으면 그대로
    if (/\.(html?|css|js|png|jpg|jpeg|gif|svg|webp|mp4|webm|woff2?|ttf|eot|pdf)$/i.test(cleanPath)) {
      return `${attr}="${prefix}${cleanPath}"`;
    }

    // 디렉토리 → path/index.html
    return `${attr}="${prefix}${cleanPath}/index.html"`;
  });

  // 4. CSS url() 내 /api/downloader/file 변환
  html = html.replace(/url\(["']?\/api\/downloader\/file\?path=([^"'\s\)]+)["']?\)/g, (match, encodedPath) => {
    stats.apiPaths++;
    const decodedPath = decodeURIComponent(encodedPath);
    if (decodedPath.startsWith(saveDir)) {
      const relPath = decodedPath.substring(saveDir.length + 1);
      return `url("${prefix}${relPath}")`;
    }
    return match;
  });

  // 4.5 srcset 내 /api/downloader/file 변환
  html = html.replace(/srcset="([^"]*)"/g, (match, srcsetValue) => {
    if (!srcsetValue.includes('/api/downloader/file')) {
      return match;
    }
    const fixed = srcsetValue.replace(/\/api\/downloader\/file\?path=([^\s,]+)/g, (m, encodedPath) => {
      stats.apiPaths++;
      const decodedPath = decodeURIComponent(encodedPath);
      if (decodedPath.startsWith(saveDir)) {
        return prefix + decodedPath.substring(saveDir.length + 1);
      }
      return m;
    });
    return `srcset="${fixed}"`;
  });

  // 5. Framer 리소스 URL 변환 (framerusercontent.com 등)
  html = html.replace(/(href|src)=["'](https?:\/\/framerusercontent\.com\/[^"']+)["']/g, (match, attr, url) => {
    // 이미 로컬에 다운로드된 리소스인지 확인
    // URL에서 파일명 추출 시도
    try {
      const urlObj = new URL(url);
      const pathParts = urlObj.pathname.split('/');
      const fileName = pathParts[pathParts.length - 1];

      // 각 리소스 폴더에서 파일 찾기
      for (const folder of ['images', 'fonts', 'js', 'css', 'videos']) {
        const folderPath = path.join(saveDir, folder);
        if (fs.existsSync(folderPath)) {
          const files = fs.readdirSync(folderPath);
          const found = files.find(f => f.includes(fileName.split('.')[0]));
          if (found) {
            stats.absoluteUrls++;
            return `${attr}="${prefix}${folder}/${found}"`;
          }
        }
      }
    } catch (e) {}
    return match;
  });

  if (html !== original) {
    fs.writeFileSync(filePath, html, 'utf-8');
    totalStats.absoluteUrls += stats.absoluteUrls;
    totalStats.apiPaths += stats.apiPaths;
    totalStats.rootPaths += stats.rootPaths;
    totalStats.filesModified++;
    console.log(`${path.relative(saveDir, filePath)}: ${stats.absoluteUrls} URLs, ${stats.apiPaths} API, ${stats.rootPaths} root`);
  }
}

console.log('\n========== SUMMARY ==========');
console.log(`Files modified: ${totalStats.filesModified}`);
console.log(`Absolute URLs fixed: ${totalStats.absoluteUrls}`);
console.log(`API paths fixed: ${totalStats.apiPaths}`);
console.log(`Root paths fixed: ${totalStats.rootPaths}`);
console.log(`Total fixes: ${totalStats.absoluteUrls + totalStats.apiPaths + totalStats.rootPaths}`);
