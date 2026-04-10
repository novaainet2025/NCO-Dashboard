# URL Fixing Migration Plan for Web Downloader Plugin

## Executive Summary

This document outlines a comprehensive migration strategy for adding advanced URL fixing capabilities to the `vite-web-downloader-plugin.ts`. The plan covers files to modify, new files to create, integration points, and backward compatibility considerations.

---

## 1. FILES TO MODIFY

### 1.1 Core Plugin File
**File:** `/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts` (8,507 lines)

**Current State:**
- Contains inline `fixHtmlLinks()` function (lines 164-219)
- Basic URL rewriting for `src`, `href`, and CSS `url()` attributes
- Resource mapping to local paths
- API routes for link verification and normalization (lines 7969-8150)

**Required Modifications:**
```typescript
// 1. Import new URL fixing utilities (after line 11)
import type { UrlFixingStrategy, BrokenLinkAnalysis } from '@/lib/web-downloader/url-fixer';
import { createUrlFixer, validateUrlPattern } from '@/lib/web-downloader/url-fixer';

// 2. Enhance DownloadTask interface (around line 13)
interface DownloadTask {
  // ... existing fields ...
  urlFixingConfig?: {
    strategy: 'strict' | 'lenient' | 'ai-assisted';
    autoRepair: boolean;
    fallbackRules?: Array<{
      pattern: string;
      replacement: string;
    }>;
    brokenLinkHandling: 'remove' | 'placeholder' | 'skip';
  };
  brokenLinksAnalysis?: {
    detected: BrokenLinkAnalysis[];
    repaired: BrokenLinkAnalysis[];
    unrecoverable: BrokenLinkAnalysis[];
  };
}

// 3. Replace inline fixHtmlLinks() with call to new module (around line 164)
// OLD: function fixHtmlLinks(html: string, resourceMap: Map<string, string>, baseUrl: string): string { ... }
// NEW: const urlFixer = createUrlFixer(resourceMap, baseUrl, fixingConfig);
//      const fixed = urlFixer.fixHtml(html);

// 4. Enhance API routes for URL fixing:
// - POST /api/downloader/tasks/:taskId/analyze-broken-links (new)
// - POST /api/downloader/tasks/:taskId/repair-broken-links (new)
// - POST /api/downloader/tasks/:taskId/validate-urls (new)
// - POST /api/downloader/tasks/:taskId/batch-fix-urls (new)
```

**Integration Points in Plugin:**
- Line 2878: `configureServer(server: ViteDevServer)` - Add new middleware routes
- Line 3700+: Task processing loop - Add URL fixing step
- Line 8010+: Task retrieval logic - Load URL fixing configuration

---

### 1.2 Web Downloader Component Files

**File:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/PreviewEditor.tsx`

**Purpose:** Main UI for browsing and editing downloaded content

**Required Modifications:**
- Add URL verification panel showing broken links
- Add "Fix URL" button with quick action dropdown
- Integrate with URL fixing API
- Display link repair progress

```typescript
// Add near the import section
import { useUrlFixing } from '@/hooks/useUrlFixing';

// Add to component state
const { analyzingLinks, repairingLinks, brokenLinks } = useUrlFixing(taskId);

// Add UI elements:
// - Panel showing broken link count
// - "Analyze Links" button
// - "Auto Repair" toggle
// - "Manual Fix" modal for critical links
```

**File:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/TaskThumbnail.tsx`

**Purpose:** Task list item with quick actions

**Required Modifications:**
- Add visual indicator for tasks with broken links
- Add "Fix Links" quick action
- Show link repair status badge

---

### 1.3 Library Files

**File:** `/mnt/d/NCO-Dashboard/src/lib/web-downloader/downloader.ts`

**Purpose:** Core download logic

**Required Modifications:**
- Call URL fixer after download completion
- Apply URL fixing during resource mapping creation
- Track broken link metadata during download

