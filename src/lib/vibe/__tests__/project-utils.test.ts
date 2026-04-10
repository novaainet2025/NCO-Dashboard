/**
 * Project Utils Unit Tests
 *
 * Tests for project file system utilities
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getLanguageFromPath,
  flattenFileTree,
  buildFileTreeFromFiles,
  selectPreferredFile
} from '../project-utils';

describe('getLanguageFromPath', () => {
  it('should return typescript for .ts files', () => {
    expect(getLanguageFromPath('file.ts')).toBe('typescript');
  });

  it('should return typescriptreact for .tsx files', () => {
    expect(getLanguageFromPath('component.tsx')).toBe('typescriptreact');
  });

  it('should return javascript for .js files', () => {
    expect(getLanguageFromPath('script.js')).toBe('javascript');
  });

  it('should return javascriptreact for .jsx files', () => {
    expect(getLanguageFromPath('component.jsx')).toBe('javascriptreact');
  });

  it('should return json for .json files', () => {
    expect(getLanguageFromPath('package.json')).toBe('json');
  });

  it('should return html for .html files', () => {
    expect(getLanguageFromPath('index.html')).toBe('html');
  });

  it('should return css for .css files', () => {
    expect(getLanguageFromPath('styles.css')).toBe('css');
  });

  it('should return scss for .scss files', () => {
    expect(getLanguageFromPath('styles.scss')).toBe('scss');
  });

  it('should return markdown for .md files', () => {
    expect(getLanguageFromPath('README.md')).toBe('markdown');
  });

  it('should return plaintext for unknown extensions', () => {
    expect(getLanguageFromPath('file.unknown')).toBe('plaintext');
  });

  it('should handle files without extension', () => {
    expect(getLanguageFromPath('Dockerfile')).toBe('plaintext');
  });

  it('should handle nested paths', () => {
    expect(getLanguageFromPath('src/components/Button.tsx')).toBe('typescriptreact');
  });
});

describe('selectPreferredFile', () => {
  it('should prefer .tsx files', () => {
    const paths = ['README.md', 'App.tsx', 'index.js'];
    expect(selectPreferredFile(paths)).toBe('App.tsx');
  });

  it('should prefer .ts over .js', () => {
    const paths = ['index.js', 'main.ts'];
    expect(selectPreferredFile(paths)).toBe('main.ts');
  });

  it('should prefer .tsx over .ts', () => {
    const paths = ['utils.ts', 'App.tsx'];
    expect(selectPreferredFile(paths)).toBe('App.tsx');
  });

  it('should prefer .jsx over .js', () => {
    const paths = ['index.js', 'App.jsx'];
    expect(selectPreferredFile(paths)).toBe('App.jsx');
  });

  it('should fallback to .html', () => {
    const paths = ['styles.css', 'index.html', 'README.md'];
    expect(selectPreferredFile(paths)).toBe('index.html');
  });

  it('should return first file if no preferred extension', () => {
    const paths = ['README.md', 'config.json'];
    expect(selectPreferredFile(paths)).toBe('README.md');
  });

  it('should return null for empty array', () => {
    expect(selectPreferredFile([])).toBeNull();
  });
});

describe('flattenFileTree', () => {
  it('should flatten a simple file tree', () => {
    const tree = {
      'index.ts': { file: { contents: 'content1' } }
    };

    const result = flattenFileTree(tree);
    expect(result['index.ts']).toBe('content1');
  });

  it('should handle nested directories', () => {
    const tree = {
      'src': {
        directory: {
          'index.ts': { file: { contents: 'content1' } },
          'utils.ts': { file: { contents: 'content2' } }
        }
      }
    };

    const result = flattenFileTree(tree);
    expect(result['src/index.ts']).toBe('content1');
    expect(result['src/utils.ts']).toBe('content2');
  });

  it('should handle deeply nested directories', () => {
    const tree = {
      'src': {
        directory: {
          'components': {
            directory: {
              'Button.tsx': { file: { contents: 'button content' } }
            }
          }
        }
      }
    };

    const result = flattenFileTree(tree);
    expect(result['src/components/Button.tsx']).toBe('button content');
  });

  it('should handle empty tree', () => {
    const result = flattenFileTree({});
    expect(Object.keys(result)).toHaveLength(0);
  });
});

describe('buildFileTreeFromFiles', () => {
  it('should build tree from flat files', () => {
    const files = {
      'index.ts': 'content1',
      'utils.ts': 'content2'
    };

    const tree = buildFileTreeFromFiles(files);
    expect(tree['index.ts'].file.contents).toBe('content1');
    expect(tree['utils.ts'].file.contents).toBe('content2');
  });

  it('should create directories for nested paths', () => {
    const files = {
      'src/index.ts': 'content1',
      'src/utils.ts': 'content2'
    };

    const tree = buildFileTreeFromFiles(files);
    expect(tree['src'].directory['index.ts'].file.contents).toBe('content1');
    expect(tree['src'].directory['utils.ts'].file.contents).toBe('content2');
  });

  it('should handle deeply nested paths', () => {
    const files = {
      'src/components/ui/Button.tsx': 'button content'
    };

    const tree = buildFileTreeFromFiles(files);
    expect(tree['src'].directory['components'].directory['ui'].directory['Button.tsx'].file.contents).toBe('button content');
  });

  it('should handle empty files object', () => {
    const tree = buildFileTreeFromFiles({});
    expect(Object.keys(tree)).toHaveLength(0);
  });

  it('should handle mixed nesting levels', () => {
    const files = {
      'index.ts': 'root content',
      'src/main.ts': 'src content',
      'src/utils/helpers.ts': 'helpers content'
    };

    const tree = buildFileTreeFromFiles(files);
    expect(tree['index.ts'].file.contents).toBe('root content');
    expect(tree['src'].directory['main.ts'].file.contents).toBe('src content');
    expect(tree['src'].directory['utils'].directory['helpers.ts'].file.contents).toBe('helpers content');
  });
});
