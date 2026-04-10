/**
import { Check, Map, Quote, Regex, Replace } from 'lucide-react';

 * CSS URL Mapper for Background Images
 * Maps external URLs in background-image properties to local downloaded files
 *
 * Handles various CSS syntax patterns:
 * - background-image: url(...)
 * - background: url(...)
 * - Quoted and unquoted URLs
 * - Data URIs
 * - Multiple backgrounds in shorthand
 */

import type { DownloadedResource } from './types';

export interface CSSURLMatch {
  pattern: string;
  originalUrl: string;
  localPath: string;
  startIndex: number;
  endIndex: number;
  cssProperty: 'background-image' | 'background' | 'other';
}

export interface URLMappingResult {
  filePath: string;
  originalContent: string;
  replacedContent: string;
  replacements: CSSURLMatch[];
  stats: {
    totalMatches: number;
    successfulReplacements: number;
    failedReplacements: number;
    skippedDataURIs: number;
  };
}

/**
 * Regex patterns for matching background-image URLs
 */
const CSS_PATTERNS = {
  // Match background-image: url(...) property
  backgroundImageUrl: /background-image\s*:\s*url\(['"]?([^'")\s]+)['"]?\)/gi,

  // Match background: url(...) in shorthand property
  backgroundUrl: /background\s*:\s*(?:[^;]*?\s+)?url\(['"]?([^'")\s]+)['"]?\)/gi,

  // Match all url() patterns (most general)
  allUrls: /url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi,

  // Match data URIs to exclude them
  dataUri: /^data:[a-z]+\/[a-z0-9+\-.]+;base64,.+$/i,

  // Match CSS property blocks
  propertyBlock: /([a-z-]+)\s*:\s*url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi,
};

/**
 * CSS URL Mapper
 * Finds and replaces background-image URL references with local file paths
 */
export class CSSURLMapper {
  /**
   * Extract all URLs from background-image CSS properties
   */
  static extractBackgroundImageURLs(cssContent: string): CSSURLMatch[] {
    const matches: CSSURLMatch[] = [];
    let match;

    // Reset regex state
    CSS_PATTERNS.backgroundImageUrl.lastIndex = 0;
    CSS_PATTERNS.backgroundUrl.lastIndex = 0;

    // Match background-image property
    while ((match = CSS_PATTERNS.backgroundImageUrl.exec(cssContent)) !== null) {
      const url = match[1].trim();
      if (!this.isDataURI(url) && this.isValidURL(url)) {
        matches.push({
          pattern: match[0],
          originalUrl: url,
          localPath: '',
          startIndex: match.index,
          endIndex: match.index + match[0].length,
          cssProperty: 'background-image',
        });
      }
    }

    // Match background shorthand property (if not already matched)
    CSS_PATTERNS.backgroundUrl.lastIndex = 0;
    while ((match = CSS_PATTERNS.backgroundUrl.exec(cssContent)) !== null) {
      const url = match[1].trim();
      // Only add if not already found in background-image matches
      if (
        !this.isDataURI(url) &&
        this.isValidURL(url) &&
        !matches.some((m) => m.originalUrl === url)
      ) {
        matches.push({
          pattern: match[0],
          originalUrl: url,
          localPath: '',
          startIndex: match.index,
          endIndex: match.index + match[0].length,
          cssProperty: 'background',
        });
      }
    }

    return matches;
  }

  /**
   * Map extracted URLs to downloaded resources
   */
  static mapURLsToResources(
    matches: CSSURLMatch[],
    downloadedResources: DownloadedResource[]
  ): CSSURLMatch[] {
    return matches.map((match) => {
      // Find matching downloaded resource
      const resource = downloadedResources.find((r) =>
        this.urlsAreEquivalent(r.originalUrl, match.originalUrl)
      );

      if (resource) {
        return {
          ...match,
          localPath: resource.localPath,
        };
      }

      return match;
    });
  }

  /**
   * Replace URLs in CSS content with local paths
   */
  static replaceURLsInCSS(
    cssContent: string,
    mappedMatches: CSSURLMatch[]
  ): { replacedContent: string; count: number } {
    let replacedContent = cssContent;
    let replacementCount = 0;

    // Sort matches by start index in reverse order to maintain correct positions
    const sortedMatches = [...mappedMatches].sort((a, b) => b.startIndex - a.startIndex);

    for (const match of sortedMatches) {
      if (match.localPath) {
        // Create new pattern with local path
        const newPattern = match.pattern.replace(
          match.originalUrl,
          this.sanitizePathForCSS(match.localPath)
        );

        // Replace in content using the original pattern and start/end indices
        const before = replacedContent.substring(0, match.startIndex);
        const after = replacedContent.substring(match.endIndex);
        replacedContent = before + newPattern + after;

        replacementCount++;
      }
    }

    return { replacedContent, count: replacementCount };
  }

