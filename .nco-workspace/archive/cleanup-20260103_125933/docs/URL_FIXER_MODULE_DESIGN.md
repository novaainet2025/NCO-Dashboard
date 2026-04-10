# URL Fixer Module Design

## Overview

A comprehensive, modular architecture for fixing and normalizing URLs across JavaScript, CSS, HTML, and other file types. The system detects broken or incorrect URLs in downloaded web content and repairs them with intelligent mapping and CDN detection.

---

## Module Structure

```
src/lib/web-downloader/
├── url-fixing/
│   ├── core/
│   │   ├── url-mapper.ts          # URL mapping engine and resolution logic
│   │   ├── cdn-patterns.ts        # CDN pattern detection and mapping
│   │   └── types.ts               # Shared types and interfaces
│   ├── fixers/
│   │   ├── url-fixer-js.ts        # JavaScript URL fixing
│   │   ├── url-fixer-css.ts       # CSS URL fixing
│   │   ├── url-fixer-html.ts      # HTML URL fixing
│   │   └── index.ts               # Fixer exports
│   ├── utils/
│   │   ├── url-validation.ts      # URL validation utilities
│   │   ├── pattern-matcher.ts     # Pattern matching helpers
│   │   └── url-resolver.ts        # URL resolution strategies
│   └── index.ts                   # Main module export
```

---

## 1. Types Module (`url-fixing/core/types.ts`)

### Core Interfaces

```typescript
/**
 * URL fixing context and metadata
 */
export interface URLFixContext {
  originalUrl: string;
  baseUrl: string;
  localPath: string;
  fileType: 'html' | 'css' | 'js' | 'other';
  lineNumber?: number;
  columnNumber?: number;
  confidence: number; // 0-1 (repair confidence)
  reason: 'broken' | 'external' | 'relative' | 'cdn' | 'missing' | 'malformed';
}

/**
 * URL fixing result
 */
export interface URLFixResult {
  success: boolean;
  originalUrl: string;
  fixedUrl: string;
  mappedPath?: string; // Local path if applicable
  strategy: URLFixStrategy;
  confidence: number;
  metadata: {
    isCDN: boolean;
    cdnProvider?: string;
    isExternal: boolean;
    isRelative: boolean;
    isBroken: boolean;
    detectedAt: Date;
  };
  error?: string;
}

/**
 * URL fixing strategy
 */
export type URLFixStrategy =
  | 'path-mapping'      // Direct local path mapping
  | 'relative-resolve'  // Relative path resolution
  | 'cdn-redirect'      // CDN to local mapping
  | 'fallback-cdn'      // Keep CDN but verify
  | 'skip'              // Cannot fix, skip
  | 'external-keep';    // Keep external URL

/**
 * Batch fixing operation
 */
export interface BatchURLFixOperation {
  id: string;
  fileType: 'html' | 'css' | 'js';
  sourceFile: string;
  urls: URLFixContext[];
  results?: URLFixResult[];
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  errors: string[];
  statistics: {
    total: number;
    fixed: number;
    skipped: number;
    failed: number;
    avgConfidence: number;
  };
}

/**
 * URL pattern definition for matching
 */
export interface URLPattern {
  name: string;
  pattern: RegExp;
  extractor: (match: RegExpMatchArray) => string | null;
  attributes?: string[];
  context: 'js' | 'css' | 'html' | 'mixed';
  priority: number; // Higher priority patterns tested first
}

/**
 * CDN mapping configuration
 */
export interface CDNMapping {
  provider: string;
  patterns: RegExp[];
  localDirectory: string;
  fallbackURL?: string;
  priority: number;
  cache: boolean;
}

/**
 * URL resolution strategy result
 */
export interface ResolutionResult {
  resolved: boolean;
  newUrl: string;
  localPath?: string;
  strategy: URLFixStrategy;
  reason: string;
  attempts: number;
  resolveTime: number; // milliseconds
}
```

---

## 2. CDN Patterns Module (`url-fixing/core/cdn-patterns.ts`)

### CDN Detection and Mapping

