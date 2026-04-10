/**
import { Filter, Image, Map, Replace, Split } from 'lucide-react';

import { systemLogger } from '../logger';
 * Srcset URL Fixer
 * Replaces external URLs in srcset attributes with local paths
 * while preserving image descriptors (pixel density, width, height)
 */

/**
 * Image descriptor types in srcset
 * Examples:
 * - "image.jpg 1x" - pixel density descriptor
 * - "image.jpg 2x" - pixel density descriptor
 * - "image.jpg 480w" - width descriptor
 * - "image.jpg 800w, image2.jpg 1200w" - multiple width descriptors
 */
interface SrcsetImage {
  url: string;
  descriptor?: string; // e.g., "1x", "2x", "480w", "800w"
}

/**
 * Parses a srcset attribute value into individual image entries with their descriptors
 *
 * @param srcset - The srcset attribute value (e.g., "img1.jpg 1x, img2.jpg 2x")
 * @returns Array of objects with url and optional descriptor
 *
 * @example
 * parseSrcset("image-small.jpg 480w, image-large.jpg 1200w")
 * // Returns:
 * // [
 * //   { url: 'image-small.jpg', descriptor: '480w' },
 * //   { url: 'image-large.jpg', descriptor: '1200w' }
 * // ]
 */
export function parseSrcset(srcset: string): SrcsetImage[] {
  const images: SrcsetImage[] = [];

  // Split by comma to get individual image entries
  const entries = srcset
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  for (const entry of entries) {
    // Split by whitespace to separate URL from descriptor
    // URL is the first part, descriptor (if exists) is everything after the last space
    const parts = entry.trim().split(/\s+/);

    if (parts.length === 0) continue;

    const url = parts[0];
    const descriptor = parts.length > 1 ? parts[parts.length - 1] : undefined;

    // Validate descriptor format if present
    // Valid descriptors: "1x", "2x", "3x", etc. (pixel density) or "480w", "800w", etc. (width)
    // Also support "h" for height descriptor (less common but valid in spec)
    if (descriptor && /^(\d+(\.\d+)?[x]|[0-9]+w|[0-9]+h)$/.test(descriptor)) {
      images.push({ url, descriptor });
    } else if (!descriptor) {
      // No descriptor is valid (just URL)
      images.push({ url });
    } else {
      // Invalid descriptor format - treat entire entry as URL for backward compatibility
      images.push({ url: entry });
    }
  }

  return images;
}

/**
 * Builds a srcset string from parsed image entries
 *
 * @param images - Array of image objects with url and optional descriptor
 * @returns Properly formatted srcset string
 *
 * @example
 * buildSrcset([
 *   { url: '/images/small.jpg', descriptor: '480w' },
 *   { url: '/images/large.jpg', descriptor: '1200w' }
 * ])
 * // Returns: "/images/small.jpg 480w, /images/large.jpg 1200w"
 */
export function buildSrcset(images: SrcsetImage[]): string {
  return images
    .map((img) => {
      if (img.descriptor) {
        return `${img.url} ${img.descriptor}`;
      }
      return img.url;
    })
    .join(', ');
}

/**
 * Fixes srcset URLs in HTML by replacing external URLs with local paths
 *
 * This function:
 * 1. Finds all srcset attributes in img and source elements
 * 2. Parses each srcset to extract URLs and descriptors
 * 3. Replaces URLs using the provided urlMap
 * 4. Preserves all image descriptors (1x, 2x, 480w, 800w, etc.)
 * 5. Reconstructs the srcset attribute with replaced URLs
 *
 * @param html - The HTML content containing srcset attributes
 * @param urlMap - Map of original URLs to local paths
 * @returns HTML with updated srcset attributes
 *
 * @example
 * const html = `<img src="image.jpg" srcset="https://example.com/image-small.jpg 480w, https://example.com/image-large.jpg 1200w" alt="Example">`;
 * const urlMap = new Map([
 *   ['https://example.com/image-small.jpg', '/downloads/image-small.jpg'],
 *   ['https://example.com/image-large.jpg', '/downloads/image-large.jpg']
 * ]);
 * const result = fixSrcsetUrls(html, urlMap);
 * // Result: `<img src="image.jpg" srcset="/downloads/image-small.jpg 480w, /downloads/image-large.jpg 1200w" alt="Example">`
 */
