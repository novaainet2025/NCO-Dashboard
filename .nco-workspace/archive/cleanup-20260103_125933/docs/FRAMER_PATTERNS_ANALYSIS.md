# Framer-Specific Patterns: Analysis & Handling Proposals

## Overview

This document identifies three critical Framer-specific patterns that require special handling when downloading, parsing, and rendering Framer websites. Each pattern includes problem analysis, existing solutions, and proposed code implementations.

---

## Pattern 1: framerusercontent.com URLs

### Problem Analysis

**Pattern Characteristics:**
- Framer hosts all assets (images, fonts, scripts) on `framerusercontent.com` CDN
- URLs include query parameters for image optimization: `?scale-down-to=2048&width=2880&height=1770`
- URLs require CORS-aware fetching and need special handling for local serving

**Real-World Examples from Downloaded Data:**
```
https://framerusercontent.com/images/6AfF1TCZ0fgDvIyRPSrmwJXP9Hc.png?scale-down-to=2048&width=2880&height=1770
https://framerusercontent.com/sites/4yyc1546MPOg38YZMYgSMt/framer.Dh_pqXod.mjs
https://framerusercontent.com/assets/5vvr9Vy74if2I6bQbJvbw7SY1pQ.woff2 (fonts)
```

**Current Implementation Status:**
- Resource map in `.nco-workspace/resource-map.json` tracks all framerusercontent.com URLs
- Downloaded files are stored locally with API paths for serving
- Issue: HTML/CSS may still reference original framerusercontent.com URLs

### Solution: URL Rewriting System

#### 1. URL Detection & Classification Utility

**File:** `src/lib/framer/url-mapper.ts`

```typescript
/**
 * Framer URL Detection and Classification
 * Identifies and categorizes framerusercontent.com URLs for rewriting
 */

export interface FramerAsset {
  originalUrl: string;
  type: 'image' | 'font' | 'script' | 'stylesheet' | 'other';
  cdnType: 'image-cdn' | 'asset-cdn' | 'script-cdn';
  queryParams: Record<string, string>;
  assetId: string;
  filename: string;
}

export interface URLMappingContext {
  taskId: string;
  baseDownloadPath: string;
  apiBasePath: string;
  resourceMap: Record<string, string>; // originalUrl -> localPath
}

export class FramerURLMapper {
  private static readonly CDN_PATTERNS = {
    imageCDN: /https:\/\/framerusercontent\.com\/images\/([^/?]+)(\?.*)?$/,
    assetCDN: /https:\/\/framerusercontent\.com\/assets\/([^/?]+)(\?.*)?$/,
    sitesCDN: /https:\/\/framerusercontent\.com\/sites\/([^/?]+)\/([^/?]+)(\?.*)?$/,
  };

  /**
   * Detect if URL is a framerusercontent.com resource
   */
  static isFramerURL(url: string): boolean {
    return url.includes('framerusercontent.com');
  }

  /**
   * Parse framerusercontent.com URL into components
   */
  static parseFramerURL(url: string): FramerAsset | null {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;

    let type: 'image' | 'font' | 'script' | 'stylesheet' | 'other' = 'other';
    let cdnType: 'image-cdn' | 'asset-cdn' | 'script-cdn' = 'asset-cdn';

    // Determine asset type from extension or path
    if (pathname.includes('/images/')) {
      type = 'image';
      cdnType = 'image-cdn';
    } else if (pathname.endsWith('.woff') || pathname.endsWith('.woff2')) {
      type = 'font';
      cdnType = 'asset-cdn';
    } else if (pathname.endsWith('.mjs') || pathname.endsWith('.js')) {
      type = 'script';
      cdnType = 'script-cdn';
    } else if (pathname.endsWith('.css')) {
      type = 'stylesheet';
      cdnType = 'asset-cdn';
    }

    // Extract asset ID (filename without extension)
    const filename = pathname.split('/').pop() || '';
    const assetId = filename.split('.')[0];

    // Extract query parameters
    const queryParams: Record<string, string> = {};
    urlObj.searchParams.forEach((value, key) => {
      queryParams[key] = value;
    });

    return {
      originalUrl: url,
      type,
      cdnType,
      queryParams,
      assetId,
      filename,
    };
  }

  /**
   * Generate local filename preserving query parameter information
   * Useful for caching different versions of same image
   */
  static generateLocalFilename(asset: FramerAsset, includeQueryParams: boolean = true): string {
    if (!includeQueryParams || Object.keys(asset.queryParams).length === 0) {
      return asset.filename;
    }

    // Convert query params to filename suffix
    const paramStr = Object.entries(asset.queryParams)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => `${k}=${v}`)
      .join('_');

    const baseName = asset.filename.split('.')[0];
    const ext = asset.filename.split('.').pop();
    return `${baseName}_${paramStr}.${ext}`;
  }

  /**
   * Create mapping context from resource-map.json data
   */
  static createMappingContext(
    taskId: string,
    resourceMapData: Array<{
      originalUrl: string;
      localPath: string;
      apiPath: string;
      relativePath: string;
    }>
  ): URLMappingContext {
    const resourceMap: Record<string, string> = {};

    resourceMapData.forEach(resource => {
      resourceMap[resource.originalUrl] = resource.apiPath;
    });

    return {
      taskId,
      baseDownloadPath: `/downloads/${taskId}`,
      apiBasePath: `/api/downloader/file`,
      resourceMap,
    };
  }
}
```

