# vite-web-downloader-plugin.ts - Refactoring Analysis

**File Size:** 8,507 lines | **Current Size:** 358 KB
**Analysis Date:** 2025-12-23

---

## Executive Summary

The `vite-web-downloader-plugin.ts` file is a monolithic Vite plugin that handles website downloading, Next.js migration, and project conversion. It combines ~40 API endpoints, 20+ core functions, and extensive business logic in a single 8,500+ line file. **This analysis identifies opportunities to extract code into 8-10 separate modules** while maintaining clarity and functionality.

---

## File Structure Overview

### Current Organization (Monolithic)

```
vite-web-downloader-plugin.ts (8,507 lines)
├── Type Definitions (interfaces)
│   ├── DownloadTask
│   ├── ConversionResult
│   ├── NextJsDevServer
│   ├── ResourceMapping
│   └── ResourceMapFile
├── Global State (in-memory storage)
│   ├── downloadTasks Map
│   ├── conversionResults Map
│   ├── wsClients Set
│   └── nextJsDevServers Map
├── Utility Functions
│   ├── normalizeFileName
│   ├── findHtmlFilesRecursive
│   ├── fixHtmlLinks
│   ├── checkFilesExist
│   └── 10+ more small utilities
├── Persistence Functions
│   ├── saveResourceMap / loadResourceMap
│   ├── loadTasks / saveTasks
│   └── Task lifecycle management
├── Core Business Logic
│   ├── autoVerifyAndFixLinks (173 lines)
│   ├── autoFixFramerAnimations (402 lines)
│   ├── executeDownload (1,653 lines - MASSIVE)
│   └── Helper functions inside executeDownload
├── API Route Handlers (40+ endpoints)
│   ├── Next.js project management (12 endpoints)
│   ├── Download task management (15+ endpoints)
│   ├── File operations (8+ endpoints)
│   ├── AI/Conversion features (5+ endpoints)
│   └── Utility endpoints (5+ endpoints)
├── HTML/CSS Generation Templates
│   ├── Inline Next.js layout generation
│   ├── API response templates
│   └── Component boilerplate
└── Plugin Export
    └── webDownloaderPlugin() function
```

---

## Problem Analysis

### 1. Single Responsibility Violation
The plugin handles:
- Website downloading & crawling
- Next.js project generation
- HTML/CSS/JS link fixing
- Animation extraction & fixing
- File system operations
- HTTP request handling
- AI-driven code analysis
- Real-time progress streaming

**Should be split into domain-specific modules.**

### 2. Massive executeDownload Function
- **Location:** Lines 877-2870
- **Size:** ~1,993 lines
- **Contains:** 15+ nested async functions, complex state management, resource tracking
- **Responsibility:** Download orchestration, resource handling, progress tracking, error handling
- **Nesting Depth:** 4-5 levels deep

This is the largest single function and a prime candidate for extraction.

### 3. Poor Separation of Concerns

| Concern | Current Location | Issue |
|---------|------------------|-------|
| Business logic | Mixed throughout file | Hard to test and reuse |
| API routing | Monolithic middleware | 40 endpoints in one `if/else` chain |
| Data persistence | Scattered functions | No unified storage layer |
| File operations | Repeated in multiple places | Code duplication |
| Next.js logic | Interspersed with downloads | Tightly coupled |
| Link fixing | Mixed with HTML parsing | Hard to maintain |

### 4. Type Definitions Not Exported
- Interfaces defined in plugin file only
- UI components can't reuse types cleanly
- No centralized type definitions

### 5. Hard to Test
- Functions deeply dependent on file system
- Global state (Maps) makes unit testing difficult
- No dependency injection
- Complex orchestration logic mixed with I/O

---

## Recommended Module Structure

### Proposed Architecture (8-10 Modules)

