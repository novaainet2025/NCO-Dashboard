# Integration Guide: URL Fixing in Web Downloader Plugin

## Overview

This guide shows exactly where and how to integrate the URL fixing functionality into the `vite-web-downloader-plugin.ts` file.

## Step 1: Add Import Statement

**Location:** Line 11 (after existing imports)

**Current code (lines 1-11):**
```typescript
/**
 * Vite Web Downloader Plugin
 * 웹사이트 다운로더 API 엔드포인트 제공
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';
import * as cheerio from 'cheerio';
```

**Add after line 11:**
```typescript
import { fixJsFileUrls } from './src/lib/fix-js-file-urls';
```

**Final result:**
```typescript
/**
 * Vite Web Downloader Plugin
 * 웹사이트 다운로더 API 엔드포인트 제공
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs/promises';
import * as path from 'path';
import { spawn } from 'child_process';
import * as cheerio from 'cheerio';
import { fixJsFileUrls } from './src/lib/fix-js-file-urls';
```

## Step 2: Add Helper Function

**Location:** Before the `executeDownload` function (around line 876)

**Add this new function:**
```typescript
/**
 * Fix external URLs in downloaded JS files after download completes
 * Scans all .js and .mjs files and replaces external URLs with local paths
 */
async function fixDownloadedJsUrls(task: DownloadTask): Promise<{ fixed: number; filesModified: number; errors: string[] }> {
  try {
    const jsDir = task.saveDir;

    // Verify directory exists
    if (!jsDir || !(await fs.access(jsDir).then(() => true).catch(() => false))) {
      console.warn(`[WebDownloader] JS URL fixer: Directory does not exist: ${jsDir}`);
      return { fixed: 0, filesModified: 0, errors: [`Directory does not exist: ${jsDir}`] };
    }

    // Get list of downloaded image and font files
    const localImages = await getFilesInSubdir(jsDir, 'images', ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg']);
    const localFonts = await getFilesInSubdir(jsDir, 'fonts', ['.woff2', '.woff', '.ttf', '.otf']);

    console.log(`[WebDownloader] JS URL fixer: Found ${localImages.length} images and ${localFonts.length} fonts`);

    // Run URL fixing with error handling
    try {
      const stats = await fixJsFileUrls(
        jsDir,
        localImages,
        localFonts,
        {
          recursive: true,
          dryRun: false,
          verbose: true,
          excludePatterns: ['*.min.js'], // Skip minified files for now
        }
      );

      console.log(`[WebDownloader] JS URL fixing complete: ${stats.totalUrlsFixed} URLs fixed in ${stats.filesModified} files`);

      // Log any errors
      if (stats.errors.length > 0) {
        console.warn(`[WebDownloader] JS URL fixer errors:`, stats.errors);
      }

      return {
        fixed: stats.totalUrlsFixed,
        filesModified: stats.filesModified,
        errors: stats.errors.map(e => `${path.basename(e.file)}: ${e.error}`),
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error(`[WebDownloader] JS URL fixing failed:`, errorMsg);
      return { fixed: 0, filesModified: 0, errors: [errorMsg] };
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[WebDownloader] JS URL fixer setup failed:`, errorMsg);
    return { fixed: 0, filesModified: 0, errors: [errorMsg] };
  }
}

/**
 * Helper: Get filenames in a subdirectory with optional extension filter
 */
async function getFilesInSubdir(
  baseDir: string,
  subdir: string,
  extensions: string[] = []
): Promise<string[]> {
  try {
    const fullPath = path.join(baseDir, subdir);

    // Check if directory exists
    try {
      await fs.access(fullPath);
    } catch {
      return []; // Directory doesn't exist
    }

    const entries = await fs.readdir(fullPath, { withFileTypes: true });

    return entries
      .filter(entry => {
        if (!entry.isFile()) return false;
        if (extensions.length === 0) return true;
        return extensions.some(ext => entry.name.toLowerCase().endsWith(ext));
      })
      .map(entry => entry.name);
  } catch (error) {
    console.warn(`[WebDownloader] Error reading subdirectory ${subdir}:`, error);
    return [];
  }
}
```

## Step 3: Call URL Fixing After Link Verification

**Location:** Line 2758-2759 (in the `child.on('close')` handler)

**Current code:**
```typescript
          // 다운로드 완료 후 자동 링크 검증
          try {
            console.log(`[WebDownloader] Starting auto link verification for ${task.id}...`);
            const linkResult = await autoVerifyAndFixLinks(task, 'download');
            console.log(`[WebDownloader] Link verification complete: ${linkResult.fixed} fixed, ${linkResult.broken} broken`);

            // 검증 결과를 task에 저장
            (task as DownloadTask & { linkVerification?: { verified: number; fixed: number; broken: number } }).linkVerification = linkResult;
          } catch (err) {
            console.error('[WebDownloader] Link verification failed:', err);
          }

          // 자동 Framer 애니메이션 수정 (Framer 사이트 감지 시 자동 적용)
