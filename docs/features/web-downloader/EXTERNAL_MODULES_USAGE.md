# External Modules Downloader - Usage Guide

Complete guide for using the `downloadExternalModules` function to scan JavaScript files for external module imports, download them, and update import paths.

## Overview

The module downloader provides:
- Automatic scanning of JS/TS files for external module imports
- Smart detection and filtering (skips relative imports and built-in modules)
- NPM registry integration for downloading modules
- Automatic import path updates
- Import map generation for bundler integration
- Comprehensive error handling and reporting
- React hook for component integration
- Progress tracking for batch operations

## Installation

The module is located at `src/lib/module-downloader.ts` and ready to use.

## Basic Usage

### Standalone Usage

```typescript
import { downloadExternalModules } from '@/lib/module-downloader';

// Download modules from JavaScript files
const results = await downloadExternalModules(
  ['src/components/App.tsx', 'src/pages/Home.tsx', 'src/utils/api.ts'],
  './modules'
);

// Check results
if (results.success) {
  console.log(`Downloaded ${results.summary.totalDownloaded} modules`);
  console.log(`Updated ${results.summary.totalUpdated} files`);
} else {
  console.error('Download failed:', results.errors);
}

// Access detailed results
results.results.forEach(fileResult => {
  console.log(`File: ${fileResult.filePath}`);
  console.log(`  - Imports found: ${fileResult.imports.length}`);
  console.log(`  - Downloaded: ${fileResult.downloaded.length}`);
  console.log(`  - Failed: ${fileResult.failed.length}`);
  console.log(`  - Updated: ${fileResult.updated}`);
});
```

### With Progress Tracking

```typescript
import { downloadExternalModulesWithProgress } from '@/lib/module-downloader';

const results = await downloadExternalModulesWithProgress(
  jsFiles,
  outputDir,
  (current, total, message) => {
    console.log(`Progress: ${current}/${total} - ${message}`);
    updateProgressBar(Math.round((current / total) * 100));
  }
);
```

### React Hook Usage

```typescript
import { useModuleDownloader } from '@/hooks/useModuleDownloader';

export function ModuleDownloaderComponent() {
  const {
    download,
    downloadWithProgress,
    loading,
    progress,
    result,
    error,
    getSuccessRate,
    getTotalDownloaded,
    getTotalFailed,
  } = useModuleDownloader();

  const handleDownload = async () => {
    try {
      const result = await downloadWithProgress(
        ['src/components/App.tsx', 'src/pages/Home.tsx'],
        './modules'
      );

      if (result.success) {
        alert(`Success! Downloaded ${result.summary.totalDownloaded} modules`);
      }
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  return (
    <div>
      <button onClick={handleDownload} disabled={loading}>
        {loading ? `Downloading... ${progress}%` : 'Download Modules'}
      </button>

      {result && (
        <div>
          <h3>Results</h3>
          <p>Downloaded: {getTotalDownloaded()}</p>
          <p>Failed: {getTotalFailed()}</p>
          <p>Success Rate: {getSuccessRate()}%</p>
        </div>
      )}

      {error && <div className="error">{error.message}</div>}
    </div>
  );
}
```

## API Reference

### `downloadExternalModules(jsFiles, outputDir)`

Main function for downloading external modules.

**Parameters:**
- `jsFiles: string[]` - Array of JavaScript/TypeScript file paths
- `outputDir: string` - Directory to save downloaded modules

**Returns:** `Promise<DownloadResult>`

**DownloadResult Structure:**
```typescript
{
  success: boolean;              // Overall operation success
  totalFiles: number;            // Number of files processed
  filesProcessed: number;        // Actual files processed
  modulesCached: Set<string>;    // Cached module names
  results: FileDownloadResult[]; // Per-file results
  errors: Array<{ file, error }>; // Operation errors
  importMapGenerated: boolean;   // Import map created
  summary: {
    totalImports: number;        // Total imports found
    totalDownloaded: number;     // Successful downloads
    totalFailed: number;         // Failed downloads
    totalUpdated: number;        // Files updated
  };
}
```

**FileDownloadResult Structure:**
```typescript
{
  filePath: string;                    // Input file path
  imports: ModuleImport[];             // Parsed imports
  downloaded: string[];                // Successfully downloaded modules
  failed: Array<{ module, error }>;    // Failed downloads
  updated: boolean;                    // File was updated
  newContent?: string;                 // Updated file content
}
```

### `downloadExternalModulesWithProgress(jsFiles, outputDir, onProgress?)`

Variant with progress callback.

**Additional Parameters:**
- `onProgress?: (current, total, message) => void` - Progress callback

### `useModuleDownloader()`

React hook for component integration.

**Returns:**
```typescript
{
  // State
  loading: boolean;
  progress: number;
  currentFile?: string;
  currentMessage?: string;
  result?: DownloadResult;
  error?: Error;
  completed: boolean;

  // Actions
  download: (files, dir) => Promise<DownloadResult>;
  downloadWithProgress: (files, dir) => Promise<DownloadResult>;
  cancel: () => void;
  reset: () => void;

  // Utilities
  getFileResults: () => FileDownloadResult[];
  getSuccessRate: () => number;
  getTotalDownloaded: () => number;
  getTotalFailed: () => number;
}
```

