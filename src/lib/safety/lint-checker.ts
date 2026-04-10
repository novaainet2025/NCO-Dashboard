/**
import { Check } from 'lucide-react';

 * Lint Checker - Pre-Execution Validation
 * ESLint integration for browser-based linting
 */

export type LintSeverity = 'error' | 'warning' | 'info';

export interface LintError {
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  message: string;
  ruleId: string | null;
  severity: LintSeverity;
  fixable: boolean;
}

export interface LintResult {
  valid: boolean;
  errors: LintError[];
  warnings: LintError[];
  lintTime: number;
  rulesApplied: string[];
}

export interface LintRule {
  id: string;
  severity: LintSeverity;
  message: string;
  check: (code: string, fileName: string) => LintError[];
}

export interface LintOptions {
  rules?: string[];
  severity?: LintSeverity;
  maxLintTime?: number;
}

/**
 * Browser-compatible lint checker
 * Uses simple regex-based rules instead of full ESLint
 */
export class LintChecker {
  private rules: Map<string, LintRule>;

  constructor() {
    this.rules = new Map();
    this.registerDefaultRules();
  }

  /**
   * Lint code with specified options
   */
  lint(code: string, fileName: string = 'temp.ts', options: LintOptions = {}): LintResult {
    const startTime = performance.now();
    const maxTime = options.maxLintTime || 500;

    const errors: LintError[] = [];
    const warnings: LintError[] = [];
    const rulesApplied: string[] = [];

    // Get rules to apply
    const rulesToApply = options.rules
      ? Array.from(this.rules.values()).filter(rule => options.rules!.includes(rule.id))
      : Array.from(this.rules.values());

    for (const rule of rulesToApply) {
      // Check timeout
      if (performance.now() - startTime > maxTime) {
        warnings.push({
          line: 1,
          column: 1,
          message: 'Lint check timeout - some rules may not have been applied',
          ruleId: 'timeout',
          severity: 'warning',
          fixable: false,
        });
        break;
      }

      try {
        const ruleErrors = rule.check(code, fileName);
        rulesApplied.push(rule.id);

        for (const error of ruleErrors) {
          if (error.severity === 'error') {
            errors.push(error);
          } else {
            warnings.push(error);
          }
        }
      } catch (error) {
        // Rule failed, log warning
        warnings.push({
          line: 1,
          column: 1,
          message: `Rule ${rule.id} failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          ruleId: rule.id,
          severity: 'warning',
          fixable: false,
        });
      }
    }

    const lintTime = performance.now() - startTime;

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      lintTime,
      rulesApplied,
    };
  }

  /**
   * Register a custom lint rule
   */
  registerRule(rule: LintRule): void {
    this.rules.set(rule.id, rule);
  }

  /**
   * Get all registered rules
   */
  getRules(): LintRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * Register default lint rules
   */
  private registerDefaultRules(): void {
    // No unused variables
    this.registerRule({
      id: 'no-unused-vars',
      severity: 'warning',
      message: 'Variable declared but never used',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');

        // Find variable declarations
        const varPattern = /(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;
        const functionPattern = /function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];

          // Check variables
          let match;
          while ((match = varPattern.exec(line)) !== null) {
            const varName = match[1];
            const regex = new RegExp(`\\b${varName}\\b`, 'g');
            const matches = code.match(regex);

            // If only one match (the declaration), it's unused
            if (matches && matches.length === 1) {
              errors.push({
                line: i + 1,
                column: match.index + 1,
                message: `'${varName}' is declared but never used`,
                ruleId: 'no-unused-vars',
                severity: 'warning',
                fixable: false,
              });
            }
          }

          // Check functions
          while ((match = functionPattern.exec(line)) !== null) {
            const funcName = match[1];
            const regex = new RegExp(`\\b${funcName}\\b`, 'g');
            const matches = code.match(regex);

            if (matches && matches.length === 1) {
              errors.push({
                line: i + 1,
                column: match.index + 1,
                message: `'${funcName}' is declared but never used`,
                ruleId: 'no-unused-vars',
                severity: 'warning',
                fixable: false,
              });
            }
          }
        }

        return errors;
      },
    });

    // No console statements
    this.registerRule({
      id: 'no-console',
      severity: 'warning',
      message: 'Unexpected console statement',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');
        const pattern = /console\.(log|error|warn|info|debug)/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          let match;

          while ((match = pattern.exec(line)) !== null) {
            errors.push({
              line: i + 1,
              column: match.index + 1,
              message: `Unexpected console.${match[1]}()`,
              ruleId: 'no-console',
              severity: 'warning',
              fixable: true,
            });
          }
        }

        return errors;
      },
    });

    // No debugger
    this.registerRule({
      id: 'no-debugger',
      severity: 'error',
      message: 'Debugger statement should not be used',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');
        const pattern = /\bdebugger\b/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          let match;

          while ((match = pattern.exec(line)) !== null) {
            errors.push({
              line: i + 1,
              column: match.index + 1,
              message: 'Debugger statement should not be used',
              ruleId: 'no-debugger',
              severity: 'error',
              fixable: true,
            });
          }
        }

        return errors;
      },
    });

    // No eval
    this.registerRule({
      id: 'no-eval',
      severity: 'error',
      message: 'eval() is dangerous and should not be used',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');
        const pattern = /\beval\s*\(/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          let match;

          while ((match = pattern.exec(line)) !== null) {
            errors.push({
              line: i + 1,
              column: match.index + 1,
              message: 'eval() is dangerous and should not be used',
              ruleId: 'no-eval',
              severity: 'error',
              fixable: false,
            });
          }
        }

        return errors;
      },
    });

    // No var
    this.registerRule({
      id: 'no-var',
      severity: 'warning',
      message: 'Unexpected var, use let or const instead',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');
        const pattern = /\bvar\s+/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          let match;

          while ((match = pattern.exec(line)) !== null) {
            errors.push({
              line: i + 1,
              column: match.index + 1,
              message: 'Unexpected var, use let or const instead',
              ruleId: 'no-var',
              severity: 'warning',
              fixable: true,
            });
          }
        }

        return errors;
      },
    });

    // Prefer const
    this.registerRule({
      id: 'prefer-const',
      severity: 'info',
      message: 'Variable never reassigned, use const instead',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');

        // Find let declarations
        const letPattern = /let\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          let match;

          while ((match = letPattern.exec(line)) !== null) {
            const varName = match[1];

            // Check if variable is reassigned
            const assignPattern = new RegExp(`\\b${varName}\\s*=(?!=)`, 'g');
            const matches = code.match(assignPattern);

            // If only one match (the declaration), prefer const
            if (matches && matches.length === 1) {
              errors.push({
                line: i + 1,
                column: match.index + 1,
                message: `'${varName}' is never reassigned, use const instead`,
                ruleId: 'prefer-const',
                severity: 'info',
                fixable: true,
              });
            }
          }
        }

        return errors;
      },
    });

    // No multiple empty lines
    this.registerRule({
      id: 'no-multiple-empty-lines',
      severity: 'warning',
      message: 'Multiple empty lines should be avoided',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');

        let emptyCount = 0;
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].trim() === '') {
            emptyCount++;
            if (emptyCount > 2) {
              errors.push({
                line: i + 1,
                column: 1,
                message: 'Multiple empty lines should be avoided',
                ruleId: 'no-multiple-empty-lines',
                severity: 'warning',
                fixable: true,
              });
            }
          } else {
            emptyCount = 0;
          }
        }

        return errors;
      },
    });

    // Eqeqeq - require === and !==
    this.registerRule({
      id: 'eqeqeq',
      severity: 'warning',
      message: 'Use === instead of ==',
      check: (code) => {
        const errors: LintError[] = [];
        const lines = code.split('\n');
        const pattern = /([^=!<>])={2}(?!=)|([^=!])!={1}(?!=)/g;

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          let match;

          while ((match = pattern.exec(line)) !== null) {
            const operator = match[0].trim();
            errors.push({
              line: i + 1,
              column: match.index + 1,
              message: `Use '${operator}=' instead of '${operator}'`,
              ruleId: 'eqeqeq',
              severity: 'warning',
              fixable: true,
            });
          }
        }

        return errors;
      },
    });
  }
}

/**
 * Create a singleton instance
 */
export const lintChecker = new LintChecker();
