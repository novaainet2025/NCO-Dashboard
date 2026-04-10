# Web Downloader Plugin - Download Flow Analysis

## File Location
`/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts`

---

## Overview

The Web Downloader plugin is a comprehensive web scraping system that:
1. Downloads entire websites using Puppeteer
2. Extracts and processes resources (CSS, JS, images, fonts)
3. Converts URLs from remote to local paths
4. Preserves animations and dynamic styles
5. Supports Next.js migration and Framer/Webflow sites

---

## Download Flow Architecture

### 1. Main Entry Point: `executeDownload(task)`
**Location:** Lines 877-2700

```
executeDownload(task)
  ├─ Browser initialization (Puppeteer)
  ├─ BFS URL crawling (runBfsCrawl)
  │  └─ processPage(url, depth) × N pages
  └─ Task completion & metadata
```

### 2. BFS Crawl Loop: `runBfsCrawl()`
**Location:** Lines 2600-2650

Processes URLs from a queue:
- **Priority:** FIFO (first-in-first-out) breadth-first
- **Limits:**
  - Max pages: `MAX_PAGES` (usually 100)
  - Max depth: `maxDepth` (usually 3)
  - Timeout: 5 minutes
- **For each URL:** Calls `processPage(url, depth)`

---

## Critical Download Sequence

### Phase 1: Page Crawl & Network Interception
**Location:** Lines 1505-1530 (`processPage`)

```typescript
async function processPage(url, depth) {
  // 1. Load page with Puppeteer
  await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });

  // 2. Scroll to trigger lazy-loading
  await scrollPage();

  // 3. Wait for all network requests
  await page.waitForLoadState('networkidle');
}
```

**Network Interception:** Lines 1078-1153
- Listens to all HTTP responses via `page.on('response')`
- Automatically categorizes and downloads:
  - **CSS files** → `css/` folder
  - **JavaScript** → `js/` folder
  - **Images** → `images/` folder
  - **Fonts** → `fonts/` folder
  - **Videos** → `videos/` folder
  - **Others** → `other/` folder

---

### Phase 2: Resource Download Functions

#### A. `downloadUrl(url, subdir)` - Generic Download
**Location:** Lines 1015-1075

```typescript
async function downloadUrl(url, subdir = 'other') {
  // 1. HTTP GET request (http/https)
  const response = protocol.get(url, { timeout: 15000 }, ...);

  // 2. Buffer the entire response
  const chunks = [];
  response.on('data', chunk => chunks.push(chunk));

  // 3. Write to disk
  const filePath = path.join(saveDir, subdir, fileName);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, buffer);  // ← WRITE POINT 1

  // 4. Track in resourceMap
  resourceMap.set(url, relativePath);
}
```

**Key Point:** Raw binary buffer is written directly to disk without post-processing.

#### B. Response Interceptor - Automatic Download
**Location:** Lines 1078-1153

```typescript
page.on('response', async (response) => {
  const buffer = await response.body();

  // Determine subdir by content-type
  if (contentType.includes('text/css')) {
    subdir = 'css';
  } else if (contentType.includes('javascript')) {
    subdir = 'js';
  } else if (contentType.includes('image/')) {
    subdir = 'images';
  }

  // Write to disk
  await fs.writeFile(filePath, buffer);  // ← WRITE POINT 2

  // Track resource
  resourceMap.set(url, relativePath);
});
```

---

### Phase 3: Resource URL Extraction & Processing

#### A. Extract Resource URLs: `extractResourceUrls()`
**Location:** Lines 1175-1350

Finds all resource URLs from the page DOM:
- CSS links: `<link rel="stylesheet">`
- JavaScript: `<script src>`, `<link as="script">`
- Images: `<img src>`, `background-image` properties
- Fonts: `@font-face` in CSS, Google Fonts
- Videos: `<video>` tags
- Others: Lottie JSON, manifests, etc.

#### B. CSS File Processing: URL Fixing
**Location:** Lines 1917-1975

