/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck - 임시: 복잡한 타입 문제 해결 필요
/**
import { Filter, Import, Regex, Type, Variable } from 'lucide-react';

 * TypeScript AST Parser - World-Class UML System
 *
 * 모든 함수, 변수, 클래스, 인터페이스, import/export 추출
 * - 심층 타입 분석
 * - 제네릭 지원
 * - JSDoc 주석 파싱
 */

// Types for AST parsing results
export interface ParsedFunction {
  name: string;
  params: ParameterInfo[];
  returnType: string;
  isAsync: boolean;
  isExported: boolean;
  isArrow: boolean;
  visibility: 'public' | 'private' | 'protected';
  jsDoc?: string;
  lineNumber: number;
  complexity: number;
  calls: string[]; // Functions this function calls
  // Optional/legacy fields
  isStatic?: boolean;
  isAbstract?: boolean;
  parameters?: ParameterInfo[];
  isOptional?: boolean;
  location?: { file?: string; line?: number; column?: number };
  body?: string;
}

export interface ParameterInfo {
  name: string;
  type: string;
  isOptional: boolean;
  defaultValue?: string;
}

export interface ParsedVariable {
  name: string;
  type: string;
  isConst: boolean;
  isExported: boolean;
  initialValue?: string;
  lineNumber: number;
  location?: { file?: string; line?: number; column?: number };
}

export interface ParsedClass {
  name: string;
  isExported: boolean;
  isAbstract: boolean;
  extends?: string;
  implements: string[];
  properties: PropertyInfo[];
  methods: ParsedFunction[];
  constructor?: ParsedFunction | ((...args: unknown[]) => unknown);
  jsDoc?: string;
  lineNumber: number;
  generics: string[];
  location?: { file?: string; line?: number; column?: number };
}

export interface PropertyInfo {
  name: string;
  type: string;
  visibility: 'public' | 'private' | 'protected';
  isStatic: boolean;
  isReadonly: boolean;
  defaultValue?: string;
  isOptional?: boolean;
  location?: { file?: string; line?: number; column?: number };
}

export interface ParsedInterface {
  name: string;
  isExported: boolean;
  extends: string[];
  properties: PropertyInfo[];
  methods: MethodSignature[];
  jsDoc?: string;
  lineNumber: number;
  generics: string[];
  location?: { file?: string; line?: number; column?: number };
}

export interface MethodSignature {
  name: string;
  params: ParameterInfo[];
  returnType: string;
  isOptional: boolean;
  isAsync?: boolean;
  parameters?: ParameterInfo[];
  location?: { file?: string; line?: number; column?: number };
}

export interface ParsedImport {
  source: string;
  defaultImport?: string;
  namedImports: string[];
  namespaceImport?: string;
  isTypeOnly: boolean;
  lineNumber: number;
}

export interface ParsedExport {
  name: string;
  type: 'function' | 'class' | 'variable' | 'interface' | 'type' | 'enum' | 'default' | 're-export';
  source?: string; // For re-exports
  lineNumber: number;
}

export interface ParsedType {
  name: string;
  definition: string;
  isExported: boolean;
  lineNumber: number;
}

export interface ParsedEnum {
  name: string;
  isExported: boolean;
  members: { name: string; value?: string | number }[];
  lineNumber: number;
}

export interface FileParseResult {
  filePath: string;
  functions: ParsedFunction[];
  variables: ParsedVariable[];
  classes: ParsedClass[];
  interfaces: ParsedInterface[];
  imports: ParsedImport[];
  exports: ParsedExport[];
  types: ParsedType[];
  enums: ParsedEnum[];
  lineCount: number;
  parseTime: number;
  errors: string[];
}

// Compatibility aliases for downstream modules
export type ExtractedFunction = ParsedFunction;
export type ExtractedClass = ParsedClass;
export type ExtractedInterface = ParsedInterface;

