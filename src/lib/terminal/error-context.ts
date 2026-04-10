/**
import { Check, Code, Edit, Filter, Merge, Type } from 'lucide-react';

 * Error Context - Extract and provide context for errors
 *
 * This module provides:
 * - Code snippet extraction around error locations
 * - Similar error detection in history
 * - Documentation and resource suggestions
 * - Error context enrichment
 */

import type { ParsedError } from './error-parser';

/**
 * Error context with code snippet and related information
 */
export interface ErrorContext {
  error: ParsedError;
  codeSnippet?: CodeSnippet;
  similarErrors?: ParsedError[];
  documentation?: DocumentationLink[];
  fixSuggestions?: FixSuggestion[];
  relatedFiles?: string[];
}

/**
 * Code snippet around error location
 */
export interface CodeSnippet {
  file: string;
  language: string;
  startLine: number;
  endLine: number;
  lines: Array<{
    number: number;
    content: string;
    isErrorLine: boolean;
  }>;
  errorLine: number;
  errorColumn?: number;
}

/**
 * Documentation link for error resolution
 */
export interface DocumentationLink {
  title: string;
  url: string;
  description?: string;
  source: 'official' | 'stackoverflow' | 'github' | 'mdn' | 'other';
}

/**
 * Fix suggestion with code examples
 */
export interface FixSuggestion {
  description: string;
  code?: string;
  confidence: 'high' | 'medium' | 'low';
  autoFixable: boolean;
}

/**
 * Error history entry
 */
export interface ErrorHistoryEntry {
  error: ParsedError;
  timestamp: number;
  resolved: boolean;
  resolution?: string;
}

/**
 * Context extraction configuration
 */
export interface ErrorContextConfig {
  /**
   * Number of lines before error to include
   */
  linesBefore?: number;

  /**
   * Number of lines after error to include
   */
  linesAfter?: number;

  /**
   * Whether to search for similar errors
   */
  findSimilar?: boolean;

  /**
   * Maximum similar errors to return
   */
  maxSimilar?: number;

  /**
   * Whether to fetch documentation links
   */
  fetchDocumentation?: boolean;

  /**
   * Whether to generate fix suggestions
   */
  generateFixes?: boolean;
}

const DEFAULT_CONFIG: Required<ErrorContextConfig> = {
  linesBefore: 3,
  linesAfter: 3,
  findSimilar: true,
  maxSimilar: 5,
  fetchDocumentation: true,
  generateFixes: true,
};

/**
 * Error Context Manager
 */
export class ErrorContextManager {
  private config: Required<ErrorContextConfig>;
  private errorHistory: ErrorHistoryEntry[] = [];
  private fileCache: Map<string, string[]> = new Map();

  constructor(config: ErrorContextConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Get full context for an error
   */
  async getErrorContext(error: ParsedError): Promise<ErrorContext> {
    const context: ErrorContext = {
      error,
    };

    // Extract code snippet if file location is available
    if (error.file && error.line !== undefined) {
      context.codeSnippet = await this.extractCodeSnippet(
        error.file,
        error.line,
        error.column
      );
    }

    // Find similar errors in history
    if (this.config.findSimilar) {
      context.similarErrors = this.findSimilarErrors(error);
    }

    // Get documentation links
    if (this.config.fetchDocumentation) {
      context.documentation = this.getDocumentationLinks(error);
    }

    // Generate fix suggestions
    if (this.config.generateFixes) {
      context.fixSuggestions = this.generateFixSuggestions(error);
    }

    // Find related files
    context.relatedFiles = this.findRelatedFiles(error);

    // Add to history
    this.addToHistory(error);

    return context;
  }

  /**
   * Extract code snippet around error location
   */
  async extractCodeSnippet(
    file: string,
    line: number,
    column?: number
  ): Promise<CodeSnippet | undefined> {
    try {
      // Get file content (from cache or read)
      const lines = await this.getFileLines(file);
      if (!lines) return undefined;

      // Calculate snippet range
      const startLine = Math.max(1, line - this.config.linesBefore);
      const endLine = Math.min(lines.length, line + this.config.linesAfter);

      // Extract snippet lines
      const snippetLines: CodeSnippet['lines'] = [];
      for (let i = startLine; i <= endLine; i++) {
        const lineContent = lines[i - 1] || '';
        snippetLines.push({
          number: i,
          content: lineContent,
          isErrorLine: i === line,
        });
      }

      // Detect language from file extension
      const language = this.detectLanguage(file);

      return {
        file,
        language,
        startLine,
        endLine,
        lines: snippetLines,
        errorLine: line,
        errorColumn: column,
      };
    } catch (error) {
      // [REMOVED] console.error('Failed to extract code snippet:', error);
      return undefined;
    }
  }

  /**
   * Find similar errors in history
   */
  findSimilarErrors(error: ParsedError): ParsedError[] {
    const similar: Array<{ error: ParsedError; similarity: number }> = [];

    for (const entry of this.errorHistory) {
      const similarity = this.calculateSimilarity(error, entry.error);
      if (similarity > 0.5) {
        // Threshold for similarity
        similar.push({ error: entry.error, similarity });
      }
    }

    // Sort by similarity and return top matches
    return similar
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, this.config.maxSimilar)
      .map((s) => s.error);
  }

