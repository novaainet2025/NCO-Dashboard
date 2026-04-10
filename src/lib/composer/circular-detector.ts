/**
import { Check, Move } from 'lucide-react';

 * Circular Dependency Detector
 * Detects circular dependencies, suggests refactoring options,
 * breaks cycles automatically, and reports circular chains.
 */

export interface CircularChain {
  cycle: string[];
  severity: 'critical' | 'warning' | 'info';
  suggestions: RefactoringSuggestion[];
}

export interface RefactoringSuggestion {
  type:
    | 'extract-interface'
    | 'dependency-injection'
    | 'move-code'
    | 'create-mediator'
    | 'reverse-dependency';
  description: string;
  affectedFiles: string[];
  estimatedEffort: 'low' | 'medium' | 'high';
}

export interface DependencyEdge {
  from: string;
  to: string;
  weight: number;
}

export interface BreakStrategy {
  strategy: string;
  targetEdge: DependencyEdge;
  steps: string[];
}

export class CircularDetector {
  private adjacencyList: Map<string, Set<string>>;
  private edgeWeights: Map<string, number>;

  constructor() {
    this.adjacencyList = new Map();
    this.edgeWeights = new Map();
  }

  /**
   * Add a dependency edge to the graph
   */
  addEdge(from: string, to: string, weight: number = 1): void {
    if (!this.adjacencyList.has(from)) {
      this.adjacencyList.set(from, new Set());
    }
    this.adjacencyList.get(from)!.add(to);
    this.edgeWeights.set(this.getEdgeKey(from, to), weight);
  }

  /**
   * Detect all circular dependencies using Tarjan's algorithm
   */
  detectCircularDependencies(): CircularChain[] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const stack = new Set<string>();
    const path: string[] = [];

