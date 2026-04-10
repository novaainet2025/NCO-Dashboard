/**
import { Check } from 'lucide-react';

 * Type Checker - Pre-Execution Validation
 * Run TypeScript type checking using compiler API
 */

import * as ts from 'typescript';

export interface TypeError {
  line: number;
  column: number;
  length: number;
  message: string;
  code: number;
  severity: 'error' | 'warning' | 'info';
  category: 'type' | 'semantic';
  fileName?: string;
}

export interface TypeCheckResult {
  valid: boolean;
  errors: TypeError[];
  warnings: TypeError[];
  checkTime: number;
  partialCheck: boolean;
}

export interface TypeCheckOptions {
  strict?: boolean;
  skipLibCheck?: boolean;
  noImplicitAny?: boolean;
  strictNullChecks?: boolean;
  allowMissingDependencies?: boolean;
  maxCheckTime?: number; // Max time in ms
}

export class TypeChecker {
  private defaultOptions: ts.CompilerOptions;

  constructor() {
    this.defaultOptions = {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.React,
      lib: ['lib.es2020.d.ts', 'lib.dom.d.ts'],
      strict: false,
      noEmit: true,
      skipLibCheck: true,
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      moduleResolution: ts.ModuleResolutionKind.NodeJs,
    };
  }

  /**
   * Type check a single file
   */
  checkFile(
    code: string,
    fileName: string = 'temp.ts',
    options: TypeCheckOptions = {}
  ): TypeCheckResult {
    const startTime = performance.now();
    const maxTime = options.maxCheckTime || 500; // Default 500ms max

    try {
      const compilerOptions = this.buildCompilerOptions(options);

      // Create virtual file system
      const files = new Map<string, string>();
      files.set(fileName, code);

      // Create compiler host
      const host = this.createCompilerHost(files, compilerOptions);

      // Create program
      const program = ts.createProgram([fileName], compilerOptions, host);

      // Check if we exceeded time budget
      if (performance.now() - startTime > maxTime) {
        return this.createPartialResult(startTime, 'Type check timeout');
      }

      // Get diagnostics
      const sourceFile = program.getSourceFile(fileName);
      if (!sourceFile) {
        return this.createErrorResult(startTime, 'Failed to create source file');
      }

      const allDiagnostics = [
        ...program.getSyntacticDiagnostics(sourceFile),
        ...program.getSemanticDiagnostics(sourceFile),
      ];

      const errors: TypeError[] = [];
      const warnings: TypeError[] = [];

      for (const diagnostic of allDiagnostics) {
        // Skip if we exceeded time budget
        if (performance.now() - startTime > maxTime) {
          return this.createPartialResult(startTime, 'Type check timeout during diagnostics', errors, warnings);
        }

        const typeError = this.diagnosticToTypeError(diagnostic, fileName);
        if (typeError) {
          if (typeError.severity === 'error') {
            errors.push(typeError);
          } else {
            warnings.push(typeError);
          }
        }
      }

      const checkTime = performance.now() - startTime;

      return {
        valid: errors.length === 0,
        errors,
        warnings,
        checkTime,
        partialCheck: false,
      };
    } catch (error) {
      const checkTime = performance.now() - startTime;

      return {
        valid: false,
        errors: [{
          line: 1,
          column: 1,
          length: 0,
          message: error instanceof Error ? error.message : 'Unknown type check error',
          code: -1,
          severity: 'error',
          category: 'type',
        }],
        warnings: [],
        checkTime,
        partialCheck: false,
      };
    }
  }

  /**
   * Type check multiple files
   */
  checkFiles(
    files: Map<string, string>,
    options: TypeCheckOptions = {}
  ): TypeCheckResult {
    const startTime = performance.now();
    const maxTime = options.maxCheckTime || 500;

    try {
      const compilerOptions = this.buildCompilerOptions(options);
      const host = this.createCompilerHost(files, compilerOptions);

      const fileNames = Array.from(files.keys());
      const program = ts.createProgram(fileNames, compilerOptions, host);

      if (performance.now() - startTime > maxTime) {
        return this.createPartialResult(startTime, 'Type check timeout');
      }

      const errors: TypeError[] = [];
      const warnings: TypeError[] = [];

      for (const fileName of fileNames) {
        if (performance.now() - startTime > maxTime) {
          return this.createPartialResult(startTime, 'Type check timeout', errors, warnings);
        }

        const sourceFile = program.getSourceFile(fileName);
        if (!sourceFile) continue;

        const diagnostics = [
          ...program.getSyntacticDiagnostics(sourceFile),
          ...program.getSemanticDiagnostics(sourceFile),
        ];

        for (const diagnostic of diagnostics) {
          const typeError = this.diagnosticToTypeError(diagnostic, fileName);
          if (typeError) {
            if (typeError.severity === 'error') {
              errors.push(typeError);
            } else {
              warnings.push(typeError);
            }
          }
        }
      }

      const checkTime = performance.now() - startTime;

      return {
        valid: errors.length === 0,
        errors,
        warnings,
        checkTime,
        partialCheck: false,
      };
    } catch (error) {
      const checkTime = performance.now() - startTime;

      return {
        valid: false,
        errors: [{
          line: 1,
          column: 1,
          length: 0,
          message: error instanceof Error ? error.message : 'Unknown type check error',
          code: -1,
          severity: 'error',
          category: 'type',
        }],
        warnings: [],
        checkTime,
        partialCheck: false,
      };
    }
  }