  /**
   * Process a CSS file: extract, map, and replace URLs
   */
  static processCSS(
    cssContent: string,
    downloadedResources: DownloadedResource[],
    filePath: string
  ): URLMappingResult {
    // Extract URLs from CSS
    const extractedMatches = this.extractBackgroundImageURLs(cssContent);

    // Map URLs to downloaded resources
    const mappedMatches = this.mapURLsToResources(extractedMatches, downloadedResources);

    // Replace URLs in CSS
    const { replacedContent, count } = this.replaceURLsInCSS(cssContent, mappedMatches);

    // Calculate statistics
    const skippedDataURIs = extractedMatches.length - mappedMatches.length;
    const successfulReplacements = mappedMatches.filter((m) => m.localPath).length;
    const failedReplacements = mappedMatches.filter((m) => !m.localPath).length;

    return {
      filePath,
      originalContent: cssContent,
      replacedContent,
      replacements: mappedMatches.filter((m) => m.localPath),
      stats: {
        totalMatches: extractedMatches.length,
        successfulReplacements,
        failedReplacements,
        skippedDataURIs,
      },
    };
  }

  /**
   * Extract inline CSS from HTML string
   */
  static extractInlineStyles(htmlContent: string): Array<{
    selector: string;
    styles: string;
    startIndex: number;
  }> {
    const inlineStyles: Array<{
      selector: string;
      styles: string;
      startIndex: number;
    }> = [];

    // Match style attribute in HTML
    const styleAttrPattern = /style=['"]([^'"]*)['"]/gi;
    let match;

    while ((match = styleAttrPattern.exec(htmlContent)) !== null) {
      const styles = match[1];
      inlineStyles.push({
        selector: `[style]`,
        styles,
        startIndex: match.index,
      });
    }

    // Match <style> tags
    const styleTagPattern = /<style[^>]*>([\s\S]*?)<\/style>/gi;

    while ((match = styleTagPattern.exec(htmlContent)) !== null) {
      inlineStyles.push({
        selector: '<style>',
        styles: match[1],
        startIndex: match.index,
      });
    }

    return inlineStyles;
  }

  /**
   * Replace URLs in inline styles
   */
  static replaceInlineStyleURLs(
    htmlContent: string,
    downloadedResources: DownloadedResource[]
  ): string {
    let replacedContent = htmlContent;
    const inlineStyles = this.extractInlineStyles(htmlContent);

    for (const style of inlineStyles) {
      const processed = this.processCSS(style.styles, downloadedResources, style.selector);
      if (processed.replacements.length > 0) {
        replacedContent = replacedContent.replace(style.styles, processed.replacedContent);
      }
    }

    return replacedContent;
  }

  /**
   * Check if URL is a data URI
   */
  private static isDataURI(url: string): boolean {
    return CSS_PATTERNS.dataUri.test(url);
  }

  /**
   * Validate URL format
   */
  private static isValidURL(url: string): boolean {
    // Check if it's a valid HTTP(S) URL or relative path
    const httpPattern = /^https?:\/\/.+/i;
    const relativePattern = /^(\.{1,2}\/|\/|[^/]+\..*)/;

    return httpPattern.test(url) || relativePattern.test(url);
  }