#### 2. HTML/CSS Rewriter

**File:** `src/lib/framer/content-rewriter.ts`

```typescript
/**
 * Framer Content Rewriter
 * Rewrites framerusercontent.com URLs in HTML and CSS to local paths
 */

import { FramerURLMapper, URLMappingContext, FramerAsset } from './url-mapper';

export class FramerContentRewriter {
  /**
   * Rewrite HTML content: replace all framerusercontent.com URLs with local paths
   */
  static rewriteHTML(html: string, context: URLMappingContext): string {
    let rewritten = html;

    // 1. Replace in src attributes
    rewritten = rewritten.replace(
      /src=["']([^"']*framerusercontent\.com[^"']*?)["']/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? `src="${localPath}"` : match;
      }
    );

    // 2. Replace in href attributes (fonts, stylesheets)
    rewritten = rewritten.replace(
      /href=["']([^"']*framerusercontent\.com[^"']*?)["']/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? `href="${localPath}"` : match;
      }
    );

    // 3. Replace in data attributes (background images, etc)
    rewritten = rewritten.replace(
      /data-[a-z-]*=["']([^"']*framerusercontent\.com[^"']*?)["']/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? match.replace(url, localPath) : match;
      }
    );

    // 4. Replace in inline style URLs
    rewritten = rewritten.replace(
      /style=["']([^"']*?url\(([^)]*framerusercontent\.com[^)]*)\)[^"']*?)["']/g,
      (match, styleContent, urlPart) => {
        const urlMatch = urlPart.match(/['"]?([^'"()]+)['"]?/);
        if (urlMatch) {
          const url = urlMatch[1];
          const localPath = context.resourceMap[url];
          if (localPath) {
            const newStyle = styleContent.replace(url, localPath);
            return `style="${newStyle}"`;
          }
        }
        return match;
      }
    );

    // 5. Replace in script content (if inline scripts reference URLs)
    rewritten = rewritten.replace(
      /"(https:\/\/framerusercontent\.com[^"]*?)"/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? `"${localPath}"` : match;
      }
    );

    return rewritten;
  }

  /**
   * Rewrite CSS content: replace all framerusercontent.com URLs
   */
  static rewriteCSS(css: string, context: URLMappingContext): string {
    let rewritten = css;

    // 1. Replace in url() functions
    rewritten = rewritten.replace(
      /url\(['"]?([^'"()]*framerusercontent\.com[^'"()]*?)['"]?\)/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? `url('${localPath}')` : match;
      }
    );

    // 2. Replace @font-face src declarations
    rewritten = rewritten.replace(
      /src:\s*url\(['"]?([^'"()]*framerusercontent\.com[^'"()]*?)['"]?\)/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? `src: url('${localPath}')` : match;
      }
    );

    // 3. Replace in content properties (less common but possible)
    rewritten = rewritten.replace(
      /content:\s*["']([^"']*framerusercontent\.com[^"']*?)["']/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        return localPath ? `content: "${localPath}"` : match;
      }
    );

    return rewritten;
  }

  /**
   * Rewrite JavaScript content: replace framerusercontent.com URLs
   * BE CAREFUL: only rewrite string literals, not code logic
   */
  static rewriteJavaScript(js: string, context: URLMappingContext): string {
    let rewritten = js;

    // Only replace in string literals, using careful regex
    rewritten = rewritten.replace(
      /["'`](https:\/\/framerusercontent\.com[^"'`]*?)["'`]/g,
      (match, url) => {
        const localPath = context.resourceMap[url];
        const quote = match[0];
        return localPath ? `${quote}${localPath}${quote}` : match;
      }
    );

    return rewritten;
  }
}
```

#### 3. Integration into Web Downloader

**File:** `src/lib/web-downloader/html-processor.ts` (enhancement)

```typescript
/**
 * Enhanced HTML processor with Framer-aware URL rewriting
 */

