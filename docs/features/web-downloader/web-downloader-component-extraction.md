# NCO Web Downloader - Component Extraction System

Automatic component extraction and management system for the NCO Web Downloader.

## Overview

The Component Extraction System automatically identifies, extracts, and manages reusable UI components from downloaded websites. It uses semantic analysis, pattern detection, and structural hashing to create a library of React components ready for reuse.

## Features

### 1. Semantic Section Detection
Automatically identifies common website sections:
- **Hero sections**: Main banner/landing sections
- **Navigation**: Nav bars, menus
- **Footer**: Site footers
- **Features**: Feature/service sections
- **Testimonials**: Review/feedback sections
- **Pricing**: Pricing tables/cards
- **CTA**: Call-to-action sections
- **Cards**: Card components
- **Forms**: Form components
- **Galleries**: Image galleries/grids

### 2. Pattern Detection
Identifies repeating UI patterns:
- **Grids**: Repeating grid layouts
- **Lists**: List-based patterns
- **Carousels**: Carousel/slider patterns
- **Accordions**: Expandable sections
- **Tabs**: Tabbed interfaces

### 3. Props Extraction
Automatically extracts component properties:
- **Text props**: Headings, paragraphs, buttons
- **Image props**: Images with src and alt
- **Link props**: Links with href and text
- **Array props**: Repeating data structures

### 4. Component Quality Analysis
Evaluates components on multiple dimensions:
- **Accessibility**: Alt texts, ARIA labels, semantic HTML
- **Performance**: Complexity scoring
- **Maintainability**: Props structure, reusability
- **Overall score**: 0-100 composite score

### 5. Component Registry
Central storage and management:
- **Storage**: Persistent component library
- **Thumbnails**: Auto-generated screenshots
- **Search**: Filter by category, tags, quality
- **Versioning**: Component version tracking
- **Usage tracking**: Track component usage
- **Export/Import**: Share component libraries

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Component Extractor                       │
│                                                              │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────┐    │
│  │   Semantic   │  │    Pattern    │  │     Props    │    │
│  │   Analysis   │  │   Detection   │  │  Extraction  │    │
│  └──────────────┘  └───────────────┘  └──────────────┘    │
│                                                              │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────┐    │
│  │  Structure   │  │   React Code  │  │   Quality    │    │
│  │   Hashing    │  │  Generation   │  │   Analysis   │    │
│  └──────────────┘  └───────────────┘  └──────────────┘    │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Component Registry                        │
│                                                              │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────┐    │
│  │   Storage    │  │   Thumbnail   │  │    Search    │    │
│  │  (JSON/FS)   │  │  Generation   │  │   & Filter   │    │
│  └──────────────┘  └───────────────┘  └──────────────┘    │
│                                                              │
│  ┌──────────────┐  ┌───────────────┐  ┌──────────────┐    │
│  │  Versioning  │  │     Usage     │  │   Export/    │    │
│  │              │  │   Tracking    │  │   Import     │    │
│  └──────────────┘  └───────────────┘  └──────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

## Installation

The component extraction system is included in the NCO Web Downloader. No additional installation is required.

```bash
# Install dependencies (if not already installed)
npm install
```

## Usage

### Basic Extraction

```typescript
import { extractComponents } from '@/lib/web-downloader/component-extractor';

const html = `
  <nav class="navbar">
    <a href="/">Home</a>
    <a href="/about">About</a>
  </nav>
`;

const result = await extractComponents(html);

console.log(`Found ${result.components.length} components`);
console.log('Statistics:', result.statistics);
```

### Advanced Extraction with Options

```typescript
import { extractComponents } from '@/lib/web-downloader/component-extractor';

const options = {
  minComplexity: 2,
  maxComplexity: 8,
  includeCategories: ['hero', 'card', 'navigation'],
  detectPatterns: true,
  minPatternCount: 2
};

const result = await extractComponents(html, options);
```

### Using the Component Registry

```typescript
import { initializeRegistry } from '@/lib/web-downloader/component-registry';
import { extractComponents } from '@/lib/web-downloader/component-extractor';

// Initialize registry
const registry = await initializeRegistry('.nco-workspace/components');

// Extract components
const result = await extractComponents(html);

// Register components
for (const component of result.components) {
  await registry.register(component, {
    sourceUrl: 'https://example.com'
  });
}

// Search registry
const navComponents = registry.search({
  categories: ['navigation'],
  minQuality: 70
});

console.log(`Found ${navComponents.length} navigation components`);
```

