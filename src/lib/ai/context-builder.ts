/**
import { Code, File, List } from 'lucide-react';

 * Context Builder - Build optimized context for AI requests
 *
 * Responsibilities:
 * - Include file content, selection, cursor position
 * - Include related files (imports, dependencies)
 * - Include project structure information
 * - Optimize context size for token limits
 * - Smart truncation and prioritization
 */

export interface Position {
  line: number;
  column: number;
}

export interface Range {
  start: Position;
  end: Position;
}

export interface CodeContext {
  // Primary file
  filePath: string;
  content: string;
  language?: string;

  // Selection/cursor
  selection?: Range;
  cursorPosition?: Position;

  // Related files
  relatedFiles?: RelatedFile[];

  // Project structure
  projectStructure?: ProjectStructure;

  // Metadata
  metadata?: {
    totalTokens: number;
    truncated: boolean;
    priorityLevel: 'minimal' | 'standard' | 'comprehensive';
  };
}

export interface RelatedFile {
  path: string;
  content: string;
  relationship: 'import' | 'dependency' | 'sibling' | 'parent';
  relevance: number; // 0-1 score
  language?: string;
}

export interface ProjectStructure {
  name?: string;
  type?: 'typescript' | 'javascript' | 'python' | 'rust' | 'go' | 'java' | 'other';
  packageInfo?: PackageInfo;
  directories?: DirectoryNode[];
  configFiles?: string[];
}

export interface PackageInfo {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export interface DirectoryNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: DirectoryNode[];
}

export interface ContextBuildOptions {
  filePath: string;
  content: string;
  selection?: Range;
  cursorPosition?: Position;

  // Context options
  includeRelatedFiles?: boolean;
  includeProjectStructure?: boolean;
  maxTokens?: number;
  priorityLevel?: 'minimal' | 'standard' | 'comprehensive';

  // File system access (optional)
  readFile?: (path: string) => Promise<string | null>;
  listFiles?: (directory: string) => Promise<string[]>;
}

const DEFAULT_MAX_TOKENS = 8000;
const CHARS_PER_TOKEN = 4; // Approximate

export class ContextBuilder {
  /**
   * Build optimized context for AI request
   */
  async build(options: ContextBuildOptions): Promise<CodeContext> {
    const {
      filePath,
      content,
      selection,
      cursorPosition,
      includeRelatedFiles = true,
      includeProjectStructure = true,
      maxTokens = DEFAULT_MAX_TOKENS,
      priorityLevel = 'standard',
    } = options;

    const language = this.detectLanguage(filePath);
    let tokenCount = this.estimateTokens(content);

    const context: CodeContext = {
      filePath,
      content,
      language,
      selection,
      cursorPosition,
    };

    // Add related files if requested and tokens allow
    if (includeRelatedFiles && options.readFile && tokenCount < maxTokens * 0.6) {
      const relatedFiles = await this.findRelatedFiles(
        filePath,
        content,
        options.readFile,
        maxTokens - tokenCount
      );
      if (relatedFiles.length > 0) {
        context.relatedFiles = relatedFiles;
        tokenCount += relatedFiles.reduce((sum, f) => sum + this.estimateTokens(f.content), 0);
      }
    }

    // Add project structure if requested and tokens allow
    if (includeProjectStructure && options.listFiles && tokenCount < maxTokens * 0.8) {
      const structure = await this.buildProjectStructure(
        filePath,
        options.readFile,
        options.listFiles
      );
      if (structure) {
        context.projectStructure = structure;
        tokenCount += this.estimateTokens(JSON.stringify(structure));
      }
    }

    // Optimize context if over token limit
    if (tokenCount > maxTokens) {
      this.optimizeContext(context, maxTokens, priorityLevel);
      tokenCount = maxTokens;
    }

    // Add metadata
    context.metadata = {
      totalTokens: tokenCount,
      truncated: tokenCount >= maxTokens,
      priorityLevel,
    };

    return context;
  }

  /**
   * Find related files based on imports and dependencies
   */
  private async findRelatedFiles(
    filePath: string,
    content: string,
    readFile: (path: string) => Promise<string | null>,
    maxTokens: number
  ): Promise<RelatedFile[]> {
    const imports = this.extractImports(content, filePath);
    const relatedFiles: RelatedFile[] = [];
    let tokenCount = 0;

    // Sort by relevance (direct imports first)
    const sortedImports = imports.sort((a, b) => b.relevance - a.relevance);

    for (const importPath of sortedImports) {
      if (tokenCount >= maxTokens) break;

      try {
        const resolvedPath = this.resolveImportPath(importPath.path, filePath);
        const fileContent = await readFile(resolvedPath);

        if (fileContent) {
          const tokens = this.estimateTokens(fileContent);
          if (tokenCount + tokens <= maxTokens) {
            relatedFiles.push({
              path: resolvedPath,
              content: fileContent,
              relationship: importPath.relationship,
              relevance: importPath.relevance,
              language: this.detectLanguage(resolvedPath),
            });
            tokenCount += tokens;
          }
        }
      } catch (error) {
        // Skip files that can't be read
        // [REMOVED] console.warn(`Failed to read related file: ${importPath.path}`, error);
      }
    }

    return relatedFiles;
  }