```typescript
// After ALL resources downloaded
for (const { filePath, cssUrl } of cssFilePaths) {
  let cssContent = await fs.readFile(filePath, 'utf-8');
  let cssModified = false;

  // Replace absolute URLs with relative paths
  for (const [originalUrl, localPath] of resourceMap.entries()) {
    const cssRelativePath = '../' + localPath;

    // Absolute URL replacement
    if (cssContent.includes(originalUrl)) {
      cssContent = cssContent.split(originalUrl).join(cssRelativePath);
      cssModified = true;
    }

    // Pathname replacement
    try {
      const urlPath = new URL(originalUrl).pathname;
      if (urlPath && cssContent.includes(urlPath)) {
        cssContent = cssContent.split(urlPath).join(cssRelativePath);
        cssModified = true;
      }
    } catch {}
  }

  if (cssModified) {
    await fs.writeFile(filePath, cssContent, 'utf-8');  // ← WRITE POINT 3
  }
}
```

**⚠️ Problem:** JavaScript files are NOT processed for URL fixing at this stage!

#### C. HTML URL Conversion
**Location:** Lines 2020-2160

The HTML file gets extensive URL rewriting:

```typescript
// 1. Direct resource URL replacement (lines 2040-2068)
for (const [originalUrl, localPath] of resourceMap.entries()) {
  html = html.split(originalUrl).join(adjustedPath);
}

// 2. CDN pattern matching (lines 2072-2110)
const cdnPatterns = [
  /https:\/\/cdn\.prod\.website-files\.com\/[^\s"'<>]+/g,
  /https:\/\/assets\.website-files\.com\/[^\s"'<>]+/g,
  // ... more patterns
];
for (const pattern of cdnPatterns) {
  // Try to match locally downloaded files
  const matches = html.match(pattern) || [];
  for (const cdnUrl of matches) {
    const localMatch = findLocalMatch(fileName);
    if (localMatch) {
      html = html.split(cdnUrl).join(adjustedPath);
    }
  }
}

// 3. Server-side extension conversion (lines 2132-2159)
html = html.replace(
  /(<a[^>]*\s)href\s*=\s*["']([^"']*\.(php|asp|aspx|jsp|cfm|cgi|pl|py|rb|do|action|shtml|phtml|php[3-8]?))(\?[^"']*)?["']/gi,
  (match, prefix, href, ext, query) => {
    const newHref = href.replace(/\.(php|asp|aspx|jsp|cfm|cgi|pl|py|rb|do|action|shtml|phtml|php[3-8]?)$/i, '.html');
    return prefix + 'href="' + newHref + (query || '') + '"';
  }
);

// 4. JavaScript inline URL conversion (lines 2150-2159)
html = html.replace(
  /(['"])([^'"]*\.(php|asp|aspx|jsp|cfm|cgi|pl|py|rb|do|action|shtml|phtml|php[3-8]?))(\?[^'"]*)?\\1/gi,
  (match, quote, url, ext, query) => {
    if (url.startsWith('http')) return match;
    const newUrl = url.replace(/\.(php|asp|aspx|jsp|cfm|cgi|pl|py|rb|do|action|shtml|phtml|php[3-8]?)$/i, '.html');
    return quote + newUrl + (query || '') + quote;
  }
);
```

---

### Phase 4: HTML Save
**Location:** Line 2560

```typescript
console.log(JSON.stringify({ type: 'debug', step: 13, message: 'Saving HTML to: ' + htmlPath }));
await fs.mkdir(path.dirname(htmlPath), { recursive: true });
await fs.writeFile(htmlPath, html);  // ← WRITE POINT 4
```

---

## File Write Points (CRITICAL FOR POST-PROCESSING)

| # | Location | File Type | When | Purpose |
|---|----------|-----------|------|---------|
| **1** | Line 1049 | CSS/JS/Images | During network intercept | Generic URL download |
| **2** | Line 1134 | CSS/JS/Images | Response interceptor | Automatic resource capture |
| **3** | Lines 1971, 5708 | CSS only | After all downloads | CSS URL fixing |
| **4** | Line 2560 | HTML | End of processing | Main HTML with converted URLs |
| **5** | Line 5931 | HTML | Webflow cleanup | Cleaned Webflow HTML |
| **6** | Line 6043 | HTML | Post-migration | After jQuery processing |