### Full Workflow with Playwright

```typescript
import { chromium } from 'playwright';
import { extractComponents } from '@/lib/web-downloader/component-extractor';
import { initializeRegistry } from '@/lib/web-downloader/component-registry';

const browser = await chromium.launch();
const page = await browser.newPage();

// Navigate to website
await page.goto('https://example.com');

// Get HTML
const html = await page.content();

// Extract components
const result = await extractComponents(html);

// Initialize registry
const registry = await initializeRegistry();

// Register with thumbnails
await registry.registerBatch(result, {
  sourceUrl: 'https://example.com',
  page // For thumbnail generation
});

await browser.close();
```

### Searching and Filtering

```typescript
// By category
const heroes = registry.getByCategory('hero');

// By tag
const interactive = registry.getByTag('interactive');

// Complex search
const filtered = registry.search({
  categories: ['card', 'hero'],
  tags: ['responsive', 'interactive'],
  minComplexity: 3,
  maxComplexity: 7,
  minQuality: 80,
  searchQuery: 'pricing'
});

// Top quality components
const topQuality = registry.getTopQuality(10);

// Most used components
const mostUsed = registry.getMostUsed(10);

// Recent components
const recent = registry.getRecent(10);
```

### Usage Tracking

```typescript
// Record component usage
await registry.recordUsage(componentId, 'my-project');

// Get usage statistics
const entry = registry.get(componentId);
console.log(`Used ${entry.usage.count} times`);
console.log(`Projects: ${entry.usage.projects.join(', ')}`);
```

### Export/Import

```typescript
// Export all components
await registry.export(undefined, './components-export.json');

// Export filtered components
await registry.export({
  minQuality: 80,
  categories: ['hero', 'card']
}, './high-quality-components.json');

// Import components
const imported = await registry.import('./components-export.json');
console.log(`Imported ${imported} components`);
```

## API Reference

### ComponentExtractor

```typescript
class ComponentExtractor {
  constructor(html: string);
  extract(options?: ExtractionOptions): ExtractionResult;
}
```

#### ExtractionOptions

```typescript
interface ExtractionOptions {
  minComplexity?: number;        // Minimum complexity (1-10)
  maxComplexity?: number;        // Maximum complexity (1-10)
  includeCategories?: ComponentCategory[];
  excludeCategories?: ComponentCategory[];
  detectPatterns?: boolean;      // Enable pattern detection
  minPatternCount?: number;      // Minimum items for pattern
}
```

#### ExtractionResult

```typescript
interface ExtractionResult {
  components: ExtractedComponent[];
  patterns: DetectedPattern[];
  statistics: {
    totalComponents: number;
    byCategory: Record<ComponentCategory, number>;
    duplicates: number;
    averageComplexity: number;
  };
}
```

### ComponentRegistry

```typescript
class ComponentRegistry {
  constructor(registryPath?: string);

  initialize(): Promise<void>;
  register(component: ExtractedComponent, options?: RegisterOptions): Promise<ComponentRegistryEntry>;
  registerBatch(result: ExtractionResult, options?: RegisterOptions): Promise<ComponentRegistryEntry[]>;

  get(id: string): ComponentRegistryEntry | undefined;
  getAll(): ComponentRegistryEntry[];
  search(filter?: RegistryFilter): ComponentRegistryEntry[];

  getByCategory(category: ComponentCategory): ComponentRegistryEntry[];
  getByTag(tag: string): ComponentRegistryEntry[];
  getTopQuality(limit?: number): ComponentRegistryEntry[];
  getMostUsed(limit?: number): ComponentRegistryEntry[];
  getRecent(limit?: number): ComponentRegistryEntry[];

  recordUsage(id: string, project: string): Promise<void>;
  delete(id: string): Promise<boolean>;

  export(filter?: RegistryFilter, filePath?: string): Promise<RegistryExport>;
  import(data: RegistryExport | string): Promise<number>;

  getStatistics(): RegistryStatistics;
}
```

