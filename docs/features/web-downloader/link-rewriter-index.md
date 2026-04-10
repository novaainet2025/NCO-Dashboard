# Link Rewriter Engine - Documentation Index

## Overview

The Link Rewriter Engine (Phase 1.4) is a comprehensive URL conversion system for NCO Web Downloader. It converts absolute URLs to relative paths, enabling local preview of downloaded websites.

**Implementation Date**: 2025-12-25
**Status**: ✅ Production Ready
**Total Code**: 2,384 lines (code + tests + docs)

## Documentation Files

### 1. Quick Reference (START HERE)

📄 **[link-rewriter-quick-reference.md](./link-rewriter-quick-reference.md)**

One-page quick reference with common usage patterns, options, and examples.

**Best for**: Quick lookups, copy-paste examples

### 2. Complete API Documentation

📄 **[web-downloader-link-rewriter.md](./web-downloader-link-rewriter.md)**

Comprehensive documentation covering:
- All API methods
- Configuration options
- Conversion examples (HTML, CSS, JS)
- Advanced features
- Best practices
- Troubleshooting

**Best for**: Learning the API, understanding features, integration

### 3. Implementation Summary

📄 **[PHASE-1.4-LINK-REWRITER-SUMMARY.md](./PHASE-1.4-LINK-REWRITER-SUMMARY.md)**

Project summary including:
- Files created
- Features implemented
- Verification checklist
- Performance characteristics
- Testing instructions
- Future enhancements

**Best for**: Project overview, verification, planning

## Source Code Files

### Core Implementation

📁 **src/lib/web-downloader/link-rewriter.ts** (665 lines)

Main implementation:
- `LinkRewriter` class
- `rewriteHtmlLinks()` function
- `rewriteCssLinks()` function
- `rewriteJsLinks()` function
- Batch processing API
- Report generation

### Tests

📁 **src/lib/web-downloader/__tests__/link-rewriter.test.ts** (239 lines)

Comprehensive test suite:
- 30+ test cases
- HTML, CSS, JS rewriting tests
- Advanced features tests
- Batch processing tests
- Error handling tests

### Examples

📁 **src/lib/web-downloader/__tests__/link-rewriter.example.ts** (438 lines)

10 practical examples:
1. Basic HTML rewriting
2. CSS rewriting
3. JavaScript rewriting
4. Custom mappings
5. Preserve URL parts
6. Detailed results
7. Batch processing
8. Complete website rewrite
9. Responsive images
10. Lazy loading

### Integration

📁 **vite-web-downloader-plugin.ts** (updated)

Integration functions:
- `rewriteLinksInFile()` - Single file rewrite
- `rewriteLinksInDirectory()` - Batch directory rewrite

## Usage Examples

### Quick Start (30 seconds)

```typescript
import { rewriteHtmlLinks } from '@/lib/web-downloader/link-rewriter';

const html = '<a href="https://example.com/page.html">Link</a>';
const result = rewriteHtmlLinks(html, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
});
// Result: '<a href="./page.html">Link</a>'
```

### Production Usage (2 minutes)

```typescript
import { LinkRewriter } from '@/lib/web-downloader/link-rewriter';

const rewriter = new LinkRewriter({
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
  preserveHash: true,
  skipExternal: true,
});

const result = rewriter.rewriteHtml(html);
console.log(`Rewritten ${result.linksRewritten} links`);

if (result.errors.length > 0) {
  console.error('Errors:', result.errors);
}
```

### Batch Processing (5 minutes)

```typescript
const files = [
  { path: 'index.html', content: html, type: 'html' },
  { path: 'style.css', content: css, type: 'css' },
  { path: 'app.js', content: js, type: 'js' },
];

const results = await LinkRewriter.batchRewrite(files, {
  baseUrl: 'https://example.com',
  outputDir: './downloads/example',
});

const report = LinkRewriter.generateReport(results);
console.log(report);
```

## Features at a Glance

### Supported Formats

| Format | Elements | Status |
|--------|----------|--------|
| **HTML** | href, src, srcset, data-*, meta tags, inline styles | ✅ |
| **CSS** | url(), @import | ✅ |
| **JavaScript** | import, fetch, XHR, URL literals | ✅ |

### Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `baseUrl` | required | Base URL of original site |
| `outputDir` | required | Output directory |
| `preserveQueryString` | false | Keep query strings |
| `preserveHash` | false | Keep hash fragments |
| `pathMappings` | {} | Custom URL mappings |
| `skipExternal` | true | Skip external URLs |

### URL Handling

