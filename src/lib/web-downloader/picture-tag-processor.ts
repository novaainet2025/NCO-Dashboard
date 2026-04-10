/**
import { Check, Image, Map, Quote, Replace, Split } from 'lucide-react';

 * Picture Tag Processor for HTML
 * Processes <picture> and <source> tags to extract image URLs from srcset and src attributes,
 * maps them to local files, and returns updated HTML
 *
 * Handles:
 * - <picture> elements with multiple <source> tags
 * - srcset attributes with pixel density (1x, 2x) and media query descriptors
 * - src attributes on <img> fallback elements
 * - Relative and absolute URLs
 * - Data URIs (preserved as-is)
 */

import type { DownloadedResource } from './types';

/**
 * Represents an extracted image URL from srcset or src attribute
 */
export interface ExtractedImageURL {
  url: string;
  descriptor?: string; // "1x", "2x", "320w", etc.
  type: 'srcset' | 'src';
  elementTag: 'source' | 'img';
  parentPictureId?: string;
}

/**
 * Represents a single srcset entry after parsing
 */
export interface SrcsetEntry {
  url: string;
  descriptor: string; // "1x", "2x", "320w", "320w 2x", etc.
}

/**
 * Represents a matched picture/source element structure
 */
export interface PictureElementMatch {
  id: string;
  originalHTML: string;
  startIndex: number;
  endIndex: number;
  sources: SourceElementData[];
  imgFallback: ImgElementData | null;
}

/**
 * Represents extracted data from a <source> element
 */
export interface SourceElementData {
  originalHTML: string;
  attributes: {
    srcset?: string;
    src?: string;
    type?: string;
    media?: string;
    sizes?: string;
  };
  extractedURLs: ExtractedImageURL[];
}

/**
 * Represents extracted data from an <img> element
 */
export interface ImgElementData {
  originalHTML: string;
  attributes: {
    src?: string;
    srcset?: string;
    alt?: string;
    sizes?: string;
  };
  extractedURLs: ExtractedImageURL[];
}

/**
 * Result of processing HTML for picture elements
 */
export interface PictureProcessingResult {
  originalHTML: string;
  processedHTML: string;
  pictures: Array<{
    id: string;
    sources: Array<{
      originalUrl: string;
      localPath: string;
      descriptor?: string;
      type: 'srcset' | 'src';
    }>;
    imgFallback?: {
      originalUrl: string;
      localPath: string;
      descriptor?: string;
    };
  }>;
  stats: {
    totalPictureElements: number;
    totalSourceElements: number;
    totalImageURLs: number;
    successfulMappings: number;
    failedMappings: number;
    skippedDataURIs: number;
  };
}

/**
 * Picture Tag Processor
 * Extracts and maps image URLs from picture and source tags
 */
export class PictureTagProcessor {
  /**
   * Parse srcset string into individual entries
   * "image.jpg 1x, image@2x.jpg 2x" -> [{url: "image.jpg", descriptor: "1x"}, ...]
   */
  static parseSrcset(srcsetString: string): SrcsetEntry[] {
    if (!srcsetString || typeof srcsetString !== 'string') {
      return [];
    }

    const entries: SrcsetEntry[] = [];
    const parts = srcsetString.split(',');

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;

      // Split URL from descriptor (descriptor is optional)
      const tokens = trimmed.split(/\s+/);
      if (tokens.length === 0) continue;

      const url = tokens[0];
      const descriptor = tokens.slice(1).join(' ') || '1x'; // Default to 1x if no descriptor

      entries.push({ url, descriptor });
    }