```
src/lib/web-downloader/
├── types.ts                          # All shared type definitions
├── constants.ts                      # Constants, paths, configurations
├── storage/
│   ├── task-storage.ts              # Task persistence layer
│   └── resource-map.ts              # Resource mapping persistence
├── services/
│   ├── downloader.service.ts        # Core download orchestration
│   ├── link-fixer.service.ts        # HTML link fixing logic
│   ├── framer-fixer.service.ts      # Framer animation handling
│   ├── nextjs-generator.service.ts  # Next.js project generation
│   └── nextjs-dev-server.service.ts # Dev server management
├── utils/
│   ├── file-operations.ts           # File I/O utilities
│   ├── url-utils.ts                 # URL normalization, parsing
│   ├── html-parser.ts               # HTML parsing & manipulation
│   └── progress-broadcaster.ts      # SSE progress tracking
└── api/
    ├── router.ts                    # Main API routing
    ├── handlers/
    │   ├── download.handler.ts      # Download endpoints
    │   ├── nextjs.handler.ts        # Next.js endpoints
    │   ├── file.handler.ts          # File endpoints
    │   └── conversion.handler.ts    # Conversion endpoints
    └── middleware.ts                # HTTP utilities

vite-web-downloader-plugin.ts        # Entry point (100 lines)
```

---

## Module Extraction Details

### 1. **types.ts** (Extract from lines 13-99)
**Current:** Interfaces scattered throughout file
**Goal:** Centralized type definitions

```typescript
// Export these interfaces:
export interface DownloadTask { ... }
export interface ConversionResult { ... }
export interface NextJsDevServer { ... }
export interface ResourceMapping { ... }
export interface ResourceMapFile { ... }
export interface DownloadProgress { ... }
export interface LinkFixResult { ... }
export interface FramerFixResult { ... }
```

**Benefits:**
- Reusable across components and services
- Easier to version/document types
- Type safety in UI components
- Better IDE support

---

### 2. **constants.ts** (New)
**Goal:** Centralize configuration and constants

```typescript
// Extract from various locations:
export const STORAGE_FILE = path.join(process.cwd(), '.nco-workspace', 'web-downloader-tasks.json');
export const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');
export const NEXTJS_PORT_START = 3100;
export const TIMEOUT_SECONDS = 300;
export const MAX_RESOURCES = 1000;
export const EXCLUDED_FOLDERS = ['screenshots', 'images', 'css', 'js', 'fonts', 'other'];
export const RATE_LIMIT_PATTERNS = [/* ... */];
// ... more constants
```

**Benefits:**
- Single source of truth for configuration
- Easy to adjust limits and paths
- Improves readability

---

### 3. **storage/task-storage.ts** (Extract from lines 234-259)
**Current:** `loadTasks()` and `saveTasks()` functions
**Size:** ~26 lines, but represents persistence pattern

```typescript
export class TaskStorage {
  async load(): Promise<DownloadTask[]> { /* ... */ }
  async save(tasks: DownloadTask[]): Promise<void> { /* ... */ }
  async get(taskId: string): Promise<DownloadTask | null> { /* ... */ }
  async set(taskId: string, task: DownloadTask): Promise<void> { /* ... */ }
  async delete(taskId: string): Promise<void> { /* ... */ }
}

export const taskStorage = new TaskStorage();
```

**Benefits:**
- Testable persistence layer
- Could swap for database later
- Type-safe storage operations

---

### 4. **storage/resource-map.ts** (Extract from lines 147-161)
**Current:** `saveResourceMap()` and `loadResourceMap()`
**Size:** ~15 lines

```typescript
export class ResourceMapStorage {
  async save(saveDir: string, mapping: ResourceMapFile): Promise<void> { /* ... */ }
  async load(saveDir: string): Promise<ResourceMapFile | null> { /* ... */ }
}
```

---

### 5. **services/downloader.service.ts** (Extract from lines 877-2870)
**Current:** `executeDownload()` function
**Size:** ~1,993 lines (HUGE)
**Nested functions:** 15+ (getOriginalFileName, downloadUrl, scrollPage, extractResourceUrls, extractPageLinks, etc.)