  /**
   * Extract import statements from code
   */
  private extractImports(
    content: string,
    filePath: string
  ): Array<{ path: string; relationship: RelatedFile['relationship']; relevance: number }> {
    const imports: Array<{ path: string; relationship: RelatedFile['relationship']; relevance: number }> = [];
    const language = this.detectLanguage(filePath);

    // TypeScript/JavaScript imports
    if (language === 'typescript' || language === 'javascript') {
      // ES6 imports
      const importRegex = /import\s+(?:[\w{}\s,*]+\s+from\s+)?['"]([^'"]+)['"]/g;
      let match;
      while ((match = importRegex.exec(content)) !== null) {
        imports.push({
          path: match[1],
          relationship: 'import',
          relevance: match[1].startsWith('.') ? 0.9 : 0.5, // Local files higher relevance
        });
      }

      // require() statements
      const requireRegex = /require\(['"]([^'"]+)['"]\)/g;
      while ((match = requireRegex.exec(content)) !== null) {
        imports.push({
          path: match[1],
          relationship: 'dependency',
          relevance: match[1].startsWith('.') ? 0.8 : 0.4,
        });
      }
    }

    // Python imports
    if (language === 'python') {
      const importRegex = /^(?:from\s+([\w.]+)\s+)?import\s+([\w,\s*]+)/gm;
      let match;
      while ((match = importRegex.exec(content)) !== null) {
        const module = match[1] || match[2].split(',')[0].trim();
        imports.push({
          path: module.replace(/\./g, '/') + '.py',
          relationship: 'import',
          relevance: module.startsWith('.') ? 0.9 : 0.5,
        });
      }
    }

    return imports;
  }

  /**
   * Resolve import path relative to current file
   */
  private resolveImportPath(importPath: string, currentFile: string): string {
    // Handle relative imports
    if (importPath.startsWith('.')) {
      const currentDir = currentFile.split('/').slice(0, -1).join('/');
      const parts = importPath.split('/');
      const resolvedParts = currentDir.split('/');

      for (const part of parts) {
        if (part === '..') {
          resolvedParts.pop();
        } else if (part !== '.') {
          resolvedParts.push(part);
        }
      }

      const resolved = resolvedParts.join('/');

      // Add file extensions if missing
      if (!resolved.match(/\.(ts|tsx|js|jsx|py|rs|go)$/)) {
        // Try common extensions
        const extensions = ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js'];
        for (const ext of extensions) {
          // Would need to check if file exists, but we'll just return the first try
          return resolved + ext;
        }
      }

      return resolved;
    }

    // Handle absolute/package imports
    return importPath;
  }

  /**
   * Build project structure
   */
  private async buildProjectStructure(
    filePath: string,
    readFile?: (path: string) => Promise<string | null>,
    listFiles?: (directory: string) => Promise<string[]>
  ): Promise<ProjectStructure | null> {
    if (!readFile || !listFiles) return null;

    const projectRoot = this.findProjectRoot(filePath);
    const structure: ProjectStructure = {
      type: this.detectProjectType(filePath),
    };

    // Try to read package.json
    try {
      const packageJson = await readFile(`${projectRoot}/package.json`);
      if (packageJson) {
        const pkg = JSON.parse(packageJson);
        structure.packageInfo = {
          name: pkg.name,
          version: pkg.version,
          dependencies: pkg.dependencies,
          devDependencies: pkg.devDependencies,
        };
        structure.name = pkg.name;
      }
    } catch (error) {
      // package.json doesn't exist or invalid
    }

    // List important config files
    const configFiles = [
      'tsconfig.json',
      'package.json',
      'vite.config.ts',
      'webpack.config.js',
      '.eslintrc',
      'tailwind.config.js',
    ];

    structure.configFiles = [];
    for (const config of configFiles) {
      const content = await readFile(`${projectRoot}/${config}`);
      if (content) {
        structure.configFiles.push(config);
      }
    }

    return structure;
  }

  /**
   * Find project root directory
   */
  private findProjectRoot(filePath: string): string {
    const parts = filePath.split('/');
    // Look for common root indicators
    for (let i = parts.length - 1; i >= 0; i--) {
      const partial = parts.slice(0, i + 1).join('/');
      // In a real implementation, we'd check for package.json, .git, etc.
      // For now, go up until we find 'src' or stop at root
      if (parts[i] === 'src' || parts[i] === 'lib') {
        return parts.slice(0, i).join('/');
      }
    }
    return parts.slice(0, -2).join('/'); // Default: 2 levels up
  }

