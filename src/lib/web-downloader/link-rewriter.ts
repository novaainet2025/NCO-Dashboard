/**
import { Check, Map } from 'lucide-react';

 * NCO Web Downloader - Link Rewriter Engine
 * Phase 1.4: Batch Link Conversion System
 *
 * Converts absolute URLs to relative paths for local preview
 * Supports: HTML, CSS, JS, and all resource types
 */

export interface LinkRewriteOptions {
  /** Base URL of the original site */
  baseUrl: string;
  /** Output directory for resources */
  outputDir: string;
  /** Preserve query strings */
  preserveQueryString?: boolean;
  /** Preserve hash fragments */
  preserveHash?: boolean;
  /** Custom path mappings */
  pathMappings?: Record<string, string>;
  /** Skip external links */
  skipExternal?: boolean;
}

export interface RewriteResult {
  /** Original content */
  original: string;
  /** Rewritten content */
  rewritten: string;
  /** Number of links rewritten */
  linksRewritten: number;
  /** URLs that were rewritten */
  rewrittenUrls: Array<{ original: string; rewritten: string }>;
  /** Errors encountered */
  errors: Array<{ url: string; error: string }>;
}

export class LinkRewriter {
  private baseUrl: URL;
  private options: Required<LinkRewriteOptions>;

  constructor(options: LinkRewriteOptions) {
    this.baseUrl = new URL(options.baseUrl);
    this.options = {
      baseUrl: options.baseUrl,
      outputDir: options.outputDir,
      preserveQueryString: options.preserveQueryString ?? false,
      preserveHash: options.preserveHash ?? false,
      pathMappings: options.pathMappings ?? {},
      skipExternal: options.skipExternal ?? true,
    };
  }

  /**
   * Rewrite all links in HTML content
   */
  rewriteHtml(html: string): RewriteResult {
    const result: RewriteResult = {
      original: html,
      rewritten: html,
      linksRewritten: 0,
      rewrittenUrls: [],
      errors: [],
    };

    // Rewrite href attributes
    result.rewritten = this.rewriteAttribute(result.rewritten, 'href', result);

    // Rewrite src attributes
    result.rewritten = this.rewriteAttribute(result.rewritten, 'src', result);

    // Rewrite srcset attributes
    result.rewritten = this.rewriteSrcset(result.rewritten, result);

    // Rewrite data-* attributes that contain URLs
    result.rewritten = this.rewriteDataAttributes(result.rewritten, result);

    // Rewrite inline styles
    result.rewritten = this.rewriteInlineStyles(result.rewritten, result);

    // Rewrite meta tags
    result.rewritten = this.rewriteMetaTags(result.rewritten, result);

    return result;
  }

  /**
   * Rewrite all links in CSS content
   */
  rewriteCss(css: string): RewriteResult {
    const result: RewriteResult = {
      original: css,
      rewritten: css,
      linksRewritten: 0,
      rewrittenUrls: [],
      errors: [],
    };

    // Rewrite url() functions
    result.rewritten = this.rewriteCssUrls(result.rewritten, result);

    // Rewrite @import statements
    result.rewritten = this.rewriteCssImports(result.rewritten, result);

    return result;
  }

  /**
   * Rewrite all links in JavaScript content
   */
  rewriteJavaScript(js: string): RewriteResult {
    const result: RewriteResult = {
      original: js,
      rewritten: js,
      linksRewritten: 0,
      rewrittenUrls: [],
      errors: [],
    };

    // Rewrite dynamic imports
    result.rewritten = this.rewriteJsImports(result.rewritten, result);

    // Rewrite fetch/XMLHttpRequest URLs
    result.rewritten = this.rewriteJsFetch(result.rewritten, result);

    // Rewrite string literals that look like URLs
    result.rewritten = this.rewriteJsUrls(result.rewritten, result);

    return result;
  }

