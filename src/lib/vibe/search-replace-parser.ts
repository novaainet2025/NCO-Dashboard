/**
 * Search-Replace Block Parser
 *
 * Implements the Aider-style search and replace block format
 * for precise code modifications without line number dependencies.
 *
 * Format:
 * <<<< SEARCH
 * original code block
 * ==== REPLACE
 * new code block
 * >>>>
 *
 * Based on Project Prometheus PRD and multi-AI discussion consensus.
 */

export interface SearchReplaceBlock {
  searchBlock: string;
  replaceBlock: string;
  originalMatch?: {
    startLine: number;
    endLine: number;
    content: string;
  };
}

export interface ParseResult {
  success: boolean;
  blocks: SearchReplaceBlock[];
  errors: ParseError[];
}

export interface ParseError {
  message: string;
  line?: number;
  block?: number;
}

export interface ApplyResult {
  success: boolean;
  newContent: string;
  appliedBlocks: number;
  failedBlocks: FailedBlock[];
  diff: DiffEntry[];
}

export interface FailedBlock {
  block: SearchReplaceBlock;
  reason: string;
}

export interface DiffEntry {
  type: 'unchanged' | 'added' | 'removed';
  content: string;
  lineNumber: number;
}

export interface UnifiedDiffResult {
  success: boolean;
  newContent: string;
  error?: string;
}

// Block delimiters
const SEARCH_START = '<<<<';
const SEARCH_MARKER = 'SEARCH';
const REPLACE_SEPARATOR = '====';
const REPLACE_MARKER = 'REPLACE';
const BLOCK_END = '>>>>';
const GIT_SEARCH_START = '<<<<<<<';
const GIT_REPLACE_SEPARATOR = '=======';
const GIT_BLOCK_END = '>>>>>>>';

const isBlockStart = (line: string) =>
  line.startsWith(SEARCH_START) || line.startsWith(GIT_SEARCH_START);
const isBlockSeparator = (line: string) =>
  line.startsWith(REPLACE_SEPARATOR) || line.startsWith(GIT_REPLACE_SEPARATOR);
const isBlockEnd = (line: string) =>
  line.startsWith(BLOCK_END) || line.startsWith(GIT_BLOCK_END);

/**
 * Parse LLM output to extract search-replace blocks
 */
export function parseSearchReplaceBlocks(input: string): ParseResult {
  const blocks: SearchReplaceBlock[] = [];
  const errors: ParseError[] = [];
  const lines = input.split('\n');

  let currentBlock: Partial<SearchReplaceBlock> = {};
  let inSearchSection = false;
  let inReplaceSection = false;
  let searchLines: string[] = [];
  let replaceLines: string[] = [];
  let blockStartLine = 0;
  let blockCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();

    // Detect start of a new block
    if (isBlockStart(trimmedLine)) {
      if (inSearchSection || inReplaceSection) {
        errors.push({
          message: 'Nested block detected. Previous block was not closed.',
          line: i + 1,
          block: blockCount
        });
      }

      blockCount++;
      blockStartLine = i + 1;
      inSearchSection = true;
      inReplaceSection = false;
      searchLines = [];
      replaceLines = [];
      currentBlock = {};
      continue;
    }

    // Detect separator between search and replace
    if (isBlockSeparator(trimmedLine)) {
      if (!inSearchSection) {
        errors.push({
          message: 'Found separator without opening block.',
          line: i + 1,
          block: blockCount
        });
        continue;
      }

      currentBlock.searchBlock = searchLines.join('\n');
      inSearchSection = false;
      inReplaceSection = true;
      continue;
    }

    // Detect end of block
    if (isBlockEnd(trimmedLine)) {
      if (!inReplaceSection) {
        errors.push({
          message: 'Found closing marker without replace section.',
          line: i + 1,
          block: blockCount
        });
        continue;
      }

      currentBlock.replaceBlock = replaceLines.join('\n');

      // Validate block
      if (currentBlock.searchBlock && currentBlock.replaceBlock !== undefined) {
        blocks.push(currentBlock as SearchReplaceBlock);
      } else {
        errors.push({
          message: 'Incomplete block: missing search or replace content.',
          line: blockStartLine,
          block: blockCount
        });
      }

      inSearchSection = false;
      inReplaceSection = false;
      currentBlock = {};
      continue;
    }

    // Accumulate content
    if (inSearchSection) {
      // Skip the SEARCH marker line
      if (!trimmedLine.toUpperCase().includes(SEARCH_MARKER) || searchLines.length > 0) {
        searchLines.push(line);
      }
    } else if (inReplaceSection) {
      // Skip the REPLACE marker line
      if (!trimmedLine.toUpperCase().includes(REPLACE_MARKER) || replaceLines.length > 0) {
        replaceLines.push(line);
      }
    }
  }

  // Check for unclosed block
  if (inSearchSection || inReplaceSection) {
    errors.push({
      message: 'Unclosed block at end of input.',
      line: blockStartLine,
      block: blockCount
    });
  }

  return {
    success: errors.length === 0 && blocks.length > 0,
    blocks,
    errors
  };
}

