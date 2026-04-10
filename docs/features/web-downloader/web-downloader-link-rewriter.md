# Web Downloader Link Rewriter Engine

## Overview

The Link Rewriter Engine is a Phase 1.4 feature of NCO Web Downloader that provides comprehensive link conversion for downloaded websites. It converts absolute URLs to relative paths, enabling local preview of downloaded sites without external dependencies.

## Features

### Supported Conversions

1. **HTML Attributes**
   - `href` - anchor tags, link tags
   - `src` - images, scripts, iframes
   - `srcset` - responsive images
   - `data-*` - lazy loading attributes
   - Meta tags (og:image, twitter:image, etc.)
   - Inline styles

2. **CSS**
   - `url()` functions
   - `@import` statements
   - Inline style attributes

3. **JavaScript**
   - Static imports (`import ... from 'url'`)
   - Dynamic imports (`import('url')`)
   - `fetch()` calls
   - `XMLHttpRequest` URLs
   - URL string literals

### Configuration Options

```typescript
interface LinkRewriteOptions {
  baseUrl: string;              // Base URL of original site
  outputDir: string;            // Output directory for resources
  preserveQueryString?: boolean; // Keep query strings (default: false)
  preserveHash?: boolean;        // Keep hash fragments (default: false)
  pathMappings?: Record<string, string>; // Custom URL mappings
  skipExternal?: boolean;        // Skip external URLs (default: true)
}
```

## Usage

### Basic API

#### Rewrite HTML

```typescript
import { rewriteHtmlLinks } from '@/lib/web-downloader/link-rewriter';

const html = '<a href="https://example.com/page.html">Link</a>';
const rewritten = rewriteHtmlLinks(html, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
});
// Result: '<a href="./page.html">Link</a>'
```

#### Rewrite CSS

```typescript
import { rewriteCssLinks } from '@/lib/web-downloader/link-rewriter';

const css = 'background: url(https://example.com/bg.png);';
const rewritten = rewriteCssLinks(css, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
});
// Result: 'background: url(./bg.png);'
```

#### Rewrite JavaScript

```typescript
import { rewriteJsLinks } from '@/lib/web-downloader/link-rewriter';

const js = 'fetch("https://example.com/api/data.json")';
const rewritten = rewriteJsLinks(js, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
});
// Result: 'fetch("./api/data.json")'
```

### Advanced API

#### Class-Based API with Detailed Results

```typescript
import { LinkRewriter } from '@/lib/web-downloader/link-rewriter';

const rewriter = new LinkRewriter({
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
  preserveHash: true,
  skipExternal: true,
});

const result = rewriter.rewriteHtml(htmlContent);

console.log('Links rewritten:', result.linksRewritten);
console.log('Rewrites:', result.rewrittenUrls);
console.log('Errors:', result.errors);
```

Result object:

```typescript
interface RewriteResult {
  original: string;           // Original content
  rewritten: string;          // Rewritten content
  linksRewritten: number;     // Count of rewritten links
  rewrittenUrls: Array<{      // Detailed rewrite log
    original: string;
    rewritten: string;
  }>;
  errors: Array<{             // Errors encountered
    url: string;
    error: string;
  }>;
}
```

#### Batch Processing

```typescript
import { LinkRewriter } from '@/lib/web-downloader/link-rewriter';

const files = [
  { path: 'index.html', content: html, type: 'html' },
  { path: 'style.css', content: css, type: 'css' },
  { path: 'script.js', content: js, type: 'js' },
];

const results = await LinkRewriter.batchRewrite(files, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
});

// Generate report
const report = LinkRewriter.generateReport(results);
console.log(report);
```

Report output:

```
=== Link Rewrite Report ===

File: index.html
  Links rewritten: 5
  Sample rewrites:
    https://example.com/page.html → ./page.html
    https://example.com/image.png → ./image.png

File: style.css
  Links rewritten: 3

File: script.js
  Links rewritten: 2

Total files processed: 3
Total links rewritten: 10
Total errors: 0
```

### Integration with Web Downloader Plugin

The Link Rewriter is integrated into `vite-web-downloader-plugin.ts` with utility functions:

#### Single File Rewrite

```typescript
const result = await rewriteLinksInFile(
  '/path/to/file.html',
  'https://example.com',
  './downloads/example'
);

if (result.rewritten) {
  console.log(`Rewritten ${result.linksCount} links`);
}
```

#### Directory Batch Rewrite

```typescript
const stats = await rewriteLinksInDirectory(
  './downloads/example',
  'https://example.com',
  './downloads/example'
);

console.log(`Processed ${stats.totalFiles} files`);
console.log(`Rewritten ${stats.rewrittenFiles} files`);
console.log(`Total links: ${stats.totalLinks}`);
```

## Conversion Examples

### HTML Examples

#### Basic Links

```html
<!-- Before -->
<a href="https://example.com/about.html">About</a>

<!-- After -->
<a href="./about.html">About</a>
```

#### Images with srcset

```html
<!-- Before -->
<img srcset="https://example.com/img1.png 1x, https://example.com/img2.png 2x" />

<!-- After -->
<img srcset="./img1.png 1x, ./img2.png 2x" />
```