```typescript
// Add after download completion (around existing code)
if (options.autoFixUrls) {
  const urlFixer = createUrlFixer(resourceMap, baseUrl, fixingConfig);
  await urlFixer.analyzeAndRepairHtml(saveDir);
}
```

**File:** `/mnt/d/NCO-Dashboard/src/lib/web-downloader/css-url-mapper.ts`

**Purpose:** CSS URL handling

**Required Modifications:**
- Integrate with URL fixer for CSS URLs
- Support CSS @import statement fixing
- Handle base64 data URLs appropriately

---

### 1.4 Type Definition File

**File:** `/mnt/d/NCO-Dashboard/src/types/api.ts` or similar

**Required Modifications:**
- Add API request/response types for URL fixing endpoints
- Add `UrlFixingConfig` interface
- Add `BrokenLinkReport` interface

```typescript
export interface UrlFixingConfig {
  strategy: 'strict' | 'lenient' | 'ai-assisted';
  autoRepair: boolean;
  fallbackRules?: Array<{
    pattern: string;
    replacement: string;
  }>;
  brokenLinkHandling: 'remove' | 'placeholder' | 'skip';
  maxUrlAnalysisDepth?: number;
  timeoutMs?: number;
}

export interface BrokenLinkReport {
  taskId: string;
  totalLinks: number;
  brokenLinks: BrokenLinkAnalysis[];
  repairSummary: {
    total: number;
    successful: number;
    failed: number;
    skipped: number;
  };
  timestamp: string;
}
```

---

## 2. NEW FILES TO CREATE

### 2.1 Core URL Fixing Module
**File:** `/mnt/d/NCO-Dashboard/src/lib/web-downloader/url-fixer.ts` (NEW)

**Purpose:** Main URL fixing engine with strategy pattern

**Key Features:**
```typescript
export interface UrlFixingStrategy {
  name: 'strict' | 'lenient' | 'ai-assisted';
  validateUrl(url: string): boolean;
  findReplacement(brokenUrl: string, candidates: string[]): string | null;
  suggestFallback(resourceType: ResourceType): string;
}

export interface BrokenLinkAnalysis {
  originalUrl: string;
  type: 'image' | 'script' | 'stylesheet' | 'link' | 'other';
  context: string; // HTML element containing the broken link
  severity: 'critical' | 'high' | 'medium' | 'low';
  possibleFixes: Array<{
    suggestion: string;
    confidence: number;
    method: 'local-mapping' | 'fallback' | 'ai-suggested' | 'manual';
  }>;
  repaired?: {
    method: string;
    newUrl: string;
    timestamp: string;
  };
}

export class UrlFixer {
  constructor(
    resourceMap: Map<string, string>,
    baseUrl: string,
    config: UrlFixingConfig
  );

  fixHtml(html: string): string;
  fixCss(css: string): string;
  fixSrcset(srcset: string): string;

  async analyzeHtmlForBrokenLinks(htmlPath: string): Promise<BrokenLinkAnalysis[]>;
  async analyzeDirectoryForBrokenLinks(dir: string): Promise<BrokenLinkAnalysis[]>;
  async repairBrokenLink(analysis: BrokenLinkAnalysis): Promise<boolean>;
  async applyFallback(analysis: BrokenLinkAnalysis): Promise<string>;
}

export function createUrlFixer(
  resourceMap: Map<string, string>,
  baseUrl: string,
  config: UrlFixingConfig
): UrlFixer;

export function validateUrlPattern(pattern: string): boolean;
```

**Responsibilities:**
- Implement multiple fixing strategies (strict, lenient, AI-assisted)
- Detect broken links by pattern matching and filesystem validation
- Generate repair suggestions with confidence scores
- Apply repairs with fallback support

---

### 2.2 URL Pattern Validation Module
**File:** `/mnt/d/NCO-Dashboard/src/lib/web-downloader/url-pattern-validator.ts` (NEW)

**Purpose:** URL pattern detection and validation