export interface CodeFenceMatch {
  code: string;
  language: string | null;
  filePath?: string;
}

const parseFenceInfo = (line: string): { language: string | null; filePath?: string } => {
  const raw = line.trim().replace(/^```/, '');
  if (!raw) return { language: null };

  const parts = raw.split(/\s+/);
  const language = parts[0] ? parts[0].trim() : null;
  let filePath: string | undefined;

  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    const match = part.match(/^(file|filename|path)=(.+)$/i);
    if (match) {
      filePath = match[2];
      break;
    }
  }

  return { language: language || null, filePath };
};

const parseFileHint = (line: string): string | undefined => {
  const trimmed = line.trim();

  // Pattern 1: "file: src/App.jsx" or "path: src/App.jsx"
  const match = trimmed.match(/^(file|path)\s*:\s*(.+)$/i);
  if (match) return match[2].trim();

  // Pattern 2: Markdown heading with backtick path: "### `src/App.jsx`" or "**`src/App.jsx`**"
  const mdMatch = trimmed.match(/^#{1,6}\s+`([^`]+\.\w+)`\s*$/);
  if (mdMatch) return mdMatch[1].trim();

  // Pattern 3: Markdown bold path: "**src/App.jsx**" or "### **src/App.jsx**"
  const boldMatch = trimmed.match(/^(?:#{1,6}\s+)?\*\*`?([^*`]+\.\w+)`?\*\*\s*$/);
  if (boldMatch) return boldMatch[1].trim();

  // Pattern 4: Bare heading with file extension: "### src/App.jsx"
  const bareMatch = trimmed.match(/^#{1,6}\s+((?:src\/|\.\/)?[\w/.-]+\.\w+)\s*$/);
  if (bareMatch) return bareMatch[1].trim();

  return undefined;
};

/**
 * Extract ALL fenced code blocks from input
 * v2.0: Supports multiple files and robust header parsing
 */
export function extractAllFencedCodeBlocks(input: string): CodeFenceMatch[] {
  const results: CodeFenceMatch[] = [];
  const lines = input.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('```')) continue;

    const info = parseFenceInfo(line);
    const fileHint = i > 0 ? parseFileHint(lines[i - 1]) : undefined;
    const codeLines: string[] = [];
    
    let j = i + 1;
    for (; j < lines.length; j++) {
      const nextLine = lines[j];
      if (nextLine.trim().startsWith('```')) {
        break;
      }
      codeLines.push(nextLine);
    }

    if (j < lines.length) {
      const code = codeLines.join('\n').trimEnd();
      results.push({
        code,
        language: info.language,
        filePath: info.filePath || fileHint
      });
      i = j; // Move index to end of block
    }
  }

  return results;
}

/**
 * @deprecated Use extractAllFencedCodeBlocks
 */
export function extractFencedCodeBlock(input: string): CodeFenceMatch | null {
  const all = extractAllFencedCodeBlocks(input);
  return all.length > 0 ? all[0] : null;
}

export function applyUnifiedDiff(original: string, diff: string): UnifiedDiffResult {
  const originalLines = original.split('\n');
  const output: string[] = [];
  let index = 0;
  let inHunk = false;

  const lines = diff.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith('---') || line.startsWith('+++')) {
      continue;
    }

    if (line.startsWith('@@')) {
      const match = line.match(/@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@/);
      if (!match) {
        return { success: false, newContent: original, error: 'Invalid hunk header' };
      }

      const originalStart = Number(match[1]) - 1;
      if (originalStart < index) {
        return { success: false, newContent: original, error: 'Overlapping hunks detected' };
      }

      output.push(...originalLines.slice(index, originalStart));
      index = originalStart;
      inHunk = true;
      continue;
    }

    if (!inHunk) {
      continue;
    }

    if (line.startsWith(' ')) {
      const expected = originalLines[index];
      const actual = line.slice(1);
      if (expected !== actual) {
        return { success: false, newContent: original, error: 'Context mismatch in diff' };
      }
      output.push(actual);
      index += 1;
    } else if (line.startsWith('-')) {
      const expected = originalLines[index];
      const actual = line.slice(1);
      if (expected !== actual) {
        return { success: false, newContent: original, error: 'Delete mismatch in diff' };
      }
      index += 1;
    } else if (line.startsWith('+')) {
      output.push(line.slice(1));
    } else if (line.startsWith('\\')) {
      continue;
    } else if (line.trim() === '') {
      const expected = originalLines[index];
      if (expected !== '') {
        return { success: false, newContent: original, error: 'Blank line mismatch in diff' };
      }
      output.push('');
      index += 1;
    } else {
      return { success: false, newContent: original, error: 'Unknown diff line' };
    }
  }

  output.push(...originalLines.slice(index));
  return { success: true, newContent: output.join('\n') };
}

/**
 * Apply search-replace blocks to source code
 */
export function applySearchReplaceBlocks(
  sourceCode: string,
  blocks: SearchReplaceBlock[],
  options: {
    strictMatch?: boolean;
    ignoreWhitespace?: boolean;
  } = {}
): ApplyResult {
  const { strictMatch = false, ignoreWhitespace = true } = options;

  let modifiedCode = sourceCode;
  const appliedBlocks: number[] = [];
  const failedBlocks: FailedBlock[] = [];
  const allDiffs: DiffEntry[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const searchText = block.searchBlock;
    const replaceText = block.replaceBlock;

    // Normalize for matching if ignoring whitespace
    const normalizedSource = ignoreWhitespace
      ? normalizeWhitespace(modifiedCode)
      : modifiedCode;
    const normalizedSearch = ignoreWhitespace
      ? normalizeWhitespace(searchText)
      : searchText;

    // Find the search block in the source
    const matchInfo = findBestMatch(modifiedCode, searchText, {
      ignoreWhitespace,
      strictMatch
    });

    if (matchInfo.found) {
      // Apply the replacement
      const before = modifiedCode.substring(0, matchInfo.startIndex);
      const after = modifiedCode.substring(matchInfo.endIndex);
      modifiedCode = before + replaceText + after;

      // Store match info
      block.originalMatch = {
        startLine: countLines(before) + 1,
        endLine: countLines(before + matchInfo.matchedText),
        content: matchInfo.matchedText
      };

      appliedBlocks.push(i);

      // Generate diff entries
      const removedLines = matchInfo.matchedText.split('\n');
      const addedLines = replaceText.split('\n');

      removedLines.forEach((line, idx) => {
        allDiffs.push({
          type: 'removed',
          content: line,
          lineNumber: block.originalMatch!.startLine + idx
        });
      });

      addedLines.forEach((line, idx) => {
        allDiffs.push({
          type: 'added',
          content: line,
          lineNumber: block.originalMatch!.startLine + idx
        });
      });

    } else {
      failedBlocks.push({
        block,
        reason: `Could not find matching code block. Search text:\n${truncate(searchText, 100)}`
      });
    }
  }

  return {
    success: failedBlocks.length === 0,
    newContent: modifiedCode,
    appliedBlocks: appliedBlocks.length,
    failedBlocks,
    diff: allDiffs
  };
}

/**
 * Find the best match for a search string in source code
 */
function findBestMatch(
  source: string,
  search: string,
  options: { ignoreWhitespace?: boolean; strictMatch?: boolean }
): {
  found: boolean;
  startIndex: number;
  endIndex: number;
  matchedText: string;
  confidence: number;
} {
  const { ignoreWhitespace = true, strictMatch = false } = options;

  // Try exact match first
  let index = source.indexOf(search);
  if (index !== -1) {
    return {
      found: true,
      startIndex: index,
      endIndex: index + search.length,
      matchedText: search,
      confidence: 1.0
    };
  }

  // If strict matching, stop here
  if (strictMatch) {
    return {
      found: false,
      startIndex: -1,
      endIndex: -1,
      matchedText: '',
      confidence: 0
    };
  }

  // Try normalized whitespace match
  if (ignoreWhitespace) {
    const normalizedSource = normalizeWhitespace(source);
    const normalizedSearch = normalizeWhitespace(search);

    index = normalizedSource.indexOf(normalizedSearch);
    if (index !== -1) {
      // Map back to original positions
      const originalMatch = findOriginalPosition(source, search, index);
      if (originalMatch) {
        return {
          found: true,
          startIndex: originalMatch.start,
          endIndex: originalMatch.end,
          matchedText: source.substring(originalMatch.start, originalMatch.end),
          confidence: 0.9
        };
      }
    }
  }

  // Try fuzzy line-by-line matching
  const fuzzyMatch = fuzzyLineMatch(source, search);
  if (fuzzyMatch.found) {
    return fuzzyMatch;
  }

  return {
    found: false,
    startIndex: -1,
    endIndex: -1,
    matchedText: '',
    confidence: 0
  };
}

/**
 * Fuzzy line-by-line matching for cases where exact match fails
 */
function fuzzyLineMatch(
  source: string,
  search: string
): {
  found: boolean;
  startIndex: number;
  endIndex: number;
  matchedText: string;
  confidence: number;
} {
  const sourceLines = source.split('\n');
  const searchLines = search.split('\n').filter(line => line.trim().length > 0);

  if (searchLines.length === 0) {
    return { found: false, startIndex: -1, endIndex: -1, matchedText: '', confidence: 0 };
  }

  // Find the first line of search in source
  const firstSearchLine = searchLines[0].trim();

  for (let i = 0; i < sourceLines.length; i++) {
    if (sourceLines[i].trim() === firstSearchLine) {
      // Check if subsequent lines match
      let allMatch = true;
      let matchedCount = 0;

      for (let j = 0; j < searchLines.length && i + j < sourceLines.length; j++) {
        if (sourceLines[i + j].trim() !== searchLines[j].trim()) {
          allMatch = false;
          break;
        }
        matchedCount++;
      }

      if (allMatch && matchedCount === searchLines.length) {
        // Calculate positions
        let startIndex = 0;
        for (let k = 0; k < i; k++) {
          startIndex += sourceLines[k].length + 1;
        }

        let endIndex = startIndex;
        for (let k = i; k < i + matchedCount; k++) {
          endIndex += sourceLines[k].length + 1;
        }
        endIndex--; // Remove last newline

        return {
          found: true,
          startIndex,
          endIndex,
          matchedText: sourceLines.slice(i, i + matchedCount).join('\n'),
          confidence: 0.8
        };
      }
    }
  }

  return { found: false, startIndex: -1, endIndex: -1, matchedText: '', confidence: 0 };
}

/**
 * Normalize whitespace for comparison
 */
function normalizeWhitespace(text: string): string {
  return text
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .replace(/\n+/g, '\n');
}

/**
 * Find original position from normalized match
 */
function findOriginalPosition(
  original: string,
  search: string,
  normalizedIndex: number
): { start: number; end: number } | null {
  // This is a simplified implementation
  // In production, would use more sophisticated position mapping

  const searchLines = search.split('\n').filter(l => l.trim());
  if (searchLines.length === 0) return null;

  const firstLine = searchLines[0].trim();
  const originalLines = original.split('\n');

  let charOffset = 0;
  for (let i = 0; i < originalLines.length; i++) {
    if (originalLines[i].trim().includes(firstLine)) {
      // Potential match found
      const start = charOffset;
      let end = start;

      for (let j = 0; j < searchLines.length && i + j < originalLines.length; j++) {
        end += originalLines[i + j].length + 1;
      }

      return { start, end: end - 1 };
    }
    charOffset += originalLines[i].length + 1;
  }

  return null;
}

/**
 * Count lines in text
 */
function countLines(text: string): number {
  return text.split('\n').length;
}

/**
 * Truncate text for display
 */
function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

/**
 * Generate a unified diff string for display
 */
export function generateUnifiedDiff(
  originalContent: string,
  newContent: string,
  filename: string = 'file'
): string {
  const originalLines = originalContent.split('\n');
  const newLines = newContent.split('\n');

  const diffLines: string[] = [
    `--- a/${filename}`,
    `+++ b/${filename}`
  ];

  // Simple line-by-line diff
  const maxLen = Math.max(originalLines.length, newLines.length);

  for (let i = 0; i < maxLen; i++) {
    const originalLine = originalLines[i];
    const newLine = newLines[i];

    if (originalLine === newLine) {
      if (originalLine !== undefined) {
        diffLines.push(` ${originalLine}`);
      }
    } else {
      if (originalLine !== undefined) {
        diffLines.push(`-${originalLine}`);
      }
      if (newLine !== undefined) {
        diffLines.push(`+${newLine}`);
      }
    }
  }

  return diffLines.join('\n');
}

/**
 * Validate search-replace blocks before applying
 */
export function validateBlocks(
  sourceCode: string,
  blocks: SearchReplaceBlock[]
): {
  valid: boolean;
  issues: Array<{
    blockIndex: number;
    issue: string;
    severity: 'error' | 'warning';
  }>;
} {
  const issues: Array<{
    blockIndex: number;
    issue: string;
    severity: 'error' | 'warning';
  }> = [];

  blocks.forEach((block, index) => {
    // Check if search block exists in source
    if (!sourceCode.includes(block.searchBlock)) {
      // Try normalized match
      const normalizedSource = normalizeWhitespace(sourceCode);
      const normalizedSearch = normalizeWhitespace(block.searchBlock);

      if (!normalizedSource.includes(normalizedSearch)) {
        issues.push({
          blockIndex: index,
          issue: 'Search block not found in source code',
          severity: 'error'
        });
      } else {
        issues.push({
          blockIndex: index,
          issue: 'Search block found with whitespace differences',
          severity: 'warning'
        });
      }
    }

    // Check for empty blocks
    if (!block.searchBlock.trim()) {
      issues.push({
        blockIndex: index,
        issue: 'Empty search block',
        severity: 'error'
      });
    }

    // Check for identical search and replace
    if (block.searchBlock === block.replaceBlock) {
      issues.push({
        blockIndex: index,
        issue: 'Search and replace blocks are identical',
        severity: 'warning'
      });
    }
  });

  return {
    valid: issues.filter(i => i.severity === 'error').length === 0,
    issues
  };
}

export default {
  parseSearchReplaceBlocks,
  extractAllFencedCodeBlocks,
  extractFencedCodeBlock,
  applySearchReplaceBlocks,
  applyUnifiedDiff,
  generateUnifiedDiff,
  validateBlocks
};