  /**
   * Quick type check (most common errors only)
   */
  quickCheck(code: string, fileName: string = 'temp.ts'): TypeCheckResult {
    return this.checkFile(code, fileName, {
      strict: false,
      skipLibCheck: true,
      allowMissingDependencies: true,
      maxCheckTime: 200, // Very fast check
    });
  }

  /**
   * Build compiler options from type check options
   */
  private buildCompilerOptions(options: TypeCheckOptions): ts.CompilerOptions {
    return {
      ...this.defaultOptions,
      strict: options.strict ?? false,
      skipLibCheck: options.skipLibCheck ?? true,
      noImplicitAny: options.noImplicitAny ?? false,
      strictNullChecks: options.strictNullChecks ?? false,
    };
  }

  /**
   * Create a virtual compiler host
   */
  private createCompilerHost(
    files: Map<string, string>,
    options: ts.CompilerOptions
  ): ts.CompilerHost {
    const host = ts.createCompilerHost(options);

    // Override getSourceFile to use our virtual files
    const originalGetSourceFile = host.getSourceFile;
    host.getSourceFile = (fileName, languageVersion) => {
      if (files.has(fileName)) {
        const code = files.get(fileName)!;
        return ts.createSourceFile(fileName, code, languageVersion);
      }
      // Fallback to default behavior for library files
      return originalGetSourceFile.call(host, fileName, languageVersion);
    };

    // Override fileExists
    host.fileExists = (fileName) => {
      return files.has(fileName) || ts.sys.fileExists(fileName);
    };

    // Override readFile
    host.readFile = (fileName) => {
      return files.get(fileName) || ts.sys.readFile(fileName);
    };

    return host;
  }

  /**
   * Convert TypeScript diagnostic to TypeError
   */
  private diagnosticToTypeError(diagnostic: ts.Diagnostic, fileName: string): TypeError | null {
    if (!diagnostic.file || diagnostic.start === undefined) {
      return null;
    }

    const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);

    const severity = this.getSeverity(diagnostic.category);
    const category = this.getCategory(diagnostic.code);

    return {
      line: line + 1,
      column: character + 1,
      length: diagnostic.length || 0,
      message: ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
      code: diagnostic.code,
      severity,
      category,
      fileName,
    };
  }

  /**
   * Get severity from diagnostic category
   */
  private getSeverity(category: ts.DiagnosticCategory): 'error' | 'warning' | 'info' {
    switch (category) {
      case ts.DiagnosticCategory.Error:
        return 'error';
      case ts.DiagnosticCategory.Warning:
        return 'warning';
      case ts.DiagnosticCategory.Suggestion:
      case ts.DiagnosticCategory.Message:
        return 'info';
      default:
        return 'error';
    }
  }

  /**
   * Get category from diagnostic code
   */
  private getCategory(code: number): 'type' | 'semantic' {
    // Type-related errors are typically 23xx, 24xx, 25xx
    if (code >= 2300 && code < 2600) {
      return 'type';
    }
    return 'semantic';
  }

  /**
   * Create partial result when timeout occurs
   */
  private createPartialResult(
    startTime: number,
    message: string,
    errors: TypeError[] = [],
    warnings: TypeError[] = []
  ): TypeCheckResult {
    return {
      valid: false,
      errors: [
        ...errors,
        {
          line: 1,
          column: 1,
          length: 0,
          message,
          code: -1,
          severity: 'warning',
          category: 'type',
        },
      ],
      warnings,
      checkTime: performance.now() - startTime,
      partialCheck: true,
    };
  }

  /**
   * Create error result
   */
  private createErrorResult(startTime: number, message: string): TypeCheckResult {
    return {
      valid: false,
      errors: [{
        line: 1,
        column: 1,
        length: 0,
        message,
        code: -1,
        severity: 'error',
        category: 'type',
      }],
      warnings: [],
      checkTime: performance.now() - startTime,
      partialCheck: false,
    };
  }
}

/**
 * Create a singleton instance
 */
export const typeChecker = new TypeChecker();