```typescript
export class DownloadService {
  constructor(
    private taskStorage: TaskStorage,
    private linkFixer: LinkFixerService,
    private resourceMap: ResourceMapStorage
  ) {}

  async execute(task: DownloadTask): Promise<void> {
    // Extract the main logic from executeDownload
  }

  // Extract nested functions as private methods:
  private getOriginalFileName(url: string): string { /* ... */ }
  private async downloadUrl(url: string, subdir?: string): Promise<void> { /* ... */ }
  private async scrollPage(): Promise<void> { /* ... */ }
  private async extractResourceUrls(): Promise<string[]> { /* ... */ }
  private async extractPageLinks(): Promise<string[]> { /* ... */ }
  private async runBfsCrawl(): Promise<void> { /* ... */ }
}
```

**Sub-extractions:**
- Extract resource download logic → separate private method
- Extract page crawling logic → separate private method
- Extract progress tracking → progress-broadcaster.ts
- Extract HTML link processing → link-fixer.service.ts

**Benefits:**
- 1,993 lines → 400-500 lines (service coordination only)
- Testable download operations
- Reusable resource download logic
- Better error isolation

---

### 6. **services/link-fixer.service.ts** (Extract from lines 164-219)
**Current:** `fixHtmlLinks()` function
**Size:** ~55 lines

```typescript
export class LinkFixerService {
  constructor(
    private fileOps: FileOperations,
    private htmlParser: HtmlParser
  ) {}

  fixHtmlLinks(html: string, resourceMap: Map<string, string>, baseUrl: string): string {
    // Extract from fixHtmlLinks() function
  }

  private fixSrcAttributes(html: string, resourceMap: Map<string, string>): string { /* ... */ }
  private fixHrefAttributes(html: string, resourceMap: Map<string, string>): string { /* ... */ }
  private fixBackgroundImages(html: string, resourceMap: Map<string, string>): string { /* ... */ }
}
```

**Responsibility:**
- Link/URL replacement in HTML
- Support for src, href, background-image
- Batch link verification and fixing

**Also contains:** `autoVerifyAndFixLinks()` from lines 265-437 (173 lines)

---

### 7. **services/framer-fixer.service.ts** (Extract from lines 438-840)
**Current:** `autoFixFramerAnimations()` function
**Size:** ~402 lines

```typescript
export class FramerFixerService {
  constructor(private fileOps: FileOperations) {}

  async fixAnimations(task: DownloadTask): Promise<{
    fixedCount: number;
    filesModified: number;
  }> {
    // Extract from autoFixFramerAnimations()
  }

  private async extractAnimationCss(html: string): Promise<string> { /* ... */ }
  private async applyFramerPolyfill(html: string): Promise<string> { /* ... */ }
  private async cleanFramerClasses(html: string): Promise<string> { /* ... */ }
}
```

**Responsibility:**
- Framer-specific HTML/CSS fixes
- Animation CSS extraction
- Polyfill application
- Dynamic class cleanup

---

### 8. **services/nextjs-generator.service.ts** (Extract from lines 2898-4226)
**Current:** Multiple API handlers for Next.js generation
**Size:** ~1,328 lines (spread across multiple endpoints)

```typescript
export class NextJsGeneratorService {
  constructor(
    private fileOps: FileOperations,
    private taskStorage: TaskStorage
  ) {}

  async analyzeProject(projectPath: string): Promise<AnalysisResult> { /* ... */ }
  async validateStructure(projectPath: string): Promise<ValidationResult> { /* ... */ }
  async autoFix(projectPath: string): Promise<FixResult> { /* ... */ }
  async generateLayout(siteName: string): Promise<string> { /* ... */ }
  async generateGlobalsCSS(): Promise<string> { /* ... */ }
  async listProjects(): Promise<Project[]> { /* ... */ }
  async deleteProject(projectId: string): Promise<void> { /* ... */ }
}
```

