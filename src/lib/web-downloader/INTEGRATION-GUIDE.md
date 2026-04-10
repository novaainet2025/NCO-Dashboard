# Resource Downloader - Integration Guide

## Integration with vite-web-downloader-plugin.ts

This guide shows how to integrate the Resource Downloader into the existing Web Downloader plugin.

## Step 1: Import the Downloader

```typescript
// In vite-web-downloader-plugin.ts
import { downloadPageResources } from './src/lib/web-downloader/resource-downloader';
```

## Step 2: Add to Download Flow

### Current Flow

```
1. Launch browser
2. Navigate to URL
3. Wait for page load
4. Take screenshot
5. Save HTML
6. Close browser
```

### Enhanced Flow with Resource Downloader

```
1. Launch browser
2. Navigate to URL
3. Wait for page load
4. Extract and download resources ← NEW
5. Take screenshot
6. Save HTML (with updated paths)
7. Close browser
```

## Step 3: Implementation

### Add Resource Download Step

```typescript
// In the download handler
async function handleDownload(url: string, taskId: string, ws: WebSocket) {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    // Navigate to page
    await page.goto(url, { waitUntil: 'networkidle' });

    // Download resources (NEW)
    const resourceResult = await downloadPageResources(page, {
      downloadDir: path.join(taskDir, taskId),
      baseUrl: url,
      maxConcurrent: 10,
      timeout: 30000,
      retries: 3,
      onProgress: (progress) => {
        // Send progress to client
        ws.send(JSON.stringify({
          type: 'resource-download-progress',
          taskId,
          data: {
            percentage: progress.percentage,
            completed: progress.completed,
            total: progress.total,
            failed: progress.failed,
            current: progress.current,
          },
        }));
      },
    });

    // Log results
    console.log(`[Download] Resources: ${resourceResult.downloaded}/${resourceResult.totalResources}`);

    // Send completion message
    ws.send(JSON.stringify({
      type: 'resource-download-complete',
      taskId,
      data: {
        success: resourceResult.success,
        downloaded: resourceResult.downloaded,
        failed: resourceResult.failed,
        totalSize: resourceResult.resources.reduce((sum, r) => sum + (r.size || 0), 0),
      },
    }));

    // Take screenshot
    await page.screenshot({ path: path.join(taskDir, taskId, 'screenshot.png') });

    // Save HTML (will be updated to use local paths in Phase 1.4)
    const html = await page.content();
    await fs.writeFile(path.join(taskDir, taskId, 'index.html'), html);

  } finally {
    await browser.close();
  }
}
```

### Add Task Status Tracking

```typescript
interface DownloadTask {
  id: string;
  url: string;
  status: 'pending' | 'downloading' | 'processing-resources' | 'complete' | 'failed';
  progress?: {
    phase: 'navigation' | 'resources' | 'screenshot' | 'html';
    percentage: number;
  };
  resources?: {
    total: number;
    downloaded: number;
    failed: number;
  };
}
```

### Update Progress Messages

```typescript
// Send different progress types
ws.send(JSON.stringify({
  type: 'download-progress',
  taskId,
  data: {
    phase: 'resources',
    message: 'Downloading resources...',
    progress: 45,
  },
}));
```

## Step 4: Error Handling

```typescript
try {
  const resourceResult = await downloadPageResources(page, {
    downloadDir: path.join(taskDir, taskId),
    baseUrl: url,
    onProgress: (progress) => {
      ws.send(JSON.stringify({
        type: 'resource-download-progress',
        taskId,
        data: progress,
      }));
    },
  });

  // Check for failures
  if (!resourceResult.success) {
    console.warn(`[Download] ${resourceResult.failed} resources failed`);

    // Optionally retry failed resources
    const failedResources = resourceResult.resources.filter(r => r.status === 'failed');

    if (failedResources.length > 0) {
      ws.send(JSON.stringify({
        type: 'resource-retry',
        taskId,
        data: {
          count: failedResources.length,
        },
      }));

      // Retry logic here
    }
  }

  // Save resource manifest
  await fs.writeJSON(
    path.join(taskDir, taskId, 'resources.json'),
    {
      total: resourceResult.totalResources,
      downloaded: resourceResult.downloaded,
      failed: resourceResult.failed,
      resources: resourceResult.resources,
      errors: resourceResult.errors,
    },
    { spaces: 2 }
  );

} catch (error) {
  console.error('[Download] Resource download failed:', error);

  ws.send(JSON.stringify({
    type: 'download-error',
    taskId,
    error: error instanceof Error ? error.message : String(error),
  }));

  throw error;
}
```

## Step 5: Frontend Integration

### Update Task Interface

```typescript
// In src/types/web-downloader.ts
interface WebDownloaderTask {
  id: string;
  url: string;
  status: string;

  // Add resource info
  resources?: {
    total: number;
    downloaded: number;
    failed: number;
    byType: Record<string, number>;
  };
}
```

### Handle Progress Messages

```typescript
// In src/components/web-downloader/TaskList.tsx
useEffect(() => {
  const handleMessage = (event: MessageEvent) => {
    const message = JSON.parse(event.data);

    switch (message.type) {
      case 'resource-download-progress':
        setTasks(prev => prev.map(task =>
          task.id === message.taskId
            ? {
                ...task,
                progress: message.data.percentage,
                status: `Downloading resources (${message.data.completed}/${message.data.total})`,
              }
            : task
        ));
        break;

      case 'resource-download-complete':
        setTasks(prev => prev.map(task =>
          task.id === message.taskId
            ? {
                ...task,
                resources: message.data,
                status: message.data.success
                  ? `Downloaded ${message.data.downloaded} resources`
                  : `Downloaded ${message.data.downloaded} resources (${message.data.failed} failed)`,
              }
            : task
        ));
        break;
    }
  };

  ws.addEventListener('message', handleMessage);
  return () => ws.removeEventListener('message', handleMessage);
}, [ws]);
```