```typescript
import type { CDNMapping } from './types';

/**
 * CDN Pattern Detector and Mapper
 * Identifies and maps common CDN URLs to local resources
 */
export class CDNPatternDetector {
  private cdnMappings: Map<string, CDNMapping> = new Map();
  private patternCache: Map<string, string> = new Map();

  constructor() {
    this.initializeDefaultMappings();
  }

  /**
   * Initialize default CDN mappings
   * Covers: Cloudflare, jsDelivr, unpkg, cdnjs, etc.
   */
  private initializeDefaultMappings(): void;

  /**
   * Register custom CDN mapping
   */
  registerCDNMapping(mapping: CDNMapping): void;

  /**
   * Detect if URL is a CDN URL
   */
  isCDNUrl(url: string): boolean;

  /**
   * Get CDN provider name
   */
  detectCDNProvider(url: string): string | null;

  /**
   * Map CDN URL to local directory
   * Example: https://cdn.jsdelivr.net/npm/react@18.0.0/dist/react.js
   *          → ./external/cdn-jsdelivr/npm/react/18.0.0/dist/react.js
   */
  mapCDNToLocal(cdnUrl: string, basePath: string): string;

  /**
   * Get fallback CDN URL if local version fails
   */
  getFallbackURL(cdnUrl: string): string | null;

  /**
   * Extract package info from CDN URL
   * Returns: { provider, package, version, file, filepath }
   */
  extractPackageInfo(cdnUrl: string): {
    provider: string;
    package: string;
    version: string;
    file: string;
    filepath: string;
  } | null;

  /**
   * Get all registered CDN patterns
   */
  getRegisteredProviders(): string[];

  /**
   * Check CDN cache status
   */
  getCacheStatus(cdnUrl: string): {
    cached: boolean;
    lastAccessed?: Date;
    localPath?: string;
  };
}

/**
 * Common CDN patterns registry
 */
export const COMMON_CDN_PATTERNS = {
  CLOUDFLARE_CDN: {
    provider: 'cloudflare',
    patterns: [
      /^https:\/\/cdnjs\.cloudflare\.com\//,
      /^https:\/\/cdn\.jsdelivr\.net\//
    ],
    // ...
  },
  NPM_CDN: {
    provider: 'npm',
    patterns: [
      /^https:\/\/unpkg\.com\//,
      /^https:\/\/cdn\.jsdelivr\.net\/npm\//
    ],
    // ...
  },
  // ... more patterns
};

/**
 * CDN URL formatter
 */
export class CDNURLFormatter {
  /**
   * Normalize CDN URL to standard format
   */
  normalize(url: string): string;

  /**
   * Extract parameters from CDN URL
   */
  extractParameters(url: string): Record<string, string>;

  /**
   * Generate local path from CDN URL
   */
  generateLocalPath(cdnUrl: string, basePath: string): string;
}
```

---

## 3. URL Mapper Module (`url-fixing/core/url-mapper.ts`)

### URL Resolution and Mapping Engine