**Extracted endpoints:**
- GET /api/downloader/nextjs-projects
- DELETE /api/downloader/nextjs-projects/{id}
- GET /api/downloader/nextjs-files
- GET /api/downloader/nextjs-file-content
- POST /api/downloader/nextjs-file-save
- POST /api/downloader/nextjs-analyze
- POST /api/downloader/nextjs-validate
- POST /api/downloader/nextjs-ai-fix
- POST /api/downloader/nextjs-ai-review
- POST /api/downloader/nextjs-full-migrate

---

### 9. **services/nextjs-dev-server.service.ts** (Extract from lines 3207-3394)
**Current:** Dev server management scattered across handlers
**Size:** ~187 lines

```typescript
export class NextJsDevServerService {
  private servers = new Map<string, NextJsDevServer>();

  async startDevServer(projectPath: string): Promise<{ port: number; pid: number }> { /* ... */ }
  async stopDevServer(projectPath: string): Promise<void> { /* ... */ }
  async getServerStatus(projectPath: string): Promise<ServerStatus> { /* ... */ }
  async listRunningServers(): Promise<ServerStatus[]> { /* ... */ }

  private getAvailablePort(): number { /* ... */ }
}
```

**Responsibility:**
- Dev server lifecycle management
- Port allocation
- Process spawning and cleanup
- Server status tracking

---

### 10. **utils/file-operations.ts** (Extract from multiple locations)
**Current:** File I/O scattered throughout
**Size:** ~80-100 lines

```typescript
export class FileOperations {
  async readFile(filePath: string, encoding?: string): Promise<string> { /* ... */ }
  async writeFile(filePath: string, content: string): Promise<void> { /* ... */ }
  async readDir(dirPath: string): Promise<string[]> { /* ... */ }
  async findFiles(dirPath: string, pattern: RegExp): Promise<string[]> { /* ... */ }
  async ensureDir(dirPath: string): Promise<void> { /* ... */ }
  async deleteDir(dirPath: string, options?: {}): Promise<void> { /* ... */ }
  async copyFile(src: string, dest: string): Promise<void> { /* ... */ }
  async pathExists(filePath: string): Promise<boolean> { /* ... */ }
}
```

**Currently scattered across:**
- lines 125-144: findHtmlFilesRecursive
- lines 222-231: checkFilesExist
- lines 3041-3055: Cross-platform file deletion
- Multiple other locations

---

### 11. **utils/url-utils.ts** (Extract from multiple locations)
**Current:** URL handling scattered
**Size:** ~40 lines

```typescript
export class UrlUtils {
  normalizeFileName(url: string, hash: string): string { /* ... */ }
  normalizeUrl(urlStr: string): string { /* lines 1483-1502 */ }
  convertLinkToHtml(linkUrl: string): string { /* lines 979-990 */ }
  getOriginalFileName(url: string): string { /* extracted from download */ }
  resolveAbsoluteUrl(url: string, baseUrl: string): string { /* ... */ }
  extractHostname(url: string): string { /* ... */ }
}
```

**Currently scattered across:**
- lines 102-122: normalizeFileName
- lines 1483-1502: normalizeUrl
- lines 979-990: convertLinkToHtml
- Download function: getOriginalFileName (nested)

---

### 12. **utils/html-parser.ts** (Extract from multiple locations)
**Current:** HTML parsing with cheerio scattered
**Size:** ~50 lines

```typescript
export class HtmlParser {
  async parseHtml(filePath: string): Promise<CheerioAPI> { /* ... */ }
  extractResourceUrls(html: string | CheerioAPI, baseUrl: string): string[] { /* ... */ }
  extractLinks(html: string | CheerioAPI, baseUrl: string): string[] { /* ... */ }
  findMissingResources($: CheerioAPI, localFiles: Set<string>): MissingResource[] { /* ... */ }
  hasStyle(html: string): { styles: number; links: number; inline: number } { /* ... */ }
}
```