    const dfs = (node: string): void => {
      visited.add(node);
      stack.add(node);
      path.push(node);

      const neighbors = this.adjacencyList.get(node) || new Set();
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          dfs(neighbor);
        } else if (stack.has(neighbor)) {
          // Cycle detected
          const cycleStart = path.indexOf(neighbor);
          const cycle = [...path.slice(cycleStart), neighbor];
          cycles.push(cycle);
        }
      }

      stack.delete(node);
      path.pop();
    };

    for (const node of this.adjacencyList.keys()) {
      if (!visited.has(node)) {
        dfs(node);
      }
    }

    // Convert to CircularChain with suggestions
    return this.deduplicateCycles(cycles).map(cycle =>
      this.analyzeCircularChain(cycle)
    );
  }

  /**
   * Detect simple circular dependencies (A -> B -> A)
   */
  detectSimpleCircles(): CircularChain[] {
    const circles: string[][] = [];

    for (const [from, neighbors] of this.adjacencyList) {
      for (const to of neighbors) {
        const toNeighbors = this.adjacencyList.get(to);
        if (toNeighbors && toNeighbors.has(from)) {
          // Simple circle found
          circles.push([from, to, from]);
        }
      }
    }

    return this.deduplicateCycles(circles).map(cycle =>
      this.analyzeCircularChain(cycle)
    );
  }

  /**
   * Analyze a circular chain and provide suggestions
   */
  private analyzeCircularChain(cycle: string[]): CircularChain {
    const severity = this.determineSeverity(cycle);
    const suggestions = this.generateSuggestions(cycle);

    return {
      cycle,
      severity,
      suggestions,
    };
  }

  /**
   * Determine the severity of a circular dependency
   */
  private determineSeverity(cycle: string[]): 'critical' | 'warning' | 'info' {
    // Critical: cycles with more than 4 files
    if (cycle.length > 5) {
      return 'critical';
    }

    // Warning: cycles with 3-4 files
    if (cycle.length > 3) {
      return 'warning';
    }

    // Info: simple circles (2 files)
    return 'info';
  }

  /**
   * Generate refactoring suggestions for a circular dependency
   */
  private generateSuggestions(cycle: string[]): RefactoringSuggestion[] {
    const suggestions: RefactoringSuggestion[] = [];

    // Suggestion 1: Extract common interface
    if (cycle.length === 3) {
      suggestions.push({
        type: 'extract-interface',
        description:
          'Extract a common interface that both files can depend on, breaking the circular dependency.',
        affectedFiles: [cycle[0], cycle[1]],
        estimatedEffort: 'low',
      });
    }

    // Suggestion 2: Dependency injection
    suggestions.push({
      type: 'dependency-injection',
      description:
        'Use dependency injection to pass dependencies at runtime instead of compile-time imports.',
      affectedFiles: cycle.slice(0, -1),
      estimatedEffort: 'medium',
    });

    // Suggestion 3: Move shared code to a new file
    suggestions.push({
      type: 'move-code',
      description:
        'Move shared functionality to a new file that both files can import without creating a cycle.',
      affectedFiles: cycle.slice(0, -1),
      estimatedEffort: 'medium',
    });

    // Suggestion 4: Create mediator pattern
    if (cycle.length > 3) {
      suggestions.push({
        type: 'create-mediator',
        description:
          'Create a mediator/coordinator that manages communication between these files.',
        affectedFiles: cycle.slice(0, -1),
        estimatedEffort: 'high',
      });
    }

    // Suggestion 5: Reverse one dependency
    const weakestEdge = this.findWeakestEdge(cycle);
    if (weakestEdge) {
      suggestions.push({
        type: 'reverse-dependency',
        description: `Reverse the dependency from ${weakestEdge.from} to ${weakestEdge.to} by refactoring the code structure.`,
        affectedFiles: [weakestEdge.from, weakestEdge.to],
        estimatedEffort: 'high',
      });
    }

    return suggestions;
  }

  /**
   * Find the weakest edge in a cycle (for breaking)
   */
  private findWeakestEdge(cycle: string[]): DependencyEdge | null {
    let weakest: DependencyEdge | null = null;
    let minWeight = Infinity;

    for (let i = 0; i < cycle.length - 1; i++) {
      const from = cycle[i];
      const to = cycle[i + 1];
      const weight = this.getEdgeWeight(from, to);

      if (weight < minWeight) {
        minWeight = weight;
        weakest = { from, to, weight };
      }
    }

    return weakest;
  }

  /**
   * Automatically break circular dependencies
   */
  breakCircularDependencies(cycles: CircularChain[]): BreakStrategy[] {
    const strategies: BreakStrategy[] = [];

    for (const chain of cycles) {
      const strategy = this.selectBreakStrategy(chain);
      if (strategy) {
        strategies.push(strategy);
      }
    }

    return strategies;
  }

  /**
   * Select the best strategy to break a circular dependency
   */
  private selectBreakStrategy(chain: CircularChain): BreakStrategy | null {
    const weakestEdge = this.findWeakestEdge(chain.cycle);
    if (!weakestEdge) return null;

    // Select strategy based on cycle characteristics
    if (chain.cycle.length === 3) {
      // Simple circle - extract interface
      return {
        strategy: 'extract-interface',
        targetEdge: weakestEdge,
        steps: [
          `1. Create a new interface file for shared types`,
          `2. Move shared type definitions from ${weakestEdge.from} to the new interface file`,
          `3. Update ${weakestEdge.to} to import from the interface file`,
          `4. Remove the circular import from ${weakestEdge.from} to ${weakestEdge.to}`,
        ],
      };
    } else {
      // Complex cycle - use dependency injection
      return {
        strategy: 'dependency-injection',
        targetEdge: weakestEdge,
        steps: [
          `1. Convert ${weakestEdge.to} to accept dependencies via constructor/function parameters`,
          `2. Remove the direct import from ${weakestEdge.from} to ${weakestEdge.to}`,
          `3. Pass ${weakestEdge.to} as a dependency when calling code from ${weakestEdge.from}`,
          `4. Update all call sites to provide the dependency`,
        ],
      };
    }
  }

  /**
   * Report circular chains in human-readable format
   */
  reportCircularChains(chains: CircularChain[]): string {
    if (chains.length === 0) {
      return 'No circular dependencies detected.';
    }

    const lines: string[] = [];
    lines.push(`\n${'='.repeat(60)}`);
    lines.push(`CIRCULAR DEPENDENCY REPORT`);
    lines.push(`${'='.repeat(60)}\n`);
    lines.push(`Total circular dependencies found: ${chains.length}\n`);

    for (let i = 0; i < chains.length; i++) {
      const chain = chains[i];
      lines.push(`\nCircular Dependency #${i + 1} [${chain.severity.toUpperCase()}]`);
      lines.push(`${'─'.repeat(60)}`);

      // Show the cycle
      lines.push('\nDependency Chain:');
      for (let j = 0; j < chain.cycle.length - 1; j++) {
        lines.push(`  ${chain.cycle[j]}`);
        lines.push(`    ↓`);
      }
      lines.push(`  ${chain.cycle[chain.cycle.length - 1]}\n`);

      // Show suggestions
      lines.push('Refactoring Suggestions:');
      for (let j = 0; j < chain.suggestions.length; j++) {
        const suggestion = chain.suggestions[j];
        lines.push(`\n  ${j + 1}. ${suggestion.type.toUpperCase()} [${suggestion.estimatedEffort}]`);
        lines.push(`     ${suggestion.description}`);
        lines.push(`     Affected files: ${suggestion.affectedFiles.join(', ')}`);
      }

      lines.push('\n');
    }

    lines.push(`${'='.repeat(60)}\n`);

    return lines.join('\n');
  }

  /**
   * Get edge weight
   */
  private getEdgeWeight(from: string, to: string): number {
    return this.edgeWeights.get(this.getEdgeKey(from, to)) || 1;
  }

  /**
   * Get edge key for storage
   */
  private getEdgeKey(from: string, to: string): string {
    return `${from}->${to}`;
  }

  /**
   * Remove duplicate cycles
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
   * Normalize cycle representation
   */
  private normalizeCycle(cycle: string[]): string[] {
    if (cycle.length === 0) return cycle;

    // Remove the duplicate last element if it exists
    const cleanCycle =
      cycle.length > 1 && cycle[0] === cycle[cycle.length - 1]
        ? cycle.slice(0, -1)
        : cycle;

    // Find the lexicographically smallest element
    const minIndex = cleanCycle.indexOf(
      cleanCycle.reduce((min, curr) => (curr < min ? curr : min))
    );

    // Rotate to start with the smallest element
    return [
      ...cleanCycle.slice(minIndex),
      ...cleanCycle.slice(0, minIndex),
    ];
  }

  /**
   * Check if a specific edge would create a cycle
   */
  wouldCreateCycle(from: string, to: string): boolean {
    // Check if adding this edge would create a cycle
    // Use BFS to check if there's already a path from 'to' to 'from'
    const visited = new Set<string>();
    const queue: string[] = [to];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === from) {
        return true; // Cycle would be created
      }

      if (visited.has(current)) continue;
      visited.add(current);

      const neighbors = this.adjacencyList.get(current) || new Set();
      for (const neighbor of neighbors) {
        queue.push(neighbor);
      }
    }

    return false;
  }

  /**
   * Get strongly connected components (SCCs)
   */
  getStronglyConnectedComponents(): string[][] {
    const index = new Map<string, number>();
    const lowlink = new Map<string, number>();
    const onStack = new Set<string>();
    const stack: string[] = [];
    const sccs: string[][] = [];
    let currentIndex = 0;

    const strongConnect = (node: string): void => {
      index.set(node, currentIndex);
      lowlink.set(node, currentIndex);
      currentIndex++;
      stack.push(node);
      onStack.add(node);

      const neighbors = this.adjacencyList.get(node) || new Set();
      for (const neighbor of neighbors) {
        if (!index.has(neighbor)) {
          strongConnect(neighbor);
          lowlink.set(node, Math.min(lowlink.get(node)!, lowlink.get(neighbor)!));
        } else if (onStack.has(neighbor)) {
          lowlink.set(node, Math.min(lowlink.get(node)!, index.get(neighbor)!));
        }
      }

      if (lowlink.get(node) === index.get(node)) {
        const scc: string[] = [];
        let w: string;
        do {
          w = stack.pop()!;
          onStack.delete(w);
          scc.push(w);
        } while (w !== node);

        if (scc.length > 1) {
          sccs.push(scc);
        }
      }
    };

    for (const node of this.adjacencyList.keys()) {
      if (!index.has(node)) {
        strongConnect(node);
      }
    }

    return sccs;
  }

  /**
   * Clear the graph
   */
  clear(): void {
    this.adjacencyList.clear();
    this.edgeWeights.clear();
  }

  /**
   * Get all nodes in the graph
   */
  getNodes(): string[] {
    return Array.from(this.adjacencyList.keys());
  }

  /**
   * Get all edges in the graph
   */
  getEdges(): DependencyEdge[] {
    const edges: DependencyEdge[] = [];

    for (const [from, neighbors] of this.adjacencyList) {
      for (const to of neighbors) {
        edges.push({
          from,
          to,
          weight: this.getEdgeWeight(from, to),
        });
      }
    }

    return edges;
  }
}

/**
 * Create a circular detector instance
 */
export function createCircularDetector(): CircularDetector {
  return new CircularDetector();
}