```typescript
import type {
  URLFixContext,
  URLFixResult,
  URLFixStrategy,
  ResolutionResult
} from './types';
import { CDNPatternDetector } from './cdn-patterns';

/**
 * Main URL Mapping and Fixing Engine
 * Responsible for: mapping, resolution, strategy selection
 */
export class URLMapper {
  private baseUrl: string;
  private basePath: string;
  private cdnDetector: CDNPatternDetector;
  private resourceMap: Map<string, string>; // Original → Fixed mapping cache
  private downloadedResources: Set<string>;

  constructor(
    baseUrl: string,
    basePath: string,
    downloadedResources?: Map<string, string>
  ) {
    this.baseUrl = baseUrl;
    this.basePath = basePath;
    this.cdnDetector = new CDNPatternDetector();
    this.resourceMap = new Map();
    this.downloadedResources = new Set();
  }

  /**
   * Main method: Fix a single URL
   * Orchestrates detection, strategy selection, and resolution
   */
  fixURL(context: URLFixContext): URLFixResult;

  /**
   * Batch fix multiple URLs
   */
  fixURLBatch(contexts: URLFixContext[]): URLFixResult[];

  /**
   * Detect URL issue reason
   */
  detectURLIssue(url: string): URLFixContext['reason'];

  /**
   * Select best fixing strategy based on context
   */
  selectStrategy(
    url: string,
    reason: URLFixContext['reason']
  ): URLFixStrategy;

  /**
   * Resolve URL using selected strategy
   */
  resolveURL(
    url: string,
    strategy: URLFixStrategy
  ): ResolutionResult;

  /**
   * Map relative URL to local path
   * Example: ../styles/main.css → /downloaded/styles/main.css
   */
  mapRelativeURL(relativeUrl: string, fromPath: string): string;

  /**
   * Map absolute URL to local path
   * Example: https://example.com/api/data → ./external/example_com/api/data
   */
  mapAbsoluteURL(absoluteUrl: string): string;

  /**
   * Verify if local resource exists
   */
  verifyLocalResource(localPath: string): boolean;

  /**
   * Create fallback URL if fix fails
   */
  createFallbackURL(originalUrl: string, reason: string): string;

  /**
   * Get mapping statistics
   */
  getStatistics(): {
    totalMapped: number;
    successRate: number;
    avgConfidence: number;
    strategyDistribution: Record<URLFixStrategy, number>;
  };

  /**
   * Clear cache
   */
  clearCache(): void;
}

/**
 * URL Verification Service
 */
export class URLVerifier {
  /**
   * Check if URL is valid
   */
  isValidURL(url: string): boolean;

  /**
   * Check if URL is accessible
   */
  async isAccessible(url: string): Promise<boolean>;

  /**
   * Check if URL is external
   */
  isExternalURL(url: string, baseUrl: string): boolean;

  /**
   * Check if URL is relative
   */
  isRelativeURL(url: string): boolean;

  /**
   * Get URL type (absolute, relative, protocol-relative, data-uri, etc.)
   */
  getURLType(url: string): 'absolute' | 'relative' | 'protocol-relative' | 'data-uri' | 'invalid';

  /**
   * Normalize URL format
   */
  normalizeURL(url: string): string;

  /**
   * Detect potential issues
   */
  detectIssues(url: string): {
    issues: string[];
    severity: 'critical' | 'warning' | 'info';
  };
}

/**
 * URL Resolution Strategies
 */
export class URLResolutionStrategies {
  /**
   * Path mapping strategy: Direct local file mapping
   */
  static pathMapping(
    url: string,
    resourceMap: Map<string, string>
  ): ResolutionResult;

  /**
   * Relative resolution: Resolve relative paths
   */
  static relativeResolve(
    url: string,
    fromPath: string,
    basePath: string
  ): ResolutionResult;

  /**
   * CDN redirect: Map CDN URLs to local
   */
  static cdnRedirect(
    url: string,
    cdnDetector: CDNPatternDetector,
    basePath: string
  ): ResolutionResult;

  /**
   * Fallback CDN: Keep CDN but verify
   */
  static fallbackCDN(
    url: string,
    cdnDetector: CDNPatternDetector
  ): ResolutionResult;

  /**
   * External keep: Preserve external URL
   */
  static externalKeep(
    url: string
  ): ResolutionResult;

  /**
   * Skip: Cannot fix
   */
  static skip(
    url: string,
    reason: string
  ): ResolutionResult;
}
```

---

## 4. JavaScript Fixer Module (`url-fixing/fixers/url-fixer-js.ts`)

### JavaScript-specific URL Detection and Fixing

