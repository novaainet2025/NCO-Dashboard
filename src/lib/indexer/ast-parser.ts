/**
import { Check, File, Regex, Split, Type, Variable } from 'lucide-react';

 * AST Parser - TypeScript/JavaScript Abstract Syntax Tree parsing
 * Browser-compatible implementation without Node.js dependencies
 * Uses lightweight parsing approach for symbol extraction
 */

import type { Result } from '../types/result';
import { APIError } from '../types/result';

/**
 * Symbol types in code
 */
export type SymbolType =
  | 'function'
  | 'class'
  | 'interface'
  | 'type'
  | 'variable'
  | 'constant'
  | 'enum'
  | 'method'
  | 'property';

/**
 * Parsed symbol information
 */
export interface SymbolInfo {
  /** Symbol name */
  name: string;

  /** Symbol type */
  type: SymbolType;

  /** Start line number (1-based) */
  startLine: number;

  /** End line number (1-based) */
  endLine: number;

  /** Start column (0-based) */
  startColumn: number;

  /** End column (0-based) */
  endColumn: number;

  /** Full text of the symbol */
  text: string;

  /** Symbol signature (for functions/methods) */
  signature?: string;

  /** JSDoc comment if present */
  documentation?: string;

  /** Parent symbol name (for methods/properties) */
  parent?: string;

  /** Export modifier */
  isExported?: boolean;

  /** Async modifier (for functions) */
  isAsync?: boolean;

  /** Static modifier (for methods) */
  isStatic?: boolean;

  /** Generic type parameters */
  typeParameters?: string[];
}

/**
 * Parse result containing all symbols
 */
export interface ParseResult {
  /** File path */
  filePath: string;

  /** Extracted symbols */
  symbols: SymbolInfo[];

  /** Parse errors if any */
  errors?: string[];

  /** File language */
  language: 'typescript' | 'javascript';
}

/**
 * Regex patterns for symbol extraction
 */