import { FramerContentRewriter } from '@/lib/framer/content-rewriter';
import type { URLMappingContext } from '@/lib/framer/url-mapper';

export class FramerAwareHTMLProcessor {
  /**
   * Process downloaded HTML file with Framer URL rewrites
   */
  static async processFramerHTML(
    htmlPath: string,
    resourceMap: any[],
    taskId: string
  ): Promise<string> {
    try {
      // Read original HTML
      const html = await fetch(htmlPath).then(r => r.text());

      // Create mapping context
      const context = FramerURLMapper.createMappingContext(taskId, resourceMap);

      // Rewrite URLs
      const rewritten = FramerContentRewriter.rewriteHTML(html, context);

      // Additionally inject Framer compatibility fix if needed
      const enhanced = this.injectFramerCompatibility(rewritten);

      return enhanced;
    } catch (error) {
      console.error('[Framer] Failed to process HTML:', error);
      return html; // Return original on error
    }
  }

  /**
   * Inject Framer compatibility fixes into HTML
   */
  private static injectFramerCompatibility(html: string): string {
    const compatScript = `
      <script>
        // Framer Runtime Compatibility
        window.__FRAMER__ = window.__FRAMER__ || {};
        window.__FRAMER__.isReady = true;
        window.__FRAMER_MOTION_LOADED__ = true;
      </script>
    `;

    // Inject before closing body tag
    if (html.includes('</body>')) {
      return html.replace('</body>', compatScript + '</body>');
    }

    return html + compatScript;
  }
}
```

---

## Pattern 2: Framer Runtime Bootstrap

### Problem Analysis

**Bootstrap Sequence Issues:**
1. **Module Loading Order**: Framer runtime depends on rolldown runtime → shared-lib → specific modules
2. **Hydration Mismatch**: Server-rendered HTML may not match hydrated state if bootstrap fails
3. **Module Globals**: Framer creates global objects (`window.__FRAMER__`, `__FRAMER_MOTION_LOADED__`)
4. **Script Timing**: Scripts must load in specific order for runtime initialization

**Critical Bootstrap Files:**
```
rolldown-runtime.dFVBbJGt.mjs     (Runtime foundation)
react.uA8Nu3kE.mjs                (React dependency)
shared-lib.DPyharPh.mjs           (Framer shared utilities)
motion.DfD5FNlq.mjs               (Framer Motion)
framer.Dh_pqXod.mjs               (Main Framer runtime)
script_main.CvZ2V4VJ.mjs          (App-specific code)
```

**Current Issue:**
The existing `nco-framer-fix.js` provides CSS animations but doesn't properly bootstrap Framer's JavaScript runtime.

### Solution: Framer Runtime Initializer

#### 1. Bootstrap Loader with Dependency Management

**File:** `src/lib/framer/bootstrap-loader.ts`

```typescript
/**
 * Framer Runtime Bootstrap Loader
 * Manages module loading order and runtime initialization
 */

export interface FramerBootstrapConfig {
  baseUrl: string;
  modules: string[];
  timeout: number;
  onProgress?: (phase: string, progress: number) => void;
  onError?: (error: Error) => void;
}

export class FramerBootstrapLoader {
  private static loadedModules = new Set<string>();
  private static bootstrapPromise: Promise<boolean> | null = null;

  /**
   * Get required bootstrap order for Framer modules
   */
  private static readonly BOOTSTRAP_ORDER = [
    // 1. Runtime foundation
    { id: 'rolldown-runtime', pattern: /rolldown-runtime/ },
    // 2. React (required for components)
    { id: 'react', pattern: /^react\..*\.mjs$/ },
    // 3. Shared Framer utilities
    { id: 'shared-lib', pattern: /shared-lib/ },
    // 4. Motion library
    { id: 'motion', pattern: /motion\..*\.mjs$/ },
    // 5. Main Framer runtime
    { id: 'framer', pattern: /^framer\..*\.mjs$/ },
  ];

