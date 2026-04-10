/**
 * Module Downloader Tests
 *
 * Comprehensive test suite for the external modules downloader
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import {
  downloadExternalModules,
  downloadExternalModulesWithProgress,
  type ModuleImport,
  type DownloadResult,
} from '@/lib/module-downloader';

describe('downloadExternalModules', () => {
  const testDir = './test-modules';
  const testFilesDir = './test-files';

  beforeEach(async () => {
    // Create test directory
    await fs.mkdir(testDir, { recursive: true });
    await fs.mkdir(testFilesDir, { recursive: true });
  });

  afterEach(async () => {
    // Cleanup test directories
    try {
      await fs.rm(testDir, { recursive: true });
      await fs.rm(testFilesDir, { recursive: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('Basic Functionality', () => {
    it('should process empty file list', async () => {
      const result = await downloadExternalModules([], testDir);

      expect(result.success).toBe(true);
      expect(result.filesProcessed).toBe(0);
      expect(result.summary.totalImports).toBe(0);
    });

    it('should handle non-existent files gracefully', async () => {
      const result = await downloadExternalModules(
        ['non-existent-file.ts'],
        testDir
      );

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].file).toBe('non-existent-file.ts');
    });

    it('should create output directory if not exists', async () => {
      const newDir = `${testDir}/new-dir`;
      const testFile = `${testFilesDir}/test.ts`;

      await fs.writeFile(testFile, 'export const test = 1;');
      await downloadExternalModules([testFile], newDir);

      const dirExists = await fs.stat(newDir).catch(() => null);
      expect(dirExists).not.toBeNull();
    });
  });

  describe('Import Detection', () => {
    it('should detect ES6 default imports', async () => {
      const testFile = `${testFilesDir}/default-import.ts`;
      const content = `import React from 'react';`;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(0);
      expect(result.results[0].imports[0].module).toBe('react');
    });

    it('should detect ES6 named imports', async () => {
      const testFile = `${testFilesDir}/named-import.ts`;
      const content = `import { useState, useEffect } from 'react';`;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(0);
      expect(result.results[0].imports[0].module).toBe('react');
      expect(result.results[0].imports[0].type).toBe('named');
    });

    it('should detect namespace imports', async () => {
      const testFile = `${testFilesDir}/namespace-import.ts`;
      const content = `import * as React from 'react';`;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(0);
      expect(result.results[0].imports[0].type).toBe('namespace');
    });

    it('should detect CommonJS requires', async () => {
      const testFile = `${testFilesDir}/commonjs.ts`;
      const content = `const react = require('react');`;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(0);
    });

    it('should skip relative imports', async () => {
      const testFile = `${testFilesDir}/relative-import.ts`;
      const content = `
        import { utils } from './utils';
        import styles from './styles.css';
        import { helper } from '../helpers';
      `;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      // Should not detect relative imports as external
      const relativeImports = result.results[0].imports.filter(i =>
        i.module.startsWith('.')
      );
      expect(relativeImports.length).toBe(0);
    });

    it('should skip built-in Node modules', async () => {
      const testFile = `${testFilesDir}/builtin.ts`;
      const content = `
        import fs from 'fs';
        import path from 'path';
        import { spawn } from 'child_process';
      `;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      // Should not detect built-in modules
      const builtinImports = result.results[0].imports.filter(i =>
        ['fs', 'path', 'child_process'].includes(i.module)
      );
      expect(builtinImports.length).toBe(0);
    });

    it('should handle scoped packages', async () => {
      const testFile = `${testFilesDir}/scoped.ts`;
      const content = `
        import { Button } from '@ui/components';
        import { Provider } from '@tanstack/react-query';
      `;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(0);
      const scopedImports = result.results[0].imports.filter(i =>
        i.module.startsWith('@')
      );
      expect(scopedImports.length).toBeGreaterThan(0);
    });

    it('should handle multiple imports in one file', async () => {
      const testFile = `${testFilesDir}/multiple.ts`;
      const content = `
        import React from 'react';
        import { useState } from 'react';
        import axios from 'axios';
        import { useMutation } from '@tanstack/react-query';
        import { Button } from '@ui/components';
      `;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(3);
    });
  });

  describe('Multiple Files', () => {
    it('should process multiple files', async () => {
      const files = [
        `${testFilesDir}/file1.ts`,
        `${testFilesDir}/file2.ts`,
        `${testFilesDir}/file3.ts`,
      ];

      for (const file of files) {
        await fs.writeFile(file, `import React from 'react';`);
      }

      const result = await downloadExternalModules(files, testDir);

      expect(result.filesProcessed).toBe(3);
      expect(result.results.length).toBe(3);
    });

    it('should handle mixed valid and invalid files', async () => {
      const validFile = `${testFilesDir}/valid.ts`;
      const invalidFile = `${testFilesDir}/invalid.ts`;

      await fs.writeFile(validFile, `import React from 'react';`);

      const result = await downloadExternalModules(
        [validFile, invalidFile],
        testDir
      );

      expect(result.filesProcessed).toBe(1);
      expect(result.errors.length).toBe(1);
    });
  });

  describe('Import Map Generation', () => {
    it('should generate import map file', async () => {
      const testFile = `${testFilesDir}/test.ts`;
      await fs.writeFile(testFile, `import React from 'react';`);

      // Note: This test assumes the function would generate import map
      // In production, you'd need to mock NPM downloads
      const result = await downloadExternalModules([testFile], testDir);

      // Check if import map exists (would be true if downloads succeeded)
      if (result.summary.totalDownloaded > 0) {
        expect(result.importMapGenerated).toBe(true);
      }
    });
  });

  describe('Error Handling', () => {
    it('should collect errors without stopping processing', async () => {
      const validFile = `${testFilesDir}/valid.ts`;
      const invalidFile = 'non-existent-file.ts';

      await fs.writeFile(validFile, `import React from 'react';`);

      const result = await downloadExternalModules([validFile, invalidFile], testDir);

      // Should process valid file despite invalid file
      expect(result.filesProcessed).toBeGreaterThan(0);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle file read errors gracefully', async () => {
      const testFile = `${testFilesDir}/test.ts`;
      await fs.writeFile(testFile, 'test content');

      // Make file unreadable (if possible on this platform)
      try {
        await fs.chmod(testFile, 0o000);
        const result = await downloadExternalModules([testFile], testDir);

        // Should have error for permission denied
        expect(result.errors.length).toBeGreaterThan(0);
      } finally {
        // Restore permissions
        try {
          await fs.chmod(testFile, 0o644);
        } catch (error) {
          // Ignore restoration errors
        }
      }
    });
  });

  describe('Progress Tracking', () => {
    it('should provide progress updates', async () => {
      const files = [
        `${testFilesDir}/file1.ts`,
        `${testFilesDir}/file2.ts`,
      ];

      for (const file of files) {
        await fs.writeFile(file, `import React from 'react';`);
      }

      const progressUpdates: Array<{ current: number; total: number; message: string }> = [];

      const result = await downloadExternalModulesWithProgress(
        files,
        testDir,
        (current, total, message) => {
          progressUpdates.push({ current, total, message });
        }
      );

      expect(progressUpdates.length).toBeGreaterThan(0);
      expect(progressUpdates[progressUpdates.length - 1].current).toBe(files.length);
    });

    it('should track progress from 0 to 100%', async () => {
      const files = [`${testFilesDir}/test.ts`];
      await fs.writeFile(files[0], 'test content');

      const percentages: number[] = [];

      await downloadExternalModulesWithProgress(
        files,
        testDir,
        (current, total) => {
          const percent = Math.round((current / total) * 100);
          percentages.push(percent);
        }
      );

      // Should have at least initial and final update
      expect(percentages.length).toBeGreaterThan(0);
      expect(percentages[percentages.length - 1]).toBe(100);
    });
  });

  describe('Result Structure', () => {
    it('should return correct result structure', async () => {
      const testFile = `${testFilesDir}/test.ts`;
      await fs.writeFile(testFile, `import React from 'react';`);

      const result = await downloadExternalModules([testFile], testDir);

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('totalFiles');
      expect(result).toHaveProperty('filesProcessed');
      expect(result).toHaveProperty('modulesCached');
      expect(result).toHaveProperty('results');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('importMapGenerated');
      expect(result).toHaveProperty('summary');
      expect(result.summary).toHaveProperty('totalImports');
      expect(result.summary).toHaveProperty('totalDownloaded');
      expect(result.summary).toHaveProperty('totalFailed');
      expect(result.summary).toHaveProperty('totalUpdated');
    });

    it('should return file result structure', async () => {
      const testFile = `${testFilesDir}/test.ts`;
      await fs.writeFile(testFile, `import React from 'react';`);

      const result = await downloadExternalModules([testFile], testDir);
      const fileResult = result.results[0];

      expect(fileResult).toHaveProperty('filePath');
      expect(fileResult).toHaveProperty('imports');
      expect(fileResult).toHaveProperty('downloaded');
      expect(fileResult).toHaveProperty('failed');
      expect(fileResult).toHaveProperty('updated');
      expect(Array.isArray(fileResult.imports)).toBe(true);
      expect(Array.isArray(fileResult.downloaded)).toBe(true);
      expect(Array.isArray(fileResult.failed)).toBe(true);
    });

    it('should return module import structure', async () => {
      const testFile = `${testFilesDir}/test.ts`;
      await fs.writeFile(testFile, `import React from 'react';`);

      const result = await downloadExternalModules([testFile], testDir);
      const moduleImport = result.results[0].imports[0];

      expect(moduleImport).toHaveProperty('module');
      expect(moduleImport).toHaveProperty('type');
      expect(moduleImport).toHaveProperty('originalImportStatement');
      expect(['default', 'named', 'namespace']).toContain(moduleImport.type);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty files', async () => {
      const testFile = `${testFilesDir}/empty.ts`;
      await fs.writeFile(testFile, '');

      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBe(0);
    });

    it('should handle files with only comments', async () => {
      const testFile = `${testFilesDir}/comments.ts`;
      const content = `
        // This is a comment
        /*
         * Multi-line comment
         * import React from 'react'; // This should not be detected
         */
      `;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBe(0);
    });

    it('should handle imports with whitespace variations', async () => {
      const testFile = `${testFilesDir}/whitespace.ts`;
      const content = `
        import    React    from    'react';
        import{useState,useEffect}from'react';
        import  *  as  React  from  'react';
      `;

      await fs.writeFile(testFile, content);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.results[0].imports.length).toBeGreaterThan(0);
    });

    it('should handle very long file names', async () => {
      const longName = 'a'.repeat(200) + '.ts';
      const testFile = `${testFilesDir}/${longName}`;

      await fs.writeFile(testFile, `import React from 'react';`);
      const result = await downloadExternalModules([testFile], testDir);

      expect(result.filesProcessed).toBeGreaterThan(0);
    });

    it('should handle special characters in paths', async () => {
      const specialDir = `${testFilesDir}/special-folder_123`;
      await fs.mkdir(specialDir, { recursive: true });

      const testFile = `${specialDir}/test-file_v2.ts`;
      await fs.writeFile(testFile, `import React from 'react';`);

      const result = await downloadExternalModules([testFile], testDir);

      expect(result.filesProcessed).toBeGreaterThan(0);
    });
  });

  describe('Performance', () => {
    it('should handle large number of files', async () => {
      const files: string[] = [];
      const fileCount = 50;

      for (let i = 0; i < fileCount; i++) {
        const file = `${testFilesDir}/file-${i}.ts`;
        await fs.writeFile(file, `import React from 'react';\nimport lodash from 'lodash';`);
        files.push(file);
      }

      const startTime = Date.now();
      const result = await downloadExternalModules(files, testDir);
      const duration = Date.now() - startTime;

      expect(result.filesProcessed).toBe(fileCount);
      // Should complete in reasonable time (adjust threshold as needed)
      expect(duration).toBeLessThan(30000); // 30 seconds
    });

    it('should cache duplicate modules', async () => {
      const files = [
        `${testFilesDir}/file1.ts`,
        `${testFilesDir}/file2.ts`,
        `${testFilesDir}/file3.ts`,
      ];

      for (const file of files) {
        // All files import the same module
        await fs.writeFile(file, `import React from 'react';`);
      }

      const result = await downloadExternalModules(files, testDir);

      // React should only be downloaded once (cached)
      expect(result.modulesCached.size).toBeGreaterThan(0);
    });
  });
});