#### Data Attributes

```html
<!-- Before -->
<div data-src="https://example.com/lazy.jpg"></div>

<!-- After -->
<div data-src="./lazy.jpg"></div>
```

#### Inline Styles

```html
<!-- Before -->
<div style="background: url(https://example.com/bg.jpg)"></div>

<!-- After -->
<div style="background: url(./bg.jpg)"></div>
```

### CSS Examples

#### URL Functions

```css
/* Before */
.header {
  background: url(https://example.com/header-bg.png);
}

/* After */
.header {
  background: url(./header-bg.png);
}
```

#### Import Statements

```css
/* Before */
@import "https://example.com/base.css";

/* After */
@import "./base.css";
```

### JavaScript Examples

#### Static Imports

```javascript
// Before
import { utils } from "https://example.com/utils.js";

// After
import { utils } from "./utils.js";
```

#### Dynamic Imports

```javascript
// Before
const module = await import("https://example.com/module.js");

// After
const module = await import("./module.js");
```

#### Fetch Calls

```javascript
// Before
fetch("https://example.com/api/data.json")

// After
fetch("./api/data.json")
```

## Advanced Features

### Custom Path Mappings

Map specific URLs to custom paths:

```typescript
const rewritten = rewriteHtmlLinks(html, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
  pathMappings: {
    'https://example.com/old-page.html': './new-page.html',
    'https://example.com/v1/api': './api',
  },
});
```

### Preserve Query Strings

Keep URL parameters intact:

```typescript
const rewritten = rewriteHtmlLinks(html, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
  preserveQueryString: true,
});

// Input:  href="https://example.com/page.html?foo=bar"
// Output: href="./page.html?foo=bar"
```

### Preserve Hash Fragments

Keep anchor links:

```typescript
const rewritten = rewriteHtmlLinks(html, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
  preserveHash: true,
});

// Input:  href="https://example.com/page.html#section"
// Output: href="./page.html#section"
```

### Skip External URLs

Only rewrite internal links:

```typescript
const rewritten = rewriteHtmlLinks(html, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
  skipExternal: true,
});

// Internal:  https://example.com/page.html  → ./page.html
// External:  https://other.com/page.html    → https://other.com/page.html (unchanged)
```

## Special Handling

### Preserved URLs

The following URL types are never modified:

- Hash-only links: `#section`
- Data URLs: `data:image/png;base64,...`
- Blob URLs: `blob:https://...`
- Protocol schemes: `mailto:`, `tel:`, `javascript:`, `about:`

### Index Files

Directories are automatically appended with `index.html`:

```
https://example.com/about/     → ./about/index.html
https://example.com/products   → ./products/index.html
```

## Error Handling

The Link Rewriter gracefully handles errors:

```typescript
const result = rewriter.rewriteHtml(html);

if (result.errors.length > 0) {
  console.error('Errors encountered:');
  result.errors.forEach(err => {
    console.error(`  ${err.url}: ${err.error}`);
  });
}
```

Errors don't stop processing - invalid URLs are preserved as-is.

## Performance

- **Regex-based**: Fast pattern matching
- **Streaming-ready**: Can process large files
- **Batch optimized**: Efficient multi-file processing
- **Memory efficient**: No DOM parsing required for most operations

## Testing

Run the comprehensive test suite:

```bash
npm test src/lib/web-downloader/__tests__/link-rewriter.test.ts
```

Test coverage includes:

- HTML attribute rewriting
- CSS url() and @import
- JavaScript imports and fetch
- srcset and data attributes
- Custom mappings and options
- Error handling
- Batch processing

## Integration Points

### In Download Pipeline

The Link Rewriter integrates at the post-download phase:

```
1. Download HTML/CSS/JS
2. Save to disk
3. Run Link Rewriter ← Here
4. Verify local preview
```

### API Endpoint

Available via web downloader plugin:

```
POST /api/web-downloader/rewrite-links
{
  "downloadId": "dl-123",
  "options": {
    "preserveQueryString": false,
    "preserveHash": true
  }
}
```

## Best Practices

1. **Run after download**: Rewrite links after all resources are downloaded
2. **Preserve hashes**: Enable `preserveHash: true` for anchor navigation
3. **Skip external**: Set `skipExternal: true` to keep CDN links functional
4. **Check errors**: Always review the errors array in results
5. **Batch processing**: Use `batchRewrite()` for multiple files

## Troubleshooting

### Links not rewriting

- Check that `baseUrl` matches the downloaded site
- Verify file extensions are supported (.html, .css, .js)
- Ensure URLs are internal (same domain)

### Broken local preview

- Make sure all resources are downloaded
- Check that relative paths are correct
- Verify output directory structure

### Performance issues

- Use batch processing for multiple files
- Consider processing files in parallel
- Profile regex patterns if needed

## Future Enhancements

Planned features:

- [ ] Source map support
- [ ] SVG href rewriting
- [ ] XML document support
- [ ] Streaming API for large files
- [ ] Worker thread parallelization

---

**Project**: NCO Dashboard
**Phase**: 1.4 - Link Rewriter Engine
**Status**: ✅ Implemented
**Location**: `src/lib/web-downloader/link-rewriter.ts`
