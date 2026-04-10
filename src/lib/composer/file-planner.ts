/**
import { Check, Component, Type } from 'lucide-react';

 * File Planner
 *
 * Generates a structured plan for file creation, modification, and ordering
 * based on analyzed request and dependencies.
 *
 * Part of the Composer Orchestrator (AG-06) - TASK-P4-002
 */

import type { Result } from '../types/result';
import { Result as R } from '../types/result';
import type { AnalyzedRequest, TargetFile } from './request-analyzer';

/**
 * File operation types
 */
export type FileOperation = 'create' | 'modify' | 'delete' | 'read' | 'backup';

/**
 * Complexity estimation for a file
 */
export type FileComplexity = 'trivial' | 'simple' | 'moderate' | 'complex' | 'very-complex';

/**
 * Execution strategy for file operations
 */
export type ExecutionStrategy = 'sequential' | 'parallel' | 'phased' | 'manual-review';

/**
 * File plan item
 */
export interface FilePlanItem {
  id: string;
  filePath: string;
  operation: FileOperation;
  complexity: FileComplexity;
  estimatedLines: number;
  estimatedTimeMinutes: number;
  priority: number; // 1-10
  phase: number; // Execution phase (0-indexed)
  dependencies: string[]; // IDs of files that must be processed first
  reason: string;
  suggestedAgent?: string;
  template?: string;
  metadata: {
    fileType: string;
    language?: string;
    framework?: string;
    requiresImports?: string[];
    exports?: string[];
  };
}

/**
 * Execution phase
 */
export interface ExecutionPhase {
  phase: number;
  name: string;
  description: string;
  files: FilePlanItem[];
  estimatedTimeMinutes: number;
  parallelizable: boolean;
}

/**
 * File plan
 */
export interface FilePlan {
  totalFiles: number;
  totalEstimatedTime: number; // minutes
  executionStrategy: ExecutionStrategy;
  phases: ExecutionPhase[];
  files: FilePlanItem[];
  dependencies: FileDependency[];
  warnings: string[];
  recommendations: string[];
}

/**
 * File dependency
 */
export interface FileDependency {
  from: string; // file ID
  to: string;   // file ID
  type: 'imports' | 'exports' | 'uses' | 'extends';
  required: boolean;
}

/**
 * Planning options
 */
export interface PlannerOptions {
  maxParallelFiles?: number;
  preferredAgents?: string[];
  enableBackups?: boolean;
  strictDependencyOrdering?: boolean;
}

/**
 * File Planner Class
 */
export class FilePlanner {
  private options: Required<PlannerOptions>;
  private idCounter = 0;

  constructor(options: PlannerOptions = {}) {
    this.options = {
      maxParallelFiles: options.maxParallelFiles || 5,
      preferredAgents: options.preferredAgents || ['claude-code', 'cursor-agent', 'gemini'],
      enableBackups: options.enableBackups ?? true,
      strictDependencyOrdering: options.strictDependencyOrdering ?? true,
    };
  }

  /**
   * Generate a file plan from analyzed request
   */
  public async plan(analyzedRequest: AnalyzedRequest): Promise<Result<FilePlan, Error>> {
    try {
      // Generate file plan items from target files
      const files = await this.generateFilePlanItems(analyzedRequest);

      // Detect dependencies between files
      const dependencies = this.detectDependencies(files);

      // Determine execution phases based on dependencies
      const phases = this.createExecutionPhases(files, dependencies);

      // Calculate totals
      const totalEstimatedTime = files.reduce((sum, f) => sum + f.estimatedTimeMinutes, 0);

      // Determine execution strategy
      const executionStrategy = this.determineExecutionStrategy(analyzedRequest, files);

      // Generate warnings and recommendations
      const warnings = this.generateWarnings(files, dependencies);
      const recommendations = this.generateRecommendations(analyzedRequest, files);

      const plan: FilePlan = {
        totalFiles: files.length,
        totalEstimatedTime,
        executionStrategy,
        phases,
        files,
        dependencies,
        warnings,
        recommendations,
      };

      return R.ok(plan);
    } catch (error) {
      return R.err(error instanceof Error ? error : new Error('Planning failed'));
    }
  }

  /**
   * Generate file plan items from analyzed request
   */
  private async generateFilePlanItems(request: AnalyzedRequest): Promise<FilePlanItem[]> {
    const items: FilePlanItem[] = [];

    for (const targetFile of request.targetFiles) {
      const item = this.createFilePlanItem(targetFile, request);
      items.push(item);

      // If modifying an existing file and backups are enabled, create backup
      if (
        this.options.enableBackups &&
        targetFile.exists &&
        (targetFile.action === 'modify' || targetFile.action === 'delete')
      ) {
        const backupItem = this.createBackupItem(targetFile);
        items.push(backupItem);
      }
    }

    // Sort by priority and dependencies
    return this.sortByPriorityAndDependencies(items);
  }

