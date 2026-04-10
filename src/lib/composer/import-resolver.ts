/**
import { Check, File, Group, Merge, Replace } from 'lucide-react';

 * Import Resolver
 * Auto-generates import statements, resolves relative paths,
 * handles TypeScript path aliases, and updates barrel files (index.ts)
 */

import * as path from 'path';
import * as ts from 'typescript';

export interface ImportStatement {
  source: string;
  defaultImport?: string;
  namedImports?: string[];
  namespaceImport?: string;
  isTypeOnly?: boolean;
}

export interface ResolvedImport {
  statement: string;
  source: string;
  specifiers: string[];
}

export interface BarrelExport {
  filePath: string;
  exportName: string;
  isDefault: boolean;
  isTypeOnly: boolean;
}

export interface PathAlias {
  alias: string;
  target: string;
}

export class ImportResolver {
  private baseDir: string;
  private pathAliases: Map<string, string>;
  private tsConfig: ts.ParsedCommandLine | null = null;

  constructor(baseDir: string, pathAliases?: Record<string, string>) {
    this.baseDir = path.resolve(baseDir);
    this.pathAliases = new Map(Object.entries(pathAliases || {}));
    this.loadTsConfig();
  }

  /**
   * Generate import statement from import info
   */
  generateImportStatement(importInfo: ImportStatement): string {
    const parts: string[] = [];

    // Type-only import
    const typeOnly = importInfo.isTypeOnly ? 'type ' : '';

    // Default import
    if (importInfo.defaultImport) {
      parts.push(importInfo.defaultImport);
    }

    // Named imports
    if (importInfo.namedImports && importInfo.namedImports.length > 0) {
      const named = importInfo.namedImports.join(', ');
      parts.push(`{ ${named} }`);
    }

    // Namespace import
    if (importInfo.namespaceImport) {
      parts.push(`* as ${importInfo.namespaceImport}`);
    }

    const specifiers = parts.join(', ');
    return `import ${typeOnly}${specifiers} from '${importInfo.source}';`;
  }

  /**
   * Resolve relative path between two files
   */
  resolveRelativePath(fromFile: string, toFile: string): string {
    const from = path.resolve(this.baseDir, fromFile);
    const to = path.resolve(this.baseDir, toFile);

    const fromDir = path.dirname(from);
    let relativePath = path.relative(fromDir, to);

    // Remove extension
    relativePath = this.removeExtension(relativePath);

    // Ensure it starts with ./ or ../
    if (!relativePath.startsWith('.')) {
      relativePath = './' + relativePath;
    }

    // Normalize path separators
    relativePath = relativePath.split(path.sep).join('/');

    return relativePath;
  }

  /**
   * Resolve path using TypeScript path aliases
   */
  resolveWithAlias(filePath: string): string | null {
    const resolved = path.resolve(this.baseDir, filePath);

    for (const [alias, target] of this.pathAliases) {
      const targetPath = path.resolve(this.baseDir, target);
      if (resolved.startsWith(targetPath)) {
        const relative = path.relative(targetPath, resolved);
        const aliasPath = alias.replace('/*', '') + '/' + relative;
        return this.removeExtension(aliasPath).split(path.sep).join('/');
      }
    }

    return null;
  }

  /**
   * Generate import statement with optimal path resolution
   */
  generateOptimalImport(
    fromFile: string,
    toFile: string,
    imports: { default?: string; named?: string[]; namespace?: string },
    options: { preferAlias?: boolean; isTypeOnly?: boolean } = {}
  ): string {
    const { preferAlias = true, isTypeOnly = false } = options;

    // Try alias first if preferred
    let source: string;
    if (preferAlias) {
      const aliasPath = this.resolveWithAlias(toFile);
      source = aliasPath || this.resolveRelativePath(fromFile, toFile);
    } else {
      source = this.resolveRelativePath(fromFile, toFile);
    }

    return this.generateImportStatement({
      source,
      defaultImport: imports.default,
      namedImports: imports.named,
      namespaceImport: imports.namespace,
      isTypeOnly,
    });
  }

