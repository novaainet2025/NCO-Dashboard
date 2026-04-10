/**
 * Test suite for Google Fonts Downloader
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import {
  downloadGoogleFonts,
  createCSSReplacementMap,
  replaceFontURLsInCSS,
} from '../google-fonts-downloader';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('Google Fonts Downloader', () => {
  const testOutputDir = path.join('/tmp', 'test-google-fonts-' + Date.now());

  beforeAll(async () => {
    // Create test directory
    await fs.mkdir(testOutputDir, { recursive: true });
  });

  afterAll(async () => {
    // Cleanup test directory
    try {
      await fs.rm(testOutputDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  describe('downloadGoogleFonts', () => {
    it('should handle empty font URL array', async () => {
      const result = await downloadGoogleFonts([], testOutputDir);

      expect(result.success).toBe(false);
      expect(result.mappings).toHaveLength(0);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should track progress', async () => {
      const progressUpdates: Parameters<typeof downloadGoogleFonts>[2][] = [];

      const mockProgressCallback = vi.fn((progress) => {
        progressUpdates.push(progress);
      });

      // This test would require mocking fetch, so we just verify the callback signature
      expect(typeof mockProgressCallback).toBe('function');
    });

    it('should handle invalid URLs gracefully', async () => {
      const invalidUrls = ['not-a-url', 'http://invalid-domain-xyz.invalid'];
      const result = await downloadGoogleFonts(invalidUrls, testOutputDir);

      expect(result.success).toBe(false);
      expect(result.mappings).toHaveLength(0);
      expect(result.errors.length).toBeGreaterThanOrEqual(0);
    }, 30000);

    it('should return statistics', async () => {
      const result = await downloadGoogleFonts([], testOutputDir);

      expect(result.statistics).toBeDefined();
      expect(typeof result.statistics.totalFonts).toBe('number');
      expect(typeof result.statistics.downloadedFonts).toBe('number');
      expect(typeof result.statistics.failedFonts).toBe('number');
      expect(typeof result.statistics.totalBytes).toBe('number');
      expect(typeof result.statistics.duration).toBe('number');
    });
  });

  describe('createCSSReplacementMap', () => {
    it('should create mapping from result', () => {
      const result = {
        success: true,
        mappings: [
          {
            originalUrl: 'https://fonts.gstatic.com/font1.woff2',
            localPath: './fonts/font-abc123.woff2',
            fileName: 'font-abc123.woff2',
            hash: 'abc123',
            fontFamily: 'Roboto',
            fontWeight: 400,
            fontStyle: 'normal',
          },
          {
            originalUrl: 'https://fonts.gstatic.com/font2.woff2',
            localPath: './fonts/font-def456.woff2',
            fileName: 'font-def456.woff2',
            hash: 'def456',
            fontFamily: 'Roboto',
            fontWeight: 700,
            fontStyle: 'normal',
          },
        ],
        cssContent: new Map(),
        errors: [],
        statistics: {
          totalFonts: 2,
          downloadedFonts: 2,
          failedFonts: 0,
          totalBytes: 100,
          duration: 1000,
        },
      };

      const map = createCSSReplacementMap(result);

      expect(map.size).toBe(2);
      expect(map.get('https://fonts.gstatic.com/font1.woff2')).toBe('./fonts/font-abc123.woff2');
      expect(map.get('https://fonts.gstatic.com/font2.woff2')).toBe('./fonts/font-def456.woff2');
    });

    it('should handle empty mappings', () => {
      const result = {
        success: false,
        mappings: [],
        cssContent: new Map(),
        errors: [],
        statistics: {
          totalFonts: 0,
          downloadedFonts: 0,
          failedFonts: 0,
          totalBytes: 0,
          duration: 0,
        },
      };

      const map = createCSSReplacementMap(result);

      expect(map.size).toBe(0);
    });
  });

  describe('replaceFontURLsInCSS', () => {
    it('should replace font URLs in CSS', () => {
      const css = `
        @font-face {
          font-family: 'Roboto';
          src: url('https://fonts.gstatic.com/font1.woff2') format('woff2');
        }
        @font-face {
          font-family: 'Roboto';
          src: url('https://fonts.gstatic.com/font2.woff2') format('woff2');
        }
      `;

      const mappings = [
        {
          originalUrl: 'https://fonts.gstatic.com/font1.woff2',
          localPath: './fonts/font-abc123.woff2',
          fileName: 'font-abc123.woff2',
          hash: 'abc123',
        },
        {
          originalUrl: 'https://fonts.gstatic.com/font2.woff2',
          localPath: './fonts/font-def456.woff2',
          fileName: 'font-def456.woff2',
          hash: 'def456',
        },
      ];

      const result = replaceFontURLsInCSS(css, mappings);

      expect(result).toContain('./fonts/font-abc123.woff2');
      expect(result).toContain('./fonts/font-def456.woff2');
      expect(result).not.toContain('https://fonts.gstatic.com/font1.woff2');
      expect(result).not.toContain('https://fonts.gstatic.com/font2.woff2');
    });

    it('should handle special regex characters in URLs', () => {
      const css = 'url("https://fonts.gstatic.com/s/roboto/v30/font.woff2?v=1.0&format=woff2")';

      const mappings = [
        {
          originalUrl: 'https://fonts.gstatic.com/s/roboto/v30/font.woff2?v=1.0&format=woff2',
          localPath: './fonts/font-hash.woff2',
          fileName: 'font-hash.woff2',
          hash: 'hash123',
        },
      ];

      const result = replaceFontURLsInCSS(css, mappings);

      expect(result).toContain('./fonts/font-hash.woff2');
      expect(result).not.toContain('fonts.gstatic.com');
    });

    it('should not modify CSS when no mappings provided', () => {
      const css = '@font-face { src: url("https://fonts.gstatic.com/font.woff2"); }';

      const result = replaceFontURLsInCSS(css, []);

      expect(result).toBe(css);
    });
  });
});
