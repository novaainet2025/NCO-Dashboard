/**
import { File, Merge, Package, Regex } from 'lucide-react';

 * Error Patterns - Regex patterns for detecting common errors in terminal output
 *
 * This module provides comprehensive pattern matching for:
 * - TypeScript compiler errors (TSxxxx)
 * - ESLint errors and warnings
 * - npm/yarn package manager errors
 * - Build tool errors (Vite, webpack, etc.)
 * - Runtime errors (Node.js, browser)
 * - Git errors
 * - Test framework errors (Jest, Vitest)
 */

export interface ErrorPattern {
  name: string;
  pattern: RegExp;
  severity: 'error' | 'warning' | 'info';
  category: ErrorCategory;
  extractMetadata?: (match: RegExpMatchArray) => Record<string, string>;
}

export type ErrorCategory =
  | 'typescript'
  | 'eslint'
  | 'npm'
  | 'yarn'
  | 'build'
  | 'runtime'
  | 'git'
  | 'test'
  | 'syntax'
  | 'import'
  | 'type'
  | 'other';

/**
 * TypeScript compiler error patterns
 */
export const typescriptPatterns: ErrorPattern[] = [
  {
    name: 'TS Error',
    pattern: /(?:error )?TS(\d+):\s*(.+?)(?:\n|$)/i,
    severity: 'error',
    category: 'typescript',
    extractMetadata: (match) => ({
      errorCode: `TS${match[1]}`,
      message: match[2].trim(),
    }),
  },
  {
    name: 'TS File Error',
    pattern: /(.+?\.tsx?)\((\d+),(\d+)\):\s*error\s*TS(\d+):\s*(.+)/i,
    severity: 'error',
    category: 'typescript',
    extractMetadata: (match) => ({
      file: match[1],
      line: match[2],
      column: match[3],
      errorCode: `TS${match[4]}`,
      message: match[5].trim(),
    }),
  },
  {
    name: 'TSC Build Failed',
    pattern: /Found\s+(\d+)\s+errors?\s+in\s+(\d+)\s+files?/i,
    severity: 'error',
    category: 'typescript',
    extractMetadata: (match) => ({
      errorCount: match[1],
      fileCount: match[2],
    }),
  },
];

/**
 * ESLint error patterns
 */
export const eslintPatterns: ErrorPattern[] = [
  {
    name: 'ESLint Error',
    pattern: /^\s*(.+?):(\d+):(\d+):\s*error\s+(.+?)\s+([a-z-]+\/[a-z-]+)/im,
    severity: 'error',
    category: 'eslint',
    extractMetadata: (match) => ({
      file: match[1].trim(),
      line: match[2],
      column: match[3],
      message: match[4].trim(),
      rule: match[5],
    }),
  },
  {
    name: 'ESLint Warning',
    pattern: /^\s*(.+?):(\d+):(\d+):\s*warning\s+(.+?)\s+([a-z-]+\/[a-z-]+)/im,
    severity: 'warning',
    category: 'eslint',
    extractMetadata: (match) => ({
      file: match[1].trim(),
      line: match[2],
      column: match[3],
      message: match[4].trim(),
      rule: match[5],
    }),
  },
  {
    name: 'ESLint Summary',
    pattern: /✖\s+(\d+)\s+problems?\s+\((\d+)\s+errors?,\s+(\d+)\s+warnings?\)/i,
    severity: 'error',
    category: 'eslint',
    extractMetadata: (match) => ({
      total: match[1],
      errors: match[2],
      warnings: match[3],
    }),
  },
];

/**
 * npm error patterns
 */
