/**
import { Check, Download, Save, Variable } from 'lucide-react';

 * Auto-Fix System - Automatic Issue Resolution for Web Downloads
 *
 * Phase 2.3 Strategies:
 * 1. Path Correction - Recalculate relative paths
 * 2. Re-download - Retry failed resources (max 3 times)
 * 3. Fallback - Use placeholder for unfixable issues
 * 4. Lenis Duplicate Removal - Remove duplicate Lenis definitions
 * 5. GSAP Plugin Registration - Auto-inject ScrollTrigger/SplitText registration
 * 6. CSS Variable Fallbacks - Inject fallback values for undefined CSS variables
 * 7. ScrollTrigger Initialization - Ensure proper GSAP ScrollTrigger setup
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import type { CoverageReport, CategoryResult } from './coverage-engine';
import type { ComparisonResult } from './animation-comparison-engine';

import { systemLogger } from '../logger';
/**
 * Fix result for a single issue
 */
export interface FixResult {
  resource: string;
  issue: string;
  strategy:
    | 'path-correction'
    | 're-download'
    | 'fallback'
    | 'skip'
    | 'lenis-dedup'
    | 'gsap-plugin-inject'
    | 'css-var-fallback'
    | 'scrolltrigger-init';
  success: boolean;
  details?: string;
}

/**
 * Animation fix result
 */
export interface AnimationFixResult {
  type: 'lenis-dedup' | 'gsap-plugin' | 'css-var' | 'scrolltrigger-init';
  filesModified: string[];
  issuesFixed: number;
  success: boolean;
  details: string[];
}

/**
 * Fix strategy configuration
 */
export interface FixConfig {
  maxRetries: number;
  timeoutMs: number;
  enableFallbacks: boolean;
  fallbackImage: string;
  downloadFn?: (url: string, savePath: string) => Promise<boolean>;
}

const DEFAULT_CONFIG: FixConfig = {
  maxRetries: 3,
  timeoutMs: 10000,
  enableFallbacks: true,
  fallbackImage:
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23ccc" width="100" height="100"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="%23666">?</text></svg>',
};

/**
 * Auto-Fix System Class
 */
export class AutoFixSystem {
  private config: FixConfig;

