# Resource Downloader - Quick Reference Card

## Import

```typescript
import { downloadPageResources, ResourceDownloader } from '@/lib/web-downloader/resource-downloader';
```

## One-Line Usage

```typescript
const result = await downloadPageResources(page, { downloadDir: './downloads', baseUrl: url });
```

## Constructor

```typescript
new ResourceDownloader({
  downloadDir: string,      // Required
  baseUrl: string,          // Required
  maxConcurrent?: number,   // Default: 10
  timeout?: number,         // Default: 30000
  retries?: number,         // Default: 3
  userAgent?: string,       // Default: Mozilla/5.0...
  onProgress?: (progress: DownloadProgress) => void
})
```

## Main Methods

| Method | Description | Returns |
|--------|-------------|---------|
| `extractResources(page)` | Extract all resources from page | `Promise<ResourceItem[]>` |
| `downloadAll(resources?)` | Download all/specific resources | `Promise<DownloadResult>` |
| `getStats()` | Get download statistics | `DownloadStats` |
| `clear()` | Clear downloaded resources | `void` |

## Resource Types

```typescript
type ResourceType =
  | 'image'       // PNG, JPG, SVG, WebP, AVIF, GIF
  | 'font'        // WOFF, WOFF2, TTF, EOT
  | 'stylesheet'  // CSS
  | 'script'      // JS
  | 'video'       // MP4, WebM, OGV
  | 'audio'       // MP3, WAV, OGG
  | 'json'        // JSON
  | 'xml'         // XML
  | 'other';      // Other files
```

## Progress Callback

```typescript
onProgress: (progress) => {
  // progress.total: number
  // progress.completed: number
  // progress.failed: number
  // progress.current: string | null
  // progress.percentage: number
}
```

## Result Interface

```typescript
interface DownloadResult {
  success: boolean;
  totalResources: number;
  downloaded: number;
  failed: number;
  resources: ResourceItem[];
  errors: Array<{ url: string; error: string }>;
}
```

## Common Patterns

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

### High-Speed Downloads

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
  maxConcurrent: 20,  // 20 parallel downloads
  timeout: 60000,     // 60s timeout
});
```

### Retry Failed Downloads

```typescript
const result = await downloadPageResources(page, {
  downloadDir: './downloads',
  baseUrl: url,
  retries: 5,  // Retry 5 times
});
```

## Error Handling

```typescript
const result = await downloadPageResources(page, { downloadDir, baseUrl });

if (!result.success) {
  console.error(`${result.failed} resources failed`);
  result.errors.forEach(({ url, error }) => {
    console.error(`${url}: ${error}`);
  });
}
```

## Output Structure

```
downloads/
└── site/
    ├── images/      # All images
    ├── fonts/       # All fonts
    ├── css/         # Stylesheets
    ├── js/          # Scripts
    ├── videos/      # Videos
    ├── audio/       # Audio
    ├── data/        # JSON/XML
    └── other/       # Other files
```

## Statistics

```typescript
const stats = downloader.getStats();
// stats.total: number
// stats.byType: Record<ResourceType, number>
// stats.byStatus: Record<string, number>
// stats.totalSize: number
```

## Default Options

```typescript
{
  maxConcurrent: 10,
  timeout: 30000,
  retries: 3,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
}
```

## Performance Tips

1. Use high concurrency (20+) for many small files
2. Use low concurrency (5-10) for large files
3. Increase timeout for slow connections
4. Filter resource types to download only what you need
5. Monitor progress to track long-running downloads

## Files

- `resource-downloader.ts` - Main implementation (669 lines)
- `promise-pool.ts` - Concurrency utility (29 lines)
- `__tests__/resource-downloader.test.ts` - Tests (219 lines)
- `examples/resource-download-usage.ts` - Examples (200+ lines)

## Documentation

- [README-PHASE-1.3.md](./README-PHASE-1.3.md) - Complete API reference
- [QUICK-START.md](./QUICK-START.md) - Quick start guide
- [INTEGRATION-GUIDE.md](./INTEGRATION-GUIDE.md) - Integration guide
- [ARCHITECTURE-DIAGRAM.md](./ARCHITECTURE-DIAGRAM.md) - Architecture
- [VERIFICATION-CHECKLIST.md](./VERIFICATION-CHECKLIST.md) - Verification

## Status

Version: 1.3.0
Status: Complete and tested
Date: 2025-12-25
