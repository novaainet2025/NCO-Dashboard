# Resource Downloader - Quick Start Guide

## 1-Minute Setup

### Installation

Already included in NCO Dashboard dependencies.

### Basic Usage

```typescript
import { downloadPageResources } from '@/lib/web-downloader/resource-downloader';

const result = await downloadPageResources(page, {
  downloadDir: './downloads/my-site',
  baseUrl: 'https://example.com',
});

console.log(`✅ Downloaded ${result.downloaded} resources`);
```

## Common Use Cases

### Download All Resources

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
});
```

### Download with Progress

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
  onProgress: (p) => console.log(`${p.percentage}%`),
});
```

### Download Only Images

```typescript
const downloader = new ResourceDownloader({ downloadDir, baseUrl });
const all = await downloader.extractResources(page);
const images = all.filter(r => r.type === 'image');
await downloader.downloadAll(images);
```

### Fast Parallel Downloads

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
  maxConcurrent: 20, // Download 20 files at once
});
```

### Retry Failed Downloads

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
  retries: 5, // Retry failed downloads 5 times
});
```

## Resource Types

| Type | What it downloads |
|------|-------------------|
| `image` | PNG, JPG, SVG, WebP, GIF |
| `font` | WOFF, WOFF2, TTF, EOT |
| `stylesheet` | CSS files |
| `script` | JavaScript files |
| `video` | MP4, WebM, etc. |
| `audio` | MP3, WAV, etc. |
| `json` | JSON data files |
| `xml` | XML files |

## Default Options

```typescript
{
  maxConcurrent: 10,    // 10 parallel downloads
  timeout: 30000,       // 30 second timeout
  retries: 3,           // 3 retry attempts
}
```

## Common Patterns

### WebSocket Integration

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
  onProgress: (progress) => {
    ws.send(JSON.stringify({
      type: 'download-progress',
      data: progress,
    }));
  },
});
```

### Error Handling

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
});

if (!result.success) {
  console.error(`${result.failed} resources failed`);
  result.errors.forEach(({ url, error }) => {
    console.error(`- ${url}: ${error}`);
  });
}
```

### Statistics

```typescript
const downloader = new ResourceDownloader({ downloadDir, baseUrl });
await downloader.extractResources(page);
const stats = downloader.getStats();

console.log('Total:', stats.total);
console.log('Images:', stats.byType.image);
console.log('Size:', stats.totalSize, 'bytes');
```

## Output Directory Structure

```
downloads/
└── my-site/
    ├── images/       # All images
    ├── fonts/        # All fonts
    ├── css/          # Stylesheets
    ├── js/           # Scripts
    ├── videos/       # Videos
    ├── audio/        # Audio files
    └── data/         # JSON/XML
```

## Tips

1. **Use high concurrency for many small files** (images, icons)
2. **Use low concurrency for large files** (videos, fonts)
3. **Always handle errors** - some resources may be unavailable
4. **Monitor progress** for long-running downloads
5. **Filter resource types** to download only what you need

## Full Documentation

See [README-PHASE-1.3.md](./README-PHASE-1.3.md) for complete API reference.

## Examples

See [examples/resource-download-usage.ts](./examples/resource-download-usage.ts) for more examples.