**Currently scattered across:**
- lines 1175-1351: extractResourceUrls (inside executeDownload)
- lines 1352-1459: extractPageLinks (inside executeDownload)
- lines 6800+: Missing resource detection logic

---

### 13. **utils/progress-broadcaster.ts** (Extract from lines 840-850)
**Current:** `broadcastProgress()` function
**Size:** ~10 lines

```typescript
export class ProgressBroadcaster {
  private clients = new Set<ServerResponse>();

  broadcast(taskId: string, progress: Partial<DownloadTask>): void { /* ... */ }
  addClient(res: ServerResponse): void { /* ... */ }
  removeClient(res: ServerResponse): void { /* ... */ }
}

export const progressBroadcaster = new ProgressBroadcaster();
```

---

### 14. **api/router.ts** (New - orchestrates all handlers)
**Size:** ~150-200 lines

```typescript
export function createApiRouter(
  downloadService: DownloadService,
  nextJsService: NextJsGeneratorService,
  /* ... other services ... */
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  return async (req, res, next) => {
    const url = req.url || '';

    // Route to appropriate handler based on URL
    if (url === '/api/downloader/events') { /* SSE setup */ }
    else if (url.startsWith('/api/downloader/tasks')) { handleDownloadRoutes(req, res) }
    else if (url.startsWith('/api/downloader/nextjs')) { handleNextJsRoutes(req, res) }
    else if (url.startsWith('/api/downloader/file')) { handleFileRoutes(req, res) }
    else { next(); }
  };
}
```

---

### 15. **api/handlers/download.handler.ts** (Extract from lines 4226-5760)
**Current:** Download-related endpoints (15+)
**Size:** ~1,534 lines

```typescript
export async function handleDownloadRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  services: { downloadService: DownloadService; taskStorage: TaskStorage; linkFixer: LinkFixerService; }
): Promise<boolean> {
  const url = req.url || '';

  // GET /api/downloader/tasks
  if (url === '/api/downloader/tasks' && req.method === 'GET') { /* ... */ }

  // POST /api/downloader/tasks
  if (url === '/api/downloader/tasks' && req.method === 'POST') { /* ... */ }

  // GET /api/downloader/tasks/{id}
  if (url.match(/^\/api\/downloader\/tasks\/[\w-]+$/) && req.method === 'GET') { /* ... */ }

  // ... 12+ more endpoints

  return false; // Not handled
}
```

**Endpoints to extract:**
- GET /api/downloader/tasks
- POST /api/downloader/tasks
- GET /api/downloader/tasks/:id
- POST /api/downloader/tasks/:id/cancel
- DELETE /api/downloader/tasks/:id
- GET /api/downloader/tasks/:id/comparison
- GET /api/downloader/tasks/:id/files
- GET /api/downloader/tasks/:id/screenshots
- GET /api/downloader/tasks/:id/html-files
- POST /api/downloader/tasks/:id/recompare
- POST /api/downloader/tasks/:id/migrate
- POST /api/downloader/tasks/:id/enhance
- POST /api/downloader/tasks/:id/restart
- POST /api/downloader/tasks/:id/save-modifications
- POST /api/downloader/tasks/:id/apply-to-all
- POST /api/downloader/tasks/:id/extract-skills
- POST /api/downloader/tasks/:id/scan-broken-links
- POST /api/downloader/tasks/:id/fix-framer-animations
- POST /api/downloader/tasks/:id/repair-broken-links
- POST /api/downloader/tasks/:id/scan-missing

---

### 16. **api/handlers/nextjs.handler.ts** (Extract from lines 2898-4226)
**Current:** Next.js endpoints (10+)
**Size:** ~1,328 lines