  /**
   * Rewrite HTML attribute (href, src, etc.)
   */
  private rewriteAttribute(content: string, attribute: string, result: RewriteResult): string {
    const regex = new RegExp(`${attribute}\\s*=\\s*["']([^"']+)["']`, 'gi');

    return content.replace(regex, (match, url) => {
      try {
        const rewritten = this.rewriteUrl(url);
        if (rewritten !== url) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: url, rewritten });
          return match.replace(url, rewritten);
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });
  }

  /**
   * Rewrite srcset attribute
   */
  private rewriteSrcset(content: string, result: RewriteResult): string {
    const regex = /srcset\s*=\s*["']([^"']+)["']/gi;

    return content.replace(regex, (match, srcset) => {
      try {
        // srcset format: "url1 1x, url2 2x" or "url1 100w, url2 200w"
        const rewrittenSrcset = srcset
          .split(',')
          .map((entry: string) => {
            const parts = entry.trim().split(/\s+/);
            const url = parts[0];
            const descriptor = parts.slice(1).join(' ');

            const rewritten = this.rewriteUrl(url);
            if (rewritten !== url) {
              result.linksRewritten++;
              result.rewrittenUrls.push({ original: url, rewritten });
            }

            return descriptor ? `${rewritten} ${descriptor}` : rewritten;
          })
          .join(', ');

        return match.replace(srcset, rewrittenSrcset);
      } catch (error) {
        result.errors.push({
          url: srcset,
          error: error instanceof Error ? error.message : String(error),
        });
        return match;
      }
    });
  }

  /**
   * Rewrite data-* attributes containing URLs
   */
  private rewriteDataAttributes(content: string, result: RewriteResult): string {
    const dataUrlAttrs = [
      'data-src',
      'data-href',
      'data-url',
      'data-bg',
      'data-background',
      'data-image',
      'data-poster',
      'data-video',
      'data-audio',
    ];

    let rewritten = content;

    dataUrlAttrs.forEach((attr) => {
      rewritten = this.rewriteAttribute(rewritten, attr, result);
    });

    return rewritten;
  }

  /**
   * Rewrite inline style attributes
   */
  private rewriteInlineStyles(content: string, result: RewriteResult): string {
    const regex = /style\s*=\s*["']([^"']+)["']/gi;

    return content.replace(regex, (match, style) => {
      try {
        const rewrittenStyle = this.rewriteCssUrls(style, result);
        return match.replace(style, rewrittenStyle);
      } catch (error) {
        result.errors.push({
          url: style,
          error: error instanceof Error ? error.message : String(error),
        });
        return match;
      }
    });
  }

  /**
   * Rewrite meta tags (og:image, twitter:image, etc.)
   */
  private rewriteMetaTags(content: string, result: RewriteResult): string {
    const metaUrlProps = ['og:image', 'og:video', 'og:audio', 'twitter:image', 'twitter:player'];

    let rewritten = content;

    metaUrlProps.forEach((property) => {
      const regex = new RegExp(
        `<meta\\s+[^>]*(?:property|name)\\s*=\\s*["']${property}["'][^>]*content\\s*=\\s*["']([^"']+)["'][^>]*>`,
        'gi'
      );

      rewritten = rewritten.replace(regex, (match, url) => {
        try {
          const rewrittenUrl = this.rewriteUrl(url);
          if (rewrittenUrl !== url) {
            result.linksRewritten++;
            result.rewrittenUrls.push({
              original: url,
              rewritten: rewrittenUrl,
            });
            return match.replace(url, rewrittenUrl);
          }
        } catch (error) {
          result.errors.push({
            url,
            error: error instanceof Error ? error.message : String(error),
          });
        }
        return match;
      });
    });

    return rewritten;
  }

  /**
   * Rewrite CSS url() functions
   */
  private rewriteCssUrls(css: string, result: RewriteResult): string {
    const regex = /url\s*\(\s*(['"]?)([^'")]+)\1\s*\)/gi;

    return css.replace(regex, (match, quote, url) => {
      try {
        const cleanUrl = url.trim();
        const rewritten = this.rewriteUrl(cleanUrl);
        if (rewritten !== cleanUrl) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: cleanUrl, rewritten });
          return `url(${quote}${rewritten}${quote})`;
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });
  }

  /**
   * Rewrite CSS @import statements
   */
  private rewriteCssImports(css: string, result: RewriteResult): string {
    const regex = /@import\s+(['"])([^'"]+)\1/gi;

    return css.replace(regex, (match, quote, url) => {
      try {
        const rewritten = this.rewriteUrl(url);
        if (rewritten !== url) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: url, rewritten });
          return `@import ${quote}${rewritten}${quote}`;
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });
  }

  /**
   * Rewrite JavaScript import statements
   */
  private rewriteJsImports(js: string, result: RewriteResult): string {
    // Static imports: import ... from 'url'
    const staticImportRegex = /import\s+(?:.+\s+from\s+)?(['"])([^'"]+)\1/gi;

    let rewritten = js.replace(staticImportRegex, (match, quote, url) => {
      try {
        const rewrittenUrl = this.rewriteUrl(url);
        if (rewrittenUrl !== url) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: url, rewritten: rewrittenUrl });
          return match.replace(url, rewrittenUrl);
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });

    // Dynamic imports: import('url')
    const dynamicImportRegex = /import\s*\(\s*(['"])([^'"]+)\1\s*\)/gi;

    rewritten = rewritten.replace(dynamicImportRegex, (match, quote, url) => {
      try {
        const rewrittenUrl = this.rewriteUrl(url);
        if (rewrittenUrl !== url) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: url, rewritten: rewrittenUrl });
          return `import(${quote}${rewrittenUrl}${quote})`;
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });

    return rewritten;
  }

  /**
   * Rewrite JavaScript fetch/XMLHttpRequest URLs
   */
  private rewriteJsFetch(js: string, result: RewriteResult): string {
    // fetch('url')
    const fetchRegex = /fetch\s*\(\s*(['"])([^'"]+)\1/gi;

    let rewritten = js.replace(fetchRegex, (match, quote, url) => {
      try {
        const rewrittenUrl = this.rewriteUrl(url);
        if (rewrittenUrl !== url) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: url, rewritten: rewrittenUrl });
          return `fetch(${quote}${rewrittenUrl}${quote}`;
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });

    // new XMLHttpRequest().open('GET', 'url')
    const xhrRegex = /\.open\s*\(\s*(['"])(?:GET|POST|PUT|DELETE|PATCH)\1\s*,\s*(['"])([^'"]+)\2/gi;

    rewritten = rewritten.replace(xhrRegex, (match, method, quote, url) => {
      try {
        const rewrittenUrl = this.rewriteUrl(url);
        if (rewrittenUrl !== url) {
          result.linksRewritten++;
          result.rewrittenUrls.push({ original: url, rewritten: rewrittenUrl });
          return match.replace(url, rewrittenUrl);
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });

    return rewritten;
  }

  /**
   * Rewrite string literals that look like URLs
   */
  private rewriteJsUrls(js: string, result: RewriteResult): string {
    // Look for strings that start with http://, https://, or //
    const urlRegex = /(['"])((?:https?:)?\/\/[^'"]+)\1/gi;

    return js.replace(urlRegex, (match, quote, url) => {
      try {
        // Only rewrite if it matches the base domain
        if (this.isInternalUrl(url)) {
          const rewritten = this.rewriteUrl(url);
          if (rewritten !== url) {
            result.linksRewritten++;
            result.rewrittenUrls.push({ original: url, rewritten });
            return `${quote}${rewritten}${quote}`;
          }
        }
      } catch (error) {
        result.errors.push({
          url,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return match;
    });
  }

  /**
   * Core URL rewriting logic
   */
  private rewriteUrl(url: string): string {
    // Skip empty, hash-only, or data URLs
    if (!url || url.startsWith('#') || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }

    // Skip mailto:, tel:, javascript: protocols
    if (/^(mailto|tel|javascript|about):/i.test(url)) {
      return url;
    }

    try {
      // Check custom path mappings first
      if (this.options.pathMappings[url]) {
        return this.options.pathMappings[url];
      }

      // Parse URL
      const parsedUrl = this.parseUrl(url);

      // Skip external URLs if configured
      if (this.options.skipExternal && !this.isInternalUrl(parsedUrl.href)) {
        return url;
      }

      // Convert to relative path
      const relativePath = this.toRelativePath(parsedUrl);

      // Add query string and hash if configured
      let result = relativePath;
      if (this.options.preserveQueryString && parsedUrl.search) {
        result += parsedUrl.search;
      }
      if (this.options.preserveHash && parsedUrl.hash) {
        result += parsedUrl.hash;
      }

      return result;
    } catch (error) {
      // If parsing fails, return original
      return url;
    }
  }

  /**
   * Parse URL (handle relative and absolute URLs)
   */
  private parseUrl(url: string): URL {
    try {
      // Try parsing as absolute URL
      return new URL(url);
    } catch {
      // Parse as relative URL using base URL
      return new URL(url, this.baseUrl.href);
    }
  }

  /**
   * Check if URL is internal (same domain)
   */
  private isInternalUrl(url: string): boolean {
    try {
      const parsedUrl = this.parseUrl(url);
      return parsedUrl.hostname === this.baseUrl.hostname;
    } catch {
      return false;
    }
  }

  /**
   * Convert URL to relative path
   */
  private toRelativePath(url: URL): string {
    let pathname = url.pathname;

    // Remove leading slash
    if (pathname.startsWith('/')) {
      pathname = pathname.slice(1);
    }

    // Handle index files
    if (pathname.endsWith('/')) {
      pathname += 'index.html';
    } else if (!pathname.includes('.')) {
      pathname += '/index.html';
    }

    // Ensure path starts with ./
    if (!pathname.startsWith('.')) {
      pathname = './' + pathname;
    }

    return pathname;
  }

  /**
   * Batch rewrite multiple files
   */
  static async batchRewrite(
    files: Array<{
      path: string;
      content: string;
      type: 'html' | 'css' | 'js';
    }>,
    options: LinkRewriteOptions
  ): Promise<Map<string, RewriteResult>> {
    const rewriter = new LinkRewriter(options);
    const results = new Map<string, RewriteResult>();

    for (const file of files) {
      let result: RewriteResult;

      switch (file.type) {
        case 'html':
          result = rewriter.rewriteHtml(file.content);
          break;
        case 'css':
          result = rewriter.rewriteCss(file.content);
          break;
        case 'js':
          result = rewriter.rewriteJavaScript(file.content);
          break;
        default:
          continue;
      }

      results.set(file.path, result);
    }

    return results;
  }

  /**
   * Generate rewrite report
   */
  static generateReport(results: Map<string, RewriteResult>): string {
    let totalLinks = 0;
    let totalErrors = 0;
    const report: string[] = [];

    report.push('=== Link Rewrite Report ===\n');

    results.forEach((result, path) => {
      totalLinks += result.linksRewritten;
      totalErrors += result.errors.length;

      report.push(`File: ${path}`);
      report.push(`  Links rewritten: ${result.linksRewritten}`);

      if (result.errors.length > 0) {
        report.push(`  Errors: ${result.errors.length}`);
        result.errors.forEach((err) => {
          report.push(`    - ${err.url}: ${err.error}`);
        });
      }

      if (result.rewrittenUrls.length > 0 && result.rewrittenUrls.length <= 10) {
        report.push('  Sample rewrites:');
        result.rewrittenUrls.slice(0, 5).forEach((rw) => {
          report.push(`    ${rw.original} → ${rw.rewritten}`);
        });
      }

      report.push('');
    });

    report.push(`Total files processed: ${results.size}`);
    report.push(`Total links rewritten: ${totalLinks}`);
    report.push(`Total errors: ${totalErrors}`);

    return report.join('\n');
  }
}

/**
 * Convenience function for quick HTML rewriting
 */
export function rewriteHtmlLinks(html: string, options: LinkRewriteOptions): string {
  const rewriter = new LinkRewriter(options);
  return rewriter.rewriteHtml(html).rewritten;
}

/**
 * Convenience function for quick CSS rewriting
 */
export function rewriteCssLinks(css: string, options: LinkRewriteOptions): string {
  const rewriter = new LinkRewriter(options);
  return rewriter.rewriteCss(css).rewritten;
}

/**
 * Convenience function for quick JavaScript rewriting
 */
export function rewriteJsLinks(js: string, options: LinkRewriteOptions): string {
  const rewriter = new LinkRewriter(options);
  return rewriter.rewriteJavaScript(js).rewritten;
}