  constructor(config: Partial<FixConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Set the download function for re-downloading resources
   */
  setDownloadFunction(fn: (url: string, savePath: string) => Promise<boolean>): void {
    this.config.downloadFn = fn;
  }

  /**
   * Fix all issues in a coverage report
   */
  async fixIssues(report: CoverageReport, baseUrl: string): Promise<FixResult[]> {
    const results: FixResult[] = [];

    // Collect all fixable issues
    const allIssues = [
      ...report.images.issues.map((i) => ({
        ...i,
        category: 'image' as const,
      })),
      ...report.css.issues.map((i) => ({ ...i, category: 'css' as const })),
      ...report.links.issues.map((i) => ({ ...i, category: 'link' as const })),
      ...report.fonts.issues.map((i) => ({ ...i, category: 'font' as const })),
      ...report.animations.issues.map((i) => ({
        ...i,
        category: 'animation' as const,
      })),
    ].filter((i) => i.fixable);

    // Process issues in parallel batches
    const batchSize = 10;
    for (let i = 0; i < allIssues.length; i += batchSize) {
      const batch = allIssues.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map((issue) => this.fixSingleIssue(issue, report.downloadDir, baseUrl))
      );
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Fix a single issue
   */
  private async fixSingleIssue(
    issue: {
      resource: string;
      reason: string;
      fixable: boolean;
      category: string;
    },
    downloadDir: string,
    baseUrl: string
  ): Promise<FixResult> {
    const reason = issue.reason.toLowerCase();

    try {
      // Strategy 1: Path Correction
      if (reason.includes('not converted') || reason.includes('external')) {
        return await this.applyPathCorrection(issue, downloadDir, baseUrl);
      }

      // Strategy 2: Re-download
      if (reason.includes('not found') || reason.includes('missing')) {
        return await this.applyRedownload(issue, downloadDir, baseUrl);
      }

      // Strategy 3: Empty file fix
      if (reason.includes('empty')) {
        return await this.applyRedownload(issue, downloadDir, baseUrl);
      }

      // Strategy 4: CSS reference fix
      if (reason.includes('url()') || reason.includes('reference broken')) {
        return await this.applyCssReferenceFix(issue, downloadDir, baseUrl);
      }

      // Unknown issue - skip
      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'skip',
        success: false,
        details: 'Unknown issue type',
      };
    } catch (error) {
      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'fallback',
        success: false,
        details: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Strategy 1: Path Correction
   * Fix unconverted external URLs by updating references
   */
  private async applyPathCorrection(
    issue: { resource: string; reason: string; category: string },
    downloadDir: string,
    baseUrl: string
  ): Promise<FixResult> {
    const externalUrl = issue.resource;

    // Parse the URL to get the path
    let urlPath: string;
    try {
      const urlObj = new URL(externalUrl);
      urlPath = urlObj.pathname;
    } catch {
      // Not a valid URL - might be a partial path
      urlPath = externalUrl;
    }

    // Determine local path based on resource type
    let localPath: string;
    const ext = path.extname(urlPath).toLowerCase();

    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico'].includes(ext)) {
      localPath = `images/${path.basename(urlPath)}`;
    } else if (['.css'].includes(ext)) {
      localPath = `css/${path.basename(urlPath)}`;
    } else if (['.js'].includes(ext)) {
      localPath = `js/${path.basename(urlPath)}`;
    } else if (['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(ext)) {
      localPath = `fonts/${path.basename(urlPath)}`;
    } else {
      localPath = `assets/${path.basename(urlPath) || 'resource'}`;
    }

    // Check if resource exists locally
    const fullLocalPath = path.join(downloadDir, localPath);
    try {
      await fs.access(fullLocalPath);

      // Resource exists - update references in HTML/CSS files
      await this.updateReferences(downloadDir, externalUrl, localPath);

      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'path-correction',
        success: true,
        details: `Updated reference to ${localPath}`,
      };
    } catch {
      // Resource doesn't exist - need to download first
      if (this.config.downloadFn) {
        const downloaded = await this.config.downloadFn(externalUrl, fullLocalPath);
        if (downloaded) {
          await this.updateReferences(downloadDir, externalUrl, localPath);
          return {
            resource: issue.resource,
            issue: issue.reason,
            strategy: 'path-correction',
            success: true,
            details: `Downloaded and updated reference to ${localPath}`,
          };
        }
      }

      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'path-correction',
        success: false,
        details: 'Resource not found locally and download failed',
      };
    }
  }

  /**
   * Strategy 2: Re-download missing resources
   */
  private async applyRedownload(
    issue: { resource: string; reason: string; category: string },
    downloadDir: string,
    baseUrl: string
  ): Promise<FixResult> {
    if (!this.config.downloadFn) {
      // No download function - try fallback
      if (this.config.enableFallbacks && issue.category === 'image') {
        return await this.applyFallback(issue, downloadDir);
      }

      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 're-download',
        success: false,
        details: 'No download function available',
      };
    }

    // Build full URL from resource path
    let fullUrl: string;
    if (issue.resource.startsWith('http://') || issue.resource.startsWith('https://')) {
      fullUrl = issue.resource;
    } else if (issue.resource.startsWith('/')) {
      fullUrl = new URL(issue.resource, baseUrl).href;
    } else {
      fullUrl = new URL(issue.resource, baseUrl).href;
    }

    // Determine save path
    const ext = path.extname(issue.resource).toLowerCase() || '.bin';
    let savePath: string;

    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico'].includes(ext)) {
      savePath = path.join(downloadDir, 'images', path.basename(issue.resource));
    } else if (['.css'].includes(ext)) {
      savePath = path.join(downloadDir, 'css', path.basename(issue.resource));
    } else if (['.js'].includes(ext)) {
      savePath = path.join(downloadDir, 'js', path.basename(issue.resource));
    } else if (['.woff', '.woff2', '.ttf', '.otf', '.eot'].includes(ext)) {
      savePath = path.join(downloadDir, 'fonts', path.basename(issue.resource));
    } else {
      savePath = path.join(downloadDir, 'assets', path.basename(issue.resource));
    }