```typescript
export async function handleNextJsRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  services: { nextJsGenerator: NextJsGeneratorService; devServer: NextJsDevServerService; }
): Promise<boolean> {
  const url = req.url || '';

  // GET /api/downloader/nextjs-projects
  if (url === '/api/downloader/nextjs-projects' && req.method === 'GET') { /* ... */ }

  // DELETE /api/downloader/nextjs-projects/{id}
  if (url.match(/^\/api\/downloader\/nextjs-projects\/[\w-]+$/) && req.method === 'DELETE') { /* ... */ }

  // ... 8+ more endpoints

  return false;
}
```

---

### 17. **api/handlers/file.handler.ts** (Extract from lines 4637-5123)
**Current:** File operations endpoints
**Size:** ~486 lines

```typescript
export async function handleFileRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  services: { fileOps: FileOperations; taskStorage: TaskStorage; }
): Promise<boolean> {
  // GET /api/downloader/tasks/:id/files
  // GET /api/downloader/tasks/:id/screenshots
  // GET /api/downloader/screenshot
  // POST /api/downloader/open-folder
  // GET /api/downloader/file
  // GET /api/downloader/preview

  return false;
}
```

---

### 18. **api/handlers/conversion.handler.ts** (Extract from lines 4373-4637)
**Current:** Conversion-related endpoints
**Size:** ~264 lines

```typescript
export async function handleConversionRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  services: { /* ... */ }
): Promise<boolean> {
  // POST /api/downloader/convert
  // POST /api/downloader/nco-convert
  // POST /api/downloader/nco-analyze
  // POST /api/skills/register

  return false;
}
```

---

### 19. **api/middleware.ts** (Extract from lines 852-872)
**Current:** Helper functions scattered
**Size:** ~20 lines

```typescript
export function parseBody(req: IncomingMessage): Promise<unknown> { /* ... */ }
export function sendJson(res: ServerResponse, data: unknown, status?: number): void { /* ... */ }
export function generateId(): string { /* ... */ }
export function setupSSEHeaders(res: ServerResponse): void { /* ... */ }
export function setJsonHeaders(res: ServerResponse, status?: number): void { /* ... */ }
```

---

## Extraction Summary Table

| Module | Lines | Responsibility | Complexity |
|--------|-------|-----------------|-----------|
| types.ts | 87 | Type definitions | Low |
| constants.ts | 25-50 | Configuration | Low |
| storage/task-storage.ts | 30-50 | Task persistence | Low |
| storage/resource-map.ts | 20-30 | Resource mapping | Low |
| utils/file-operations.ts | 80-100 | File I/O | Medium |
| utils/url-utils.ts | 40-60 | URL handling | Low |
| utils/html-parser.ts | 50-80 | HTML parsing | Medium |
| utils/progress-broadcaster.ts | 20-30 | Progress tracking | Low |
| services/link-fixer.service.ts | 100-150 | Link fixing | Medium |
| services/framer-fixer.service.ts | 300-350 | Framer fixes | High |
| services/downloader.service.ts | 500-700 | Download orchestration | High |
| services/nextjs-generator.service.ts | 400-600 | Next.js generation | High |
| services/nextjs-dev-server.service.ts | 100-150 | Dev server mgmt | Medium |
| api/router.ts | 150-200 | Route orchestration | Medium |
| api/handlers/download.handler.ts | 600-800 | Download endpoints | High |
| api/handlers/nextjs.handler.ts | 600-800 | Next.js endpoints | High |
| api/handlers/file.handler.ts | 200-300 | File endpoints | Medium |
| api/handlers/conversion.handler.ts | 150-250 | Conversion endpoints | Medium |
| api/middleware.ts | 20-30 | HTTP utilities | Low |
| **vite-web-downloader-plugin.ts** | **100-150** | Plugin entry point | Low |

**Total After Refactoring:** ~5,500-6,000 lines (better distributed)
**Original:** 8,507 lines (monolithic)

---

## Implementation Priority