---

## Critical Issues & Opportunities

### Issue 1: JavaScript Files Not Post-Processed ⚠️

**Current Flow:**
1. JS downloaded (Line 1049 or 1134) → Raw buffer written
2. JS NOT processed for URL fixing
3. Only HTML has URL conversion for inline JS (Line 2150-2159)

**Gap:** External JS files with relative imports/URLs are NOT fixed.

**Example Problem:**
```javascript
// Original download: js/app.js
fetch('./api/data.json')     // ← NOT FIXED to ../api/data.json
import { Component } from './components.js'  // ← NOT FIXED
```

---

### Issue 2: CSS URL Fixing Logic Incomplete

**Current Code (Lines 1944-1975):**
- Only processes **CSS files in the resourceMap**
- Missing: CSS files loaded via inline `<style>` tags or dynamically
- Missing: CSS in Framer animation chunks (lines 2240-2400)

---

## Best Place for Post-Processing: URL Fixing

### Recommended Location #1: After CSS Download (BEST)
**File:** `vite-web-downloader-plugin.ts`
**Lines:** 1970-1975 (existing CSS fix location)

```typescript
// Add new function for CSS/JS post-processing
async function postProcessResourceFile(
  filePath: string,
  resourceMap: Map<string, string>,
  basePath: string = 'css'
): Promise<boolean> {
  const ext = path.extname(filePath).toLowerCase();
  if (!['.css', '.js'].includes(ext)) return false;

  let content = await fs.readFile(filePath, 'utf-8');
  let modified = false;

  // Process URLs
  for (const [originalUrl, localPath] of resourceMap.entries()) {
    const relPath = basePath === 'js' ? './' : '../';
    const adjustedPath = relPath + localPath;

    if (content.includes(originalUrl)) {
      content = content.split(originalUrl).join(adjustedPath);
      modified = true;
    }
  }

  if (modified) {
    await fs.writeFile(filePath, content, 'utf-8');
  }
  return modified;
}

// Then call it after each CSS/JS download:
// Option A: In downloadUrl() callback
if (filePath) {
  await postProcessResourceFile(filePath, resourceMap, 'css');
}

// Option B: After all resources downloaded
for (const jsUrl of [...new Set(resourceUrls.js)]) {
  if (!downloadedUrls.has(jsUrl)) {
    const filePath = await downloadUrl(jsUrl, 'js');
    if (filePath) {
      await postProcessResourceFile(filePath, resourceMap, 'js');
    }
  }
}
```

---

### Recommended Location #2: In Response Interceptor (EARLY)
**File:** `vite-web-downloader-plugin.ts`
**Lines:** 1078-1153

Problem: At this point, not all resources are downloaded yet, so URL mapping is incomplete.

**Not recommended** for comprehensive URL fixing (would need multiple passes).

---

### Recommended Location #3: Batch Post-Processing After Download
**File:** `vite-web-downloader-plugin.ts`
**After Line:** 2560 (after HTML saved)

```typescript
// After all downloads & HTML processing complete
const postProcessAllResources = async () => {
  const cssDir = path.join(saveDir, 'css');
  const jsDir = path.join(saveDir, 'js');

  // Process all CSS files
  if (await fs.access(cssDir).then(() => true).catch(() => false)) {
    const cssFiles = await fs.readdir(cssDir);
    for (const file of cssFiles.filter(f => f.endsWith('.css'))) {
      await postProcessResourceFile(
        path.join(cssDir, file),
        resourceMap,
        'css'
      );
    }
  }

  // Process all JS files
  if (await fs.access(jsDir).then(() => true).catch(() => false)) {
    const jsFiles = await fs.readdir(jsDir);
    for (const file of jsFiles.filter(f => f.endsWith('.js'))) {
      await postProcessResourceFile(
        path.join(jsDir, file),
        resourceMap,
        'js'
      );
    }
  }
};

await postProcessAllResources();
```