```typescript
import type { URLFixContext, URLFixResult, URLPattern } from '../core/types';
import { URLMapper } from '../core/url-mapper';

/**
 * JavaScript URL Fixer
 * Detects and fixes URLs in:
 * - Script src attributes
 * - Dynamic imports
 * - Fetch calls
 * - XMLHttpRequest
 * - Dynamic script loading
 * - Service worker registration
 */
export class JavaScriptURLFixer {
  private urlMapper: URLMapper;
  private patterns: URLPattern[] = [];

  constructor(urlMapper: URLMapper) {
    this.urlMapper = urlMapper;
    this.initializePatterns();
  }

  /**
   * Initialize JavaScript URL patterns
   */
  private initializePatterns(): void;

  /**
   * Detect all URLs in JavaScript code
   * Returns contexts with line/column info
   */
  detectURLs(jsCode: string, sourceFile: string): URLFixContext[];

  /**
   * Fix all URLs in JavaScript code
   */
  fixURLsInCode(jsCode: string, sourceFile: string): {
    fixed: string;
    results: URLFixResult[];
  };

  /**
   * Pattern: Script loading
   * Example: <script src="https://..."></script>
   */
  private detectScriptURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: Dynamic imports
   * Example: import("./module.js")
   */
  private detectImportURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: Fetch calls
   * Example: fetch("https://api.example.com/data")
   */
  private detectFetchURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: XMLHttpRequest
   * Example: xhr.open("GET", "https://...")
   */
  private detectXHRURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: Dynamic script creation
   * Example: new Script("https://...")
   * Example: script.src = "https://..."
   */
  private detectDynamicScriptURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: Service worker registration
   * Example: navigator.serviceWorker.register("./sw.js")
   */
  private detectServiceWorkerURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: Web worker URLs
   * Example: new Worker("./worker.js")
   */
  private detectWorkerURLs(jsCode: string): URLFixContext[];

  /**
   * Pattern: Require calls (CommonJS)
   * Example: require("./module.js")
   */
  private detectRequireURLs(jsCode: string): URLFixContext[];

  /**
   * Replace URL in JavaScript code
   */
  private replaceURL(
    code: string,
    oldUrl: string,
    newUrl: string,
    lineNumber: number,
    columnNumber: number
  ): string;

  /**
   * Validate JavaScript syntax after fixes
   */
  validateSyntax(jsCode: string): {
    valid: boolean;
    errors: string[];
  };
}

/**
 * JavaScript AST-based URL analyzer (optional, for deeper analysis)
 */
export class JSASTAnalyzer {
  /**
   * Parse JavaScript to AST and detect URLs
   * More accurate than regex, but slower
   */
  analyzeAST(jsCode: string): URLFixContext[];

  /**
   * Find all string literals that might be URLs
   */
  findStringLiterals(jsCode: string): Array<{
    value: string;
    line: number;
    column: number;
  }>;

  /**
   * Detect API endpoint URLs
   */
  detectAPIEndpoints(jsCode: string): URLFixContext[];
}
```

---

## 5. CSS Fixer Module (`url-fixing/fixers/url-fixer-css.ts`)

### CSS-specific URL Detection and Fixing

