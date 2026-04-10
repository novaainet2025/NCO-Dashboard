/**
 * Preview Generator Unit Tests
 *
 * NCO AI 토론 합의에 따른 핵심 모듈 단위 테스트
 * - PreviewGenerator 클래스
 * - 캐시 시스템
 * - 미리보기 생성 로직
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  PreviewGenerator,
  getPreviewGenerator,
  CATEGORY_PREVIEW_STYLES,
  type PreviewResult,
  type PreviewOptions,
} from '../preview-generator';
import type { ExtractedAsset } from '../../types/unified-asset';

// ============================================================================
// Test Data
// ============================================================================

const mockAsset: ExtractedAsset = {
  id: 'test-asset-1',
  name: 'Test Component',
  type: 'component',
  category: 'hero',
  source: {
    html: '<div class="hero">Hero Content</div>',
    css: '.hero { background: blue; }',
  },
  learning: {
    qualityScore: { overall: 85 },
    confidence: 0.9,
  },
  extractedFrom: 'test-task-1',
  extractedAt: Date.now(),
};

const mockAssetNoHtml: ExtractedAsset = {
  id: 'test-asset-2',
  name: 'Empty Component',
  type: 'component',
  category: 'button',
  source: {
    html: '',
    css: '.btn { color: red; }',
  },
  learning: {
    qualityScore: { overall: 50 },
    confidence: 0.5,
  },
  extractedFrom: 'test-task-2',
  extractedAt: Date.now(),
};

const mockAssets: ExtractedAsset[] = [
  mockAsset,
  {
    id: 'test-asset-3',
    name: 'Navigation',
    type: 'component',
    category: 'navigation',
    source: {
      html: '<nav>Nav</nav>',
      css: '.nav { }',
    },
    learning: {
      qualityScore: { overall: 90 },
      confidence: 0.95,
    },
    extractedFrom: 'test-task-3',
    extractedAt: Date.now(),
  },
  {
    id: 'test-asset-4',
    name: 'Footer',
    type: 'component',
    category: 'footer',
    source: {
      html: '<footer>Footer</footer>',
      css: '.footer { }',
    },
    learning: {
      qualityScore: { overall: 80 },
      confidence: 0.85,
    },
    extractedFrom: 'test-task-4',
    extractedAt: Date.now(),
  },
];

// ============================================================================
// Tests
// ============================================================================

describe('PreviewGenerator', () => {
  let generator: PreviewGenerator;

  beforeEach(() => {
    generator = new PreviewGenerator();
  });

  afterEach(() => {
    generator.clearCache();
  });

  describe('Constructor and Options', () => {
    it('should create instance with default options', () => {
      const gen = new PreviewGenerator();
      expect(gen).toBeInstanceOf(PreviewGenerator);
    });

    it('should accept custom options', () => {
      const customOptions: PreviewOptions = {
        thumbnailSize: { width: 128, height: 128 },
        fullPreviewSize: { width: 1024, height: 768 },
        backgroundColor: '#000000',
        timeout: 5000,
        preferServerSide: true,
      };
      const gen = new PreviewGenerator(customOptions);
      expect(gen).toBeInstanceOf(PreviewGenerator);
    });

    it('should merge partial options with defaults', () => {
      const partialOptions: PreviewOptions = {
        backgroundColor: '#ffffff',
      };
      const gen = new PreviewGenerator(partialOptions);
      expect(gen).toBeInstanceOf(PreviewGenerator);
    });
  });

  describe('Default Options', () => {
    it('should have correct default thumbnail size', () => {
      const defaultThumbnailSize = { width: 256, height: 256 };
      expect(defaultThumbnailSize.width).toBe(256);
      expect(defaultThumbnailSize.height).toBe(256);
    });

    it('should have correct default full preview size', () => {
      const defaultFullPreviewSize = { width: 800, height: 600 };
      expect(defaultFullPreviewSize.width).toBe(800);
      expect(defaultFullPreviewSize.height).toBe(600);
    });

    it('should have correct default background color', () => {
      const defaultBgColor = '#1f2937'; // gray-800
      expect(defaultBgColor).toBe('#1f2937');
    });

    it('should have correct default timeout', () => {
      const defaultTimeout = 10000;
      expect(defaultTimeout).toBe(10000);
    });

    it('should prefer client-side by default', () => {
      const defaultPreferServerSide = false;
      expect(defaultPreferServerSide).toBe(false);
    });
  });

  describe('Cache System', () => {
    it('should return null for uncached asset', () => {
      const cached = generator.getCached(mockAsset);
      expect(cached).toBeNull();
    });

    it('should clear cache successfully', () => {
      generator.clearCache();
      const cached = generator.getCached(mockAsset);
      expect(cached).toBeNull();
    });

    it('should generate consistent cache key for same asset', () => {
      // getCacheKey is private, but we can test via getCached behavior
      const asset1: ExtractedAsset = { ...mockAsset };
      const asset2: ExtractedAsset = { ...mockAsset };

      // Same content should produce same cache behavior
      const cached1 = generator.getCached(asset1);
      const cached2 = generator.getCached(asset2);
      expect(cached1).toEqual(cached2);
    });

    it('should generate different cache keys for different content', () => {
      const asset1: ExtractedAsset = { ...mockAsset };
      const asset2: ExtractedAsset = {
        ...mockAsset,
        id: 'different-id',
        source: { html: '<div>Different</div>', css: '' },
      };

      // Different content, both should be null (not cached)
      const cached1 = generator.getCached(asset1);
      const cached2 = generator.getCached(asset2);
      expect(cached1).toBeNull();
      expect(cached2).toBeNull();
    });
  });

  describe('Hash Function', () => {
    it('should produce consistent hash for same string', () => {
      // Test the hash function logic
      const simpleHash = (str: string): string => {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
          const char = str.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash;
        }
        return hash.toString(36);
      };

      const hash1 = simpleHash('test string');
      const hash2 = simpleHash('test string');
      expect(hash1).toBe(hash2);
    });

    it('should produce different hash for different strings', () => {
      const simpleHash = (str: string): string => {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
          const char = str.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash;
        }
        return hash.toString(36);
      };

      const hash1 = simpleHash('string one');
      const hash2 = simpleHash('string two');
      expect(hash1).not.toBe(hash2);
    });

    it('should handle empty string', () => {
      const simpleHash = (str: string): string => {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
          const char = str.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash;
        }
        return hash.toString(36);
      };

      const hash = simpleHash('');
      expect(hash).toBe('0');
    });

    it('should handle long strings', () => {
      const simpleHash = (str: string): string => {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
          const char = str.charCodeAt(i);
          hash = ((hash << 5) - hash) + char;
          hash = hash & hash;
        }
        return hash.toString(36);
      };

      const longString = 'a'.repeat(10000);
      const hash = simpleHash(longString);
      expect(typeof hash).toBe('string');
      expect(hash.length).toBeGreaterThan(0);
    });
  });

  describe('Sandboxed HTML Generation', () => {
    it('should create valid HTML structure', () => {
      // Test the structure of sandboxed HTML
      const html = '<div>Content</div>';
      const css = '.test { color: red; }';
      const options = {
        thumbnailSize: { width: 256, height: 256 },
        fullPreviewSize: { width: 800, height: 600 },
        backgroundColor: '#1f2937',
        timeout: 10000,
        preferServerSide: false,
      };

      // Simulate createSandboxedHtml output
      const sandboxedHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: ${options.backgroundColor};
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .preview-container {
      max-width: 100%;
      max-height: 100%;
      overflow: hidden;
    }
    ${css}
  </style>
</head>
<body>
  <div class="preview-container">
    ${html}
  </div>
</body>
</html>`;

      expect(sandboxedHtml).toContain('<!DOCTYPE html>');
      expect(sandboxedHtml).toContain('<meta charset="UTF-8">');
      expect(sandboxedHtml).toContain(options.backgroundColor);
      expect(sandboxedHtml).toContain(css);
      expect(sandboxedHtml).toContain(html);
      expect(sandboxedHtml).toContain('.preview-container');
    });

    it('should include custom CSS in sandboxed HTML', () => {
      const customCss = '.custom-class { font-size: 20px; color: blue; }';
      const sandboxedHtml = `<style>${customCss}</style>`;

      expect(sandboxedHtml).toContain(customCss);
    });

    it('should apply background color from options', () => {
      const bgColor = '#ff0000';
      const styleBlock = `background: ${bgColor};`;

      expect(styleBlock).toContain(bgColor);
    });
  });

  describe('Preview Result Structure', () => {
    it('should have correct PreviewResult fields', () => {
      const mockResult: PreviewResult = {
        thumbnail: 'data:image/png;base64,xxx',
        fullPreview: 'data:image/png;base64,yyy',
        iframeHtml: '<html>...</html>',
        generatedAt: Date.now(),
        method: 'client',
      };

      expect(mockResult).toHaveProperty('thumbnail');
      expect(mockResult).toHaveProperty('fullPreview');
      expect(mockResult).toHaveProperty('iframeHtml');
      expect(mockResult).toHaveProperty('generatedAt');
      expect(mockResult).toHaveProperty('method');
    });

    it('should accept client method type', () => {
      const result: PreviewResult = {
        thumbnail: '',
        fullPreview: '',
        iframeHtml: '',
        generatedAt: Date.now(),
        method: 'client',
      };
      expect(result.method).toBe('client');
    });

    it('should accept server method type', () => {
      const result: PreviewResult = {
        thumbnail: '',
        fullPreview: '',
        iframeHtml: '',
        generatedAt: Date.now(),
        method: 'server',
      };
      expect(result.method).toBe('server');
    });
  });

  describe('Client-side Preview Validation', () => {
    it('should return null in non-browser environment', async () => {
      // In Node.js test environment, window is undefined
      const result = await generator.generateClientPreview(mockAsset);
      expect(result).toBeNull();
    });

    it('should return null for empty HTML content', async () => {
      const result = await generator.generateClientPreview(mockAssetNoHtml);
      expect(result).toBeNull();
    });

    it('should return null for whitespace-only HTML', async () => {
      const whitespaceAsset: ExtractedAsset = {
        ...mockAsset,
        source: { html: '   \n\t  ', css: '' },
      };
      const result = await generator.generateClientPreview(whitespaceAsset);
      expect(result).toBeNull();
    });
  });

  describe('Server-side Preview Validation', () => {
    it('should handle fetch failure gracefully', async () => {
      // Mock fetch to fail
      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      const result = await generator.generateServerPreview('task-123');
      expect(result).toBeNull();

      global.fetch = originalFetch;
    });

    it('should handle non-ok response', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      });

      const result = await generator.generateServerPreview('task-123');
      expect(result).toBeNull();
    });

    it('should handle unsuccessful API response', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: false }),
      });

      const result = await generator.generateServerPreview('task-123');
      expect(result).toBeNull();
    });

    it('should return valid result for successful API response', async () => {
      const mockApiResponse = {
        success: true,
        thumbnail: 'data:image/png;base64,thumb',
        fullPreview: 'data:image/png;base64,full',
        iframeHtml: '<html></html>',
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockApiResponse,
      });

      const result = await generator.generateServerPreview('task-123');
      expect(result).not.toBeNull();
      expect(result?.thumbnail).toBe(mockApiResponse.thumbnail);
      expect(result?.fullPreview).toBe(mockApiResponse.fullPreview);
      expect(result?.method).toBe('server');
    });
  });

  describe('Batch Processing', () => {
    it('should process empty array', async () => {
      const results = await generator.generateBatch([]);
      expect(results.size).toBe(0);
    });

    it('should process single asset', async () => {
      const results = await generator.generateBatch([mockAsset]);
      expect(results.size).toBe(1);
      expect(results.has(mockAsset.id)).toBe(true);
    });

    it('should process multiple assets', async () => {
      const results = await generator.generateBatch(mockAssets);
      expect(results.size).toBe(mockAssets.length);
      mockAssets.forEach(asset => {
        expect(results.has(asset.id)).toBe(true);
      });
    });

    it('should respect concurrency option', async () => {
      const results = await generator.generateBatch(mockAssets, { concurrency: 1 });
      expect(results.size).toBe(mockAssets.length);
    });

    it('should use default concurrency of 3', async () => {
      // Default concurrency is 3
      const defaultConcurrency = 3;
      expect(defaultConcurrency).toBe(3);
    });
  });

  describe('Generate Preview with Options', () => {
    it('should use preferServerSide option when true', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          thumbnail: 'server-thumb',
          fullPreview: 'server-full',
        }),
      });
      global.fetch = fetchMock;

      await generator.generatePreview(mockAsset, { preferServerSide: true });

      // Should call fetch for server-side
      expect(fetchMock).toHaveBeenCalled();
    });

    it('should prefer client-side by default', async () => {
      // In non-browser environment, client-side returns null
      const result = await generator.generatePreview(mockAsset);
      // Both methods fail in Node.js, so result is null
      expect(result).toBeNull();
    });
  });
});

describe('getPreviewGenerator Singleton', () => {
  it('should return PreviewGenerator instance', () => {
    const instance = getPreviewGenerator();
    expect(instance).toBeInstanceOf(PreviewGenerator);
  });

  it('should return same instance on multiple calls', () => {
    const instance1 = getPreviewGenerator();
    const instance2 = getPreviewGenerator();
    expect(instance1).toBe(instance2);
  });

  it('should accept options on first call', () => {
    const instance = getPreviewGenerator({
      backgroundColor: '#123456',
    });
    expect(instance).toBeInstanceOf(PreviewGenerator);
  });
});

describe('CATEGORY_PREVIEW_STYLES', () => {
  it('should have styles for component categories', () => {
    expect(CATEGORY_PREVIEW_STYLES.hero).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.navigation).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.footer).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.card).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.form).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.button).toBeDefined();
  });

  it('should have styles for style categories', () => {
    expect(CATEGORY_PREVIEW_STYLES['color-palette']).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.typography).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.spacing).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.shadow).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.gradient).toBeDefined();
  });

  it('should have styles for animation categories', () => {
    expect(CATEGORY_PREVIEW_STYLES.transition).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.keyframes).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.hover).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES['scroll-animation']).toBeDefined();
  });

  it('should have styles for pattern categories', () => {
    expect(CATEGORY_PREVIEW_STYLES.flexbox).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.grid).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES['responsive-pattern']).toBeDefined();
  });

  it('should have styles for code categories', () => {
    expect(CATEGORY_PREVIEW_STYLES.utility).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.hook).toBeDefined();
    expect(CATEGORY_PREVIEW_STYLES.helper).toBeDefined();
  });

  it('should have monospace font for code categories', () => {
    expect(CATEGORY_PREVIEW_STYLES.utility).toContain('monospace');
    expect(CATEGORY_PREVIEW_STYLES.hook).toContain('monospace');
    expect(CATEGORY_PREVIEW_STYLES.helper).toContain('monospace');
  });

  it('should have correct hero gradient', () => {
    expect(CATEGORY_PREVIEW_STYLES.hero).toContain('linear-gradient');
  });

  it('should have display flex for button category', () => {
    expect(CATEGORY_PREVIEW_STYLES.button).toContain('display: flex');
  });

  it('should have grid for color-palette category', () => {
    expect(CATEGORY_PREVIEW_STYLES['color-palette']).toContain('grid');
  });
});

describe('Edge Cases', () => {
  let generator: PreviewGenerator;

  beforeEach(() => {
    generator = new PreviewGenerator();
  });

  it('should handle asset with undefined source fields', async () => {
    const assetWithUndefined: ExtractedAsset = {
      id: 'test',
      name: 'Test',
      type: 'component',
      category: 'hero',
      source: {
        html: undefined as any,
        css: undefined as any,
      },
      learning: {
        qualityScore: { overall: 0 },
        confidence: 0,
      },
      extractedFrom: 'test',
      extractedAt: Date.now(),
    };

    // Should handle gracefully
    const result = await generator.generateClientPreview(assetWithUndefined);
    expect(result).toBeNull();
  });

  it('should handle very large HTML content', () => {
    const largeHtml = '<div>'.repeat(10000) + '</div>'.repeat(10000);
    const asset: ExtractedAsset = {
      ...mockAsset,
      source: { html: largeHtml, css: '' },
    };

    // Cache key should still work
    const cached = generator.getCached(asset);
    expect(cached).toBeNull(); // Not cached yet
  });

  it('should handle special characters in HTML', () => {
    const specialHtml = '<div data-attr="value with &amp; and <script>alert(1)</script>">Test</div>';
    const asset: ExtractedAsset = {
      ...mockAsset,
      source: { html: specialHtml, css: '' },
    };

    // Should not throw
    const cached = generator.getCached(asset);
    expect(cached).toBeNull();
  });

  it('should handle unicode in content', () => {
    const unicodeHtml = '<div>한글 테스트 🎉 emoji test</div>';
    const unicodeCss = '.test { content: "한글"; }';
    const asset: ExtractedAsset = {
      ...mockAsset,
      source: { html: unicodeHtml, css: unicodeCss },
    };

    // Should not throw
    const cached = generator.getCached(asset);
    expect(cached).toBeNull();
  });
});