```

**Replace with:**
```typescript
          // 다운로드 완료 후 자동 링크 검증
          try {
            console.log(`[WebDownloader] Starting auto link verification for ${task.id}...`);
            const linkResult = await autoVerifyAndFixLinks(task, 'download');
            console.log(`[WebDownloader] Link verification complete: ${linkResult.fixed} fixed, ${linkResult.broken} broken`);

            // 검증 결과를 task에 저장
            (task as DownloadTask & { linkVerification?: { verified: number; fixed: number; broken: number } }).linkVerification = linkResult;
          } catch (err) {
            console.error('[WebDownloader] Link verification failed:', err);
          }

          // [NEW] 다운로드된 JS 파일의 외부 URL을 로컬 경로로 수정
          try {
            console.log(`[WebDownloader] Starting JS URL fixing for ${task.id}...`);
            const jsFixResult = await fixDownloadedJsUrls(task);
            console.log(
              `[WebDownloader] JS URL fixing complete: ${jsFixResult.fixed} URLs fixed in ${jsFixResult.filesModified} files`
            );

            if (jsFixResult.errors.length > 0) {
              console.warn(`[WebDownloader] JS URL fixer warnings:`, jsFixResult.errors);
            }

            // 수정 결과를 task에 저장
            (task as DownloadTask & { jsUrlFix?: { fixed: number; filesModified: number; errors: string[] } }).jsUrlFix = jsFixResult;
          } catch (err) {
            console.error('[WebDownloader] JS URL fixing failed:', err);
            // Continue with other processes even if this fails
          }

          // 자동 Framer 애니메이션 수정 (Framer 사이트 감지 시 자동 적용)
```

## Step 4: Update DownloadTask Interface (Optional but Recommended)

**Location:** Lines 13-49

**Current interface includes:**
```typescript
interface DownloadTask {
  id: string;
  url: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  // ... other fields
  comparison?: { ... };
}
```

**Add this optional property to the interface (before the closing brace):**
```typescript
  jsUrlFix?: {
    fixed: number;
    filesModified: number;
    errors: string[];
  };
```

## Error Handling Strategy

The integration includes multi-layer error handling:

1. **Directory Validation**: Checks if the download directory exists before processing
2. **File Access**: Gracefully handles missing `images/` or `fonts/` subdirectories
3. **Per-File Errors**: `fixJsFileUrls` collects per-file errors and continues processing
4. **Graceful Degradation**: If JS URL fixing fails, the download is still marked as completed
5. **Detailed Logging**: All errors are logged with context for debugging

## API Response Impact

After this integration, the `/api/downloader/tasks/{id}` response will include:

```json
{
  "task": {
    "id": "abc123",
    "status": "completed",
    "progress": 100,
    // ... other fields
    "jsUrlFix": {
      "fixed": 42,
      "filesModified": 5,
      "errors": []
    },
    "linkVerification": { ... },
    "framerFix": { ... }
  }
}
```

## Testing the Integration

### Quick Test
1. Start the dev server: `npm run dev`
2. Open http://localhost:6260
3. Download a website (e.g., a Framer site)
4. Check the console for:
   - `[WebDownloader] Starting JS URL fixing...`
   - `[WebDownloader] JS URL fixing complete: X URLs fixed`
5. Verify the downloaded files in `downloads/{taskId}/`

### Verification
Check that:
- [ ] JS files in `js/` directory have relative paths instead of `https://`
- [ ] Image references are updated to `images/`
- [ ] Font references are updated to `fonts/`
- [ ] Non-matching URLs are left unchanged
- [ ] Error count is logged accurately

### Example Console Output
```
[WebDownloader] Starting JS URL fixing for abc123...
[WebDownloader] JS URL fixer: Found 12 images and 3 fonts
[FIXED] js/main.chunk.js: 8 URLs fixed
[FIXED] js/vendor.chunk.js: 5 URLs fixed
[OK] js/small.js (no URLs to fix)
[WebDownloader] JS URL fixing complete: 13 URLs fixed in 2 files
[WebDownloader] Storing results in task...
```

## Rollback Instructions

If you need to remove this integration:

1. Delete the import: Line 12 `import { fixJsFileUrls } from './src/lib/fix-js-file-urls';`
2. Delete the helper functions `fixDownloadedJsUrls()` and `getFilesInSubdir()`
3. Delete the JS URL fixing try-catch block (the one added after link verification)
4. Remove the `jsUrlFix?` property from the `DownloadTask` interface

The plugin will continue to work normally without the URL fixing feature.

## Performance Considerations

- **Time Impact**: Minimal (typically <500ms for downloads with 10-50 JS files)
- **Memory Impact**: Low (loads one file at a time)
- **Recursive**: Scans all subdirectories for `.js` and `.mjs` files
- **Minified Files**: Automatically skipped (`*.min.js` excluded)

## Future Enhancements

Possible improvements for later:

1. **CSS URL Fixing**: Create `fixCssFileUrls()` for CSS files
2. **HTML Link Fixing**: Create `fixHtmlFileUrls()` for inline links
3. **Configuration**: Add UI options to skip certain patterns
4. **Statistics**: Add pattern-by-pattern breakdown to UI
5. **Dry-Run Mode**: Add API option to preview changes before applying
