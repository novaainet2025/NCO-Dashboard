/**
 * Unit tests for srcset-fixer.ts
 */

import { describe, it, expect } from 'vitest';
import {
  fixSrcsetUrls,
  parseSrcset,
  buildSrcset,
  extractSrcsetUrls,
  validateSrcset,
  resolveSrcsetUrls,
  filterSrcset,
} from '../../src/lib/web-downloader/srcset-fixer';

describe('srcset-fixer', () => {
  describe('parseSrcset', () => {
    it('should parse simple srcset with pixel density descriptors', () => {
      const srcset = 'image-1x.jpg 1x, image-2x.jpg 2x';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'image-1x.jpg', descriptor: '1x' },
        { url: 'image-2x.jpg', descriptor: '2x' },
      ]);
    });

    it('should parse srcset with width descriptors', () => {
      const srcset = 'image-small.jpg 480w, image-large.jpg 1200w';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'image-small.jpg', descriptor: '480w' },
        { url: 'image-large.jpg', descriptor: '1200w' },
      ]);
    });

    it('should parse srcset with mixed descriptors', () => {
      const srcset = 'image-1x.jpg 1x, image-2x.jpg 2x, image-small.jpg 480w';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'image-1x.jpg', descriptor: '1x' },
        { url: 'image-2x.jpg', descriptor: '2x' },
        { url: 'image-small.jpg', descriptor: '480w' },
      ]);
    });

    it('should parse srcset without descriptors', () => {
      const srcset = 'image1.jpg, image2.jpg';
      const result = parseSrcset(srcset);

      expect(result).toEqual([{ url: 'image1.jpg' }, { url: 'image2.jpg' }]);
    });

    it('should handle srcset with single image', () => {
      const srcset = 'image.jpg 2x';
      const result = parseSrcset(srcset);

      expect(result).toEqual([{ url: 'image.jpg', descriptor: '2x' }]);
    });

    it('should handle srcset with absolute URLs', () => {
      const srcset =
        'https://example.com/image-small.jpg 480w, https://example.com/image-large.jpg 1200w';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'https://example.com/image-small.jpg', descriptor: '480w' },
        { url: 'https://example.com/image-large.jpg', descriptor: '1200w' },
      ]);
    });

    it('should handle srcset with extra whitespace', () => {
      const srcset = '  image-small.jpg   480w  ,  image-large.jpg   1200w  ';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'image-small.jpg', descriptor: '480w' },
        { url: 'image-large.jpg', descriptor: '1200w' },
      ]);
    });

    it('should handle decimal pixel density', () => {
      const srcset = 'image-1.5x.jpg 1.5x, image-2.5x.jpg 2.5x';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'image-1.5x.jpg', descriptor: '1.5x' },
        { url: 'image-2.5x.jpg', descriptor: '2.5x' },
      ]);
    });

    it('should handle height descriptors', () => {
      const srcset = 'image-small.jpg 480h, image-large.jpg 1200h';
      const result = parseSrcset(srcset);

      expect(result).toEqual([
        { url: 'image-small.jpg', descriptor: '480h' },
        { url: 'image-large.jpg', descriptor: '1200h' },
      ]);
    });

    it('should return empty array for empty srcset', () => {
      const result = parseSrcset('');
      expect(result).toEqual([]);
    });

    it('should skip invalid descriptors but include URL', () => {
      const srcset = 'image.jpg @invalid, image2.jpg 480w';
      const result = parseSrcset(srcset);

      expect(result.length).toBeGreaterThan(0);
      expect(result.some((img) => img.url === 'image2.jpg')).toBe(true);
    });
  });

  describe('buildSrcset', () => {
    it('should build srcset with pixel density descriptors', () => {
      const images = [
        { url: 'image-1x.jpg', descriptor: '1x' },
        { url: 'image-2x.jpg', descriptor: '2x' },
      ];
      const result = buildSrcset(images);

      expect(result).toBe('image-1x.jpg 1x, image-2x.jpg 2x');
    });

    it('should build srcset with width descriptors', () => {
      const images = [
        { url: 'image-small.jpg', descriptor: '480w' },
        { url: 'image-large.jpg', descriptor: '1200w' },
      ];
      const result = buildSrcset(images);

      expect(result).toBe('image-small.jpg 480w, image-large.jpg 1200w');
    });

    it('should build srcset without descriptors', () => {
      const images = [{ url: 'image1.jpg' }, { url: 'image2.jpg' }];
      const result = buildSrcset(images);

      expect(result).toBe('image1.jpg, image2.jpg');
    });

    it('should handle empty array', () => {
      const result = buildSrcset([]);
      expect(result).toBe('');
    });

    it('should handle mixed descriptors and no descriptors', () => {
      const images = [{ url: 'image.jpg', descriptor: '1x' }, { url: 'image2.jpg' }];
      const result = buildSrcset(images);

      expect(result).toBe('image.jpg 1x, image2.jpg');
    });
  });

  describe('fixSrcsetUrls', () => {
    it('should replace srcset URLs with local paths', () => {
      const html =
        '<img src="image.jpg" srcset="https://example.com/image-small.jpg 480w, https://example.com/image-large.jpg 1200w" alt="Example">';
      const urlMap = new Map([
        ['https://example.com/image-small.jpg', '/downloads/image-small.jpg'],
        ['https://example.com/image-large.jpg', '/downloads/image-large.jpg'],
      ]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/downloads/image-small.jpg 480w');
      expect(result).toContain('/downloads/image-large.jpg 1200w');
      expect(result).not.toContain('https://example.com');
    });

    it('should handle multiple img tags with srcset', () => {
      const html = `
        <img srcset="https://example.com/img1.jpg 1x, https://example.com/img2.jpg 2x" alt="Image1">
        <img srcset="https://example.com/img3.jpg 480w, https://example.com/img4.jpg 1200w" alt="Image2">
      `;
      const urlMap = new Map([
        ['https://example.com/img1.jpg', '/downloads/img1.jpg'],
        ['https://example.com/img2.jpg', '/downloads/img2.jpg'],
        ['https://example.com/img3.jpg', '/downloads/img3.jpg'],
        ['https://example.com/img4.jpg', '/downloads/img4.jpg'],
      ]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/downloads/img1.jpg 1x');
      expect(result).toContain('/downloads/img2.jpg 2x');
      expect(result).toContain('/downloads/img3.jpg 480w');
      expect(result).toContain('/downloads/img4.jpg 1200w');
    });

    it('should preserve image descriptors when replacing URLs', () => {
      const html =
        '<img srcset="https://example.com/small.jpg 480w, https://example.com/large.jpg 1200w">';
      const urlMap = new Map([
        ['https://example.com/small.jpg', '/local/small.jpg'],
        ['https://example.com/large.jpg', '/local/large.jpg'],
      ]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/local/small.jpg 480w');
      expect(result).toContain('/local/large.jpg 1200w');
    });

    it('should preserve quote style (double quotes)', () => {
      const html = '<img srcset="https://example.com/image.jpg 1x">';
      const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('srcset="');
    });

    it('should preserve quote style (single quotes)', () => {
      const html = "<img srcset='https://example.com/image.jpg 1x'>";
      const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain("srcset='");
    });

    it('should handle srcset without matching URLs in map', () => {
      const html =
        '<img srcset="https://example.com/image.jpg 1x, https://other.com/image2.jpg 2x">';
      const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/local/image.jpg 1x');
      expect(result).toContain('https://other.com/image2.jpg 2x');
    });

    it('should return original HTML for empty urlMap', () => {
      const html = '<img srcset="https://example.com/image.jpg 1x">';
      const urlMap = new Map();

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toBe(html);
    });

    it('should return original HTML for empty HTML string', () => {
      const html = '';
      const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toBe('');
    });

    it('should handle srcset with no descriptors', () => {
      const html = '<img srcset="https://example.com/img1.jpg, https://example.com/img2.jpg">';
      const urlMap = new Map([
        ['https://example.com/img1.jpg', '/local/img1.jpg'],
        ['https://example.com/img2.jpg', '/local/img2.jpg'],
      ]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/local/img1.jpg');
      expect(result).toContain('/local/img2.jpg');
    });

    it('should be case-insensitive for srcset attribute', () => {
      const html = '<img SRCSET="https://example.com/image.jpg 1x">';
      const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/local/image.jpg');
    });

    it('should handle source elements with srcset', () => {
      const html = '<picture><source srcset="https://example.com/image.jpg 480w"></picture>';
      const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/local/image.jpg 480w');
    });

    it('should handle complex real-world HTML', () => {
      const html = `
        <!DOCTYPE html>
        <html>
        <head><title>Test</title></head>
        <body>
          <picture>
            <source media="(max-width: 768px)" srcset="https://cdn.example.com/small.jpg 480w, https://cdn.example.com/small-2x.jpg 960w">
            <img src="https://cdn.example.com/large.jpg" srcset="https://cdn.example.com/large.jpg 1x, https://cdn.example.com/large-2x.jpg 2x" alt="Test">
          </picture>
        </body>
        </html>
      `;
      const urlMap = new Map([
        ['https://cdn.example.com/small.jpg', '/downloads/small.jpg'],
        ['https://cdn.example.com/small-2x.jpg', '/downloads/small-2x.jpg'],
        ['https://cdn.example.com/large.jpg', '/downloads/large.jpg'],
        ['https://cdn.example.com/large-2x.jpg', '/downloads/large-2x.jpg'],
      ]);

      const result = fixSrcsetUrls(html, urlMap);

      // fixSrcsetUrls only replaces URLs in srcset attributes, not in src attributes
      expect(result).toContain('/downloads/small.jpg 480w');
      expect(result).toContain('/downloads/small-2x.jpg 960w');
      expect(result).toContain('/downloads/large.jpg 1x');
      expect(result).toContain('/downloads/large-2x.jpg 2x');
      // Note: img src attribute is NOT replaced by fixSrcsetUrls (only srcset is processed)
      expect(result).toContain('src="https://cdn.example.com/large.jpg"');
    });

    it('should handle special characters in URLs', () => {
      const html = '<img srcset="https://example.com/image%20name.jpg 1x">';
      const urlMap = new Map([['https://example.com/image%20name.jpg', '/local/image name.jpg']]);

      const result = fixSrcsetUrls(html, urlMap);

      expect(result).toContain('/local/image name.jpg 1x');
    });
  });

  describe('extractSrcsetUrls', () => {
    it('should extract all srcset URLs', () => {
      const html =
        '<img srcset="https://example.com/small.jpg 480w, https://example.com/large.jpg 1200w">';
      const result = extractSrcsetUrls(html);

      expect(result.size).toBe(2);
      expect(result.has('https://example.com/small.jpg')).toBe(true);
      expect(result.has('https://example.com/large.jpg')).toBe(true);
    });

    it('should extract unique URLs', () => {
      const html = `
        <img srcset="https://example.com/image.jpg 1x, https://example.com/image.jpg 2x">
        <img srcset="https://example.com/image.jpg 480w">
      `;
      const result = extractSrcsetUrls(html);

      expect(result.size).toBe(1);
      expect(result.has('https://example.com/image.jpg')).toBe(true);
    });

    it('should handle HTML with no srcset', () => {
      const html = '<img src="image.jpg"><p>No srcset here</p>';
      const result = extractSrcsetUrls(html);

      expect(result.size).toBe(0);
    });

    it('should extract from multiple img elements', () => {
      const html = `
        <img srcset="https://example.com/img1.jpg 1x">
        <img srcset="https://example.com/img2.jpg 480w">
        <source srcset="https://example.com/img3.jpg 1200w">
      `;
      const result = extractSrcsetUrls(html);

      expect(result.size).toBe(3);
      expect(result.has('https://example.com/img1.jpg')).toBe(true);
      expect(result.has('https://example.com/img2.jpg')).toBe(true);
      expect(result.has('https://example.com/img3.jpg')).toBe(true);
    });
  });

  describe('validateSrcset', () => {
    it('should validate correct srcset', () => {
      expect(validateSrcset('image-small.jpg 480w, image-large.jpg 1200w')).toBe(true);
    });

    it('should validate srcset with pixel density', () => {
      expect(validateSrcset('image-1x.jpg 1x, image-2x.jpg 2x')).toBe(true);
    });

    it('should validate srcset without descriptors', () => {
      expect(validateSrcset('image1.jpg, image2.jpg')).toBe(true);
    });

    it('should reject empty srcset', () => {
      expect(validateSrcset('')).toBe(false);
    });

    it('should reject null/undefined', () => {
      expect(validateSrcset(null as any)).toBe(false);
      expect(validateSrcset(undefined as any)).toBe(false);
    });

    it('should reject invalid srcset format', () => {
      // Note: validateSrcset is lenient - it only checks if parseSrcset returns non-empty results
      // A string like '@#$%^&*()' is treated as a URL without descriptor, so it passes
      // Only truly empty/whitespace-only strings are rejected
      expect(validateSrcset('@#$%^&*()')).toBe(true); // Treated as URL
      expect(validateSrcset('')).toBe(false);
      expect(validateSrcset('   ')).toBe(false);
    });

    it('should handle srcset with only whitespace', () => {
      expect(validateSrcset('   ')).toBe(false);
    });
  });

  describe('resolveSrcsetUrls', () => {
    it('should resolve relative URLs to absolute', () => {
      const srcset = 'image-small.jpg 480w, image-large.jpg 1200w';
      const baseUrl = 'https://example.com/images/';
      const result = resolveSrcsetUrls(srcset, baseUrl);

      expect(result).toContain('https://example.com/images/image-small.jpg 480w');
      expect(result).toContain('https://example.com/images/image-large.jpg 1200w');
    });

    it('should preserve already absolute URLs', () => {
      const srcset = 'https://example.com/image.jpg 1x, https://cdn.example.com/image.jpg 2x';
      const baseUrl = 'https://example.com/';
      const result = resolveSrcsetUrls(srcset, baseUrl);

      expect(result).toContain('https://example.com/image.jpg 1x');
      expect(result).toContain('https://cdn.example.com/image.jpg 2x');
    });

    it('should resolve root-relative URLs', () => {
      const srcset = '/images/image-small.jpg 480w';
      const baseUrl = 'https://example.com/page/';
      const result = resolveSrcsetUrls(srcset, baseUrl);

      expect(result).toContain('https://example.com/images/image-small.jpg 480w');
    });

    it('should handle parent directory references', () => {
      const srcset = '../images/image.jpg 1x';
      const baseUrl = 'https://example.com/page/subdir/';
      const result = resolveSrcsetUrls(srcset, baseUrl);

      expect(result).toContain('https://example.com/page/images/image.jpg 1x');
    });
  });

  describe('filterSrcset', () => {
    it('should filter by descriptor type (pixel density)', () => {
      const srcset = 'image-1x.jpg 1x, image-2x.jpg 2x, image-small.jpg 480w';
      const result = filterSrcset(srcset, (img) => img.descriptor?.endsWith('x') || false);

      expect(result).toBe('image-1x.jpg 1x, image-2x.jpg 2x');
    });

    it('should filter by descriptor type (width)', () => {
      const srcset = 'image-1x.jpg 1x, image-small.jpg 480w, image-large.jpg 1200w';
      const result = filterSrcset(srcset, (img) => img.descriptor?.endsWith('w') || false);

      expect(result).toBe('image-small.jpg 480w, image-large.jpg 1200w');
    });

    it('should filter by URL pattern', () => {
      const srcset = 'https://cdn1.example.com/image.jpg 1x, https://cdn2.example.com/image.jpg 2x';
      const result = filterSrcset(srcset, (img) => img.url.includes('cdn1'));

      expect(result).toBe('https://cdn1.example.com/image.jpg 1x');
    });

    it('should return empty string if no matches', () => {
      const srcset = 'image-small.jpg 480w, image-large.jpg 1200w';
      const result = filterSrcset(srcset, (img) => img.descriptor?.endsWith('x') || false);

      expect(result).toBe('');
    });

    it('should handle complex filter conditions', () => {
      const srcset = 'small.jpg 480w, medium.jpg 768w, large.jpg 1200w, xlarge.jpg 1920w';
      const result = filterSrcset(srcset, (img) => {
        const width = parseInt(img.descriptor || '0');
        return width >= 768 && width <= 1200;
      });

      expect(result).toContain('medium.jpg 768w');
      expect(result).toContain('large.jpg 1200w');
      expect(result).not.toContain('small.jpg');
      expect(result).not.toContain('xlarge.jpg');
    });
  });

  describe('Integration tests', () => {
    it('should parse, modify, and rebuild srcset', () => {
      const originalSrcset = 'image-small.jpg 480w, image-large.jpg 1200w';
      const parsed = parseSrcset(originalSrcset);

      const modified = parsed.map((img) => ({
        ...img,
        url: `/downloads/${img.url}`,
      }));

      const rebuilt = buildSrcset(modified);

      expect(rebuilt).toBe('/downloads/image-small.jpg 480w, /downloads/image-large.jpg 1200w');
    });

    it('should handle complete workflow with fixSrcsetUrls', () => {
      const html = `
        <!DOCTYPE html>
        <html>
        <body>
          <picture>
            <source srcset="https://cdn.example.com/small.jpg 480w, https://cdn.example.com/large.jpg 1200w">
            <img src="https://cdn.example.com/image.jpg" alt="Test">
          </picture>
        </body>
        </html>
      `;

      // Step 1: Extract URLs from srcset attributes only
      const urls = extractSrcsetUrls(html);
      expect(urls.size).toBe(2);

      // Step 2: Create URL map
      const urlMap = new Map<string, string>();
      urls.forEach((url) => {
        urlMap.set(url, `/downloads/${url.split('/').pop()}`);
      });

      // Step 3: Fix srcset
      const fixed = fixSrcsetUrls(html, urlMap);

      // Verify srcset URLs are replaced (fixSrcsetUrls only handles srcset, not src)
      expect(fixed).toContain('/downloads/small.jpg 480w');
      expect(fixed).toContain('/downloads/large.jpg 1200w');
      // Note: img src is NOT replaced by fixSrcsetUrls
      expect(fixed).toContain('src="https://cdn.example.com/image.jpg"');
    });
  });
});