export const npmPatterns: ErrorPattern[] = [
  {
    name: 'npm ERR!',
    pattern: /npm ERR!\s+(.+)/i,
    severity: 'error',
    category: 'npm',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
  {
    name: 'npm Module Not Found',
    pattern: /Cannot find module ['"](.+?)['"]/i,
    severity: 'error',
    category: 'npm',
    extractMetadata: (match) => ({
      module: match[1],
    }),
  },
  {
    name: 'npm ENOENT',
    pattern: /npm ERR!\s+code\s+ENOENT/i,
    severity: 'error',
    category: 'npm',
  },
  {
    name: 'npm EACCES',
    pattern: /npm ERR!\s+code\s+EACCES/i,
    severity: 'error',
    category: 'npm',
  },
  {
    name: 'npm Peer Dependency',
    pattern: /npm WARN\s+(.+?)@(.+?)\s+requires a peer of\s+(.+?)@(.+?)/i,
    severity: 'warning',
    category: 'npm',
    extractMetadata: (match) => ({
      package: match[1],
      version: match[2],
      peerPackage: match[3],
      peerVersion: match[4],
    }),
  },
];

/**
 * Yarn error patterns
 */
export const yarnPatterns: ErrorPattern[] = [
  {
    name: 'Yarn Error',
    pattern: /error\s+(.+?):\s+(.+)/i,
    severity: 'error',
    category: 'yarn',
    extractMetadata: (match) => ({
      errorType: match[1],
      message: match[2].trim(),
    }),
  },
  {
    name: 'Yarn Package Not Found',
    pattern: /error\s+Package\s+"(.+?)"\s+not\s+found/i,
    severity: 'error',
    category: 'yarn',
    extractMetadata: (match) => ({
      package: match[1],
    }),
  },
  {
    name: 'Yarn Resolution Error',
    pattern: /error\s+Couldn't find any versions for\s+"(.+?)"/i,
    severity: 'error',
    category: 'yarn',
    extractMetadata: (match) => ({
      package: match[1],
    }),
  },
];

/**
 * Build tool error patterns (Vite, webpack, etc.)
 */
export const buildPatterns: ErrorPattern[] = [
  {
    name: 'Vite Error',
    pattern: /\[vite\]\s+(.+?)\s+error:/i,
    severity: 'error',
    category: 'build',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
  {
    name: 'Vite Transform Error',
    pattern: /Transform\s+failed\s+with\s+\d+\s+errors?:/i,
    severity: 'error',
    category: 'build',
  },
  {
    name: 'Webpack Error',
    pattern: /ERROR in\s+(.+)/i,
    severity: 'error',
    category: 'build',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
  {
    name: 'Build Failed',
    pattern: /Build\s+failed\s+with\s+(\d+)\s+errors?/i,
    severity: 'error',
    category: 'build',
    extractMetadata: (match) => ({
      errorCount: match[1],
    }),
  },
  {
    name: 'Module Parse Failed',
    pattern: /Module parse failed:\s+(.+)/i,
    severity: 'error',
    category: 'build',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
];

/**
 * Runtime error patterns
 */
export const runtimePatterns: ErrorPattern[] = [
  {
    name: 'Uncaught Error',
    pattern: /Uncaught\s+(?:Error|TypeError|ReferenceError|SyntaxError):\s+(.+)/i,
    severity: 'error',
    category: 'runtime',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
  {
    name: 'Node.js Error',
    pattern: /Error:\s+(.+)\n\s+at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/i,
    severity: 'error',
    category: 'runtime',
    extractMetadata: (match) => ({
      message: match[1].trim(),
      function: match[2],
      file: match[3],
      line: match[4],
      column: match[5],
    }),
  },
  {
    name: 'React Error',
    pattern: /Error:\s+(?:Minified\s+React\s+error\s+#(\d+)|React\s+error:\s+(.+))/i,
    severity: 'error',
    category: 'runtime',
    extractMetadata: (match) => ({
      errorCode: match[1] || '',
      message: match[2] || '',
    }),
  },
  {
    name: 'Reference Error',
    pattern: /ReferenceError:\s+(.+?)\s+is\s+not\s+defined/i,
    severity: 'error',
    category: 'runtime',
    extractMetadata: (match) => ({
      variable: match[1],
    }),
  },
];

/**
 * Git error patterns
 */
export const gitPatterns: ErrorPattern[] = [
  {
    name: 'Git Error',
    pattern: /fatal:\s+(.+)/i,
    severity: 'error',
    category: 'git',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
  {
    name: 'Git Merge Conflict',
    pattern: /CONFLICT\s+\((.+)\):\s+Merge\s+conflict\s+in\s+(.+)/i,
    severity: 'error',
    category: 'git',
    extractMetadata: (match) => ({
      conflictType: match[1],
      file: match[2],
    }),
  },
  {
    name: 'Git Authentication Failed',
    pattern: /fatal:\s+Authentication\s+failed/i,
    severity: 'error',
    category: 'git',
  },
];

/**
 * Test framework error patterns
 */
export const testPatterns: ErrorPattern[] = [
  {
    name: 'Jest Test Failed',
    pattern: /FAIL\s+(.+\.test\.[jt]sx?)/i,
    severity: 'error',
    category: 'test',
    extractMetadata: (match) => ({
      file: match[1],
    }),
  },
  {
    name: 'Vitest Test Failed',
    pattern: /❌\s+(.+?)\s+>\s+(.+)/i,
    severity: 'error',
    category: 'test',
    extractMetadata: (match) => ({
      suite: match[1],
      test: match[2],
    }),
  },
  {
    name: 'Test Summary',
    pattern: /Tests:\s+(\d+)\s+failed,\s+(\d+)\s+passed,\s+(\d+)\s+total/i,
    severity: 'error',
    category: 'test',
    extractMetadata: (match) => ({
      failed: match[1],
      passed: match[2],
      total: match[3],
    }),
  },
  {
    name: 'Assertion Error',
    pattern: /AssertionError:\s+(.+)/i,
    severity: 'error',
    category: 'test',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
];

/**
 * Syntax error patterns
 */
export const syntaxPatterns: ErrorPattern[] = [
  {
    name: 'Syntax Error',
    pattern: /SyntaxError:\s+(.+)/i,
    severity: 'error',
    category: 'syntax',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
  {
    name: 'Unexpected Token',
    pattern: /Unexpected\s+token\s+['"]?(.+?)['"]?/i,
    severity: 'error',
    category: 'syntax',
    extractMetadata: (match) => ({
      token: match[1],
    }),
  },
  {
    name: 'Parse Error',
    pattern: /Parse\s+error:\s+(.+)/i,
    severity: 'error',
    category: 'syntax',
    extractMetadata: (match) => ({
      message: match[1].trim(),
    }),
  },
];

/**
 * Import/Module error patterns
 */
export const importPatterns: ErrorPattern[] = [
  {
    name: 'Module Not Found',
    pattern: /Module\s+not\s+found:\s+(?:Error:\s+)?Can(?:'t|not)\s+resolve\s+['"](.+?)['"]/i,
    severity: 'error',
    category: 'import',
    extractMetadata: (match) => ({
      module: match[1],
    }),
  },
  {
    name: 'Import Error',
    pattern: /Failed\s+to\s+resolve\s+import\s+['"](.+?)['"]/i,
    severity: 'error',
    category: 'import',
    extractMetadata: (match) => ({
      module: match[1],
    }),
  },
  {
    name: 'Export Not Found',
    pattern: /export\s+['"](.+?)['"](?:\s+\(imported\s+as\s+['"](.+?)['"])?\)\s+was\s+not\s+found/i,
    severity: 'error',
    category: 'import',
    extractMetadata: (match) => ({
      exportName: match[1],
      importedAs: match[2] || match[1],
    }),
  },
];

/**
 * Combined pattern list for efficient matching
 */
export const allPatterns: ErrorPattern[] = [
  ...typescriptPatterns,
  ...eslintPatterns,
  ...npmPatterns,
  ...yarnPatterns,
  ...buildPatterns,
  ...runtimePatterns,
  ...gitPatterns,
  ...testPatterns,
  ...syntaxPatterns,
  ...importPatterns,
];

/**
 * Get patterns by category
 */
export function getPatternsByCategory(category: ErrorCategory): ErrorPattern[] {
  return allPatterns.filter((p) => p.category === category);
}

/**
 * Get patterns by severity
 */
export function getPatternsBySeverity(
  severity: 'error' | 'warning' | 'info'
): ErrorPattern[] {
  return allPatterns.filter((p) => p.severity === severity);
}

/**
 * File path extraction pattern
 * Matches common file path formats in error messages
 */
export const filePathPattern = /(?:at\s+)?(?:\.\/|\/)?([a-zA-Z]:)?([^\s:]+(?:\.tsx?|\.jsx?|\.mjs|\.cjs|\.json|\.css|\.scss|\.less))(?::(\d+)(?::(\d+))?)?/i;

/**
 * Stack trace pattern
 * Matches JavaScript/TypeScript stack traces
 */
export const stackTracePattern = /^\s*at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?$/gm;

/**
 * Error code pattern (e.g., TSxxxx, ESxxxx)
 */
export const errorCodePattern = /\b([A-Z]{2,4}\d{4,5})\b/;

/**
 * ANSI color code pattern for cleaning terminal output
 */
// eslint-disable-next-line no-control-regex
export const ansiPattern = /\x1b\[[0-9;]*m/g;

/**
 * Utility: Clean ANSI codes from text
 */
export function cleanAnsiCodes(text: string): string {
  return text.replace(ansiPattern, '');
}

/**
 * Utility: Extract file path and location from text
 */
export function extractFileLocation(text: string): {
  file: string;
  line?: number;
  column?: number;
} | null {
  const match = filePathPattern.exec(text);
  if (!match) return null;

  return {
    file: (match[1] || '') + match[2],
    line: match[3] ? parseInt(match[3], 10) : undefined,
    column: match[4] ? parseInt(match[4], 10) : undefined,
  };
}

/**
 * Utility: Extract all stack trace entries
 */
export function extractStackTrace(text: string): Array<{
  function?: string;
  file: string;
  line: number;
  column: number;
}> {
  const matches = Array.from(text.matchAll(stackTracePattern));
  return matches.map((match) => ({
    function: match[1],
    file: match[2],
    line: parseInt(match[3], 10),
    column: parseInt(match[4], 10),
  }));
}