  /**
   * Create a file plan item from a target file
   */
  private createFilePlanItem(targetFile: TargetFile, request: AnalyzedRequest): FilePlanItem {
    const fileType = this.inferFileType(targetFile.path);
    const complexity = this.estimateFileComplexity(targetFile, request);
    const estimatedLines = this.estimateLines(complexity);
    const estimatedTimeMinutes = this.estimateTime(complexity, targetFile.action);

    return {
      id: this.generateId(),
      filePath: targetFile.path,
      operation: targetFile.action,
      complexity,
      estimatedLines,
      estimatedTimeMinutes,
      priority: targetFile.priority,
      phase: 0, // Will be updated during phase creation
      dependencies: [],
      reason: targetFile.reason,
      suggestedAgent: this.suggestAgent(complexity, fileType),
      template: this.suggestTemplate(fileType),
      metadata: {
        fileType,
        language: request.metadata.language,
        framework: request.metadata.framework,
        requiresImports: this.inferRequiredImports(targetFile.path, request),
        exports: this.inferExports(targetFile.path),
      },
    };
  }

  /**
   * Create a backup item for a file
   */
  private createBackupItem(targetFile: TargetFile): FilePlanItem {
    return {
      id: this.generateId(),
      filePath: `${targetFile.path}.backup`,
      operation: 'backup',
      complexity: 'trivial',
      estimatedLines: 0,
      estimatedTimeMinutes: 1,
      priority: 10, // Highest priority
      phase: 0,
      dependencies: [],
      reason: `Backup of ${targetFile.path} before modification`,
      metadata: {
        fileType: 'backup',
      },
    };
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `file-${this.idCounter++}`;
  }

  /**
   * Infer file type from path
   */
  private inferFileType(path: string): string {
    const ext = path.split('.').pop() || '';

    const typeMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript-react',
      js: 'javascript',
      jsx: 'javascript-react',
      py: 'python',
      rs: 'rust',
      go: 'go',
      java: 'java',
      css: 'stylesheet',
      scss: 'stylesheet',
      html: 'markup',
      json: 'config',
      yaml: 'config',
      yml: 'config',
      md: 'documentation',
    };

