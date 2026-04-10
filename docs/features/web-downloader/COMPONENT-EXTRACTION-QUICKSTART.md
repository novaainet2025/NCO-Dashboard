# Component Extraction - Quick Start Guide

## Installation

No installation required - already included in NCO Dashboard.

## Basic Usage (3 steps)

### 1. Extract Components

```typescript
import { extractComponents } from '@/lib/web-downloader/component-extractor';

const html = `<nav>...</nav>`;
const result = await extractComponents(html);

console.log(`Found ${result.components.length} components`);
```

### 2. Initialize Registry

```typescript
import { initializeRegistry } from '@/lib/web-downloader/component-registry';

const registry = await initializeRegistry();
```

### 3. Register & Search

```typescript
// Register
await registry.registerBatch(result);

// Search
const navs = registry.getByCategory('navigation');
const quality = registry.getTopQuality(10);
```

## Full Example with Playwright

```typescript
import { chromium } from 'playwright';
import { extractComponents } from '@/lib/web-downloader/component-extractor';
import { initializeRegistry } from '@/lib/web-downloader/component-registry';

async function extractFromWebsite(url: string) {
  // 1. Launch browser
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // 2. Navigate
  await page.goto(url);

  // 3. Get HTML
  const html = await page.content();

  // 4. Extract components
  const result = await extractComponents(html, {
    detectPatterns: true,
    minComplexity: 2
  });

  // 5. Initialize registry
  const registry = await initializeRegistry();

  // 6. Register with thumbnails
  await registry.registerBatch(result, {
    sourceUrl: url,
    page // For thumbnails
  });

  // 7. Clean up
  await browser.close();

  // 8. Return results
  return {
    total: result.components.length,
    categories: result.statistics.byCategory,
    topQuality: registry.getTopQuality(5)
  };
}

// Use it
const results = await extractFromWebsite('https://example.com');
console.log(results);
```

## Common Operations

### Search by Quality
```typescript
const highQuality = registry.search({
  minQuality: 80,
  maxComplexity: 7
});
```

### Search by Category
```typescript
const heroes = registry.getByCategory('hero');
const cards = registry.getByCategory('card');
```

### Search by Tag
```typescript
const interactive = registry.getByTag('interactive');
const responsive = registry.getByTag('responsive');
```

### Complex Search
```typescript
const filtered = registry.search({
  categories: ['hero', 'card'],
  tags: ['interactive', 'responsive'],
  minQuality: 70,
  maxComplexity: 6,
  searchQuery: 'pricing'
});
```

### Track Usage
```typescript
await registry.recordUsage(componentId, 'my-project');
```

### Export Components
```typescript
// Export all
await registry.export(undefined, './all-components.json');

// Export filtered
await registry.export({
  minQuality: 80
}, './high-quality.json');
```

### Import Components
```typescript
const imported = await registry.import('./components.json');
console.log(`Imported ${imported} components`);
```

## Extraction Options

```typescript
const options = {
  minComplexity: 2,              // Min complexity (1-10)
  maxComplexity: 8,              // Max complexity (1-10)
  includeCategories: ['hero', 'card'],  // Only these
  excludeCategories: ['footer'],  // Exclude these
  detectPatterns: true,          // Enable pattern detection
  minPatternCount: 2             // Min items for pattern
};

const result = await extractComponents(html, options);
```

## Component Structure

Each extracted component contains:

```typescript
{
  id: string;              // Unique ID (structure hash)
  name: string;            // Generated name (e.g., "Hero3a8f2c")
  category: string;        // Category (hero, card, etc.)
  tags: string[];          // Tags for search
  html: string;            // Original HTML
  css: string;             // Extracted CSS
  reactCode: string;       // Generated React component
  props: {
    variables: [           // Extracted props
      {
        name: "title",
        type: "string",
        defaultValue: "Welcome",
        path: "h1.hero-title"
      }
    ],
    structure: {
      isRepeating: false,
      repeatCount: 1
    }
  },
  metadata: {
    selector: "section.hero",
    complexity: 5,
    accessibility: {
      hasAltTexts: true,
      hasAriaLabels: true,
      hasSemanticHTML: true
    }
  }
}
```

## Quality Scores

Components are scored 0-100 based on:
- **Accessibility** (40%): Alt texts, ARIA, semantic HTML
- **Performance** (30%): Complexity, dependencies
- **Maintainability** (30%): Props, reusability

Score ranges:
- **80-100**: Excellent, production-ready
- **60-79**: Good, minor improvements needed
- **40-59**: Fair, some issues
- **0-39**: Poor, significant problems

## File Locations

```
.nco-workspace/components/
├── registry.json          # Component registry
└── thumbnails/           # Screenshots
    ├── abc123.png
    └── def456.png
```

## Run Examples

```bash
# Run all examples
npx tsx src/lib/web-downloader/examples/component-extraction-example.ts

# Run tests
npm test src/lib/web-downloader/__tests__/component-extractor.test.ts
```

## Troubleshooting

### No components found
- Check HTML is valid
- Lower `minComplexity` to 1
- Remove category filters

### Low quality scores
- Add alt texts to images
- Use semantic HTML tags
- Add ARIA labels

### Missing thumbnails
- Pass Playwright `page` to `registerBatch`
- Check `.nco-workspace/components/thumbnails/`

## Next Steps

1. **Read full docs**: `docs/web-downloader-component-extraction.md`
2. **Check examples**: `src/lib/web-downloader/examples/`
3. **View types**: `src/lib/web-downloader/types/component-types.ts`
4. **Run tests**: Verify everything works

## Quick Reference

| Task | Code |
|------|------|
| Extract | `extractComponents(html)` |
| Init registry | `initializeRegistry()` |
| Register | `registry.register(component)` |
| Search | `registry.search(filter)` |
| By category | `registry.getByCategory('hero')` |
| By tag | `registry.getByTag('interactive')` |
| Top quality | `registry.getTopQuality(10)` |
| Export | `registry.export(filter, path)` |
| Import | `registry.import(path)` |
| Statistics | `registry.getStatistics()` |

Happy component extracting! 🚀