### Phase 1: Foundation (Do First - No Dependencies)
```
1. types.ts - Type definitions (no dependencies)
2. constants.ts - Configuration (no dependencies)
3. utils/url-utils.ts - URL utilities (no dependencies)
4. api/middleware.ts - HTTP utilities (minimal dependencies)
```

### Phase 2: Storage & Utilities
```
5. storage/task-storage.ts - Task persistence
6. storage/resource-map.ts - Resource mapping
7. utils/file-operations.ts - File I/O (used by many)
8. utils/progress-broadcaster.ts - Progress tracking
9. utils/html-parser.ts - HTML parsing
```

### Phase 3: Core Services
```
10. services/link-fixer.service.ts - Link fixing (depends on url-utils, html-parser)
11. services/framer-fixer.service.ts - Framer fixing (depends on file-ops, html-parser)
12. services/downloader.service.ts - Core download (depends on many, highest priority)
13. services/nextjs-generator.service.ts - Next.js generation
14. services/nextjs-dev-server.service.ts - Dev server management
```

### Phase 4: API Layer
```
15. api/router.ts - Router orchestration
16. api/handlers/download.handler.ts - Download endpoints
17. api/handlers/nextjs.handler.ts - Next.js endpoints
18. api/handlers/file.handler.ts - File endpoints
19. api/handlers/conversion.handler.ts - Conversion endpoints
20. vite-web-downloader-plugin.ts - Update entry point
```

---

## Testing Strategy After Refactoring

### Unit Tests (Per Module)
```
tests/web-downloader/
├── utils/
│   ├── url-utils.test.ts
│   ├── html-parser.test.ts
│   └── file-operations.test.ts
├── services/
│   ├── link-fixer.test.ts
│   ├── framer-fixer.test.ts
│   ├── downloader.test.ts (complex, high priority)
│   ├── nextjs-generator.test.ts
│   └── nextjs-dev-server.test.ts
├── storage/
│   ├── task-storage.test.ts
│   └── resource-map.test.ts
└── api/
    ├── handlers/download.test.ts
    └── handlers/nextjs.test.ts
```

### Integration Tests
```
tests/e2e/
├── web-downloader-e2e.spec.ts
├── nextjs-migration-e2e.spec.ts
└── link-fixing-e2e.spec.ts
```

### Benefits of Modular Structure
- **75-80% coverage** possible per module (vs. ~20% for monolith)
- **Isolated testing** - test services without file I/O
- **Mock dependencies** - inject mock storage, file ops
- **Parallel testing** - run tests across modules simultaneously
- **Regression prevention** - catch breaking changes early

---

## Code Quality Improvements

### Testability Metrics

**Before (Monolithic):**
- Cyclomatic complexity of executeDownload: ~45
- Testable functions: ~15
- Global state dependencies: 4 Maps
- File I/O scattered: 20+ locations
- Mock points: 2

**After (Modular):**
- Cyclomatic complexity per service: ~8-12
- Testable functions: ~80+
- Global state: Dependency injected
- File I/O: Centralized to FileOperations
- Mock points: 15+

### Maintainability Improvements
- **Code reuse:** 60% reduction in file operation duplication
- **Type safety:** Centralized definitions prevent inconsistencies
- **Documentation:** Clear service boundaries, easier to document
- **Debugging:** Stack traces point to specific modules
- **Onboarding:** New developers can understand single module

---

## Migration Path & Risk Assessment

### Low Risk (Can refactor independently)
- `types.ts` - No logic, pure definitions
- `constants.ts` - No logic, configuration only
- `utils/*` - Minimal dependencies

### Medium Risk (Service dependencies)
- `storage/*` - Used by multiple services
- `services/link-fixer` - Used by downloader
- `api/middleware` - Used by all handlers

### High Risk (Complex orchestration)
- `services/downloader.service.ts` - Largest function, most logic
- `api/handlers/download.handler.ts` - High endpoint count
- `api/router.ts` - New coordination point