    // Ensure directory exists
    await fs.mkdir(path.dirname(savePath), { recursive: true });

    // Try downloading with retries
    for (let attempt = 0; attempt < this.config.maxRetries; attempt++) {
      try {
        const success = await this.config.downloadFn(fullUrl, savePath);
        if (success) {
          return {
            resource: issue.resource,
            issue: issue.reason,
            strategy: 're-download',
            success: true,
            details: `Downloaded on attempt ${attempt + 1}`,
          };
        }
      } catch {
        // Retry
        await new Promise((r) => setTimeout(r, Math.pow(2, attempt) * 500));
      }
    }

    // Download failed - try fallback
    if (this.config.enableFallbacks && issue.category === 'image') {
      return await this.applyFallback(issue, downloadDir);
    }

    return {
      resource: issue.resource,
      issue: issue.reason,
      strategy: 're-download',
      success: false,
      details: `Failed after ${this.config.maxRetries} attempts`,
    };
  }

  /**
   * Strategy 3: Apply fallback (placeholder)
   */
  private async applyFallback(
    issue: { resource: string; reason: string; category: string },
    downloadDir: string
  ): Promise<FixResult> {
    if (issue.category !== 'image') {
      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'fallback',
        success: false,
        details: 'Fallback only available for images',
      };
    }

    // Update references to use data URI fallback
    await this.updateReferences(downloadDir, issue.resource, this.config.fallbackImage);

    return {
      resource: issue.resource,
      issue: issue.reason,
      strategy: 'fallback',
      success: true,
      details: 'Replaced with placeholder image',
    };
  }

  /**
   * Fix CSS url() reference issues
   */
  private async applyCssReferenceFix(
    issue: { resource: string; reason: string; category: string },
    downloadDir: string,
    baseUrl: string
  ): Promise<FixResult> {
    // Parse the composite reference (e.g., "style.css -> image.png")
    const parts = issue.resource.split(' -> ');
    if (parts.length !== 2) {
      return await this.applyRedownload(issue, downloadDir, baseUrl);
    }

    const [cssFile, resourceRef] = parts;

    // Find the CSS file
    const cssPath = path.join(downloadDir, 'css', cssFile);

    try {
      await fs.access(cssPath);
    } catch {
      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'path-correction',
        success: false,
        details: `CSS file not found: ${cssFile}`,
      };
    }

    // Read CSS content
    let cssContent = await fs.readFile(cssPath, 'utf-8');

    // Try to fix the reference
    if (resourceRef.startsWith('http://') || resourceRef.startsWith('https://')) {
      // External URL - needs to be downloaded or converted
      const localPath = `../images/${path.basename(resourceRef)}`;
      cssContent = cssContent.replace(new RegExp(this.escapeRegex(resourceRef), 'g'), localPath);
      await fs.writeFile(cssPath, cssContent);

      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'path-correction',
        success: true,
        details: `Updated CSS reference to ${localPath}`,
      };
    }

    // Relative path - check if resource exists
    const resourcePath = path.resolve(path.dirname(cssPath), resourceRef);
    try {
      await fs.access(resourcePath);
      // Resource exists - path might just need adjustment
      return {
        resource: issue.resource,
        issue: issue.reason,
        strategy: 'path-correction',
        success: true,
        details: 'Resource found at referenced path',
      };
    } catch {
      // Resource missing - try to download
      return await this.applyRedownload({ ...issue, resource: resourceRef }, downloadDir, baseUrl);
    }
  }

  /**
   * Update references across all HTML/CSS files
   */
  private async updateReferences(
    downloadDir: string,
    oldRef: string,
    newRef: string
  ): Promise<number> {
    let updateCount = 0;

    async function walkAndReplace(dir: string) {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          await walkAndReplace(fullPath);
        } else if (entry.name.match(/\.(html|css|js)$/i)) {
          try {
            const content = await fs.readFile(fullPath, 'utf-8');

            if (content.includes(oldRef)) {
              const newContent = content.split(oldRef).join(newRef);
              await fs.writeFile(fullPath, newContent);
              updateCount++;
            }
          } catch {
            // Skip files that can't be read
          }
        }
      }
    }

    await walkAndReplace(downloadDir);
    return updateCount;
  }

  /**
   * Escape string for use in regex
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Batch fix with progress reporting
   */
  async fixWithProgress(
    report: CoverageReport,
    baseUrl: string,
    onProgress?: (fixed: number, total: number) => void
  ): Promise<FixResult[]> {
    const allIssues = [
      ...report.images.issues,
      ...report.css.issues,
      ...report.links.issues,
      ...report.fonts.issues,
      ...report.animations.issues,
    ].filter((i) => i.fixable);

    const results: FixResult[] = [];
    let fixed = 0;

    for (const issue of allIssues) {
      const result = await this.fixSingleIssue(
        { ...issue, category: 'unknown' },
        report.downloadDir,
        baseUrl
      );
      results.push(result);

      if (result.success) fixed++;
      if (onProgress) onProgress(results.length, allIssues.length);
    }

    return results;
  }

  // ============================================
  // Phase 2.3: Animation Fix Methods
  // ============================================

  /**
   * Fix animation issues from comparison result
   * Integrates with 3-layer validation engine
   */
  async fixAnimationIssues(
    comparisonResult: ComparisonResult,
    downloadDir: string
  ): Promise<AnimationFixResult[]> {
    const fixes: AnimationFixResult[] = [];

    // Layer 1: Static Analysis fixes
    if (!comparisonResult.layers.static.jsMatch) {
      // Fix Lenis duplicate definitions
      const lenisFix = await this.fixLenisDuplicates(downloadDir);
      fixes.push(lenisFix);

      // Fix GSAP plugin registration
      const gsapFix = await this.fixGSAPPlugins(downloadDir);
      fixes.push(gsapFix);

      // Fix ScrollTrigger initialization
      const scrollTriggerFix = await this.fixScrollTriggerInit(downloadDir);
      fixes.push(scrollTriggerFix);
    }

    // Layer 2: Dynamic State fixes (CSS variables)
    if (!comparisonResult.layers.dynamic.passed) {
      const cssVarFix = await this.fixCSSVariables(downloadDir);
      fixes.push(cssVarFix);
    }

    return fixes;
  }

  /**
   * Fix 1: Remove duplicate Lenis definitions
   * Keeps only the first instance, removes all others
   */
  private async fixLenisDuplicates(downloadDir: string): Promise<AnimationFixResult> {
    const filesModified: string[] = [];
    const details: string[] = [];
    let issuesFixed = 0;

    try {
      // Find all JS files
      const jsFiles = await this.findFiles(downloadDir, /\.js$/);

      for (const jsFile of jsFiles) {
        let content = await fs.readFile(jsFile, 'utf-8');
        const originalContent = content;

        // Pattern 1: class Lenis { ... } declarations
        const classMatches = content.match(/class\s+Lenis\s*\{[\s\S]*?\n\}/g);
        if (classMatches && classMatches.length > 1) {
          // Keep first, remove rest
          const firstMatch = classMatches[0];
          for (let i = 1; i < classMatches.length; i++) {
            content = content.replace(classMatches[i], '');
            issuesFixed++;
          }
          details.push(
            `${path.basename(jsFile)}: Removed ${classMatches.length - 1} duplicate Lenis class definitions`
          );
        }

        // Pattern 2: var Lenis = ... declarations
        const varMatches = content.match(/(?:var|let|const)\s+Lenis\s*=[\s\S]*?;/g);
        if (varMatches && varMatches.length > 1) {
          const firstMatch = varMatches[0];
          for (let i = 1; i < varMatches.length; i++) {
            content = content.replace(varMatches[i], '');
            issuesFixed++;
          }
          details.push(
            `${path.basename(jsFile)}: Removed ${varMatches.length - 1} duplicate Lenis variable declarations`
          );
        }

        // Pattern 3: window.Lenis = ... assignments
        const windowMatches = content.match(/window\.Lenis\s*=[\s\S]*?;/g);
        if (windowMatches && windowMatches.length > 1) {
          const firstMatch = windowMatches[0];
          for (let i = 1; i < windowMatches.length; i++) {
            content = content.replace(windowMatches[i], '');
            issuesFixed++;
          }
          details.push(
            `${path.basename(jsFile)}: Removed ${windowMatches.length - 1} duplicate window.Lenis assignments`
          );
        }

        // Save if modified
        if (content !== originalContent) {
          await fs.writeFile(jsFile, content);
          filesModified.push(jsFile);
        }
      }

      return {
        type: 'lenis-dedup',
        filesModified,
        issuesFixed,
        success: issuesFixed > 0 || filesModified.length === 0,
        details,
      };
    } catch (error) {
      return {
        type: 'lenis-dedup',
        filesModified,
        issuesFixed: 0,
        success: false,
        details: [`Error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Fix 2: Auto-inject GSAP plugin registration
   * Ensures ScrollTrigger and SplitText are registered before use
   */
  private async fixGSAPPlugins(downloadDir: string): Promise<AnimationFixResult> {
    const filesModified: string[] = [];
    const details: string[] = [];
    let issuesFixed = 0;

    try {
      const jsFiles = await this.findFiles(downloadDir, /\.js$/);

      for (const jsFile of jsFiles) {
        let content = await fs.readFile(jsFile, 'utf-8');
        const originalContent = content;

        // Check if file uses GSAP
        const hasGSAP = /(?:gsap|GSAP|GreenSock)/.test(content);
        if (!hasGSAP) continue;

        // Check if ScrollTrigger is used but not registered
        const usesScrollTrigger = /ScrollTrigger/.test(content);
        const hasScrollTriggerRegistration = /gsap\.registerPlugin\s*\(\s*ScrollTrigger\s*\)/.test(
          content
        );

        if (usesScrollTrigger && !hasScrollTriggerRegistration) {
          // Find gsap import or definition location
          const gsapImportMatch = content.match(
            /(?:import.*?gsap|var\s+gsap\s*=|let\s+gsap\s*=|const\s+gsap\s*=)/
          );
          if (gsapImportMatch) {
            const insertIndex = gsapImportMatch.index! + gsapImportMatch[0].length;
            const registrationCode =
              '\nif (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") { gsap.registerPlugin(ScrollTrigger); }';
            content = content.slice(0, insertIndex) + registrationCode + content.slice(insertIndex);
            issuesFixed++;
            details.push(`${path.basename(jsFile)}: Injected ScrollTrigger registration`);
          } else {
            // Add at beginning of file
            const registrationCode =
              'if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") { gsap.registerPlugin(ScrollTrigger); }\n';
            content = registrationCode + content;
            issuesFixed++;
            details.push(
              `${path.basename(jsFile)}: Injected ScrollTrigger registration at file start`
            );
          }
        }

        // Check if SplitText is used but not registered
        const usesSplitText = /SplitText/.test(content);
        const hasSplitTextRegistration = /gsap\.registerPlugin\s*\(\s*SplitText\s*\)/.test(content);

        if (usesSplitText && !hasSplitTextRegistration) {
          const gsapImportMatch = content.match(
            /(?:import.*?gsap|var\s+gsap\s*=|let\s+gsap\s*=|const\s+gsap\s*=)/
          );
          if (gsapImportMatch) {
            const insertIndex = gsapImportMatch.index! + gsapImportMatch[0].length;
            const registrationCode =
              '\nif (typeof gsap !== "undefined" && typeof SplitText !== "undefined") { gsap.registerPlugin(SplitText); }';
            content = content.slice(0, insertIndex) + registrationCode + content.slice(insertIndex);
            issuesFixed++;
            details.push(`${path.basename(jsFile)}: Injected SplitText registration`);
          } else {
            const registrationCode =
              'if (typeof gsap !== "undefined" && typeof SplitText !== "undefined") { gsap.registerPlugin(SplitText); }\n';
            content = registrationCode + content;
            issuesFixed++;
            details.push(`${path.basename(jsFile)}: Injected SplitText registration at file start`);
          }
        }

        // Save if modified
        if (content !== originalContent) {
          await fs.writeFile(jsFile, content);
          filesModified.push(jsFile);
        }
      }

      return {
        type: 'gsap-plugin',
        filesModified,
        issuesFixed,
        success: true,
        details,
      };
    } catch (error) {
      return {
        type: 'gsap-plugin',
        filesModified,
        issuesFixed: 0,
        success: false,
        details: [`Error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Fix 3: Inject CSS variable fallbacks
   * Finds undefined CSS variables and adds fallback values
   */
  private async fixCSSVariables(downloadDir: string): Promise<AnimationFixResult> {
    const filesModified: string[] = [];
    const details: string[] = [];
    let issuesFixed = 0;

    try {
      const cssFiles = await this.findFiles(downloadDir, /\.css$/);

      // Common CSS variable fallbacks
      const fallbacks: Record<string, string> = {
        '--primary-color': '#3b82f6',
        '--secondary-color': '#8b5cf6',
        '--background-color': '#ffffff',
        '--text-color': '#1f2937',
        '--border-color': '#e5e7eb',
        '--shadow-color': 'rgba(0, 0, 0, 0.1)',
        '--transition-duration': '0.3s',
        '--transition-timing': 'ease',
        '--border-radius': '0.375rem',
        '--spacing-unit': '1rem',
        '--font-family': '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      };

      for (const cssFile of cssFiles) {
        let content = await fs.readFile(cssFile, 'utf-8');
        const originalContent = content;

        // Find all var() usages
        const varPattern = /var\((--[\w-]+)(?:,\s*([^)]+))?\)/g;
        let match;
        const usedVars = new Set<string>();

        while ((match = varPattern.exec(content)) !== null) {
          const varName = match[1];
          const hasFallback = match[2];

          if (!hasFallback && !usedVars.has(varName)) {
            usedVars.add(varName);

            // Check if variable is defined in :root
            const rootDefPattern = new RegExp(
              `:root\\s*{[^}]*${this.escapeRegex(varName)}\\s*:[^;]+;`,
              's'
            );
            if (!rootDefPattern.test(content)) {
              // Variable not defined - add fallback
              const fallbackValue = fallbacks[varName] || '0';
              const withFallback = `var(${varName}, ${fallbackValue})`;
              content = content.replace(
                new RegExp(`var\\(${this.escapeRegex(varName)}\\)`, 'g'),
                withFallback
              );
              issuesFixed++;
              details.push(`${path.basename(cssFile)}: Added fallback for ${varName}`);
            }
          }
        }

        // Save if modified
        if (content !== originalContent) {
          await fs.writeFile(cssFile, content);
          filesModified.push(cssFile);
        }
      }

      return {
        type: 'css-var',
        filesModified,
        issuesFixed,
        success: true,
        details,
      };
    } catch (error) {
      return {
        type: 'css-var',
        filesModified,
        issuesFixed: 0,
        success: false,
        details: [`Error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Fix 4: Ensure ScrollTrigger initialization
   * Adds proper ScrollTrigger.refresh() and error handling
   */
  private async fixScrollTriggerInit(downloadDir: string): Promise<AnimationFixResult> {
    const filesModified: string[] = [];
    const details: string[] = [];
    let issuesFixed = 0;

    try {
      const jsFiles = await this.findFiles(downloadDir, /\.js$/);

      for (const jsFile of jsFiles) {
        let content = await fs.readFile(jsFile, 'utf-8');
        const originalContent = content;

        // Check if file uses ScrollTrigger
        const usesScrollTrigger = /ScrollTrigger/.test(content);
        if (!usesScrollTrigger) continue;

        // Check if refresh is called on load
        const hasRefreshOnLoad =
          /(?:window\.addEventListener|document\.addEventListener)\s*\(\s*['"]load['"].*?ScrollTrigger\.refresh/.test(
            content
          );

        if (!hasRefreshOnLoad) {
          // Add refresh on load
          const refreshCode = `
// Auto-injected: ScrollTrigger initialization
if (typeof ScrollTrigger !== 'undefined') {
  window.addEventListener('load', function() {
    setTimeout(function() {
      ScrollTrigger.refresh();
    }, 100);
  });
}
`;
          content = content + '\n' + refreshCode;
          issuesFixed++;
          details.push(`${path.basename(jsFile)}: Added ScrollTrigger.refresh() on load`);
        }

        // Check for error handling around ScrollTrigger.create()
        const createPattern = /ScrollTrigger\.create\s*\(/g;
        let createMatch;
        while ((createMatch = createPattern.exec(content)) !== null) {
          const beforeCreate = content.substring(
            Math.max(0, createMatch.index - 100),
            createMatch.index
          );
          if (!/try\s*\{/.test(beforeCreate)) {
            // No try-catch - wrap it
            const startIndex = createMatch.index;
            const endIndex = this.findMatchingBrace(
              content,
              startIndex + createMatch[0].length - 1
            );

            if (endIndex !== -1) {
              const scrollTriggerCall = content.substring(startIndex, endIndex + 1);
              const wrapped = `try {\n  ${scrollTriggerCall}\n} catch (e) {\n  systemLogger.warn('ScrollTrigger error:', e);\n}`;
              content =
                content.substring(0, startIndex) + wrapped + content.substring(endIndex + 1);
              issuesFixed++;
              details.push(
                `${path.basename(jsFile)}: Added error handling for ScrollTrigger.create()`
              );
              break; // Only fix first occurrence to avoid breaking content
            }
          }
        }

        // Save if modified
        if (content !== originalContent) {
          await fs.writeFile(jsFile, content);
          filesModified.push(jsFile);
        }
      }

      return {
        type: 'scrolltrigger-init',
        filesModified,
        issuesFixed,
        success: true,
        details,
      };
    } catch (error) {
      return {
        type: 'scrolltrigger-init',
        filesModified,
        issuesFixed: 0,
        success: false,
        details: [`Error: ${error instanceof Error ? error.message : 'Unknown error'}`],
      };
    }
  }

  /**
   * Helper: Find all files matching pattern
   */
  private async findFiles(dir: string, pattern: RegExp): Promise<string[]> {
    const results: string[] = [];

    async function walk(currentDir: string) {
      try {
        const entries = await fs.readdir(currentDir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(currentDir, entry.name);

          if (entry.isDirectory()) {
            // Skip node_modules, .git, etc.
            if (!['node_modules', '.git', '.next', 'dist', 'build'].includes(entry.name)) {
              await walk(fullPath);
            }
          } else if (pattern.test(entry.name)) {
            results.push(fullPath);
          }
        }
      } catch (error) {
        // Skip directories we can't read
      }
    }

    await walk(dir);
    return results;
  }

  /**
   * Helper: Find matching closing brace
   */
  private findMatchingBrace(content: string, startIndex: number): number {
    let depth = 1;
    for (let i = startIndex + 1; i < content.length; i++) {
      if (content[i] === '(') depth++;
      if (content[i] === ')') {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  /**
   * Auto-fix and re-verify loop
   * Runs fixes, then re-runs comparison, repeats until pass or max attempts
   */
  async autoFixAndVerify(
    originalUrl: string,
    localUrl: string,
    downloadDir: string,
    runComparison: () => Promise<ComparisonResult>,
    maxAttempts: number = 3
  ): Promise<{
    finalResult: ComparisonResult;
    fixesApplied: AnimationFixResult[];
    attempts: number;
    success: boolean;
  }> {
    const allFixes: AnimationFixResult[] = [];
    let currentResult = await runComparison();
    let attempts = 1;

    while (attempts < maxAttempts && currentResult.summary.status !== 'pass') {
      systemLogger.info(`[AutoFix] Attempt ${attempts}: Score ${currentResult.summary.score}%`);

      // Apply fixes
      const fixes = await this.fixAnimationIssues(currentResult, downloadDir);
      allFixes.push(...fixes);

      // Re-run comparison
      attempts++;
      currentResult = await runComparison();

      // If no fixes were applied, break to avoid infinite loop
      const totalIssuesFixed = fixes.reduce((sum, f) => sum + f.issuesFixed, 0);
      if (totalIssuesFixed === 0) {
        systemLogger.info('[AutoFix] No fixes applied, stopping');
        break;
      }
    }

    return {
      finalResult: currentResult,
      fixesApplied: allFixes,
      attempts,
      success: currentResult.summary.status === 'pass',
    };
  }
}

/**
 * Create auto-fix system with download capability
 */
export function createAutoFixWithDownload(
  downloadFn: (url: string, savePath: string) => Promise<boolean>
): AutoFixSystem {
  const system = new AutoFixSystem();
  system.setDownloadFunction(downloadFn);
  return system;
}

export default AutoFixSystem;
