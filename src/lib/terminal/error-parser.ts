/**
import { Combine, File, Filter, Group, Import } from 'lucide-react';

 * Error Parser - Parse and extract structured error information from terminal output
 *
 * This module provides:
 * - Error detection and extraction from terminal streams
 * - Structured error object creation
 * - Error categorization and severity classification
 * - File location and stack trace extraction
 * - Multi-line error message handling
 */

import {
  allPatterns,
  cleanAnsiCodes,
  extractFileLocation,
  extractStackTrace,
  errorCodePattern,
  type ErrorPattern,
  type ErrorCategory,
} from './error-patterns';

/**
 * Structured error object
 */
export interface ParsedError {
  id: string;
  timestamp: number;
  raw: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  category: ErrorCategory;
  errorCode?: string;
  file?: string;
  line?: number;
  column?: number;
  stackTrace?: Array<{
    function?: string;
    file: string;
    line: number;
    column: number;
  }>;
  metadata?: Record<string, string>;
  patternName?: string;
  suggestions?: string[];
}

/**
 * Parser configuration
 */
export interface ErrorParserConfig {
  /**
   * Maximum lines to look ahead for multi-line errors
   */
  maxLookAhead?: number;

  /**
   * Whether to extract stack traces
   */
  extractStackTraces?: boolean;

  /**
   * Custom patterns to include
   */
  customPatterns?: ErrorPattern[];

  /**
   * Categories to include (undefined = all)
   */
  includeCategories?: ErrorCategory[];

  /**
   * Minimum severity level to report
   */
  minSeverity?: 'info' | 'warning' | 'error';
}

const DEFAULT_CONFIG: Required<ErrorParserConfig> = {
  maxLookAhead: 10,
  extractStackTraces: true,
  customPatterns: [],
  includeCategories: [],
  minSeverity: 'info',
};

/**
 * Error Parser class
 */
export class ErrorParser {
  private config: Required<ErrorParserConfig>;
  private patterns: ErrorPattern[];
  private errorCount = 0;

  constructor(config: ErrorParserConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    // Combine default and custom patterns
    this.patterns = [...allPatterns, ...this.config.customPatterns];

    // Filter by category if specified
    if (this.config.includeCategories.length > 0) {
      this.patterns = this.patterns.filter((p) =>
        this.config.includeCategories.includes(p.category)
      );
    }

    // Filter by severity
    const severityOrder = { info: 0, warning: 1, error: 2 };
    const minSeverityLevel = severityOrder[this.config.minSeverity];
    this.patterns = this.patterns.filter(
      (p) => severityOrder[p.severity] >= minSeverityLevel
    );
  }

  /**
   * Parse a single line of terminal output
   */
  parseLine(line: string): ParsedError | null {
    const cleanLine = cleanAnsiCodes(line);

    // Try each pattern
    for (const pattern of this.patterns) {
      const match = cleanLine.match(pattern.pattern);
      if (match) {
        return this.createError(cleanLine, pattern, match);
      }
    }

    return null;
  }

  /**
   * Parse multiple lines of terminal output
   */
  parseLines(lines: string[]): ParsedError[] {
    const errors: ParsedError[] = [];
    let i = 0;

    while (i < lines.length) {
      const error = this.parseLine(lines[i]);

      if (error) {
        // Look ahead for additional context (multi-line errors)
        const contextLines = lines.slice(i + 1, i + 1 + this.config.maxLookAhead);
        const enrichedError = this.enrichError(error, contextLines);
        errors.push(enrichedError);
      }

      i++;
    }

    return errors;
  }

  /**
   * Parse a block of terminal output
   */
  parseOutput(output: string): ParsedError[] {
    const lines = output.split('\n');
    return this.parseLines(lines);
  }

