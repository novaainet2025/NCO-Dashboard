# NCO Dashboard Bundle Size Analysis

**Date:** 2026-01-10
**Build Time:** 3m 42s
**Total Bundle Size:** 21 MB (uncompressed)
**Production Build:** Vite 7.2.4 + TypeScript 5.9 + React 19

---

## Executive Summary

### Total Size Breakdown
- **Total Dist Size:** 21 MB
- **JavaScript Assets:** ~18 MB
- **CSS Assets:** ~321 KB
- **Fonts:** ~120 KB
- **Workers:** ~8.1 MB (Monaco Editor workers)

### Top 5 Largest Chunks (Uncompressed)

| Rank | File | Size | Gzipped | Type |
|------|------|------|---------|------|
| 1 | `editor-vendor-Bul1RX9O.js` | 3.8 MB | 978 KB | Monaco Editor core |
| 2 | `mermaid-vendor-C8VmHX-t.js` | 2.2 MB | 606 KB | Mermaid diagrams |
| 3 | `ts.worker-B891VYqI.js` | 6.7 MB | N/A | TypeScript worker |
| 4 | `html.worker-DtAbmcm5.js` | 674 KB | N/A | HTML worker |
| 5 | `css.worker-BWI_dKsY.js` | 1 MB | N/A | CSS worker |

### Top 5 Largest Application Chunks

| Rank | File | Size (Uncompressed) | Gzipped | Impact |
|------|------|---------------------|---------|--------|
| 1 | `index-Ck6FJ0xI.js` | 574 KB | 143 KB | Main app bundle |
| 2 | `charts-vendor-HQRgpQHS.js` | 515 KB | 138 KB | Recharts library |
| 3 | `WebDownloaderPage-PjYKZjeZ.js` | 512 KB | 135 KB | Web scraping page |
| 4 | `terminal-vendor-BDb9CAPN.js` | 293 KB | 69 KB | xterm.js terminal |
| 5 | `treemap-KMMF4GRG-kTYZAH0N.js` | 268 KB | 77 KB | D3 treemap visualization |

---

## Detailed Analysis

### 1. Monaco Editor (4.8 MB total)

**Components:**
- `editor-vendor-Bul1RX9O.js`: 3.8 MB (978 KB gzipped)
- `ts.worker-B891VYqI.js`: 6.7 MB (TypeScript worker)
- `html.worker-DtAbmcm5.js`: 674 KB (HTML worker)
- `json.worker-B_ZYJVa7.js`: 372 KB (JSON worker)
- `css.worker-BWI_dKsY.js`: 1 MB (CSS worker)
- `editor.worker-Bmx5uph6.js`: 245 KB (Base worker)

**Current Optimization:**
- Language filtering is implemented in `vite.config.ts`
- 50+ unused languages are excluded (abap, apex, azcli, etc.)
- Only essential languages kept: TypeScript, JavaScript, JSON, Markdown, CSS, HTML

**Issue:** Language filtering is NOT working effectively! The build output shows many excluded languages are still included:
```
dist/assets/abap-DLDM7-KI.js              14.03 kB
dist/assets/apex-BNdX0WAH.js               3.81 kB
dist/assets/bicep-C6ulU1r4.js              2.36 kB
dist/assets/cameligo-Bf6VGUru.js           2.05 kB
... (50+ more excluded languages)
```

**Recommendation:** Monaco Editor language filtering needs to be fixed or moved to a different approach.

### 2. Mermaid Diagrams (2.2 MB)

**File:** `mermaid-vendor-C8VmHX-t.js` (2.2 MB uncompressed, 606 KB gzipped)

**Status:** Lazy loaded
- Import in `src/components/diagram/MermaidDiagram.tsx` uses `React.lazy()`
- Only loads when diagram is rendered
- Good practice ✅

**Recommendation:** Consider alternative lightweight diagram libraries:
- **react-diagrams** (150 KB)
- **react-flow** (already installed for workflow editor, 200 KB)
- **nomnoml** (text-based, 50 KB)

### 3. Recharts Library (515 KB)

**File:** `charts-vendor-HQRgpQHS.js` (515 KB uncompressed, 138 KB gzipped)

**Usage:** Multiple dashboards use Recharts
- LearningDashboard
- BenchmarkDashboard
- RealtimeDashboard
- SystemHealthTab

**Status:** Lazy loaded in some components ✅

**Recommendation:** Consider lighter alternatives:
- **Chart.js** with react-chartjs-2 (200 KB total)
- **Apache ECharts** (300 KB with tree-shaking)
- **Plotly.js** (minified: 300 KB)

### 4. WebDownloaderPage (512 KB)