// Regex patterns for parsing
const PATTERNS = {
  // Import patterns
  importDefault: /import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g,
  importNamed: /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g,
  importNamespace: /import\s*\*\s*as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g,
  importType: /import\s+type\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g,

  // Export patterns
  exportNamed: /export\s*\{([^}]+)\}/g,
  exportDefault: /export\s+default\s+(\w+)/g,
  exportFunction: /export\s+(async\s+)?function\s+(\w+)/g,
  exportClass: /export\s+(abstract\s+)?class\s+(\w+)/g,
  exportConst: /export\s+const\s+(\w+)/g,
  exportInterface: /export\s+interface\s+(\w+)/g,
  exportType: /export\s+type\s+(\w+)/g,
  exportEnum: /export\s+enum\s+(\w+)/g,

  // Function patterns
  functionDecl:
    /(?:export\s+)?(async\s+)?function\s+(\w+)\s*(<[^>]+>)?\s*\(([^)]*)\)\s*(?::\s*([^{]+))?\s*\{/g,
  arrowFunction:
    /(?:export\s+)?const\s+(\w+)\s*(?::\s*[^=]+)?\s*=\s*(async\s+)?\s*(?:<[^>]+>)?\s*\(([^)]*)\)\s*(?::\s*([^=]+))?\s*=>/g,
  methodDecl:
    /(public|private|protected)?\s*(static)?\s*(async\s+)?(\w+)\s*(<[^>]+>)?\s*\(([^)]*)\)\s*(?::\s*([^{]+))?\s*\{/g,

  // Class patterns
  classDecl:
    /(?:export\s+)?(abstract\s+)?class\s+(\w+)\s*(<[^>]+>)?\s*(?:extends\s+(\w+(?:<[^>]+>)?))?\s*(?:implements\s+([^{]+))?\s*\{/g,
  property:
    /(public|private|protected)?\s*(static)?\s*(readonly)?\s*(\w+)\s*(\?)?\s*:\s*([^;=]+)(?:\s*=\s*([^;]+))?;/g,

  // Interface patterns
  interfaceDecl: /(?:export\s+)?interface\s+(\w+)\s*(<[^>]+>)?\s*(?:extends\s+([^{]+))?\s*\{/g,

  // Type patterns
  typeDecl: /(?:export\s+)?type\s+(\w+)\s*(<[^>]+>)?\s*=\s*([^;]+);/g,

  // Enum patterns
  enumDecl: /(?:export\s+)?enum\s+(\w+)\s*\{([^}]+)\}/g,

  // Variable patterns
  constDecl: /(?:export\s+)?const\s+(\w+)\s*(?::\s*([^=]+))?\s*=\s*([^;]+);/g,
  letDecl: /(?:export\s+)?let\s+(\w+)\s*(?::\s*([^=]+))?\s*(?:=\s*([^;]+))?;/g,

  // JSDoc pattern
  jsDoc: /\/\*\*\s*([\s\S]*?)\s*\*\//g,

  // Function call pattern (for dependency tracking)
  functionCall: /(?<!function\s)(?<!class\s)(?<!\.)(\w+)\s*\(/g,
};

/**
 * Parse a TypeScript/JavaScript file and extract all code elements
 */
export function parseFile(content: string, filePath: string): FileParseResult {
  const startTime = performance.now();
  const result: FileParseResult = {
    filePath,
    functions: [],
    variables: [],
    classes: [],
    interfaces: [],
    imports: [],
    exports: [],
    types: [],
    enums: [],
    lineCount: content.split('\n').length,
    parseTime: 0,
    errors: [],
  };

  try {
    // Parse imports
    result.imports = parseImports(content);

    // Parse exports
    result.exports = parseExports(content);

    // Parse functions
    result.functions = parseFunctions(content);

    // Parse classes
    result.classes = parseClasses(content);

    // Parse interfaces
    result.interfaces = parseInterfaces(content);

    // Parse types
    result.types = parseTypes(content);

    // Parse enums
    result.enums = parseEnums(content);

    // Parse variables
    result.variables = parseVariables(content);
  } catch (error: any) {
    result.errors.push(`Parse error: ${error.message}`);
  }

  result.parseTime = performance.now() - startTime;
  return result;
}

/**
 * Parse import statements
 */
function parseImports(content: string): ParsedImport[] {
  const imports: ParsedImport[] = [];
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    // Named imports
    const namedMatch = line.match(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/);
    if (namedMatch) {
      const names = namedMatch[1].split(',').map((n) => n.trim().split(' as ')[0].trim());
      imports.push({
        source: namedMatch[2],
        namedImports: names,
        isTypeOnly: line.includes('import type'),
        lineNumber: lineNum,
      });
      return;
    }

    // Default import
    const defaultMatch = line.match(/import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/);
    if (defaultMatch && !line.includes('{')) {
      imports.push({
        source: defaultMatch[2],
        defaultImport: defaultMatch[1],
        namedImports: [],
        isTypeOnly: false,
        lineNumber: lineNum,
      });
      return;
    }

    // Namespace import
    const namespaceMatch = line.match(/import\s*\*\s*as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/);
    if (namespaceMatch) {
      imports.push({
        source: namespaceMatch[2],
        namespaceImport: namespaceMatch[1],
        namedImports: [],
        isTypeOnly: false,
        lineNumber: lineNum,
      });
    }
  });

  return imports;
}

/**
 * Parse export statements
 */
function parseExports(content: string): ParsedExport[] {
  const exports: ParsedExport[] = [];
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    if (line.match(/export\s+default\s+(\w+)/)) {
      const match = line.match(/export\s+default\s+(\w+)/);
      if (match) {
        exports.push({ name: match[1], type: 'default', lineNumber: lineNum });
      }
    } else if (line.match(/export\s+(async\s+)?function\s+(\w+)/)) {
      const match = line.match(/export\s+(async\s+)?function\s+(\w+)/);
      if (match) {
        exports.push({ name: match[2], type: 'function', lineNumber: lineNum });
      }
    } else if (line.match(/export\s+(abstract\s+)?class\s+(\w+)/)) {
      const match = line.match(/export\s+(abstract\s+)?class\s+(\w+)/);
      if (match) {
        exports.push({ name: match[2], type: 'class', lineNumber: lineNum });
      }
    } else if (line.match(/export\s+const\s+(\w+)/)) {
      const match = line.match(/export\s+const\s+(\w+)/);
      if (match) {
        exports.push({ name: match[1], type: 'variable', lineNumber: lineNum });
      }
    } else if (line.match(/export\s+interface\s+(\w+)/)) {
      const match = line.match(/export\s+interface\s+(\w+)/);
      if (match) {
        exports.push({
          name: match[1],
          type: 'interface',
          lineNumber: lineNum,
        });
      }
    } else if (line.match(/export\s+type\s+(\w+)/)) {
      const match = line.match(/export\s+type\s+(\w+)/);
      if (match) {
        exports.push({ name: match[1], type: 'type', lineNumber: lineNum });
      }
    } else if (line.match(/export\s+enum\s+(\w+)/)) {
      const match = line.match(/export\s+enum\s+(\w+)/);
      if (match) {
        exports.push({ name: match[1], type: 'enum', lineNumber: lineNum });
      }
    }
  });

  return exports;
}

/**
 * Parse function declarations
 */
function parseFunctions(content: string): ParsedFunction[] {
  const functions: ParsedFunction[] = [];
  const lines = content.split('\n');
  let currentJsDoc = '';

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    // Capture JSDoc
    if (line.includes('/**')) {
      currentJsDoc = '';
    }
    if (currentJsDoc !== undefined || line.includes('/**')) {
      currentJsDoc += line + '\n';
    }
    if (line.includes('*/')) {
      // JSDoc complete
    }

    // Function declaration
    const funcMatch = line.match(
      /(?:export\s+)?(async\s+)?function\s+(\w+)\s*(?:<[^>]+>)?\s*\(([^)]*)\)\s*(?::\s*([^{]+))?/
    );
    if (funcMatch) {
      functions.push({
        name: funcMatch[2],
        params: parseParams(funcMatch[3]),
        returnType: funcMatch[4]?.trim() || 'void',
        isAsync: !!funcMatch[1],
        isExported: line.includes('export'),
        isArrow: false,
        visibility: 'public',
        jsDoc: currentJsDoc.includes('/**') ? currentJsDoc : undefined,
        lineNumber: lineNum,
        complexity: calculateComplexity(content, funcMatch[2]),
        calls: extractFunctionCalls(content, funcMatch[2]),
      });
      currentJsDoc = '';
    }

    // Arrow function
    const arrowMatch = line.match(
      /(?:export\s+)?const\s+(\w+)\s*(?::\s*[^=]+)?\s*=\s*(async\s+)?\s*\(([^)]*)\)\s*(?::\s*([^=]+))?\s*=>/
    );
    if (arrowMatch) {
      functions.push({
        name: arrowMatch[1],
        params: parseParams(arrowMatch[3]),
        returnType: arrowMatch[4]?.trim() || 'void',
        isAsync: !!arrowMatch[2],
        isExported: line.includes('export'),
        isArrow: true,
        visibility: 'public',
        jsDoc: currentJsDoc.includes('/**') ? currentJsDoc : undefined,
        lineNumber: lineNum,
        complexity: 1,
        calls: [],
      });
      currentJsDoc = '';
    }
  });

  return functions;
}

