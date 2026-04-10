# Font Processor - @font-face CSS Processor

Complete TypeScript implementation for extracting, downloading, and processing web fonts from CSS `@font-face` declarations.

## Features

- **@font-face Extraction**: Parse CSS and extract all `@font-face` declarations
- **Font Download**: Download fonts from `src: url()` entries with resumable progress
- **Format Support**: Handle woff, woff2, ttf, otf, eot formats
- **Path Update**: Automatically update CSS paths to local file references
- **Data URL Support**: Skip or process data: URLs
- **Verification**: Validate font files using magic bytes
- **Batch Processing**: Download multiple fonts with concurrency control
- **Error Handling**: Comprehensive error reporting and recovery
- **CSS Asset Processing**: Extract and manage all CSS-embedded assets

## Installation

The font processor is part of the web-downloader module:

```typescript
import {
  FontProcessor,
  processFonts,
  extractFontFaces,
  processCssAssets,
} from '@/lib/web-downloader';
```

## Quick Start

### Basic Font Processing

```typescript
import { processFonts } from '@/lib/web-downloader';

const result = await processFonts({
  cssContent: `
    @font-face {
      font-family: 'Inter';
      src: url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMQ.woff2') format('woff2');
    }
  `,
  baseUrl: 'https://example.com/',
  saveDir: './downloads/fonts',
});

console.log(`Processed ${result.statistics.processedFonts} fonts`);
console.log(`Updated CSS length: ${result.updatedCss.length}`);
```

### Extract Fonts Without Downloading

```typescript
import { extractFontFaces } from '@/lib/web-downloader';

const fonts = extractFontFaces(cssContent);

fonts.forEach((font) => {
  console.log(`Font: ${font.fontFamily}`);
  console.log(`  Weight: ${font.weight || 'normal'}`);
  console.log(`  Sources: ${font.sources.length}`);
});
```

### Process CSS Assets (Fonts + Imports)

```typescript
import { processCssAssets } from '@/lib/web-downloader';

const result = await processCssAssets({
  cssPath: 'styles.css',
  cssContent: cssString,
  baseUrl: 'https://example.com/',
  saveDir: './downloads',
  processFonts: true,
  processImports: true,
  processImages: true,
});

console.log('Statistics:', result.statistics);
```

## API Reference

### FontProcessor Class

```typescript
class FontProcessor {
  constructor(options: FontProcessorOptions);
  async process(): Promise<FontProcessorResult>;
}
```

#### Options

```typescript
interface FontProcessorOptions {
  cssContent: string;           // CSS content to process
  baseUrl: string;              // Base URL for resolving relative URLs
  saveDir: string;              // Directory to save downloaded fonts
  maxConcurrency?: number;      // Max simultaneous downloads (default: 5)
  timeout?: number;             // Download timeout in ms (default: 30000)
  headers?: Record<string, string>; // Custom HTTP headers
  skipDataUrls?: boolean;       // Skip data: URLs (default: true)
  verifyDownloads?: boolean;    // Verify font files (default: true)
}
```

#### Result

```typescript
interface FontProcessorResult {
  success: boolean;
  processedFonts: ProcessedFont[];
  updatedCss: string;
  errors: Array<{ url: string; error: string }>;
  statistics: {
    totalFonts: number;
    processedFonts: number;
    failedFonts: number;
    totalSize: number;
  };
}
```

### ProcessedFont

```typescript
interface ProcessedFont {
  fontFamily: string;        // CSS font-family name
  originalUrl: string;       // Original download URL
  localPath: string;         // Local file path
  format: FontFormat;        // Font format (woff, woff2, ttf, otf, eot)
  size: number;              // File size in bytes
  hash: string;              // SHA256 hash (first 16 chars)
  weight?: string;           // CSS font-weight
  style?: string;            // CSS font-style
}
```

### Utility Functions

#### processFonts()

```typescript
async function processFonts(options: FontProcessorOptions): Promise<FontProcessorResult>
```

Extract and download fonts from CSS.

#### extractFontFaces()

```typescript
function extractFontFaces(cssContent: string): FontFaceDeclaration[]
```

Extract `@font-face` declarations without downloading.

#### validateFontFile()

```typescript
async function validateFontFile(filePath: string, format: FontFormat): Promise<boolean>
```

Verify a font file using magic bytes.

### CssAssetProcessor Class