**File:** `WebDownloaderPage-PjYKZjeZ.js` (512 KB uncompressed, 135 KB gzipped)

**Analysis:** Very large for a single page component
- Likely includes Playwright/Puppeteer API clients
- May include HTML/CSS parsing logic
- Possible code duplication

**Recommendation:**
- Split into smaller sub-components
- Move heavy parsing logic to web workers
- Lazy load component extraction panels

### 5. Terminal Vendor (293 KB)

**File:** `terminal-vendor-BDb9CAPN.js` (293 KB, 69 KB gzipped)

**Components:**
- xterm.js core
- xterm-addon-fit
- xterm-addon-web-links

**Status:** Well-optimized ✅
- Lazy loaded via `React.lazy()` in terminal components
- Good compression ratio (23%)
- Only loads when terminal is opened

---

## Vendor Bundle Analysis

### React Ecosystem (228 KB)
```
react-vendor-DQelbv2F.js: 229 KB (72 KB gzipped)
- react 19.1.1
- react-dom 19.1.1
```
**Status:** Optimal ✅ - Modern React is well-optimized

### UI Vendor (205 KB)
```
ui-vendor-ChxLWHOd.js: 205 KB (65 KB gzipped)
- lucide-react (0.546.0)
- framer-motion (12.23.24)
- class-variance-authority
- clsx
- tailwind-merge
```
**Issue:** lucide-react is large with 1000+ icons

**Recommendation:** Use tree-shaking or switch to individual icon imports:
```typescript
// Bad (imports all icons)
import { Icon } from 'lucide-react';

// Good (tree-shakeable)
import { ChevronRight, Settings } from 'lucide-react';
```

### Data Vendor (40 KB)
```
data-vendor-BNnDm-O6.js: 40 KB (12 KB gzipped)
- @tanstack/react-query
- axios
- zod
```
**Status:** Excellent ✅ - Highly optimized

---

## Page-Specific Analysis

### Large Pages (>50 KB)

| Page | Size | Gzipped | Concerns |
|------|------|---------|----------|
| `KanbanPage` | 101 KB | 29 KB | Drag-and-drop heavy |
| `FileTreePage` | 102 KB | 27 KB | Virtual scrolling, file operations |
| `AgentChat` | 138 KB | 37 KB | Complex chat state management |
| `SystemHealthTab` | 85 KB | 20 KB | Multiple visualizations |
| `N8nControlDashboard` | 78 KB | 19 KB | Workflow management |
| `RealtimeDashboard` | 73 KB | 18 KB | Real-time updates |
| `PlanPage` | 59 KB | 17 KB | Gantt charts, planning |

**Recommendation:** Monitor these pages for further code splitting opportunities.

---

## Optimization Opportunities

### Priority 1: Monaco Editor Language Filtering (URGENT)

**Problem:** Language exclusion in `vite.config.ts` is NOT working. 50+ unused languages are still bundled.

**Current Code (NOT WORKING):**
```javascript
const unusedLanguages = ['abap', 'apex', 'azcli', ...];
for (const lang of unusedLanguages) {
  if (id.includes(`/monaco-editor/esm/vs/basic-languages/${lang}/`)) {
    return undefined; // This should exclude but doesn't
  }
}
```

**Recommended Fix:**
```javascript
// Option 1: Use external configuration
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

self.MonacoEnvironment = {
  getWorker(_, label) {
    if (label === 'json') return new jsonWorker();
    if (label === 'typescript' || label === 'javascript') return new tsWorker();
    return new editorWorker();
  }
};

// Option 2: Use monaco-editor-webpack-plugin alternative for Vite
// Create custom Monaco build with only needed languages
```

**Expected Savings:** 500-700 KB (reduce from 3.8 MB to ~3.1 MB)

### Priority 2: Mermaid Alternative (HIGH)

**Replace Mermaid with react-flow:**
- Mermaid: 2.2 MB (606 KB gzipped)
- React Flow (already installed): 200 KB (60 KB gzipped)
- **Savings:** 2 MB (-91%)

**Migration Path:**
1. Convert Mermaid diagram strings to React Flow nodes/edges
2. Use existing `@xyflow/react` dependency (already in package.json)
3. Keep Mermaid as optional fallback for complex diagrams

### Priority 3: Lucide React Tree-Shaking (MEDIUM)

**Problem:** lucide-react (0.546.0) bundles all 1000+ icons

**Solution:** Import only used icons
```bash
# Audit icon usage
grep -r "from 'lucide-react'" src/ | wc -l
```

**Recommended Alternative:**
```typescript
// Install @lucide/react-icons for better tree-shaking
npm install @lucide/react-icons
```

