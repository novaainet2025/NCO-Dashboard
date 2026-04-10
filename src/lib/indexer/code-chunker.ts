/**
import { File, Filter, Group, Map, Split, Type } from 'lucide-react';

 * Code Chunker - Split code into semantic chunks for embeddings
 * Function-level and class-level chunking with metadata
 * Token-aware splitting with configurable limits
 */

import type { SymbolInfo, ParseResult } from './ast-parser';

/**
 * Code chunk with metadata
 */
export interface CodeChunk {
  /** Unique chunk ID */
  id: string;

  /** File path */
  filePath: string;

  /** Chunk content */
  content: string;

  /** Chunk type */
  type: 'function' | 'class' | 'interface' | 'type' | 'method' | 'block' | 'import';

  /** Symbol name if applicable */
  symbolName?: string;

  /** Parent symbol name (for methods) */
  parentName?: string;

  /** Start line number */
  startLine: number;

  /** End line number */
  endLine: number;

  /** Estimated token count */
  tokenCount: number;

  /** Additional metadata */
  metadata: {
    /** Is exported */
    isExported?: boolean;

    /** Is async */
    isAsync?: boolean;

    /** Is static */
    isStatic?: boolean;

    /** Function/method signature */
    signature?: string;

    /** JSDoc documentation */
    documentation?: string;

    /** Type parameters */
    typeParameters?: string[];

    /** Language */
    language: 'typescript' | 'javascript';
  };
}

/**
 * Chunking configuration
 */
export interface ChunkerConfig {
  /** Maximum chunk size in tokens (default: 1000) */
  maxTokens?: number;

  /** Minimum chunk size in tokens (default: 50) */
  minTokens?: number;

  /** Include imports in separate chunks (default: true) */
  includeImports?: boolean;

  /** Include documentation in chunks (default: true) */
  includeDocumentation?: boolean;

  /** Overlap size between chunks in tokens (default: 100) */
  overlapTokens?: number;
}

/**
 * Code Chunker class
 */
export class CodeChunker {
  private config: Required<ChunkerConfig>;

  constructor(config: ChunkerConfig = {}) {
    this.config = {
      maxTokens: config.maxTokens ?? 1000,
      minTokens: config.minTokens ?? 50,
      includeImports: config.includeImports ?? true,
      includeDocumentation: config.includeDocumentation ?? true,
      overlapTokens: config.overlapTokens ?? 100,
    };
  }

  /**
   * Chunk parsed code into semantic pieces
   */
  chunkCode(parseResult: ParseResult, fileContent: string): CodeChunk[] {
    const chunks: CodeChunk[] = [];

    // Extract imports if enabled
    if (this.config.includeImports) {
      const importChunks = this.extractImports(parseResult.filePath, fileContent, parseResult.language);
      chunks.push(...importChunks);
    }

    // Chunk each symbol
    for (const symbol of parseResult.symbols) {
      const symbolChunks = this.chunkSymbol(parseResult.filePath, symbol, parseResult.language);
      chunks.push(...symbolChunks);
    }

    // Handle large chunks by splitting
    const finalChunks: CodeChunk[] = [];
    for (const chunk of chunks) {
      if (chunk.tokenCount > this.config.maxTokens) {
        const splitChunks = this.splitLargeChunk(chunk);
        finalChunks.push(...splitChunks);
      } else if (chunk.tokenCount >= this.config.minTokens) {
        finalChunks.push(chunk);
      }
      // Skip chunks smaller than minTokens
    }

    return finalChunks;
  }

  /**
   * Extract import statements
   */
  private extractImports(
    filePath: string,
    content: string,
    language: 'typescript' | 'javascript'
  ): CodeChunk[] {
    const importPattern = /^import\s+(?:(?:[\w*{}\s,]+)\s+from\s+)?['"]([^'"]+)['"];?/gm;
    const requirePattern = /(?:const|let|var)\s+(?:{[^}]+}|\w+)\s*=\s*require\(['"]([^'"]+)['"]\)/g;

    const imports: string[] = [];
    let match: RegExpExecArray | null;

    // Extract ES6 imports
    while ((match = importPattern.exec(content)) !== null) {
      imports.push(match[0]);
    }

    // Extract CommonJS requires
    const requireMatch = new RegExp(requirePattern.source, 'g');
    while ((match = requireMatch.exec(content)) !== null) {
      imports.push(match[0]);
    }

    if (imports.length === 0) {
      return [];
    }

    const importContent = imports.join('\n');
    const tokenCount = this.estimateTokens(importContent);