```typescript
import type { URLFixContext, URLFixResult, URLPattern } from '../core/types';
import { URLMapper } from '../core/url-mapper';

/**
 * CSS URL Fixer
 * Detects and fixes URLs in:
 * - background-image: url()
 * - @import statements
 * - @font-face src
 * - source set (image-set)
 * - Cross-origin resource sharing hints
 */
export class CSSURLFixer {
  private urlMapper: URLMapper;
  private patterns: URLPattern[] = [];

  constructor(urlMapper: URLMapper) {
    this.urlMapper = urlMapper;
    this.initializePatterns();
  }

  /**
   * Initialize CSS URL patterns
   */
  private initializePatterns(): void;

  /**
   * Detect all URLs in CSS code
   */
  detectURLs(cssCode: string, sourceFile: string): URLFixContext[];

  /**
   * Fix all URLs in CSS code
   */
  fixURLsInCode(cssCode: string, sourceFile: string): {
    fixed: string;
    results: URLFixResult[];
  };

  /**
   * Pattern: Background images
   * Example: background-image: url("https://...")
   * Example: background: url('data:image/png;base64,...')
   */
  private detectBackgroundURLs(cssCode: string): URLFixContext[];

  /**
   * Pattern: @import statements
   * Example: @import url("style.css");
   * Example: @import "style.css";
   */
  private detectImportURLs(cssCode: string): URLFixContext[];

  /**
   * Pattern: @font-face src
   * Example: src: url("font.woff2") format("woff2")
   */
  private detectFontURLs(cssCode: string): URLFixContext[];

  /**
   * Pattern: Image-set (responsive images)
   * Example: image-set(url("small.jpg") 1x, url("large.jpg") 2x)
   */
  private detectImageSetURLs(cssCode: string): URLFixContext[];

  /**
   * Pattern: Cursor URLs
   * Example: cursor: url("cursor.cur"), auto
   */
  private detectCursorURLs(cssCode: string): URLFixContext[];

  /**
   * Pattern: Mask/clip-path URLs
   * Example: mask: url("#mask-id")
   * Example: clip-path: url("clip.svg#clip")
   */
  private detectMaskClipURLs(cssCode: string): URLFixContext[];

  /**
   * Pattern: Conditional URLs (@supports, @media)
   * Example: @supports (backdrop-filter: blur(1px)) { ... url(...) ... }
   */
  private detectConditionalURLs(cssCode: string): URLFixContext[];

  /**
   * Replace URL in CSS code
   */
  private replaceURL(
    code: string,
    oldUrl: string,
    newUrl: string,
    lineNumber: number,
    columnNumber: number
  ): string;

  /**
   * Preserve URL format during replacement
   * Example: url() vs url('')
   */
  private preserveURLFormat(
    oldFormat: string,
    newUrl: string
  ): string;

  /**
   * Validate CSS syntax after fixes
   */
  validateSyntax(cssCode: string): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  };

  /**
   * Handle data URIs (base64 encoded images)
   */
  private handleDataURI(dataUri: string): URLFixContext;
}

/**
 * CSS Parser for deeper analysis
 */
export class CSSParser {
  /**
   * Parse CSS to AST
   */
  parseCSS(cssCode: string): any; // PostCSS AST or similar

  /**
   * Extract all URLs from parsed CSS
   */
  extractURLsFromAST(ast: any): URLFixContext[];

  /**
   * Find unused CSS rules
   */
  findUnusedRules(cssCode: string): string[];

  /**
   * Analyze media query URLs
   */
  analyzeMediaQueryURLs(cssCode: string): URLFixContext[];
}
```

---

## 6. HTML Fixer Module (`url-fixing/fixers/url-fixer-html.ts`)

### HTML-specific URL Detection and Fixing

