# NCO Web Downloader - Phase 7-8 Documentation

## Overview

Phase 7-8 introduces CI/CD integration and AI-powered learning capabilities to the NCO Web Downloader system.

---

## Phase 7: Build Pipeline & CI/CD Integration

### Location
`src/lib/web-downloader/build-pipeline.ts`

### Features

#### 1. Build Execution
- Next.js project validation
- Dependency installation
- Build command execution with custom environment
- Real-time build monitoring
- Output size calculation

#### 2. Error Detection & Analysis
- **TypeScript errors**: Automatic detection with line/column numbers
- **Dependency errors**: Missing module detection
- **Runtime errors**: Build failure analysis
- **Smart suggestions**: Context-aware fix recommendations

#### 3. Build Statistics
- Total pages count (static/server)
- API routes count
- Bundle size analysis
- First Load JS metrics

#### 4. Deployment Integration
- **Vercel**: Automatic production deployment
- **Netlify**: Production deployment support
- Deployment URL extraction
- Deployment status monitoring

### Usage Example

```typescript
import { BuildPipeline } from '@/lib/web-downloader/build-pipeline';

// Initialize pipeline
const pipeline = new BuildPipeline({
  projectPath: '/path/to/nextjs-project',
  buildCommand: 'npm run build',
  deploymentPlatform: 'vercel',
  env: {
    NODE_ENV: 'production'
  }
});

// Execute build
const result = await pipeline.executeBuild();

if (result.success) {
  console.log(`Build completed in ${result.duration}ms`);
  console.log(`Output size: ${(result.outputSize! / 1024 / 1024).toFixed(2)} MB`);

  // Deploy to Vercel
  const deployment = await pipeline.deploy();
  console.log(`Deployed to: ${deployment.url}`);
} else {
  console.error('Build failed:');
  result.errors.forEach(err => {
    console.error(formatBuildError(err));
  });
}
```

### Real-time Monitoring

```typescript
// Monitor build progress
for await (const progress of pipeline.monitorBuild()) {
  console.log(`${progress.step}: ${progress.progress}%`);
}
```

### Error Handling

The pipeline detects and categorizes errors:

| Error Type | Description | Auto-Suggestion |
|------------|-------------|-----------------|
| `syntax` | JavaScript/TypeScript syntax errors | Fix syntax issues |
| `type` | TypeScript type errors | Type compatibility fixes |
| `runtime` | Runtime execution errors | Check runtime logic |
| `dependency` | Missing dependencies | Install package command |
| `config` | Configuration errors | Review config files |

### Build Stats Example

```
Build Statistics:
  Pages: 15 total (12 static, 3 server)
  API Routes: 5
  Bundle Size: 2.34 MB
  First Load JS: 156.78 KB
```

---

## Phase 8: AI Learning System

### Location
`src/lib/web-downloader/ai-learning-system.ts`

### Features

#### 1. Component Pattern Learning
- Automatic pattern recognition
- HTML/CSS pattern extraction
- Success rate tracking
- Cross-site pattern correlation

#### 2. Download History Analysis
- Success/failure tracking
- Performance metrics
- Error pattern detection
- Optimal configuration learning

#### 3. Site-Specific Intelligence
- Platform detection (WordPress, Shopify, Webflow, Framer)
- Optimal settings per domain
- Success rate by site
- Average download time

#### 4. Natural Language Commands
- Intent parsing (remove, replace, modify, extract)
- Target element detection
- Action parameter extraction
- Command execution tracking

#### 5. Smart Recommendations
- Configuration suggestions
- Timeout optimization
- Selector recommendations
- Platform-specific optimizations

### Usage Example

```typescript
import { AILearningSystem } from '@/lib/web-downloader/ai-learning-system';

// Initialize system
const learningSystem = new AILearningSystem();
await learningSystem.initialize();

// Record download
await learningSystem.recordDownload({
  id: 'download-123',
  url: 'https://example.com',
  timestamp: new Date(),
  success: true,
  duration: 5000,
  fileSize: 1024000,
  config: {
    timeout: 30000,
    blockResources: ['image'],
    captureScreenshots: true,
    downloadAssets: true
  },
  metrics: {
    totalRequests: 50,
    failedRequests: 2,
    totalBytes: 1024000,
    renderTime: 2000,
    domContentLoaded: 1500
  }
});

// Get recommendations for a site
const recommendations = await learningSystem.getRecommendations('https://example.com');
recommendations.forEach(rec => {
  console.log(`[${rec.type}] ${rec.suggestion}`);
  console.log(`  Confidence: ${(rec.confidence * 100).toFixed(0)}%`);
  console.log(`  Reason: ${rec.reason}`);
});
```

### Natural Language Command Parsing

```typescript
// Parse user commands
const command = learningSystem.parseNaturalLanguageCommand(
  "remove the badge from the navigation"
);

console.log(command);
// {
//   raw: "remove the badge from the navigation",
//   intent: "remove",
//   target: "badge from the navigation",
//   action: "remove",
//   parameters: { element: "badge from the navigation" }
// }
```

### Supported Intents

| Intent | Example Commands | Action |
|--------|------------------|--------|
| `remove` | "remove the badge", "delete the footer", "hide the banner" | Remove element |
| `replace` | "replace logo with my-logo.png", "change title to New Title" | Replace content |
| `modify` | "make the header sticky", "set background to blue" | Modify properties |
| `extract` | "extract the pricing table", "get the testimonials" | Extract component |

### Analysis Report

```typescript
const report = await learningSystem.analyzePatterns();
console.log(formatAnalysisReport(report));
```

