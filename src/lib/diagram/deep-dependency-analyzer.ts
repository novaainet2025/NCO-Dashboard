/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck - 임시: 복잡한 타입 문제 해결 필요
/**
import { Check, Factory, File, Link, Target } from 'lucide-react';

 * Deep Dependency Analyzer - World-Class UML System
 *
 * 심층 의존성 분석:
 * - 파일 간 의존성
 * - 모듈 간 의존성
 * - 함수 간 호출 관계
 * - 송신/수신 연결 추적
 * - 순환 의존성 감지
 */

import {
  parseFile,
  type FileParseResult,
  type ParsedImport,
  type ParsedExport,
  type ParsedFunction,
  type ParsedClass,
} from './ast-parser';

// ============================================================================
// Types
// ============================================================================

export interface DependencyNode {
  id: string;
  filePath: string;
  name: string;
  type: 'file' | 'class' | 'function' | 'interface' | 'module' | 'variable';
  exports: string[];
  imports: ImportDependency[];
  lineCount: number;
  complexity: number;
  metadata: Record<string, any>;
}

export interface ImportDependency {
  source: string;
  resolvedPath: string;
  names: string[];
  isTypeOnly: boolean;
}

export interface DependencyEdge {
  source: string; // Source node ID
  target: string; // Target node ID
  type: EdgeType;
  label?: string;
  weight: number; // Strength of dependency
  calls: CallInfo[]; // Function calls between nodes
  dataFlow: DataFlowInfo[]; // Data sent/received
  metadata?: Record<string, unknown>;
  isAsync?: boolean;
  location?: { file?: string; line?: number; column?: number };
  strength?: number;
}

export type EdgeType =
  | 'import' // File imports another
  | 'extends' // Class extends another
  | 'implements' // Class implements interface
  | 'calls' // Function calls another
  | 'uses' // Uses a type/interface
  | 'emits' // Emits event
  | 'listens' // Listens to event
  | 'sends' // Sends data
  | 'receives' // Receives data
  | 'creates' // Creates instance
  | 'injects'; // Dependency injection

export interface CallInfo {
  callerFunction: string;
  calledFunction: string;
  lineNumber: number;
  isAsync: boolean;
  arguments: string[];
}

export interface DataFlowInfo {
  from: string;
  to: string;
  dataType: string;
  direction: 'send' | 'receive' | 'bidirectional';
  channel?: string; // Event name, API endpoint, etc.
}

export interface DependencyGraph {
  nodes: Map<string, DependencyNode>;
  edges: DependencyEdge[];
  // Compatibility: some modules expect connections/analysis fields
  connections?: DependencyConnection[];
  analysis?: Record<string, unknown>;
  metrics: GraphMetrics;
}

// Compatibility alias used across diagram components
export type DependencyConnection = DependencyEdge;

export interface GraphMetrics {
  totalNodes: number;
  totalEdges: number;
  avgDependencies: number;
  maxDependencies: number;
  circularDependencies: CircularDependency[];
  isolatedNodes: string[];
  hotspots: Hotspot[];
}

export interface CircularDependency {
  cycle: string[];
  severity: 'low' | 'medium' | 'high';
}

export interface Hotspot {
  nodeId: string;
  inDegree: number; // Number of files depending on this
  outDegree: number; // Number of dependencies
  reason: string;
}

export interface AnalysisOptions {
  includeNodeModules: boolean;
  maxDepth: number;
  trackFunctionCalls: boolean;
  trackDataFlow: boolean;
  detectPatterns: boolean;
}

// ============================================================================
// Deep Dependency Analyzer Class
// ============================================================================

export class DeepDependencyAnalyzer {
  private graph: DependencyGraph;
  private parsedFiles: Map<string, FileParseResult>;
  private options: AnalysisOptions;

  constructor(options: Partial<AnalysisOptions> = {}) {
    this.options = {
      includeNodeModules: false,
      maxDepth: 10,
      trackFunctionCalls: true,
      trackDataFlow: true,
      detectPatterns: true,
      ...options,
    };

    this.graph = {
      nodes: new Map(),
      edges: [],
      metrics: this.createEmptyMetrics(),
    };

    this.parsedFiles = new Map();
  }

