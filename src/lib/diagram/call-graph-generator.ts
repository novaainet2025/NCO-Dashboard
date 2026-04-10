/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck - 임시: 복잡한 타입 문제 해결 필요
/**
import { Check, Group, Merge, Scan } from 'lucide-react';

 * Call Graph Generator - World-Class UML System
 * Task 1-3: Tracks function calls, event emissions, API calls, and all send/receive connections
 *
 * Features:
 * - Function call tracking (sync/async)
 * - Event emission/listener mapping
 * - API call tracking (fetch, axios, WebSocket)
 * - Message passing (postMessage, IPC)
 * - Callback chain analysis
 * - Promise/async flow tracking
 */

import type { ExtractedFunction, ExtractedClass } from './ast-parser';
import type { DependencyConnection } from './deep-dependency-analyzer';

// ============================================================================
// Types
// ============================================================================

export interface CallNode {
  id: string;
  name: string;
  type: 'function' | 'method' | 'callback' | 'event-handler' | 'api-handler';
  filePath: string;
  line: number;
  column: number;
  isAsync: boolean;
  isExported: boolean;
  parameters: ParameterInfo[];
  returnType: string;
  complexity: number;
  documentation?: string;
}

export interface ParameterInfo {
  name: string;
  type: string;
  isOptional: boolean;
  defaultValue?: string;
  description?: string;
}

export interface CallEdge {
  id: string;
  source: string; // CallNode id
  target: string; // CallNode id
  type: CallType;
  isAsync: boolean;
  condition?: string; // Conditional call (inside if/switch)
  loopContext?: string; // Inside loop (for/while/map/forEach)
  errorHandling?: 'try-catch' | 'promise-catch' | 'none';
  metadata: CallMetadata;
}

export type CallType =
  | 'direct' // Direct function call
  | 'method' // Method call on object
  | 'callback' // Passed as callback
  | 'promise-then' // .then() chain
  | 'promise-catch' // .catch() handler
  | 'await' // await expression
  | 'event-emit' // Event emission
  | 'event-listen' // Event listener
  | 'api-request' // HTTP/API request
  | 'websocket-send' // WebSocket send
  | 'websocket-receive' // WebSocket receive
  | 'ipc-send' // IPC message send
  | 'ipc-receive' // IPC message receive
  | 'broadcast' // Broadcast message
  | 'subscription' // Observable subscription
  | 'scheduled' // setTimeout/setInterval
  | 'animation-frame'; // requestAnimationFrame

export interface CallMetadata {
  arguments?: string[];
  returnValue?: string;
  eventName?: string;
  apiEndpoint?: string;
  httpMethod?: string;
  channel?: string;
  delay?: number;
}

export interface CallChain {
  id: string;
  name: string;
  type: 'sync' | 'async' | 'mixed';
  nodes: string[]; // Ordered CallNode ids
  edges: string[]; // Ordered CallEdge ids
  entryPoint: string;
  exitPoints: string[];
  hasLoop: boolean;
  hasError: boolean;
  maxDepth: number;
}

export interface EventFlow {
  eventName: string;
  emitters: EmitterInfo[];
  listeners: ListenerInfo[];
  propagation: 'bubble' | 'capture' | 'none';
  isCustomEvent: boolean;
}

export interface EmitterInfo {
  nodeId: string;
  filePath: string;
  line: number;
  method: string; // emit, dispatch, trigger, etc.
  payload?: string;
}

export interface ListenerInfo {
  nodeId: string;
  filePath: string;
  line: number;
  method: string; // on, addEventListener, subscribe, etc.
  handler: string;
}

export interface APIConnection {
  id: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'WS' | 'SSE';
  callers: APICallerInfo[];
  handlers?: APIHandlerInfo[];
  isExternal: boolean;
  authentication?: string;
}

export interface APICallerInfo {
  nodeId: string;
  filePath: string;
  line: number;
  library: 'fetch' | 'axios' | 'got' | 'request' | 'websocket' | 'sse' | 'unknown';
  errorHandling: boolean;
}

export interface APIHandlerInfo {
  nodeId: string;
  filePath: string;
  line: number;
  framework: 'express' | 'fastify' | 'koa' | 'next' | 'unknown';
  middleware: string[];
}

export interface CallGraph {
  nodes: Map<string, CallNode>;
  edges: Map<string, CallEdge>;
  chains: CallChain[];
  events: EventFlow[];
  apis: APIConnection[];
  metadata: CallGraphMetadata;
}

export interface CallGraphMetadata {
  totalNodes: number;
  totalEdges: number;
  totalChains: number;
  maxChainDepth: number;
  asyncRatio: number;
  eventCount: number;
  apiCount: number;
  hotspots: HotspotInfo[];
  orphans: string[]; // Functions never called
  sinks: string[]; // Functions that don't call anything
}

export interface HotspotInfo {
  nodeId: string;
  name: string;
  incomingCalls: number;
  outgoingCalls: number;
  reason: string;
}