  /**
   * Initialize Framer runtime with proper bootstrap sequence
   */
  static async initialize(config: FramerBootstrapConfig): Promise<boolean> {
    // Prevent multiple concurrent initializations
    if (this.bootstrapPromise) {
      return this.bootstrapPromise;
    }

    this.bootstrapPromise = this.performBootstrap(config);
    return this.bootstrapPromise;
  }

  /**
   * Execute bootstrap sequence
   */
  private static async performBootstrap(config: FramerBootstrapConfig): Promise<boolean> {
    try {
      // Phase 1: Setup Framer globals
      this.setupGlobals();
      config.onProgress?.('setup-globals', 0.1);

      // Phase 2: Load modules in order
      for (const moduleSpec of this.BOOTSTRAP_ORDER) {
        const module = config.modules.find(m => moduleSpec.pattern.test(m));
        if (module) {
          await this.loadModule(config.baseUrl, module, moduleSpec.id);
          config.onProgress?.(
            `load-${moduleSpec.id}`,
            (this.BOOTSTRAP_ORDER.indexOf(moduleSpec) + 1) / this.BOOTSTRAP_ORDER.length * 0.8 + 0.1
          );
        }
      }

      // Phase 3: Initialize Framer runtime
      await this.initializeRuntime();
      config.onProgress?.('initialize-runtime', 0.95);

      // Phase 4: Verify initialization
      const isReady = this.verifyBootstrap();
      config.onProgress?.('verify', isReady ? 1.0 : 0.5);

      if (!isReady) {
        throw new Error('Framer bootstrap verification failed');
      }

      return true;
    } catch (error) {
      config.onError?.(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  /**
   * Setup required Framer global objects
   */
  private static setupGlobals(): void {
    // Framer runtime object
    (window as any).__FRAMER__ = (window as any).__FRAMER__ || {
      isReady: false,
      modules: {},
      events: {},
    };

    // Motion loaded flag
    (window as any).__FRAMER_MOTION_LOADED__ = true;

    // Framer canvas/design system
    (window as any).__FRAMER_CANVAS__ = (window as any).__FRAMER_CANVAS__ || {
      components: new Map(),
      variants: new Map(),
    };

    // Runtime error handler
    const originalError = console.error;
    console.error = function(...args: any[]) {
      if (!String(args[0]).includes('Framer')) {
        originalError.apply(console, args);
      }
    };
  }

  /**
   * Load a single module with error handling
   */
  private static async loadModule(
    baseUrl: string,
    modulePath: string,
    moduleId: string
  ): Promise<void> {
    if (this.loadedModules.has(moduleId)) {
      return; // Already loaded
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = `${baseUrl}/${modulePath}`;
      script.async = true;

      const timeout = setTimeout(() => {
        reject(new Error(`Framer module ${moduleId} failed to load within timeout`));
      }, 10000); // 10s timeout per module

      script.onload = () => {
        clearTimeout(timeout);
        this.loadedModules.add(moduleId);
        (window as any).__FRAMER__.modules[moduleId] = true;
        resolve();
      };

      script.onerror = () => {
        clearTimeout(timeout);
        reject(new Error(`Failed to load Framer module: ${modulePath}`));
      };

      document.head.appendChild(script);
    });
  }

  /**
   * Initialize Framer runtime after modules are loaded
   */
  private static async initializeRuntime(): Promise<void> {
    return new Promise((resolve) => {
      // Wait for Framer to signal readiness
      const checkReady = () => {
        if ((window as any).__FRAMER__?.isReady) {
          resolve();
        } else {
          setTimeout(checkReady, 100);
        }
      };

      // Signal Framer that we're ready
      (window as any).__FRAMER__.isReady = true;

      checkReady();

      // Fallback: resolve after 5 seconds
      setTimeout(resolve, 5000);
    });
  }

  /**
   * Verify Framer runtime is properly initialized
   */
  private static verifyBootstrap(): boolean {
    const framer = (window as any).__FRAMER__;
    const motionLoaded = (window as any).__FRAMER_MOTION_LOADED__;
    const reactLoaded = (window as any).React !== undefined;

    return !!(framer && framer.isReady && motionLoaded && reactLoaded);
  }

  /**
   * Reset bootstrap state (for development)
   */
  static reset(): void {
    this.loadedModules.clear();
    this.bootstrapPromise = null;
    delete (window as any).__FRAMER__;
    delete (window as any).__FRAMER_MOTION_LOADED__;
  }
}
```

#### 2. Framer Component Hydration Handler

**File:** `src/lib/framer/hydration-handler.ts`

```typescript
/**
 * Framer Hydration Handler
 * Manages server-rendered HTML hydration with Framer components
 */

export class FramerHydrationHandler {
  /**
   * Prepare DOM for Framer hydration
   */
  static prepareDOMForHydration(): void {
    // Ensure all Framer-rendered elements are in correct initial state
    document.querySelectorAll('[data-framer-id]').forEach(el => {
      // Remove display: none that may have been applied by SSR
      if (el.getAttribute('style')?.includes('display: none')) {
        el.removeAttribute('style');
      }

      // Reset transform/opacity that might cause flash of unstyled content
      (el as HTMLElement).style.opacity = '1';
      (el as HTMLElement).style.transform = 'none';
    });

    // Enable smooth transitions after hydration
    document.documentElement.style.scrollBehavior = 'smooth';
  }

  /**
   * Monitor hydration completion
   */
  static onHydrationComplete(callback: () => void): void {
    if ((window as any).__FRAMER__?.hydrationComplete) {
      callback();
      return;
    }

    const observer = new MutationObserver((mutations) => {
      // Check if critical Framer elements are now interactive
      const criticalElements = document.querySelectorAll('[data-framer-interactive]');
      if (criticalElements.length > 0) {
        const allInteractive = Array.from(criticalElements).every(
          el => getComputedStyle(el).pointerEvents !== 'none'
        );
        if (allInteractive) {
          observer.disconnect();
          callback();
        }
      }
    });

    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ['style', 'class'],
    });

    // Timeout after 5s
    setTimeout(() => {
      observer.disconnect();
      callback();
    }, 5000);
  }