**Key Features:**
```typescript
export interface UrlPattern {
  type: 'absolute' | 'relative' | 'protocol-relative' | 'data-uri';
  pattern: RegExp;
  description: string;
}

export interface UrlValidationResult {
  isValid: boolean;
  type: string;
  issues: string[];
  suggestions: string[];
}

export class UrlPatternValidator {
  validateUrl(url: string): UrlValidationResult;
  normalizeUrl(url: string, baseUrl: string): string;
  extractUrlsFromHtml(html: string): Array<{ url: string; context: string }>;
  matchPatterns(url: string): UrlPattern[];
}
```

---

### 2.3 Broken Link Analyzer
**File:** `/mnt/d/NCO-Dashboard/src/lib/web-downloader/broken-link-analyzer.ts` (NEW)

**Purpose:** Deep analysis of broken links with filesystem checks

**Key Features:**
```typescript
export interface LinkAnalysisOptions {
  checkFilesystem?: boolean;
  checkRemote?: boolean;
  timeout?: number;
  depth?: number;
}

export class BrokenLinkAnalyzer {
  async analyzeUrl(url: string, options?: LinkAnalysisOptions): Promise<AnalysisResult>;
  async analyzeHtml(html: string, baseUrl: string): Promise<BrokenLinkAnalysis[]>;
  async analyzeDirectory(dir: string): Promise<Map<string, BrokenLinkAnalysis[]>>;

  private async checkFileExists(filePath: string): Promise<boolean>;
  private async checkRemoteUrl(url: string): Promise<boolean>;
  private async findLocalAlternatives(url: string): Promise<string[]>;
}
```

---

### 2.4 URL Fixer Hooks
**File:** `/mnt/d/NCO-Dashboard/src/hooks/useUrlFixing.ts` (NEW)

**Purpose:** React hooks for URL fixing operations

**Key Features:**
```typescript
export function useUrlFixing(taskId: string) {
  const [brokenLinks, setBrokenLinks] = useState<BrokenLinkAnalysis[]>([]);
  const [analyzingLinks, setAnalyzingLinks] = useState(false);
  const [repairingLinks, setRepairingLinks] = useState(false);

  const analyzeLinks = async () => { /* ... */ };
  const repairLinks = async (strategy: 'strict' | 'lenient' | 'ai') => { /* ... */ };
  const repairSpecificLink = async (linkId: string) => { /* ... */ };
  const getRepairStatus = async () => { /* ... */ };

  return {
    brokenLinks,
    analyzingLinks,
    repairingLinks,
    analyzeLinks,
    repairLinks,
    repairSpecificLink,
    getRepairStatus,
  };
}
```

---

### 2.5 API Client Functions
**File:** `/mnt/d/NCO-Dashboard/src/lib/web-downloader/url-fixer-client.ts` (NEW)

**Purpose:** HTTP client for URL fixing API calls

**Key Features:**
```typescript
export async function analyzeTaskLinksAPI(
  taskId: string,
  options?: { depth?: number; timeout?: number }
): Promise<BrokenLinkAnalysis[]>;

export async function repairTaskLinksAPI(
  taskId: string,
  strategy: 'strict' | 'lenient' | 'ai-assisted',
  options?: { dryRun?: boolean; maxAttempts?: number }
): Promise<LinkRepairResult>;

export async function validateUrlsInTaskAPI(
  taskId: string,
  urls: string[]
): Promise<UrlValidationResult[]>;

export async function batchFixUrlsAPI(
  taskId: string,
  fixes: Array<{ originalUrl: string; newUrl: string }>
): Promise<BatchFixResult>;
```

---

### 2.6 UI Component for URL Fixing
**File:** `/mnt/d/NCO-Dashboard/src/components/web-downloader/UrlFixingPanel.tsx` (NEW)

**Purpose:** Dedicated UI panel for URL fixing operations

**Features:**
- Link analysis progress
- Broken link list with repair suggestions
- Strategy selector (strict/lenient/AI)
- Batch repair controls
- Repair history and rollback

---

### 2.7 Configuration File
**File:** `/mnt/d/NCO-Dashboard/.nco-workspace/config/url-fixer-config.json` (NEW)