```typescript
class CssAssetProcessor {
  constructor(options: CssAssetProcessorOptions);
  async process(): Promise<AssetProcessingResult>;
}
```

Process all CSS assets (fonts, images, imports).

#### Options

```typescript
interface CssAssetProcessorOptions {
  cssPath: string;           // Path to CSS file
  cssContent: string;        // CSS content
  baseUrl: string;           // Base URL
  saveDir: string;           // Save directory
  processImages?: boolean;   // Process image URLs (default: true)
  processImports?: boolean;  // Process @import statements (default: true)
  processFonts?: boolean;    // Process @font-face (default: true)
  maxConcurrency?: number;   // Max concurrent operations (default: 5)
  timeout?: number;          // Operation timeout (default: 30000)
  verifyAssets?: boolean;    // Verify assets (default: true)
}
```

## Supported Font Formats

| Format | Extension | MIME Type | Magic Bytes | Usage |
|--------|-----------|-----------|-------------|-------|
| WOFF2  | .woff2    | font/woff2 | `wOF2` | Modern browsers (recommended) |
| WOFF   | .woff     | font/woff | `wOFF` | Legacy and modern browsers |
| TTF    | .ttf      | font/ttf | `\x00\x01\x00\x00` or `true` | System fonts |
| OTF    | .otf      | font/otf | `OTTO` | Professional fonts |
| EOT    | .eot      | application/vnd.ms-fontobject | `LP` | IE legacy |

## Format Detection

The processor automatically detects font formats from:

1. **URL extension** (`.woff2`, `.woff`, `.ttf`, `.otf`, `.eot`)
2. **CSS format() hint** (e.g., `format('woff2')`)
3. **File magic bytes** (during verification)

## Examples

### Example 1: Download Google Fonts

```typescript
import { processFonts } from '@/lib/web-downloader';

const googleFontsCss = `
  @font-face {
    font-family: 'Roboto';
    src: url('https://fonts.gstatic.com/s/roboto/v32/KFOmCnqEu92Fr1Mu4mxK.woff2') format('woff2');
  }

  @font-face {
    font-family: 'Roboto';
    src: url('https://fonts.gstatic.com/s/roboto/v32/KFOjCnqEu92Fr1Mu4mxKKQ.woff2') format('woff2');
    font-weight: 700;
  }
`;

const result = await processFonts({
  cssContent: googleFontsCss,
  baseUrl: 'https://fonts.googleapis.com/',
  saveDir: './public/fonts',
  timeout: 30000,
  verifyDownloads: true,
});

// Save updated CSS
if (result.success) {
  const updatedCss = result.updatedCss;
  // ... write to file
}
```

### Example 2: Process Complete CSS Bundle

```typescript
import { processCssAssets } from '@/lib/web-downloader';

const result = await processCssAssets({
  cssPath: 'bundle.css',
  cssContent: await readFile('bundle.css', 'utf-8'),
  baseUrl: 'https://cdn.example.com/css/',
  saveDir: './downloads/assets',
  processFonts: true,
  processImages: true,
  processImports: true,
});

console.log(`Processed ${result.statistics.processedAssets} assets`);
console.log(`Total size: ${(result.statistics.totalSize / 1024 / 1024).toFixed(2)}MB`);

// Save updated CSS
if (result.success) {
  await writeFile('./downloads/updated.css', result.updatedCss);
}
```

### Example 3: Batch Processing Multiple Sites

```typescript
import { processFonts } from '@/lib/web-downloader';

const sites = [
  { url: 'https://site1.com/', css: cssContent1 },
  { url: 'https://site2.com/', css: cssContent2 },
];

for (const site of sites) {
  const result = await processFonts({
    cssContent: site.css,
    baseUrl: site.url,
    saveDir: `./downloads/${new URL(site.url).hostname}`,
    maxConcurrency: 3,
  });

  console.log(`${site.url}: ${result.statistics.processedFonts} fonts`);
}
```

### Example 4: Error Handling

```typescript
import { processFonts } from '@/lib/web-downloader';

const result = await processFonts({
  cssContent: cssWithMixedFonts,
  baseUrl: 'https://example.com/',
  saveDir: './downloads',
});

console.log('Summary:');
console.log(`  Processed: ${result.statistics.processedFonts}`);
console.log(`  Failed: ${result.statistics.failedFonts}`);
console.log(`  Success: ${result.success}`);

if (result.errors.length > 0) {
  console.log('\nErrors:');
  result.errors.forEach((err) => {
    console.error(`  ${err.url}: ${err.error}`);
  });
}
```

