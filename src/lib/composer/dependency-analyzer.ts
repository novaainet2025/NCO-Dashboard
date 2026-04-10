/**
import { Check } from 'lucide-react';

 * Dependency Analyzer
 * Analyzes imports/exports between files, builds dependency graphs,
 * detects circular dependencies, and determines generation order.
 */

import * as ts from 'typescript';
import * as path from 'path';

export interface DependencyNode {
  filePath: string;
  imports: Set<string>;
  exports: Set<string>;
  dependencies: Set<string>;
  dependents: Set<string>;
}

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: Map<string, Set<string>>;
}

export interface ImportInfo {
  source: string;
  specifiers: string[];
  isTypeOnly: boolean;
  isDefault: boolean;
}

export interface ExportInfo {
  name: string;
  isDefault: boolean;
  isTypeOnly: boolean;
}

export interface AnalysisResult {
  graph: DependencyGraph;
  generationOrder: string[];
  circularDependencies: string[][];
  orphanedFiles: string[];
}

export class DependencyAnalyzer {
  private graph: DependencyGraph;
  private baseDir: string;
  private pathAliases: Map<string, string>;

  constructor(baseDir: string, pathAliases?: Record<string, string>) {
    this.baseDir = path.resolve(baseDir);
    this.graph = {
      nodes: new Map(),
      edges: new Map(),
    };
    this.pathAliases = new Map(Object.entries(pathAliases || {}));
  }

