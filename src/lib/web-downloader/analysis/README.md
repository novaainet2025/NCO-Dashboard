# Design Token Extractor

**Location**: `src/lib/web-downloader/analysis/design-token-extractor.ts`

## Overview

The `DesignTokenExtractor` class analyzes `AIComponentNode` arrays to extract and categorize design system tokens from web page snapshots. It processes styles, layout properties, and semantic information to generate a comprehensive design token system.

## Features

### 1. Color Analysis
- **Histogram-based**: Tracks color usage across all components
- **Context-aware**: Categorizes colors by usage (background, text, border, accent)
- **Normalization**: Converts RGB/RGBA to HEX for consistency
- **Semantic categorization**:
  - `primary`: Most used background/accent color
  - `secondary`: Second most used color
  - `background-*`: Top 5 background colors
  - `text-*`: Top 5 text colors
  - `accent-*`: Colors from shadows/borders

### 2. Typography Analysis
- **Semantic grouping**: Categorizes fonts by role
  - `heading`: h1-h6 tags or large text (≥24px)
  - `subheading`: Medium text (≥18px)
  - `body`: Paragraph/div text (default)
  - `label`: Small text (≤12px) or label/small/span tags
- **Font properties**: Extracts font-family, font-size, font-weight, line-height
- **Multiple variants**: Up to 3 variants per category based on usage frequency

### 3. Spacing Scale
- **Box model analysis**: Extracts margin/padding from `boxModel`
- **Gap detection**: Analyzes flex/grid gap values
- **Base unit detection**: Finds most common small spacing (≤8px)
- **Scale generation**: Creates multiples of base unit (0, 1x, 2x, 3x, 4x, 6x, 8x, 12x, 16x)
- **Frequent values**: Includes frequently used spacing values (≥5 occurrences)
- **Default fallback**: `[0, 4, 8, 12, 16, 24, 32, 48, 64]` if no spacing found

### 4. Additional Tokens
- **Shadows**: Extracts unique box-shadow values (max 10)
- **Border Radius**: Extracts unique border-radius values (max 8)
- **Breakpoints**: Analyzes max-width values (range: 576-1400px), defaults to `[576, 768, 992, 1200, 1400]`

## Usage

### Class-based Usage

```typescript
import { DesignTokenExtractor } from '@/lib/web-downloader/analysis/design-token-extractor';
import type { AIComponentNode } from '@/lib/web-downloader/types/ai-snapshot.schema';

const extractor = new DesignTokenExtractor(componentNodes);
const designTokens = extractor.extract();

console.log(designTokens);
// {
//   colors: { primary: { value: '#3b82f6', usageCount: 42, cssVariable: '--color-primary' }, ... },
//   typography: { heading: { fontFamily: 'Inter', fontSize: '32px', fontWeight: 700, ... }, ... },
//   spacing: [0, 4, 8, 12, 16, 24, 32, 48, 64],
//   shadows: ['0 4px 6px rgba(0, 0, 0, 0.1)', ...],
//   borderRadius: ['8px', '16px', '9999px'],
//   breakpoints: [576, 768, 992, 1200, 1400]
// }
```

### Factory Function Usage

```typescript
import { extractDesignTokens } from '@/lib/web-downloader/analysis/design-token-extractor';

const designTokens = extractDesignTokens(componentNodes);
```

## Output Schema

Matches `AIReadyWebSnapshot['designTokens']` from schema:

```typescript
{
  colors: {
    [id: string]: {
      value: string;
      usageCount: number;
      cssVariable?: string;
    };
  },
  typography: {
    [id: string]: {
      fontFamily: string;
      fontSize: string;
      fontWeight: number;
      lineHeight: string;
      usageCount: number;
    };
  },
  spacing: number[],
  shadows: string[],
  borderRadius: string[],
  breakpoints: number[];
}
```

## Implementation Details

### Color Processing Pipeline

1. **Extraction**: Scans all `computed` styles for color properties
   - Background colors (background*, excluding -image, -position)
   - Text colors (color property)
   - Border colors (*border*color)
   - Accent colors (from box-shadow, text-shadow)

2. **Normalization**:
   - Converts RGB/RGBA to HEX for opaque colors
   - Keeps RGBA for transparent colors
   - Normalizes hex format (lowercase, 6-digit)
   - Filters out invalid values (none, transparent, inherit, currentColor)

