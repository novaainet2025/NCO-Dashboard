# Auto-Fix System Quick Reference

## Import

```typescript
import { AutoFixSystem, AnimationFixResult, FixResult } from '@/lib/web-downloader/auto-fix-system';
import { runComparison } from '@/lib/web-downloader/animation-comparison-engine';
```

## Quick Start

```typescript
// 1. Create instance
const autoFix = new AutoFixSystem();

// 2. Run comparison
const result = await runComparison(originalUrl, localUrl);

// 3. Apply fixes
const fixes = await autoFix.fixAnimationIssues(result, downloadDir);

// 4. Check results
console.log(`Fixed ${fixes.reduce((sum, f) => sum + f.issuesFixed, 0)} issues`);
```

## One-Liner with Auto-Verify

```typescript
const { success, finalResult } = await new AutoFixSystem().autoFixAndVerify(
  originalUrl, localUrl, downloadDir,
  async () => runComparison(originalUrl, localUrl),
  3
);
```

## Fix Strategies at a Glance

| Strategy | Fixes | Trigger |
|----------|-------|---------|
| `lenis-dedup` | Duplicate Lenis definitions | Layer 1: jsMatch = false |
| `gsap-plugin` | GSAP plugin registration | Layer 1: jsMatch = false |
| `scrolltrigger-init` | ScrollTrigger initialization | Layer 1: jsMatch = false |
| `css-var-fallback` | CSS variable fallbacks | Layer 2: passed = false |

## Common Patterns

### Pattern 1: Fix Once
```typescript
const fixes = await autoFix.fixAnimationIssues(comparisonResult, downloadDir);
```

### Pattern 2: Fix with Retry
```typescript
let attempts = 0;
while (attempts < 3) {
  const result = await runComparison(originalUrl, localUrl);
  if (result.summary.status === 'pass') break;
  await autoFix.fixAnimationIssues(result, downloadDir);
  attempts++;
}
```

### Pattern 3: Fix with Progress
```typescript
const fixes = await autoFix.fixWithProgress(
  coverageReport, baseUrl,
  (current, total) => console.log(`${Math.round(current/total*100)}%`)
);
```

## Fix Result Interpretation

```typescript
interface AnimationFixResult {
  type: 'lenis-dedup' | 'gsap-plugin' | 'css-var' | 'scrolltrigger-init';
  filesModified: string[];  // List of modified files
  issuesFixed: number;      // Count of issues fixed
  success: boolean;         // true if no errors
  details: string[];        // Human-readable details
}
```

### Success Check
```typescript
const allSuccess = fixes.every(f => f.success);
const totalFixed = fixes.reduce((sum, f) => sum + f.issuesFixed, 0);
const filesModified = [...new Set(fixes.flatMap(f => f.filesModified))];
```

## Configuration

```typescript
const autoFix = new AutoFixSystem({
  maxRetries: 3,              // Max download retries
  timeoutMs: 10000,           // Download timeout
  enableFallbacks: true,      // Use placeholder images
  fallbackImage: 'data:...',  // Custom placeholder
});
```

## Error Handling

```typescript
try {
  const fixes = await autoFix.fixAnimationIssues(result, downloadDir);

  for (const fix of fixes) {
    if (!fix.success) {
      console.error(`Fix ${fix.type} failed:`);
      fix.details.forEach(d => console.error(`  ${d}`));
    }
  }
} catch (error) {
  console.error('Auto-fix failed:', error);
}
```

## Integration with Coverage Engine

```typescript
import { CoverageEngine } from '@/lib/web-downloader/coverage-engine';

const coverage = new CoverageEngine();
const report = await coverage.analyze(downloadDir);
const fixes = await autoFix.fixWithProgress(report, baseUrl);
```

## Custom Download Function

```typescript
autoFix.setDownloadFunction(async (url, savePath) => {
  const response = await fetch(url);
  const buffer = await response.arrayBuffer();
  await fs.writeFile(savePath, Buffer.from(buffer));
  return true;
});
```

## CLI Usage

```bash
# Run with ts-node
npx ts-node src/lib/web-downloader/auto-fix-system.example.ts

# Run specific example
npx ts-node -e "
  import { example2_AutoFixAndVerify } from './src/lib/web-downloader/auto-fix-system.example';
  example2_AutoFixAndVerify();
"
```

## Testing

```bash
# Run all tests
npm test src/lib/web-downloader/__tests__/auto-fix-system.test.ts

# Run specific test
npm test -- -t "Lenis Duplicate Removal"

# Watch mode
npm test -- --watch src/lib/web-downloader/__tests__/auto-fix-system.test.ts
```

## Debugging

### Enable Verbose Logging
```typescript
const autoFix = new AutoFixSystem();

// Log all fix operations
const originalFix = autoFix.fixAnimationIssues;
autoFix.fixAnimationIssues = async (result, dir) => {
  console.log('Starting auto-fix...');
  const fixes = await originalFix.call(autoFix, result, dir);
  console.log('Fixes applied:', fixes);
  return fixes;
};
```

### Dry Run Mode
```typescript
// Test what would be fixed without modifying files
const mockFS = {
  readFile: fs.readFile,
  writeFile: async (path, content) => {
    console.log(`Would write to ${path}:`, content.substring(0, 100));
  }
};
```

## Performance Tips

1. **Batch Processing**: Use `fixWithProgress()` for multiple issues
2. **Parallel Fixes**: Independent fixes run in parallel automatically
3. **Skip Directories**: Avoid scanning `node_modules`, `.git`, `dist`
4. **File Filtering**: Use regex patterns to target specific files

## Common Issues

### Issue: "No fixes applied"
**Solution**: Check if comparison result layers indicate failures
```typescript
console.log('Layer 1 (Static):', result.layers.static.jsMatch);
console.log('Layer 2 (Dynamic):', result.layers.dynamic.passed);
```

### Issue: "Files not modified"
**Solution**: Verify write permissions and file paths
```typescript
const stat = await fs.stat(downloadDir);
console.log('Directory writable:', stat.isDirectory());
```

### Issue: "Regex not matching"
**Solution**: Test patterns with smaller samples
```typescript
const content = await fs.readFile(jsFile, 'utf-8');
const matches = content.match(/class\s+Lenis\s*\{/g);
console.log('Matches found:', matches?.length || 0);
```

## Best Practices

1. ✅ Always run comparison before fixing
2. ✅ Use auto-verify loop for maximum success rate
3. ✅ Check fix results before re-running comparison
4. ✅ Log fix details for debugging
5. ✅ Test fixes on copy of directory first
6. ❌ Don't apply fixes without verification
7. ❌ Don't modify original site files
8. ❌ Don't ignore fix failures

## See Also

- [Complete Documentation](./web-downloader-auto-fix-phase-2.3.md)
- [Implementation Summary](../AUTO-FIX-IMPLEMENTATION-SUMMARY.md)
- [Usage Examples](../src/lib/web-downloader/auto-fix-system.example.ts)
- [Test Suite](../src/lib/web-downloader/__tests__/auto-fix-system.test.ts)