## Features

### 1. Smart Import Detection

The scanner automatically detects:
- ES6 default imports: `import React from 'react'`
- Named imports: `import { useState } from 'react'`
- Namespace imports: `import * as React from 'react'`
- CommonJS requires: `require('lodash')`

And automatically skips:
- Relative imports: `import './style.css'`, `import { utils } from './lib'`
- Built-in Node.js modules: `fs`, `path`, `http`, etc.
- Scoped packages: `@babel/core`, `@types/react`

### 2. NPM Registry Integration

Downloads directly from NPM:
- Fetches package metadata from registry
- Downloads tarball with proper error handling
- Extracts and saves to local directory
- Generates import maps for bundler integration

### 3. Automatic Path Updates

Updates all import statements to point to local modules:
```typescript
// Before
import React from 'react';
import { Button } from '@ui/components';

// After
import React from './modules/react';
import { Button } from './modules/@ui/components';
```

### 4. Caching

Module cache prevents re-downloading:
```typescript
const cache = new Map<string, boolean>();
// Tracks success/failure of each module
// Reuses results across multiple files
```

### 5. Import Map Generation

Creates `modules/import-map.json` for bundler configuration:
```json
{
  "react": "/modules/react",
  "react-dom": "/modules/react-dom",
  "@ui/components": "/modules/@ui/components"
}
```

## Examples

### Example 1: Download from Component Directory

```typescript
import { downloadExternalModules } from '@/lib/module-downloader';
import fs from 'fs/promises';

async function setupComponentModules() {
  // Get all TypeScript files from components directory
  const files = await fs.readdir('./src/components', {
    recursive: true,
  });

  const tsFiles = files
    .filter(f => f.endsWith('.tsx') || f.endsWith('.ts'))
    .map(f => `./src/components/${f}`);

  const result = await downloadExternalModules(tsFiles, './modules');

  console.log(`
    Files processed: ${result.filesProcessed}
    Total imports: ${result.summary.totalImports}
    Downloaded: ${result.summary.totalDownloaded}
    Failed: ${result.summary.totalFailed}
    Files updated: ${result.summary.totalUpdated}
  `);

  // Print failures
  result.results.forEach(fileResult => {
    if (fileResult.failed.length > 0) {
      console.log(`\n${fileResult.filePath}:`);
      fileResult.failed.forEach(failure => {
        console.log(`  - ${failure.module}: ${failure.error}`);
      });
    }
  });
}

setupComponentModules().catch(console.error);
```

### Example 2: React Component with UI

```typescript
import { useModuleDownloader } from '@/hooks/useModuleDownloader';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

export function ModuleDownloaderUI() {
  const {
    download,
    downloadWithProgress,
    loading,
    progress,
    result,
    error,
    getSuccessRate,
  } = useModuleDownloader();

  const [files, setFiles] = useState<string[]>([]);

  const handleSelectFiles = (selectedFiles: string[]) => {
    setFiles(selectedFiles);
  };

  const handleDownload = async () => {
    if (files.length === 0) {
      alert('Please select files');
      return;
    }

    try {
      await downloadWithProgress(files, './modules');
    } catch (err) {
      console.error('Error:', err);
    }
  };

  return (
    <div className="p-6 space-y-4">
      <div>
        <h2 className="text-xl font-bold mb-2">Module Downloader</h2>
        <p className="text-sm text-gray-600">
          {files.length} file(s) selected
        </p>
      </div>

      {loading && (
        <div className="space-y-2">
          <Progress value={progress} />
          <p className="text-sm text-gray-600">{progress}%</p>
        </div>
      )}

      {result && (
        <div className="bg-blue-50 p-4 rounded">
          <h3 className="font-semibold mb-2">Results</h3>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>Files Processed:</dt>
              <dd>{result.filesProcessed}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Downloaded:</dt>
              <dd className="text-green-600">{result.summary.totalDownloaded}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Failed:</dt>
              <dd className="text-red-600">{result.summary.totalFailed}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Success Rate:</dt>
              <dd>{getSuccessRate()}%</dd>
            </div>
          </dl>
        </div>
      )}

      {error && (
        <div className="bg-red-50 p-4 rounded text-red-700">
          {error.message}
        </div>
      )}

      <Button onClick={handleDownload} disabled={loading || files.length === 0}>
        {loading ? 'Downloading...' : 'Start Download'}
      </Button>
    </div>
  );
}
```

### Example 3: CLI Script

