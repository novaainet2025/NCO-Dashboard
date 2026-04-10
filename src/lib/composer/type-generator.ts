/**
import { Check } from 'lucide-react';

 * Type Generator
 * Generates TypeScript type definitions, infers types from code,
 * creates interface stubs, and handles generic types.
 */

import * as ts from 'typescript';

export interface TypeDefinition {
  name: string;
  kind: 'interface' | 'type' | 'enum' | 'class';
  properties?: PropertyDefinition[];
  generics?: string[];
  extends?: string[];
  implements?: string[];
  body?: string;
}

export interface PropertyDefinition {
  name: string;
  type: string;
  optional?: boolean;
  readonly?: boolean;
  description?: string;
}

export interface InferredType {
  value: unknown;
  type: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface GenericConstraint {
  name: string;
  constraint?: string;
  default?: string;
}

export class TypeGenerator {
  private checker: ts.TypeChecker | null = null;

  /**
   * Generate interface from object structure
   */
  generateInterface(
    name: string,
    properties: PropertyDefinition[],
    options: {
      generics?: GenericConstraint[];
      extends?: string[];
      exported?: boolean;
    } = {}
  ): string {
    const { generics = [], extends: extendsTypes = [], exported = true } = options;

    const lines: string[] = [];

    // Export keyword
    if (exported) {
      lines.push('export ');
    }

    // Interface declaration
    lines.push(`interface ${name}`);

    // Generics
    if (generics.length > 0) {
      const genericStr = generics
        .map(g => {
          let str = g.name;
          if (g.constraint) str += ` extends ${g.constraint}`;
          if (g.default) str += ` = ${g.default}`;
          return str;
        })
        .join(', ');
      lines.push(`<${genericStr}>`);
    }

    // Extends
    if (extendsTypes.length > 0) {
      lines.push(` extends ${extendsTypes.join(', ')}`);
    }

    lines.push(' {\n');

    // Properties
    for (const prop of properties) {
      if (prop.description) {
        lines.push(`  /** ${prop.description} */\n`);
      }
      const readonly = prop.readonly ? 'readonly ' : '';
      const optional = prop.optional ? '?' : '';
      lines.push(`  ${readonly}${prop.name}${optional}: ${prop.type};\n`);
    }

    lines.push('}\n');

    return lines.join('');
  }

  /**
   * Generate type alias
   */
  generateTypeAlias(
    name: string,
    type: string,
    options: {
      generics?: GenericConstraint[];
      exported?: boolean;
      description?: string;
    } = {}
  ): string {
    const { generics = [], exported = true, description } = options;

    const lines: string[] = [];

    if (description) {
      lines.push(`/** ${description} */\n`);
    }

    if (exported) {
      lines.push('export ');
    }

    lines.push(`type ${name}`);

    if (generics.length > 0) {
      const genericStr = generics
        .map(g => {
          let str = g.name;
          if (g.constraint) str += ` extends ${g.constraint}`;
          if (g.default) str += ` = ${g.default}`;
          return str;
        })
        .join(', ');
      lines.push(`<${genericStr}>`);
    }

    lines.push(` = ${type};\n`);

    return lines.join('');
  }

  /**
   * Generate enum definition
   */
  generateEnum(
    name: string,
    members: Array<{ name: string; value?: string | number }>,
    options: { exported?: boolean; const?: boolean } = {}
  ): string {
    const { exported = true, const: isConst = false } = options;

    const lines: string[] = [];

    if (exported) {
      lines.push('export ');
    }

    if (isConst) {
      lines.push('const ');
    }

    lines.push(`enum ${name} {\n`);

    for (let i = 0; i < members.length; i++) {
      const member = members[i];
      const value = member.value !== undefined ? ` = ${JSON.stringify(member.value)}` : '';
      const comma = i < members.length - 1 ? ',' : '';
      lines.push(`  ${member.name}${value}${comma}\n`);
    }

    lines.push('}\n');

    return lines.join('');
  }

  /**
   * Infer type from JavaScript value
   */
  inferType(value: unknown): InferredType {
    if (value === null) {
      return { value, type: 'null', confidence: 'high' };
    }

    if (value === undefined) {
      return { value, type: 'undefined', confidence: 'high' };
    }

    const primitiveType = typeof value;

    if (primitiveType === 'boolean') {
      return { value, type: 'boolean', confidence: 'high' };
    }

    if (primitiveType === 'number') {
      return { value, type: 'number', confidence: 'high' };
    }

    if (primitiveType === 'string') {
      return { value, type: 'string', confidence: 'high' };
    }

    if (primitiveType === 'function') {
      return { value, type: 'Function', confidence: 'low' };
    }

    if (Array.isArray(value)) {
      if (value.length === 0) {
        return { value, type: 'unknown[]', confidence: 'low' };
      }

      // Infer array element type
      const elementTypes = new Set(value.map(v => this.inferType(v).type));
      if (elementTypes.size === 1) {
        const elementType = Array.from(elementTypes)[0];
        return { value, type: `${elementType}[]`, confidence: 'high' };
      } else {
        const unionType = Array.from(elementTypes).join(' | ');
        return { value, type: `(${unionType})[]`, confidence: 'medium' };
      }
    }

    if (primitiveType === 'object') {
      // Check for specific object types
      if (value instanceof Date) {
        return { value, type: 'Date', confidence: 'high' };
      }

      if (value instanceof RegExp) {
        return { value, type: 'RegExp', confidence: 'high' };
      }

      if (value instanceof Map) {
        return { value, type: 'Map<unknown, unknown>', confidence: 'low' };
      }

      if (value instanceof Set) {
        return { value, type: 'Set<unknown>', confidence: 'low' };
      }

      // Plain object - create interface structure
      return { value, type: 'object', confidence: 'medium' };
    }

    return { value, type: 'unknown', confidence: 'low' };
  }