3. **Histogram**: Tracks usage count and contexts for each color

4. **Categorization**: Assigns semantic roles based on usage patterns

### Typography Processing Pipeline

1. **Extraction**: Reads font properties from each node
   - `font-family`: Font stack
   - `font-size`: Size in px/rem/em
   - `font-weight`: Numeric weight (300-900)
   - `line-height`: Unitless or px

2. **Category Determination**:
   - Tag-based: h1-h6 → heading, label/small/span → label
   - Size-based: ≥24px → heading, ≥18px → subheading, ≤12px → label
   - Fallback: body for p/div/article/section

3. **Grouping**: Groups by (category + font-family + font-size + font-weight)

4. **Selection**: Picks top 3 variants per category by usage count

### Spacing Processing Pipeline

1. **Extraction**: Reads from `boxModel.margin` and `boxModel.padding`
   - Top, right, bottom, left values
   - Gap property for flex/grid layouts
   - Filters: 0 < value < 200 (excludes extreme values)

2. **Aggregation**: Groups similar values (±0.5px tolerance)

3. **Base Unit Detection**: Finds most common small value (≤8px)

4. **Scale Generation**:
   - Base: 0
   - Multipliers: 1x, 2x, 3x, 4x, 6x, 8x, 12x, 16x
   - Merge with frequent values (≥5 occurrences)
   - Deduplicate and sort
   - Limit to 0-128px range, max 12 values

## Testing

Run tests:

```bash
npm test -- design-token-extractor
```

Test file: `src/lib/web-downloader/analysis/__tests__/design-token-extractor.test.ts`

### Test Coverage

- ✅ Color extraction (background, text, normalization)
- ✅ Typography categorization (heading, body, label)
- ✅ Spacing scale generation
- ✅ Shadows and border radius extraction
- ✅ Factory function usage
- ✅ Edge cases (empty nodes, invalid colors)

## Examples

### Color Output Example

```javascript
{
  colors: {
    primary: { value: '#3b82f6', usageCount: 42, cssVariable: '--color-primary' },
    secondary: { value: '#64748b', usageCount: 28, cssVariable: '--color-secondary' },
    background: { value: '#ffffff', usageCount: 156, cssVariable: '--color-background' },
    text: { value: '#1e293b', usageCount: 234, cssVariable: '--color-text' },
    'accent-1': { value: '#3b82f6', usageCount: 15, cssVariable: '--color-accent-1' }
  }
}
```

### Typography Output Example

```javascript
{
  typography: {
    heading: {
      fontFamily: 'Inter, sans-serif',
      fontSize: '32px',
      fontWeight: 700,
      lineHeight: '1.2',
      usageCount: 8
    },
    'heading-2': {
      fontFamily: 'Inter, sans-serif',
      fontSize: '24px',
      fontWeight: 600,
      lineHeight: '1.3',
      usageCount: 12
    },
    body: {
      fontFamily: 'Inter, sans-serif',
      fontSize: '16px',
      fontWeight: 400,
      lineHeight: '1.5',
      usageCount: 156
    },
    label: {
      fontFamily: 'Inter, sans-serif',
      fontSize: '12px',
      fontWeight: 500,
      lineHeight: '1.4',
      usageCount: 42
    }
  }
}
```

### Spacing Output Example

```javascript
{
  spacing: [0, 4, 8, 12, 16, 24, 32, 48, 64]
}
```

## Integration

This extractor is designed to work with the NCO Web Downloader pipeline:

1. **Input**: `AIComponentNode[]` from snapshot generation
2. **Processing**: Analyzes styles, layout, semantic information
3. **Output**: Design tokens matching `AIReadyWebSnapshot['designTokens']` schema

## Future Enhancements

- [ ] CSS variable detection and extraction
- [ ] Color palette generation (shades, tints)
- [ ] Dark mode support
- [ ] Animation/transition detection
- [ ] Gradient extraction
- [ ] Border token generation
- [ ] Icon size standardization

## Dependencies

- `@/lib/web-downloader/types/ai-snapshot.schema`: Type definitions
- No external dependencies

## License

Private project - Part of NCO Dashboard
