/**
import { Check } from 'lucide-react';

 * Syntax Validator - Pre-Execution Validation
 * Parses code and detects syntax errors using TypeScript compiler API
 */

import * as ts from 'typescript';

export interface SyntaxError {
  line: number;
  column: number;
  length: number;
  message: string;
  code: number;
  severity: 'error' | 'warning';
  category: 'syntax' | 'semantic';
}

export interface SyntaxValidationResult {
  valid: boolean;
  errors: SyntaxError[];
  parseTime: number;
  fileType: 'typescript' | 'javascript' | 'json';
}

export class SyntaxValidator {
  private compilerOptions: ts.CompilerOptions;

  constructor() {
    this.compilerOptions = {
      target: ts.ScriptTarget.Latest,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.React,
      strict: false, // Syntax-only, no strict type checking here
      noEmit: true,
      skipLibCheck: true,
      allowJs: true,
    };
  }

  /**
   * Validate TypeScript/JavaScript syntax
   */
  validateTypeScript(code: string, fileName: string = 'temp.ts'): SyntaxValidationResult {
    const startTime = performance.now();

    try {
      // Create source file
      const sourceFile = ts.createSourceFile(
        fileName,
        code,
        ts.ScriptTarget.Latest,
        true,
        this.getScriptKind(fileName)
      );

      const errors: SyntaxError[] = [];

      // Check for syntax errors
      const syntacticDiagnostics = this.getSyntacticDiagnostics(sourceFile);

      syntacticDiagnostics.forEach(diagnostic => {
        if (diagnostic.file && diagnostic.start !== undefined) {
          const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);

          errors.push({
            line: line + 1, // 1-based
            column: character + 1, // 1-based
            length: diagnostic.length || 0,
            message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
            code: diagnostic.code,
            severity: diagnostic.category === ts.DiagnosticCategory.Error ? 'error' : 'warning',
            category: 'syntax',
          });
        }
      });

      const parseTime = performance.now() - startTime;

      return {
        valid: errors.length === 0,
        errors,
        parseTime,
        fileType: fileName.endsWith('.ts') || fileName.endsWith('.tsx') ? 'typescript' : 'javascript',
      };
    } catch (error) {
      const parseTime = performance.now() - startTime;

      return {
        valid: false,
        errors: [{
          line: 1,
          column: 1,
          length: 0,
          message: error instanceof Error ? error.message : 'Unknown syntax error',
          code: -1,
          severity: 'error',
          category: 'syntax',
        }],
        parseTime,
        fileType: fileName.endsWith('.ts') || fileName.endsWith('.tsx') ? 'typescript' : 'javascript',
      };
    }
  }

  /**
   * Validate JSON syntax
   */
  validateJSON(code: string): SyntaxValidationResult {
    const startTime = performance.now();

    try {
      JSON.parse(code);

      const parseTime = performance.now() - startTime;

      return {
        valid: true,
        errors: [],
        parseTime,
        fileType: 'json',
      };
    } catch (error) {
      const parseTime = performance.now() - startTime;

      // Extract line/column from JSON parse error
      const match = error instanceof Error
        ? error.message.match(/position (\d+)/)
        : null;

      const position = match ? parseInt(match[1], 10) : 0;
      const { line, column } = this.getLineAndColumn(code, position);

      return {
        valid: false,
        errors: [{
          line,
          column,
          length: 1,
          message: error instanceof Error ? error.message : 'Invalid JSON',
          code: -1,
          severity: 'error',
          category: 'syntax',
        }],
        parseTime,
        fileType: 'json',
      };
    }
  }

  /**
   * Validate code based on file extension
   */
  validate(code: string, fileName: string): SyntaxValidationResult {
    if (fileName.endsWith('.json')) {
      return this.validateJSON(code);
    }

    return this.validateTypeScript(code, fileName);
  }

  /**
   * Get syntactic diagnostics from source file
   */
  private getSyntacticDiagnostics(sourceFile: ts.SourceFile): ts.Diagnostic[] {
    return [
      ...(sourceFile as any).parseDiagnostics,
      // Add binding diagnostics for things like duplicate declarations
      ...this.getBindingDiagnostics(sourceFile),
    ];
  }

  /**
   * Get binding diagnostics (simple semantic checks)
   */
  private getBindingDiagnostics(sourceFile: ts.SourceFile): ts.Diagnostic[] {
    try {
      // Create a minimal program for binding diagnostics
      const compilerHost = ts.createCompilerHost(this.compilerOptions);
      const originalGetSourceFile = compilerHost.getSourceFile;

      compilerHost.getSourceFile = (fileName, languageVersion) => {
        if (fileName === sourceFile.fileName) {
          return sourceFile;
        }
        return originalGetSourceFile.call(compilerHost, fileName, languageVersion);
      };

      const program = ts.createProgram([sourceFile.fileName], this.compilerOptions, compilerHost);

      return program.getSemanticDiagnostics(sourceFile).filter(diagnostic => {
        // Only include binding-related errors (duplicate declarations, etc.)
        return diagnostic.code >= 2300 && diagnostic.code < 2500;
      });
    } catch {
      return [];
    }
  }

  /**
   * Get script kind from file name
   */
  private getScriptKind(fileName: string): ts.ScriptKind {
    if (fileName.endsWith('.tsx')) return ts.ScriptKind.TSX;
    if (fileName.endsWith('.jsx')) return ts.ScriptKind.JSX;
    if (fileName.endsWith('.ts')) return ts.ScriptKind.TS;
    if (fileName.endsWith('.js')) return ts.ScriptKind.JS;
    return ts.ScriptKind.Unknown;
  }

  /**
   * Convert position to line and column
   */
  private getLineAndColumn(code: string, position: number): { line: number; column: number } {
    const lines = code.substring(0, position).split('\n');
    return {
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  /**
   * Check if code has common syntax patterns that might cause issues
   */
  detectCommonIssues(code: string): SyntaxError[] {
    const issues: SyntaxError[] = [];

    // Check for unmatched brackets
    const bracketPairs = [
      { open: '{', close: '}', name: 'curly brace' },
      { open: '[', close: ']', name: 'square bracket' },
      { open: '(', close: ')', name: 'parenthesis' },
    ];

    for (const pair of bracketPairs) {
      const openCount = (code.match(new RegExp('\\' + pair.open, 'g')) || []).length;
      const closeCount = (code.match(new RegExp('\\' + pair.close, 'g')) || []).length;

      if (openCount !== closeCount) {
        issues.push({
          line: 1,
          column: 1,
          length: 0,
          message: `Unmatched ${pair.name}: ${openCount} opening, ${closeCount} closing`,
          code: -1,
          severity: 'warning',
          category: 'syntax',
        });
      }
    }

    // Check for unclosed strings
    const stringMatches = code.match(/(['"`])/g) || [];
    const singleQuotes = stringMatches.filter(q => q === "'").length;
    const doubleQuotes = stringMatches.filter(q => q === '"').length;
    const backticks = stringMatches.filter(q => q === '`').length;

    if (singleQuotes % 2 !== 0) {
      issues.push({
        line: 1,
        column: 1,
        length: 0,
        message: 'Unclosed single-quoted string',
        code: -1,
        severity: 'warning',
        category: 'syntax',
      });
    }

    if (doubleQuotes % 2 !== 0) {
      issues.push({
        line: 1,
        column: 1,
        length: 0,
        message: 'Unclosed double-quoted string',
        code: -1,
        severity: 'warning',
        category: 'syntax',
      });
    }

    if (backticks % 2 !== 0) {
      issues.push({
        line: 1,
        column: 1,
        length: 0,
        message: 'Unclosed template literal',
        code: -1,
        severity: 'warning',
        category: 'syntax',
      });
    }

    return issues;
  }
}

/**
 * Create a singleton instance
 */
export const syntaxValidator = new SyntaxValidator();
