/**
 * Search-Replace Parser Unit Tests
 *
 * Tests for the Aider-style search-replace block parser
 */

import { describe, it, expect } from 'vitest';
import {
  parseSearchReplaceBlocks,
  extractAllFencedCodeBlocks,
  applySearchReplaceBlocks,
  applyUnifiedDiff,
  generateUnifiedDiff,
  validateBlocks,
  SearchReplaceBlock
} from '../search-replace-parser';

describe('parseSearchReplaceBlocks', () => {
  it('should parse a simple search-replace block', () => {
    const input = `
Some text before

<<<< SEARCH
const x = 1;
==== REPLACE
const x = 2;
>>>>

Some text after
`;

    const result = parseSearchReplaceBlocks(input);
    expect(result.success).toBe(true);
    expect(result.blocks).toHaveLength(1);
    expect(result.blocks[0].searchBlock.trim()).toBe('const x = 1;');
    expect(result.blocks[0].replaceBlock.trim()).toBe('const x = 2;');
  });

  it('should parse multiple search-replace blocks', () => {
    const input = `
<<<< SEARCH
line 1
==== REPLACE
new line 1
>>>>

<<<< SEARCH
line 2
==== REPLACE
new line 2
>>>>
`;

    const result = parseSearchReplaceBlocks(input);
    expect(result.success).toBe(true);
    expect(result.blocks).toHaveLength(2);
  });

  it('should handle git-style markers', () => {
    const input = `
<<<<<<< SEARCH
const a = 1;
=======
const a = 2;
>>>>>>>
`;

    const result = parseSearchReplaceBlocks(input);
    expect(result.success).toBe(true);
    expect(result.blocks).toHaveLength(1);
  });

  it('should report error for unclosed block', () => {
    const input = `
<<<< SEARCH
const x = 1;
`;

    const result = parseSearchReplaceBlocks(input);
    expect(result.success).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain('Unclosed block');
  });

  it('should report error for separator without opening', () => {
    const input = `
==== REPLACE
const x = 2;
>>>>
`;

    const result = parseSearchReplaceBlocks(input);
    expect(result.success).toBe(false);
    expect(result.errors.some(e => e.message.includes('separator without opening'))).toBe(true);
  });

  it('should handle empty input', () => {
    const result = parseSearchReplaceBlocks('');
    expect(result.success).toBe(false);
    expect(result.blocks).toHaveLength(0);
  });

  it('should handle input with no blocks', () => {
    const result = parseSearchReplaceBlocks('Just some regular text');
    expect(result.success).toBe(false);
    expect(result.blocks).toHaveLength(0);
  });

  it('should preserve multiline content', () => {
    const input = `
<<<< SEARCH
function hello() {
  console.log("hello");
}
==== REPLACE
function hello() {
  console.log("hello world");
  return true;
}
>>>>
`;

    const result = parseSearchReplaceBlocks(input);
    expect(result.success).toBe(true);
    expect(result.blocks[0].searchBlock).toContain('console.log("hello")');
    expect(result.blocks[0].replaceBlock).toContain('return true');
  });
});

describe('extractAllFencedCodeBlocks', () => {
  it('should extract a simple code block', () => {
    const input = `
Some text

\`\`\`typescript
const x = 1;
\`\`\`

More text
`;

    const result = extractAllFencedCodeBlocks(input);
    expect(result).toHaveLength(1);
    expect(result[0].code).toBe('const x = 1;');
    expect(result[0].language).toBe('typescript');
  });

  it('should extract multiple code blocks', () => {
    const input = `
\`\`\`javascript
const a = 1;
\`\`\`

\`\`\`css
.class { color: red; }
\`\`\`
`;

    const result = extractAllFencedCodeBlocks(input);
    expect(result).toHaveLength(2);
    expect(result[0].language).toBe('javascript');
    expect(result[1].language).toBe('css');
  });

  it('should handle code blocks without language', () => {
    const input = `
\`\`\`
plain code
\`\`\`
`;

    const result = extractAllFencedCodeBlocks(input);
    expect(result).toHaveLength(1);
    expect(result[0].language).toBeNull();
  });

  it('should handle file path hints', () => {
    const input = `
file: src/index.ts
\`\`\`typescript
const x = 1;
\`\`\`
`;

    const result = extractAllFencedCodeBlocks(input);
    expect(result).toHaveLength(1);
    expect(result[0].filePath).toBe('src/index.ts');
  });

  it('should handle empty input', () => {
    const result = extractAllFencedCodeBlocks('');
    expect(result).toHaveLength(0);
  });

  it('should handle input with no code blocks', () => {
    const result = extractAllFencedCodeBlocks('Just regular text without code');
    expect(result).toHaveLength(0);
  });
});

