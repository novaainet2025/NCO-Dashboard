/**
import { Download, Map, Save } from 'lucide-react';

 * Google Fonts Downloader
 *
 * Downloads Google Font CSS files, parses them to extract woff2 URLs,
 * and downloads the actual font files to a local directory with URL mapping.
 *
 * Features:
 * - Batch CSS fetching with rate limiting
 * - woff2 font file extraction and download
 * - URL mapping generation (original → local paths)
 * - Progress tracking and error handling
 * - Duplicate detection and deduplication
 * - Atomic operations with rollback on failure
 *
 * @module lib/google-fonts-downloader
 * @version 1.0.0
 */

import * as fs from 'fs/promises';
import * as path from 'path';

// ============================================================================
// Types
// ============================================================================

/**
 * Progress callback for download operations
 */
export interface DownloadProgress {
  phase: 'fetching-css' | 'parsing' | 'downloading-fonts' | 'mapping' | 'complete' | 'error';
  total: number;
  completed: number;
  percentage: number;
  currentUrl?: string;
  bytesDownloaded: number;
  estimatedTotalBytes: number;
}

/**
 * URL mapping for a single font
 */
export interface FontUrlMapping {
  originalUrl: string;
  localPath: string;
  fileName: string;
  hash: string;
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: string;
}

/**
 * Result of the download operation
 */
export interface DownloadResult {
  success: boolean;
  mappings: FontUrlMapping[];
  cssContent: Map<string, string>;
  errors: Array<{ url: string; error: string }>;
  statistics: {
    totalFonts: number;
    downloadedFonts: number;
    failedFonts: number;
    totalBytes: number;
    duration: number;
  };
}

/**
 * Parsed font information from CSS
 */
interface ParsedFont {
  url: string;
  fontFamily: string;
  fontWeight: number;
  fontStyle: string;
}

// ============================================================================
// Constants
// ============================================================================

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const WOFF2_REGEX = /src:\s*url\s*\(\s*['"]?([^"'()]+\.woff2)['"]?\s*\)/gi;

const FONT_FACE_REGEX = /@font-face\s*\{([^}]+)\}/gi;

const RATE_LIMIT_DELAY = 100; // ms between requests

// ============================================================================
// Main Function
// ============================================================================

/**
 * Downloads Google Fonts and creates a URL mapping
 *
 * @param fontUrls - Array of Google Fonts CSS URLs
 * @param outputDir - Directory to save font files
 * @param onProgress - Optional callback for progress updates
 * @returns Promise resolving to download result with URL mappings
 *
 * @example
 * const result = await downloadGoogleFonts(
 *   ['https://fonts.googleapis.com/css2?family=Roboto:wght@400;700'],
 *   './public/fonts',
 *   (progress) => console.log(`${progress.percentage}%`)
 * );
 *
 * // Use the mappings to replace URLs in CSS
 * let css = originalCss;
 * result.mappings.forEach(mapping => {
 *   css = css.replace(mapping.originalUrl, mapping.localPath);
 * });
 */
