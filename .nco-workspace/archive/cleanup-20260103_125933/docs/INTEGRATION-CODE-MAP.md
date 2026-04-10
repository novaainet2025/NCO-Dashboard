# Integration Code Map: URL Fixing in vite-web-downloader-plugin.ts

## File Structure Overview

```
vite-web-downloader-plugin.ts
├── Lines 1-11: Imports (ADD IMPORT HERE - Step 1)
├── Lines 13-49: DownloadTask Interface (UPDATE INTERFACE - Step 4)
├── Lines 877-2850: executeDownload() Function
│   ├── Line 877: async function executeDownload(task: DownloadTask)
│   ├── Line 2741-2753: Download completion handler
│   ├── Line 2755-2765: Auto link verification (INSERT URL FIXING AFTER THIS - Step 3)
│   └── Line 2767-2776: Auto Framer animation fix
└── (ADD HELPER FUNCTIONS BEFORE LINE 877 - Step 2)
```

## Step 1: Import Statement Location

**File:** `vite-web-downloader-plugin.ts`
**Line:** 12 (new line after existing imports)

```
     1 /**
     2  * Vite Web Downloader Plugin
     3  * 웹사이트 다운로더 API 엔드포인트 제공
     4  */
     5
     6 import type { Plugin, ViteDevServer } from 'vite';
     7 import type { IncomingMessage, ServerResponse } from 'http';
     8 import * as fs from 'fs/promises';
     9 import * as path from 'path';
    10 import { spawn } from 'child_process';
    11 import * as cheerio from 'cheerio';
    12 + import { fixJsFileUrls } from './src/lib/fix-js-file-urls';
    13
    14 interface DownloadTask {
```

**What to add:**
```typescript
import { fixJsFileUrls } from './src/lib/fix-js-file-urls';
```

---

## Step 2: Helper Functions Location

**File:** `vite-web-downloader-plugin.ts`
**Position:** Before line 877 (before `async function executeDownload`)

```
    870 // ================================
    871 // Download Execution
    872 // ================================
    873
    874 + async function fixDownloadedJsUrls(task: DownloadTask): Promise<...> {
    875 +   // Helper function code here
    876 + }
    877 +
    878 + async function getFilesInSubdir(...) {
    879 +   // Helper function code here
    880 + }
    881
    882 async function executeDownload(task: DownloadTask): Promise<void> {
```

**Size:** ~70 lines of code total for both helper functions

---

## Step 3: Integration into Download Flow

**File:** `vite-web-downloader-plugin.ts`
**Location:** Inside the `child.on('close')` handler

```typescript
                    if (code === 0) {
                      task.status = 'completed';
                      task.phase = 'verifying-links';
                      task.progress = 95;
                      task.completedAt = new Date().toISOString();

                      broadcastProgress(task.id, {
                        status: 'completed',
                        phase: 'verifying-links',
                        progress: 95,
                      });

                      // 다운로드 완료 후 자동 링크 검증
                      try {
                        console.log(`[WebDownloader] Starting auto link verification for ${task.id}...`);
                        const linkResult = await autoVerifyAndFixLinks(task, 'download');
                        console.log(`[WebDownloader] Link verification complete: ${linkResult.fixed} fixed, ${linkResult.broken} broken`);

                        // 검증 결과를 task에 저장
                        (task as DownloadTask & { linkVerification?: ... }).linkVerification = linkResult;
                      } catch (err) {
                        console.error('[WebDownloader] Link verification failed:', err);
                      }

+                     // [NEW] 다운로드된 JS 파일의 외부 URL을 로컬 경로로 수정
+                     try {
+                       console.log(`[WebDownloader] Starting JS URL fixing for ${task.id}...`);
+                       const jsFixResult = await fixDownloadedJsUrls(task);
+                       console.log(
+                         `[WebDownloader] JS URL fixing complete: ${jsFixResult.fixed} URLs fixed in ${jsFixResult.filesModified} files`
+                       );
+
+                       if (jsFixResult.errors.length > 0) {
+                         console.warn(`[WebDownloader] JS URL fixer warnings:`, jsFixResult.errors);
+                       }
+
+                       // 수정 결과를 task에 저장
+                       (task as DownloadTask & { jsUrlFix?: ... }).jsUrlFix = jsFixResult;
+                     } catch (err) {
+                       console.error('[WebDownloader] JS URL fixing failed:', err);
+                       // Continue with other processes even if this fails
+                     }

                      // 자동 Framer 애니메이션 수정 (Framer 사이트 감지 시 자동 적용)
                      try {
                        const framerFixResult = await autoFixFramerAnimations(task);
                        if (framerFixResult.fixedCount > 0) {
                          console.log(`[WebDownloader] Auto Framer fix: ...`);
                        }
                      } catch (err) {
                        console.error('[WebDownloader] Auto Framer fix failed:', err);
                      }
```

**Exact Location:**
- Line 2755-2765: Link verification block (FIND THIS)
- Line 2766: Insert URL fixing block (INSERT HERE)
- Line 2767+: Framer animation fix (ALREADY EXISTS)

**Size:** ~20 lines of code

---

## Step 4: Update DownloadTask Interface (Optional)

**File:** `vite-web-downloader-plugin.ts`
**Location:** Lines 13-49, add before closing brace