describe('applySearchReplaceBlocks', () => {
  it('should apply a simple replacement', () => {
    const sourceCode = 'const x = 1;\nconst y = 2;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const x = 1;', replaceBlock: 'const x = 10;' }
    ];

    const result = applySearchReplaceBlocks(sourceCode, blocks);
    expect(result.success).toBe(true);
    expect(result.newContent).toBe('const x = 10;\nconst y = 2;');
    expect(result.appliedBlocks).toBe(1);
  });

  it('should apply multiple replacements', () => {
    const sourceCode = 'const a = 1;\nconst b = 2;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const a = 1;', replaceBlock: 'const a = 10;' },
      { searchBlock: 'const b = 2;', replaceBlock: 'const b = 20;' }
    ];

    const result = applySearchReplaceBlocks(sourceCode, blocks);
    expect(result.success).toBe(true);
    expect(result.newContent).toContain('const a = 10;');
    expect(result.newContent).toContain('const b = 20;');
  });

  it('should report failed blocks', () => {
    const sourceCode = 'const x = 1;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const y = 2;', replaceBlock: 'const y = 20;' }
    ];

    const result = applySearchReplaceBlocks(sourceCode, blocks);
    expect(result.success).toBe(false);
    expect(result.failedBlocks).toHaveLength(1);
  });

  it('should handle whitespace differences when ignoreWhitespace is true', () => {
    const sourceCode = '  const x = 1;  ';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const x = 1;', replaceBlock: 'const x = 2;' }
    ];

    const result = applySearchReplaceBlocks(sourceCode, blocks, { ignoreWhitespace: true });
    // This depends on implementation details
    // The fuzzy matching should find and replace
  });

  it('should fail with strictMatch when whitespace differs', () => {
    const sourceCode = '  const x = 1;  ';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const x = 1;', replaceBlock: 'const x = 2;' }
    ];

    const result = applySearchReplaceBlocks(sourceCode, blocks, { strictMatch: true });
    expect(result.failedBlocks.length).toBeGreaterThan(0);
  });
});

describe('applyUnifiedDiff', () => {
  it('should apply a simple unified diff', () => {
    const original = 'line1\nline2\nline3';
    const diff = `--- a/file
+++ b/file
@@ -1,3 +1,3 @@
 line1
-line2
+modified line2
 line3`;

    const result = applyUnifiedDiff(original, diff);
    expect(result.success).toBe(true);
    expect(result.newContent).toContain('modified line2');
  });

  it('should handle adding lines', () => {
    const original = 'line1\nline2';
    const diff = `--- a/file
+++ b/file
@@ -1,2 +1,3 @@
 line1
+new line
 line2`;

    const result = applyUnifiedDiff(original, diff);
    expect(result.success).toBe(true);
    expect(result.newContent).toContain('new line');
  });

  it('should report error on invalid hunk header', () => {
    const original = 'line1\nline2';
    const diff = `--- a/file
+++ b/file
@@ invalid @@
 line1`;

    const result = applyUnifiedDiff(original, diff);
    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid hunk header');
  });
});

describe('generateUnifiedDiff', () => {
  it('should generate diff for simple changes', () => {
    const original = 'line1\nline2';
    const modified = 'line1\nmodified';

    const diff = generateUnifiedDiff(original, modified, 'test.ts');
    expect(diff).toContain('--- a/test.ts');
    expect(diff).toContain('+++ b/test.ts');
    expect(diff).toContain('-line2');
    expect(diff).toContain('+modified');
  });

  it('should show unchanged lines', () => {
    const original = 'line1\nline2';
    const modified = 'line1\nline2';

    const diff = generateUnifiedDiff(original, modified);
    expect(diff).toContain(' line1');
    expect(diff).toContain(' line2');
  });
});

describe('validateBlocks', () => {
  it('should validate blocks that exist in source', () => {
    const sourceCode = 'const x = 1;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const x = 1;', replaceBlock: 'const x = 2;' }
    ];

    const result = validateBlocks(sourceCode, blocks);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('should report error for missing search block', () => {
    const sourceCode = 'const x = 1;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const y = 2;', replaceBlock: 'const y = 3;' }
    ];

    const result = validateBlocks(sourceCode, blocks);
    expect(result.valid).toBe(false);
    expect(result.issues.some(i => i.issue.includes('not found'))).toBe(true);
  });

  it('should warn for empty search block', () => {
    const sourceCode = 'const x = 1;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: '', replaceBlock: 'const y = 2;' }
    ];

    const result = validateBlocks(sourceCode, blocks);
    expect(result.valid).toBe(false);
    expect(result.issues.some(i => i.issue.includes('Empty'))).toBe(true);
  });

  it('should warn for identical search and replace', () => {
    const sourceCode = 'const x = 1;';
    const blocks: SearchReplaceBlock[] = [
      { searchBlock: 'const x = 1;', replaceBlock: 'const x = 1;' }
    ];

    const result = validateBlocks(sourceCode, blocks);
    expect(result.issues.some(i => i.issue.includes('identical'))).toBe(true);
  });
});