    return typeMap[ext] || 'unknown';
  }

  /**
   * Estimate file complexity
   */
  private estimateFileComplexity(file: TargetFile, request: AnalyzedRequest): FileComplexity {
    // Factor in request complexity
    const baseComplexity = request.metadata.estimatedComplexity;

    // Reduce complexity for simple operations
    if (file.action === 'delete' || file.action === 'read') {
      return 'trivial';
    }

    // Increase complexity for certain file types
    const complexFileTypes = ['config', 'architecture', 'integration'];
    if (complexFileTypes.some(type => file.path.includes(type))) {
      const complexityLevels: FileComplexity[] = ['trivial', 'simple', 'moderate', 'complex', 'very-complex'];
      const currentIndex = complexityLevels.indexOf(baseComplexity);
      return complexityLevels[Math.min(currentIndex + 1, complexityLevels.length - 1)];
    }

    return baseComplexity;
  }

  /**
   * Estimate lines of code for a file
   */
  private estimateLines(complexity: FileComplexity): number {
    const lineEstimates: Record<FileComplexity, number> = {
      'trivial': 50,
      'simple': 150,
      'moderate': 300,
      'complex': 600,
      'very-complex': 1000,
    };

    return lineEstimates[complexity];
  }

  /**
   * Estimate time to complete file operation
   */
  private estimateTime(complexity: FileComplexity, operation: FileOperation): number {
    const baseTime: Record<FileComplexity, number> = {
      'trivial': 2,
      'simple': 5,
      'moderate': 15,
      'complex': 30,
      'very-complex': 60,
    };

    const operationMultiplier: Record<FileOperation, number> = {
      'create': 1.0,
      'modify': 0.7,
      'delete': 0.1,
      'read': 0.1,
      'backup': 0.05,
    };

    return Math.ceil(baseTime[complexity] * operationMultiplier[operation]);
  }

  /**
   * Suggest an AI agent for a file based on complexity and type
   */
  private suggestAgent(complexity: FileComplexity, fileType: string): string {
    // Complex files go to most capable agents
    if (complexity === 'very-complex' || complexity === 'complex') {
      return this.options.preferredAgents[0] || 'claude-code';
    }

    // Distribute moderate complexity files
    if (complexity === 'moderate') {
      return this.options.preferredAgents[1] || 'cursor-agent';
    }

    // Simple files can go to any agent
    return this.options.preferredAgents[2] || 'gemini';
  }

  /**
   * Suggest a template for a file type
   */
  private suggestTemplate(fileType: string): string | undefined {
    const templates: Record<string, string> = {
      'typescript': 'typescript-module',
      'typescript-react': 'react-component',
      'javascript': 'javascript-module',
      'javascript-react': 'react-component',
      'python': 'python-module',
      'stylesheet': 'css-module',
      'documentation': 'markdown-doc',
    };

    return templates[fileType];
  }

  /**
   * Infer required imports for a file
   */
  private inferRequiredImports(filePath: string, request: AnalyzedRequest): string[] | undefined {
    const imports: string[] = [];

    // React components need React
    if (filePath.includes('.tsx') || filePath.includes('.jsx')) {
      imports.push('react');
    }

    // Type files need type imports
    if (filePath.includes('/types/')) {
      // Type definitions typically don't import much
      return undefined;
    }

    return imports.length > 0 ? imports : undefined;
  }

  /**
   * Infer exports for a file
   */
  private inferExports(filePath: string): string[] | undefined {
    const fileName = filePath.split('/').pop()?.replace(/\.[^.]+$/, '');
    if (!fileName) return undefined;

    // Component files export the component
    if (filePath.includes('/components/')) {
      return [fileName];
    }

    // Hook files export the hook
    if (filePath.includes('/hooks/') || fileName.startsWith('use')) {
      return [fileName];
    }

    return undefined;
  }

  /**
   * Detect dependencies between files
   */
  private detectDependencies(files: FilePlanItem[]): FileDependency[] {
    const dependencies: FileDependency[] = [];

    for (const file of files) {
      // Backup operations must happen before modifications
      if (file.operation === 'backup') {
        const originalFile = files.find(f =>
          f.filePath === file.filePath.replace('.backup', '') &&
          (f.operation === 'modify' || f.operation === 'delete')
        );
        if (originalFile) {
          dependencies.push({
            from: originalFile.id,
            to: file.id,
            type: 'uses',
            required: true,
          });
        }
      }

      // Type files must be created before files that import them
      if (file.filePath.includes('/types/')) {
        const dependentFiles = files.filter(f =>
          f !== file &&
          f.metadata.requiresImports?.some(imp => file.filePath.includes(imp))
        );
        for (const dependent of dependentFiles) {
          dependencies.push({
            from: dependent.id,
            to: file.id,
            type: 'imports',
            required: true,
          });
        }
      }

      // Component dependencies
      if (file.filePath.includes('/components/') && file.metadata.requiresImports) {
        for (const importPath of file.metadata.requiresImports) {
          const dependency = files.find(f => f.filePath.includes(importPath));
          if (dependency && dependency !== file) {
            dependencies.push({
              from: file.id,
              to: dependency.id,
              type: 'imports',
              required: true,
            });
          }
        }
      }
    }

    return dependencies;
  }

  /**
   * Create execution phases based on dependencies
   */
  private createExecutionPhases(
    files: FilePlanItem[],
    dependencies: FileDependency[]
  ): ExecutionPhase[] {
    const phases: ExecutionPhase[] = [];
    const processedFiles = new Set<string>();
    let phaseNumber = 0;

    while (processedFiles.size < files.length) {
      const phaseFiles: FilePlanItem[] = [];

      for (const file of files) {
        if (processedFiles.has(file.id)) continue;

        // Check if all dependencies are satisfied
        const fileDeps = dependencies.filter(d => d.from === file.id);
        const allDepsSatisfied = fileDeps.every(dep => processedFiles.has(dep.to));

        if (allDepsSatisfied) {
          file.phase = phaseNumber;
          phaseFiles.push(file);
          processedFiles.add(file.id);
        }
      }

      if (phaseFiles.length === 0) {
        // Circular dependency or error - break
        // [REMOVED] console.error('Circular dependency detected or all files already processed');
        break;
      }

      const estimatedTime = phaseFiles.reduce((sum, f) => sum + f.estimatedTimeMinutes, 0);
      const parallelizable = phaseFiles.length > 1 && phaseFiles.length <= this.options.maxParallelFiles;

      phases.push({
        phase: phaseNumber,
        name: this.generatePhaseName(phaseNumber, phaseFiles),
        description: this.generatePhaseDescription(phaseFiles),
        files: phaseFiles,
        estimatedTimeMinutes: parallelizable ? Math.max(...phaseFiles.map(f => f.estimatedTimeMinutes)) : estimatedTime,
        parallelizable,
      });

      phaseNumber++;
    }

    return phases;
  }

  /**
   * Generate phase name
   */
  private generatePhaseName(phaseNumber: number, files: FilePlanItem[]): string {
    const phaseNames = ['Foundation', 'Core', 'Features', 'Integration', 'Finalization'];

    if (phaseNumber < phaseNames.length) {
      return `Phase ${phaseNumber + 1}: ${phaseNames[phaseNumber]}`;
    }

    return `Phase ${phaseNumber + 1}: Extended`;
  }

  /**
   * Generate phase description
   */
  private generatePhaseDescription(files: FilePlanItem[]): string {
    const operations = [...new Set(files.map(f => f.operation))];
    const fileTypes = [...new Set(files.map(f => f.metadata.fileType))];

    return `${operations.join(', ')} operations on ${fileTypes.join(', ')} files (${files.length} file${files.length > 1 ? 's' : ''})`;
  }

  /**
   * Determine execution strategy
   */
  private determineExecutionStrategy(
    request: AnalyzedRequest,
    files: FilePlanItem[]
  ): ExecutionStrategy {
    // Manual review for complex or risky operations
    if (request.scope === 'architecture' || files.length > 20) {
      return 'manual-review';
    }

    // Phased execution for features
    if (request.scope === 'feature' || request.scope === 'project-wide') {
      return 'phased';
    }

    // Parallel for independent files
    if (files.length > 3 && files.every(f => f.dependencies.length === 0)) {
      return 'parallel';
    }

    // Sequential for simple cases
    return 'sequential';
  }

  /**
   * Generate warnings
   */
  private generateWarnings(files: FilePlanItem[], dependencies: FileDependency[]): string[] {
    const warnings: string[] = [];

    // Warn about large number of files
    if (files.length > 15) {
      warnings.push(`Large number of files (${files.length}) - consider breaking into smaller tasks`);
    }

    // Warn about very complex files
    const veryComplexFiles = files.filter(f => f.complexity === 'very-complex');
    if (veryComplexFiles.length > 0) {
      warnings.push(`${veryComplexFiles.length} very complex file(s) detected - may require extra review`);
    }

    // Warn about circular dependencies
    const hasCircular = this.detectCircularDependencies(dependencies);
    if (hasCircular) {
      warnings.push('Potential circular dependencies detected - manual review required');
    }

    return warnings;
  }

  /**
   * Detect circular dependencies
   */
  private detectCircularDependencies(dependencies: FileDependency[]): boolean {
    // Simple cycle detection using DFS
    const graph = new Map<string, string[]>();

    for (const dep of dependencies) {
      if (!graph.has(dep.from)) graph.set(dep.from, []);
      graph.get(dep.from)!.push(dep.to);
    }

    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (node: string): boolean => {
      visited.add(node);
      recursionStack.add(node);

      const neighbors = graph.get(node) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (hasCycle(neighbor)) return true;
        } else if (recursionStack.has(neighbor)) {
          return true;
        }
      }

      recursionStack.delete(node);
      return false;
    };

    for (const node of graph.keys()) {
      if (!visited.has(node)) {
        if (hasCycle(node)) return true;
      }
    }

    return false;
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(request: AnalyzedRequest, files: FilePlanItem[]): string[] {
    const recommendations: string[] = [];

    // Recommend tests for new features
    if (request.intent === 'create' && !files.some(f => f.filePath.includes('test'))) {
      recommendations.push('Consider adding test files for new functionality');
    }

    // Recommend documentation
    if (request.scope === 'feature' && !files.some(f => f.metadata.fileType === 'documentation')) {
      recommendations.push('Consider adding documentation for this feature');
    }

    // Recommend type definitions
    if (
      request.metadata.language === 'typescript' &&
      !files.some(f => f.filePath.includes('/types/'))
    ) {
      recommendations.push('Consider defining TypeScript types in a separate file');
    }

    return recommendations;
  }

  /**
   * Sort files by priority and dependencies
   */
  private sortByPriorityAndDependencies(files: FilePlanItem[]): FilePlanItem[] {
    // Simple topological sort would be ideal, but for now just sort by priority
    return files.sort((a, b) => b.priority - a.priority);
  }
}

/**
 * Convenience function to create a file plan
 */
export async function createFilePlan(
  analyzedRequest: AnalyzedRequest,
  options?: PlannerOptions
): Promise<Result<FilePlan, Error>> {
  const planner = new FilePlanner(options);
  return planner.plan(analyzedRequest);
}