  /**
   * Analyze a single file and extract its dependencies
   */
  async analyzeFile(filePath: string): Promise<DependencyNode> {
    const absolutePath = path.resolve(this.baseDir, filePath);
    const sourceCode = await this.readFile(absolutePath);
    const sourceFile = ts.createSourceFile(
      filePath,
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    const node: DependencyNode = {
      filePath: absolutePath,
      imports: new Set(),
      exports: new Set(),
      dependencies: new Set(),
      dependents: new Set(),
    };

    // Extract imports
    const imports = this.extractImports(sourceFile);
    imports.forEach(imp => {
      const resolvedPath = this.resolveImportPath(imp.source, absolutePath);
      if (resolvedPath) {
        node.imports.add(imp.source);
        node.dependencies.add(resolvedPath);
      }
    });

    // Extract exports
    const exports = this.extractExports(sourceFile);
    exports.forEach(exp => {
      node.exports.add(exp.name);
    });

    return node;
  }

  /**
   * Build dependency graph from multiple files
   */
  async buildGraph(filePaths: string[]): Promise<DependencyGraph> {
    // Analyze all files
    const analysisPromises = filePaths.map(fp => this.analyzeFile(fp));
    const nodes = await Promise.all(analysisPromises);

    // Build graph
    for (const node of nodes) {
      this.graph.nodes.set(node.filePath, node);
      this.graph.edges.set(node.filePath, new Set(node.dependencies));

      // Update dependents
      for (const dep of node.dependencies) {
        const depNode = this.graph.nodes.get(dep);
        if (depNode) {
          depNode.dependents.add(node.filePath);
        }
      }
    }

    return this.graph;
  }

  /**
   * Determine the order in which files should be generated
   * Uses topological sort (Kahn's algorithm)
   */
  determineGenerationOrder(): string[] {
    const inDegree = new Map<string, number>();
    const queue: string[] = [];
    const order: string[] = [];

    // Calculate in-degrees
    for (const [filePath, node] of this.graph.nodes) {
      inDegree.set(filePath, node.dependencies.size);
      if (node.dependencies.size === 0) {
        queue.push(filePath);
      }
    }

    // Process nodes with no dependencies first
    while (queue.length > 0) {
      const current = queue.shift()!;
      order.push(current);

      const node = this.graph.nodes.get(current);
      if (!node) continue;

      // Reduce in-degree for dependents
      for (const dependent of node.dependents) {
        const degree = inDegree.get(dependent)! - 1;
        inDegree.set(dependent, degree);
        if (degree === 0) {
          queue.push(dependent);
        }
      }
    }

    // If not all nodes are processed, there are circular dependencies
    if (order.length !== this.graph.nodes.size) {
      // [REMOVED] console.warn('Circular dependencies detected. Generation order may be incomplete.');
    }

    return order;
  }

  /**
   * Detect circular dependencies using DFS
   */
  detectCircularDependencies(): string[][] {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const cycles: string[][] = [];

    const dfs = (node: string, path: string[]): void => {
      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      const dependencies = this.graph.edges.get(node) || new Set();
      for (const dep of dependencies) {
        if (!visited.has(dep)) {
          dfs(dep, [...path]);
        } else if (recursionStack.has(dep)) {
          // Circular dependency detected
          const cycleStart = path.indexOf(dep);
          if (cycleStart !== -1) {
            cycles.push([...path.slice(cycleStart), dep]);
          }
        }
      }

      recursionStack.delete(node);
    };

    for (const node of this.graph.nodes.keys()) {
      if (!visited.has(node)) {
        dfs(node, []);
      }
    }

    return this.deduplicateCycles(cycles);
  }

  /**
   * Find orphaned files (no dependencies and no dependents)
   */
  findOrphanedFiles(): string[] {
    const orphaned: string[] = [];

    for (const [filePath, node] of this.graph.nodes) {
      if (node.dependencies.size === 0 && node.dependents.size === 0) {
        orphaned.push(filePath);
      }
    }

    return orphaned;
  }

  /**
   * Perform complete analysis
   */
  async analyze(filePaths: string[]): Promise<AnalysisResult> {
    await this.buildGraph(filePaths);

    return {
      graph: this.graph,
      generationOrder: this.determineGenerationOrder(),
      circularDependencies: this.detectCircularDependencies(),
      orphanedFiles: this.findOrphanedFiles(),
    };
  }

  /**
   * Extract import declarations from source file
   */
  private extractImports(sourceFile: ts.SourceFile): ImportInfo[] {
    const imports: ImportInfo[] = [];

    const visit = (node: ts.Node): void => {
      if (ts.isImportDeclaration(node)) {
        const moduleSpecifier = node.moduleSpecifier;
        if (ts.isStringLiteral(moduleSpecifier)) {
          const importClause = node.importClause;
          const specifiers: string[] = [];
          let isDefault = false;

          if (importClause) {
            // Default import
            if (importClause.name) {
              specifiers.push(importClause.name.text);
              isDefault = true;
            }

            // Named imports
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
            source: moduleSpecifier.text,
            specifiers,
            isTypeOnly: node.importClause?.isTypeOnly || false,
            isDefault,
          });
        }
      }

      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return imports;
  }

  /**
   * Extract export declarations from source file
   */
  private extractExports(sourceFile: ts.SourceFile): ExportInfo[] {
    const exports: ExportInfo[] = [];

    const visit = (node: ts.Node): void => {
      // Export declarations
      if (ts.isExportDeclaration(node)) {
        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          node.exportClause.elements.forEach(element => {
            exports.push({
              name: element.name.text,
              isDefault: false,
              isTypeOnly: element.isTypeOnly,
            });
          });
        }
      }

      // Export assignments (default exports)
      if (ts.isExportAssignment(node)) {
        exports.push({
          name: 'default',
          isDefault: true,
          isTypeOnly: false,
        });
      }

      // Variable/function/class declarations with export modifier
      if (
        (ts.isVariableStatement(node) ||
          ts.isFunctionDeclaration(node) ||
          ts.isClassDeclaration(node) ||
          ts.isInterfaceDeclaration(node) ||
          ts.isTypeAliasDeclaration(node)) &&
        node.modifiers
      ) {
        const hasExport = node.modifiers.some(
          mod => mod.kind === ts.SyntaxKind.ExportKeyword
        );
        const isDefault = node.modifiers.some(
          mod => mod.kind === ts.SyntaxKind.DefaultKeyword
        );

        if (hasExport) {
          if (ts.isVariableStatement(node)) {
            node.declarationList.declarations.forEach(decl => {
              if (ts.isIdentifier(decl.name)) {
                exports.push({
                  name: decl.name.text,
                  isDefault,
                  isTypeOnly: false,
                });
              }
            });
          } else if (node.name && ts.isIdentifier(node.name)) {
            exports.push({
              name: node.name.text,
              isDefault,
              isTypeOnly:
                ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node),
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
   * Resolve import path to absolute path
   */
  private resolveImportPath(importPath: string, fromFile: string): string | null {
    // Skip node_modules
    if (!importPath.startsWith('.') && !importPath.startsWith('/')) {
      // Check if it's a path alias
      for (const [alias, target] of this.pathAliases) {
        if (importPath.startsWith(alias)) {
          const resolved = importPath.replace(alias, target);
          return path.resolve(this.baseDir, resolved);
        }
      }
      return null; // External module
    }

    // Resolve relative path
    const dir = path.dirname(fromFile);
    const resolved = path.resolve(dir, importPath);

    // Try adding extensions
    const extensions = ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];
    for (const ext of extensions) {
      const withExt = resolved + ext;
      if (this.fileExists(withExt)) {
        return withExt;
      }
    }

    return resolved;
  }

  /**
   * Remove duplicate cycles (same cycle but different starting points)
   */
  private deduplicateCycles(cycles: string[][]): string[][] {
    const unique: string[][] = [];
    const seen = new Set<string>();

    for (const cycle of cycles) {
      const normalized = this.normalizeCycle(cycle);
      const key = normalized.join('->');
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(cycle);
      }
    }

    return unique;
  }

  /**
   * Normalize cycle by rotating to start with smallest element
   */
  private normalizeCycle(cycle: string[]): string[] {
    if (cycle.length === 0) return cycle;
    const minIndex = cycle.indexOf(
      cycle.reduce((min, curr) => (curr < min ? curr : min))
    );
    return [...cycle.slice(minIndex), ...cycle.slice(0, minIndex)];
  }

  /**
   * Read file contents (stub - should be implemented with actual fs operations)
   */
  private async readFile(filePath: string): Promise<string> {
    // In a real implementation, use fs.promises.readFile
    const fs = await import('fs/promises');
    return fs.readFile(filePath, 'utf-8');
  }

  /**
   * Check if file exists (stub - should be implemented with actual fs operations)
   */
  private fileExists(filePath: string): boolean {
    // In a real implementation, use fs.existsSync
    try {
      const fs = require('fs');
      return fs.existsSync(filePath);
    } catch {
      return false;
    }
  }

  /**
   * Get dependency chain for a specific file
   */
  getDependencyChain(filePath: string): string[] {
    const chain: string[] = [];
    const visited = new Set<string>();

    const traverse = (current: string): void => {
      if (visited.has(current)) return;
      visited.add(current);
      chain.push(current);

      const node = this.graph.nodes.get(current);
      if (node) {
        for (const dep of node.dependencies) {
          traverse(dep);
        }
      }
    };

    traverse(path.resolve(this.baseDir, filePath));
    return chain;
  }

  /**
   * Get files that depend on a specific file
   */
  getDependents(filePath: string): string[] {
    const absolutePath = path.resolve(this.baseDir, filePath);
    const node = this.graph.nodes.get(absolutePath);
    return node ? Array.from(node.dependents) : [];
  }

  /**
   * Clear the graph
   */
  clear(): void {
    this.graph.nodes.clear();
    this.graph.edges.clear();
  }
}

/**
 * Create a dependency analyzer instance
 */
export function createDependencyAnalyzer(
  baseDir: string,
  pathAliases?: Record<string, string>
): DependencyAnalyzer {
  return new DependencyAnalyzer(baseDir, pathAliases);
}