  /**
   * Calculate similarity between two errors
   */
  private calculateSimilarity(error1: ParsedError, error2: ParsedError): number {
    let score = 0;
    let factors = 0;

    // Same error code = high similarity
    if (error1.errorCode && error1.errorCode === error2.errorCode) {
      score += 0.5;
      factors++;
    }

    // Same category
    if (error1.category === error2.category) {
      score += 0.2;
      factors++;
    }

    // Same file
    if (error1.file && error1.file === error2.file) {
      score += 0.2;
      factors++;
    }

    // Similar message (simple text comparison)
    if (error1.message && error2.message) {
      const similarity = this.stringSimilarity(error1.message, error2.message);
      score += similarity * 0.3;
      factors++;
    }

    return factors > 0 ? score / factors : 0;
  }

  /**
   * Simple string similarity (Jaccard similarity on words)
   */
  private stringSimilarity(str1: string, str2: string): number {
    const words1 = new Set(str1.toLowerCase().split(/\s+/));
    const words2 = new Set(str2.toLowerCase().split(/\s+/));

    const words1Array = Array.from(words1);
    const words2Array = Array.from(words2);

    const intersection = new Set(words1Array.filter((w) => words2.has(w)));
    const union = new Set([...words1Array, ...words2Array]);

    return union.size > 0 ? intersection.size / union.size : 0;
  }

  /**
   * Get documentation links for an error
   */
  getDocumentationLinks(error: ParsedError): DocumentationLink[] {
    const links: DocumentationLink[] = [];

    // TypeScript errors
    if (error.category === 'typescript' && error.errorCode) {
      links.push({
        title: `TypeScript Error ${error.errorCode}`,
        url: `https://typescript.tv/errors/#${error.errorCode}`,
        description: 'Official TypeScript error reference',
        source: 'official',
      });
      links.push({
        title: `Search for ${error.errorCode}`,
        url: `https://stackoverflow.com/search?q=${error.errorCode}`,
        description: 'Stack Overflow discussions',
        source: 'stackoverflow',
      });
    }

    // ESLint errors
    if (error.category === 'eslint' && error.metadata?.rule) {
      const [plugin, rule] = error.metadata.rule.split('/');
      links.push({
        title: `ESLint Rule: ${error.metadata.rule}`,
        url: `https://eslint.org/docs/rules/${rule}`,
        description: 'Official ESLint rule documentation',
        source: 'official',
      });
    }

    // npm errors
    if (error.category === 'npm') {
      links.push({
        title: 'npm Error Codes',
        url: 'https://docs.npmjs.com/cli/v9/using-npm/errors',
        description: 'Official npm error documentation',
        source: 'official',
      });
    }

    // React errors
    if (error.message.toLowerCase().includes('react')) {
      links.push({
        title: 'React Documentation',
        url: 'https://react.dev',
        description: 'Official React documentation',
        source: 'official',
      });
    }

    // Vite errors
    if (error.category === 'build' && error.raw.includes('vite')) {
      links.push({
        title: 'Vite Troubleshooting',
        url: 'https://vitejs.dev/guide/troubleshooting.html',
        description: 'Vite troubleshooting guide',
        source: 'official',
      });
    }

    return links;
  }

