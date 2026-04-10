# Monaco Editor Language Filter Implementation

## Problem

Monaco Editor bundle is 3.8 MB (978 KB gzipped) with 65 unused language files included.
This accounts for 61% of the total bundle size (12.8 MB for Monaco including workers).

## Goal

Reduce bundle size by removing 65 unused language files, keeping only:
- TypeScript
- JavaScript
- JSON
- HTML
- CSS
- Markdown

Expected savings: 500-700 KB uncompressed (~150 KB gzipped)

## Solution

### Enhanced Monaco Filter Plugin

File: `/mnt/d/NCO-Dashboard/plugins/vite-monaco-filter-plugin.ts`

#### Strategy

The plugin uses Vite's `resolveId` and `load` hooks to intercept Monaco language imports at build time:

1. **Pattern Detection**: Matches three Monaco import patterns:
   - `monaco-editor/esm/vs/basic-languages/{lang}/{lang}.js`
   - `monaco-editor/esm/vs/language/{lang}/{lang}Service.js`
   - `node_modules/monaco-editor/esm/vs/{basic-languages,language}/{lang}/`

2. **Virtual Modules**: Replaces excluded language modules with empty virtual modules:
   ```javascript
   return `\0virtual:monaco-excluded:${language}`;
   ```

3. **Build-time Filtering**: Prevents unused languages from being bundled entirely.

#### Key Improvements

1. **Comprehensive Pattern Matching**: Added support for multiple import path formats
2. **Early Enforcement**: `enforce: 'pre'` ensures filtering happens before other plugins
3. **Better Logging**: Reports number of excluded modules and kept languages
4. **No Runtime Impact**: All filtering happens at build time

### Vite Configuration Update

File: `/mnt/d/NCO-Dashboard/vite.config.ts`

Simplified the `manualChunks` configuration (lines 192-197):

```typescript
// Monaco Editor - all language filtering is handled by vite-monaco-filter-plugin
// This just puts the remaining Monaco modules into editor-vendor chunk
if (id.includes('node_modules/monaco-editor')) {
  return 'editor-vendor';
}
```

**Removed**: Duplicate language filtering logic (previously 25 lines)
**Reason**: The plugin handles all filtering more effectively

## Implementation Details

### Allowed Languages

```typescript
const ALLOWED_LANGUAGES = new Set([
  'typescript',
  'javascript',
  'json',
  'markdown',
  'css',
  'html',
]);
```

### Excluded Languages (65 total)

abap, apex, azcli, bat, bicep, cameligo, clojure, coffee, cpp, csharp, csp, dart, dockerfile, ecl, elixir, flow9, freemarker2, fsharp, go, graphql, handlebars, hcl, ini, java, julia, kotlin, less, lexon, lua, m3, mips, msdax, mysql, objective-c, pascal, pascaligo, perl, pgsql, php, pla, postiats, powerquery, powershell, protobuf, pug, python, qsharp, r, razor, redis, redshift, restructuredtext, ruby, rust, sb, scala, scheme, scss, shell, solidity, sophia, sparql, sql, st, swift, systemverilog, tcl, twig, vb, verilog, xml, yaml

## Verification

### Build Output

The plugin should log during build:

```
[Monaco Filter] ✅ Excluded 65 unused language modules
[Monaco Filter] Kept languages: typescript, javascript, json, markdown, css, html
```

### Bundle Analysis

Run bundle analysis to verify reduction:

```bash
npm run analyze:bundle
```

Expected results:
- **Before**: editor-vendor.js: 3.8 MB (978 KB gzipped)
- **After**: editor-vendor.js: 3.1-3.3 MB (830-850 KB gzipped)
- **Savings**: 500-700 KB (120-150 KB gzipped)

### Manual Verification

Check the dist folder after build:

```bash
npm run build
ls -lh dist/assets/editor-vendor-*.js
```

## Limitations

1. **Language Registration**: If code dynamically registers languages via `monaco.languages.register()`, they must be in the allowed list
2. **Worker Files**: Worker files (TypeScript, HTML, CSS, JSON) are NOT filtered and remain in the bundle (this is intentional)
3. **Editor Features**: Advanced editor features (IntelliSense, diagnostics) only work for allowed languages

## Related Issues

- Bundle analysis report: `/mnt/d/NCO-Dashboard/bundle-analysis-report.txt`
- Monaco performance docs: `/mnt/d/NCO-Dashboard/docs/monaco-performance-optimization.md`
- Original optimization summary: `/mnt/d/NCO-Dashboard/docs/monaco-optimization-summary.md`

## Future Optimizations

1. **Worker Lazy Loading**: Load TypeScript/HTML/CSS workers on demand (additional 3-4 MB savings)
2. **Monaco ESM**: Use ESM build instead of AMD loader (better tree-shaking)
3. **Custom Build**: Build Monaco from source with only required features
4. **Alternative**: Consider CodeMirror 6 (much smaller: ~200 KB vs 3+ MB)

## Status

- ✅ Plugin enhanced with comprehensive pattern matching
- ✅ Vite config simplified
- ⏳ Build verification pending (blocked by TypeScript errors)
- ⏳ Bundle size measurement pending

## Next Steps

1. Fix TypeScript compilation errors (RealtimeDashboard.tsx function ordering)
2. Fix lucide-react import errors (icon path corrections)
3. Run full build and measure bundle size
4. Compare before/after bundle analysis
5. Verify editor functionality in dev/prod modes