| URL Type | Behavior |
|----------|----------|
| Internal URLs | Converted to relative paths |
| External URLs | Preserved (if skipExternal: true) |
| Hash links (#) | Always preserved |
| Data URLs | Always preserved |
| Special protocols | Always preserved |

## Testing

### Run Tests

```bash
# All tests
npm test

# Specific file
npx vitest src/lib/web-downloader/__tests__/link-rewriter.test.ts

# With coverage
npx vitest --coverage
```

### Run Examples

```typescript
import { runAllExamples } from '@/lib/web-downloader/__tests__/link-rewriter.example';

runAllExamples();
```

## Integration Guide

### Step 1: Import

```typescript
import { LinkRewriter } from '@/lib/web-downloader/link-rewriter';
```

### Step 2: Configure

```typescript
const options = {
  baseUrl: downloadedSiteUrl,
  outputDir: saveDirectory,
  preserveHash: true,
  skipExternal: true,
};
```

### Step 3: Process Files

```typescript
// Single file
const result = await rewriteLinksInFile(htmlPath, baseUrl, outputDir);

// Entire directory
const stats = await rewriteLinksInDirectory(downloadDir, baseUrl, outputDir);
```

## Performance

- **HTML (100KB)**: ~10-20ms
- **CSS (50KB)**: ~5-10ms
- **JS (200KB)**: ~20-40ms
- **Batch (100 files)**: ~1-2 seconds

*Results may vary based on file complexity*

## Common Use Cases

### 1. Website Download Post-Processing

After downloading a website, rewrite all links to enable local preview:

```typescript
await rewriteLinksInDirectory(
  './downloads/site',
  'https://example.com',
  './downloads/site'
);
```

### 2. HTML to Next.js Migration

Prepare HTML files for Next.js by converting URLs:

```typescript
const result = rewriter.rewriteHtml(html);
// Use result.rewritten in Next.js component
```

### 3. Static Site Generation

Generate static sites with relative paths:

```typescript
const files = await collectAllFiles('./src');
const results = await LinkRewriter.batchRewrite(files, options);
```

## Troubleshooting

### Links Not Rewriting

✓ Check that `baseUrl` matches the site domain
✓ Verify file extensions (.html, .css, .js)
✓ Ensure URLs are internal (same domain)

### Broken Local Preview

✓ Make sure all resources are downloaded
✓ Check relative paths are correct
✓ Verify directory structure

### Performance Issues

✓ Use batch processing for multiple files
✓ Consider processing files in parallel
✓ Profile regex patterns if needed

## API Reference

### LinkRewriter Class

```typescript
class LinkRewriter {
  constructor(options: LinkRewriteOptions)

  // Instance methods
  rewriteHtml(html: string): RewriteResult
  rewriteCss(css: string): RewriteResult
  rewriteJavaScript(js: string): RewriteResult

  // Static methods
  static batchRewrite(files, options): Promise<Map<string, RewriteResult>>
  static generateReport(results): string
}
```

### Convenience Functions

```typescript
rewriteHtmlLinks(html: string, options: LinkRewriteOptions): string
rewriteCssLinks(css: string, options: LinkRewriteOptions): string
rewriteJsLinks(js: string, options: LinkRewriteOptions): string
```

### Plugin Integration Functions

```typescript
rewriteLinksInFile(filePath, baseUrl, outputDir): Promise<Result>
rewriteLinksInDirectory(directory, baseUrl, outputDir): Promise<Stats>
```

## Future Enhancements

### Planned (High Priority)

- [ ] Source map support
- [ ] SVG href rewriting
- [ ] Streaming API for large files
- [ ] Worker thread parallelization

### Under Consideration

- [ ] XML document support
- [ ] Plugin architecture for custom rewriters
- [ ] URL validation and verification
- [ ] Automatic resource downloading
- [ ] CDN fallback integration

## Support

### Questions?

1. Check [Quick Reference](./link-rewriter-quick-reference.md) for common patterns
2. Read [API Documentation](./web-downloader-link-rewriter.md) for detailed info
3. Review [Examples](../src/lib/web-downloader/__tests__/link-rewriter.example.ts) for usage patterns
4. Check [Tests](../src/lib/web-downloader/__tests__/link-rewriter.test.ts) for edge cases

### Found a Bug?

1. Check [Troubleshooting Guide](./web-downloader-link-rewriter.md#troubleshooting)
2. Review test cases to see if it's expected behavior
3. Create an issue with reproducible example

### Want to Contribute?

1. Read [Implementation Summary](./PHASE-1.4-LINK-REWRITER-SUMMARY.md)
2. Check [Future Enhancements](#future-enhancements)
3. Review existing code structure
4. Add tests for new features

## File Tree

```
NCO-Dashboard/
├── src/lib/web-downloader/
│   ├── link-rewriter.ts                    # Core implementation (665 lines)
│   └── __tests__/
│       ├── link-rewriter.test.ts           # Test suite (239 lines)
│       └── link-rewriter.example.ts        # Examples (438 lines)
├── docs/
│   ├── link-rewriter-index.md              # This file
│   ├── link-rewriter-quick-reference.md    # Quick reference
│   ├── web-downloader-link-rewriter.md     # Complete docs
│   └── PHASE-1.4-LINK-REWRITER-SUMMARY.md  # Summary
└── vite-web-downloader-plugin.ts           # Integration (updated)
```

## Statistics

- **Total Lines**: 2,384
- **Core Code**: 665 lines
- **Tests**: 239 lines (30+ test cases)
- **Examples**: 438 lines (10 examples)
- **Documentation**: 1,042 lines

## Version History

### v1.0.0 (2025-12-25)

Initial release with:
- HTML, CSS, JavaScript link rewriting
- Batch processing support
- Comprehensive test suite
- Complete documentation
- Plugin integration

---

## Quick Navigation

- [Quick Reference](./link-rewriter-quick-reference.md) - One-page cheat sheet
- [API Documentation](./web-downloader-link-rewriter.md) - Complete guide
- [Implementation Summary](./PHASE-1.4-LINK-REWRITER-SUMMARY.md) - Project overview
- [Source Code](../src/lib/web-downloader/link-rewriter.ts) - Implementation
- [Tests](../src/lib/web-downloader/__tests__/link-rewriter.test.ts) - Test suite
- [Examples](../src/lib/web-downloader/__tests__/link-rewriter.example.ts) - Usage examples

---

**Project**: NCO Dashboard
**Phase**: 1.4 - Link Rewriter Engine
**Status**: ✅ Production Ready
**Last Updated**: 2025-12-25
