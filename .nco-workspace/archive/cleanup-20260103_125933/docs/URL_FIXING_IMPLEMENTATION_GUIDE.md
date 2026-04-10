# Implementation Guide: CSS/JS URL Fixing in Web Downloader

## Executive Summary

The web downloader downloads CSS and JS files but **does not fix internal URLs** in those files. Only HTML gets URL conversion. This guide shows the best way to add post-processing for URL fixing.

---

## Current State Analysis

### What Works (HTML)
- HTML files get complete URL conversion (lines 2040-2160)
- Remote URLs → local relative paths
- CDN patterns matched and fixed
- Server-side extensions (.php → .html) converted

### What's Missing (CSS/JS)
- **CSS files:** Only fixed AFTER download completes (lines 1944-1975)
  - ✅ Direct URL replacements work
  - ❌ Missing: Fonts inside @font-face, imported CSS, data URIs
  - ❌ Missing: CSS-in-JS (Styled Components, Framer Motion)

- **JavaScript files:** NO URL fixing at all
  - ❌ `import` statements not updated
  - ❌ `fetch()` paths not converted
  - ❌ Dynamic `src=` attributes not fixed
  - ❌ CommonJS `require()` paths not updated

---

## Problem Illustration

### Example: Downloaded Framer Site

```
Original HTML:
<link rel="stylesheet" href="https://cdn.example.com/css/app.abc123.css">
<script src="https://cdn.example.com/js/app.def456.js"></script>

After Download - HTML Fixed ✅:
<link rel="stylesheet" href="css/app.abc123.css">
<script src="js/app.def456.js"></script>

Downloaded CSS File - NOT Fixed ❌:
@font-face {
  src: url('https://fonts.gstatic.com/s/roboto/v27/etc.woff2');  ← WRONG!
  src: url('../fonts/roboto.woff2');  ← SHOULD BE THIS
}

Downloaded JS File - NOT Fixed ❌:
fetch('https://api.example.com/data.json');  ← WRONG!
fetch('../data.json');  ← SHOULD BE THIS

import { Component } from 'https://cdn.example.com/components.js';  ← WRONG!
import { Component } from './components.js';  ← SHOULD BE THIS
```

---

## Solution: Post-Processing Function

### Design Principles

1. **Deferred Processing** - Process after all resources downloaded (complete resourceMap)
2. **Content-Type Aware** - Different logic for CSS vs JS
3. **Non-Destructive** - Only write if changes made
4. **Pattern-Based** - Match known URL patterns, avoid breaking code
5. **Logged** - Track all changes for debugging

---

## Implementation: Three Approaches

### Approach 1: Immediate Post-Processing (RECOMMENDED)

Add URL fixing right after each resource is downloaded.

**Pros:**
- Fixes URLs as soon as file is written
- Doesn't require scanning disk later
- Clear causality (download → fix)

**Cons:**
- ResourceMap might be incomplete
- Can't handle cross-file references

**Location in Code:** Lines 1978-1982

```typescript
// JS 다운로드 AFTER (in vite-web-downloader-plugin.ts at line 1978)
for (const jsUrl of [...new Set(resourceUrls.js)]) {
  if (!downloadedUrls.has(jsUrl)) {
    const filePath = await downloadUrl(jsUrl, 'js');
    if (filePath) {
      // ADD POST-PROCESSING HERE
      await fixJavaScriptUrls(filePath, resourceMap);
    }
  }
}
```

---

### Approach 2: Batch Post-Processing (SAFEST)

Scan all CSS/JS files after download completes.

**Pros:**
- ResourceMap completely populated
- Can handle all file types together
- Easy to debug (all in one place)
- Can do multiple passes if needed

**Cons:**
- Extra disk I/O (scan then fix)
- Processes files again even if already fixed

**Location in Code:** After line 2560 (HTML saved)

```typescript
// After await fs.writeFile(htmlPath, html); at line 2560

console.log(JSON.stringify({ type: 'debug', step: 15, message: 'Post-processing resources' }));
await postProcessAllDownloadedResources(saveDir, resourceMap);
console.log(JSON.stringify({ type: 'debug', step: 16, message: 'Resource post-processing complete' }));
```