export function fixSrcsetUrls(html: string, urlMap: Map<string, string>): string {
  if (!html || urlMap.size === 0) {
    return html;
  }

  // Regular expression to find srcset attributes in HTML
  // Matches: srcset="..." or srcset='...'
  // Captured group 1: the attribute value (without quotes)
  const srcsetRegex = /srcset\s*=\s*["']([^"']+)["']/gi;

  return html.replace(srcsetRegex, (match, srcsetValue) => {
    try {
      // Parse the srcset value into individual image entries
      const images = parseSrcset(srcsetValue);

      // Replace URLs using the urlMap
      const replacedImages = images.map((img) => {
        // Try to find exact match in urlMap
        if (urlMap.has(img.url)) {
          return {
            ...img,
            url: urlMap.get(img.url)!,
          };
        }

        // Try normalized URL (with/without trailing slashes, protocol variants)
        const normalizedUrl = normalizeUrlForMatching(img.url);
        for (const [originalUrl, localPath] of urlMap.entries()) {
          if (normalizeUrlForMatching(originalUrl) === normalizedUrl) {
            return {
              ...img,
              url: localPath,
            };
          }
        }

        // No match found, return original
        return img;
      });

      // Rebuild the srcset string
      const newSrcsetValue = buildSrcset(replacedImages);

      // Preserve the original quote style from the match
      const quoteChar = match.includes('"') ? '"' : "'";
      return `srcset=${quoteChar}${newSrcsetValue}${quoteChar}`;
    } catch (error) {
      // If parsing fails, return original match
      systemLogger.warn(`Failed to parse srcset: ${srcsetValue}`, error);
      return match;
    }
  });
}

/**
 * Normalizes URLs for comparison purposes
 * Handles protocol variants, trailing slashes, and URL encoding
 *
 * @param url - URL to normalize
 * @returns Normalized URL string
 */
function normalizeUrlForMatching(url: string): string {
  try {
    // Parse as URL to handle query parameters and fragments
    const urlObj = new URL(url);

    // Remove hash and normalize
    urlObj.hash = '';

    // Normalize pathname
    let pathname = urlObj.pathname;
    // Remove trailing slash for consistency (except root)
    if (pathname !== '/' && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }

    return `${urlObj.hostname}${pathname}${urlObj.search}`;
  } catch {
    // If not a valid URL, perform basic string normalization
    return url
      .replace(/^https?:\/\//, '') // Remove protocol
      .replace(/\/$/, '') // Remove trailing slash
      .toLowerCase();
  }
}

/**
 * Extracts all srcset URLs from HTML for downloading
 *
 * Useful for identifying which image URLs need to be downloaded
 *
 * @param html - HTML content
 * @returns Set of unique URLs found in srcset attributes
 *
 * @example
 * const html = `<img srcset="img1.jpg 1x, img2.jpg 2x">`;
 * const urls = extractSrcsetUrls(html);
 * // Returns: Set { 'img1.jpg', 'img2.jpg' }
 */
export function extractSrcsetUrls(html: string): Set<string> {
  const urls = new Set<string>();
  const srcsetRegex = /srcset\s*=\s*["']([^"']+)["']/gi;

  let match;
  while ((match = srcsetRegex.exec(html)) !== null) {
    const srcsetValue = match[1];
    const images = parseSrcset(srcsetValue);
    images.forEach((img) => urls.add(img.url));
  }

  return urls;
}

/**
 * Validates a srcset attribute value
 *
 * @param srcset - Srcset attribute value
 * @returns true if srcset is valid, false otherwise
 *
 * @example
 * validateSrcset("image-small.jpg 480w, image-large.jpg 1200w") // true
 * validateSrcset("invalid srcset format @#$%") // false
 */
export function validateSrcset(srcset: string): boolean {
  if (!srcset || typeof srcset !== 'string') {
    return false;
  }

  try {
    const images = parseSrcset(srcset);
    return images.length > 0 && images.every((img) => img.url && img.url.length > 0);
  } catch {
    return false;
  }
}

/**
 * Converts relative URLs in srcset to absolute URLs
 *
 * @param srcset - Srcset attribute value
 * @param baseUrl - Base URL for resolving relative URLs
 * @returns Srcset with absolute URLs
 *
 * @example
 * resolveSrcsetUrls("image-small.jpg 480w, image-large.jpg 1200w", "https://example.com/images/")
 * // Returns: "https://example.com/images/image-small.jpg 480w, https://example.com/images/image-large.jpg 1200w"
 */
export function resolveSrcsetUrls(srcset: string, baseUrl: string): string {
  try {
    const images = parseSrcset(srcset);
    const resolvedImages = images.map((img) => ({
      ...img,
      url: new URL(img.url, baseUrl).href,
    }));
    return buildSrcset(resolvedImages);
  } catch (error) {
    systemLogger.warn(`Failed to resolve srcset URLs: ${srcset}`, error);
    return srcset;
  }
}

/**
 * Filters srcset to only include images matching certain criteria
 *
 * Useful for removing duplicate resolutions or width variants
 *
 * @param srcset - Srcset attribute value
 * @param filter - Filter function receiving SrcsetImage
 * @returns Filtered srcset string
 *
 * @example
 * // Keep only 1x, 2x density descriptors
 * filterSrcset("image-1x.jpg 1x, image-2x.jpg 2x, image-small.jpg 480w",
 *   img => img.descriptor?.endsWith('x'))
 * // Returns: "image-1x.jpg 1x, image-2x.jpg 2x"
 */
export function filterSrcset(srcset: string, filter: (img: SrcsetImage) => boolean): string {
  const images = parseSrcset(srcset);
  const filtered = images.filter(filter);
  return buildSrcset(filtered);
}