```typescript
import type { URLFixContext, URLFixResult, URLPattern } from '../core/types';
import { URLMapper } from '../core/url-mapper';

/**
 * HTML URL Fixer
 * Detects and fixes URLs in:
 * - href attributes (links, stylesheets)
 * - src attributes (images, scripts, iframes)
 * - data attributes
 * - action attributes (forms)
 * - Inline style URLs
 * - Meta tags
 * - SVG references
 */
export class HTMLURLFixer {
  private urlMapper: URLMapper;
  private patterns: URLPattern[] = [];
  private parser: HTMLParser;

  constructor(urlMapper: URLMapper) {
    this.urlMapper = urlMapper;
    this.parser = new HTMLParser();
    this.initializePatterns();
  }

  /**
   * Initialize HTML URL patterns
   */
  private initializePatterns(): void;

  /**
   * Detect all URLs in HTML
   */
  detectURLs(htmlContent: string, sourceFile: string): URLFixContext[];

  /**
   * Fix all URLs in HTML
   */
  fixURLsInCode(htmlContent: string, sourceFile: string): {
    fixed: string;
    results: URLFixResult[];
  };

  /**
   * Pattern: href attributes
   * Example: <a href="https://...">, <link href="...">, <area href="...">
   */
  private detectHrefURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: src attributes
   * Example: <img src="...">, <script src="...">, <iframe src="...">
   * Example: <source src="...">, <video src="...">, <audio src="...">
   */
  private detectSrcURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: data attributes
   * Example: <div data-image="https://...">
   * Example: <img data-src="https://..."> (lazy loading)
   */
  private detectDataAttributeURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: Form action
   * Example: <form action="https://...">
   */
  private detectFormActionURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: Inline styles
   * Example: <div style="background-image: url(...)">
   */
  private detectInlineStyleURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: Meta tags
   * Example: <meta property="og:image" content="https://...">
   */
  private detectMetaTagURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: SVG references
   * Example: <use xlink:href="path/to/sprite.svg#icon">
   * Example: <image href="...">
   */
  private detectSVGURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: Picture element sources
   * Example: <picture><source srcset="..."></picture>
   */
  private detectPictureSourceURLs(htmlContent: string): URLFixContext[];

  /**
   * Pattern: Manifest and other resources
   * Example: <link rel="manifest" href="...">,
   * Example: <link rel="icon" href="...">
   */
  private detectResourceLinkURLs(htmlContent: string): URLFixContext[];

  /**
   * Replace URL in HTML
   */
  private replaceURL(
    html: string,
    oldUrl: string,
    newUrl: string,
    lineNumber: number,
    attribute: string
  ): string;

  /**
   * Validate HTML structure after fixes
   */
  validateStructure(htmlContent: string): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  };

  /**
   * Extract HTML attributes containing URLs
   */
  private extractURLAttributes(htmlContent: string): Map<string, string[]>;
}

/**
 * HTML Parser wrapper (for cheerio/jsdom abstraction)
 */
export class HTMLParser {
  /**
   * Parse HTML
   */
  parse(htmlContent: string): Document | CheerioAPI;

  /**
   * Find elements by selector
   */
  find(selector: string): Element[];

  /**
   * Get attribute value
   */
  getAttribute(element: Element, attr: string): string | null;

  /**
   * Set attribute value
   */
  setAttribute(element: Element, attr: string, value: string): void;

  /**
   * Serialize back to HTML
   */
  serialize(): string;

  /**
   * Detect charset from HTML
   */
  detectCharset(htmlContent: string): string;
}
```

---

## 7. Module Exports and Integration (`url-fixing/index.ts`)

```typescript
/**
 * URL Fixing Module
 * Main entry point for all URL fixing functionality
 */

// Core types and interfaces
export * from './core/types';

// Core utilities
export { CDNPatternDetector, COMMON_CDN_PATTERNS } from './core/cdn-patterns';
export { URLMapper, URLVerifier, URLResolutionStrategies } from './core/url-mapper';

// Fixers
export { JavaScriptURLFixer, JSASTAnalyzer } from './fixers/url-fixer-js';
export { CSSURLFixer, CSSParser } from './fixers/url-fixer-css';
export { HTMLURLFixer, HTMLParser } from './fixers/url-fixer-html';

// Factory function
export { createURLFixerPipeline } from './pipeline';

/**
 * Create a complete URL fixing pipeline
 */
export function createURLFixerPipeline(
  baseUrl: string,
  basePath: string,
  downloadedResources?: Map<string, string>
) {
  const mapper = new URLMapper(baseUrl, basePath, downloadedResources);

  return {
    js: new JavaScriptURLFixer(mapper),
    css: new CSSURLFixer(mapper),
    html: new HTMLURLFixer(mapper),
    mapper,
  };
}
```

---

## Module Interfaces and Integration Points

### High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│  URL Fixer Pipeline Entry                                   │
│  Input: Downloaded HTML/CSS/JS files                        │
└──────────────────────────┬──────────────────────────────────┘
                           │
                    ┌──────▼──────┐
                    │ URL Mapper  │ (Core logic)
                    │ & Detection │
                    └──────┬──────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
   ┌────▼───┐         ┌────▼───┐        ┌────▼───┐
   │   JS   │         │  CSS   │        │  HTML  │
   │ Fixer  │         │ Fixer  │        │ Fixer  │
   └────┬───┘         └────┬───┘        └────┬───┘
        │                  │                  │
        │      ┌───────────┼──────────────┐  │
        │      │                          │  │
        └──────┼──────────────────────────┼──┘
               │                          │
        ┌──────▼──────────────────────────▼──┐
        │ CDN Pattern Detector               │
        │ Handles CDN URL mapping            │
        └──────┬─────────────────────────────┘
               │
        ┌──────▼──────────────────────────────┐
        │ URL Verification & Resolution      │
        │ Final validation and substitution  │
        └──────┬─────────────────────────────┘
               │
        ┌──────▼──────────────────────────────┐
        │ Output: Fixed files with corrected  │
        │ URLs (local paths or valid CDNs)   │
        └───────────────────────────────────┘
