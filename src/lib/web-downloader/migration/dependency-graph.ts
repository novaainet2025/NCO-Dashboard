/**
import { Import } from 'lucide-react';

 * Dependency Graph Generator - Phase 1-2
 *
 * 파일 간 import/export 관계 분석 및 의존성 그래프 생성
 * - 순환 의존성 감지
 * - 변환 순서 결정
 * - 영향 범위 분석
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface DependencyNode {
  id: string;
  path: string;
  relativePath: string;
  imports: ImportInfo[];
  exports: ExportInfo[];
  dependencies: string[]; // 이 파일이 의존하는 파일 ID들
  dependents: string[];   // 이 파일에 의존하는 파일 ID들
  depth: number;          // 루트에서의 깊이
  isEntryPoint: boolean;
}

export interface ImportInfo {
  source: string;           // import 경로
  resolvedPath: string;     // 실제 파일 경로
  isExternal: boolean;      // 외부 패키지 여부
  importType: 'default' | 'named' | 'namespace' | 'side-effect' | 'dynamic';
  specifiers: string[];     // import된 이름들
  line: number;
}

export interface ExportInfo {
  name: string;
  type: 'default' | 'named' | 're-export';
  line: number;
}

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  entryPoints: string[];
  externalDependencies: Set<string>;
  circularDependencies: string[][];
  stats: {
    totalNodes: number;
    totalEdges: number;
    maxDepth: number;
    avgDependencies: number;
  };
}

export interface GraphOptions {
  extensions?: string[];
  excludePatterns?: RegExp[];
  resolveAliases?: Record<string, string>;
  onProgress?: (current: number, total: number, file: string) => void;
}

// ============================================
// Constants
// ============================================

const DEFAULT_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'];

const IMPORT_PATTERNS = {
  // import x from 'y'
  defaultImport: /import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g,
  // import { x, y } from 'z'
  namedImport: /import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g,
  // import * as x from 'y'
  namespaceImport: /import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g,
  // import 'x' (side effect)
  sideEffectImport: /import\s+['"]([^'"]+)['"]/g,
  // import('x') (dynamic)
  dynamicImport: /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  // require('x')
  requireImport: /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
};

const EXPORT_PATTERNS = {
  // export default x
  defaultExport: /export\s+default\s+/g,
  // export { x, y }
  namedExport: /export\s+\{([^}]+)\}/g,
  // export const/let/var/function/class x
  declarationExport: /export\s+(const|let|var|function|class|interface|type|enum)\s+(\w+)/g,
  // export * from 'x'
  reExport: /export\s+\*\s+from\s+['"]([^'"]+)['"]/g,
};

// ============================================
// Dependency Graph Builder
// ============================================

export class DependencyGraphBuilder {
  private options: Required<GraphOptions>;
  private graph: DependencyGraph;

  constructor(options: GraphOptions = {}) {
    this.options = {
      extensions: options.extensions || DEFAULT_EXTENSIONS,
      excludePatterns: options.excludePatterns || [/node_modules/, /\.next/, /\.git/],
      resolveAliases: options.resolveAliases || { '@/': 'src/' },
      onProgress: options.onProgress || (() => {}),
    };

    this.graph = {
      nodes: new Map(),
      entryPoints: [],
      externalDependencies: new Set(),
      circularDependencies: [],
      stats: {
        totalNodes: 0,
        totalEdges: 0,
        maxDepth: 0,
        avgDependencies: 0,
      },
    };
  }

  /**
   * 프로젝트 의존성 그래프 빌드
   */
  async build(projectPath: string): Promise<DependencyGraph> {
    // 1. 파일 수집
    const files = this.collectFiles(projectPath);
    const total = files.length;

    // 2. 각 파일의 import/export 분석
    for (let i = 0; i < files.length; i++) {
      const filePath = files[i];
      this.options.onProgress(i + 1, total, filePath);

      const node = this.analyzeFile(filePath, projectPath);
      this.graph.nodes.set(node.id, node);
    }

    // 3. 의존성 관계 연결
    this.linkDependencies(projectPath);

    // 4. 깊이 계산 및 진입점 식별
    this.calculateDepths();

    // 5. 순환 의존성 감지
    this.detectCircularDependencies();

    // 6. 통계 계산
    this.calculateStats();

    return this.graph;
  }

  /**
   * 파일 분석
   */
  private analyzeFile(filePath: string, basePath: string): DependencyNode {
    const content = fs.readFileSync(filePath, 'utf-8');
    const relativePath = path.relative(basePath, filePath);
    const id = this.pathToId(relativePath);

    const imports = this.extractImports(content, filePath, basePath);
    const exports = this.extractExports(content);

    return {
      id,
      path: filePath,
      relativePath,
      imports,
      exports,
      dependencies: [],
      dependents: [],
      depth: -1,
      isEntryPoint: false,
    };
  }

  /**
   * Import 추출
   */
  private extractImports(content: string, filePath: string, basePath: string): ImportInfo[] {
    const imports: ImportInfo[] = [];
    const lines = content.split('\n');

    // Default imports
    let match;
    const defaultPattern = /import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g;
    while ((match = defaultPattern.exec(content)) !== null) {
      const [, specifier, source] = match;
      const line = this.getLineNumber(content, match.index);
      imports.push(this.createImportInfo(source, 'default', [specifier], line, filePath, basePath));
    }

    // Named imports
    const namedPattern = /import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g;
    while ((match = namedPattern.exec(content)) !== null) {
      const [, specifiersStr, source] = match;
      const specifiers = specifiersStr.split(',').map(s => s.trim().split(/\s+as\s+/)[0].trim());
      const line = this.getLineNumber(content, match.index);
      imports.push(this.createImportInfo(source, 'named', specifiers, line, filePath, basePath));
    }

    // Namespace imports
    const namespacePattern = /import\s+\*\s+as\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g;
    while ((match = namespacePattern.exec(content)) !== null) {
      const [, specifier, source] = match;
      const line = this.getLineNumber(content, match.index);
      imports.push(this.createImportInfo(source, 'namespace', [specifier], line, filePath, basePath));
    }

    // Side effect imports
    const sideEffectPattern = /^import\s+['"]([^'"]+)['"];?\s*$/gm;
    while ((match = sideEffectPattern.exec(content)) !== null) {
      const [, source] = match;
      const line = this.getLineNumber(content, match.index);
      imports.push(this.createImportInfo(source, 'side-effect', [], line, filePath, basePath));
    }

    // Dynamic imports
    const dynamicPattern = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = dynamicPattern.exec(content)) !== null) {
      const [, source] = match;
      const line = this.getLineNumber(content, match.index);
      imports.push(this.createImportInfo(source, 'dynamic', [], line, filePath, basePath));
    }

    return imports;
  }

  /**
   * Import 정보 생성
   */
  private createImportInfo(
    source: string,
    importType: ImportInfo['importType'],
    specifiers: string[],
    line: number,
    filePath: string,
    basePath: string
  ): ImportInfo {
    const isExternal = !source.startsWith('.') && !source.startsWith('@/') && !source.startsWith('~/');
    let resolvedPath = '';

    if (!isExternal) {
      resolvedPath = this.resolvePath(source, filePath, basePath);
    } else {
      this.graph.externalDependencies.add(source.split('/')[0]);
    }

    return {
      source,
      resolvedPath,
      isExternal,
      importType,
      specifiers,
      line,
    };
  }

  /**
   * Export 추출
   */
  private extractExports(content: string): ExportInfo[] {
    const exports: ExportInfo[] = [];

    // Default export
    if (/export\s+default\s+/.test(content)) {
      const match = content.match(/export\s+default\s+/);
      exports.push({
        name: 'default',
        type: 'default',
        line: match ? this.getLineNumber(content, match.index!) : 0,
      });
    }

    // Named exports (declarations)
    const declPattern = /export\s+(const|let|var|function|class|interface|type|enum)\s+(\w+)/g;
    let match;
    while ((match = declPattern.exec(content)) !== null) {
      const [, , name] = match;
      exports.push({
        name,
        type: 'named',
        line: this.getLineNumber(content, match.index),
      });
    }

    // Named exports (object style)
    const namedPattern = /export\s+\{([^}]+)\}/g;
    while ((match = namedPattern.exec(content)) !== null) {
      const [, names] = match;
      const line = this.getLineNumber(content, match.index);
      names.split(',').forEach(n => {
        const name = n.trim().split(/\s+as\s+/)[0].trim();
        if (name) {
          exports.push({ name, type: 'named', line });
        }
      });
    }

    // Re-exports
    const reExportPattern = /export\s+\*\s+from\s+['"]([^'"]+)['"]/g;
    while ((match = reExportPattern.exec(content)) !== null) {
      exports.push({
        name: '*',
        type: 're-export',
        line: this.getLineNumber(content, match.index),
      });
    }

    return exports;
  }

  /**
   * 의존성 링크 연결
   */
  private linkDependencies(basePath: string): void {
    for (const [id, node] of Array.from(this.graph.nodes.entries())) {
      for (const imp of node.imports) {
        if (!imp.isExternal && imp.resolvedPath) {
          const depId = this.pathToId(path.relative(basePath, imp.resolvedPath));
          const depNode = this.graph.nodes.get(depId);

          if (depNode) {
            if (!node.dependencies.includes(depId)) {
              node.dependencies.push(depId);
            }
            if (!depNode.dependents.includes(id)) {
              depNode.dependents.push(id);
            }
          }
        }
      }
    }
  }

  /**
   * 깊이 계산 및 진입점 식별
   */
  private calculateDepths(): void {
    // 진입점 식별 (다른 파일에서 import되지 않는 파일)
    for (const [id, node] of Array.from(this.graph.nodes.entries())) {
      if (node.dependents.length === 0) {
        node.isEntryPoint = true;
        this.graph.entryPoints.push(id);
      }
    }

    // BFS로 깊이 계산
    const queue: { id: string; depth: number }[] = [];
    for (const entryId of this.graph.entryPoints) {
      queue.push({ id: entryId, depth: 0 });
    }

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      const node = this.graph.nodes.get(id);

      if (node && (node.depth === -1 || depth < node.depth)) {
        node.depth = depth;
        this.graph.stats.maxDepth = Math.max(this.graph.stats.maxDepth, depth);

        for (const depId of node.dependencies) {
          queue.push({ id: depId, depth: depth + 1 });
        }
      }
    }

    // 아직 깊이가 -1인 노드들 (순환 의존성에 있는 경우)
    for (const node of Array.from(this.graph.nodes.values())) {
      if (node.depth === -1) {
        node.depth = this.graph.stats.maxDepth + 1;
      }
    }
  }

  /**
   * 순환 의존성 감지
   */
  private detectCircularDependencies(): void {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const cycles: string[][] = [];

    const dfs = (id: string, path: string[]): void => {
      visited.add(id);
      recursionStack.add(id);
      path.push(id);

      const node = this.graph.nodes.get(id);
      if (node) {
        for (const depId of node.dependencies) {
          if (!visited.has(depId)) {
            dfs(depId, [...path]);
          } else if (recursionStack.has(depId)) {
            // 순환 감지
            const cycleStart = path.indexOf(depId);
            const cycle = path.slice(cycleStart);
            cycle.push(depId); // 완전한 순환을 위해 시작점 추가
            cycles.push(cycle);
          }
        }
      }

      recursionStack.delete(id);
    };

    for (const id of Array.from(this.graph.nodes.keys())) {
      if (!visited.has(id)) {
        dfs(id, []);
      }
    }

    this.graph.circularDependencies = cycles;
  }

  /**
   * 통계 계산
   */
  private calculateStats(): void {
    let totalEdges = 0;
    for (const node of Array.from(this.graph.nodes.values())) {
      totalEdges += node.dependencies.length;
    }

    this.graph.stats = {
      totalNodes: this.graph.nodes.size,
      totalEdges,
      maxDepth: this.graph.stats.maxDepth,
      avgDependencies: this.graph.nodes.size > 0 ? totalEdges / this.graph.nodes.size : 0,
    };
  }

  /**
   * 경로 해석
   */
  private resolvePath(source: string, fromFile: string, basePath: string): string {
    let resolvedSource = source;

    // 알리아스 해석
    for (const [alias, replacement] of Object.entries(this.options.resolveAliases)) {
      if (source.startsWith(alias)) {
        resolvedSource = source.replace(alias, replacement);
        return this.findFile(path.join(basePath, resolvedSource));
      }
    }

    // 상대 경로 해석
    if (source.startsWith('.')) {
      const dir = path.dirname(fromFile);
      return this.findFile(path.join(dir, source));
    }

    return '';
  }

  /**
   * 파일 찾기 (확장자 자동 추가)
   */
  private findFile(basePath: string): string {
    // 정확한 경로
    if (fs.existsSync(basePath) && fs.statSync(basePath).isFile()) {
      return basePath;
    }

    // 확장자 추가
    for (const ext of this.options.extensions) {
      const withExt = basePath + ext;
      if (fs.existsSync(withExt)) {
        return withExt;
      }
    }

    // index 파일
    for (const ext of this.options.extensions) {
      const indexFile = path.join(basePath, `index${ext}`);
      if (fs.existsSync(indexFile)) {
        return indexFile;
      }
    }

    return '';
  }

  /**
   * 파일 수집
   */
  private collectFiles(dirPath: string): string[] {
    const files: string[] = [];

    const traverse = (currentPath: string) => {
      if (this.options.excludePatterns.some(p => p.test(currentPath))) return;

      const stat = fs.statSync(currentPath);
      if (stat.isDirectory()) {
        fs.readdirSync(currentPath).forEach(entry => {
          traverse(path.join(currentPath, entry));
        });
      } else if (stat.isFile()) {
        const ext = path.extname(currentPath);
        if (this.options.extensions.includes(ext)) {
          files.push(currentPath);
        }
      }
    };

    traverse(dirPath);
    return files;
  }

  /**
   * 경로를 ID로 변환
   */
  private pathToId(relativePath: string): string {
    return relativePath.replace(/\\/g, '/').replace(/\.[^.]+$/, '');
  }

  /**
   * 라인 번호 계산
   */
  private getLineNumber(content: string, index: number): number {
    return content.substring(0, index).split('\n').length;
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 의존성 그래프 빌드 (간편 함수)
 */
export async function buildDependencyGraph(
  projectPath: string,
  options?: GraphOptions
): Promise<DependencyGraph> {
  const builder = new DependencyGraphBuilder(options);
  return builder.build(projectPath);
}

/**
 * 그래프를 JSON으로 직렬화
 */
export function serializeGraph(graph: DependencyGraph): string {
  const serializable = {
    nodes: Array.from(graph.nodes.entries()),
    entryPoints: graph.entryPoints,
    externalDependencies: Array.from(graph.externalDependencies),
    circularDependencies: graph.circularDependencies,
    stats: graph.stats,
  };
  return JSON.stringify(serializable, null, 2);
}

/**
 * JSON에서 그래프 역직렬화
 */
export function deserializeGraph(json: string): DependencyGraph {
  const data = JSON.parse(json);
  return {
    nodes: new Map(data.nodes),
    entryPoints: data.entryPoints,
    externalDependencies: new Set(data.externalDependencies),
    circularDependencies: data.circularDependencies,
    stats: data.stats,
  };
}

/**
 * 변환 순서 계산 (토폴로지 정렬)
 */
export function getConversionOrder(graph: DependencyGraph): string[] {
  const order: string[] = [];
  const visited = new Set<string>();

  // 깊이가 깊은 것부터 (리프 노드부터)
  const sorted = Array.from(graph.nodes.values())
    .sort((a, b) => b.depth - a.depth);

  for (const node of sorted) {
    if (!visited.has(node.id)) {
      order.push(node.id);
      visited.add(node.id);
    }
  }

  return order;
}

/**
 * 영향 받는 파일 찾기
 */
export function getAffectedFiles(graph: DependencyGraph, fileId: string): string[] {
  const affected = new Set<string>();
  const queue = [fileId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = graph.nodes.get(current);

    if (node) {
      for (const dependent of node.dependents) {
        if (!affected.has(dependent)) {
          affected.add(dependent);
          queue.push(dependent);
        }
      }
    }
  }

  return Array.from(affected);
}