**Purpose:** Default URL fixing configuration

```json
{
  "defaultStrategy": "lenient",
  "autoRepair": false,
  "fallbackRules": [
    {
      "pattern": "^https?://cdn\\..*\\.com/",
      "replacement": "./resources/cdn-fallback/"
    }
  ],
  "brokenLinkHandling": "placeholder",
  "strategies": {
    "strict": {
      "description": "Only fix links with 100% confidence matches",
      "minConfidenceThreshold": 1.0,
      "requireFilesystemMatch": true
    },
    "lenient": {
      "description": "Fix links with confidence threshold",
      "minConfidenceThreshold": 0.8,
      "requireFilesystemMatch": false
    },
    "ai-assisted": {
      "description": "Use AI suggestions with fallback support",
      "minConfidenceThreshold": 0.6,
      "useAiSuggestions": true
    }
  },
  "fallbackContent": {
    "image": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300'%3E%3Crect fill='%23f0f0f0' width='400' height='300'/%3E%3C/svg%3E",
    "stylesheet": "/* CSS file not found */",
    "script": "// Script not found"
  },
  "analysis": {
    "maxUrlDepth": 3,
    "timeoutMs": 5000,
    "checkFilesystem": true,
    "checkRemote": false
  }
}
```

---

### 2.8 Test Files
**File:** `/mnt/d/NCO-Dashboard/tests/e2e/url-fixing.spec.ts` (NEW)

**Purpose:** E2E tests for URL fixing functionality

---

## 3. INTEGRATION POINTS

### 3.1 Plugin Middleware Integration

**Location:** `vite-web-downloader-plugin.ts` line 2876-2878

```typescript
configureServer(server: ViteDevServer) {
  server.middlewares.use(async (req, res, next) => {
    // NEW: Add URL fixing routes before existing routes

    // /api/downloader/tasks/:taskId/analyze-broken-links
    if (url.match(/^\/api\/downloader\/tasks\/[\w-]+\/analyze-broken-links$/)) {
      return handleAnalyzeBrokenLinks(req, res);
    }

    // /api/downloader/tasks/:taskId/repair-broken-links
    if (url.match(/^\/api\/downloader\/tasks\/[\w-]+\/repair-broken-links$/)) {
      return handleRepairBrokenLinks(req, res);
    }

    // ... existing routes ...
  });
}
```

### 3.2 Download Pipeline Integration

**Location:** After download completion in plugin

```typescript
// After successful download (around line 3700+)
if (task.options.autoFixUrls || task.urlFixingConfig?.autoRepair) {
  const urlFixer = createUrlFixer(resourceMap, task.url, task.urlFixingConfig);
  const analysis = await urlFixer.analyzeDirectoryForBrokenLinks(task.saveDir);

  if (analysis.length > 0) {
    task.brokenLinksAnalysis = {
      detected: analysis,
      repaired: [],
      unrecoverable: [],
    };

    if (task.urlFixingConfig?.autoRepair) {
      const repaired = await urlFixer.repairBrokenLink(analysis[0]);
      // Track repairs...
    }
  }
}
```

### 3.3 Component Integration

**Location:** `PreviewEditor.tsx`

```typescript
// Add to component
const { brokenLinks, analyzeLinks } = useUrlFixing(task.id);

// Add UI element
<UrlFixingPanel
  taskId={task.id}
  brokenLinks={brokenLinks}
  onAnalyzeLinks={analyzeLinks}
/>
```

### 3.4 API Client Integration

**Location:** Create new hook `useUrlFixing.ts`

```typescript
const analyzeLinks = async () => {
  const result = await analyzeTaskLinksAPI(taskId);
  setBrokenLinks(result);
};
```

### 3.5 Vite Plugin Export

**Location:** End of `vite-web-downloader-plugin.ts`

```typescript
// Ensure URL fixing utilities are accessible
export { createUrlFixer, validateUrlPattern };
export type { UrlFixingStrategy, BrokenLinkAnalysis };
```