```

### Dependency Graph

```
url-fixer-js.ts
  ├─ depends on: URLMapper
  └─ depends on: types.ts

url-fixer-css.ts
  ├─ depends on: URLMapper
  └─ depends on: types.ts

url-fixer-html.ts
  ├─ depends on: URLMapper
  ├─ depends on: types.ts
  └─ depends on: HTMLParser

URLMapper
  ├─ depends on: types.ts
  ├─ depends on: CDNPatternDetector
  ├─ depends on: URLVerifier
  └─ depends on: URLResolutionStrategies

CDNPatternDetector
  └─ depends on: types.ts

index.ts
  ├─ exports all of the above
  └─ provides createURLFixerPipeline factory
```

---

## Implementation Strategy

### Phase 1: Core Foundation
1. Create `types.ts` with all interfaces
2. Implement `cdn-patterns.ts` with CDN detection
3. Implement `url-mapper.ts` with resolution logic

### Phase 2: Fixers
1. Implement `url-fixer-html.ts` (most common)
2. Implement `url-fixer-css.ts`
3. Implement `url-fixer-js.ts`

### Phase 3: Integration
1. Create main `index.ts` export
2. Create pipeline factory
3. Add to web downloader workflow
4. Write comprehensive tests

### Phase 4: Optimization
1. Add AST-based analyzers (optional)
2. Add caching strategies
3. Performance profiling
4. Batch processing optimization

---

## Usage Examples

### Basic Usage

```typescript
import { createURLFixerPipeline } from '@/lib/web-downloader/url-fixing';

const fixer = createURLFixerPipeline(
  'https://example.com',
  './downloads/example'
);

// Fix HTML
const htmlResult = fixer.html.fixURLsInCode(htmlContent, 'index.html');
console.log(htmlResult.fixed); // Fixed HTML
console.log(htmlResult.results); // Array of fix results

// Fix CSS
const cssResult = fixer.css.fixURLsInCode(cssContent, 'style.css');

// Fix JavaScript
const jsResult = fixer.js.fixURLsInCode(jsContent, 'app.js');
```

### Advanced Usage with Custom CDN

```typescript
const fixer = createURLFixerPipeline(
  'https://example.com',
  './downloads/example'
);

// Register custom CDN
fixer.mapper.cdnDetector.registerCDNMapping({
  provider: 'custom-cdn',
  patterns: [/^https:\/\/cdn\.custom\.com\//],
  localDirectory: './external/custom-cdn',
  priority: 10,
  cache: true,
});

// Fix with custom strategy
const result = fixer.mapper.fixURL({
  originalUrl: 'https://cdn.custom.com/lib.js',
  baseUrl: 'https://example.com',
  localPath: './index.html',
  fileType: 'js',
  confidence: 0,
  reason: 'cdn',
});
```

### Batch Processing

```typescript
const urls = [
  { originalUrl: '...', baseUrl: '...', ... },
  { originalUrl: '...', baseUrl: '...', ... },
  // ...
];

const results = fixer.mapper.fixURLBatch(urls);
console.log(results.filter(r => r.success).length); // Success count
```

---

## Error Handling and Fallback Strategy

- **Broken Links**: Keep original URL with warning
- **Missing CDN**: Fall back to online CDN
- **Invalid Paths**: Skip and log error
- **Syntax Errors**: Validate output, preserve original on failure

---

## Testing Strategy

- Unit tests for each fixer
- Integration tests for pipeline
- Fixture tests with real HTML/CSS/JS files
- Performance benchmarks
- CDN pattern regression tests