## Step 6: Display Resource Statistics

```typescript
// In task detail view
<div className="resource-stats">
  <h3>Downloaded Resources</h3>
  <div className="stats-grid">
    <div className="stat">
      <span className="label">Total</span>
      <span className="value">{task.resources?.total || 0}</span>
    </div>
    <div className="stat">
      <span className="label">Downloaded</span>
      <span className="value success">{task.resources?.downloaded || 0}</span>
    </div>
    {task.resources?.failed > 0 && (
      <div className="stat">
        <span className="label">Failed</span>
        <span className="value error">{task.resources.failed}</span>
      </div>
    )}
  </div>

  {task.resources?.byType && (
    <div className="by-type">
      <h4>By Type</h4>
      <ul>
        {Object.entries(task.resources.byType).map(([type, count]) => (
          <li key={type}>
            <span className="type">{type}</span>
            <span className="count">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  )}
</div>
```

## Step 7: Progress Bar Component

```typescript
// In src/components/web-downloader/ResourceProgress.tsx
interface ResourceProgressProps {
  progress: {
    total: number;
    completed: number;
    failed: number;
    percentage: number;
    current: string | null;
  };
}

export function ResourceProgress({ progress }: ResourceProgressProps) {
  return (
    <div className="resource-progress">
      <div className="progress-header">
        <span>Downloading Resources</span>
        <span>{progress.percentage}%</span>
      </div>

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${progress.percentage}%` }}
        />
      </div>

      <div className="progress-details">
        <span className="completed">{progress.completed} completed</span>
        {progress.failed > 0 && (
          <span className="failed">{progress.failed} failed</span>
        )}
        <span className="total">of {progress.total}</span>
      </div>

      {progress.current && (
        <div className="current-file">
          <span className="label">Current:</span>
          <span className="filename">{progress.current}</span>
        </div>
      )}
    </div>
  );
}
```

## Step 8: Complete Example

```typescript
// Complete integration in vite-web-downloader-plugin.ts

import { chromium } from 'playwright';
import { downloadPageResources } from './src/lib/web-downloader/resource-downloader';
import * as path from 'path';
import * as fs from 'fs-extra';

export async function downloadWebsite(
  url: string,
  taskId: string,
  ws: WebSocket
) {
  const taskDir = path.join(process.cwd(), 'downloads', taskId);
  await fs.ensureDir(taskDir);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Navigate
    ws.send(JSON.stringify({
      type: 'download-progress',
      taskId,
      data: { phase: 'navigation', message: 'Loading page...', progress: 0 },
    }));

    await page.goto(url, { waitUntil: 'networkidle' });

    // 2. Download resources
    ws.send(JSON.stringify({
      type: 'download-progress',
      taskId,
      data: { phase: 'resources', message: 'Downloading resources...', progress: 25 },
    }));

    const resourceResult = await downloadPageResources(page, {
      downloadDir: taskDir,
      baseUrl: url,
      maxConcurrent: 10,
      onProgress: (progress) => {
        ws.send(JSON.stringify({
          type: 'resource-download-progress',
          taskId,
          data: progress,
        }));
      },
    });

    // 3. Take screenshot
    ws.send(JSON.stringify({
      type: 'download-progress',
      taskId,
      data: { phase: 'screenshot', message: 'Taking screenshot...', progress: 75 },
    }));

    await page.screenshot({
      path: path.join(taskDir, 'screenshot.png'),
      fullPage: true,
    });

    // 4. Save HTML
    ws.send(JSON.stringify({
      type: 'download-progress',
      taskId,
      data: { phase: 'html', message: 'Saving HTML...', progress: 90 },
    }));

    const html = await page.content();
    await fs.writeFile(path.join(taskDir, 'index.html'), html);

    // 5. Save manifest
    await fs.writeJSON(
      path.join(taskDir, 'manifest.json'),
      {
        url,
        taskId,
        timestamp: new Date().toISOString(),
        resources: {
          total: resourceResult.totalResources,
          downloaded: resourceResult.downloaded,
          failed: resourceResult.failed,
        },
      },
      { spaces: 2 }
    );

    // 6. Complete
    ws.send(JSON.stringify({
      type: 'download-complete',
      taskId,
      data: {
        success: true,
        url,
        resources: resourceResult,
      },
    }));

  } catch (error) {
    ws.send(JSON.stringify({
      type: 'download-error',
      taskId,
      error: error instanceof Error ? error.message : String(error),
    }));
    throw error;
  } finally {
    await browser.close();
  }
}
```

## Benefits

1. **Complete Downloads** - All images, fonts, CSS, JS, and media files
2. **Progress Tracking** - Real-time progress updates via WebSocket
3. **Error Handling** - Robust retry logic and error reporting
4. **Statistics** - Detailed breakdown by resource type
5. **Performance** - Parallel downloads with configurable concurrency
6. **Organized** - Resources organized by type in directories

## Next Steps

1. **Phase 1.4** - Update HTML to reference local resources
2. **Phase 1.5** - Update CSS to reference local fonts and images
3. **Phase 1.6** - Update JS module imports

## Testing

```bash
# Test resource downloader
npm run test src/lib/web-downloader/__tests__/resource-downloader.test.ts

# Test full integration
npm run test:e2e
```

## Documentation

- [README-PHASE-1.3.md](./README-PHASE-1.3.md) - Complete API reference
- [QUICK-START.md](./QUICK-START.md) - Quick start guide
- [examples/resource-download-usage.ts](./examples/resource-download-usage.ts) - Usage examples