    return [
      {
        id: this.generateChunkId(filePath, 'imports', 0),
        filePath,
        content: importContent,
        type: 'import',
        startLine: 1,
        endLine: imports.length,
        tokenCount,
        metadata: {
          language,
        },
      },
    ];
  }

  /**
   * Chunk a single symbol
   */
  private chunkSymbol(
    filePath: string,
    symbol: SymbolInfo,
    language: 'typescript' | 'javascript'
  ): CodeChunk[] {
    let content = symbol.text;

    // Optionally include documentation
    if (this.config.includeDocumentation && symbol.documentation) {
      content = `/**\n${symbol.documentation}\n*/\n${content}`;
    }

    const tokenCount = this.estimateTokens(content);

    const chunk: CodeChunk = {
      id: this.generateChunkId(filePath, symbol.name, symbol.startLine),
      filePath,
      content,
      type: this.mapSymbolType(symbol.type),
      symbolName: symbol.name,
      parentName: symbol.parent,
      startLine: symbol.startLine,
      endLine: symbol.endLine,
      tokenCount,
      metadata: {
        isExported: symbol.isExported,
        isAsync: symbol.isAsync,
        isStatic: symbol.isStatic,
        signature: symbol.signature,
        documentation: symbol.documentation,
        typeParameters: symbol.typeParameters,
        language,
      },
    };

    return [chunk];
  }

  /**
   * Split large chunk into smaller pieces
   */
  private splitLargeChunk(chunk: CodeChunk): CodeChunk[] {
    const lines = chunk.content.split('\n');
    const chunks: CodeChunk[] = [];
    let currentLines: string[] = [];
    let currentTokens = 0;
    let chunkIndex = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineTokens = this.estimateTokens(line);

      // If adding this line exceeds max tokens, create a chunk
      if (currentTokens + lineTokens > this.config.maxTokens && currentLines.length > 0) {
        chunks.push({
          ...chunk,
          id: `${chunk.id}_part${chunkIndex}`,
          content: currentLines.join('\n'),
          tokenCount: currentTokens,
          startLine: chunk.startLine + i - currentLines.length,
          endLine: chunk.startLine + i - 1,
        });

        chunkIndex++;

        // Add overlap
        const overlapLines = this.getOverlapLines(currentLines, this.config.overlapTokens);
        currentLines = overlapLines;
        currentTokens = this.estimateTokens(overlapLines.join('\n'));
      }

      currentLines.push(line);
      currentTokens += lineTokens;
    }

    // Add remaining lines as final chunk
    if (currentLines.length > 0) {
      chunks.push({
        ...chunk,
        id: chunkIndex > 0 ? `${chunk.id}_part${chunkIndex}` : chunk.id,
        content: currentLines.join('\n'),
        tokenCount: currentTokens,
        startLine: chunk.startLine + lines.length - currentLines.length,
        endLine: chunk.endLine,
      });
    }

    return chunks;
  }

  /**
   * Get overlap lines for context continuity
   */
  private getOverlapLines(lines: string[], maxTokens: number): string[] {
    const overlapLines: string[] = [];
    let tokens = 0;

    // Take lines from the end
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineTokens = this.estimateTokens(lines[i]);
      if (tokens + lineTokens > maxTokens) {
        break;
      }
      overlapLines.unshift(lines[i]);
      tokens += lineTokens;
    }

    return overlapLines;
  }

  /**
   * Estimate token count for text
   * Rough approximation: 1 token ≈ 4 characters
   */
  private estimateTokens(text: string): number {
    // Remove whitespace for more accurate count
    const nonWhitespace = text.replace(/\s+/g, ' ').length;
    // Average: 1 token ≈ 4 characters (common for code)
    return Math.ceil(nonWhitespace / 4);
  }

  /**
   * Generate unique chunk ID
   */
  private generateChunkId(filePath: string, symbolName: string, line: number): string {
    // Create a simple hash-like ID
    const pathHash = this.simpleHash(filePath);
    const nameHash = this.simpleHash(symbolName);
    return `${pathHash}_${nameHash}_${line}`;
  }

  /**
   * Simple string hash function
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Map AST symbol type to chunk type
   */
  private mapSymbolType(
    symbolType: string
  ): 'function' | 'class' | 'interface' | 'type' | 'method' | 'block' {
    switch (symbolType) {
      case 'function':
        return 'function';
      case 'class':
        return 'class';
      case 'interface':
        return 'interface';
      case 'type':
      case 'enum':
        return 'type';
      case 'method':
        return 'method';
      default:
        return 'block';
    }
  }
}

/**
 * Create a new code chunker instance
 */
export function createCodeChunker(config?: ChunkerConfig): CodeChunker {
  return new CodeChunker(config);
}

/**
 * Chunk code from parse result (convenience function)
 */
export function chunkCode(
  parseResult: ParseResult,
  fileContent: string,
  config?: ChunkerConfig
): CodeChunk[] {
  const chunker = createCodeChunker(config);
  return chunker.chunkCode(parseResult, fileContent);
}

/**
 * Calculate total tokens for chunks
 */
export function getTotalTokens(chunks: CodeChunk[]): number {
  return chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0);
}

/**
 * Filter chunks by type
 */
export function filterChunksByType(
  chunks: CodeChunk[],
  types: CodeChunk['type'][]
): CodeChunk[] {
  return chunks.filter(chunk => types.includes(chunk.type));
}

/**
 * Group chunks by file
 */
export function groupChunksByFile(chunks: CodeChunk[]): Map<string, CodeChunk[]> {
  const grouped = new Map<string, CodeChunk[]>();

  for (const chunk of chunks) {
    const existing = grouped.get(chunk.filePath) || [];
    existing.push(chunk);
    grouped.set(chunk.filePath, existing);
  }

  return grouped;
}