  /**
   * Generate fix suggestions for an error
   */
  generateFixSuggestions(error: ParsedError): FixSuggestion[] {
    const suggestions: FixSuggestion[] = [];

    // TypeScript: Cannot find name
    if (error.errorCode === 'TS2304' && error.metadata?.message) {
      const match = error.metadata.message.match(/Cannot find name ['"](.+?)['"]/);
      if (match) {
        const name = match[1];
        suggestions.push({
          description: `Import ${name} from the appropriate module`,
          code: `import { ${name} } from 'module-name';`,
          confidence: 'medium',
          autoFixable: false,
        });
      }
    }

    // TypeScript: Type errors
    if (error.errorCode === 'TS2345') {
      suggestions.push({
        description: 'Check the type of the argument matches the parameter type',
        confidence: 'high',
        autoFixable: false,
      });
    }

    // Module not found
    if (error.category === 'import' && error.metadata?.module) {
      const moduleName = error.metadata.module;
      suggestions.push({
        description: `Install the missing module`,
        code: `npm install ${moduleName}`,
        confidence: 'high',
        autoFixable: false,
      });
    }

    // ESLint: no-unused-vars
    if (error.metadata?.rule === 'no-unused-vars') {
      suggestions.push({
        description: 'Remove the unused variable or prefix with underscore',
        code: `// Remove or rename to: _variableName`,
        confidence: 'high',
        autoFixable: true,
      });
    }

    // Merge conflicts
    if (error.category === 'git' && error.raw.includes('CONFLICT')) {
      suggestions.push({
        description: 'Resolve the merge conflict manually',
        code: `# Edit the file and choose the correct version\n# Then mark as resolved:\ngit add ${error.file || '<file>'}`,
        confidence: 'high',
        autoFixable: false,
      });
    }

    return suggestions;
  }

  /**
   * Find related files based on error context
   */
  findRelatedFiles(error: ParsedError): string[] {
    const related: string[] = [];

    // If there's a file, it's the primary related file
    if (error.file) {
      related.push(error.file);

      // Add related files based on imports (would need file system access)
      // For now, suggest common related files based on patterns
      const dir = error.file.substring(0, error.file.lastIndexOf('/'));
      const baseName = error.file.substring(
        error.file.lastIndexOf('/') + 1,
        error.file.lastIndexOf('.')
      );

      // Suggest test file
      related.push(`${dir}/${baseName}.test.ts`);
      related.push(`${dir}/${baseName}.spec.ts`);

      // Suggest type definition
      related.push(`${dir}/${baseName}.d.ts`);
    }

    // For import errors, suggest package.json
    if (error.category === 'import' || error.category === 'npm') {
      related.push('package.json');
    }

    // For TypeScript errors, suggest tsconfig.json
    if (error.category === 'typescript') {
      related.push('tsconfig.json');
    }

    return related;
  }

  /**
   * Get file lines (with caching)
   */
  private async getFileLines(file: string): Promise<string[] | null> {
    // Check cache
    if (this.fileCache.has(file)) {
      return this.fileCache.get(file)!;
    }

    // In a real implementation, this would read from the file system
    // For now, return null to indicate file reading is not available
    // This should be integrated with the file system API
    return null;
  }

  /**
   * Detect language from file extension
   */
  private detectLanguage(file: string): string {
    const ext = file.substring(file.lastIndexOf('.') + 1);
    const languageMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      json: 'json',
      css: 'css',
      scss: 'scss',
      less: 'less',
      html: 'html',
      md: 'markdown',
      py: 'python',
      go: 'go',
      rs: 'rust',
      java: 'java',
    };
    return languageMap[ext] || 'text';
  }

  /**
   * Add error to history
   */
  private addToHistory(error: ParsedError): void {
    this.errorHistory.push({
      error,
      timestamp: Date.now(),
      resolved: false,
    });

    // Keep history size manageable (last 100 errors)
    if (this.errorHistory.length > 100) {
      this.errorHistory.shift();
    }
  }

  /**
   * Mark error as resolved
   */
  markAsResolved(errorId: string, resolution?: string): void {
    const entry = this.errorHistory.find((e) => e.error.id === errorId);
    if (entry) {
      entry.resolved = true;
      entry.resolution = resolution;
    }
  }

  /**
   * Get error history
   */
  getHistory(options?: {
    includeResolved?: boolean;
    category?: string;
    since?: number;
  }): ErrorHistoryEntry[] {
    let history = this.errorHistory;

    // Filter by resolved status
    if (options?.includeResolved === false) {
      history = history.filter((e) => !e.resolved);
    }

    // Filter by category
    if (options?.category) {
      history = history.filter((e) => e.error.category === options.category);
    }

    // Filter by time
    if (options?.since !== undefined) {
      const sinceTime = options.since;
      history = history.filter((e) => e.timestamp >= sinceTime);
    }

    return history;
  }

  /**
   * Clear error history
   */
  clearHistory(): void {
    this.errorHistory = [];
  }

  /**
   * Clear file cache
   */
  clearCache(): void {
    this.fileCache.clear();
  }

  /**
   * Set file content in cache (for testing or integration)
   */
  setFileContent(file: string, content: string): void {
    this.fileCache.set(file, content.split('\n'));
  }

  /**
   * Get statistics about error context
   */
  getStats() {
    const totalErrors = this.errorHistory.length;
    const resolvedErrors = this.errorHistory.filter((e) => e.resolved).length;
    const categories = new Set(this.errorHistory.map((e) => e.error.category));

    return {
      totalErrors,
      resolvedErrors,
      unresolvedErrors: totalErrors - resolvedErrors,
      categoriesEncountered: Array.from(categories),
      cacheSize: this.fileCache.size,
    };
  }
}

/**
 * Quick context extraction for a single error
 */
export async function getErrorContext(
  error: ParsedError,
  config?: ErrorContextConfig
): Promise<ErrorContext> {
  const manager = new ErrorContextManager(config);
  return manager.getErrorContext(error);
}

/**
 * Extract code snippet helper
 */
export async function extractCodeSnippet(
  file: string,
  line: number,
  column?: number,
  config?: ErrorContextConfig
): Promise<CodeSnippet | undefined> {
  const manager = new ErrorContextManager(config);
  return manager.extractCodeSnippet(file, line, column);
}