---

## Resource Map Structure

**Location:** Lines 1050-1060

```typescript
resourceMap: Map<string, string>
  key: Full URL (e.g., "https://example.com/fonts/roboto.woff2")
  value: Relative path (e.g., "fonts/roboto.woff2")
```

**Resource Array:** Lines 1053-1060

```typescript
resources: Array<{
  url: string;              // Original URL
  path: string;             // Full file path on disk
  relativePath: string;     // Relative path (used in URLs)
  apiPath?: string;         // API access path
  originalName: string;     // Original filename
  size: number;             // File size in bytes
  type: string;             // Subdirectory: css, js, images, fonts, etc.
}>
```

---

## Key Helper Functions

### 1. `extractUrlsFromCss(cssContent, baseUrl)`
**Location:** Lines 1459-1500

Extracts all `url()` references from CSS using regex:
```
url('path')
url("path")
url(path)
@font-face { src: url(...); }
```

### 2. `findLocalMatch(remoteFileName)`
**Location:** Lines 2084-2094

Matches downloaded files by name similarity.

### 3. `normalizeUrl(url)`
Normalizes URLs for duplicate detection.

---

## Configuration & Limits

```typescript
const MAX_PAGES = 100;                    // Line ~100
const maxDepth = 3;                       // User config
const CRAWL_TIMEOUT = 5 * 60 * 1000;      // 5 minutes
const MAX_LINKS_PER_PAGE = 20;            // Line ~100
const SKIP_EXTENSIONS = /\.(pdf|zip|tar|gz|rar|7z|exe|dmg|pkg|deb)$/i;
```

---

## Summary: Best Practices for URL Fixing

### ✅ DO:
1. **Process after all resources downloaded** (not during download)
2. **Use the resourceMap** to find all original→local mappings
3. **Handle both absolute and relative URLs** in CSS/JS
4. **Adjust relative paths based on file location** (css/ vs js/)
5. **Test with CDN URLs** that weren't directly downloaded
6. **Preserve data URIs** and external resources

### ❌ DON'T:
1. ~~Process during download~~ (incomplete resourceMap)
2. ~~Assume fixed relative paths~~ (vary by depth)
3. ~~Parse JavaScript with regex~~ (complex syntax)
4. ~~Modify minified code~~ (hard to parse)
5. ~~Write multiple times~~ (performance cost)

---

## Code Entry Points for Modification

| Task | Location | Line # |
|------|----------|--------|
| Add CSS post-processing | After CSS file write | 1971 |
| Add JS post-processing | After JS file write | 1982 |
| Batch all resources | After HTML save | 2560 |
| Fix inline styles | HTML processing | 2040-2160 |
| Handle CSS-in-JS | style tag extraction | 2170-2230 |

---

## File Organization on Disk

```
downloads/
└── {taskId}/
    ├── index.html          ← Main HTML (URLs already fixed)
    ├── resource-map.json   ← URL mappings
    ├── css/
    │   ├── style.css       ← Need URL fixing
    │   ├── animations.css  ← Auto-generated, may have URLs
    │   └── framer-complete.css
    ├── js/
    │   ├── app.js          ← Need URL fixing
    │   ├── vendor.js       ← Need URL fixing
    │   └── bundle.js
    ├── images/
    │   ├── hero.png
    │   └── logo.svg
    ├── fonts/
    │   ├── roboto.woff2
    │   └── inter.woff
    └── other/
        └── manifest.json
```

---

## Next Steps

To implement JS/CSS URL fixing:

1. **Create utility function** for file post-processing
2. **Call after resource download** (immediate or batch)
3. **Use resourceMap** for URL mapping
4. **Handle relative path adjustments** per directory
5. **Test with real sites** (Framer, Webflow, etc.)
6. **Log all URL fixes** for debugging