```typescript
#!/usr/bin/env node

import { downloadExternalModules } from '@/lib/module-downloader';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const args = process.argv.slice(2);
  const [inputFile, outputDir] = args;

  if (!inputFile || !outputDir) {
    console.error('Usage: node download-modules.mjs <input-file> <output-dir>');
    process.exit(1);
  }

  console.log(`Scanning ${inputFile}...`);
  const result = await downloadExternalModules([inputFile], outputDir);

  if (result.success) {
    console.log(`✓ Success!`);
    console.log(`  Downloaded: ${result.summary.totalDownloaded}`);
    console.log(`  Failed: ${result.summary.totalFailed}`);
    console.log(`  Files updated: ${result.summary.totalUpdated}`);
  } else {
    console.error(`✗ Failed: ${result.errors.length} errors`);
    result.errors.forEach(err => {
      console.error(`  - ${err.file}: ${err.error}`);
    });
    process.exit(1);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
```

## Error Handling

### Common Errors

1. **Package Not Found**
   - Cause: Module doesn't exist in NPM registry
   - Solution: Check module name spelling, use correct scoped package syntax

2. **Network Error**
   - Cause: Cannot reach NPM registry
   - Solution: Check internet connection, verify NPM registry URL

3. **File Not Found**
   - Cause: Input file doesn't exist
   - Solution: Verify file paths are correct and relative to working directory

4. **Permission Denied**
   - Cause: Cannot write to output directory
   - Solution: Check directory permissions, use different output path

### Error Handling Pattern

```typescript
try {
  const result = await downloadExternalModules(files, outputDir);

  if (!result.success) {
    // Handle partial failure
    console.error(`${result.summary.totalFailed} downloads failed`);

    result.results.forEach(fileResult => {
      if (fileResult.failed.length > 0) {
        console.error(`${fileResult.filePath}:`);
        fileResult.failed.forEach(failure => {
          console.error(`  - ${failure.module}: ${failure.error}`);
        });
      }
    });
  }
} catch (error) {
  // Handle fatal errors
  console.error('Operation failed:', error);
}
```

## Performance Considerations

1. **Caching**: Module cache prevents duplicate downloads
2. **Progress Tracking**: Use progress variant for large file sets
3. **Batch Size**: Process files in batches for large projects
4. **Network**: Downloads happen sequentially; consider parallel variant for production

## Integration with Build Tools

### Vite

```typescript
// vite.config.ts
import { downloadExternalModules } from './src/lib/module-downloader';

export default defineConfig({
  plugins: [
    {
      name: 'download-modules',
      apply: 'build',
      async buildStart() {
        const result = await downloadExternalModules(
          ['src/index.ts'],
          './dist/modules'
        );
        console.log(`Downloaded ${result.summary.totalDownloaded} modules`);
      },
    },
  ],
});
```

### Webpack

```typescript
// webpack.config.js
const { downloadExternalModules } = require('./src/lib/module-downloader');

module.exports = {
  plugins: [
    {
      apply: (compiler) => {
        compiler.hooks.compile.tap('DownloadModulesPlugin', async () => {
          await downloadExternalModules(['src/index.ts'], './dist/modules');
        });
      },
    },
  ],
};
```

## Testing

```typescript
import { downloadExternalModules } from '@/lib/module-downloader';
import { describe, it, expect } from 'vitest';

describe('downloadExternalModules', () => {
  it('should detect external imports', async () => {
    const result = await downloadExternalModules(
      ['src/test-file.ts'],
      './test-output'
    );

    expect(result.summary.totalImports).toBeGreaterThan(0);
  });

  it('should skip relative imports', async () => {
    const result = await downloadExternalModules(
      ['src/test-file.ts'],
      './test-output'
    );

    const relativeImports = result.results
      .flatMap(r => r.imports)
      .filter(i => i.module.startsWith('.'));

    expect(relativeImports).toHaveLength(0);
  });

  it('should handle missing files gracefully', async () => {
    const result = await downloadExternalModules(
      ['non-existent-file.ts'],
      './test-output'
    );

    expect(result.errors.length).toBeGreaterThan(0);
  });
});
```

## Troubleshooting

### Issue: Module not found after download

**Solution:** Check import map and verify module paths are correct

```bash
cat modules/import-map.json | jq . | grep "react"
```

### Issue: Original files not updated

**Solution:** Check file permissions and verify output directory is writable

```bash
ls -la ./modules
chmod 755 ./modules
```

### Issue: Slow performance with many files

**Solution:** Use progress variant and consider batching

```typescript
const batchSize = 10;
for (let i = 0; i < files.length; i += batchSize) {
  const batch = files.slice(i, i + batchSize);
  await downloadExternalModulesWithProgress(batch, outputDir, onProgress);
}
```

## Advanced Configuration

### Custom NPM Registry

Modify the registry URL in `src/lib/module-downloader.ts`:

```typescript
const npmRegistry = process.env.NPM_REGISTRY || 'https://registry.npmjs.org';
```

### Custom Module Resolution

Extend module name parsing:

```typescript
function parseImportStatement(statement: string): ModuleImport | null {
  // Custom parsing logic here
}
```

### Custom Download Strategy

Implement alternative download mechanism:

```typescript
async function downloadModuleFromNPM(
  moduleName: string,
  outputDir: string,
  moduleCache: Map<string, boolean>
): Promise<{ success: boolean; localPath: string }> {
  // Custom download logic here
}
```

## License

Same as the main project.

## Support

For issues or questions, refer to the main documentation or create an issue in the repository.