---

## 4. BACKWARD COMPATIBILITY CONSIDERATIONS

### 4.1 Optional Features

All URL fixing features are **opt-in**:

```typescript
// Existing downloads work without URL fixing
const task = await downloadWebsite({
  url: 'https://example.com',
  // NO urlFixingConfig provided = skip URL fixing
});

// Only enable URL fixing when explicitly requested
const taskWithFixing = await downloadWebsite({
  url: 'https://example.com',
  urlFixingConfig: {
    strategy: 'lenient',
    autoRepair: true,
  },
});
```

### 4.2 DownloadTask Interface Extension

The `DownloadTask` interface is **backward compatible**:

```typescript
interface DownloadTask {
  // Existing fields - unchanged
  id: string;
  url: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

  // NEW optional fields - don't break existing code
  urlFixingConfig?: { /* ... */ };  // Optional
  brokenLinksAnalysis?: { /* ... */ };  // Optional
}
```

Existing code that doesn't use these fields continues to work unchanged.

### 4.3 API Compatibility

New API routes are **additive only**:

```
Existing routes (unchanged):
- POST /api/downloader/tasks
- GET /api/downloader/tasks
- POST /api/downloader/tasks/:taskId/verify-links
- POST /api/downloader/tasks/:taskId/normalize-files

New routes (additive):
- POST /api/downloader/tasks/:taskId/analyze-broken-links
- POST /api/downloader/tasks/:taskId/repair-broken-links
- POST /api/downloader/tasks/:taskId/validate-urls
- POST /api/downloader/tasks/:taskId/batch-fix-urls
```

Old clients continue to work without modification.

### 4.4 Function Signature Compatibility

The existing `fixHtmlLinks()` function remains for backward compatibility:

```typescript
// KEEP existing function
function fixHtmlLinks(html: string, resourceMap: Map<string, string>, baseUrl: string): string {
  // Existing implementation or delegate to new UrlFixer
}

// NEW module approach
const fixer = createUrlFixer(resourceMap, baseUrl, config);
const fixed = fixer.fixHtml(html);
```

### 4.5 Configuration Migration

Existing `DownloadTask` objects without `urlFixingConfig` use default settings:

```typescript
const defaultConfig: UrlFixingConfig = {
  strategy: 'lenient',
  autoRepair: false,  // OFF by default for existing tasks
  brokenLinkHandling: 'skip',  // No disruption
};
```

### 4.6 File Format Compatibility

The `resource-map.json` format remains compatible:

```json
{
  "taskId": "abc123",
  "baseUrl": "https://example.com",
  "createdAt": "2025-12-23T10:00:00Z",
  "updatedAt": "2025-12-23T10:05:00Z",
  "resources": [
    {
      "originalUrl": "https://example.com/logo.png",
      "localPath": "./images/abc123-logo.png",
      "relativePath": "images/abc123-logo.png",
      "type": "image",
      "originalName": "logo.png",
      "hash": "abc123",
      "size": 45678,
      "downloadedAt": "2025-12-23T10:00:00Z"
      // NEW optional fields
      // "urlStatus": "valid" | "broken" | "repaired"
      // "repairHistory": [...]
    }
  ]
}
```

---

## 5. IMPLEMENTATION ROADMAP

### Phase 1: Core Infrastructure (Week 1-2)
1. Create `url-fixer.ts` with `UrlFixer` class
2. Create `url-pattern-validator.ts`
3. Create `broken-link-analyzer.ts`
4. Add type definitions to `src/types/api.ts`
5. Create configuration file

### Phase 2: Plugin Integration (Week 2-3)
1. Add API routes to `vite-web-downloader-plugin.ts`
2. Integrate URL fixer into download pipeline
3. Update `downloader.ts` to call URL fixer
4. Create `url-fixer-client.ts` for API calls

### Phase 3: UI & Hooks (Week 3-4)
1. Create `useUrlFixing.ts` hook
2. Create `UrlFixingPanel.tsx` component
3. Integrate into `PreviewEditor.tsx`
4. Add status indicators to `TaskThumbnail.tsx`