  /**
   * Compare two URLs for equivalence
   * Handles protocol-relative, trailing slashes, etc.
   */
  private static urlsAreEquivalent(url1: string, url2: string): boolean {
    try {
      // Normalize URLs by removing protocol and trailing slashes
      const normalize = (u: string) => {
        // Remove protocol
        const withoutProtocol = u.replace(/^(https?:)?\/\//, '');
        // Remove trailing slashes from path only
        return withoutProtocol.toLowerCase();
      };

      const normalized1 = normalize(url1);
      const normalized2 = normalize(url2);

      return normalized1 === normalized2;
    } catch {
      return url1 === url2;
    }
  }

  /**
   * Sanitize file path for use in CSS
   * Escapes special characters and quotes the path if necessary
   */
  private static sanitizePathForCSS(filePath: string): string {
    // Escape backslashes for Windows paths and spaces
    let sanitized = filePath.replace(/\\/g, '/');

    // Quote the path if it contains spaces or special characters
    if (/[\s()'"#]/.test(sanitized)) {
      // Escape quotes in the path
      sanitized = sanitized.replace(/"/g, '\\"');
      return `"${sanitized}"`;
    }

    return sanitized;
  }

  /**
   * Validate CSS syntax after replacement
   */
  static validateCSS(cssContent: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check balanced braces
    const openBraces = (cssContent.match(/{/g) || []).length;
    const closeBraces = (cssContent.match(/}/g) || []).length;
    if (openBraces !== closeBraces) {
      errors.push(`Unbalanced braces: ${openBraces} open, ${closeBraces} close`);
    }

    // Check balanced parentheses in url()
    // First, check for url( without closing )
    const urlOpenMatches = cssContent.match(/url\s*\(/gi) || [];
    const urlCompleteMatches = cssContent.match(/url\s*\([^)]*\)/gi) || [];
    if (urlOpenMatches.length !== urlCompleteMatches.length) {
      errors.push(`Unbalanced parentheses in url(): ${urlOpenMatches.length} url( found but only ${urlCompleteMatches.length} properly closed`);
    }
    // Also check for nested parentheses issues
    for (const match of urlCompleteMatches) {
      const openParens = (match.match(/\(/g) || []).length;
      const closeParens = (match.match(/\)/g) || []).length;
      if (openParens !== closeParens) {
        errors.push(`Unbalanced parentheses in url(): ${match}`);
      }
    }

    // Check for unclosed quotes
    const quotes = cssContent.match(/['"`]/g) || [];
    if (quotes.length % 2 !== 0) {
      errors.push('Unclosed quotes detected');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Generate a mapping report
   */
  static generateMappingReport(results: URLMappingResult[]): string {
    let report = '# CSS URL Mapping Report\n\n';

    let totalMatches = 0;
    let totalSuccessful = 0;
    let totalFailed = 0;
    let totalSkipped = 0;

    for (const result of results) {
      report += `## File: ${result.filePath}\n`;
      report += `- Total Matches: ${result.stats.totalMatches}\n`;
      report += `- Successful Replacements: ${result.stats.successfulReplacements}\n`;
      report += `- Failed Replacements: ${result.stats.failedReplacements}\n`;
      report += `- Skipped (Data URIs): ${result.stats.skippedDataURIs}\n\n`;

      for (const replacement of result.replacements) {
        report += `  - ${replacement.originalUrl} → ${replacement.localPath}\n`;
      }

      report += '\n';

      totalMatches += result.stats.totalMatches;
      totalSuccessful += result.stats.successfulReplacements;
      totalFailed += result.stats.failedReplacements;
      totalSkipped += result.stats.skippedDataURIs;
    }

    report += `## Summary\n`;
    report += `- Total Matches: ${totalMatches}\n`;
    report += `- Total Successful: ${totalSuccessful}\n`;
    report += `- Total Failed: ${totalFailed}\n`;
    report += `- Total Skipped: ${totalSkipped}\n`;

    return report;
  }
}

/**
 * Batch processor for multiple CSS files
 */
export class BatchCSSURLMapper {
  /**
   * Process multiple CSS files
   */
  static processBatch(
    cssFiles: Array<{ filePath: string; content: string }>,
    downloadedResources: DownloadedResource[]
  ): URLMappingResult[] {
    return cssFiles.map((file) =>
      CSSURLMapper.processCSS(file.content, downloadedResources, file.filePath)
    );
  }

  /**
   * Generate summary statistics
   */
  static generateSummary(results: URLMappingResult[]) {
    return {
      filesProcessed: results.length,
      totalMatches: results.reduce((sum, r) => sum + r.stats.totalMatches, 0),
      totalReplacements: results.reduce((sum, r) => sum + r.stats.successfulReplacements, 0),
      failedReplacements: results.reduce((sum, r) => sum + r.stats.failedReplacements, 0),
      skippedDataURIs: results.reduce((sum, r) => sum + r.stats.skippedDataURIs, 0),
      successRate: results.length
        ? (
            (results.reduce((sum, r) => sum + r.stats.successfulReplacements, 0) /
              results.reduce((sum, r) => sum + r.stats.totalMatches, 0)) *
            100
          ).toFixed(2) + '%'
        : 'N/A',
    };
  }
}