  /**
   * Detect programming language from file path
   */
  private detectLanguage(filePath: string): string {
    const ext = filePath.split('.').pop()?.toLowerCase();
    const languageMap: Record<string, string> = {
      'ts': 'typescript',
      'tsx': 'typescript',
      'js': 'javascript',
      'jsx': 'javascript',
      'py': 'python',
      'rs': 'rust',
      'go': 'go',
      'java': 'java',
      'cpp': 'cpp',
      'c': 'c',
      'rb': 'ruby',
      'php': 'php',
      'cs': 'csharp',
      'swift': 'swift',
      'kt': 'kotlin',
    };
    return languageMap[ext || ''] || 'plaintext';
  }

  /**
   * Detect project type
   */
  private detectProjectType(filePath: string): ProjectStructure['type'] {
    const path = filePath.toLowerCase();
    if (path.includes('.ts') || path.includes('.tsx')) return 'typescript';
    if (path.includes('.js') || path.includes('.jsx')) return 'javascript';
    if (path.includes('.py')) return 'python';
    if (path.includes('.rs')) return 'rust';
    if (path.includes('.go')) return 'go';
    if (path.includes('.java')) return 'java';
    return 'other';
  }

  /**
   * Estimate token count from text
   */
  private estimateTokens(text: string): number {
    return Math.ceil(text.length / CHARS_PER_TOKEN);
  }

  /**
   * Optimize context to fit within token limits
   */
  private optimizeContext(
    context: CodeContext,
    maxTokens: number,
    priorityLevel: 'minimal' | 'standard' | 'comprehensive'
  ): void {
    const targetTokens = maxTokens * 0.95; // Leave 5% buffer

    // Priority order for what to keep:
    // 1. Selected code (if any)
    // 2. Code around cursor
    // 3. Full file content
    // 4. Most relevant related files
    // 5. Project structure

    let currentTokens = this.estimateTokens(context.content);

    // If we have a selection, prioritize that
    if (context.selection && priorityLevel !== 'comprehensive') {
      const selectedText = this.extractRange(context.content, context.selection);
      const contextLines = priorityLevel === 'minimal' ? 5 : 20;
      const contextText = this.getContextAroundSelection(
        context.content,
        context.selection,
        contextLines
      );

      if (this.estimateTokens(contextText) < targetTokens * 0.6) {
        context.content = contextText;
        currentTokens = this.estimateTokens(contextText);
      }
    }

    // Truncate related files if needed
    if (context.relatedFiles && currentTokens < targetTokens) {
      const remainingTokens = targetTokens - currentTokens;
      context.relatedFiles = this.truncateRelatedFiles(
        context.relatedFiles,
        remainingTokens
      );
      currentTokens += context.relatedFiles.reduce(
        (sum, f) => sum + this.estimateTokens(f.content),
        0
      );
    }

    // Remove project structure if still over limit
    if (currentTokens > targetTokens && context.projectStructure) {
      delete context.projectStructure;
    }
  }

  /**
   * Extract text within a range
   */
  private extractRange(content: string, range: Range): string {
    const lines = content.split('\n');
    const selectedLines = lines.slice(range.start.line, range.end.line + 1);

    if (selectedLines.length === 1) {
      return selectedLines[0].substring(range.start.column, range.end.column);
    }

    selectedLines[0] = selectedLines[0].substring(range.start.column);
    selectedLines[selectedLines.length - 1] = selectedLines[selectedLines.length - 1].substring(
      0,
      range.end.column
    );

    return selectedLines.join('\n');
  }

  /**
   * Get context around selection
   */
  private getContextAroundSelection(
    content: string,
    selection: Range,
    contextLines: number
  ): string {
    const lines = content.split('\n');
    const startLine = Math.max(0, selection.start.line - contextLines);
    const endLine = Math.min(lines.length - 1, selection.end.line + contextLines);

    return lines.slice(startLine, endLine + 1).join('\n');
  }

  /**
   * Truncate related files to fit token budget
   */
  private truncateRelatedFiles(
    files: RelatedFile[],
    maxTokens: number
  ): RelatedFile[] {
    const sorted = [...files].sort((a, b) => b.relevance - a.relevance);
    const result: RelatedFile[] = [];
    let tokenCount = 0;

    for (const file of sorted) {
      const tokens = this.estimateTokens(file.content);
      if (tokenCount + tokens <= maxTokens) {
        result.push(file);
        tokenCount += tokens;
      } else if (tokenCount < maxTokens * 0.8) {
        // Truncate this file to fit
        const availableTokens = maxTokens - tokenCount;
        const truncatedContent = file.content.substring(
          0,
          availableTokens * CHARS_PER_TOKEN
        );
        result.push({ ...file, content: truncatedContent });
        break;
      }
    }

    return result;
  }
}