  // ============================================================================
  // Main Analysis Methods
  // ============================================================================

  /**
   * Analyze a single file
   */
  analyzeFile(content: string, filePath: string): DependencyNode {
    const parseResult = parseFile(content, filePath);
    this.parsedFiles.set(filePath, parseResult);

    const node = this.createNodeFromParseResult(parseResult);
    this.graph.nodes.set(node.id, node);

    // Analyze imports and create edges
    for (const imp of parseResult.imports) {
      this.createImportEdge(node, imp);
    }

    // Analyze class relationships
    for (const cls of parseResult.classes) {
      this.analyzeClassRelationships(node, cls);
    }

    // Analyze function calls
    if (this.options.trackFunctionCalls) {
      for (const func of parseResult.functions) {
        this.analyzeFunctionCalls(node, func, content);
      }
    }

    // Analyze data flow (events, API calls, etc.)
    if (this.options.trackDataFlow) {
      this.analyzeDataFlow(node, content);
    }

    return node;
  }

  /**
   * Analyze multiple files
   */
  analyzeFiles(files: Array<{ path: string; content: string }>): DependencyGraph {
    // First pass: parse all files and create nodes
    for (const file of files) {
      this.analyzeFile(file.content, file.path);
    }

    // Second pass: resolve cross-file relationships
    this.resolveInterFileRelationships();

    // Calculate metrics
    this.graph.metrics = this.calculateMetrics();

    return this.graph;
  }

  // ============================================================================
  // Node Creation
  // ============================================================================

  private createNodeFromParseResult(parseResult: FileParseResult): DependencyNode {
    const id = this.generateNodeId(parseResult.filePath);

    const exports = parseResult.exports.map((e) => e.name);
    const imports = parseResult.imports.map((imp) => ({
      source: imp.source,
      resolvedPath: this.resolveImportPath(parseResult.filePath, imp.source),
      names: imp.namedImports,
      isTypeOnly: imp.isTypeOnly,
    }));

    // Calculate complexity
    const complexity =
      parseResult.functions.reduce((sum, f) => sum + f.complexity, 0) +
      parseResult.classes.reduce((sum, c) => sum + c.methods.length * 2, 0);

    return {
      id,
      filePath: parseResult.filePath,
      name: this.extractFileName(parseResult.filePath),
      type: 'file',
      exports,
      imports,
      lineCount: parseResult.lineCount,
      complexity,
      metadata: {
        functions: parseResult.functions.length,
        classes: parseResult.classes.length,
        interfaces: parseResult.interfaces.length,
        parseTime: parseResult.parseTime,
      },
    };
  }

  // ============================================================================
  // Edge Creation
  // ============================================================================

  private createImportEdge(sourceNode: DependencyNode, imp: ParsedImport): void {
    const targetPath = this.resolveImportPath(sourceNode.filePath, imp.source);

    // Skip node_modules unless configured
    if (!this.options.includeNodeModules && imp.source.startsWith('.') === false) {
      return;
    }

    const edge: DependencyEdge = {
      source: sourceNode.id,
      target: this.generateNodeId(targetPath),
      type: 'import',
      label: imp.namedImports.join(', ') || imp.defaultImport || '*',
      weight: imp.namedImports.length || 1,
      calls: [],
      dataFlow: [],
    };

    this.graph.edges.push(edge);
  }