    return entries;
  }

  /**
   * Extract all image URLs from a srcset attribute
   */
  static extractURLsFromSrcset(srcset: string): ExtractedImageURL[] {
    const entries = this.parseSrcset(srcset);
    return entries.map((entry) => ({
      url: entry.url,
      descriptor: entry.descriptor,
      type: 'srcset',
      elementTag: 'source',
    }));
  }

  /**
   * Extract all image URLs from a src attribute
   */
  static extractURLsFromSrc(src: string, elementTag: 'source' | 'img'): ExtractedImageURL[] {
    if (!src || typeof src !== 'string') {
      return [];
    }

    return [
      {
        url: src.trim(),
        type: 'src',
        elementTag,
      },
    ];
  }

  /**
   * Extract attributes from an HTML element string
   */
  private static extractAttributes(elementHTML: string): Record<string, string> {
    const attributes: Record<string, string> = {};
    const attrPattern = /(\w+)=["']([^"']*)["']/gi;

    let match;
    while ((match = attrPattern.exec(elementHTML)) !== null) {
      attributes[match[1].toLowerCase()] = match[2];
    }

    return attributes;
  }

  /**
   * Find all <picture> elements in HTML
   */
  static extractPictureElements(html: string): PictureElementMatch[] {
    const pictureMatches: PictureElementMatch[] = [];
    const picturePattern = /<picture[^>]*>([\s\S]*?)<\/picture>/gi;

    let match;
    let pictureIndex = 0;

    while ((match = picturePattern.exec(html)) !== null) {
      const pictureHTML = match[0];
      const pictureContent = match[1];
      const pictureId = `picture-${pictureIndex++}`;

      const sources: SourceElementData[] = [];
      let imgFallback: ImgElementData | null = null;

      // Extract <source> elements
      const sourcePattern = /<source[^>]*>/gi;
      let sourceMatch;

      while ((sourceMatch = sourcePattern.exec(pictureContent)) !== null) {
        const sourceHTML = sourceMatch[0];
        const attrs = this.extractAttributes(sourceHTML);

        const extractedURLs: ExtractedImageURL[] = [];

        // Extract URLs from srcset
        if (attrs.srcset) {
          const srcsetURLs = this.extractURLsFromSrcset(attrs.srcset);
          extractedURLs.push(...srcsetURLs);
        }

        // Extract URLs from src
        if (attrs.src) {
          const srcURLs = this.extractURLsFromSrc(attrs.src, 'source');
          extractedURLs.push(...srcURLs);
        }

        sources.push({
          originalHTML: sourceHTML,
          attributes: {
            srcset: attrs.srcset,
            src: attrs.src,
            type: attrs.type,
            media: attrs.media,
            sizes: attrs.sizes,
          },
          extractedURLs,
        });
      }

      // Extract <img> fallback element
      const imgPattern = /<img[^>]*>/gi;
      let imgMatch;

      while ((imgMatch = imgPattern.exec(pictureContent)) !== null) {
        const imgHTML = imgMatch[0];
        const attrs = this.extractAttributes(imgHTML);

        const extractedURLs: ExtractedImageURL[] = [];

        // Extract URLs from srcset
        if (attrs.srcset) {
          const srcsetURLs = this.extractURLsFromSrcset(attrs.srcset);
          extractedURLs.push(...srcsetURLs);
        }

        // Extract URLs from src
        if (attrs.src) {
          const srcURLs = this.extractURLsFromSrc(attrs.src, 'img');
          extractedURLs.push(...srcURLs);
        }

        imgFallback = {
          originalHTML: imgHTML,
          attributes: {
            src: attrs.src,
            srcset: attrs.srcset,
            alt: attrs.alt,
            sizes: attrs.sizes,
          },
          extractedURLs,
        };

        break; // Only one img per picture
      }

      pictureMatches.push({
        id: pictureId,
        originalHTML: pictureHTML,
        startIndex: match.index,
        endIndex: match.index + pictureHTML.length,
        sources,
        imgFallback,
      });
    }

    return pictureMatches;
  }

  /**
   * Check if URL is a data URI
   */
  private static isDataURI(url: string): boolean {
    if (!url) return false;
    const dataURIPattern = /^data:[a-z]+\/[a-z0-9+\-.]+;base64,.+$/i;
    return dataURIPattern.test(url);
  }

  /**
   * Validate URL format
   */
  private static isValidURL(url: string): boolean {
    if (!url) return false;

    // Check if it's a valid HTTP(S) URL or relative path
    const httpPattern = /^https?:\/\/.+/i;
    const relativePattern = /^(\.{1,2}\/|\/|[^/]+\..*)/;

    return httpPattern.test(url) || relativePattern.test(url);
  }

  /**
   * Compare two URLs for equivalence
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
   * Map extracted URLs to downloaded resources
   */
  static mapURLsToResources(
    extractedURLs: ExtractedImageURL[],
    downloadedResources: DownloadedResource[]
  ): Array<ExtractedImageURL & { localPath: string | null }> {
    return extractedURLs.map((extractedURL) => {
      // Skip data URIs
      if (this.isDataURI(extractedURL.url)) {
        return {
          ...extractedURL,
          localPath: null,
        };
      }

      // Find matching downloaded resource
      const resource = downloadedResources.find((r) =>
        this.urlsAreEquivalent(r.originalUrl, extractedURL.url)
      );

      return {
        ...extractedURL,
        localPath: resource?.localPath || null,
      };
    });
  }

  /**
   * Rebuild srcset string with mapped URLs
   */
  static rebuildSrcset(
    originalSrcset: string,
    mappedURLs: Array<ExtractedImageURL & { localPath: string | null }>
  ): string {
    const entries = this.parseSrcset(originalSrcset);

    const newEntries = entries.map((entry) => {
      const mapped = mappedURLs.find((u) => this.urlsAreEquivalent(u.url, entry.url));

      if (mapped?.localPath) {
        const sanitizedPath = this.sanitizePathForHTML(mapped.localPath);
        return `${sanitizedPath} ${mapped.descriptor}`;
      }

      // Return original if no mapping found
      return `${entry.url} ${entry.descriptor}`;
    });

    return newEntries.join(', ');
  }

  /**
   * Rebuild src attribute with mapped URL
   */
  static rebuildSrc(
    originalSrc: string,
    mappedURLs: Array<ExtractedImageURL & { localPath: string | null }>
  ): string {
    const mapped = mappedURLs.find((u) => this.urlsAreEquivalent(u.url, originalSrc));

    if (mapped?.localPath) {
      return this.sanitizePathForHTML(mapped.localPath);
    }

    // Return original if no mapping found
    return originalSrc;
  }

  /**
   * Rebuild <source> element with mapped URLs
   */
  static rebuildSourceElement(
    sourceData: SourceElementData,
    downloadedResources: DownloadedResource[]
  ): string {
    const mappedURLs = this.mapURLsToResources(sourceData.extractedURLs, downloadedResources);

    let rebuiltHTML = '<source';

    // Add media attribute if present
    if (sourceData.attributes.media) {
      rebuiltHTML += ` media="${sourceData.attributes.media}"`;
    }

    // Rebuild srcset if present
    if (sourceData.attributes.srcset) {
      const newSrcset = this.rebuildSrcset(sourceData.attributes.srcset, mappedURLs);
      rebuiltHTML += ` srcset="${newSrcset}"`;
    }

    // Rebuild src if present (alternative to srcset)
    if (sourceData.attributes.src && !sourceData.attributes.srcset) {
      const newSrc = this.rebuildSrc(sourceData.attributes.src, mappedURLs);
      rebuiltHTML += ` src="${newSrc}"`;
    }

    // Add type attribute if present
    if (sourceData.attributes.type) {
      rebuiltHTML += ` type="${sourceData.attributes.type}"`;
    }

    // Add sizes attribute if present
    if (sourceData.attributes.sizes) {
      rebuiltHTML += ` sizes="${sourceData.attributes.sizes}"`;
    }

    rebuiltHTML += ' />';

    return rebuiltHTML;
  }

  /**
   * Rebuild <img> element with mapped URLs
   */
  static rebuildImgElement(
    imgData: ImgElementData,
    downloadedResources: DownloadedResource[]
  ): string {
    const mappedURLs = this.mapURLsToResources(imgData.extractedURLs, downloadedResources);

    let rebuiltHTML = '<img';

    // Rebuild src if present
    if (imgData.attributes.src) {
      const newSrc = this.rebuildSrc(imgData.attributes.src, mappedURLs);
      rebuiltHTML += ` src="${newSrc}"`;
    }

    // Rebuild srcset if present
    if (imgData.attributes.srcset) {
      const newSrcset = this.rebuildSrcset(imgData.attributes.srcset, mappedURLs);
      rebuiltHTML += ` srcset="${newSrcset}"`;
    }

    // Add other attributes
    if (imgData.attributes.alt) {
      rebuiltHTML += ` alt="${imgData.attributes.alt}"`;
    }

    if (imgData.attributes.sizes) {
      rebuiltHTML += ` sizes="${imgData.attributes.sizes}"`;
    }

    rebuiltHTML += ' />';

    return rebuiltHTML;
  }

  /**
   * Rebuild <picture> element with mapped URLs
   */
  static rebuildPictureElement(
    pictureData: PictureElementMatch,
    downloadedResources: DownloadedResource[]
  ): string {
    let rebuiltHTML = '<picture>';

    // Rebuild all source elements
    for (const sourceData of pictureData.sources) {
      rebuiltHTML += this.rebuildSourceElement(sourceData, downloadedResources);
    }

    // Rebuild img fallback
    if (pictureData.imgFallback) {
      rebuiltHTML += this.rebuildImgElement(pictureData.imgFallback, downloadedResources);
    }

    rebuiltHTML += '</picture>';

    return rebuiltHTML;
  }

  /**
   * Process HTML to extract and map picture elements
   */
  static processHTML(
    html: string,
    downloadedResources: DownloadedResource[]
  ): PictureProcessingResult {
    const pictures = this.extractPictureElements(html);
    let processedHTML = html;

    const pictureResults: Array<{
      id: string;
      sources: Array<{
        originalUrl: string;
        localPath: string;
        descriptor?: string;
        type: 'srcset' | 'src';
      }>;
      imgFallback?: {
        originalUrl: string;
        localPath: string;
        descriptor?: string;
      };
    }> = [];

    let totalImageURLs = 0;
    let successfulMappings = 0;
    let failedMappings = 0;
    let skippedDataURIs = 0;

    // Sort by start index in reverse to maintain correct positions
    const sortedPictures = [...pictures].sort((a, b) => b.startIndex - a.startIndex);

    for (const pictureData of sortedPictures) {
      const rebuiltPicture = this.rebuildPictureElement(pictureData, downloadedResources);

      // Replace in HTML
      const before = processedHTML.substring(0, pictureData.startIndex);
      const after = processedHTML.substring(pictureData.endIndex);
      processedHTML = before + rebuiltPicture + after;

      // Collect statistics and results
      const pictureResult: {
        id: string;
        sources: Array<{
          originalUrl: string;
          localPath: string;
          descriptor?: string;
          type: 'srcset' | 'src';
        }>;
        imgFallback?: {
          originalUrl: string;
          localPath: string;
          descriptor?: string;
        };
      } = {
        id: pictureData.id,
        sources: [],
      };

      for (const sourceData of pictureData.sources) {
        const mappedURLs = this.mapURLsToResources(sourceData.extractedURLs, downloadedResources);

        for (const mappedURL of mappedURLs) {
          totalImageURLs++;

          if (this.isDataURI(mappedURL.url)) {
            skippedDataURIs++;
          } else if (mappedURL.localPath) {
            successfulMappings++;
            pictureResult.sources.push({
              originalUrl: mappedURL.url,
              localPath: mappedURL.localPath,
              descriptor: mappedURL.descriptor,
              type: mappedURL.type,
            });
          } else {
            failedMappings++;
            pictureResult.sources.push({
              originalUrl: mappedURL.url,
              localPath: mappedURL.url, // Return original URL if not mapped
              descriptor: mappedURL.descriptor,
              type: mappedURL.type,
            });
          }
        }
      }

      // Process img fallback
      if (pictureData.imgFallback) {
        const mappedURLs = this.mapURLsToResources(
          pictureData.imgFallback.extractedURLs,
          downloadedResources
        );

        for (const mappedURL of mappedURLs) {
          totalImageURLs++;

          if (this.isDataURI(mappedURL.url)) {
            skippedDataURIs++;
          } else if (mappedURL.localPath) {
            successfulMappings++;
            const fallbackData: typeof pictureResult.imgFallback = {
              originalUrl: mappedURL.url,
              localPath: mappedURL.localPath,
              descriptor: mappedURL.descriptor,
            };
            pictureResult.imgFallback = fallbackData;
          } else {
            failedMappings++;
          }
        }
      }

      pictureResults.push(pictureResult);
    }

    return {
      originalHTML: html,
      processedHTML,
      pictures: pictureResults,
      stats: {
        totalPictureElements: pictures.length,
        totalSourceElements: pictures.reduce((sum, p) => sum + p.sources.length, 0),
        totalImageURLs,
        successfulMappings,
        failedMappings,
        skippedDataURIs,
      },
    };
  }

  /**
   * Sanitize file path for use in HTML
   */
  private static sanitizePathForHTML(filePath: string): string {
    // Escape backslashes for Windows paths
    let sanitized = filePath.replace(/\\/g, '/');

    // Quote the path if it contains spaces or special characters
    if (/[\s'"#]/.test(sanitized)) {
      // Escape quotes in the path
      sanitized = sanitized.replace(/"/g, '&quot;');
      return sanitized;
    }

    return sanitized;
  }

  /**
   * Generate a processing report
   */
  static generateReport(result: PictureProcessingResult): string {
    let report = '# Picture Tag Processing Report\n\n';

    report += `## Summary\n`;
    report += `- Total Picture Elements: ${result.stats.totalPictureElements}\n`;
    report += `- Total Source Elements: ${result.stats.totalSourceElements}\n`;
    report += `- Total Image URLs: ${result.stats.totalImageURLs}\n`;
    report += `- Successful Mappings: ${result.stats.successfulMappings}\n`;
    report += `- Failed Mappings: ${result.stats.failedMappings}\n`;
    report += `- Skipped (Data URIs): ${result.stats.skippedDataURIs}\n\n`;

    const successRate =
      result.stats.totalImageURLs > 0
        ? (
            ((result.stats.successfulMappings + result.stats.skippedDataURIs) /
              result.stats.totalImageURLs) *
            100
          ).toFixed(2) + '%'
        : 'N/A';

    report += `- Success Rate: ${successRate}\n\n`;

    report += `## Picture Details\n`;
    for (const picture of result.pictures) {
      report += `\n### ${picture.id}\n`;

      if (picture.sources.length > 0) {
        report += `#### Sources\n`;
        for (const source of picture.sources) {
          report += `- ${source.originalUrl}\n`;
          report += `  - Type: ${source.type}\n`;
          if (source.descriptor) {
            report += `  - Descriptor: ${source.descriptor}\n`;
          }
          report += `  - Mapped to: ${source.localPath}\n`;
        }
      }

      if (picture.imgFallback) {
        report += `#### Image Fallback\n`;
        report += `- ${picture.imgFallback.originalUrl}\n`;
        report += `  - Mapped to: ${picture.imgFallback.localPath}\n`;
        if (picture.imgFallback.descriptor) {
          report += `  - Descriptor: ${picture.imgFallback.descriptor}\n`;
        }
      }
    }

    return report;
  }
}

/**
 * Batch processor for HTML files containing picture elements
 */
export class BatchPictureTagProcessor {
  /**
   * Process multiple HTML files
   */
  static processBatch(
    htmlFiles: Array<{ filePath: string; content: string }>,
    downloadedResources: DownloadedResource[]
  ): PictureProcessingResult[] {
    return htmlFiles.map((file) =>
      PictureTagProcessor.processHTML(file.content, downloadedResources)
    );
  }

  /**
   * Generate summary statistics across multiple files
   */
  static generateSummary(results: PictureProcessingResult[]) {
    return {
      filesProcessed: results.length,
      totalPictureElements: results.reduce((sum, r) => sum + r.stats.totalPictureElements, 0),
      totalSourceElements: results.reduce((sum, r) => sum + r.stats.totalSourceElements, 0),
      totalImageURLs: results.reduce((sum, r) => sum + r.stats.totalImageURLs, 0),
      successfulMappings: results.reduce((sum, r) => sum + r.stats.successfulMappings, 0),
      failedMappings: results.reduce((sum, r) => sum + r.stats.failedMappings, 0),
      skippedDataURIs: results.reduce((sum, r) => sum + r.stats.skippedDataURIs, 0),
      successRate:
        results.reduce((sum, r) => sum + r.stats.totalImageURLs, 0) > 0
          ? (
              (results.reduce((sum, r) => sum + r.stats.successfulMappings, 0) /
                results.reduce((sum, r) => sum + r.stats.totalImageURLs, 0)) *
              100
            ).toFixed(2) + '%'
          : 'N/A',
    };
  }
}