```typescript
interface DownloadTask {
  id: string;
  url: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  phase: string;
  totalResources: number;
  downloadedResources: number;
  failedResources: number;
  bytesDownloaded: number;
  saveDir: string;
  startedAt: string;
  completedAt?: string;
  error?: string;
  thumbnail?: string;
  filesExist?: boolean;
  options: {
    maxDepth: number;
    maxConcurrency: number;
    comparisonThreshold: number;
    enableVisualComparison: boolean;
    cleanFramerClasses?: boolean;
    extractAnimations?: boolean;
    preserveFramerRuntime?: boolean;
  };
  comparison?: {
    passed: boolean;
    threshold: number;
    actualDifference: number;
    summary: {
      totalPages: number;
      passedPages: number;
      failedPages: number;
      averageDifference: number;
    };
  };
+  jsUrlFix?: {
+    fixed: number;
+    filesModified: number;
+    errors: string[];
+  };
}
```

**Size:** 5 lines added

---

## Integration Summary

| Step | File | Line(s) | Action | Lines | Difficulty |
|------|------|---------|--------|-------|------------|
| 1 | vite-web-downloader-plugin.ts | 12 | Add import | 1 | Easy |
| 2 | vite-web-downloader-plugin.ts | 876 | Add helper functions | ~70 | Medium |
| 3 | vite-web-downloader-plugin.ts | 2766 | Add to download flow | ~20 | Medium |
| 4 | vite-web-downloader-plugin.ts | 48 | Update interface | 5 | Easy |
| **Total** | | | | **~96 lines** | **Low-Medium** |

---

## Error Handling Points

The integration has error handling at these points:

```typescript
// Point 1: Directory validation
if (!jsDir || !(await fs.access(jsDir).then(() => true).catch(() => false))) {
  console.warn(`[WebDownloader] JS URL fixer: Directory does not exist...`);
  return { fixed: 0, filesModified: 0, errors: [...] };
}

// Point 2: File access in subdirectories
try {
  await fs.access(fullPath);
} catch {
  return []; // Directory doesn't exist
}

// Point 3: URL fixing execution
try {
  const stats = await fixJsFileUrls(...);
  // Handle success
} catch (error) {
  // Handle error
  return { fixed: 0, filesModified: 0, errors: [errorMsg] };
}

// Point 4: Top-level catch in download flow
try {
  console.log(`[WebDownloader] Starting JS URL fixing...`);
  const jsFixResult = await fixDownloadedJsUrls(task);
  // Store results
} catch (err) {
  console.error('[WebDownloader] JS URL fixing failed:', err);
  // Continue with other processes
}
```

---

## Data Flow Diagram

```
executeDownload(task)
  │
  ├─ Download website (Playwright)
  │
  ├─ Broadcast progress: "running"
  │
  ├─ child.on('close', code === 0)
  │   │
  │   ├─ autoVerifyAndFixLinks()
  │   │   └─ task.linkVerification = result
  │   │
  │   ├─ [NEW] fixDownloadedJsUrls()
  │   │   ├─ getFilesInSubdir('images')
  │   │   ├─ getFilesInSubdir('fonts')
  │   │   ├─ fixJsFileUrls() - from src/lib/fix-js-file-urls.ts
  │   │   └─ task.jsUrlFix = result
  │   │
  │   ├─ autoFixFramerAnimations()
  │   │   └─ task.framerFix = result
  │   │
  │   ├─ Visual comparison
  │   │
  │   └─ Broadcast progress: "completed"
  │
  └─ saveTasks()
```

---

## Testing Checklist

After integration, verify:

- [ ] Import compiles without errors
- [ ] Helper functions are accessible in download flow
- [ ] `fixJsFileUrls()` is called after link verification
- [ ] `jsUrlFix` result is stored in task object
- [ ] Download completes successfully (status = 'completed')
- [ ] Console shows: `[WebDownloader] Starting JS URL fixing...`
- [ ] Console shows: `[WebDownloader] JS URL fixing complete: X URLs fixed`
- [ ] Downloaded JS files have local paths instead of external URLs
- [ ] Errors are logged if they occur (but download still completes)
- [ ] Task response includes `jsUrlFix` field with statistics

---

## Common Issues & Solutions

### Issue 1: Import Path Not Found
**Error:** `Cannot find module './src/lib/fix-js-file-urls'`
**Solution:** Ensure `fix-js-file-urls.ts` is in the correct location. If it's in a different directory, adjust the import path accordingly.

### Issue 2: TypeScript Compilation Error
**Error:** `Property 'jsUrlFix' does not exist on type 'DownloadTask'`
**Solution:** Make sure you've updated the `DownloadTask` interface (Step 4) to include the `jsUrlFix` property.

### Issue 3: No URLs Getting Fixed
**Error:** Console shows "0 URLs fixed"
**Solution:**
1. Verify `images/` and `fonts/` subdirectories exist in the download folder
2. Check that JS files actually contain external URLs
3. Enable verbose logging in `fixJsFileUrls()` call

### Issue 4: Download Fails Because of URL Fixing
**Error:** Download task fails with status 'failed'
**Solution:** The URL fixing is wrapped in try-catch and won't cause download to fail. If download is failing, check:
1. Is link verification succeeding?
2. Are there permission issues writing to the download directory?

---

## Before/After Comparison

### Before Integration
```
POST /api/downloader/tasks → create task
  task.status = 'running'
  → executeDownload()
    → autoVerifyAndFixLinks()
    → autoFixFramerAnimations()
    → Visual comparison
  task.status = 'completed'
```

### After Integration
```
POST /api/downloader/tasks → create task
  task.status = 'running'
  → executeDownload()
    → autoVerifyAndFixLinks()
    → [NEW] fixDownloadedJsUrls() ← URL FIXING HAPPENS HERE
    → autoFixFramerAnimations()
    → Visual comparison
  task.status = 'completed'
  + task.jsUrlFix = { fixed: X, filesModified: Y, errors: [] }
```

The integration is non-breaking: if URL fixing fails, the download still completes successfully.