  /**
   * Handle Framer hydration errors gracefully
   */
  static setupErrorBoundary(): void {
    (window as any).FramerErrorHandler = {
      handleError: (error: Error) => {
        console.warn('[Framer] Hydration error:', error);
        // Don't throw - allow partial rendering
        this.fallbackToStaticRender();
      },
    };

    window.addEventListener('error', (event) => {
      if (event.message.includes('Framer') || event.message.includes('hydration')) {
        console.warn('[Framer] Caught error:', event.message);
        event.preventDefault();
      }
    });
  }

  /**
   * Fallback to static rendering if hydration fails
   */
  private static fallbackToStaticRender(): void {
    // Ensure all elements are visible
    document.querySelectorAll('*').forEach(el => {
      const style = (el as HTMLElement).style;
      if (style.opacity === '0') {
        style.opacity = '1';
      }
      if (style.display === 'none') {
        style.display = '';
      }
    });

    // Mark as degraded mode
    document.documentElement.setAttribute('data-framer-mode', 'static');
  }
}
```

#### 3. Integration into Preview Editor

**File:** `src/components/web-downloader/PreviewEditor.tsx` (enhancement)

```typescript
// Add to PreviewEditor component

import { FramerBootstrapLoader } from '@/lib/framer/bootstrap-loader';
import { FramerHydrationHandler } from '@/lib/framer/hydration-handler';