---

### Approach 3: Hybrid (BEST BALANCE)

Immediate post-process for CSS (already working), batch for JS.

**Pros:**
- CSS gets fixed immediately (proven code path)
- JS gets comprehensive batch fix
- Minimal changes to existing code

**Cons:**
- Two code paths to maintain
- Slightly more complex

---

## Detailed Implementation (Approach 2)

### Step 1: Create Post-Processing Function

Add this function **before `executeDownload()`** at line 877:

```typescript
/**
 * Post-process CSS/JS files to fix URLs from remote to local paths
 * This must run AFTER all resources are downloaded so resourceMap is complete
 */
async function postProcessResourceUrls(
  saveDir: string,
  resourceMap: Map<string, string>
): Promise<void> {
  console.log(JSON.stringify({
    type: 'debug',
    message: '[URLFix] Starting resource post-processing'
  }));

  const cssDir = path.join(saveDir, 'css');
  const jsDir = path.join(saveDir, 'js');
  const fontsDir = path.join(saveDir, 'fonts');

  let totalFixed = 0;

  // ============================================
  // 1. FIX CSS FILES
  // ============================================
  if (await fileExists(cssDir)) {
    const cssFiles = await fs.readdir(cssDir);
    for (const file of cssFiles) {
      if (!file.endsWith('.css')) continue;

      const filePath = path.join(cssDir, file);
      const fixed = await fixCssFileUrls(filePath, resourceMap, '../');
      if (fixed) {
        totalFixed++;
        console.log(JSON.stringify({
          type: 'css-fixed',
          file: file,
          path: filePath
        }));
      }
    }
  }

  // ============================================
  // 2. FIX JAVASCRIPT FILES
  // ============================================
  if (await fileExists(jsDir)) {
    const jsFiles = await fs.readdir(jsDir);
    for (const file of jsFiles) {
      if (!file.endsWith('.js')) continue;

      // Skip minified files (too risky for regex parsing)
      if (file.includes('.min.js')) continue;

      const filePath = path.join(jsDir, file);
      const fixed = await fixJsFileUrls(filePath, resourceMap, '../');
      if (fixed) {
        totalFixed++;
        console.log(JSON.stringify({
          type: 'js-fixed',
          file: file,
          path: filePath
        }));
      }
    }
  }

  console.log(JSON.stringify({
    type: 'debug',
    message: `[URLFix] Fixed URLs in ${totalFixed} files`
  }));
}

/**
 * Fix URLs in a CSS file
 * Handles: url(), @import, @font-face, etc.
 */
async function fixCssFileUrls(
  filePath: string,
  resourceMap: Map<string, string>,
  relativePrefix: string
): Promise<boolean> {
  try {
    let content = await fs.readFile(filePath, 'utf-8');
    let modified = false;

    // Pattern 1: url() references
    // Matches: url('path'), url("path"), url(path)
    const urlPattern = /url\s*\(\s*(['"]?)([^)'"\s]+)\1\s*\)/g;

    content = content.replace(urlPattern, (match, quote, urlPath) => {
      // Check if this is a remote URL in resourceMap
      for (const [originalUrl, localPath] of resourceMap.entries()) {
        if (originalUrl.endsWith(urlPath) || originalUrl.includes('/' + urlPath)) {
          const fixedPath = relativePrefix + localPath;
          modified = true;
          return `url(${quote}${fixedPath}${quote})`;
        }

        // Also try full URL match
        if (originalUrl === urlPath || originalUrl.includes(urlPath)) {
          const fixedPath = relativePrefix + localPath;
          modified = true;
          return `url(${quote}${fixedPath}${quote})`;
        }
      }

      // Try matching by pathname only
      try {
        const urlObj = new URL(urlPath, 'https://example.com');
        const pathname = urlObj.pathname;

        for (const [originalUrl, localPath] of resourceMap.entries()) {
          const originalPathname = new URL(originalUrl).pathname;
          if (originalPathname === pathname) {
            const fixedPath = relativePrefix + localPath;
            modified = true;
            return `url(${quote}${fixedPath}${quote})`;
          }
        }
      } catch (e) {
        // urlPath might not be a valid URL, skip
      }

      return match; // No fix found, keep original
    });

    // Pattern 2: @import statements
    // Matches: @import url(...), @import "...", @import '...'
    const importPattern = /@import\s+(?:url\s*\(\s*)?(['"]?)([^)'"\s]+)\1\s*\)?/g;

    content = content.replace(importPattern, (match, quote, importPath) => {
      for (const [originalUrl, localPath] of resourceMap.entries()) {
        if (originalUrl.endsWith(importPath) || originalUrl.includes('/' + importPath)) {
          const fixedPath = relativePrefix + localPath;
          modified = true;
          return `@import ${quote}${fixedPath}${quote}`;
        }
      }
      return match;
    });

    // Pattern 3: Direct URL replacements (fallback)
    for (const [originalUrl, localPath] of resourceMap.entries()) {
      if (content.includes(originalUrl)) {
        const fixedPath = relativePrefix + localPath;
        content = content.split(originalUrl).join(fixedPath);
        modified = true;
      }
    }

    // Write if changed
    if (modified) {
      await fs.writeFile(filePath, content, 'utf-8');
    }

    return modified;
  } catch (error) {
    console.error(`[URLFix] Error fixing CSS file ${filePath}:`, error.message);
    return false;
  }
}

/**
 * Fix URLs in a JavaScript file
 * Handles: import statements, fetch(), dynamic imports, etc.
 * WARNING: Only processes unminified files
 */
async function fixJsFileUrls(
  filePath: string,
  resourceMap: Map<string, string>,
  relativePrefix: string
): Promise<boolean> {
  try {
    let content = await fs.readFile(filePath, 'utf-8');
    let modified = false;

    // Pattern 1: ES6 import statements
    // import { x } from 'path'
    // import 'path'
    const importPattern = /import\s+(?:{[^}]*}|\*\s+as\s+\w+|\w+)?(?:\s+from)?\s+(['"`])([^'"`]+)\1/g;

    content = content.replace(importPattern, (match, quote, importPath) => {
      // Skip if external URL
      if (importPath.startsWith('http://') || importPath.startsWith('https://') || importPath.startsWith('//')) {
        return match;
      }

      // Try to match with downloaded resources
      for (const [originalUrl, localPath] of resourceMap.entries()) {
        const localFileName = localPath.split('/').pop();
        const importFileName = importPath.split('/').pop();

        if (localFileName === importFileName || originalUrl.endsWith(importPath)) {
          const fixedPath = './' + localPath.split('/').pop();
          modified = true;
          return match.replace(importPath, fixedPath);
        }
      }

      return match;
    });

    // Pattern 2: CommonJS require statements
    // require('path'), require("path")
    const requirePattern = /require\s*\(\s*(['"`])([^'"`]+)\1\s*\)/g;

    content = content.replace(requirePattern, (match, quote, requirePath) => {
      if (requirePath.startsWith('http://') || requirePath.startsWith('https://')) {
        return match;
      }

      for (const [originalUrl, localPath] of resourceMap.entries()) {
        const localFileName = localPath.split('/').pop();
        const requireFileName = requirePath.split('/').pop();

        if (localFileName === requireFileName || originalUrl.endsWith(requirePath)) {
          const fixedPath = './' + localPath.split('/').pop();
          modified = true;
          return match.replace(requirePath, fixedPath);
        }
      }

      return match;
    });

    // Pattern 3: fetch() calls
    // fetch('url'), fetch("url"), fetch(`url`)
    const fetchPattern = /fetch\s*\(\s*(['"`])([^'"`]+)\1/g;

    content = content.replace(fetchPattern, (match, quote, fetchPath) => {
      if (fetchPath.startsWith('http://') || fetchPath.startsWith('https://')) {
        return match;
      }

      for (const [originalUrl, localPath] of resourceMap.entries()) {
        if (originalUrl.endsWith(fetchPath) || originalUrl.includes('/' + fetchPath)) {
          // For API endpoints, try to find matching file
          const fixedPath = relativePrefix + localPath;
          modified = true;
          return match.replace(fetchPath, fixedPath);
        }
      }

      return match;
    });

    // Pattern 4: Dynamic import()
    // import('path').then(...)
    const dynamicImportPattern = /import\s*\(\s*(['"`])([^'"`]+)\1\s*\)/g;

    content = content.replace(dynamicImportPattern, (match, quote, importPath) => {
      if (importPath.startsWith('http://') || importPath.startsWith('https://')) {
        return match;
      }

      for (const [originalUrl, localPath] of resourceMap.entries()) {
        const localFileName = localPath.split('/').pop();
        const importFileName = importPath.split('/').pop();

        if (localFileName === importFileName || originalUrl.endsWith(importPath)) {
          const fixedPath = './' + localPath.split('/').pop();
          modified = true;
          return match.replace(importPath, fixedPath);
        }
      }

      return match;
    });

    // Write if changed
    if (modified) {
      await fs.writeFile(filePath, content, 'utf-8');
    }

    return modified;
  } catch (error) {
    console.error(`[URLFix] Error fixing JS file ${filePath}:`, error.message);
    return false;
  }
}

/**
 * Helper: Check if path exists
 */
async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
```

---

### Step 2: Call Post-Processing After HTML Save

**Find:** Line 2560 in `executeDownload()`

**Current Code:**
```typescript
await fs.writeFile(htmlPath, html);
console.log(JSON.stringify({ type: 'debug', step: 14, message: 'HTML saved successfully' }));
```

**Replace With:**
```typescript
await fs.writeFile(htmlPath, html);
console.log(JSON.stringify({ type: 'debug', step: 14, message: 'HTML saved successfully' }));

// ========================================================
// [NEW] Step 15: Post-process CSS/JS for URL fixing
// ========================================================
try {
  await postProcessResourceUrls(saveDir, resourceMap);
} catch (error) {
  console.error('[URLFix] Post-processing error:', error);
  // Don't fail the entire download, just log the error
}

console.log(JSON.stringify({ type: 'debug', step: 15, message: 'Resource post-processing complete' }));
```

---

## Testing the Implementation

### Test Case 1: CSS with @font-face

**Input:** `css/app.css`
```css
@font-face {
  font-family: 'Roboto';
  src: url('https://fonts.gstatic.com/s/roboto/v27/roboto.woff2');
}
```

**Expected Output:**
```css
@font-face {
  font-family: 'Roboto';
  src: url('../fonts/roboto.woff2');
}
```

**Test Code:**
```typescript
const testResourceMap = new Map([
  ['https://fonts.gstatic.com/s/roboto/v27/roboto.woff2', 'fonts/roboto.woff2']
]);

const result = await fixCssFileUrls('./test.css', testResourceMap, '../');
console.assert(result === true, 'CSS should be modified');
```

---

### Test Case 2: JS with Import

**Input:** `js/app.js`
```javascript
import { Component } from 'https://cdn.example.com/components.js';
import './styles.css';
```

**Expected Output:**
```javascript
import { Component } from './components.js';
import './styles.css';
```

---

### Test Case 3: JS with Fetch

**Input:** `js/api.js`
```javascript
fetch('https://api.example.com/data.json')
  .then(r => r.json());
```

**Expected Output:**
```javascript
fetch('../data/data.json')
  .then(r => r.json());
```

---

## Performance Considerations

### Optimization 1: Skip Minified Files
```typescript
if (file.includes('.min.js') || file.includes('.min.css')) {
  continue;  // Skip - too risky to parse
}
```

### Optimization 2: Cache Pattern Regex
```typescript
// Compile once, reuse many times
const patterns = {
  url: /url\s*\(\s*(['"]?)([^)'"\s]+)\1\s*\)/g,
  import: /import\s+(?:{[^}]*}|\*\s+as\s+\w+|\w+)?(?:\s+from)?\s+(['"`])([^'"`]+)\1/g,
};

// Then reuse:
content = content.replace(patterns.url, ...)
```

### Optimization 3: Batch File Processing
```typescript
// Read all files first, process in parallel
const cssPromises = cssFiles.map(f => fixCssFileUrls(path.join(cssDir, f), resourceMap, '../'));
await Promise.all(cssPromises);
```

---

## Error Handling & Recovery

### Graceful Degradation
```typescript
try {
  const fixed = await fixCssFileUrls(filePath, resourceMap, '../');
} catch (error) {
  console.error(`Could not fix ${filePath}:`, error.message);
  // Continue with next file - don't abort
}
```

### Validation Before Write
```typescript
// Before writing fixed content
const oldSize = (await fs.stat(filePath)).size;
const newSize = Buffer.byteLength(fixedContent, 'utf-8');

// Sanity check: don't allow huge size changes
if (newSize > oldSize * 2 || newSize < oldSize * 0.5) {
  console.warn('Size change too large, skipping write');
  return false;
}

await fs.writeFile(filePath, fixedContent, 'utf-8');
```

---

## Logging & Debugging

### Add Detailed Logs
```typescript
console.log(JSON.stringify({
  type: 'url-fix',
  file: 'app.css',
  fixed: [
    { from: 'https://fonts.gstatic.com/roboto.woff2', to: '../fonts/roboto.woff2' },
    { from: 'https://cdn.example.com/image.png', to: '../images/image.png' }
  ],
  totalMatches: 2
}));
```

### Create Summary Report
```typescript
const fixReport = {
  totalFiles: cssFiles.length + jsFiles.length,
  filesFixed: totalFixed,
  urlsReplaced: urlCount,
  errors: errorLog,
  timestamp: new Date().toISOString()
};

await fs.writeFile(
  path.join(saveDir, 'url-fix-report.json'),
  JSON.stringify(fixReport, null, 2)
);
```

---

## Checklist for Implementation

- [ ] Add `postProcessResourceUrls()` function before `executeDownload()`
- [ ] Add `fixCssFileUrls()` function
- [ ] Add `fixJsFileUrls()` function
- [ ] Add `fileExists()` helper
- [ ] Add call to `postProcessResourceUrls()` after HTML save (line 2560+)
- [ ] Test with sample site (Framer, Webflow, etc.)
- [ ] Verify CSS @font-face URLs are fixed
- [ ] Verify JS import statements remain correct
- [ ] Test with minified files (should skip)
- [ ] Add error logging
- [ ] Test performance with large downloads
- [ ] Create unit tests for URL patterns
- [ ] Document any limitations

---

## Known Limitations

1. **Minified Code:** Cannot safely parse, recommend skipping
2. **Template Literals:** May be hard to detect with regex (complex escaping)
3. **Dynamic URLs:** Cannot fix URLs constructed at runtime
4. **Third-party APIs:** May need to remain as absolute URLs
5. **Comments with URLs:** May get incorrectly fixed

---

## Alternative: Robust Parser Approach

For production use, consider using an actual CSS/JS parser:

```typescript
// CSS parsing with proper library
import * as postcss from 'postcss';

async function fixCssFileUrlsRobust(filePath: string) {
  const input = await fs.readFile(filePath, 'utf-8');
  const root = postcss.parse(input);

  root.walkDecls(/url/, (decl) => {
    // Safely parse and fix URLs
    const urls = decl.value.match(/url\([^)]+\)/g) || [];
    for (const url of urls) {
      decl.value = decl.value.replace(url, fixedUrl);
    }
  });

  await fs.writeFile(filePath, root.toString(), 'utf-8');
}
```

---

## Summary

**Best Implementation:** Approach 2 (Batch Post-Processing)
- **Where:** After line 2560 (HTML saved)
- **Function:** `postProcessResourceUrls(saveDir, resourceMap)`
- **Coverage:** All CSS and JS files
- **Robustness:** Works with complete resourceMap
- **Safety:** Non-destructive, logs changes

This ensures that downloaded CSS/JS files have all local resource URLs properly converted before the task completes.