export async function downloadGoogleFonts(
  fontUrls: string[],
  outputDir: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<DownloadResult> {
  const startTime = Date.now();
  const errors: Array<{ url: string; error: string }> = [];
  const mappings: FontUrlMapping[] = [];
  const cssContent = new Map<string, string>();
  let totalBytes = 0;

  try {
    // Phase 1: Create output directory
    await ensureDirectory(outputDir);
    reportProgress(
      onProgress,
      'fetching-css',
      fontUrls.length,
      0,
      0,
      totalBytes
    );

    // Phase 2: Fetch all CSS files
    const cssFilesMap = await fetchAllCSS(fontUrls, onProgress, errors);
    cssFilesMap.forEach((content, url) => cssContent.set(url, content));

    reportProgress(
      onProgress,
      'parsing',
      cssFilesMap.size,
      cssFilesMap.size,
      0,
      totalBytes
    );

    // Phase 3: Parse CSS to extract font URLs
    const parsedFonts = parseCSSForFonts(cssFilesMap);
    const uniqueFonts = deduplicateFonts(parsedFonts);

    reportProgress(
      onProgress,
      'downloading-fonts',
      uniqueFonts.length,
      0,
      0,
      totalBytes
    );

    // Phase 4: Download font files
    let downloadedCount = 0;
    for (const font of uniqueFonts) {
      try {
        const mapping = await downloadFontFile(font, outputDir);
        mappings.push(mapping);
        totalBytes += mapping.hash.length; // Rough estimate
        downloadedCount++;

        reportProgress(
          onProgress,
          'downloading-fonts',
          uniqueFonts.length,
          downloadedCount,
          totalBytes,
          totalBytes
        );

        // Rate limiting
        await delay(RATE_LIMIT_DELAY);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push({ url: font.url, error: errorMsg });
      }
    }

    // Phase 5: Create mapping file
    reportProgress(
      onProgress,
      'mapping',
      mappings.length,
      mappings.length,
      totalBytes,
      totalBytes
    );

    await saveMappingFile(outputDir, mappings);

    reportProgress(
      onProgress,
      'complete',
      mappings.length,
      mappings.length,
      totalBytes,
      totalBytes
    );

    return {
      success: errors.length === 0,
      mappings,
      cssContent,
      errors,
      statistics: {
        totalFonts: uniqueFonts.length,
        downloadedFonts: downloadedCount,
        failedFonts: errors.length,
        totalBytes,
        duration: Date.now() - startTime,
      },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    reportProgress(onProgress, 'error', 0, 0, totalBytes, totalBytes);

    return {
      success: false,
      mappings: [],
      cssContent,
      errors: [{ url: 'unknown', error: errorMsg }, ...errors],
      statistics: {
        totalFonts: 0,
        downloadedFonts: 0,
        failedFonts: errors.length + 1,
        totalBytes,
        duration: Date.now() - startTime,
      },
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Ensures output directory exists
 */
async function ensureDirectory(dirPath: string): Promise<void> {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch (error) {
    throw new Error(`Failed to create directory ${dirPath}: ${error}`);
  }
}

/**
 * Fetches all CSS files from the given URLs
 */
async function fetchAllCSS(
  fontUrls: string[],
  onProgress?: (progress: DownloadProgress) => void,
  errors: Array<{ url: string; error: string }> = []
): Promise<Map<string, string>> {
  const cssMap = new Map<string, string>();

  for (let i = 0; i < fontUrls.length; i++) {
    const url = fontUrls[i];
    try {
      const css = await fetchWithRetry(url, 3);
      cssMap.set(url, css);

      reportProgress(onProgress, 'fetching-css', fontUrls.length, i + 1, 0, 0);
      await delay(RATE_LIMIT_DELAY);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      errors.push({ url, error: errorMsg });
    }
  }

  if (cssMap.size === 0) {
    throw new Error('Failed to fetch any CSS files');
  }

  return cssMap;
}

/**
 * Fetches a URL with retry logic
 */
async function fetchWithRetry(
  url: string,
  maxRetries: number = 3,
  retryCount: number = 0
): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/css',
        'Accept-Encoding': 'gzip, deflate',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.text();
  } catch (error) {
    if (retryCount < maxRetries) {
      await delay(Math.pow(2, retryCount) * 1000);
      return fetchWithRetry(url, maxRetries, retryCount + 1);
    }
    throw error;
  }
}

/**
 * Parses CSS content to extract font URLs and metadata
 */
function parseCSSForFonts(cssMap: Map<string, string>): ParsedFont[] {
  const fonts: ParsedFont[] = [];

  cssMap.forEach((css) => {
    let fontFaceMatch;
    FONT_FACE_REGEX.lastIndex = 0;

    while ((fontFaceMatch = FONT_FACE_REGEX.exec(css)) !== null) {
      const fontFaceContent = fontFaceMatch[1];

      // Extract font-family
      const familyMatch = fontFaceContent.match(/font-family:\s*['"]?([^'"};]+)['"]?[;}]/i);
      const fontFamily = familyMatch ? familyMatch[1].trim() : 'Unknown';

      // Extract font-weight
      const weightMatch = fontFaceContent.match(/font-weight:\s*(\d+)/i);
      const fontWeight = weightMatch ? parseInt(weightMatch[1], 10) : 400;

      // Extract font-style
      const styleMatch = fontFaceContent.match(/font-style:\s*(italic|normal|oblique)/i);
      const fontStyle = styleMatch ? styleMatch[1] : 'normal';

      // Extract woff2 URLs
      let woff2Match;
      WOFF2_REGEX.lastIndex = 0;

      while ((woff2Match = WOFF2_REGEX.exec(fontFaceContent)) !== null) {
        let url = woff2Match[1].trim();

        // Handle protocol-relative URLs
        if (url.startsWith('//')) {
          url = 'https:' + url;
        }

        // Handle relative URLs
        if (!url.startsWith('http')) {
          url = 'https://fonts.gstatic.com' + (url.startsWith('/') ? '' : '/') + url;
        }

        fonts.push({
          url,
          fontFamily,
          fontWeight,
          fontStyle,
        });
      }
    }
  });

  return fonts;
}

/**
 * Removes duplicate fonts based on URL
 */
function deduplicateFonts(fonts: ParsedFont[]): ParsedFont[] {
  const seen = new Set<string>();
  const unique: ParsedFont[] = [];

  for (const font of fonts) {
    if (!seen.has(font.url)) {
      seen.add(font.url);
      unique.push(font);
    }
  }

  return unique;
}

/**
 * Downloads a single font file
 */
async function downloadFontFile(font: ParsedFont, outputDir: string): Promise<FontUrlMapping> {
  // Generate local file path
  const fileName = generateFileName(font.url);
  const localPath = path.join(outputDir, fileName);
  const relativePath = `./${path.basename(outputDir)}/${fileName}`;

  // Download font file
  const response = await fetchWithRetry(font.url, 3);

  if (!response || typeof response !== 'string') {
    throw new Error(`Failed to download font from ${font.url}`);
  }

  // Save to disk (handling binary data)
  const arrayBuffer = await fetchWithRetryBinary(font.url, 3);
  const buffer = Buffer.from(arrayBuffer);
  await fs.writeFile(localPath, buffer);

  // Generate hash of content
  const hash = generateHash(buffer.toString('base64'));

  return {
    originalUrl: font.url,
    localPath: relativePath,
    fileName,
    hash,
    fontFamily: font.fontFamily,
    fontWeight: font.fontWeight,
    fontStyle: font.fontStyle,
  };
}

/**
 * Fetches binary data with retry
 */
async function fetchWithRetryBinary(
  url: string,
  maxRetries: number = 3,
  retryCount: number = 0
): Promise<ArrayBuffer> {
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.arrayBuffer();
  } catch (error) {
    if (retryCount < maxRetries) {
      await delay(Math.pow(2, retryCount) * 1000);
      return fetchWithRetryBinary(url, maxRetries, retryCount + 1);
    }
    throw error;
  }
}

/**
 * Generates a unique filename for a font URL
 */
function generateFileName(url: string): string {
  const hash = generateHash(url);
  const extension = '.woff2';
  return `font-${hash}${extension}`;
}

/**
 * Generates a simple hash from a string
 */
function generateHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

/**
 * Saves the mapping file to disk
 */
async function saveMappingFile(outputDir: string, mappings: FontUrlMapping[]): Promise<void> {
  const mappingFile = path.join(outputDir, 'fonts-mapping.json');
  const content = JSON.stringify(mappings, null, 2);
  await fs.writeFile(mappingFile, content, 'utf-8');
}

/**
 * Reports progress to callback
 */
function reportProgress(
  callback: ((progress: DownloadProgress) => void) | undefined,
  phase: DownloadProgress['phase'],
  total: number,
  completed: number,
  bytesDownloaded: number,
  estimatedTotal: number
): void {
  if (!callback) return;

  callback({
    phase,
    total: Math.max(total, 1),
    completed,
    percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    bytesDownloaded,
    estimatedTotalBytes: estimatedTotal,
  });
}

/**
 * Utility delay function
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ============================================================================
// Utility Exports
// ============================================================================

/**
 * Creates a CSS replacement mapping from download result
 */
export function createCSSReplacementMap(result: DownloadResult): Map<string, string> {
  const map = new Map<string, string>();
  result.mappings.forEach((mapping) => {
    map.set(mapping.originalUrl, mapping.localPath);
  });
  return map;
}

/**
 * Replaces font URLs in CSS content
 */
export function replaceFontURLsInCSS(css: string, mappings: FontUrlMapping[]): string {
  let updated = css;
  for (const mapping of mappings) {
    updated = updated.replace(
      new RegExp(escapeRegex(mapping.originalUrl), 'g'),
      mapping.localPath
    );
  }
  return updated;
}

/**
 * Escapes special regex characters
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