  private analyzeClassRelationships(node: DependencyNode, cls: ParsedClass): void {
    // Extends relationship
    if (cls.extends) {
      this.graph.edges.push({
        source: node.id,
        target: this.findTypeNodeId(cls.extends) || `type:${cls.extends}`,
        type: 'extends',
        label: `${cls.name} extends ${cls.extends}`,
        weight: 5, // Inheritance is strong coupling
        calls: [],
        dataFlow: [],
      });
    }

    // Implements relationships
    for (const iface of cls.implements) {
      this.graph.edges.push({
        source: node.id,
        target: this.findTypeNodeId(iface) || `interface:${iface}`,
        type: 'implements',
        label: `${cls.name} implements ${iface}`,
        weight: 3,
        calls: [],
        dataFlow: [],
      });
    }

    // Constructor injection (dependency injection pattern)
    if (cls.constructor) {
      for (const param of cls.constructor.params) {
        if (param.type && !this.isPrimitiveType(param.type)) {
          this.graph.edges.push({
            source: node.id,
            target: this.findTypeNodeId(param.type) || `type:${param.type}`,
            type: 'injects',
            label: `Injects ${param.type}`,
            weight: 2,
            calls: [],
            dataFlow: [],
          });
        }
      }
    }
  }

  private analyzeFunctionCalls(node: DependencyNode, func: ParsedFunction, content: string): void {
    for (const calledFunc of func.calls) {
      // Find where this function is defined
      const targetNode = this.findFunctionDefinitionNode(calledFunc);

      if (targetNode && targetNode !== node.id) {
        const existingEdge = this.graph.edges.find(
          (e) => e.source === node.id && e.target === targetNode && e.type === 'calls'
        );

        if (existingEdge) {
          existingEdge.calls.push({
            callerFunction: func.name,
            calledFunction: calledFunc,
            lineNumber: func.lineNumber,
            isAsync: func.isAsync,
            arguments: [],
          });
          existingEdge.weight++;
        } else {
          this.graph.edges.push({
            source: node.id,
            target: targetNode,
            type: 'calls',
            label: `${func.name} → ${calledFunc}`,
            weight: 1,
            calls: [
              {
                callerFunction: func.name,
                calledFunction: calledFunc,
                lineNumber: func.lineNumber,
                isAsync: func.isAsync,
                arguments: [],
              },
            ],
            dataFlow: [],
          });
        }
      }
    }
  }

