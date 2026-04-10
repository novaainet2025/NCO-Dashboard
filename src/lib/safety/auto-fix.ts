/**
import { Check } from 'lucide-react';

 * Auto Fix - Pre-Execution Validation
 * Apply automatic fixes for common issues
 */

import type { LintError } from './lint-checker';
import type { SyntaxError } from './syntax-validator';

export interface Fix {
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  newText: string;
  description: string;
}

export interface AutoFixResult {
  code: string;
  fixes: Fix[];
  fixCount: number;
  success: boolean;
  error?: string;
}

export interface AutoFixOptions {
  format?: boolean;
  fixLint?: boolean;
  fixSimpleTypes?: boolean;
  preview?: boolean;
}

/**
 * Auto-fix service for code issues
 */
export class AutoFixer {
  /**
   * Apply all possible auto-fixes
   */
  autoFix(code: string, errors: LintError[], options: AutoFixOptions = {}): AutoFixResult {
    try {
      let fixedCode = code;
      const appliedFixes: Fix[] = [];

      // Sort errors by line/column in reverse order to maintain positions
      const sortedErrors = [...errors].sort((a, b) => {
        if (b.line !== a.line) return b.line - a.line;
        return b.column - a.column;
      });

      // Apply lint fixes
      if (options.fixLint !== false) {
        for (const error of sortedErrors) {
          if (!error.fixable) continue;

          const fix = this.getLintFix(fixedCode, error);
          if (fix) {
            fixedCode = this.applyFix(fixedCode, fix);
            appliedFixes.push(fix);
          }
        }
      }

      // Apply formatting
      if (options.format) {
        const formatted = this.formatCode(fixedCode);
        if (formatted !== fixedCode) {
          appliedFixes.push({
            line: 1,
            column: 1,
            endLine: fixedCode.split('\n').length,
            endColumn: 1,
            newText: formatted,
            description: 'Format code with Prettier-like formatting',
          });
          fixedCode = formatted;
        }
      }

      return {
        code: options.preview ? code : fixedCode,
        fixes: appliedFixes,
        fixCount: appliedFixes.length,
        success: true,
      };
    } catch (error) {
      return {
        code,
        fixes: [],
        fixCount: 0,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Format code with Prettier-like rules
   */
  formatCode(code: string): string {
    let formatted = code;

    // Remove multiple empty lines
    formatted = formatted.replace(/\n\s*\n\s*\n/g, '\n\n');

    // Add semicolons at end of statements (simple heuristic)
    formatted = this.addMissingSemicolons(formatted);

    // Normalize indentation
    formatted = this.normalizeIndentation(formatted);

    // Add spaces around operators
    formatted = this.addSpacesAroundOperators(formatted);

    // Remove trailing whitespace
    formatted = formatted.split('\n').map(line => line.trimEnd()).join('\n');

    // Ensure single newline at end of file
    formatted = formatted.trimEnd() + '\n';

    return formatted;
  }

  /**
   * Get fix for a specific lint error
   */
  private getLintFix(code: string, error: LintError): Fix | null {
    const lines = code.split('\n');
    const line = lines[error.line - 1];

    if (!line) return null;

    switch (error.ruleId) {
      case 'no-console':
        return this.fixNoConsole(error, line);

      case 'no-debugger':
        return this.fixNoDebugger(error, line);

      case 'no-var':
        return this.fixNoVar(error, line);

      case 'prefer-const':
        return this.fixPreferConst(error, line);

      case 'eqeqeq':
        return this.fixEqeqeq(error, line);

      case 'no-multiple-empty-lines':
        return {
          line: error.line,
          column: 1,
          endLine: error.line,
          endColumn: line.length + 1,
          newText: '',
          description: 'Remove empty line',
        };

      default:
        return null;
    }
  }

  /**
   * Fix no-console errors
   */
  private fixNoConsole(error: LintError, line: string): Fix {
    return {
      line: error.line,
      column: 1,
      endLine: error.line,
      endColumn: line.length + 1,
      newText: '',
      description: 'Remove console statement',
    };
  }

  /**
   * Fix no-debugger errors
   */
  private fixNoDebugger(error: LintError, line: string): Fix {
    return {
      line: error.line,
      column: 1,
      endLine: error.line,
      endColumn: line.length + 1,
      newText: '',
      description: 'Remove debugger statement',
    };
  }

  /**
   * Fix no-var errors
   */
  private fixNoVar(error: LintError, line: string): Fix {
    const fixed = line.replace(/\bvar\b/, 'let');
    return {
      line: error.line,
      column: 1,
      endLine: error.line,
      endColumn: line.length + 1,
      newText: fixed,
      description: 'Replace var with let',
    };
  }

  /**
   * Fix prefer-const errors
   */
  private fixPreferConst(error: LintError, line: string): Fix {
    const fixed = line.replace(/\blet\b/, 'const');
    return {
      line: error.line,
      column: 1,
      endLine: error.line,
      endColumn: line.length + 1,
      newText: fixed,
      description: 'Replace let with const',
    };
  }

  /**
   * Fix eqeqeq errors
   */
  private fixEqeqeq(error: LintError, line: string): Fix {
    let fixed = line.replace(/([^=!<>])==(?!=)/g, '$1===');
    fixed = fixed.replace(/([^=!])!=(?!=)/g, '$1!==');
    return {
      line: error.line,
      column: 1,
      endLine: error.line,
      endColumn: line.length + 1,
      newText: fixed,
      description: 'Use strict equality',
    };
  }

  /**
   * Apply a single fix to code
   */
  private applyFix(code: string, fix: Fix): string {
    const lines = code.split('\n');

    if (fix.line === fix.endLine) {
      // Single line fix
      const line = lines[fix.line - 1];
      const before = line.substring(0, fix.column - 1);
      const after = line.substring(fix.endColumn - 1);
      lines[fix.line - 1] = before + fix.newText + after;
    } else {
      // Multi-line fix
      const firstLine = lines[fix.line - 1];
      const lastLine = lines[fix.endLine - 1];

      const before = firstLine.substring(0, fix.column - 1);
      const after = lastLine.substring(fix.endColumn - 1);

      // Remove lines in between
      lines.splice(fix.line - 1, fix.endLine - fix.line + 1, before + fix.newText + after);
    }

    return lines.join('\n');
  }

  /**
   * Add missing semicolons
   */
  private addMissingSemicolons(code: string): string {
    const lines = code.split('\n');

    return lines.map(line => {
      const trimmed = line.trim();

      // Skip empty lines, comments, and lines that already have semicolons
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.endsWith(';')) {
        return line;
      }

      // Skip lines that shouldn't have semicolons
      if (
        trimmed.endsWith('{') ||
        trimmed.endsWith('}') ||
        trimmed.endsWith(',') ||
        trimmed.startsWith('if') ||
        trimmed.startsWith('else') ||
        trimmed.startsWith('for') ||
        trimmed.startsWith('while') ||
        trimmed.startsWith('function') ||
        trimmed.startsWith('class') ||
        trimmed.startsWith('export') ||
        trimmed.startsWith('import')
      ) {
        return line;
      }

      // Add semicolon
      return line + ';';
    }).join('\n');
  }

  /**
   * Normalize indentation to 2 spaces
   */
  private normalizeIndentation(code: string): string {
    const lines = code.split('\n');
    let indentLevel = 0;

    return lines.map(line => {
      const trimmed = line.trim();

      // Decrease indent for closing brackets
      if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
        indentLevel = Math.max(0, indentLevel - 1);
      }

      // Apply indentation
      const indented = '  '.repeat(indentLevel) + trimmed;

      // Increase indent for opening brackets
      if (trimmed.endsWith('{') || trimmed.endsWith('[') || trimmed.endsWith('(')) {
        indentLevel++;
      }

      return indented;
    }).join('\n');
  }

  /**
   * Add spaces around operators
   */
  private addSpacesAroundOperators(code: string): string {
    let formatted = code;

    // Add spaces around binary operators
    const operators = ['\\+', '-', '\\*', '/', '%', '=', '<', '>', '&', '\\|', '\\^'];

    for (const op of operators) {
      // Don't add spaces if already present
      formatted = formatted.replace(
        new RegExp(`([^\\s${op}])${op}([^\\s${op}=])`, 'g'),
        `$1 ${op.replace(/\\/g, '')} $2`
      );
    }

    return formatted;
  }

  /**
   * Preview fixes without applying
   */
  previewFixes(code: string, errors: LintError[]): Fix[] {
    const result = this.autoFix(code, errors, { preview: true });
    return result.fixes;
  }

  /**
   * Check if an error is auto-fixable
   */
  isFixable(error: LintError): boolean {
    const fixableRules = [
      'no-console',
      'no-debugger',
      'no-var',
      'prefer-const',
      'eqeqeq',
      'no-multiple-empty-lines',
    ];

    return error.fixable && fixableRules.includes(error.ruleId || '');
  }

  /**
   * Get fix description for an error
   */
  getFixDescription(error: LintError): string {
    switch (error.ruleId) {
      case 'no-console':
        return 'Remove console statement';
      case 'no-debugger':
        return 'Remove debugger statement';
      case 'no-var':
        return 'Replace var with let';
      case 'prefer-const':
        return 'Replace let with const';
      case 'eqeqeq':
        return 'Use strict equality (=== or !==)';
      case 'no-multiple-empty-lines':
        return 'Remove extra empty lines';
      default:
        return 'Apply fix';
    }
  }
}

/**
 * Create a singleton instance
 */
export const autoFixer = new AutoFixer();