### Risk Mitigation
1. **Extract in phases** - Foundation first, services last
2. **Maintain backward compatibility** - Single entry point in plugin.ts
3. **Feature parity tests** - E2E tests verify all endpoints work
4. **Gradual refactoring** - Old function calls handler → handler calls service
5. **Monitoring** - Add logging at service boundaries for debugging

---

## Dependency Graph (After Refactoring)

```
vite-web-downloader-plugin.ts (entry point)
  ↓
api/router.ts
  ├→ api/handlers/download.handler.ts
  ├→ api/handlers/nextjs.handler.ts
  ├→ api/handlers/file.handler.ts
  └→ api/handlers/conversion.handler.ts
       ↓
services/*
  ├→ services/downloader.service.ts (orchestrator)
  │   ├→ services/link-fixer.service.ts
  │   ├→ utils/html-parser.ts
  │   ├→ utils/progress-broadcaster.ts
  │   └→ storage/task-storage.ts
  ├→ services/nextjs-generator.service.ts
  │   ├→ utils/file-operations.ts
  │   └→ storage/task-storage.ts
  ├→ services/nextjs-dev-server.service.ts
  ├→ services/framer-fixer.service.ts
  │   └→ utils/file-operations.ts
  └→ services/link-fixer.service.ts
       ├→ utils/url-utils.ts
       └→ utils/html-parser.ts

utils/*
  ├→ utils/file-operations.ts (foundational)
  ├→ utils/url-utils.ts (foundational)
  ├→ utils/html-parser.ts (depends on cheerio)
  └→ utils/progress-broadcaster.ts (independent)

storage/*
  ├→ storage/task-storage.ts (depends on fs/promises)
  └→ storage/resource-map.ts (depends on fs/promises)

types.ts (no dependencies - foundational)
constants.ts (no dependencies - foundational)
```

---

## Estimated Effort

| Phase | Task | Effort | Timeline |
|-------|------|--------|----------|
| 1 | Extract types, constants, utils | 2-3 days | Week 1 |
| 2 | Extract storage, small utilities | 2-3 days | Week 1-2 |
| 3 | Extract core services (link, framer, nextjs) | 4-5 days | Week 2-3 |
| 4 | Extract downloader service (highest effort) | 5-7 days | Week 3-4 |
| 5 | Refactor API handlers | 3-4 days | Week 4 |
| 6 | Testing & validation | 3-5 days | Week 5 |
| **Total** | | **19-27 days** | **~5-6 weeks** |

---

## Benefits Summary

### Code Quality
- **Testability:** 75-80% coverage possible (vs. 20%)
- **Maintainability:** Clear separation of concerns
- **Reusability:** Services usable from other modules
- **Debugging:** Isolated stack traces per module

### Developer Experience
- **IDE support:** Better autocomplete and type hints
- **Onboarding:** New devs can understand single module
- **Code review:** Smaller, focused PRs per module
- **Refactoring:** Changes isolated to specific module

### Architecture
- **Scalability:** Easy to add new endpoints/services
- **Flexibility:** Swap storage layer (file → DB)
- **Composability:** Mix and match services
- **Testability:** Mock dependencies easily

### Performance
- **Bundle size:** Tree-shaking removes unused services
- **Lazy loading:** Services loaded on demand
- **Caching:** Independent cache per service
- **Memory:** Better garbage collection with modules

---

## Conclusion

The `vite-web-downloader-plugin.ts` file is a well-functioning but monolithic 8,500-line module that combines multiple concerns. **Extracting into 15-20 focused modules would:**

1. **Reduce monolith** from 8,507 → 6,000 lines (30% reduction)
2. **Improve testability** from ~20% → 75-80% coverage possible
3. **Enable reuse** - services used across components
4. **Simplify maintenance** - changes isolated to modules
5. **Clarify architecture** - clear data flow and dependencies
6. **Support scaling** - easier to add features

**Recommended approach:** Phase-based extraction starting with types/constants, progressing to core services, finishing with API handlers. High ROI for 5-6 weeks of effort.