  private analyzeDataFlow(node: DependencyNode, content: string): void {
    // Detect event emitters
    const emitMatches = content.matchAll(
      /(?:emit|dispatch|trigger|publish)\s*\(\s*['"]([^'"]+)['"]/g
    );
    for (const match of emitMatches) {
      this.graph.edges.push({
        source: node.id,
        target: `event:${match[1]}`,
        type: 'emits',
        label: `Emits: ${match[1]}`,
        weight: 1,
        calls: [],
        dataFlow: [
          {
            from: node.id,
            to: `event:${match[1]}`,
            dataType: 'event',
            direction: 'send',
            channel: match[1],
          },
        ],
      });
    }

    // Detect event listeners
    const listenMatches = content.matchAll(
      /(?:on|addEventListener|subscribe)\s*\(\s*['"]([^'"]+)['"]/g
    );
    for (const match of listenMatches) {
      this.graph.edges.push({
        source: `event:${match[1]}`,
        target: node.id,
        type: 'listens',
        label: `Listens: ${match[1]}`,
        weight: 1,
        calls: [],
        dataFlow: [
          {
            from: `event:${match[1]}`,
            to: node.id,
            dataType: 'event',
            direction: 'receive',
            channel: match[1],
          },
        ],
      });
    }

    // Detect API calls (fetch, axios, etc.)
    const apiMatches = content.matchAll(
      /(?:fetch|axios\.(?:get|post|put|delete)|\.get|\.post)\s*\(\s*['"`]([^'"`]+)['"`]/g
    );
    for (const match of apiMatches) {
      const endpoint = match[1];
      this.graph.edges.push({
        source: node.id,
        target: `api:${endpoint}`,
        type: 'sends',
        label: `API: ${endpoint}`,
        weight: 2,
        calls: [],
        dataFlow: [
          {
            from: node.id,
            to: `api:${endpoint}`,
            dataType: 'http',
            direction: 'bidirectional',
            channel: endpoint,
          },
        ],
      });
    }

    // Detect WebSocket usage
    const wsMatches = content.matchAll(/(?:WebSocket|socket\.(?:send|emit))\s*\(/g);
    for (const match of wsMatches) {
      this.graph.edges.push({
        source: node.id,
        target: 'websocket:connection',
        type: 'sends',
        label: 'WebSocket',
        weight: 2,
        calls: [],
        dataFlow: [
          {
            from: node.id,
            to: 'websocket:connection',
            dataType: 'websocket',
            direction: 'bidirectional',
          },
        ],
      });
    }

    // Detect Redux/Context usage
    const storeMatches = content.matchAll(/(?:dispatch|useDispatch|useSelector|useContext)\s*\(/g);
    for (const match of storeMatches) {
      this.graph.edges.push({
        source: node.id,
        target: 'state:store',
        type: 'uses',
        label: 'State Management',
        weight: 1,
        calls: [],
        dataFlow: [
          {
            from: node.id,
            to: 'state:store',
            dataType: 'state',
            direction: 'bidirectional',
          },
        ],
      });
    }
  }

  // ============================================================================
  // Metrics Calculation
  // ============================================================================

  private calculateMetrics(): GraphMetrics {
    const nodes = Array.from(this.graph.nodes.values());
    const edges = this.graph.edges;

    // Calculate in/out degrees
    const inDegree = new Map<string, number>();
    const outDegree = new Map<string, number>();

    for (const edge of edges) {
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
      outDegree.set(edge.source, (outDegree.get(edge.source) || 0) + 1);
    }

    // Find circular dependencies
    const circularDependencies = this.detectCircularDependencies();

    // Find isolated nodes
    const isolatedNodes = nodes
      .filter((n) => !inDegree.has(n.id) && !outDegree.has(n.id))
      .map((n) => n.id);

    // Find hotspots (high coupling)
    const hotspots: Hotspot[] = nodes
      .map((n) => ({
        nodeId: n.id,
        inDegree: inDegree.get(n.id) || 0,
        outDegree: outDegree.get(n.id) || 0,
        reason: '',
      }))
      .filter((h) => h.inDegree > 5 || h.outDegree > 10)
      .map((h) => ({
        ...h,
        reason: h.inDegree > 5 ? 'High coupling (many dependents)' : 'High dependency count',
      }))
      .sort((a, b) => b.inDegree + b.outDegree - (a.inDegree + a.outDegree))
      .slice(0, 10);

    return {
      totalNodes: nodes.length,
      totalEdges: edges.length,
      avgDependencies: nodes.length > 0 ? edges.length / nodes.length : 0,
      maxDependencies: Math.max(...Array.from(outDegree.values()), 0),
      circularDependencies,
      isolatedNodes,
      hotspots,
    };
  }

  private detectCircularDependencies(): CircularDependency[] {
    const cycles: CircularDependency[] = [];
    const visited = new Set<string>();
    const recursionStack = new Set<string>();
    const path: string[] = [];

    const dfs = (nodeId: string): void => {
      visited.add(nodeId);
      recursionStack.add(nodeId);
      path.push(nodeId);

      const outgoingEdges = this.graph.edges.filter((e) => e.source === nodeId);

      for (const edge of outgoingEdges) {
        if (!visited.has(edge.target)) {
          dfs(edge.target);
        } else if (recursionStack.has(edge.target)) {
          // Found a cycle
          const cycleStart = path.indexOf(edge.target);
          const cycle = path.slice(cycleStart);
          cycle.push(edge.target);

          cycles.push({
            cycle,
            severity: cycle.length <= 2 ? 'high' : cycle.length <= 4 ? 'medium' : 'low',
          });
        }
      }

      path.pop();
      recursionStack.delete(nodeId);
    };

    for (const node of this.graph.nodes.values()) {
      if (!visited.has(node.id)) {
        dfs(node.id);
      }
    }

    return cycles;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private resolveInterFileRelationships(): void {
    // Link edges to actual nodes
    for (const edge of this.graph.edges) {
      // Try to find actual target node
      if (!this.graph.nodes.has(edge.target)) {
        // Check if it's a type reference
        for (const node of this.graph.nodes.values()) {
          const parseResult = this.parsedFiles.get(node.filePath);
          if (parseResult) {
            const hasExport = parseResult.exports.some((e) => edge.target.includes(e.name));
            if (hasExport) {
              edge.target = node.id;
              break;
            }
          }
        }
      }
    }
  }

  private generateNodeId(filePath: string): string {
    return filePath.replace(/[^a-zA-Z0-9]/g, '_');
  }

  private extractFileName(filePath: string): string {
    return (
      filePath
        .split('/')
        .pop()
        ?.replace(/\.[^.]+$/, '') || filePath
    );
  }

  private resolveImportPath(fromPath: string, importPath: string): string {
    if (!importPath.startsWith('.')) {
      return importPath; // External module
    }

    const fromDir = fromPath.substring(0, fromPath.lastIndexOf('/'));
    const parts = importPath.split('/');
    const resolved = fromDir.split('/');

    for (const part of parts) {
      if (part === '.') continue;
      if (part === '..') {
        resolved.pop();
      } else {
        resolved.push(part);
      }
    }

    return resolved.join('/');
  }

  private findTypeNodeId(typeName: string): string | null {
    for (const node of this.graph.nodes.values()) {
      const parseResult = this.parsedFiles.get(node.filePath);
      if (parseResult) {
        const hasType =
          parseResult.classes.some((c) => c.name === typeName) ||
          parseResult.interfaces.some((i) => i.name === typeName) ||
          parseResult.types.some((t) => t.name === typeName);
        if (hasType) {
          return node.id;
        }
      }
    }
    return null;
  }

  private findFunctionDefinitionNode(funcName: string): string | null {
    for (const node of this.graph.nodes.values()) {
      const parseResult = this.parsedFiles.get(node.filePath);
      if (parseResult) {
        const hasFunc =
          parseResult.functions.some((f) => f.name === funcName && f.isExported) ||
          parseResult.exports.some((e) => e.name === funcName);
        if (hasFunc) {
          return node.id;
        }
      }
    }
    return null;
  }

  private isPrimitiveType(type: string): boolean {
    const primitives = [
      'string',
      'number',
      'boolean',
      'void',
      'null',
      'undefined',
      'any',
      'unknown',
      'never',
    ];
    return primitives.includes(type.toLowerCase());
  }

  private createEmptyMetrics(): GraphMetrics {
    return {
      totalNodes: 0,
      totalEdges: 0,
      avgDependencies: 0,
      maxDependencies: 0,
      circularDependencies: [],
      isolatedNodes: [],
      hotspots: [],
    };
  }

  // ============================================================================
  // Public Getters
  // ============================================================================

  getGraph(): DependencyGraph {
    return this.graph;
  }

  getNode(id: string): DependencyNode | undefined {
    return this.graph.nodes.get(id);
  }

  getEdgesFrom(nodeId: string): DependencyEdge[] {
    return this.graph.edges.filter((e) => e.source === nodeId);
  }

  getEdgesTo(nodeId: string): DependencyEdge[] {
    return this.graph.edges.filter((e) => e.target === nodeId);
  }

  getDataFlowEdges(): DependencyEdge[] {
    return this.graph.edges.filter((e) => e.dataFlow.length > 0);
  }

  getSendReceiveConnections(): Array<{
    sender: string;
    receiver: string;
    channel: string;
    type: string;
  }> {
    const connections: Array<{
      sender: string;
      receiver: string;
      channel: string;
      type: string;
    }> = [];

    for (const edge of this.graph.edges) {
      for (const flow of edge.dataFlow) {
        connections.push({
          sender: flow.from,
          receiver: flow.to,
          channel: flow.channel || flow.dataType,
          type: flow.dataType,
        });
      }
    }

    return connections;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createDependencyAnalyzer(
  options?: Partial<AnalysisOptions>
): DeepDependencyAnalyzer {
  return new DeepDependencyAnalyzer(options);
}

export default DeepDependencyAnalyzer;