// In the useEffect that loads iframe content:
useEffect(() => {
  if (!iframeRef.current || !selectedFile) return;

  const loadFramerContent = async () => {
    try {
      setIframeLoaded(false);

      // Get the HTML file
      const response = await fetch(`/api/downloader/file?path=${selectedFile}`);
      const html = await response.text();

      // Write to iframe
      const iframeDoc = iframeRef.current!.contentDocument!;
      iframeDoc.open();
      iframeDoc.write(html);

      // Wait for DOM to be ready
      await new Promise(resolve => setTimeout(resolve, 100));

      // Prepare Framer DOM
      FramerHydrationHandler.prepareDOMForHydration();
      FramerHydrationHandler.setupErrorBoundary();

      // Find Framer modules in the HTML
      const scripts = Array.from(iframeDoc.querySelectorAll('script[type="module"]'))
        .map(s => s.src)
        .filter(src => src && src.includes('framer'));

      // Bootstrap Framer runtime
      const baseUrl = `/api/downloader/file?path=${taskId}`;
      const bootloaded = await FramerBootstrapLoader.initialize({
        baseUrl,
        modules: scripts,
        timeout: 10000,
        onProgress: (phase, progress) => {
          console.log(`[Framer] Bootstrap: ${phase} (${Math.round(progress * 100)}%)`);
        },
        onError: (error) => {
          console.error('[Framer] Bootstrap failed:', error);
          setNotification({
            type: 'error',
            message: `Framer initialization failed: ${error.message}`,
          });
        },
      });

      // Monitor hydration
      FramerHydrationHandler.onHydrationComplete(() => {
        setIframeLoaded(true);
      });

      iframeDoc.close();
    } catch (error) {
      console.error('[Preview] Failed to load content:', error);
      setNotification({
        type: 'error',
        message: 'Failed to load preview',
      });
    }
  };

  loadFramerContent();
}, [selectedFile, taskId]);
```

---

## Pattern 3: Framer Motion Animations

### Problem Analysis

**Animation Complexity:**
1. **CSS Keyframes vs JS Animations**: Framer Motion uses JavaScript to control animations
2. **Component State Tracking**: Animations depend on component state/props
3. **Gesture Animations**: Hover, click, scroll animations require event listeners
4. **Animation Variants**: Reusable animation configurations

**Current Issue:**
The existing `nco-framer-fix.js` provides static CSS animations but doesn't handle:
- Dynamic state-based animations
- Gesture-driven animations
- Animation composition/variants

### Solution: Motion Animation Handler

#### 1. Animation Detector & Extractor

**File:** `src/lib/framer/animation-detector.ts`

```typescript
/**
 * Framer Motion Animation Detector
 * Extracts and catalogs animation definitions from Framer components
 */

export interface AnimationDefinition {
  id: string;
  selector: string;
  type: 'keyframe' | 'transition' | 'variant' | 'gesture';
  css?: string;
  keyframes?: string;
  duration: number;
  delay: number;
  easing: string;
  trigger: 'entrance' | 'scroll' | 'hover' | 'click' | 'viewport';
  metadata?: Record<string, any>;
}

export class FramerAnimationDetector {
  /**
   * Scan DOM for Framer animation definitions
   */
  static extractAnimations(doc: Document): AnimationDefinition[] {
    const animations: AnimationDefinition[] = [];
    let idCounter = 0;

    // 1. Find CSS animations defined in stylesheets
    Array.from(doc.styleSheets).forEach((sheet, sheetIndex) => {
      try {
        Array.from(sheet.cssRules).forEach((rule) => {
          if (rule instanceof CSSKeyframesRule) {
            animations.push({
              id: `keyframe-${idCounter++}`,
              selector: rule.name,
              type: 'keyframe',
              keyframes: rule.cssText,
              duration: this.extractDuration(rule),
              delay: 0,
              easing: 'ease',
              trigger: 'entrance',
            });
          }
        });
      } catch (e) {
        // Cross-origin stylesheets may throw
        console.warn('[Framer] Cannot access stylesheet:', e);
      }
    });

    // 2. Find elements with animation inline styles
    doc.querySelectorAll('[style*="animation"]').forEach((el) => {
      const style = el.getAttribute('style') || '';
      const animMatch = style.match(/animation:\s*([^;]+)/);
      if (animMatch) {
        const animValue = animMatch[1];
        const [name, duration, timing] = animValue.split(/\s+/);

        animations.push({
          id: `animation-${idCounter++}`,
          selector: (el as HTMLElement).className || el.tagName,
          type: 'transition',
          duration: this.parseDuration(duration),
          delay: 0,
          easing: timing || 'ease',
          trigger: 'entrance',
          metadata: {
            element: el.tagName,
            className: (el as HTMLElement).className,
          },
        });
      }
    });

    // 3. Find Framer-specific animation data attributes
    doc.querySelectorAll('[data-framer-animation]').forEach((el) => {
      const animData = el.getAttribute('data-framer-animation');
      if (animData) {
        try {
          const config = JSON.parse(animData);
          animations.push({
            id: `framer-${idCounter++}`,
            selector: (el as HTMLElement).className || el.tagName,
            type: 'variant',
            duration: config.duration || 0.3,
            delay: config.delay || 0,
            easing: config.easing || 'ease',
            trigger: config.trigger || 'entrance',
            metadata: config,
          });
        } catch (e) {
          console.warn('[Framer] Invalid animation data:', animData);
        }
      }
    });

    // 4. Infer gesture animations from elements with event listeners
    this.findGestureAnimations(doc).forEach((anim) => {
      animations.push({
        id: `gesture-${idCounter++}`,
        ...anim,
      });
    });

    return animations;
  }