## Performance Optimization

### Concurrency Control

```typescript
// Download up to 10 fonts simultaneously
const result = await processFonts({
  cssContent,
  baseUrl,
  saveDir,
  maxConcurrency: 10, // Increase for faster downloads
});
```

### Timeout Configuration

```typescript
// 60 second timeout for slow connections
const result = await processFonts({
  cssContent,
  baseUrl,
  saveDir,
  timeout: 60000, // milliseconds
});
```

### Skip Verification for Speed

```typescript
// Disable verification if you trust the source
const result = await processFonts({
  cssContent,
  baseUrl,
  saveDir,
  verifyDownloads: false, // Faster but less safe
});
```

## File Structure

```
downloads/
├── fonts/
│   ├── inter_1734096012345.woff2
│   ├── roboto_1734096012346.woff2
│   ├── roboto_1734096012347.woff2  (bold)
│   └── poppins_1734096012348.ttf
└── styles.css (updated)
```

## CSS Path Updates

**Original CSS:**
```css
@font-face {
  font-family: 'Inter';
  src: url('https://fonts.gstatic.com/s/inter/v13/UcC73FwrK3iLTeHuS_fQMQ.woff2') format('woff2');
}
```

**Updated CSS:**
```css
@font-face {
  font-family: 'Inter';
  src: url('fonts/inter_1734096012345.woff2') format('woff2');
}
```

## File Verification

Font files are verified using magic bytes to ensure they're valid:

```typescript
// Verify individual file
import { validateFontFile } from '@/lib/web-downloader';

const isValid = await validateFontFile('./fonts/myfont.woff2', 'woff2');
console.log(isValid ? 'Font is valid' : 'Font is corrupted');
```

## TypeScript Types

All types are exported from the module:

```typescript
import type {
  FontFormat,
  FontProcessorResult,
  ProcessedFont,
} from '@/lib/web-downloader';
```

## Error Handling

The processor provides detailed error information:

```typescript
const result = await processFonts(options);

result.errors.forEach((err) => {
  console.error(`Font: ${err.url}`);
  console.error(`Reason: ${err.error}`);

  // Common errors:
  // - Invalid URL
  // - HTTP error (404, 403, 500, etc.)
  // - Timeout
  // - Invalid font file
  // - Network error
});
```

## Integration with Web Downloader

Use with the main web downloader:

```typescript
import { WebsiteDownloader, processFonts } from '@/lib/web-downloader';

// Download website
const downloader = new WebsiteDownloader(options);
const result = await downloader.download();

// Process fonts from downloaded CSS
const cssContent = result.pages[0].html; // or loaded CSS
const fontResult = await processFonts({
  cssContent,
  baseUrl: options.url,
  saveDir: result.saveDir,
});
```

## Browser Compatibility

| Format | Chrome | Firefox | Safari | Edge | IE |
|--------|--------|---------|--------|------|-----|
| WOFF2  | 36+    | 39+     | 12+    | 15+  | ❌  |
| WOFF   | 5+     | 3.6+    | 5.1+   | 12+  | 9+  |
| TTF    | 4+     | 3.5+    | 3.1+   | 12+  | 4+  |
| OTF    | 10+    | 3.5+    | 5.1+   | 15+  | 6+  |
| EOT    | ❌     | ❌      | ❌     | ❌   | 6+  |

## Troubleshooting

### Fonts not downloading

```typescript
// Check network and timeout settings
const result = await processFonts({
  cssContent,
  baseUrl,
  saveDir,
  timeout: 60000, // Increase timeout
  headers: {
    'Referer': 'https://example.com',
    'User-Agent': 'Mozilla/5.0 (Custom)',
  },
});

if (!result.success) {
  console.log('Errors:', result.errors);
}
```

### Invalid font files

```typescript
// Disable verification to see raw errors
const result = await processFonts({
  cssContent,
  baseUrl,
  saveDir,
  verifyDownloads: false, // See all downloads
});
```

### Path not updating correctly

```typescript
// Check CSS content matches expected format
const fonts = extractFontFaces(cssContent);
console.log('Found fonts:', fonts);

// Manual path update if needed
const updated = cssContent.replace(
  /url\('https:\/\/fonts\.gstatic\.com\/[^']+'\)/g,
  `url('fonts/updated-path.woff2')`
);
```

## License

Part of NCO Dashboard. See main LICENSE file.