const PATTERNS = {
  // Function declarations: export? async? function name(params): returnType { }
  function: /(?:export\s+)?(?:async\s+)?function\s+(\w+)\s*(<[^>]*>)?\s*\(([^)]*)\)(?:\s*:\s*([^{]+))?\s*\{/g,

  // Arrow functions: export? const name = async? (params): returnType => { }
  arrowFunction: /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*(?::\s*[^=]+)?\s*=\s*(?:async\s+)?\(([^)]*)\)(?:\s*:\s*([^=>]+))?\s*=>/g,

  // Class declarations: export? abstract? class Name<T> extends Base { }
  class: /(?:export\s+)?(?:abstract\s+)?class\s+(\w+)(?:<([^>]*)>)?(?:\s+extends\s+(\w+))?(?:\s+implements\s+([^{]+))?\s*\{/g,

  // Interface declarations: export? interface Name<T> extends Base { }
  interface: /(?:export\s+)?interface\s+(\w+)(?:<([^>]*)>)?(?:\s+extends\s+([^{]+))?\s*\{/g,

  // Type alias: export? type Name<T> = ...
  type: /(?:export\s+)?type\s+(\w+)(?:<([^>]*)>)?(?:\s*=\s*)/g,

  // Enum declarations: export? enum Name { }
  enum: /(?:export\s+)?enum\s+(\w+)\s*\{/g,

  // Variable declarations: export? const/let/var name: type = ...
  variable: /(?:export\s+)?(?:const|let|var)\s+(\w+)\s*(?::\s*([^=]+))?\s*=/g,

  // Method declarations (inside class): async? methodName(params): returnType { }
  method: /(?:(?:public|private|protected|static)\s+)?(?:async\s+)?(\w+)\s*\(([^)]*)\)(?:\s*:\s*([^{]+))?\s*\{/g,

  // JSDoc comments: /** ... */
  jsdoc: /\/\*\*([^*]*(?:\*(?!\/)[^*]*)*)\*\//g,
};

/**
 * AST Parser class
 */
export class ASTParser {
  /**
   * Parse TypeScript/JavaScript file
   */
  async parseFile(
    filePath: string,
    content: string
  ): Promise<Result<ParseResult, APIError>> {
    try {
      const language = this.detectLanguage(filePath);
      const symbols: SymbolInfo[] = [];
      const errors: string[] = [];

      // Split content into lines for line number calculation
      const lines = content.split('\n');

      // Extract JSDoc comments for documentation
      const jsdocMap = this.extractJSDocs(content);

      // Parse different symbol types
      this.parseFunctions(content, lines, symbols, jsdocMap);
      this.parseArrowFunctions(content, lines, symbols, jsdocMap);
      this.parseClasses(content, lines, symbols, jsdocMap);
      this.parseInterfaces(content, lines, symbols);
      this.parseTypes(content, lines, symbols);
      this.parseEnums(content, lines, symbols);
      this.parseVariables(content, lines, symbols);

      // Sort symbols by line number
      symbols.sort((a, b) => a.startLine - b.startLine);

      return {
        success: true,
        data: {
          filePath,
          symbols,
          errors: errors.length > 0 ? errors : undefined,
          language,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: new APIError(
          `Failed to parse file: ${error instanceof Error ? error.message : String(error)}`,
          500
        ),
      };
    }
  }

  /**
   * Detect file language
   */
  private detectLanguage(filePath: string): 'typescript' | 'javascript' {
    return filePath.endsWith('.ts') || filePath.endsWith('.tsx')
      ? 'typescript'
      : 'javascript';
  }

  /**
   * Extract JSDoc comments with their positions
   */
  private extractJSDocs(content: string): Map<number, string> {
    const jsdocMap = new Map<number, string>();
    let match: RegExpExecArray | null;

    const pattern = new RegExp(PATTERNS.jsdoc.source, 'g');
    while ((match = pattern.exec(content)) !== null) {
      const position = match.index + match[0].length;
      const doc = match[1].trim();
      jsdocMap.set(position, doc);
    }

    return jsdocMap;
  }

  /**
   * Find JSDoc for a given position
   */
  private findJSDoc(position: number, jsdocMap: Map<number, string>): string | undefined {
    // Find the closest JSDoc before this position
    let closestDoc: string | undefined;
    let closestPos = -1;

    jsdocMap.forEach((doc, pos) => {
      if (pos < position && pos > closestPos) {
        closestPos = pos;
        closestDoc = doc;
      }
    });

    return closestDoc;
  }

  /**
   * Calculate line and column from content position
   */
  private getLineAndColumn(content: string, position: number): { line: number; column: number } {
    const beforeContent = content.substring(0, position);
    const lines = beforeContent.split('\n');
    return {
      line: lines.length,
      column: lines[lines.length - 1].length,
    };
  }

  /**
   * Parse function declarations
   */
  private parseFunctions(
    content: string,
    lines: string[],
    symbols: SymbolInfo[],
    jsdocMap: Map<number, string>
  ): void {
    const pattern = new RegExp(PATTERNS.function.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];
      const typeParams = match[2]?.slice(1, -1); // Remove < >
      const params = match[3];
      const returnType = match[4]?.trim();

      const isExported = match[0].startsWith('export');
      const isAsync = match[0].includes('async');

      const startPos = this.getLineAndColumn(content, match.index);
      const endPos = this.findClosingBrace(content, match.index + match[0].length);

      const signature = `function ${name}(${params})${returnType ? `: ${returnType}` : ''}`;
      const text = content.substring(match.index, endPos);
      const documentation = this.findJSDoc(match.index, jsdocMap);

      symbols.push({
        name,
        type: 'function',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        signature,
        documentation,
        isExported,
        isAsync,
        typeParameters: typeParams ? [typeParams] : undefined,
      });
    }
  }

  /**
   * Parse arrow function declarations
   */
  private parseArrowFunctions(
    content: string,
    lines: string[],
    symbols: SymbolInfo[],
    jsdocMap: Map<number, string>
  ): void {
    const pattern = new RegExp(PATTERNS.arrowFunction.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];
      const params = match[2];
      const returnType = match[3]?.trim();

      const isExported = match[0].startsWith('export');
      const isAsync = match[0].includes('async');

      const startPos = this.getLineAndColumn(content, match.index);
      const endPos = this.findArrowFunctionEnd(content, match.index + match[0].length);

      const signature = `${name} = (${params})${returnType ? `: ${returnType}` : ''} =>`;
      const text = content.substring(match.index, endPos);
      const documentation = this.findJSDoc(match.index, jsdocMap);

      symbols.push({
        name,
        type: 'function',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        signature,
        documentation,
        isExported,
        isAsync,
      });
    }
  }

  /**
   * Parse class declarations
   */
  private parseClasses(
    content: string,
    lines: string[],
    symbols: SymbolInfo[],
    jsdocMap: Map<number, string>
  ): void {
    const pattern = new RegExp(PATTERNS.class.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];
      const typeParams = match[2];

      const isExported = match[0].startsWith('export');

      const startPos = this.getLineAndColumn(content, match.index);
      const endPos = this.findClosingBrace(content, match.index + match[0].length);

      const text = content.substring(match.index, endPos);
      const documentation = this.findJSDoc(match.index, jsdocMap);

      symbols.push({
        name,
        type: 'class',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        documentation,
        isExported,
        typeParameters: typeParams ? [typeParams] : undefined,
      });

      // Parse methods within the class
      this.parseMethods(text, name, symbols, startPos.line - 1);
    }
  }

  /**
   * Parse methods within a class
   */
  private parseMethods(
    classContent: string,
    className: string,
    symbols: SymbolInfo[],
    baseLineOffset: number
  ): void {
    const pattern = new RegExp(PATTERNS.method.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(classContent)) !== null) {
      const name = match[1];

      // Skip constructor and common keywords
      if (name === 'constructor' || name === 'if' || name === 'for' || name === 'while') {
        continue;
      }

      const params = match[2];
      const returnType = match[3]?.trim();

      const isStatic = match[0].includes('static');
      const isAsync = match[0].includes('async');

      const lines = classContent.substring(0, match.index).split('\n');
      const line = baseLineOffset + lines.length;

      const signature = `${name}(${params})${returnType ? `: ${returnType}` : ''}`;

      symbols.push({
        name,
        type: 'method',
        parent: className,
        startLine: line,
        endLine: line, // Simplified
        startColumn: 0,
        endColumn: 0,
        text: match[0],
        signature,
        isStatic,
        isAsync,
      });
    }
  }

  /**
   * Parse interface declarations
   */
  private parseInterfaces(content: string, lines: string[], symbols: SymbolInfo[]): void {
    const pattern = new RegExp(PATTERNS.interface.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];
      const typeParams = match[2];

      const isExported = match[0].startsWith('export');

      const startPos = this.getLineAndColumn(content, match.index);
      const endPos = this.findClosingBrace(content, match.index + match[0].length);

      const text = content.substring(match.index, endPos);

      symbols.push({
        name,
        type: 'interface',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        isExported,
        typeParameters: typeParams ? [typeParams] : undefined,
      });
    }
  }

  /**
   * Parse type alias declarations
   */
  private parseTypes(content: string, lines: string[], symbols: SymbolInfo[]): void {
    const pattern = new RegExp(PATTERNS.type.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];
      const typeParams = match[2];

      const isExported = match[0].startsWith('export');

      const startPos = this.getLineAndColumn(content, match.index);
      // Find end of type (semicolon or newline)
      const endPos = this.findTypeEnd(content, match.index + match[0].length);

      const text = content.substring(match.index, endPos);

      symbols.push({
        name,
        type: 'type',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        isExported,
        typeParameters: typeParams ? [typeParams] : undefined,
      });
    }
  }

  /**
   * Parse enum declarations
   */
  private parseEnums(content: string, lines: string[], symbols: SymbolInfo[]): void {
    const pattern = new RegExp(PATTERNS.enum.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];

      const isExported = match[0].startsWith('export');

      const startPos = this.getLineAndColumn(content, match.index);
      const endPos = this.findClosingBrace(content, match.index + match[0].length);

      const text = content.substring(match.index, endPos);

      symbols.push({
        name,
        type: 'enum',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        isExported,
      });
    }
  }

  /**
   * Parse variable declarations
   */
  private parseVariables(content: string, lines: string[], symbols: SymbolInfo[]): void {
    const pattern = new RegExp(PATTERNS.variable.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(content)) !== null) {
      const name = match[1];
      const type = match[2]?.trim();

      const isExported = match[0].startsWith('export');
      const isConst = match[0].includes('const');

      const startPos = this.getLineAndColumn(content, match.index);
      const endPos = this.findStatementEnd(content, match.index + match[0].length);

      const text = content.substring(match.index, endPos);

      // Skip if it's a function (handled by arrow function parser)
      if (text.includes('=>') || text.includes('function')) {
        continue;
      }

      symbols.push({
        name,
        type: isConst ? 'constant' : 'variable',
        startLine: startPos.line,
        endLine: this.getLineAndColumn(content, endPos).line,
        startColumn: startPos.column,
        endColumn: this.getLineAndColumn(content, endPos).column,
        text,
        isExported,
      });
    }
  }

  /**
   * Find closing brace position
   */
  private findClosingBrace(content: string, startPos: number): number {
    let braceCount = 1;
    let pos = startPos;

    while (pos < content.length && braceCount > 0) {
      const char = content[pos];
      if (char === '{') braceCount++;
      else if (char === '}') braceCount--;
      pos++;
    }

    return pos;
  }

  /**
   * Find end of arrow function
   */
  private findArrowFunctionEnd(content: string, startPos: number): number {
    // Skip whitespace
    let pos = startPos;
    while (pos < content.length && /\s/.test(content[pos])) {
      pos++;
    }

    // If starts with {, find closing brace
    if (content[pos] === '{') {
      return this.findClosingBrace(content, pos + 1);
    }

    // Otherwise, find semicolon or newline
    return this.findStatementEnd(content, pos);
  }

  /**
   * Find end of type declaration
   */
  private findTypeEnd(content: string, startPos: number): number {
    let braceCount = 0;
    let pos = startPos;

    while (pos < content.length) {
      const char = content[pos];
      if (char === '{' || char === '<' || char === '[') braceCount++;
      else if (char === '}' || char === '>' || char === ']') braceCount--;
      else if ((char === ';' || char === '\n') && braceCount === 0) {
        return pos + 1;
      }
      pos++;
    }

    return pos;
  }

  /**
   * Find end of statement (semicolon or newline)
   */
  private findStatementEnd(content: string, startPos: number): number {
    let pos = startPos;

    while (pos < content.length) {
      const char = content[pos];
      if (char === ';') {
        return pos + 1;
      }
      if (char === '\n') {
        // Check if next line starts a new statement
        const nextNonWhitespace = content.substring(pos).search(/\S/);
        if (nextNonWhitespace === -1) break;
        return pos + nextNonWhitespace;
      }
      pos++;
    }

    return pos;
  }
}

/**
 * Create a new AST parser instance
 */
export function createASTParser(): ASTParser {
  return new ASTParser();
}

/**
 * Parse a single file (convenience function)
 */
export async function parseFile(
  filePath: string,
  content: string
): Promise<Result<ParseResult, APIError>> {
  const parser = createASTParser();
  return parser.parseFile(filePath, content);
}