  /**
   * Find gesture-based animations (hover, click, etc)
   */
  private static findGestureAnimations(doc: Document): Omit<AnimationDefinition, 'id'>[] {
    const gestures: Omit<AnimationDefinition, 'id'>[] = [];

    // Look for CSS :hover rules
    Array.from(doc.styleSheets).forEach((sheet) => {
      try {
        Array.from(sheet.cssRules).forEach((rule) => {
          if (rule instanceof CSSStyleRule && rule.selectorText.includes(':hover')) {
            const el = doc.querySelector(rule.selectorText.replace(':hover', ''));
            if (el) {
              gestures.push({
                selector: rule.selectorText,
                type: 'gesture',
                duration: 0.3,
                delay: 0,
                easing: 'ease',
                trigger: 'hover',
                css: rule.cssText,
                metadata: { gesture: 'hover' },
              });
            }
          }
        });
      } catch (e) {
        // Ignore cross-origin sheet errors
      }
    });

    // Look for data-hover-animation attributes
    doc.querySelectorAll('[data-hover-animation]').forEach((el) => {
      gestures.push({
        selector: (el as HTMLElement).className || el.tagName,
        type: 'gesture',
        duration: 0.3,
        delay: 0,
        easing: 'ease',
        trigger: 'hover',
        metadata: {
          element: el.tagName,
          animation: el.getAttribute('data-hover-animation'),
        },
      });
    });

    return gestures;
  }

  /**
   * Extract duration from CSS keyframes rule
   */
  private static extractDuration(rule: CSSKeyframesRule): number {
    // Default to 0.3s if not specified
    return 0.3;
  }

  /**
   * Parse duration string (e.g., "0.3s", "300ms")
   */
  private static parseDuration(durationStr: string): number {
    if (!durationStr) return 0.3;
    const match = durationStr.match(/(\d+(?:\.\d+)?)(s|ms)?/);
    if (!match) return 0.3;

    const value = parseFloat(match[1]);
    const unit = match[2] || 's';
    return unit === 'ms' ? value / 1000 : value;
  }
}
```

#### 2. Animation Polyfill for Non-Hydrated Components

**File:** `src/lib/framer/animation-polyfill.ts`

```typescript
/**
 * Framer Motion Animation Polyfill
 * Provides fallback animations for elements when Motion.js isn't fully loaded
 */

import type { AnimationDefinition } from './animation-detector';

export class FramerAnimationPolyfill {
  /**
   * Apply animations using CSS instead of Motion.js
   */
  static applyAnimations(
    animations: AnimationDefinition[],
    container: Document | Element = document
  ): void {
    // Create a style element for animation rules
    const styleEl = document.createElement('style');
    styleEl.id = 'framer-animation-polyfill';
    let css = '';

    animations.forEach((anim) => {
      switch (anim.type) {
        case 'keyframe':
          // Apply keyframe animation
          css += this.generateKeyframeRule(anim);
          break;

        case 'transition':
          // Apply transition
          css += this.generateTransitionRule(anim);
          break;

        case 'gesture':
          // Apply gesture animations
          css += this.generateGestureRule(anim);
          break;

        case 'variant':
          // Apply variant animations
          css += this.generateVariantRule(anim);
          break;
      }
    });

    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }

  /**
   * Generate CSS for keyframe animations
   */
  private static generateKeyframeRule(anim: AnimationDefinition): string {
    if (!anim.keyframes) return '';

    return `
      ${anim.keyframes}
      [data-animation-id="${anim.id}"] {
        animation: ${anim.selector} ${anim.duration}s ${anim.easing};
        animation-delay: ${anim.delay}s;
      }
    `;
  }

  /**
   * Generate CSS for transition animations
   */
  private static generateTransitionRule(anim: AnimationDefinition): string {
    return `
      .${anim.selector.replace(/^\./, '')} {
        transition: all ${anim.duration}s ${anim.easing};
        transition-delay: ${anim.delay}s;
      }
    `;
  }

  /**
   * Generate CSS for gesture animations
   */
  private static generateGestureRule(anim: AnimationDefinition): string {
    const selector = anim.selector.includes(':') ? anim.selector : `${anim.selector}:${anim.trigger}`;

    return `
      ${selector} {
        transition: all ${anim.duration}s ${anim.easing};
      }
    `;
  }