  /**
   * Infer interface from object
   */
  inferInterface(name: string, obj: Record<string, unknown>): string {
    const properties: PropertyDefinition[] = [];

    for (const [key, value] of Object.entries(obj)) {
      const inferred = this.inferType(value);
      properties.push({
        name: key,
        type: inferred.type,
        optional: false,
      });
    }

    return this.generateInterface(name, properties);
  }

  /**
   * Generate interface stub from TypeScript type
   */
  generateInterfaceStub(
    sourceCode: string,
    typeName: string
  ): string | null {
    const sourceFile = ts.createSourceFile(
      'temp.ts',
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    let result: string | null = null;

    const visit = (node: ts.Node): void => {
      if (ts.isTypeAliasDeclaration(node) && node.name.text === typeName) {
        result = this.convertTypeAliasToInterface(node, sourceFile);
      } else if (
        ts.isInterfaceDeclaration(node) &&
        node.name.text === typeName
      ) {
        result = node.getText(sourceFile);
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return result;
  }

  /**
   * Convert type alias to interface
   */
  private convertTypeAliasToInterface(
    node: ts.TypeAliasDeclaration,
    sourceFile: ts.SourceFile
  ): string {
    const name = node.name.text;
    const type = node.type;

    if (ts.isTypeLiteralNode(type)) {
      const properties: PropertyDefinition[] = [];

      for (const member of type.members) {
        if (ts.isPropertySignature(member) && member.name) {
          const propName = member.name.getText(sourceFile);
          const propType = member.type
            ? member.type.getText(sourceFile)
            : 'unknown';
          properties.push({
            name: propName,
            type: propType,
            optional: member.questionToken !== undefined,
          });
        }
      }

      return this.generateInterface(name, properties);
    }

    return `// Cannot convert ${name} to interface`;
  }

  /**
   * Generate utility types
   */
  generateUtilityType(
    name: string,
    baseType: string,
    utility: 'Partial' | 'Required' | 'Readonly' | 'Pick' | 'Omit' | 'Record',
    options?: { keys?: string[]; keyType?: string; valueType?: string }
  ): string {
    let type: string;

    switch (utility) {
      case 'Partial':
        type = `Partial<${baseType}>`;
        break;
      case 'Required':
        type = `Required<${baseType}>`;
        break;
      case 'Readonly':
        type = `Readonly<${baseType}>`;
        break;
      case 'Pick':
        if (!options?.keys || options.keys.length === 0) {
          throw new Error('Pick utility requires keys');
        }
        type = `Pick<${baseType}, ${options.keys.map(k => `'${k}'`).join(' | ')}>`;
        break;
      case 'Omit':
        if (!options?.keys || options.keys.length === 0) {
          throw new Error('Omit utility requires keys');
        }
        type = `Omit<${baseType}, ${options.keys.map(k => `'${k}'`).join(' | ')}>`;
        break;
      case 'Record':
        if (!options?.keyType || !options?.valueType) {
          throw new Error('Record utility requires keyType and valueType');
        }
        type = `Record<${options.keyType}, ${options.valueType}>`;
        break;
      default:
        throw new Error(`Unknown utility type: ${utility}`);
    }

    return this.generateTypeAlias(name, type);
  }

  /**
   * Generate union type
   */
  generateUnionType(
    name: string,
    types: string[],
    options: { exported?: boolean } = {}
  ): string {
    const unionType = types.join(' | ');
    return this.generateTypeAlias(name, unionType, options);
  }

  /**
   * Generate intersection type
   */
  generateIntersectionType(
    name: string,
    types: string[],
    options: { exported?: boolean } = {}
  ): string {
    const intersectionType = types.join(' & ');
    return this.generateTypeAlias(name, intersectionType, options);
  }

  /**
   * Generate generic function signature
   */
  generateFunctionSignature(
    name: string,
    parameters: Array<{ name: string; type: string; optional?: boolean }>,
    returnType: string,
    options: {
      generics?: GenericConstraint[];
      async?: boolean;
      exported?: boolean;
    } = {}
  ): string {
    const { generics = [], async = false, exported = true } = options;

    const lines: string[] = [];

    if (exported) {
      lines.push('export ');
    }

    if (async) {
      lines.push('async ');
    }

    lines.push(`function ${name}`);

    // Generics
    if (generics.length > 0) {
      const genericStr = generics
        .map(g => {
          let str = g.name;
          if (g.constraint) str += ` extends ${g.constraint}`;
          if (g.default) str += ` = ${g.default}`;
          return str;
        })
        .join(', ');
      lines.push(`<${genericStr}>`);
    }

    // Parameters
    const params = parameters
      .map(p => {
        const optional = p.optional ? '?' : '';
        return `${p.name}${optional}: ${p.type}`;
      })
      .join(', ');
    lines.push(`(${params})`);

    // Return type
    lines.push(`: ${returnType}`);

    return lines.join('');
  }

  /**
   * Extract type definitions from source code
   */
  extractTypeDefinitions(sourceCode: string): TypeDefinition[] {
    const sourceFile = ts.createSourceFile(
      'temp.ts',
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    const definitions: TypeDefinition[] = [];

    const visit = (node: ts.Node): void => {
      if (ts.isInterfaceDeclaration(node)) {
        definitions.push(this.extractInterface(node, sourceFile));
      } else if (ts.isTypeAliasDeclaration(node)) {
        definitions.push(this.extractTypeAlias(node, sourceFile));
      } else if (ts.isEnumDeclaration(node)) {
        definitions.push(this.extractEnum(node, sourceFile));
      } else if (ts.isClassDeclaration(node)) {
        definitions.push(this.extractClass(node, sourceFile));
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return definitions;
  }

  private extractInterface(
    node: ts.InterfaceDeclaration,
    sourceFile: ts.SourceFile
  ): TypeDefinition {
    const properties: PropertyDefinition[] = [];

    for (const member of node.members) {
      if (ts.isPropertySignature(member) && member.name) {
        properties.push({
          name: member.name.getText(sourceFile),
          type: member.type ? member.type.getText(sourceFile) : 'unknown',
          optional: member.questionToken !== undefined,
          readonly: member.modifiers?.some(
            m => m.kind === ts.SyntaxKind.ReadonlyKeyword
          ),
        });
      }
    }

    const generics = node.typeParameters?.map(tp => tp.name.text) || [];
    const extendsTypes =
      node.heritageClauses
        ?.flatMap(hc => hc.types.map(t => t.expression.getText(sourceFile))) ||
      [];

    return {
      name: node.name.text,
      kind: 'interface',
      properties,
      generics,
      extends: extendsTypes,
    };
  }

  private extractTypeAlias(
    node: ts.TypeAliasDeclaration,
    sourceFile: ts.SourceFile
  ): TypeDefinition {
    const generics = node.typeParameters?.map(tp => tp.name.text) || [];

    return {
      name: node.name.text,
      kind: 'type',
      generics,
      body: node.type.getText(sourceFile),
    };
  }

  private extractEnum(
    node: ts.EnumDeclaration,
    sourceFile: ts.SourceFile
  ): TypeDefinition {
    return {
      name: node.name.text,
      kind: 'enum',
      body: node.members.map(m => m.getText(sourceFile)).join(', '),
    };
  }

  private extractClass(
    node: ts.ClassDeclaration,
    sourceFile: ts.SourceFile
  ): TypeDefinition {
    const properties: PropertyDefinition[] = [];

    for (const member of node.members) {
      if (ts.isPropertyDeclaration(member) && member.name) {
        properties.push({
          name: member.name.getText(sourceFile),
          type: member.type ? member.type.getText(sourceFile) : 'unknown',
          readonly: member.modifiers?.some(
            m => m.kind === ts.SyntaxKind.ReadonlyKeyword
          ),
        });
      }
    }

    const generics = node.typeParameters?.map(tp => tp.name.text) || [];
    const extendsTypes = node.heritageClauses
      ?.filter(hc => hc.token === ts.SyntaxKind.ExtendsKeyword)
      .flatMap(hc => hc.types.map(t => t.expression.getText(sourceFile))) || [];
    const implementsTypes = node.heritageClauses
      ?.filter(hc => hc.token === ts.SyntaxKind.ImplementsKeyword)
      .flatMap(hc => hc.types.map(t => t.expression.getText(sourceFile))) || [];

    return {
      name: node.name?.text || 'Anonymous',
      kind: 'class',
      properties,
      generics,
      extends: extendsTypes,
      implements: implementsTypes,
    };
  }

  /**
   * Generate type guards
   */
  generateTypeGuard(typeName: string, properties: string[]): string {
    const lines: string[] = [];

    lines.push(`export function is${typeName}(obj: unknown): obj is ${typeName} {\n`);
    lines.push(`  if (typeof obj !== 'object' || obj === null) return false;\n`);
    lines.push(`  const candidate = obj as Record<string, unknown>;\n`);

    for (const prop of properties) {
      lines.push(`  if (!('${prop}' in candidate)) return false;\n`);
    }

    lines.push(`  return true;\n`);
    lines.push('}\n');

    return lines.join('');
  }
}

/**
 * Create a type generator instance
 */
export function createTypeGenerator(): TypeGenerator {
  return new TypeGenerator();
}