// ============================================================================
// Pattern Definitions
// ============================================================================

const EVENT_EMIT_PATTERNS = [
  { pattern: /\.emit\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'emit' },
  { pattern: /\.dispatch\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'dispatch' },
  {
    pattern: /\.dispatchEvent\s*\(\s*new\s+\w+Event\s*\(\s*['"`]([^'"`]+)['"`]/,
    method: 'dispatchEvent',
  },
  { pattern: /\.trigger\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'trigger' },
  { pattern: /\.fire\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'fire' },
  { pattern: /\.publish\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'publish' },
  { pattern: /\.broadcast\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'broadcast' },
  { pattern: /\.send\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'send' },
];

const EVENT_LISTEN_PATTERNS = [
  { pattern: /\.on\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'on' },
  { pattern: /\.once\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'once' },
  {
    pattern: /\.addEventListener\s*\(\s*['"`]([^'"`]+)['"`]/,
    method: 'addEventListener',
  },
  {
    pattern: /\.addListener\s*\(\s*['"`]([^'"`]+)['"`]/,
    method: 'addListener',
  },
  { pattern: /\.subscribe\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'subscribe' },
  { pattern: /\.watch\s*\(\s*['"`]([^'"`]+)['"`]/, method: 'watch' },
];

const API_CALL_PATTERNS = [
  { pattern: /fetch\s*\(\s*['"`]([^'"`]+)['"`]/, library: 'fetch' as const },
  {
    pattern: /axios\.(get|post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/,
    library: 'axios' as const,
  },
  {
    pattern: /axios\s*\(\s*\{[^}]*url:\s*['"`]([^'"`]+)['"`]/,
    library: 'axios' as const,
  },
  { pattern: /got\s*\(\s*['"`]([^'"`]+)['"`]/, library: 'got' as const },
  {
    pattern: /request\s*\(\s*['"`]([^'"`]+)['"`]/,
    library: 'request' as const,
  },
  {
    pattern: /new\s+WebSocket\s*\(\s*['"`]([^'"`]+)['"`]/,
    library: 'websocket' as const,
  },
  {
    pattern: /new\s+EventSource\s*\(\s*['"`]([^'"`]+)['"`]/,
    library: 'sse' as const,
  },
];

const API_HANDLER_PATTERNS = [
  {
    pattern: /app\.(get|post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/,
    framework: 'express' as const,
  },
  {
    pattern: /router\.(get|post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/,
    framework: 'express' as const,
  },
  {
    pattern: /fastify\.(get|post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/,
    framework: 'fastify' as const,
  },
];

const ASYNC_PATTERNS = [/async\s+function/, /async\s*\(/, /=\s*async\s*\(/, /=\s*async\s+function/];

const CALLBACK_PATTERNS = [
  /\.(then|catch|finally)\s*\(/,
  /\.map\s*\(/,
  /\.forEach\s*\(/,
  /\.filter\s*\(/,
  /\.reduce\s*\(/,
  /\.find\s*\(/,
  /setTimeout\s*\(/,
  /setInterval\s*\(/,
  /setImmediate\s*\(/,
  /process\.nextTick\s*\(/,
  /requestAnimationFrame\s*\(/,
];

// ============================================================================
// Call Graph Generator Class
// ============================================================================

export class CallGraphGenerator {
  private nodes: Map<string, CallNode> = new Map();
  private edges: Map<string, CallEdge> = new Map();
  private chains: CallChain[] = [];
  private events: Map<string, EventFlow> = new Map();
  private apis: Map<string, APIConnection> = new Map();
  private nodeIdCounter = 0;
  private edgeIdCounter = 0;

  /**
   * Generate call graph from extracted functions and classes
   */
  generateFromExtracted(
    functions: ExtractedFunction[],
    classes: ExtractedClass[],
    connections: DependencyConnection[]
  ): CallGraph {
    // Step 1: Create nodes for all functions
    this.createFunctionNodes(functions);

    // Step 2: Create nodes for all class methods
    this.createMethodNodes(classes);

    // Step 3: Analyze connections and create edges
    this.analyzeConnections(connections);

    // Step 4: Detect event flows
    this.detectEventFlows(functions, classes);

    // Step 5: Detect API connections
    this.detectAPIConnections(functions, classes);

    // Step 6: Build call chains
    this.buildCallChains();

    // Step 7: Calculate metadata
    const metadata = this.calculateMetadata();

    return {
      nodes: this.nodes,
      edges: this.edges,
      chains: this.chains,
      events: Array.from(this.events.values()),
      apis: Array.from(this.apis.values()),
      metadata,
    };
  }

  /**
   * Generate call graph directly from source code
   */
  generateFromSource(sourceCode: string, filePath: string): CallGraph {
    // Parse source for function calls
    const functionCalls = this.extractFunctionCalls(sourceCode, filePath);
    const eventPatterns = this.extractEventPatterns(sourceCode, filePath);
    const apiPatterns = this.extractAPIPatterns(sourceCode, filePath);

    // Create nodes and edges
    functionCalls.forEach((call) => {
      this.addCallEdge(call);
    });

    eventPatterns.forEach((event) => {
      this.addEventFlow(event);
    });

    apiPatterns.forEach((api) => {
      this.addAPIConnection(api);
    });

    // Build chains and metadata
    this.buildCallChains();
    const metadata = this.calculateMetadata();

    return {
      nodes: this.nodes,
      edges: this.edges,
      chains: this.chains,
      events: Array.from(this.events.values()),
      apis: Array.from(this.apis.values()),
      metadata,
    };
  }

  private createFunctionNodes(functions: ExtractedFunction[]): void {
    functions.forEach((func) => {
      const node: CallNode = {
        id: this.generateNodeId(),
        name: func.name,
        type: 'function',
        filePath: func.location.filePath,
        line: func.location.startLine,
        column: func.location.startColumn,
        isAsync: func.isAsync,
        isExported: func.isExported,
        parameters: func.parameters.map((p) => ({
          name: p.name,
          type: p.type,
          isOptional: p.isOptional,
          defaultValue: p.defaultValue,
        })),
        returnType: func.returnType,
        complexity: func.complexity || 1,
        documentation: func.jsDoc,
      };
      this.nodes.set(node.id, node);
    });
  }

  private createMethodNodes(classes: ExtractedClass[]): void {
    classes.forEach((cls) => {
      cls.methods.forEach((method) => {
        const node: CallNode = {
          id: this.generateNodeId(),
          name: `${cls.name}.${method.name}`,
          type: 'method',
          filePath: cls.location.filePath,
          line: method.location?.startLine || cls.location.startLine,
          column: method.location?.startColumn || cls.location.startColumn,
          isAsync: method.isAsync,
          isExported: cls.isExported,
          parameters: method.parameters.map((p) => ({
            name: p.name,
            type: p.type,
            isOptional: p.isOptional,
            defaultValue: p.defaultValue,
          })),
          returnType: method.returnType,
          complexity: method.complexity || 1,
          documentation: method.jsDoc,
        };
        this.nodes.set(node.id, node);
      });
    });
  }

  private analyzeConnections(connections: DependencyConnection[]): void {
    connections.forEach((conn) => {
      if (conn.type === 'calls') {
        const sourceNode = this.findNodeByName(conn.source);
        const targetNode = this.findNodeByName(conn.target);

        if (sourceNode && targetNode) {
          const edge: CallEdge = {
            id: this.generateEdgeId(),
            source: sourceNode.id,
            target: targetNode.id,
            type: this.determineCallType(conn),
            isAsync: conn.isAsync || false,
            metadata: {
              arguments: conn.metadata?.args as string[] | undefined,
            },
          };
          this.edges.set(edge.id, edge);
        }
      } else if (conn.type === 'emits' || conn.type === 'listens') {
        this.processEventConnection(conn);
      } else if (conn.type === 'sends' || conn.type === 'receives') {
        this.processMessageConnection(conn);
      }
    });
  }

  private determineCallType(conn: DependencyConnection): CallType {
    if (conn.isAsync) {
      return conn.metadata?.isAwait ? 'await' : 'promise-then';
    }
    if (conn.metadata?.isCallback) {
      return 'callback';
    }
    if (conn.metadata?.isMethod) {
      return 'method';
    }
    return 'direct';
  }

  private processEventConnection(conn: DependencyConnection): void {
    const eventName = conn.target;
    let flow = this.events.get(eventName);

    if (!flow) {
      flow = {
        eventName,
        emitters: [],
        listeners: [],
        propagation: 'none',
        isCustomEvent: true,
      };
      this.events.set(eventName, flow);
    }

    const node = this.findNodeByName(conn.source);
    if (!node) return;

    if (conn.type === 'emits') {
      flow.emitters.push({
        nodeId: node.id,
        filePath: node.filePath,
        line: conn.location?.line || node.line,
        method: (conn.metadata?.method as string) || 'emit',
        payload: conn.metadata?.payload as string | undefined,
      });
    } else {
      flow.listeners.push({
        nodeId: node.id,
        filePath: node.filePath,
        line: conn.location?.line || node.line,
        method: (conn.metadata?.method as string) || 'on',
        handler: (conn.metadata?.handler as string) || 'anonymous',
      });
    }
  }

  private processMessageConnection(conn: DependencyConnection): void {
    const channel = (conn.metadata?.channel as string) || conn.target;
    const apiId = `msg:${channel}`;

    let api = this.apis.get(apiId);
    if (!api) {
      api = {
        id: apiId,
        endpoint: channel,
        method: 'WS',
        callers: [],
        isExternal: false,
      };
      this.apis.set(apiId, api);
    }

    const node = this.findNodeByName(conn.source);
    if (!node) return;

    api.callers.push({
      nodeId: node.id,
      filePath: node.filePath,
      line: conn.location?.line || node.line,
      library: 'websocket',
      errorHandling: !!conn.metadata?.hasErrorHandling,
    });
  }

  private detectEventFlows(functions: ExtractedFunction[], classes: ExtractedClass[]): void {
    // Scan function bodies for event patterns
    functions.forEach((func) => {
      if (func.body) {
        this.scanForEvents(func.body, func.name, func.location.filePath, func.location.startLine);
      }
    });

    classes.forEach((cls) => {
      cls.methods.forEach((method) => {
        if (method.body) {
          this.scanForEvents(
            method.body,
            `${cls.name}.${method.name}`,
            cls.location.filePath,
            method.location?.startLine || cls.location.startLine
          );
        }
      });
    });
  }

  private scanForEvents(body: string, nodeName: string, filePath: string, baseLine: number): void {
    const lines = body.split('\n');

    lines.forEach((line, idx) => {
      // Check for event emissions
      for (const { pattern, method } of EVENT_EMIT_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          const eventName = match[1];
          let flow = this.events.get(eventName);

          if (!flow) {
            flow = {
              eventName,
              emitters: [],
              listeners: [],
              propagation: 'none',
              isCustomEvent: true,
            };
            this.events.set(eventName, flow);
          }

          const node = this.findNodeByName(nodeName);
          if (node) {
            flow.emitters.push({
              nodeId: node.id,
              filePath,
              line: baseLine + idx,
              method,
            });
          }
        }
      }

      // Check for event listeners
      for (const { pattern, method } of EVENT_LISTEN_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          const eventName = match[1];
          let flow = this.events.get(eventName);

          if (!flow) {
            flow = {
              eventName,
              emitters: [],
              listeners: [],
              propagation: 'none',
              isCustomEvent: true,
            };
            this.events.set(eventName, flow);
          }

          const node = this.findNodeByName(nodeName);
          if (node) {
            flow.listeners.push({
              nodeId: node.id,
              filePath,
              line: baseLine + idx,
              method,
              handler: 'inline',
            });
          }
        }
      }
    });
  }

  private detectAPIConnections(functions: ExtractedFunction[], classes: ExtractedClass[]): void {
    functions.forEach((func) => {
      if (func.body) {
        this.scanForAPIs(func.body, func.name, func.location.filePath, func.location.startLine);
      }
    });

    classes.forEach((cls) => {
      cls.methods.forEach((method) => {
        if (method.body) {
          this.scanForAPIs(
            method.body,
            `${cls.name}.${method.name}`,
            cls.location.filePath,
            method.location?.startLine || cls.location.startLine
          );
        }
      });
    });
  }

  private scanForAPIs(body: string, nodeName: string, filePath: string, baseLine: number): void {
    const lines = body.split('\n');

    lines.forEach((line, idx) => {
      // Check for API calls
      for (const { pattern, library } of API_CALL_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          const endpoint = match[match.length - 1]; // Last capture group is endpoint
          const method = this.inferHTTPMethod(line, library);
          const apiId = `${method}:${endpoint}`;

          let api = this.apis.get(apiId);
          if (!api) {
            api = {
              id: apiId,
              endpoint,
              method,
              callers: [],
              isExternal: endpoint.startsWith('http'),
            };
            this.apis.set(apiId, api);
          }

          const node = this.findNodeByName(nodeName);
          if (node) {
            api.callers.push({
              nodeId: node.id,
              filePath,
              line: baseLine + idx,
              library,
              errorHandling: line.includes('.catch') || line.includes('try'),
            });
          }
        }
      }

      // Check for API handlers
      for (const { pattern, framework } of API_HANDLER_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          const httpMethod = match[1].toUpperCase() as APIConnection['method'];
          const endpoint = match[2];
          const apiId = `${httpMethod}:${endpoint}`;

          let api = this.apis.get(apiId);
          if (!api) {
            api = {
              id: apiId,
              endpoint,
              method: httpMethod,
              callers: [],
              handlers: [],
              isExternal: false,
            };
            this.apis.set(apiId, api);
          }

          const node = this.findNodeByName(nodeName);
          if (node && api.handlers) {
            api.handlers.push({
              nodeId: node.id,
              filePath,
              line: baseLine + idx,
              framework,
              middleware: this.extractMiddleware(line),
            });
          }
        }
      }
    });
  }

  private inferHTTPMethod(line: string, library: string): APIConnection['method'] {
    if (library === 'websocket') return 'WS';
    if (library === 'sse') return 'SSE';

    const methodMatch = line.match(/\.(get|post|put|delete|patch)\s*\(/i);
    if (methodMatch) {
      return methodMatch[1].toUpperCase() as APIConnection['method'];
    }

    if (line.includes('method:')) {
      const methodMatch = line.match(/method:\s*['"`](GET|POST|PUT|DELETE|PATCH)['"`]/i);
      if (methodMatch) {
        return methodMatch[1].toUpperCase() as APIConnection['method'];
      }
    }

    return 'GET';
  }

  private extractMiddleware(line: string): string[] {
    const middlewares: string[] = [];

    // Common middleware patterns
    const patterns = [
      /authenticate/i,
      /authorize/i,
      /validate/i,
      /rateLimi/i,
      /cors/i,
      /compress/i,
      /cache/i,
      /log/i,
    ];

    patterns.forEach((pattern) => {
      if (pattern.test(line)) {
        middlewares.push(pattern.source.replace(/[\\\/]/g, ''));
      }
    });

    return middlewares;
  }

  private buildCallChains(): void {
    // Find entry points (functions with no incoming calls)
    const calledNodes = new Set<string>();
    this.edges.forEach((edge) => {
      calledNodes.add(edge.target);
    });

    const entryPoints = Array.from(this.nodes.values()).filter((node) => !calledNodes.has(node.id));

    // Build chains from each entry point
    entryPoints.forEach((entry) => {
      const chain = this.traceCallChain(entry.id, new Set());
      if (chain.nodes.length > 1) {
        this.chains.push(chain);
      }
    });
  }

  private traceCallChain(nodeId: string, visited: Set<string>, depth = 0): CallChain {
    const chain: CallChain = {
      id: `chain-${this.chains.length}`,
      name: '',
      type: 'sync',
      nodes: [nodeId],
      edges: [],
      entryPoint: nodeId,
      exitPoints: [],
      hasLoop: false,
      hasError: false,
      maxDepth: depth,
    };

    if (visited.has(nodeId)) {
      chain.hasLoop = true;
      return chain;
    }

    visited.add(nodeId);
    const node = this.nodes.get(nodeId);
    chain.name = node?.name || 'unknown';

    if (node?.isAsync) {
      chain.type = 'async';
    }

    // Find outgoing edges
    const outgoingEdges = Array.from(this.edges.values()).filter((edge) => edge.source === nodeId);

    if (outgoingEdges.length === 0) {
      chain.exitPoints.push(nodeId);
    } else {
      let hasAsync = false;

      outgoingEdges.forEach((edge) => {
        chain.edges.push(edge.id);

        if (edge.isAsync) {
          hasAsync = true;
        }

        if (edge.errorHandling && edge.errorHandling !== 'none') {
          chain.hasError = true;
        }

        // Recursively trace
        const subChain = this.traceCallChain(edge.target, new Set(visited), depth + 1);
        chain.nodes.push(...subChain.nodes.slice(1));
        chain.edges.push(...subChain.edges);
        chain.exitPoints.push(...subChain.exitPoints);
        chain.hasLoop = chain.hasLoop || subChain.hasLoop;
        chain.hasError = chain.hasError || subChain.hasError;
        chain.maxDepth = Math.max(chain.maxDepth, subChain.maxDepth);
      });

      if (hasAsync && chain.type === 'sync') {
        chain.type = 'mixed';
      }
    }

    return chain;
  }

  private calculateMetadata(): CallGraphMetadata {
    const incomingCount = new Map<string, number>();
    const outgoingCount = new Map<string, number>();

    this.edges.forEach((edge) => {
      incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
      outgoingCount.set(edge.source, (outgoingCount.get(edge.source) || 0) + 1);
    });

    const hotspots: HotspotInfo[] = [];
    const orphans: string[] = [];
    const sinks: string[] = [];

    this.nodes.forEach((node, id) => {
      const incoming = incomingCount.get(id) || 0;
      const outgoing = outgoingCount.get(id) || 0;

      if (incoming === 0 && outgoing === 0) {
        orphans.push(id);
      } else if (outgoing === 0) {
        sinks.push(id);
      }

      // Identify hotspots (high connectivity)
      if (incoming >= 5 || outgoing >= 5) {
        hotspots.push({
          nodeId: id,
          name: node.name,
          incomingCalls: incoming,
          outgoingCalls: outgoing,
          reason:
            incoming >= 5 ? `High fan-in: ${incoming} callers` : `High fan-out: ${outgoing} calls`,
        });
      }
    });

    const asyncNodes = Array.from(this.nodes.values()).filter((n) => n.isAsync);

    return {
      totalNodes: this.nodes.size,
      totalEdges: this.edges.size,
      totalChains: this.chains.length,
      maxChainDepth: Math.max(...this.chains.map((c) => c.maxDepth), 0),
      asyncRatio: this.nodes.size > 0 ? asyncNodes.length / this.nodes.size : 0,
      eventCount: this.events.size,
      apiCount: this.apis.size,
      hotspots: hotspots.sort(
        (a, b) => b.incomingCalls + b.outgoingCalls - (a.incomingCalls + a.outgoingCalls)
      ),
      orphans,
      sinks,
    };
  }

  private extractFunctionCalls(
    sourceCode: string,
    filePath: string
  ): Array<{
    caller: string;
    callee: string;
    line: number;
    isAsync: boolean;
    type: CallType;
  }> {
    const calls: Array<{
      caller: string;
      callee: string;
      line: number;
      isAsync: boolean;
      type: CallType;
    }> = [];

    const lines = sourceCode.split('\n');
    let currentFunction = 'global';
    let braceDepth = 0;
    const functionStack: string[] = [];

    lines.forEach((line, idx) => {
      // Track function context
      const funcMatch = line.match(
        /(?:function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:function|\([^)]*\)\s*=>))/
      );
      if (funcMatch) {
        currentFunction = funcMatch[1] || funcMatch[2];
        functionStack.push(currentFunction);
      }

      // Track brace depth
      const openBraces = (line.match(/{/g) || []).length;
      const closeBraces = (line.match(/}/g) || []).length;
      braceDepth += openBraces - closeBraces;

      if (closeBraces > openBraces && functionStack.length > 0) {
        functionStack.pop();
        currentFunction = functionStack[functionStack.length - 1] || 'global';
      }

      // Find function calls
      const callPattern = /(?:await\s+)?(\w+)\s*\(/g;
      let match;

      while ((match = callPattern.exec(line)) !== null) {
        const callee = match[1];

        // Skip language keywords
        if (['if', 'for', 'while', 'switch', 'catch', 'function', 'return'].includes(callee)) {
          continue;
        }

        const isAsync = line.includes('await') && line.indexOf('await') < match.index;

        calls.push({
          caller: currentFunction,
          callee,
          line: idx + 1,
          isAsync,
          type: isAsync ? 'await' : 'direct',
        });
      }
    });

    return calls;
  }

  private extractEventPatterns(
    sourceCode: string,
    filePath: string
  ): Array<{
    nodeName: string;
    eventName: string;
    type: 'emit' | 'listen';
    line: number;
    method: string;
  }> {
    const events: Array<{
      nodeName: string;
      eventName: string;
      type: 'emit' | 'listen';
      line: number;
      method: string;
    }> = [];

    const lines = sourceCode.split('\n');
    let currentFunction = 'global';

    lines.forEach((line, idx) => {
      // Track function context
      const funcMatch = line.match(/(?:function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=)/);
      if (funcMatch) {
        currentFunction = funcMatch[1] || funcMatch[2] || currentFunction;
      }

      // Check emit patterns
      for (const { pattern, method } of EVENT_EMIT_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          events.push({
            nodeName: currentFunction,
            eventName: match[1],
            type: 'emit',
            line: idx + 1,
            method,
          });
        }
      }

      // Check listen patterns
      for (const { pattern, method } of EVENT_LISTEN_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          events.push({
            nodeName: currentFunction,
            eventName: match[1],
            type: 'listen',
            line: idx + 1,
            method,
          });
        }
      }
    });

    return events;
  }

  private extractAPIPatterns(
    sourceCode: string,
    filePath: string
  ): Array<{
    nodeName: string;
    endpoint: string;
    method: APIConnection['method'];
    library: string;
    line: number;
    isHandler: boolean;
  }> {
    const apis: Array<{
      nodeName: string;
      endpoint: string;
      method: APIConnection['method'];
      library: string;
      line: number;
      isHandler: boolean;
    }> = [];

    const lines = sourceCode.split('\n');
    let currentFunction = 'global';

    lines.forEach((line, idx) => {
      const funcMatch = line.match(/(?:function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=)/);
      if (funcMatch) {
        currentFunction = funcMatch[1] || funcMatch[2] || currentFunction;
      }

      // Check API call patterns
      for (const { pattern, library } of API_CALL_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          apis.push({
            nodeName: currentFunction,
            endpoint: match[match.length - 1],
            method: this.inferHTTPMethod(line, library),
            library,
            line: idx + 1,
            isHandler: false,
          });
        }
      }

      // Check API handler patterns
      for (const { pattern, framework } of API_HANDLER_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          apis.push({
            nodeName: currentFunction,
            endpoint: match[2],
            method: match[1].toUpperCase() as APIConnection['method'],
            library: framework,
            line: idx + 1,
            isHandler: true,
          });
        }
      }
    });

    return apis;
  }

  private addCallEdge(call: {
    caller: string;
    callee: string;
    line: number;
    isAsync: boolean;
    type: CallType;
  }): void {
    // Ensure nodes exist
    let sourceNode = this.findNodeByName(call.caller);
    if (!sourceNode) {
      sourceNode = {
        id: this.generateNodeId(),
        name: call.caller,
        type: 'function',
        filePath: '',
        line: 0,
        column: 0,
        isAsync: false,
        isExported: false,
        parameters: [],
        returnType: 'unknown',
        complexity: 1,
      };
      this.nodes.set(sourceNode.id, sourceNode);
    }

    let targetNode = this.findNodeByName(call.callee);
    if (!targetNode) {
      targetNode = {
        id: this.generateNodeId(),
        name: call.callee,
        type: 'function',
        filePath: '',
        line: 0,
        column: 0,
        isAsync: call.isAsync,
        isExported: false,
        parameters: [],
        returnType: 'unknown',
        complexity: 1,
      };
      this.nodes.set(targetNode.id, targetNode);
    }

    const edge: CallEdge = {
      id: this.generateEdgeId(),
      source: sourceNode.id,
      target: targetNode.id,
      type: call.type,
      isAsync: call.isAsync,
      metadata: {},
    };
    this.edges.set(edge.id, edge);
  }

  private addEventFlow(event: {
    nodeName: string;
    eventName: string;
    type: 'emit' | 'listen';
    line: number;
    method: string;
  }): void {
    let flow = this.events.get(event.eventName);
    if (!flow) {
      flow = {
        eventName: event.eventName,
        emitters: [],
        listeners: [],
        propagation: 'none',
        isCustomEvent: true,
      };
      this.events.set(event.eventName, flow);
    }

    const node = this.findNodeByName(event.nodeName);
    if (!node) return;

    if (event.type === 'emit') {
      flow.emitters.push({
        nodeId: node.id,
        filePath: node.filePath,
        line: event.line,
        method: event.method,
      });
    } else {
      flow.listeners.push({
        nodeId: node.id,
        filePath: node.filePath,
        line: event.line,
        method: event.method,
        handler: 'inline',
      });
    }
  }

  private addAPIConnection(api: {
    nodeName: string;
    endpoint: string;
    method: APIConnection['method'];
    library: string;
    line: number;
    isHandler: boolean;
  }): void {
    const apiId = `${api.method}:${api.endpoint}`;
    let conn = this.apis.get(apiId);

    if (!conn) {
      conn = {
        id: apiId,
        endpoint: api.endpoint,
        method: api.method,
        callers: [],
        handlers: api.isHandler ? [] : undefined,
        isExternal: api.endpoint.startsWith('http'),
      };
      this.apis.set(apiId, conn);
    }

    const node = this.findNodeByName(api.nodeName);
    if (!node) return;

    if (api.isHandler && conn.handlers) {
      conn.handlers.push({
        nodeId: node.id,
        filePath: node.filePath,
        line: api.line,
        framework: api.library as 'express' | 'fastify' | 'koa' | 'next' | 'unknown',
        middleware: [],
      });
    } else {
      conn.callers.push({
        nodeId: node.id,
        filePath: node.filePath,
        line: api.line,
        library: api.library as
          | 'fetch'
          | 'axios'
          | 'got'
          | 'request'
          | 'websocket'
          | 'sse'
          | 'unknown',
        errorHandling: false,
      });
    }
  }

  private findNodeByName(name: string): CallNode | undefined {
    for (const node of this.nodes.values()) {
      if (node.name === name) {
        return node;
      }
    }
    return undefined;
  }

  private generateNodeId(): string {
    return `node-${++this.nodeIdCounter}`;
  }

  private generateEdgeId(): string {
    return `edge-${++this.edgeIdCounter}`;
  }

  // ============================================================================
  // Analysis Methods
  // ============================================================================

  /**
   * Get all paths between two functions
   */
  findPaths(sourceId: string, targetId: string, maxDepth = 10): string[][] {
    const paths: string[][] = [];

    const dfs = (current: string, target: string, path: string[], depth: number): void => {
      if (depth > maxDepth) return;
      if (current === target) {
        paths.push([...path]);
        return;
      }

      const outgoing = Array.from(this.edges.values()).filter((e) => e.source === current);

      for (const edge of outgoing) {
        if (!path.includes(edge.target)) {
          path.push(edge.target);
          dfs(edge.target, target, path, depth + 1);
          path.pop();
        }
      }
    };

    dfs(sourceId, targetId, [sourceId], 0);
    return paths;
  }

  /**
   * Get impact analysis for a function change
   */
  getImpactAnalysis(nodeId: string): {
    directCallers: CallNode[];
    indirectCallers: CallNode[];
    affectedChains: CallChain[];
    affectedEvents: EventFlow[];
    affectedAPIs: APIConnection[];
  } {
    const directCallers: CallNode[] = [];
    const indirectCallerIds = new Set<string>();

    // Find direct callers
    this.edges.forEach((edge) => {
      if (edge.target === nodeId) {
        const caller = this.nodes.get(edge.source);
        if (caller) {
          directCallers.push(caller);
        }
      }
    });

    // Find indirect callers (BFS)
    const queue = directCallers.map((c) => c.id);
    const visited = new Set<string>([nodeId, ...queue]);

    while (queue.length > 0) {
      const current = queue.shift()!;
      indirectCallerIds.add(current);

      this.edges.forEach((edge) => {
        if (edge.target === current && !visited.has(edge.source)) {
          visited.add(edge.source);
          queue.push(edge.source);
        }
      });
    }

    const indirectCallers = Array.from(indirectCallerIds)
      .filter((id) => !directCallers.some((c) => c.id === id))
      .map((id) => this.nodes.get(id)!)
      .filter(Boolean);

    // Find affected chains
    const affectedChains = this.chains.filter((chain) => chain.nodes.includes(nodeId));

    // Find affected events
    const node = this.nodes.get(nodeId);
    const affectedEvents = Array.from(this.events.values()).filter(
      (event) =>
        event.emitters.some((e) => e.nodeId === nodeId) ||
        event.listeners.some((l) => l.nodeId === nodeId)
    );

    // Find affected APIs
    const affectedAPIs = Array.from(this.apis.values()).filter(
      (api) =>
        api.callers.some((c) => c.nodeId === nodeId) ||
        api.handlers?.some((h) => h.nodeId === nodeId)
    );

    return {
      directCallers,
      indirectCallers,
      affectedChains,
      affectedEvents,
      affectedAPIs,
    };
  }

  /**
   * Export call graph to various formats
   */
  exportToMermaid(): string {
    const lines: string[] = ['graph TD'];

    // Add nodes
    this.nodes.forEach((node, id) => {
      const shape = node.isAsync ? '([' : '[';
      const endShape = node.isAsync ? '])' : ']';
      const label = node.name.replace(/["\[\]()]/g, '_');
      lines.push(`    ${id}${shape}"${label}"${endShape}`);
    });

    // Add edges
    this.edges.forEach((edge) => {
      const arrow = edge.isAsync ? '-.->|async|' : '-->';
      const label = edge.type !== 'direct' ? `|${edge.type}|` : '';
      lines.push(`    ${edge.source} ${arrow}${label} ${edge.target}`);
    });

    return lines.join('\n');
  }

  exportToPlantUML(): string {
    const lines: string[] = ['@startuml', 'skinparam linetype ortho'];

    // Group by file
    const fileGroups = new Map<string, CallNode[]>();
    this.nodes.forEach((node) => {
      const file = node.filePath || 'unknown';
      if (!fileGroups.has(file)) {
        fileGroups.set(file, []);
      }
      fileGroups.get(file)!.push(node);
    });

    fileGroups.forEach((nodes, file) => {
      const shortFile = file.split('/').pop() || file;
      lines.push(`package "${shortFile}" {`);
      nodes.forEach((node) => {
        const stereotype = node.isAsync ? '<<async>>' : '';
        lines.push(`  class ${node.name} ${stereotype} {`);
        node.parameters.forEach((p) => {
          lines.push(`    +${p.name}: ${p.type}`);
        });
        lines.push(`    --`);
        lines.push(`    returns: ${node.returnType}`);
        lines.push(`  }`);
      });
      lines.push('}');
    });

    // Add relationships
    this.edges.forEach((edge) => {
      const source = this.nodes.get(edge.source);
      const target = this.nodes.get(edge.target);
      if (source && target) {
        const arrow = edge.isAsync ? '..>' : '-->';
        lines.push(`${source.name} ${arrow} ${target.name} : ${edge.type}`);
      }
    });

    lines.push('@enduml');
    return lines.join('\n');
  }

  exportToJSON(): string {
    return JSON.stringify(
      {
        nodes: Array.from(this.nodes.entries()),
        edges: Array.from(this.edges.entries()),
        chains: this.chains,
        events: Array.from(this.events.values()),
        apis: Array.from(this.apis.values()),
      },
      null,
      2
    );
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a call graph generator instance
 */
export function createCallGraphGenerator(): CallGraphGenerator {
  return new CallGraphGenerator();
}

/**
 * Generate call graph from source files
 */
export async function generateCallGraphFromFiles(
  files: Array<{ path: string; content: string }>
): Promise<CallGraph> {
  const generator = createCallGraphGenerator();

  // Merge all graphs
  let mergedGraph: CallGraph | null = null;

  for (const file of files) {
    const graph = generator.generateFromSource(file.content, file.path);

    if (!mergedGraph) {
      mergedGraph = graph;
    } else {
      // Merge nodes
      graph.nodes.forEach((node, id) => {
        mergedGraph!.nodes.set(id, node);
      });

      // Merge edges
      graph.edges.forEach((edge, id) => {
        mergedGraph!.edges.set(id, edge);
      });

      // Merge events
      graph.events.forEach((event) => {
        const existing = mergedGraph!.events.find((e) => e.eventName === event.eventName);
        if (existing) {
          existing.emitters.push(...event.emitters);
          existing.listeners.push(...event.listeners);
        } else {
          mergedGraph!.events.push(event);
        }
      });

      // Merge APIs
      graph.apis.forEach((api) => {
        const existing = mergedGraph!.apis.find((a) => a.id === api.id);
        if (existing) {
          existing.callers.push(...api.callers);
          if (api.handlers && existing.handlers) {
            existing.handlers.push(...api.handlers);
          }
        } else {
          mergedGraph!.apis.push(api);
        }
      });
    }
  }

  return (
    mergedGraph || {
      nodes: new Map(),
      edges: new Map(),
      chains: [],
      events: [],
      apis: [],
      metadata: {
        totalNodes: 0,
        totalEdges: 0,
        totalChains: 0,
        maxChainDepth: 0,
        asyncRatio: 0,
        eventCount: 0,
        apiCount: 0,
        hotspots: [],
        orphans: [],
        sinks: [],
      },
    }
  );
}

export default CallGraphGenerator;