**Expected Savings:** 50-100 KB

### Priority 4: Code Split Large Pages (MEDIUM)

**Target Pages:**
- `WebDownloaderPage.tsx` (512 KB) - Split component extraction panels
- `AgentChat.tsx` (138 KB) - Lazy load message renderers
- `KanbanPage.tsx` (101 KB) - Lazy load card editors

**Implementation:**
```typescript
// Example: WebDownloaderPage
const ComponentExtractor = lazy(() => import('./ComponentExtractor'));
const SkillExtractor = lazy(() => import('./SkillExtractor'));
const PreviewPanel = lazy(() => import('./PreviewPanel'));
```

**Expected Savings:** 200-300 KB initial load reduction

### Priority 5: Chart Library Alternative (LOW)

**Consider replacing Recharts:**
- Current: 515 KB (138 KB gzipped)
- Chart.js: 200 KB (60 KB gzipped)
- **Savings:** 315 KB (-61%)

**Trade-off:** Recharts has better React integration, Chart.js requires more manual updates

---

## Dependencies Review

### Potentially Unused Dependencies

Based on codebase analysis, these dependencies may be unused or rarely used:

| Package | Size | Usage | Recommendation |
|---------|------|-------|----------------|
| `diff-match-patch` | ~50 KB | Text diffing | Check if used, consider removing |
| `html2canvas` | ~150 KB | Screenshot generation | Verify usage frequency |
| `pako` | ~45 KB | Compression | Check if needed in frontend |
| `ssh2` | ~300 KB | SSH connections | Should be backend-only |
| `madge` | ~2 MB | Dependency analysis | Should be dev-only |

**Action:** Run dependency analysis to confirm:
```bash
npx depcheck
```

### Incorrectly Categorized Dependencies

These should be moved from `dependencies` to `devDependencies`:

- `@types/react-window` (type definitions)
- `@types/ssh2` (type definitions)

---

## Build Performance Metrics

### Build Time: 3m 42s (222 seconds)

**Breakdown:**
1. TypeScript compilation: ~30s
2. Vite bundling: ~180s
3. Service worker build: ~12s

**Vite Warnings:**
```
(!) Some chunks are larger than 1000 kB after minification.
Consider:
- Using dynamic import() to code-split the application
- Use build.rollupOptions.output.manualChunks to improve chunking
- Adjust chunk size limit via build.chunkSizeWarningLimit
```

**Files exceeding 1000 KB:**
- `mermaid-vendor-C8VmHX-t.js`: 2224 KB
- `editor-vendor-Bul1RX9O.js`: 3882 KB

---

## Recommendations Summary

### Immediate Actions (P0)

1. **Fix Monaco Editor language filtering**
   - Current exclusion logic is not working
   - Expected savings: 500-700 KB
   - Effort: 2-4 hours

2. **Replace Mermaid with React Flow**
   - Use existing `@xyflow/react` dependency
   - Expected savings: 2 MB
   - Effort: 4-8 hours

### Short-term Actions (P1)

3. **Optimize Lucide React imports**
   - Switch to individual icon imports
   - Expected savings: 50-100 KB
   - Effort: 2-3 hours

4. **Code split WebDownloaderPage**
   - Lazy load sub-panels
   - Expected savings: 200-300 KB initial load
   - Effort: 3-5 hours

### Medium-term Actions (P2)

5. **Dependency audit**
   - Remove unused dependencies (`ssh2`, `madge`, etc.)
   - Move type definitions to devDependencies
   - Expected savings: 300-500 KB
   - Effort: 1-2 hours

6. **Consider Chart.js migration**
   - Evaluate performance vs. developer experience
   - Expected savings: 315 KB
   - Effort: 8-12 hours

### Long-term Actions (P3)

7. **Implement virtual module system**
   - Dynamic plugin loading for heavy features
   - Worker-based heavy computations
   - Progressive loading strategy

8. **Monitor bundle size in CI/CD**
   - Set up bundle size tracking
   - Alert on significant size increases
   - Automated lighthouse performance tests

---

## Conclusion

**Current State:** 21 MB total, reasonable for a feature-rich dashboard

**Optimization Potential:** 3-4 MB reduction achievable with P0-P1 actions

**Target Bundle Size:** < 17 MB total, < 600 KB initial JavaScript load

**Key Focus Areas:**
1. Monaco Editor optimization (highest impact)
2. Mermaid replacement (largest single chunk)
3. Dependency cleanup (quick wins)

**Next Steps:**
1. Run `npx depcheck` to verify unused dependencies
2. Implement Monaco Editor language filtering fix
3. Prototype React Flow diagram replacement
4. Monitor bundle size trends over time
