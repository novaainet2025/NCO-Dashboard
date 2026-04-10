# Monaco Editor Performance Optimization - Quick Reference

## TL;DR

Monaco Editor now automatically optimizes for large files. No code changes needed!

## File Size Thresholds

| Size | Level | What Happens |
|------|-------|--------------|
| < 500KB | Full | All features enabled |
| 500KB - 1MB | Optimized | Minimap off, reduced features |
| > 1MB | Minimal | Maximum optimization |

## Visual Indicator

Large files show a yellow badge:
```
[Large file - Performance mode active (1024KB)] ⚠️
```

## What's Optimized?

### Optimized Mode (500KB+)
- ❌ Minimap
- ❌ CodeLens
- ❌ Bracket colorization
- ❌ Occurrence highlighting

### Minimal Mode (1MB+)
- ❌ All above
- ❌ Folding
- ❌ Suggestions
- ❌ Format on type/paste
- ❌ Smooth animations

## Usage

### Basic (Automatic)
```tsx
import MonacoEditor from '@/components/editor/MonacoEditor';

function MyComponent() {
  return (
    <MonacoEditor
      value={largeCode}
      language="typescript"
      onChange={handleChange}
    />
  );
}
```

### Check Performance Level
```typescript
import { getPerformanceLevel, getContentSize } from '@/lib/editor/performance-config';

const size = getContentSize(code);
const level = getPerformanceLevel(size); // 'full' | 'optimized' | 'minimal'
```

### Monitor Performance
```typescript
import { editorPerformanceMonitor } from '@/lib/editor/performance-config';

const endMeasure = editorPerformanceMonitor.startMeasure('my-operation');
// ... do something ...
endMeasure();

// Get metrics
const metrics = editorPerformanceMonitor.getMetrics();
console.log(metrics); // { 'my-operation': 42.5 }
```

## Files

| File | Purpose |
|------|---------|
| `src/lib/editor/performance-config.ts` | Core optimization logic |
| `src/lib/editor/monaco-config.ts` | Config integration |
| `src/components/editor/MonacoEditor.tsx` | Main editor component |
| `docs/monaco-performance-optimization.md` | Full documentation |

## Performance Targets

| File Size | Typing Latency | Initial Load |
|-----------|----------------|--------------|
| 100KB | < 16ms (60 FPS) | < 100ms |
| 1MB | < 32ms (30 FPS) | < 250ms |
| 5MB | < 50ms (20 FPS) | < 600ms |

## Troubleshooting

**Problem:** Editor slow for large file
**Solution:** Check console for "Performance mode active" message

**Problem:** Features missing
**Solution:** Expected for large files - see optimization levels above

**Problem:** Memory usage high
**Solution:** Monaco uses virtual scrolling - only visible lines in DOM

## Future Features

- [ ] Performance metrics in Debug Panel
- [ ] User preference for optimization level
- [ ] Streaming loading for huge files (>10MB)

## Links

- Full docs: `docs/monaco-performance-optimization.md`
- Implementation: `docs/monaco-optimization-summary.md`
- Verification: `docs/monaco-optimization-verification.md`

---

**Last Updated:** 2026-01-10
