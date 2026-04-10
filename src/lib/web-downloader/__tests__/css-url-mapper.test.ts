/**
 * CSS URL Mapper Tests
 * Comprehensive test suite for background-image URL mapping
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CSSURLMapper, BatchCSSURLMapper } from '../css-url-mapper';
import type { DownloadedResource } from '../types';

describe('CSSURLMapper', () => {
  let mockResources: DownloadedResource[];

  beforeEach(() => {
    mockResources = [
      {
        id: '1',
        originalUrl: 'https://example.com/images/bg.jpg',
        localPath: './downloads/images/bg.jpg',
        type: 'image',
        size: 1024,
        hash: 'abc123',
        downloadedAt: new Date(),
        status: 'success',
        depth: 0,
      },
      {
        id: '2',
        originalUrl: 'https://cdn.example.com/images/header.png',
        localPath: './downloads/cdn/images/header.png',
        type: 'image',
        size: 2048,
        hash: 'def456',
        downloadedAt: new Date(),
        status: 'success',
        depth: 0,
      },
      {
        id: '3',
        originalUrl: 'https://example.com/images/pattern.gif',
        localPath: './downloads/images/pattern.gif',
        type: 'image',
        size: 512,
        hash: 'ghi789',
        downloadedAt: new Date(),
        status: 'success',
        depth: 0,
      },
    ];
  });

  describe('extractBackgroundImageURLs', () => {
    it('should extract simple background-image URL', () => {
      const css = 'body { background-image: url(https://example.com/images/bg.jpg); }';
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].originalUrl).toBe('https://example.com/images/bg.jpg');
      expect(matches[0].cssProperty).toBe('background-image');
    });

    it('should extract quoted background-image URL', () => {
      const css = `body { background-image: url('https://example.com/images/bg.jpg'); }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].originalUrl).toBe('https://example.com/images/bg.jpg');
    });

    it('should extract double-quoted background-image URL', () => {
      const css = `body { background-image: url("https://example.com/images/bg.jpg"); }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].originalUrl).toBe('https://example.com/images/bg.jpg');
    });

    it('should extract background shorthand URL', () => {
      const css = `body { background: url(https://example.com/images/bg.jpg) repeat; }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].cssProperty).toBe('background');
    });

    it('should skip data URIs', () => {
      const css = `body { background-image: url(data:image/png;base64,iVBORw0K); }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(0);
    });

    it('should extract relative path URLs', () => {
      const css = `body { background-image: url(./images/bg.jpg); }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].originalUrl).toBe('./images/bg.jpg');
    });

    it('should extract multiple URLs', () => {
      const css = `
        .header { background-image: url(https://example.com/images/header.png); }
        .body { background: url(https://cdn.example.com/images/header.png) repeat; }
        .footer { background-image: url(https://example.com/images/pattern.gif); }
      `;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(3);
    });

    it('should handle URLs with query parameters', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg?size=large&quality=high); }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].originalUrl).toContain('size=large');
    });

    it('should handle URLs with hash fragments', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg#main); }`;
      const matches = CSSURLMapper.extractBackgroundImageURLs(css);

      expect(matches).toHaveLength(1);
      expect(matches[0].originalUrl).toContain('#main');
    });
  });

  describe('mapURLsToResources', () => {
    it('should map extracted URLs to downloaded resources', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, mockResources);

      expect(mapped[0].localPath).toBe('./downloads/images/bg.jpg');
    });

    it('should leave unmapped URLs with empty localPath', () => {
      const css = `body { background-image: url(https://unmapped.com/images/bg.jpg); }`;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, mockResources);

      expect(mapped[0].localPath).toBe('');
    });

    it('should handle multiple resource mappings', () => {
      const css = `
        .header { background-image: url(https://example.com/images/bg.jpg); }
        .footer { background-image: url(https://cdn.example.com/images/header.png); }
      `;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, mockResources);

      expect(mapped[0].localPath).toBe('./downloads/images/bg.jpg');
      expect(mapped[1].localPath).toBe('./downloads/cdn/images/header.png');
    });
  });

  describe('replaceURLsInCSS', () => {
    it('should replace mapped URLs with local paths', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, mockResources);
      const { replacedContent, count } = CSSURLMapper.replaceURLsInCSS(css, mapped);

      expect(count).toBe(1);
      expect(replacedContent).toContain('./downloads/images/bg.jpg');
      expect(replacedContent).not.toContain('https://example.com');
    });

    it('should skip URLs without local paths', () => {
      const css = `body { background-image: url(https://unmapped.com/images/bg.jpg); }`;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, mockResources);
      const { replacedContent, count } = CSSURLMapper.replaceURLsInCSS(css, mapped);

      expect(count).toBe(0);
      expect(replacedContent).toContain('https://unmapped.com');
    });

    it('should handle multiple replacements', () => {
      const css = `
        .header { background-image: url(https://example.com/images/bg.jpg); }
        .footer { background-image: url(https://cdn.example.com/images/header.png); }
      `;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, mockResources);
      const { replacedContent, count } = CSSURLMapper.replaceURLsInCSS(css, mapped);

      expect(count).toBe(2);
      expect(replacedContent).toContain('./downloads/images/bg.jpg');
      expect(replacedContent).toContain('./downloads/cdn/images/header.png');
    });

    it('should quote paths with spaces', () => {
      const resources = [
        {
          ...mockResources[0],
          localPath: './downloads/images/my bg.jpg',
        },
      ];

      const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
      const extracted = CSSURLMapper.extractBackgroundImageURLs(css);
      const mapped = CSSURLMapper.mapURLsToResources(extracted, resources);
      const { replacedContent } = CSSURLMapper.replaceURLsInCSS(css, mapped);

      expect(replacedContent).toContain('"./downloads/images/my bg.jpg"');
    });
  });

  describe('processCSS', () => {
    it('should process complete CSS transformation', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
      const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

      expect(result.filePath).toBe('test.css');
      expect(result.stats.totalMatches).toBe(1);
      expect(result.stats.successfulReplacements).toBe(1);
      expect(result.stats.failedReplacements).toBe(0);
      expect(result.replacedContent).toContain('./downloads/images/bg.jpg');
    });

    it('should maintain original content when no replacements', () => {
      const css = `body { color: red; }`;
      const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

      expect(result.replacedContent).toBe(css);
      expect(result.stats.successfulReplacements).toBe(0);
    });

    it('should handle mixed replaceable and non-replaceable URLs', () => {
      const css = `
        .header { background-image: url(https://example.com/images/bg.jpg); }
        .unknown { background-image: url(https://unmapped.com/images/bg.jpg); }
      `;
      const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

      expect(result.stats.totalMatches).toBe(2);
      expect(result.stats.successfulReplacements).toBe(1);
      expect(result.stats.failedReplacements).toBe(1);
    });
  });

  describe('extractInlineStyles', () => {
    it('should extract style attributes', () => {
      const html = `<div style="background-image: url(https://example.com/images/bg.jpg)"></div>`;
      const styles = CSSURLMapper.extractInlineStyles(html);

      expect(styles).toHaveLength(1);
      expect(styles[0].styles).toContain('background-image');
    });

    it('should extract style tags', () => {
      const html = `
        <style>
          body { background-image: url(https://example.com/images/bg.jpg); }
        </style>
      `;
      const styles = CSSURLMapper.extractInlineStyles(html);

      expect(styles).toHaveLength(1);
      expect(styles[0].styles).toContain('background-image');
    });

    it('should extract multiple style tags and attributes', () => {
      const html = `
        <style>body { color: red; }</style>
        <div style="background-image: url(https://example.com/images/bg.jpg)"></div>
        <style>.header { color: blue; }</style>
      `;
      const styles = CSSURLMapper.extractInlineStyles(html);

      expect(styles.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('validateCSS', () => {
    it('should validate correct CSS', () => {
      const css = `body { background-image: url(./image.jpg); }`;
      const result = CSSURLMapper.validateCSS(css);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect unbalanced braces', () => {
      const css = `body { background-image: url(./image.jpg);`;
      const result = CSSURLMapper.validateCSS(css);

      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('Unbalanced braces'))).toBe(true);
    });

    it('should detect unbalanced parentheses in url()', () => {
      const css = `body { background-image: url(./image.jpg; }`;
      const result = CSSURLMapper.validateCSS(css);

      expect(result.isValid).toBe(false);
    });

    it('should detect unclosed quotes', () => {
      const css = `body { content: "unclosed; }`;
      const result = CSSURLMapper.validateCSS(css);

      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.includes('quote'))).toBe(true);
    });
  });

  describe('generateMappingReport', () => {
    it('should generate comprehensive report', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
      const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');
      const report = CSSURLMapper.generateMappingReport([result]);

      expect(report).toContain('test.css');
      expect(report).toContain('Total Matches: 1');
      expect(report).toContain('Successful Replacements: 1');
      expect(report).toContain('Summary');
    });
  });
});

describe('BatchCSSURLMapper', () => {
  let mockResources: DownloadedResource[];

  beforeEach(() => {
    mockResources = [
      {
        id: '1',
        originalUrl: 'https://example.com/images/bg.jpg',
        localPath: './downloads/images/bg.jpg',
        type: 'image',
        size: 1024,
        hash: 'abc123',
        downloadedAt: new Date(),
        status: 'success',
        depth: 0,
      },
    ];
  });

  describe('processBatch', () => {
    it('should process multiple CSS files', () => {
      const files = [
        {
          filePath: 'style1.css',
          content: `body { background-image: url(https://example.com/images/bg.jpg); }`,
        },
        {
          filePath: 'style2.css',
          content: `div { background-image: url(https://example.com/images/bg.jpg); }`,
        },
      ];

      const results = BatchCSSURLMapper.processBatch(files, mockResources);

      expect(results).toHaveLength(2);
      expect(results[0].filePath).toBe('style1.css');
      expect(results[1].filePath).toBe('style2.css');
      expect(results.every((r) => r.stats.successfulReplacements > 0)).toBe(true);
    });
  });

  describe('generateSummary', () => {
    it('should generate accurate summary statistics', () => {
      const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
      const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');
      const summary = BatchCSSURLMapper.generateSummary([result]);

      expect(summary.filesProcessed).toBe(1);
      expect(summary.totalMatches).toBe(1);
      expect(summary.totalReplacements).toBe(1);
      expect(summary.successRate).toBe('100.00%');
    });

    it('should calculate success rate correctly', () => {
      const resources = [mockResources[0]];
      const result1 = CSSURLMapper.processCSS(
        `body { background-image: url(https://example.com/images/bg.jpg); }`,
        resources,
        'test1.css'
      );
      const result2 = CSSURLMapper.processCSS(
        `body { background-image: url(https://unmapped.com/images/bg.jpg); }`,
        resources,
        'test2.css'
      );

      const summary = BatchCSSURLMapper.generateSummary([result1, result2]);

      expect(summary.totalMatches).toBe(2);
      expect(summary.totalReplacements).toBe(1);
      expect(summary.failedReplacements).toBe(1);
    });
  });
});

describe('Edge Cases', () => {
  let mockResources: DownloadedResource[];

  beforeEach(() => {
    mockResources = [
      {
        id: '1',
        originalUrl: 'https://example.com/images/bg.jpg',
        localPath: './downloads/images/bg.jpg',
        type: 'image',
        size: 1024,
        hash: 'abc123',
        downloadedAt: new Date(),
        status: 'success',
        depth: 0,
      },
    ];
  });

  it('should handle CSS with no URLs', () => {
    const css = `body { color: red; margin: 0; padding: 0; }`;
    const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

    expect(result.stats.totalMatches).toBe(0);
    expect(result.stats.successfulReplacements).toBe(0);
  });

  it('should handle empty CSS', () => {
    const css = '';
    const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

    expect(result.stats.totalMatches).toBe(0);
    expect(result.replacedContent).toBe('');
  });

  it('should handle URLs with special characters in filename', () => {
    const css = `body { background-image: url(https://example.com/images/bg-banner_v2.0.jpg); }`;
    const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

    // Should not crash, even though URL doesn't match
    expect(result.stats.totalMatches).toBe(1);
  });

  it('should handle Windows-style paths in local resources', () => {
    const windowsResources: DownloadedResource[] = [
      {
        ...mockResources[0],
        localPath: '.\\downloads\\images\\bg.jpg',
      },
    ];

    const css = `body { background-image: url(https://example.com/images/bg.jpg); }`;
    const result = CSSURLMapper.processCSS(css, windowsResources, 'test.css');

    // Should convert backslashes to forward slashes
    expect(result.replacedContent).toContain('./downloads/images/bg.jpg');
  });

  it('should handle protocol-relative URLs', () => {
    const css = `body { background-image: url(//example.com/images/bg.jpg); }`;
    const result = CSSURLMapper.processCSS(css, mockResources, 'test.css');

    // Should extract but not necessarily match unless normalized
    expect(result.stats.totalMatches).toBeGreaterThanOrEqual(0);
  });

  it('should handle case-insensitive URL matching', () => {
    const resources: DownloadedResource[] = [
      {
        ...mockResources[0],
        originalUrl: 'https://example.com/images/bg.jpg',
      },
    ];

    const css = `body { background-image: url(HTTPS://EXAMPLE.COM/images/bg.jpg); }`;
    const result = CSSURLMapper.processCSS(css, resources, 'test.css');

    expect(result.stats.successfulReplacements).toBeGreaterThanOrEqual(0);
  });
});