  /**
   * Stream parser for real-time error detection
   */
  *parseStream(outputStream: string): Generator<ParsedError> {
    const lines = outputStream.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const error = this.parseLine(lines[i]);

      if (error) {
        // Look ahead for context
        const contextLines = lines.slice(i + 1, i + 1 + this.config.maxLookAhead);
        const enrichedError = this.enrichError(error, contextLines);
        yield enrichedError;
      }
    }
  }

  /**
   * Create a structured error object from a pattern match
   */
  private createError(
    raw: string,
    pattern: ErrorPattern,
    match: RegExpMatchArray
  ): ParsedError {
    this.errorCount++;

    // Extract metadata from pattern
    const metadata = pattern.extractMetadata?.(match) || {};

    // Try to extract file location
    const location = extractFileLocation(raw);

    // Try to extract error code
    const errorCodeMatch = raw.match(errorCodePattern);
    const errorCode = errorCodeMatch?.[1] || metadata.errorCode;

    // Extract message
    const message = metadata.message || match[0] || raw;

    const error: ParsedError = {
      id: this.generateErrorId(),
      timestamp: Date.now(),
      raw: raw.trim(),
      message: message.trim(),
      severity: pattern.severity,
      category: pattern.category,
      patternName: pattern.name,
      metadata,
    };

    // Add optional fields
    if (errorCode) error.errorCode = errorCode;
    if (location) {
      error.file = location.file;
      error.line = location.line;
      error.column = location.column;
    }

    // Override location with metadata if available
    if (metadata.file) error.file = metadata.file;
    if (metadata.line) error.line = parseInt(metadata.line, 10);
    if (metadata.column) error.column = parseInt(metadata.column, 10);

    return error;
  }

  /**
   * Enrich error with additional context
   */
  private enrichError(error: ParsedError, contextLines: string[]): ParsedError {
    const enriched = { ...error };

    // Extract stack trace if enabled
    if (this.config.extractStackTraces) {
      const contextText = contextLines.join('\n');
      const stackTrace = extractStackTrace(error.raw + '\n' + contextText);

      if (stackTrace.length > 0) {
        enriched.stackTrace = stackTrace;

        // Use first stack frame for file location if not already set
        if (!enriched.file && stackTrace[0]) {
          enriched.file = stackTrace[0].file;
          enriched.line = stackTrace[0].line;
          enriched.column = stackTrace[0].column;
        }
      }
    }

    // Add suggestions based on error type
    enriched.suggestions = this.generateSuggestions(enriched);

    return enriched;
  }

  /**
   * Generate suggestions for fixing errors
   */
  private generateSuggestions(error: ParsedError): string[] {
    const suggestions: string[] = [];

    // TypeScript errors
    if (error.category === 'typescript') {
      if (error.errorCode === 'TS2304') {
        suggestions.push('Check if the name is spelled correctly');
        suggestions.push('Ensure the module is installed');
        suggestions.push('Add necessary import statement');
      } else if (error.errorCode === 'TS2345') {
        suggestions.push('Check the type of the argument');
        suggestions.push('Review function signature');
      } else if (error.errorCode?.startsWith('TS2')) {
        suggestions.push('Review TypeScript documentation');
        suggestions.push('Check type definitions');
      }
    }

    // Import errors
    if (error.category === 'import') {
      suggestions.push('Run npm install or yarn install');
      suggestions.push('Check if the module path is correct');
      suggestions.push('Verify the module is listed in package.json');
    }

    // npm errors
    if (error.category === 'npm') {
      if (error.raw.includes('ENOENT')) {
        suggestions.push('Check if package.json exists');
        suggestions.push('Verify file paths are correct');
      } else if (error.raw.includes('EACCES')) {
        suggestions.push('Check file permissions');
        suggestions.push('Try running with sudo (not recommended)');
        suggestions.push('Fix npm permissions: npm config set prefix ~/.npm-global');
      }
    }

    // Build errors
    if (error.category === 'build') {
      suggestions.push('Clear build cache and rebuild');
      suggestions.push('Check for syntax errors');
      suggestions.push('Review build configuration');
    }

    // Git errors
    if (error.category === 'git') {
      if (error.raw.includes('CONFLICT')) {
        suggestions.push('Resolve merge conflicts manually');
        suggestions.push('Use git status to see conflicted files');
      }
    }

    return suggestions;
  }

  /**
   * Generate unique error ID
   */
  private generateErrorId(): string {
    return `err_${Date.now()}_${this.errorCount}`;
  }

  /**
   * Get parser statistics
   */
  getStats() {
    return {
      totalErrorsParsed: this.errorCount,
      patternsLoaded: this.patterns.length,
      categoriesEnabled: this.config.includeCategories.length || 'all',
    };
  }

  /**
   * Reset parser state
   */
  reset() {
    this.errorCount = 0;
  }
}

/**
 * Quick parse function for simple use cases
 */
export function parseErrors(
  output: string,
  config?: ErrorParserConfig
): ParsedError[] {
  const parser = new ErrorParser(config);
  return parser.parseOutput(output);
}

/**
 * Parse a single error line
 */
export function parseErrorLine(line: string): ParsedError | null {
  const parser = new ErrorParser();
  return parser.parseLine(line);
}

/**
 * Group errors by category
 */
export function groupErrorsByCategory(
  errors: ParsedError[]
): Record<ErrorCategory, ParsedError[]> {
  const grouped: Partial<Record<ErrorCategory, ParsedError[]>> = {};

  for (const error of errors) {
    if (!grouped[error.category]) {
      grouped[error.category] = [];
    }
    grouped[error.category]!.push(error);
  }

  return grouped as Record<ErrorCategory, ParsedError[]>;
}

/**
 * Group errors by file
 */
export function groupErrorsByFile(
  errors: ParsedError[]
): Record<string, ParsedError[]> {
  const grouped: Record<string, ParsedError[]> = {};

  for (const error of errors) {
    if (error.file) {
      if (!grouped[error.file]) {
        grouped[error.file] = [];
      }
      grouped[error.file].push(error);
    }
  }

  return grouped;
}

/**
 * Filter errors by severity
 */
export function filterErrorsBySeverity(
  errors: ParsedError[],
  severity: 'error' | 'warning' | 'info'
): ParsedError[] {
  return errors.filter((e) => e.severity === severity);
}

/**
 * Get error summary statistics
 */
export function getErrorSummary(errors: ParsedError[]): {
  total: number;
  byCategory: Record<ErrorCategory, number>;
  bySeverity: Record<'error' | 'warning' | 'info', number>;
  filesAffected: number;
} {
  const byCategory: Partial<Record<ErrorCategory, number>> = {};
  const bySeverity = { error: 0, warning: 0, info: 0 };
  const files = new Set<string>();

  for (const error of errors) {
    // Count by category
    byCategory[error.category] = (byCategory[error.category] || 0) + 1;

    // Count by severity
    bySeverity[error.severity]++;

    // Track affected files
    if (error.file) {
      files.add(error.file);
    }
  }

  return {
    total: errors.length,
    byCategory: byCategory as Record<ErrorCategory, number>,
    bySeverity,
    filesAffected: files.size,
  };
}