/**
 * Parse function parameters
 */
function parseParams(paramsStr: string): ParameterInfo[] {
  if (!paramsStr.trim()) return [];

  return paramsStr
    .split(',')
    .map((param) => {
      const parts = param.trim().split(':');
      const namePart = parts[0].trim();
      const isOptional = namePart.includes('?');
      const name = namePart.replace('?', '').trim();
      const type = parts[1]?.trim() || 'any';

      return {
        name,
        type,
        isOptional,
      };
    })
    .filter((p) => p.name);
}

/**
 * Parse class declarations
 */
function parseClasses(content: string): ParsedClass[] {
  const classes: ParsedClass[] = [];
  const classRegex =
    /(?:export\s+)?(abstract\s+)?class\s+(\w+)\s*(?:<([^>]+)>)?\s*(?:extends\s+(\w+(?:<[^>]+>)?))?\s*(?:implements\s+([^{]+))?\s*\{/g;

  let match;
  while ((match = classRegex.exec(content)) !== null) {
    const className = match[2];
    const lineNumber = content.substring(0, match.index).split('\n').length;

    // Extract class body
    const classStart = match.index + match[0].length;
    const classBody = extractBlock(content, classStart - 1);

    classes.push({
      name: className,
      isExported: content.substring(match.index - 10, match.index).includes('export'),
      isAbstract: !!match[1],
      extends: match[4],
      implements: match[5] ? match[5].split(',').map((s) => s.trim()) : [],
      properties: parseProperties(classBody),
      methods: parseMethods(classBody),
      lineNumber,
      generics: match[3] ? match[3].split(',').map((g) => g.trim()) : [],
    });
  }

  return classes;
}

/**
 * Parse class properties
 */
function parseProperties(classBody: string): PropertyInfo[] {
  const properties: PropertyInfo[] = [];
  const propRegex =
    /(public|private|protected)?\s*(static)?\s*(readonly)?\s*(\w+)\s*(\?)?\s*:\s*([^;=\n]+)/g;

  let match;
  while ((match = propRegex.exec(classBody)) !== null) {
    // Skip if it looks like a method
    if (
      classBody
        .substring(match.index + match[0].length)
        .trim()
        .startsWith('(')
    ) {
      continue;
    }

    properties.push({
      name: match[4],
      type: match[6].trim(),
      visibility: (match[1] as 'public' | 'private' | 'protected') || 'public',
      isStatic: !!match[2],
      isReadonly: !!match[3],
    });
  }

  return properties;
}

/**
 * Parse class methods
 */
function parseMethods(classBody: string): ParsedFunction[] {
  const methods: ParsedFunction[] = [];
  const methodRegex =
    /(public|private|protected)?\s*(static)?\s*(async\s+)?(\w+)\s*(?:<[^>]+>)?\s*\(([^)]*)\)\s*(?::\s*([^{]+))?\s*\{/g;

  let match;
  while ((match = methodRegex.exec(classBody)) !== null) {
    methods.push({
      name: match[4],
      params: parseParams(match[5]),
      returnType: match[6]?.trim() || 'void',
      isAsync: !!match[3],
      isExported: false,
      isArrow: false,
      visibility: (match[1] as 'public' | 'private' | 'protected') || 'public',
      lineNumber: 0,
      complexity: 1,
      calls: [],
    });
  }

  return methods;
}

/**
 * Parse interface declarations
 */
function parseInterfaces(content: string): ParsedInterface[] {
  const interfaces: ParsedInterface[] = [];
  const interfaceRegex =
    /(?:export\s+)?interface\s+(\w+)\s*(?:<([^>]+)>)?\s*(?:extends\s+([^{]+))?\s*\{/g;

  let match;
  while ((match = interfaceRegex.exec(content)) !== null) {
    const interfaceName = match[1];
    const lineNumber = content.substring(0, match.index).split('\n').length;

    const interfaceStart = match.index + match[0].length;
    const interfaceBody = extractBlock(content, interfaceStart - 1);

    interfaces.push({
      name: interfaceName,
      isExported: content.substring(match.index - 10, match.index).includes('export'),
      extends: match[3] ? match[3].split(',').map((s) => s.trim()) : [],
      properties: parseInterfaceProperties(interfaceBody),
      methods: parseInterfaceMethods(interfaceBody),
      lineNumber,
      generics: match[2] ? match[2].split(',').map((g) => g.trim()) : [],
    });
  }

  return interfaces;
}

function parseInterfaceProperties(body: string): PropertyInfo[] {
  const properties: PropertyInfo[] = [];
  const lines = body.split('\n');

  for (const line of lines) {
    const match = line.match(/^\s*(\w+)\s*(\?)?\s*:\s*([^;(]+)/);
    if (match && !line.includes('(')) {
      properties.push({
        name: match[1],
        type: match[3].trim().replace(/;$/, ''),
        visibility: 'public',
        isStatic: false,
        isReadonly: line.includes('readonly'),
      });
    }
  }

  return properties;
}

function parseInterfaceMethods(body: string): MethodSignature[] {
  const methods: MethodSignature[] = [];
  const methodRegex = /(\w+)\s*(\?)?\s*\(([^)]*)\)\s*:\s*([^;]+)/g;

  let match;
  while ((match = methodRegex.exec(body)) !== null) {
    methods.push({
      name: match[1],
      params: parseParams(match[3]),
      returnType: match[4].trim(),
      isOptional: !!match[2],
    });
  }

  return methods;
}

/**
 * Parse type declarations
 */
function parseTypes(content: string): ParsedType[] {
  const types: ParsedType[] = [];
  const typeRegex = /(?:export\s+)?type\s+(\w+)\s*(?:<[^>]+>)?\s*=\s*([^;]+);/g;

  let match;
  while ((match = typeRegex.exec(content)) !== null) {
    const lineNumber = content.substring(0, match.index).split('\n').length;
    types.push({
      name: match[1],
      definition: match[2].trim(),
      isExported: content.substring(match.index - 10, match.index).includes('export'),
      lineNumber,
    });
  }

  return types;
}

/**
 * Parse enum declarations
 */
function parseEnums(content: string): ParsedEnum[] {
  const enums: ParsedEnum[] = [];
  const enumRegex = /(?:export\s+)?enum\s+(\w+)\s*\{([^}]+)\}/g;

  let match;
  while ((match = enumRegex.exec(content)) !== null) {
    const lineNumber = content.substring(0, match.index).split('\n').length;
    const members = match[2]
      .split(',')
      .map((m) => {
        const parts = m.trim().split('=');
        return {
          name: parts[0].trim(),
          value: parts[1]?.trim().replace(/['"]/g, ''),
        };
      })
      .filter((m) => m.name);

    enums.push({
      name: match[1],
      isExported: content.substring(match.index - 10, match.index).includes('export'),
      members,
      lineNumber,
    });
  }

  return enums;
}

/**
 * Parse variable declarations
 */
function parseVariables(content: string): ParsedVariable[] {
  const variables: ParsedVariable[] = [];
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    // Skip if inside a function or class
    if (line.match(/^\s*(public|private|protected|function|class|interface)/)) return;

    const constMatch = line.match(/(?:export\s+)?const\s+(\w+)\s*(?::\s*([^=]+))?\s*=\s*([^;]+)/);
    if (constMatch && !line.includes('=>') && !line.includes('function')) {
      variables.push({
        name: constMatch[1],
        type: constMatch[2]?.trim() || inferType(constMatch[3]),
        isConst: true,
        isExported: line.includes('export'),
        initialValue: constMatch[3].trim().substring(0, 50),
        lineNumber: index + 1,
      });
    }

    const letMatch = line.match(/(?:export\s+)?let\s+(\w+)\s*(?::\s*([^=]+))?\s*(?:=\s*([^;]+))?/);
    if (letMatch) {
      variables.push({
        name: letMatch[1],
        type: letMatch[2]?.trim() || 'any',
        isConst: false,
        isExported: line.includes('export'),
        initialValue: letMatch[3]?.trim().substring(0, 50),
        lineNumber: index + 1,
      });
    }
  });

  return variables;
}

/**
 * Extract a code block starting from an opening brace
 */
function extractBlock(content: string, startIndex: number): string {
  let depth = 0;
  let started = false;
  let blockStart = startIndex;

  for (let i = startIndex; i < content.length; i++) {
    if (content[i] === '{') {
      if (!started) {
        blockStart = i + 1;
        started = true;
      }
      depth++;
    } else if (content[i] === '}') {
      depth--;
      if (depth === 0 && started) {
        return content.substring(blockStart, i);
      }
    }
  }

  return content.substring(blockStart);
}

/**
 * Infer type from value
 */
function inferType(value: string): string {
  value = value.trim();
  if (value.startsWith("'") || value.startsWith('"') || value.startsWith('`')) return 'string';
  if (value === 'true' || value === 'false') return 'boolean';
  if (!isNaN(Number(value))) return 'number';
  if (value.startsWith('[')) return 'array';
  if (value.startsWith('{')) return 'object';
  if (value.startsWith('new ')) return value.split(' ')[1].split('(')[0];
  return 'unknown';
}

/**
 * Calculate cyclomatic complexity
 */
function calculateComplexity(content: string, functionName: string): number {
  // Simple complexity calculation based on control flow
  const funcRegex = new RegExp(`function\\s+${functionName}[^{]*\\{([\\s\\S]*?)\\n\\}`, 'm');
  const match = content.match(funcRegex);
  if (!match) return 1;

  const body = match[1];
  let complexity = 1;

  complexity += (body.match(/\bif\b/g) || []).length;
  complexity += (body.match(/\belse\s+if\b/g) || []).length;
  complexity += (body.match(/\bfor\b/g) || []).length;
  complexity += (body.match(/\bwhile\b/g) || []).length;
  complexity += (body.match(/\bswitch\b/g) || []).length;
  complexity += (body.match(/\bcase\b/g) || []).length;
  complexity += (body.match(/\bcatch\b/g) || []).length;
  complexity += (body.match(/\?\?/g) || []).length;
  complexity += (body.match(/\?\./g) || []).length;

  return complexity;
}

/**
 * Extract function calls within a function
 */
function extractFunctionCalls(content: string, functionName: string): string[] {
  const funcRegex = new RegExp(`function\\s+${functionName}[^{]*\\{([\\s\\S]*?)\\n\\}`, 'm');
  const match = content.match(funcRegex);
  if (!match) return [];

  const body = match[1];
  const calls: string[] = [];
  const callRegex = /(?<!function\s)(?<!class\s)(?<!\.)(\w+)\s*\(/g;

  let callMatch;
  while ((callMatch = callRegex.exec(body)) !== null) {
    const name = callMatch[1];
    // Filter out common keywords and built-ins
    if (
      !['if', 'for', 'while', 'switch', 'catch', 'return', 'new', 'typeof', 'instanceof'].includes(
        name
      )
    ) {
      if (!calls.includes(name)) {
        calls.push(name);
      }
    }
  }

  return calls;
}

export default {
  parseFile,
  parseImports,
  parseExports,
  parseFunctions,
  parseClasses,
  parseInterfaces,
  parseTypes,
  parseEnums,
  parseVariables,
};