Output:
```
=== AI Learning System Analysis ===

Total Downloads: 150
Successful: 142 (94.7%)
Avg Download Time: 4.2s
User Rating: 4.3/5

Top Errors:
  1. timeout: Navigation timeout exceeded (5x)
  2. dependency: Missing module 'framer-motion' (3x)

Best Performing Sites:
  1. example.com (100% success, 10 downloads)
  2. test-site.com (95% success, 20 downloads)

Insights:
  • High success rate indicates optimal configuration.
  • Most common platform: framer (25 sites)
  • Learned 87 component patterns. System is building a strong knowledge base.
  • High user satisfaction (4.3/5). System is performing well.
```

### Data Management

```typescript
// Export learning data
await learningSystem.exportData('/path/to/backup.json');

// Import learning data
await learningSystem.importData('/path/to/shared-knowledge.json');

// Cleanup old data (keep last 90 days)
await learningSystem.cleanupOldData(90);
```

---

## Integration with Existing System

### Build Pipeline Integration

Add to `MigrationPanel.tsx`:

```typescript
import { BuildPipeline } from '@/lib/web-downloader/build-pipeline';

const handleBuild = async () => {
  const pipeline = new BuildPipeline({
    projectPath: projectPath,
    deploymentPlatform: 'vercel'
  });

  const result = await pipeline.executeBuild();
  // Display results in UI
};
```

### AI Learning Integration

Add to download workflow:

```typescript
import { AILearningSystem } from '@/lib/web-downloader/ai-learning-system';

// Initialize once
const learningSystem = new AILearningSystem();
await learningSystem.initialize();

// Before download - get recommendations
const recommendations = await learningSystem.getRecommendations(url);
// Apply recommended settings

// After download - record results
await learningSystem.recordDownload({
  id: downloadId,
  url: url,
  timestamp: new Date(),
  success: downloadSuccess,
  duration: downloadDuration,
  // ... other metrics
});
```

---

## Storage

### Build Pipeline
- No persistent storage required
- All state is in-memory during build

### AI Learning System
- Default path: `.nco-workspace/web-downloader-learning.json`
- Automatic save after each operation
- JSON format with Date reviver for proper date parsing

---

## Performance Considerations

### Build Pipeline
- Uses streaming stdout/stderr for large outputs
- 10MB buffer for build output
- Async/await for all I/O operations
- Proper cleanup of child processes

### AI Learning System
- Limits download history to 1000 most recent
- Automatic cleanup of old data (configurable)
- Efficient in-memory data structures
- Lazy loading of analysis

---

## Error Handling

Both systems implement comprehensive error handling:

- Try/catch blocks for all async operations
- Graceful degradation when files don't exist
- Detailed error messages with suggestions
- Non-blocking error reporting

---

## Future Enhancements

### Build Pipeline
- [ ] GitLab CI/CD integration
- [ ] GitHub Actions support
- [ ] Docker container builds
- [ ] Custom build hooks
- [ ] Parallel build execution

### AI Learning System
- [ ] Machine learning model integration
- [ ] Advanced pattern matching (regex, AST)
- [ ] Collaborative learning (share knowledge)
- [ ] Visual component recognition
- [ ] Automated A/B testing

---

## API Reference

### BuildPipeline

```typescript
class BuildPipeline {
  constructor(config: BuildConfig)

  executeBuild(): Promise<BuildResult>
  deploy(): Promise<DeploymentResult>
  monitorBuild(): AsyncGenerator<BuildProgress>
}

interface BuildConfig {
  projectPath: string
  buildCommand?: string
  outputDir?: string
  env?: Record<string, string>
  deploymentPlatform?: 'vercel' | 'netlify' | 'none'
}

interface BuildResult {
  success: boolean
  duration: number
  outputSize?: number
  errors: BuildError[]
  warnings: string[]
  stats?: BuildStats
}
```

### AILearningSystem

```typescript
class AILearningSystem {
  constructor(dataPath?: string)

  initialize(): Promise<void>
  recordDownload(record: DownloadRecord): Promise<void>
  learnComponentPattern(pattern: ComponentPattern): Promise<void>
  recordFeedback(feedback: FeedbackRecord): Promise<void>
  parseNaturalLanguageCommand(text: string): NaturalLanguageCommand
  getRecommendations(url: string): Promise<Recommendation[]>
  analyzePatterns(): Promise<AnalysisReport>
  exportData(outputPath: string): Promise<void>
  importData(inputPath: string): Promise<void>
  cleanupOldData(daysToKeep?: number): Promise<void>
}

interface Recommendation {
  type: 'config' | 'timeout' | 'selector' | 'resource' | 'platform'
  confidence: number // 0-1
  suggestion: string
  reason: string
  impact?: 'high' | 'medium' | 'low'
}
```

---

## Testing

### Unit Tests

```bash
# Test build pipeline
npm test -- build-pipeline.test.ts

# Test AI learning system
npm test -- ai-learning-system.test.ts
```

### Integration Tests

```bash
# Test full build + deploy workflow
npm test -- e2e/build-deploy.spec.ts

# Test learning system with real data
npm test -- e2e/ai-learning.spec.ts
```

---

## Troubleshooting

### Build Pipeline Issues

**Issue**: Build fails with "command not found"
- Solution: Ensure npm and Node.js are installed
- Check `buildCommand` configuration

**Issue**: Deployment fails
- Solution: Verify Vercel/Netlify CLI is installed
- Check authentication tokens

### AI Learning System Issues

**Issue**: Data not persisting
- Solution: Check write permissions for `.nco-workspace/`
- Verify `save()` is called after operations

**Issue**: Recommendations not appearing
- Solution: Need at least 3 downloads per site for recommendations
- Check if site domain matches exactly

---

## License

Part of NCO Dashboard - Neural CLI Orchestrator