### Phase 4: Testing & Documentation (Week 4-5)
1. Create E2E tests in `tests/e2e/url-fixing.spec.ts`
2. Update `.nco-workspace/docs/web-downloader-link-management.md`
3. Add inline code documentation
4. Create user guide for URL fixing features

---

## 6. RISK MITIGATION

### 6.1 File System Risks
- **Risk:** URL fixing could modify files incorrectly
- **Mitigation:** Implement dry-run mode, add rollback capability, create backups before repair

### 6.2 Performance Risks
- **Risk:** Analyzing all broken links could be slow
- **Mitigation:** Implement caching, limit analysis depth, add timeout controls

### 6.3 Data Loss Risks
- **Risk:** Overwriting original HTML files
- **Mitigation:** Create backup before modification, track all changes, version control integration

### 6.4 API Compatibility Risks
- **Risk:** New routes could conflict with future changes
- **Mitigation:** Use versioned routes (`/api/v2/downloader/`), comprehensive tests

---

## 7. TESTING STRATEGY

### 7.1 Unit Tests
- `url-pattern-validator.test.ts` - URL validation logic
- `broken-link-analyzer.test.ts` - Link analysis
- `url-fixer.test.ts` - Core fixing engine

### 7.2 Integration Tests
- Plugin middleware routes
- Download pipeline with URL fixing
- API client calls

### 7.3 E2E Tests
- `url-fixing.spec.ts` - Full workflow
  - Download → Analyze → Repair → Verify

### 7.4 Compatibility Tests
- Existing downloads without `urlFixingConfig`
- Old `resource-map.json` format
- Legacy API routes

---

## 8. DOCUMENTATION UPDATES

### Files to Update:
1. **`.nco-workspace/docs/web-downloader-link-management.md`**
   - Add URL fixing section
   - Document new APIs
   - Add examples

2. **`CLAUDE.md`** (Project instructions)
   - Document new URL fixing feature
   - Add to custom Vite plugins list

3. **Inline Code Documentation**
   - JSDoc comments for all public functions
   - Usage examples in module headers

4. **Type Documentation**
   - Update `src/types/api.ts` comments
   - Document all new types

---

## 9. DEPLOYMENT CHECKLIST

- [ ] All new files created and reviewed
- [ ] Plugin modifications backward compatible
- [ ] Type definitions complete and correct
- [ ] API routes thoroughly tested
- [ ] E2E tests passing (>95% success rate)
- [ ] Configuration file created and documented
- [ ] UI components integrated and styled
- [ ] Documentation updated and reviewed
- [ ] No breaking changes to existing API
- [ ] Performance impact assessed (<5% overhead)

---

## 10. SUMMARY TABLE

| Category | Item | Status |
|----------|------|--------|
| **Files to Modify** | vite-web-downloader-plugin.ts | - |
| | PreviewEditor.tsx | - |
| | TaskThumbnail.tsx | - |
| | downloader.ts | - |
| | css-url-mapper.ts | - |
| | src/types/api.ts | - |
| **New Files** | url-fixer.ts | 📋 |
| | url-pattern-validator.ts | 📋 |
| | broken-link-analyzer.ts | 📋 |
| | useUrlFixing.ts | 📋 |
| | url-fixer-client.ts | 📋 |
| | UrlFixingPanel.tsx | 📋 |
| | url-fixer-config.json | 📋 |
| | url-fixing.spec.ts | 📋 |
| **Integration Points** | Plugin middleware | 3 routes |
| | Download pipeline | 1 integration |
| | Components | 2 integrations |
| | API client | 4 functions |
| **Backward Compat** | DownloadTask interface | ✅ Optional |
| | API routes | ✅ Additive only |
| | Configuration | ✅ Default settings |
| | File formats | ✅ Extended |

---

**Document Version:** 1.0
**Last Updated:** 2025-12-23
**Author:** Claude Code Migration Plan
**Status:** Ready for Implementation