  /**
   * Generate CSS for variant animations
   */
  private static generateVariantRule(anim: AnimationDefinition): string {
    const { scale = 1, opacity = 1, rotate = 0, x = 0, y = 0 } = anim.metadata || {};

    return `
      [data-variant="${anim.selector}"] {
        transform: scale(${scale}) rotate(${rotate}deg) translateX(${x}px) translateY(${y}px);
        opacity: ${opacity};
        transition: all ${anim.duration}s ${anim.easing};
      }
    `;
  }

  /**
   * Enable scroll-triggered animations
   */
  static setupScrollAnimations(container: Document | Element = document): void {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).classList.add('in-viewport');
            // Optional: unobserve to trigger only once
            // observer.unobserve(entry.target);
          } else {
            (entry.target as HTMLElement).classList.remove('in-viewport');
          }
        });
      },
      { threshold: 0.1 }
    );

    // Observe all elements with scroll animations
    const scopedQuery = container === document ? document.querySelectorAll : container.querySelectorAll.bind(container);
    scopedQuery('[data-animation-trigger="scroll"]').forEach((el) => {
      observer.observe(el);
    });
  }

  /**
   * Setup entrance animations
   */
  static setupEntranceAnimations(container: Document | Element = document): void {
    const scopedQuery = container === document ? document.querySelectorAll : container.querySelectorAll.bind(container);
    scopedQuery('[data-animation-trigger="entrance"]').forEach((el, index) => {
      (el as HTMLElement).style.animationDelay = `${index * 0.1}s`;
      (el as HTMLElement).classList.add('animate-entrance');
    });
  }

  /**
   * Cleanup animations
   */
  static cleanup(): void {
    const styleEl = document.getElementById('framer-animation-polyfill');
    styleEl?.remove();
  }
}
```

#### 3. Integration into Preview Editor

**File:** `src/components/web-downloader/PreviewEditor.tsx` (enhancement)

```typescript
// Add to PreviewEditor component

import { FramerAnimationDetector } from '@/lib/framer/animation-detector';
import { FramerAnimationPolyfill } from '@/lib/framer/animation-polyfill';

// In the useEffect after iframe loads:
useEffect(() => {
  if (!iframeRef.current?.contentDocument) return;

  try {
    const iframeDoc = iframeRef.current.contentDocument;

    // Detect animations
    const animations = FramerAnimationDetector.extractAnimations(iframeDoc);
    console.log('[Preview] Detected animations:', animations);

    // Apply fallback animations if Motion not fully loaded
    FramerAnimationPolyfill.applyAnimations(animations, iframeDoc);
    FramerAnimationPolyfill.setupScrollAnimations(iframeDoc);
    FramerAnimationPolyfill.setupEntranceAnimations(iframeDoc);

    setNotification({
      type: 'success',
      message: `Loaded ${animations.length} animations`,
    });
  } catch (error) {
    console.warn('[Preview] Animation setup failed:', error);
    // Continue without animations - not critical
  }
}, [iframeLoaded]);
```

---

## Summary Table

| Pattern | File | Key Class | Purpose |
|---------|------|-----------|---------|
| **framerusercontent.com URLs** | `src/lib/framer/url-mapper.ts` | `FramerURLMapper` | Detect and classify Framer asset URLs |
| | `src/lib/framer/content-rewriter.ts` | `FramerContentRewriter` | Rewrite URLs in HTML/CSS/JS |
| **Framer Runtime Bootstrap** | `src/lib/framer/bootstrap-loader.ts` | `FramerBootstrapLoader` | Load modules in correct order |
| | `src/lib/framer/hydration-handler.ts` | `FramerHydrationHandler` | Handle DOM hydration |
| **Framer Motion Animations** | `src/lib/framer/animation-detector.ts` | `FramerAnimationDetector` | Extract animation definitions |
| | `src/lib/framer/animation-polyfill.ts` | `FramerAnimationPolyfill` | Provide CSS fallbacks |

---

## Integration Checklist

- [ ] Create `/src/lib/framer/` directory structure
- [ ] Implement URL mapper with test coverage
- [ ] Implement content rewriter with HTML/CSS/JS tests
- [ ] Implement bootstrap loader with dependency resolution
- [ ] Implement hydration handler with error boundaries
- [ ] Implement animation detector with stylesheet analysis
- [ ] Implement animation polyfill with CSS generation
- [ ] Update PreviewEditor to use all components
- [ ] Add E2E tests for Framer website downloads
- [ ] Add performance monitoring for bootstrap sequence
- [ ] Document known limitations (CORS, dynamic content, etc.)

