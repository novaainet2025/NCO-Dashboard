# CSS URL Mapper - Complete Guide

## Overview

The CSS URL Mapper is a TypeScript utility for finding and replacing `background-image` URLs in CSS files, mapping external URLs to locally downloaded files. It handles various CSS syntax patterns and provides comprehensive reporting.

## Key Features

- **Multiple CSS Syntax Support**
  - `background-image: url(...)`
  - `background: url(...)` shorthand
  - Quoted and unquoted URLs
  - Data URI skipping (not modified)

- **Smart URL Handling**
  - HTTP/HTTPS URLs
  - Relative paths (`./, ../`)
  - Query parameters and hash fragments
  - URL normalization and equivalence checking

- **Safe Path Replacement**
  - Windows and Unix path support
  - Special character escaping
  - Quote handling for paths with spaces
  - CSS validation after replacement

- **Comprehensive Processing**
  - Inline styles in HTML
  - `<style>` tags
  - External CSS files
  - Batch processing with summary statistics

## Installation & Import

```typescript
import { CSSURLMapper, BatchCSSURLMapper } from '@/lib/web-downloader/css-url-mapper';
import type { DownloadedResource } from '@/lib/web-downloader/types';
```

## Basic Usage

### 1. Extract URLs from CSS

```typescript
const cssContent = `
  body {
    background-image: url('https://example.com/images/bg.jpg');
  }

  .header {
    background: url(https://cdn.example.com/header.png) repeat;
  }
`;

const matches = CSSURLMapper.extractBackgroundImageURLs(cssContent);

matches.forEach(match => {
  console.log(`Found URL: ${match.originalUrl}`);
  console.log(`CSS Property: ${match.cssProperty}`);
  console.log(`Position: ${match.startIndex}-${match.endIndex}`);
});
```

**Output:**
```
Found URL: https://example.com/images/bg.jpg
CSS Property: background-image
Position: 47-92

Found URL: https://cdn.example.com/header.png
CSS Property: background
Position: 124-186
```

### 2. Map URLs to Downloaded Resources

```typescript
const downloadedResources: DownloadedResource[] = [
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
  // ... more resources
];

const extracted = CSSURLMapper.extractBackgroundImageURLs(cssContent);
const mapped = CSSURLMapper.mapURLsToResources(extracted, downloadedResources);

mapped.forEach(match => {
  console.log(`${match.originalUrl} → ${match.localPath}`);
});
```

### 3. Replace URLs in CSS

```typescript
const { replacedContent, count } = CSSURLMapper.replaceURLsInCSS(cssContent, mapped);

console.log(`Replaced ${count} URLs`);
console.log('Updated CSS:');
console.log(replacedContent);
```

**Output:**
```
Replaced 2 URLs
Updated CSS:
  body {
    background-image: url('./downloads/images/bg.jpg');
  }

  .header {
    background: url(https://cdn.example.com/header.png) repeat;
  }
```

### 4. Complete Processing (All in One)

```typescript
const result = CSSURLMapper.processCSS(
  cssContent,
  downloadedResources,
  'styles.css' // file path for reporting
);

console.log('Processing Result:');
console.log(`- File: ${result.filePath}`);
console.log(`- Total matches: ${result.stats.totalMatches}`);
console.log(`- Successful replacements: ${result.stats.successfulReplacements}`);
console.log(`- Failed replacements: ${result.stats.failedReplacements}`);
console.log(`- Skipped data URIs: ${result.stats.skippedDataURIs}`);

// Use the replaced content
saveFile('styles.css', result.replacedContent);
```

## Advanced Usage

### Process HTML with Inline Styles

```typescript
const htmlContent = `
  <!DOCTYPE html>
  <html>
    <head>
      <style>
        body { background-image: url(https://example.com/bg.jpg); }
      </style>
    </head>
    <body style="background-image: url(https://example.com/bg2.jpg)">
      Content
    </body>
  </html>
`;

// Replace inline styles
const updatedHtml = CSSURLMapper.replaceInlineStyleURLs(htmlContent, downloadedResources);
saveFile('index.html', updatedHtml);
```

### Batch Processing Multiple Files

```typescript
const cssFiles = [
  { filePath: 'styles/main.css', content: mainCssContent },
  { filePath: 'styles/theme.css', content: themeCssContent },
  { filePath: 'styles/responsive.css', content: responsiveCssContent },
];

const results = BatchCSSURLMapper.processBatch(cssFiles, downloadedResources);

// Save all replaced files
results.forEach(result => {
  saveFile(result.filePath, result.replacedContent);
});

// Generate summary
const summary = BatchCSSURLMapper.generateSummary(results);
console.log('Batch Processing Summary:');
console.log(`- Files processed: ${summary.filesProcessed}`);
console.log(`- Total matches: ${summary.totalMatches}`);
console.log(`- Total replacements: ${summary.totalReplacements}`);
console.log(`- Success rate: ${summary.successRate}`);
```

### Validate CSS After Processing

```typescript
const result = CSSURLMapper.processCSS(cssContent, downloadedResources, 'test.css');

const validation = CSSURLMapper.validateCSS(result.replacedContent);

if (!validation.isValid) {
  console.error('CSS Validation Errors:');
  validation.errors.forEach(error => {
    console.error(`  - ${error}`);
  });
} else {
  console.log('CSS is valid!');
}
```

### Generate Reports

```typescript
const results = [/* array of processing results */];

const report = CSSURLMapper.generateMappingReport(results);
console.log(report);

// Save report to file
saveFile('url-mapping-report.md', report);
```

## Regex Patterns Reference

The implementation uses these patterns:

### Background Image Property
```regex
background-image\s*:\s*url\(['"]?([^'")\s]+)['"]?\)/gi
```
- Matches: `background-image: url(...)`, `background-image: url('...')`, `background-image: url("...")`
- Captures: The URL (without quotes)

### Background Shorthand
```regex
background\s*:\s*(?:[^;]*?\s+)?url\(['"]?([^'")\s]+)['"]?\)/gi
```
- Matches: `background: url(...)`, `background: ... url(...) ...`
- Captures: The URL

### All URL Functions
```regex
url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi
```
- Matches: Any `url()` function with optional quotes and whitespace
- Captures: The URL

### Data URIs (Skipped)
```regex
^data:[a-z]+\/[a-z0-9+\-.]+;base64,.+$/i
```
- Matches: Data URIs like `data:image/png;base64,...`
- Result: Excluded from processing

## CSS Syntax Variations Handled

### Quoted URLs
```css
/* Single quotes */
background-image: url('https://example.com/image.jpg');

/* Double quotes */
background-image: url("https://example.com/image.jpg");
```

### Unquoted URLs
```css
background-image: url(https://example.com/image.jpg);
background-image: url(./relative/path.jpg);
background-image: url(../parent/path.jpg);
```

### With Whitespace
```css
background-image: url( 'https://example.com/image.jpg' );
background-image:   url(  https://example.com/image.jpg  );
```

### Shorthand Properties
```css
/* Just background with url */
background: url(image.jpg);

/* With additional properties */
background: url(image.jpg) no-repeat center;
background: url(image.jpg) #333 repeat-x 50% 50%;

/* Multiple backgrounds (comma-separated) */
background: url(image1.jpg), url(image2.jpg);
```

### Nested in At-Rules
```css
@media (max-width: 600px) {
  body {
    background-image: url(mobile.jpg);
  }
}

@supports (display: grid) {
  .grid {
    background-image: url(grid-bg.jpg);
  }
}
```

## Path Handling

### Path Normalization
```typescript
// Windows path
'C:\\downloads\\images\\bg.jpg' → './downloads/images/bg.jpg'

// Relative path
'../downloads/images/bg.jpg' → '../downloads/images/bg.jpg'

// Absolute path
'/downloads/images/bg.jpg' → '/downloads/images/bg.jpg'
```

### Special Characters
```typescript
// Path with spaces (gets quoted)
'./my images/bg.jpg' → '"./my images/bg.jpg"'

// Path with special chars (gets quoted)
'./images/bg(1).jpg' → '"./images/bg(1).jpg"'

// Path with quotes (gets escaped)
'./images/bg"old".jpg' → '"./images/bg\\"old\\".jpg"'
```

## URL Matching Rules

### Equivalent URLs
```typescript
// These are considered equivalent:
'https://example.com/image.jpg'
'http://example.com/image.jpg'
'//example.com/image.jpg'
'HTTPS://EXAMPLE.COM/image.jpg'

// These are NOT equivalent:
'https://example.com/image.jpg'
'https://cdn.example.com/image.jpg'

'https://example.com/images/bg.jpg'
'https://example.com/images/bg.jpg?v=2'  // Query params matter
```

### URL Comparison Algorithm
1. Remove protocol (`http://`, `https://`, `//`)
2. Convert to lowercase
3. Compare normalized strings

## Error Handling & Validation

### CSS Validation
```typescript
const validation = CSSURLMapper.validateCSS(cssContent);

// Checks for:
// - Unbalanced braces { }
// - Unbalanced parentheses in url()
// - Unclosed quotes
```

### Failed Replacements
```typescript
const result = CSSURLMapper.processCSS(cssContent, resources, 'test.css');

// URLs without matching downloaded resources
result.stats.failedReplacements; // Count of unmapped URLs

// Check which replacements failed
result.replacements
  .filter(r => !r.localPath)
  .forEach(r => {
    console.warn(`Could not map: ${r.originalUrl}`);
  });
```

## Integration Example

```typescript
/**
 * Complete integration with web downloader
 */
import { CSSURLMapper, BatchCSSURLMapper } from '@/lib/web-downloader/css-url-mapper';
import type { DownloadResult, DownloadedResource } from '@/lib/web-downloader/types';

export async function processDownloadedSiteCSS(
  downloadResult: DownloadResult
): Promise<void> {
  // Collect all CSS files from download result
  const cssFiles = downloadResult.resources
    .filter(r => r.type === 'css')
    .map(r => ({
      filePath: r.localPath,
      content: readFileSync(r.localPath, 'utf-8'),
    }));

  if (cssFiles.length === 0) {
    console.log('No CSS files to process');
    return;
  }

  // Get all image resources
  const imageResources = downloadResult.resources.filter(r => r.type === 'image');

  // Batch process all CSS files
  const results = BatchCSSURLMapper.processBatch(cssFiles, imageResources);

  // Save updated CSS files
  results.forEach(result => {
    // Validate before saving
    const validation = CSSURLMapper.validateCSS(result.replacedContent);
    if (!validation.isValid) {
      console.error(`Validation errors in ${result.filePath}:`);
      validation.errors.forEach(e => console.error(`  ${e}`));
      return;
    }

    writeFileSync(result.filePath, result.replacedContent, 'utf-8');
    console.log(`Updated: ${result.filePath}`);
  });

  // Generate and save report
  const report = CSSURLMapper.generateMappingReport(results);
  const summary = BatchCSSURLMapper.generateSummary(results);

  writeFileSync(
    'url-mapping-report.md',
    `${report}\n\nSummary:\n${JSON.stringify(summary, null, 2)}`,
    'utf-8'
  );

  console.log('CSS URL mapping complete!');
  console.log(`Success rate: ${summary.successRate}`);
}
```

## Performance Considerations

- **Regex Compilation**: Patterns are pre-compiled for efficiency
- **Large Files**: Processes 10K+ lines of CSS efficiently
- **Batch Processing**: Can handle hundreds of CSS files
- **Memory**: Uses string operations optimized for large content

## Limitations

1. **CSS-in-JS**: Only works with CSS text content, not JavaScript objects
2. **At-Rules**: Processes properties inside `@media`, `@supports`, etc. correctly
3. **Minified CSS**: Works with minified CSS but output won't be reformatted
4. **Multiple Backgrounds**: Handles comma-separated URLs but counts them separately
5. **SASS/LESS**: Only processes raw CSS, not pre-processor syntax

## Testing

Run the comprehensive test suite:

```bash
npm run test -- css-url-mapper.test.ts
npm run test:ui  # Interactive test UI
```

Tests cover:
- URL extraction from various CSS syntaxes
- URL mapping to resources
- CSS replacement with local paths
- Batch processing
- CSS validation
- Error handling
- Edge cases