  /**
   * Parse existing import statements from source code
   */
  parseImports(sourceCode: string): ResolvedImport[] {
    const sourceFile = ts.createSourceFile(
      'temp.ts',
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    const imports: ResolvedImport[] = [];

    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node)) {
        const moduleSpecifier = node.moduleSpecifier;
        if (ts.isStringLiteral(moduleSpecifier)) {
          const specifiers: string[] = [];
          const importClause = node.importClause;

          if (importClause) {
            if (importClause.name) {
              specifiers.push(importClause.name.text);
            }
            if (importClause.namedBindings) {
              if (ts.isNamedImports(importClause.namedBindings)) {
                importClause.namedBindings.elements.forEach(element => {
                  specifiers.push(element.name.text);
                });
              } else if (ts.isNamespaceImport(importClause.namedBindings)) {
                specifiers.push(importClause.namedBindings.name.text);
              }
            }
          }

          imports.push({
            statement: node.getText(sourceFile),
            source: moduleSpecifier.text,
            specifiers,
          });
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return imports;
  }

  /**
   * Merge duplicate imports from the same source
   */
  mergeImports(imports: ImportStatement[]): ImportStatement[] {
    const merged = new Map<string, ImportStatement>();

    for (const imp of imports) {
      const existing = merged.get(imp.source);
      if (existing) {
        // Merge named imports
        if (imp.namedImports) {
          existing.namedImports = [
            ...(existing.namedImports || []),
            ...imp.namedImports,
          ];
          // Remove duplicates
          existing.namedImports = Array.from(new Set(existing.namedImports));
        }
        // Keep first default import
        if (imp.defaultImport && !existing.defaultImport) {
          existing.defaultImport = imp.defaultImport;
        }
        // Keep first namespace import
        if (imp.namespaceImport && !existing.namespaceImport) {
          existing.namespaceImport = imp.namespaceImport;
        }
        // Type-only if all are type-only
        existing.isTypeOnly = existing.isTypeOnly && imp.isTypeOnly;
      } else {
        merged.set(imp.source, { ...imp });
      }
    }

    return Array.from(merged.values());
  }

  /**
   * Sort imports by convention (external, then internal, alphabetically)
   */
  sortImports(imports: ImportStatement[]): ImportStatement[] {
    return imports.sort((a, b) => {
      const aIsExternal = !a.source.startsWith('.');
      const bIsExternal = !b.source.startsWith('.');

      // External imports first
      if (aIsExternal && !bIsExternal) return -1;
      if (!aIsExternal && bIsExternal) return 1;

      // Then alphabetically
      return a.source.localeCompare(b.source);
    });
  }

  /**
   * Generate barrel file (index.ts) content
   */
  generateBarrelFile(exports: BarrelExport[]): string {
    const lines: string[] = [];
    const groupedByFile = new Map<string, BarrelExport[]>();

    // Group exports by file
    for (const exp of exports) {
      const existing = groupedByFile.get(exp.filePath) || [];
      existing.push(exp);
      groupedByFile.set(exp.filePath, existing);
    }

    // Generate export statements
    for (const [filePath, fileExports] of groupedByFile) {
      const relativePath = this.removeExtension(
        filePath.startsWith('.') ? filePath : './' + filePath
      );

      const namedExports = fileExports.filter(e => !e.isDefault);
      const defaultExport = fileExports.find(e => e.isDefault);

      if (namedExports.length > 0) {
        const names = namedExports.map(e => e.exportName).join(', ');
        const typeOnly = namedExports.every(e => e.isTypeOnly) ? 'type ' : '';
        lines.push(`export ${typeOnly}{ ${names} } from '${relativePath}';`);
      }

      if (defaultExport) {
        lines.push(
          `export { default as ${defaultExport.exportName} } from '${relativePath}';`
        );
      }
    }

    return lines.join('\n') + '\n';
  }

  /**
   * Update existing barrel file with new exports
   */
  async updateBarrelFile(
    barrelPath: string,
    newExports: BarrelExport[]
  ): Promise<string> {
    let existingContent = '';
    try {
      const fs = await import('fs/promises');
      existingContent = await fs.readFile(barrelPath, 'utf-8');
    } catch {
      // File doesn't exist, create new
    }

    const existingImports = this.parseImports(existingContent);
    const existingExports = this.parseBarrelExports(existingContent);

    // Merge with new exports
    const allExports = [...existingExports, ...newExports];

    // Remove duplicates
    const uniqueExports = this.deduplicateExports(allExports);

    return this.generateBarrelFile(uniqueExports);
  }

  /**
   * Parse barrel file exports
   */
  private parseBarrelExports(content: string): BarrelExport[] {
    const exports: BarrelExport[] = [];
    const sourceFile = ts.createSourceFile(
      'temp.ts',
      content,
      ts.ScriptTarget.Latest,
      true
    );

    const visit = (node: ts.Node): void => {
      if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
        const moduleSpecifier = node.moduleSpecifier;
        if (ts.isStringLiteral(moduleSpecifier)) {
          const filePath = moduleSpecifier.text;

          if (node.exportClause && ts.isNamedExports(node.exportClause)) {
            node.exportClause.elements.forEach(element => {
              exports.push({
                filePath,
                exportName: element.name.text,
                isDefault: false,
                isTypeOnly: element.isTypeOnly,
              });
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return exports;
  }

  /**
   * Remove duplicate exports
   */
  private deduplicateExports(exports: BarrelExport[]): BarrelExport[] {
    const seen = new Set<string>();
    const unique: BarrelExport[] = [];

    for (const exp of exports) {
      const key = `${exp.filePath}:${exp.exportName}:${exp.isDefault}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(exp);
      }
    }

    return unique;
  }

  /**
   * Remove file extension
   */
  private removeExtension(filePath: string): string {
    return filePath.replace(/\.(ts|tsx|js|jsx)$/, '');
  }

  /**
   * Load TypeScript configuration
   */
  private loadTsConfig(): void {
    try {
      const configPath = ts.findConfigFile(
        this.baseDir,
        ts.sys.fileExists,
        'tsconfig.json'
      );

      if (configPath) {
        const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
        this.tsConfig = ts.parseJsonConfigFileContent(
          configFile.config,
          ts.sys,
          path.dirname(configPath)
        );

        // Extract path aliases from tsconfig
        if (this.tsConfig.options.paths) {
          for (const [alias, targets] of Object.entries(
            this.tsConfig.options.paths
          )) {
            if (targets.length > 0) {
              this.pathAliases.set(alias, targets[0]);
            }
          }
        }
      }
    } catch (error) {
      // [REMOVED] console.warn('Failed to load tsconfig.json:', error);
    }
  }

  /**
   * Get all configured path aliases
   */
  getPathAliases(): PathAlias[] {
    return Array.from(this.pathAliases.entries()).map(([alias, target]) => ({
      alias,
      target,
    }));
  }

  /**
   * Add a new path alias
   */
  addPathAlias(alias: string, target: string): void {
    this.pathAliases.set(alias, target);
  }

  /**
   * Remove a path alias
   */
  removePathAlias(alias: string): void {
    this.pathAliases.delete(alias);
  }

  /**
   * Check if a path is an external module
   */
  isExternalModule(modulePath: string): boolean {
    return !modulePath.startsWith('.') && !modulePath.startsWith('/');
  }

  /**
   * Organize imports in source code
   */
  organizeImports(sourceCode: string): string {
    const imports = this.parseImports(sourceCode);
    const importStatements = imports.map(imp => ({
      source: imp.source,
      namedImports: imp.specifiers,
    }));

    const merged = this.mergeImports(importStatements);
    const sorted = this.sortImports(merged);
    const generated = sorted.map(imp => this.generateImportStatement(imp));

    // Replace old imports with organized ones
    const sourceFile = ts.createSourceFile(
      'temp.ts',
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    let result = sourceCode;
    const importRanges: { start: number; end: number }[] = [];

    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node)) {
        importRanges.push({
          start: node.getStart(sourceFile),
          end: node.getEnd(),
        });
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);

    // Remove old imports (in reverse order to maintain positions)
    importRanges.reverse().forEach(range => {
      result = result.slice(0, range.start) + result.slice(range.end);
    });

    // Add organized imports at the top
    const organizedImports = generated.join('\n') + '\n\n';
    result = organizedImports + result.trim();

    return result;
  }
}

/**
 * Create an import resolver instance
 */
export function createImportResolver(
  baseDir: string,
  pathAliases?: Record<string, string>
): ImportResolver {
  return new ImportResolver(baseDir, pathAliases);
}