## Component Structure

### ExtractedComponent

```typescript
interface ExtractedComponent {
  id: string;                    // Unique ID (structure hash)
  name: string;                  // Generated component name
  category: ComponentCategory;   // Component category
  tags: string[];                // Tags for search/filter
  html: string;                  // Original HTML
  css: string;                   // Extracted CSS
  reactCode: string;             // Generated React code
  props: ComponentProps;         // Extracted props
  metadata: ComponentMetadata;   // Component metadata
  structureHash: string;         // Structure hash for dedup
}
```

### ComponentProps

```typescript
interface ComponentProps {
  variables: PropVariable[];     // Extracted variables
  structure: PropStructure;      // Structure info
}

interface PropVariable {
  name: string;                  // Prop name (camelCase)
  type: string;                  // Prop type
  defaultValue: any;             // Default value
  path: string;                  // Element selector/XPath
  description?: string;          // Description
}
```

### ComponentMetadata

```typescript
interface ComponentMetadata {
  selector: string;              // CSS selector
  xpath: string;                 // XPath
  dimensions: { width: number; height: number };
  complexity: number;            // Complexity score (1-10)
  dependencies: string[];        // Dependencies (fonts, icons)
  accessibility: {
    hasAltTexts: boolean;
    hasAriaLabels: boolean;
    hasSemanticHTML: boolean;
  };
}
```

### ComponentQuality

```typescript
interface ComponentQuality {
  score: number;                 // Overall score (0-100)
  accessibility: number;         // Accessibility score (0-100)
  performance: number;           // Performance score (0-100)
  maintainability: number;       // Maintainability score (0-100)
  issues: string[];              // Quality issues
}
```

## Examples

See comprehensive examples in:
- `src/lib/web-downloader/examples/component-extraction-example.ts`

Run examples:
```bash
npm run tsx src/lib/web-downloader/examples/component-extraction-example.ts
```

## Testing

Run tests:
```bash
npm test src/lib/web-downloader/__tests__/component-extractor.test.ts
```

## Best Practices

### 1. Quality Thresholds
```typescript
// Filter for high-quality components
const components = registry.search({
  minQuality: 80,
  maxComplexity: 7
});
```

### 2. Pattern Detection
```typescript
// Enable pattern detection for sites with repeating elements
const result = await extractComponents(html, {
  detectPatterns: true,
  minPatternCount: 3
});
```

### 3. Thumbnail Generation
```typescript
// Generate thumbnails for better component browsing
await registry.registerBatch(result, {
  sourceUrl: url,
  page // Pass Playwright page
});
```

### 4. Regular Cleanup
```typescript
// Remove low-quality components
const lowQuality = registry.search({ maxQuality: 50 });
for (const entry of lowQuality) {
  await registry.delete(entry.component.id);
}
```

### 5. Export Backups
```typescript
// Regular backups of high-quality components
await registry.export(
  { minQuality: 80 },
  `.nco-workspace/components/backup-${Date.now()}.json`
);
```

## Troubleshooting

### No components extracted
- Check HTML validity
- Lower `minComplexity` threshold
- Disable category filters

### Poor quality scores
- Add alt texts to images
- Use semantic HTML
- Add ARIA labels

### Duplicate components
- Components with identical structure are automatically deduplicated
- Check `statistics.duplicates` for dedup count

### Missing thumbnails
- Ensure Playwright page is passed to `registerBatch`
- Check `.nco-workspace/components/thumbnails/` directory
- Run `registry.generateMissingThumbnails(page)`

## Performance Considerations

- **Large HTML**: Consider extracting specific sections
- **Many components**: Use pagination in search results
- **Thumbnail generation**: CPU-intensive, consider batching
- **Registry size**: Regularly export and archive old components

## Future Enhancements

- [ ] Machine learning for better categorization
- [ ] Component similarity detection
- [ ] Automatic prop type inference
- [ ] Storybook story generation
- [ ] Unit test generation
- [ ] Component documentation generation
- [ ] Visual regression testing
- [ ] Component playground/preview
- [ ] Multi-framework support (Vue, Svelte, Angular)
- [ ] Design system integration

## License

Part of the NCO Dashboard project.
