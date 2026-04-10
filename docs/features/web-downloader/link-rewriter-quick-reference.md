# Link Rewriter - Quick Reference Card

## Import

```typescript
import {
  LinkRewriter,
  rewriteHtmlLinks,
  rewriteCssLinks,
  rewriteJsLinks,
} from '@/lib/web-downloader/link-rewriter';
```

## Basic Usage (One-Liners)

```typescript
// HTML
const html = rewriteHtmlLinks(content, { baseUrl: 'https://example.com', outputDir: './downloads' });

// CSS
const css = rewriteCssLinks(content, { baseUrl: 'https://example.com', outputDir: './downloads' });

// JS
const js = rewriteJsLinks(content, { baseUrl: 'https://example.com', outputDir: './downloads' });
```

## Advanced Usage (Class API)

```typescript
const rewriter = new LinkRewriter({
  baseUrl: 'https://example.com',
  outputDir: './downloads',
  preserveHash: true,
  skipExternal: true,
});

const result = rewriter.rewriteHtml(content);
// { original, rewritten, linksRewritten, rewrittenUrls, errors }
```

## Batch Processing

```typescript
const files = [
  { path: 'index.html', content: html, type: 'html' },
  { path: 'style.css', content: css, type: 'css' },
  { path: 'app.js', content: js, type: 'js' },
];

const results = await LinkRewriter.batchRewrite(files, options);
const report = LinkRewriter.generateReport(results);
```

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `baseUrl` | string | required | Base URL of original site |
| `outputDir` | string | required | Output directory |
| `preserveQueryString` | boolean | false | Keep query strings |
| `preserveHash` | boolean | false | Keep hash fragments |
| `pathMappings` | object | {} | Custom URL mappings |
| `skipExternal` | boolean | true | Skip external URLs |

## What Gets Rewritten

| Type | Example |
|------|---------|
| HTML href | `<a href="https://example.com/page.html">` |
| HTML src | `<img src="https://example.com/image.png">` |
| HTML srcset | `srcset="https://example.com/img.png 1x"` |
| Data attrs | `data-src="https://example.com/lazy.jpg"` |
| Inline styles | `style="background: url(...)"` |
| CSS url() | `background: url(https://example.com/bg.png)` |
| CSS @import | `@import "https://example.com/base.css"` |
| JS imports | `import { x } from "https://example.com/mod.js"` |
| JS fetch | `fetch("https://example.com/data.json")` |

## What's Preserved

- Hash-only links: `#section`
- Data URLs: `data:image/png;base64,...`
- Blob URLs: `blob:https://...`
- Special protocols: `mailto:`, `tel:`, `javascript:`

## Common Patterns

### Preserve Anchors
```typescript
rewriteHtmlLinks(html, {
  baseUrl: url,
  outputDir: dir,
  preserveHash: true  // Keep #section links
});
```

### Custom Mappings
```typescript
rewriteHtmlLinks(html, {
  baseUrl: url,
  outputDir: dir,
  pathMappings: {
    'https://example.com/old.html': './new.html'
  }
});
```

### Keep Query Strings
```typescript
rewriteHtmlLinks(html, {
  baseUrl: url,
  outputDir: dir,
  preserveQueryString: true  // Keep ?foo=bar
});
```

## Plugin Integration

```typescript
// Single file
await rewriteLinksInFile(filePath, baseUrl, outputDir);

// Directory
await rewriteLinksInDirectory(directory, baseUrl, outputDir);
```

## Example Conversions

```
https://example.com/page.html       → ./page.html
https://example.com/about/          → ./about/index.html
https://example.com/img.png?v=1     → ./img.png (default)
https://example.com/img.png?v=1     → ./img.png?v=1 (preserveQueryString: true)
https://example.com/page.html#top   → ./page.html (default)
https://example.com/page.html#top   → ./page.html#top (preserveHash: true)
https://external.com/page.html      → https://external.com/page.html (skipExternal: true)
```

## Testing

```bash
npm test src/lib/web-downloader/__tests__/link-rewriter.test.ts
```

## Documentation

- Full docs: `docs/web-downloader-link-rewriter.md`
- Examples: `src/lib/web-downloader/__tests__/link-rewriter.example.ts`
- Summary: `docs/PHASE-1.4-LINK-REWRITER-SUMMARY.md`

---

**Quick Tip**: Use `rewriteHtmlLinks()` for simple cases, `LinkRewriter` class for detailed results and batch processing.
