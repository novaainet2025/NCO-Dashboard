/**
import { Link } from 'lucide-react';

 * Link Rewriter Tests
 */

import { describe, it, expect } from 'vitest';
import { LinkRewriter, rewriteHtmlLinks, rewriteCssLinks, rewriteJsLinks } from '../link-rewriter';

const baseOptions = {
  baseUrl: 'https://example.com',
  outputDir: './downloads/test',
};

describe('LinkRewriter - HTML', () => {
  it('should rewrite href attributes', () => {
    const html = '<a href="https://example.com/page.html">Link</a>';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('href="./page.html"');
  });

  it('should rewrite src attributes', () => {
    const html = '<img src="https://example.com/image.png" />';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('src="./image.png"');
  });

  it('should rewrite srcset attributes', () => {
    const html =
      '<img srcset="https://example.com/img1.png 1x, https://example.com/img2.png 2x" />';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('./img1.png 1x');
    expect(result).toContain('./img2.png 2x');
  });

  it('should rewrite data-* attributes', () => {
    const html = '<div data-src="https://example.com/lazy.jpg"></div>';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('data-src="./lazy.jpg"');
  });

  it('should rewrite inline styles', () => {
    const html = '<div style="background: url(https://example.com/bg.jpg)"></div>';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('url(./bg.jpg)');
  });

  it('should preserve hash links', () => {
    const html = '<a href="#section">Link</a>';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('href="#section"');
  });

  it('should preserve data URLs', () => {
    const html = '<img src="data:image/png;base64,ABC123" />';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('src="data:image/png;base64,ABC123"');
  });

  it('should skip external URLs when configured', () => {
    const html = '<a href="https://external.com/page.html">Link</a>';
    const result = rewriteHtmlLinks(html, {
      ...baseOptions,
      skipExternal: true,
    });
    expect(result).toContain('href="https://external.com/page.html"');
  });

  it('should handle relative URLs', () => {
    const html = '<a href="/page.html">Link</a>';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('href="./page.html"');
  });
});

describe('LinkRewriter - CSS', () => {
  it('should rewrite url() functions', () => {
    const css = 'background: url(https://example.com/bg.png);';
    const result = rewriteCssLinks(css, baseOptions);
    expect(result).toContain('url(./bg.png)');
  });

  it('should rewrite url() with quotes', () => {
    const css = 'background: url("https://example.com/bg.png");';
    const result = rewriteCssLinks(css, baseOptions);
    expect(result).toContain('url("./bg.png")');
  });

  it('should rewrite @import statements', () => {
    const css = '@import "https://example.com/styles.css";';
    const result = rewriteCssLinks(css, baseOptions);
    expect(result).toContain('@import "./styles.css"');
  });

  it('should handle multiple url() in one declaration', () => {
    const css = 'background: url(https://example.com/bg1.png), url(https://example.com/bg2.png);';
    const result = rewriteCssLinks(css, baseOptions);
    expect(result).toContain('url(./bg1.png)');
    expect(result).toContain('url(./bg2.png)');
  });
});

describe('LinkRewriter - JavaScript', () => {
  it('should rewrite static imports', () => {
    const js = 'import { foo } from "https://example.com/module.js";';
    const result = rewriteJsLinks(js, baseOptions);
    expect(result).toContain('from "./module.js"');
  });

  it('should rewrite dynamic imports', () => {
    const js = 'import("https://example.com/module.js")';
    const result = rewriteJsLinks(js, baseOptions);
    expect(result).toContain('import("./module.js")');
  });

  it('should rewrite fetch calls', () => {
    const js = 'fetch("https://example.com/api/data.json")';
    const result = rewriteJsLinks(js, baseOptions);
    expect(result).toContain('fetch("./api/data.json")');
  });

  it('should rewrite XMLHttpRequest URLs', () => {
    const js = 'xhr.open("GET", "https://example.com/data.json")';
    const result = rewriteJsLinks(js, baseOptions);
    expect(result).toContain('"./data.json"');
  });

  it('should rewrite URL literals', () => {
    const js = 'const url = "https://example.com/page.html";';
    const result = rewriteJsLinks(js, baseOptions);
    expect(result).toContain('"./page.html"');
  });
});

describe('LinkRewriter - Advanced Features', () => {
  it('should preserve query strings when configured', () => {
    const html = '<a href="https://example.com/page.html?foo=bar">Link</a>';
    const result = rewriteHtmlLinks(html, {
      ...baseOptions,
      preserveQueryString: true,
    });
    expect(result).toContain('href="./page.html?foo=bar"');
  });

  it('should preserve hash fragments when configured', () => {
    const html = '<a href="https://example.com/page.html#section">Link</a>';
    const result = rewriteHtmlLinks(html, {
      ...baseOptions,
      preserveHash: true,
    });
    expect(result).toContain('href="./page.html#section"');
  });

  it('should use custom path mappings', () => {
    const html = '<a href="https://example.com/old.html">Link</a>';
    const result = rewriteHtmlLinks(html, {
      ...baseOptions,
      pathMappings: {
        'https://example.com/old.html': './new.html',
      },
    });
    expect(result).toContain('href="./new.html"');
  });

  it('should handle index files', () => {
    const html = '<a href="https://example.com/about/">Link</a>';
    const result = rewriteHtmlLinks(html, baseOptions);
    expect(result).toContain('href="./about/index.html"');
  });
});

describe('LinkRewriter - Class API', () => {
  it('should provide detailed rewrite result', () => {
    const rewriter = new LinkRewriter(baseOptions);
    const html = '<a href="https://example.com/page.html">Link</a>';
    const result = rewriter.rewriteHtml(html);

    expect(result.linksRewritten).toBe(1);
    expect(result.rewrittenUrls).toHaveLength(1);
    expect(result.rewrittenUrls[0].original).toBe('https://example.com/page.html');
    expect(result.rewrittenUrls[0].rewritten).toBe('./page.html');
    expect(result.errors).toHaveLength(0);
  });

  it('should handle errors gracefully', () => {
    const rewriter = new LinkRewriter(baseOptions);
    const html = '<a href="not-a-valid-url://{{}}">Link</a>';
    const result = rewriter.rewriteHtml(html);

    // Should not throw and preserve original
    expect(result.rewritten).toContain('not-a-valid-url://{{}}');
  });
});

describe('LinkRewriter - Batch Processing', () => {
  it('should batch rewrite multiple files', async () => {
    const files = [
      {
        path: 'index.html',
        content: '<a href="https://example.com/page.html">Link</a>',
        type: 'html' as const,
      },
      {
        path: 'style.css',
        content: 'background: url(https://example.com/bg.png);',
        type: 'css' as const,
      },
      {
        path: 'script.js',
        content: 'fetch("https://example.com/data.json")',
        type: 'js' as const,
      },
    ];

    const results = await LinkRewriter.batchRewrite(files, baseOptions);

    expect(results.size).toBe(3);
    expect(results.get('index.html')?.linksRewritten).toBe(1);
    expect(results.get('style.css')?.linksRewritten).toBe(1);
    expect(results.get('script.js')?.linksRewritten).toBe(1);
  });

  it('should generate comprehensive report', async () => {
    const files = [
      {
        path: 'index.html',
        content: '<a href="https://example.com/page.html">Link</a>',
        type: 'html' as const,
      },
    ];

    const results = await LinkRewriter.batchRewrite(files, baseOptions);
    const report = LinkRewriter.generateReport(results);

    expect(report).toContain('Link Rewrite Report');
    expect(report).toContain('index.html');
    expect(report).toContain('Links rewritten: 1');
    expect(report).toContain('Total files processed: 1');
  });
});
