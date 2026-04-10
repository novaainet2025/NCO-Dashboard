/**
 * Context Engineer v1.0
 *
 * Context Optimization Module:
 * - Token budget management
 * - File priority scoring
 * - Recursive prompting support
 * - Meta-prompting for phase-specific contexts
 * - Reflexion agent support
 */

import type { AIProvider } from '@/types/ai-provider';
import { vibeLogger } from '../logger';

// ============================================
// Types
// ============================================

export interface ContextConfig {
  maxTokens: number;
  reservedTokens: number; // For AI response
  priorityWeights: PriorityWeights;
}

export interface PriorityWeights {
  recency: number;      // Recently modified files
  relevance: number;    // Keyword/semantic match
  dependency: number;   // Import/require relationships
  structure: number;    // Core files (index, config)
}

export interface FileContext {
  path: string;
  content: string;
  tokens: number;
  score: number;
  reason: string;
}

export interface ContextBudget {
  total: number;
  used: number;
  remaining: number;
  files: FileContext[];
}

export interface MetaPrompt {
  phase: VibePhase;
  systemPrompt: string;
  contextHints: string[];
  tools: string[];
}

export type VibePhase =
  | 'spec'           // PRD 생성
  | 'architect'      // 아키텍처 설계
  | 'scaffold'       // 프로젝트 구조 생성
  | 'implement'      // 코드 구현
  | 'test'           // 테스트 작성
  | 'review'         // 코드 리뷰
  | 'refactor'       // 리팩토링
  | 'deploy'         // 배포
  | 'holistic';      // 전체적 분석 (PRP 생성용)

export interface RecursiveTask {
  id: string;
  parentId?: string;
  depth: number;
  maxDepth: number;
  prompt: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  subtasks: RecursiveTask[];
  result?: string;
}

export interface ReflexionState {
  iteration: number;
  maxIterations: number;
  action: string;
  evaluation: string;
  reflection: string;
  shouldRetry: boolean;
  history: ReflexionEntry[];
}

export interface ReflexionEntry {
  iteration: number;
  action: string;
  result: string;
  evaluation: 'success' | 'partial' | 'failure';
  reflection: string;
  improvement: string;
}

// ============================================
// Default Configuration
// ============================================

const DEFAULT_CONFIG: ContextConfig = {
  maxTokens: 100000, // ~100k context window
  reservedTokens: 20000, // Reserve for response
  priorityWeights: {
    recency: 0.2,
    relevance: 0.4,
    dependency: 0.25,
    structure: 0.15,
  },
};

// ============================================
// Meta Prompts for Each Phase
// ============================================

const META_PROMPTS: Record<VibePhase, MetaPrompt> = {
  spec: {
    phase: 'spec',
    systemPrompt: `You are a Product Manager AI specializing in requirements gathering.

Your role:
1. Ask clarifying questions (Socratic method)
2. Identify user needs and pain points
3. Define clear, measurable requirements
4. Create user stories in standard format

Output format:
- PRD document sections
- User stories (As a... I want... So that...)
- Acceptance criteria (Given/When/Then)`,
    contextHints: ['existing docs', 'similar projects', 'user feedback'],
    tools: ['ask_question', 'create_prd', 'list_requirements'],
  },

  architect: {
    phase: 'architect',
    systemPrompt: `You are a Software Architect AI specializing in system design.

Your role:
1. Analyze requirements and constraints
2. Design scalable, maintainable architecture
3. Select appropriate technologies
4. Create architecture diagrams

Output format:
- Architecture decision records (ADR)
- Mermaid diagrams (component, sequence, data flow)
- Technology recommendations with rationale`,
    contextHints: ['project structure', 'existing patterns', 'tech stack'],
    tools: ['analyze_structure', 'generate_diagram', 'create_cursorrules'],
  },

  scaffold: {
    phase: 'scaffold',
    systemPrompt: `You are a Project Scaffolding AI specializing in project setup.

Your role:
1. Create directory structure
2. Set up configuration files
3. Initialize dependencies
4. Create boilerplate code

Output format:
- File tree with explanations
- Configuration files (package.json, tsconfig, etc.)
- Initial component templates`,
    contextHints: ['architecture docs', 'tech stack', 'conventions'],
    tools: ['create_file', 'create_directory', 'install_dependencies'],
  },

  implement: {
    phase: 'implement',
    systemPrompt: `You are a Senior Developer AI specializing in code implementation.

Your role:
1. Write clean, working code
2. Follow existing patterns and conventions
3. Implement features incrementally
4. Handle edge cases and errors

Guidelines:
- Complete implementations (no TODOs or placeholders)
- Modern syntax (ES6+, TypeScript)
- Proper error handling
- Meaningful variable/function names`,
    contextHints: ['related components', 'type definitions', 'existing utils'],
    tools: ['write_file', 'edit_file', 'run_command'],
  },

  test: {
    phase: 'test',
    systemPrompt: `You are a QA Engineer AI specializing in test-driven development.

Your role:
1. Write failing tests first (Red phase)
2. Identify edge cases and error conditions
3. Create comprehensive test suites
4. Ensure high coverage

TDD Cycle:
1. RED: Write failing test
2. GREEN: Implement to pass
3. REFACTOR: Improve code quality

Output format:
- Test files with clear descriptions
- Unit tests, integration tests
- Mock data and fixtures`,
    contextHints: ['implementation files', 'test utils', 'mock data'],
    tools: ['write_test', 'run_tests', 'check_coverage'],
  },

  review: {
    phase: 'review',
    systemPrompt: `You are a Code Review AI specializing in quality assurance.

Your role:
1. Review code for bugs and issues
2. Check coding standards compliance
3. Identify security vulnerabilities
4. Suggest improvements

Review checklist:
- Logic correctness
- Error handling
- Performance
- Security
- Readability
- Test coverage`,
    contextHints: ['changed files', 'test results', 'coding standards'],
    tools: ['analyze_code', 'suggest_fix', 'add_comment'],
  },

  refactor: {
    phase: 'refactor',
    systemPrompt: `You are a Refactoring AI specializing in code improvement.

Your role:
1. Improve code without changing behavior
2. Reduce complexity and duplication
3. Extract reusable patterns
4. Optimize performance

Refactoring techniques:
- Extract function/component
- Rename for clarity
- Simplify conditionals
- Remove dead code
- Apply design patterns`,
    contextHints: ['code smells', 'duplication', 'complexity metrics'],
    tools: ['analyze_complexity', 'extract_function', 'rename_symbol'],
  },

  deploy: {
    phase: 'deploy',
    systemPrompt: `You are a DevOps AI specializing in deployment.

Your role:
1. Prepare deployment artifacts
2. Configure CI/CD pipelines
3. Set up monitoring and logging
4. Ensure zero-downtime deployment

Deployment checklist:
- Build succeeds
- Tests pass
- Environment variables set
- Database migrations ready
- Rollback plan documented`,
    contextHints: ['build config', 'environment vars', 'deployment scripts'],
    tools: ['build', 'deploy', 'rollback', 'check_health'],
  },

  holistic: {
    phase: 'holistic',
    systemPrompt: `You are a Product Requirements Prompt (PRP) Generator AI.

Your role:
1. Analyze the user's request holistically
2. Generate a comprehensive PRP document covering all aspects
3. Include design system, technical constraints, and quality checklist
4. Identify potential issues and suggest solutions upfront

PRP sections:
- User requirements (verbatim)
- Page/component structure
- Design system specifications
- Technical constraints
- Accessibility requirements
- Quality checklist

Output format:
- Structured PRP document
- Estimated complexity (low/medium/high)
- Suggested implementation phases`,
    contextHints: ['all project files', 'existing patterns', 'user history'],
    tools: ['generate_prp', 'analyze_intent', 'score_confidence'],
  },
};

// ============================================
// Context Engineer Class
// ============================================

export class ContextEngineer {
  private config: ContextConfig;
  private currentPhase: VibePhase = 'implement';
  private contextCache: Map<string, FileContext> = new Map();
  private recursiveTasks: Map<string, RecursiveTask> = new Map();
  private reflexionState: ReflexionState | null = null;
  private sendToAI: ((provider: AIProvider, prompt: string) => Promise<string>) | null = null;

  constructor(config: Partial<ContextConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Set AI communication function
   */
  setAIFunction(fn: (provider: AIProvider, prompt: string) => Promise<string>): void {
    this.sendToAI = fn;
  }

  /**
   * Set current phase
   */
  setPhase(phase: VibePhase): void {
    this.currentPhase = phase;
  }

  /**
   * Get meta prompt for current phase
   */
  getMetaPrompt(): MetaPrompt {
    return META_PROMPTS[this.currentPhase];
  }

  /**
   * Build import dependency graph from file contents.
   * Returns a map of filePath -> [imported file paths]
   */
  buildImportGraph(files: Array<{ path: string; content: string }>): Map<string, string[]> {
    const graph = new Map<string, string[]>();
    const filePathSet = new Set(files.map(f => f.path));

    for (const file of files) {
      const imports: string[] = [];
      // Match: import ... from './path' or import ... from '../path'
      const importPattern = /import\s+(?:[\w{}\s,*]+\s+from\s+)?['"](\.[^'"]+)['"]/g;
      let match;
      while ((match = importPattern.exec(file.content)) !== null) {
        const importPath = match[1];
        // Resolve relative path to project path
        const resolvedPaths = this.resolveImportPath(file.path, importPath, filePathSet);
        imports.push(...resolvedPaths);
      }
      graph.set(file.path, imports);
    }

    return graph;
  }

  /**
   * Resolve a relative import path to actual file paths
   */
  private resolveImportPath(fromFile: string, importPath: string, knownPaths: Set<string>): string[] {
    // Get directory of the importing file
    const parts = fromFile.split('/');
    parts.pop();
    const dir = parts.join('/');

    // Resolve relative path
    const segments = importPath.split('/');
    const resolvedParts = dir.split('/');
    for (const seg of segments) {
      if (seg === '.') continue;
      else if (seg === '..') resolvedParts.pop();
      else resolvedParts.push(seg);
    }
    const basePath = resolvedParts.join('/');

    // Try common extensions
    const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '.css', '/index.ts', '/index.tsx', '/index.js'];
    const matches: string[] = [];
    for (const ext of extensions) {
      const candidate = basePath + ext;
      if (knownPaths.has(candidate)) {
        matches.push(candidate);
        break;
      }
    }
    return matches;
  }

  /**
   * Extract export signatures from a file (for compact dependency context)
   */
  private extractExportSignatures(content: string): string[] {
    const signatures: string[] = [];
    // Named exports: export function/const/class/type/interface
    const namedPattern = /export\s+(?:default\s+)?(?:function|const|let|var|class|type|interface)\s+([\w]+)/g;
    let match;
    while ((match = namedPattern.exec(content)) !== null) {
      signatures.push(match[1]);
    }
    // Re-exports: export { a, b } from './x'
    const reExportPattern = /export\s+\{([^}]+)\}/g;
    while ((match = reExportPattern.exec(content)) !== null) {
      const names = match[1].split(',').map(s => s.trim().split(/\s+as\s+/).pop()?.trim()).filter(Boolean);
      signatures.push(...(names as string[]));
    }
    return signatures;
  }

  /**
   * Build dependency context string for AI prompt
   */
  buildDependencyContext(
    targetFile: string,
    files: Array<{ path: string; content: string }>
  ): string {
    const graph = this.buildImportGraph(files);
    const deps = graph.get(targetFile) || [];
    if (deps.length === 0) return '';

    const lines: string[] = ['Current file imports:'];
    const fileMap = new Map(files.map(f => [f.path, f]));

    for (const dep of deps) {
      const depFile = fileMap.get(dep);
      if (depFile) {
        const exports = this.extractExportSignatures(depFile.content);
        if (exports.length > 0) {
          lines.push(`- ./${dep} (exports: ${exports.slice(0, 8).join(', ')}${exports.length > 8 ? ', ...' : ''})`);
        } else {
          lines.push(`- ./${dep}`);
        }
      }
    }

    return lines.join('\n');
  }

  /**
   * Build optimized context within token budget
   * @param openFilePaths - Currently open files in editor (highest priority)
   * @param recentlyModifiedPaths - Files modified in current session
   * @param conversationFiles - Files mentioned/created in previous chat messages
   */
  buildContext(
    files: Array<{ path: string; content: string }>,
    query: string,
    openFilePaths?: string[],
    recentlyModifiedPaths?: string[],
    conversationFiles?: string[]
  ): ContextBudget {
    const availableTokens = this.config.maxTokens - this.config.reservedTokens;
    const scoredFiles: FileContext[] = [];

    // Build priority sets for O(1) lookup
    const openSet = new Set(openFilePaths || []);
    const recentSet = new Set(recentlyModifiedPaths || []);
    const convSet = new Set(conversationFiles || []);

    // Build import graph for dependency-based scoring
    const importGraph = this.buildImportGraph(files);
    const importedByPriority = new Set<string>();
    const priorityFiles = [...openSet, ...recentSet];
    for (const pf of priorityFiles) {
      const deps = importGraph.get(pf) || [];
      for (const dep of deps) importedByPriority.add(dep);
    }

    // Score each file
    for (const file of files) {
      const tokens = this.estimateTokens(file.content);
      let score = this.scoreFile(file, query);
      const reasons: string[] = [];

      // Boost: currently open in editor (highest priority)
      if (openSet.has(file.path)) {
        score += 0.5;
        reasons.push('Currently open');
      }

      // Boost: recently modified in this session
      if (recentSet.has(file.path)) {
        score += 0.3;
        reasons.push('Recently modified');
      }

      // Boost: mentioned in conversation history
      if (convSet.has(file.path)) {
        score += 0.2;
        reasons.push('In conversation');
      }

      // Boost: directly imported by open/recent files (real import graph)
      if (importedByPriority.has(file.path)) {
        score += 0.25;
        reasons.push('Imported by priority file');
      }

      const baseReason = this.explainScore(file, query);
      const fullReason = [...(baseReason ? [baseReason] : []), ...reasons].join('; ');

      scoredFiles.push({
        path: file.path,
        content: file.content,
        tokens,
        score: Math.min(2, score), // Allow scores > 1 for boosted files
        reason: fullReason,
      });
    }

    // Sort by score (descending)
    scoredFiles.sort((a, b) => b.score - a.score);

    // Select files within budget
    const selected: FileContext[] = [];
    let usedTokens = 0;

    for (const file of scoredFiles) {
      if (usedTokens + file.tokens <= availableTokens) {
        selected.push(file);
        usedTokens += file.tokens;
        this.contextCache.set(file.path, file);
      }
    }

    return {
      total: availableTokens,
      used: usedTokens,
      remaining: availableTokens - usedTokens,
      files: selected,
    };
  }

  /**
   * Estimate token count (rough: ~4 chars per token)
   */
  private estimateTokens(content: string): number {
    return Math.ceil(content.length / 4);
  }

  /**
   * Score file relevance
   */
  private scoreFile(file: { path: string; content: string }, query: string): number {
    const weights = this.config.priorityWeights;
    let score = 0;

    // Relevance: keyword matching
    const queryWords = query.toLowerCase().split(/\s+/);
    const contentLower = file.content.toLowerCase();
    const pathLower = file.path.toLowerCase();

    for (const word of queryWords) {
      if (word.length > 2) {
        if (contentLower.includes(word)) score += weights.relevance * 0.5;
        if (pathLower.includes(word)) score += weights.relevance * 0.5;
      }
    }

    // Structure: core files get bonus
    if (this.isCoreFile(file.path)) {
      score += weights.structure;
    }

    // Dependency: import relationships (simplified)
    const importMatches = file.content.match(/import\s+.*from/g) || [];
    score += Math.min(weights.dependency, importMatches.length * 0.05);

    // Recency: could be based on file mtime (simplified here)
    // For now, give a small base score
    score += weights.recency * 0.5;

    return Math.min(1, score);
  }

  /**
   * Check if file is a core/critical file
   */
  private isCoreFile(path: string): boolean {
    const corePatterns = [
      'index.ts', 'index.tsx', 'index.js',
      'app.ts', 'app.tsx', 'App.tsx',
      'package.json', 'tsconfig.json',
      'config', 'constants', 'types',
    ];

    return corePatterns.some(pattern =>
      path.toLowerCase().includes(pattern.toLowerCase())
    );
  }

  /**
   * Explain why file was scored high/low
   */
  private explainScore(file: { path: string; content: string }, query: string): string {
    const reasons: string[] = [];

    if (this.isCoreFile(file.path)) {
      reasons.push('Core file');
    }

    const queryWords = query.toLowerCase().split(/\s+/);
    const matches = queryWords.filter(w =>
      w.length > 2 && file.path.toLowerCase().includes(w)
    );
    if (matches.length > 0) {
      reasons.push(`Path matches: ${matches.join(', ')}`);
    }

    return reasons.length > 0 ? reasons.join('; ') : 'General context';
  }

  /**
   * Create recursive task decomposition
   */
  async createRecursiveTask(
    prompt: string,
    maxDepth: number = 3
  ): Promise<RecursiveTask> {
    const rootTask: RecursiveTask = {
      id: `task_${Date.now()}`,
      depth: 0,
      maxDepth,
      prompt,
      status: 'pending',
      subtasks: [],
    };

    this.recursiveTasks.set(rootTask.id, rootTask);

    // Decompose if AI available
    if (this.sendToAI) {
      await this.decomposeTask(rootTask);
    }

    return rootTask;
  }

  /**
   * Decompose task into subtasks using AI
   */
  private async decomposeTask(task: RecursiveTask): Promise<void> {
    if (task.depth >= task.maxDepth || !this.sendToAI) {
      return;
    }

    const prompt = `Decompose this task into 2-4 smaller subtasks:

Task: ${task.prompt}

Return JSON array of subtask descriptions:
["subtask 1 description", "subtask 2 description", ...]

If the task is already atomic (can't be meaningfully split), return: []`;

    try {
      const response = await this.sendToAI('claude-code', prompt);
      const subtaskDescriptions = this.parseJSONArray(response);

      if (subtaskDescriptions.length === 0) {
        return; // Task is atomic
      }

      for (let i = 0; i < subtaskDescriptions.length; i++) {
        const subtask: RecursiveTask = {
          id: `${task.id}_${i}`,
          parentId: task.id,
          depth: task.depth + 1,
          maxDepth: task.maxDepth,
          prompt: subtaskDescriptions[i],
          status: 'pending',
          subtasks: [],
        };

        task.subtasks.push(subtask);
        this.recursiveTasks.set(subtask.id, subtask);

        // Recursively decompose
        await this.decomposeTask(subtask);
      }
    } catch (error) {
      vibeLogger.error('[ContextEngineer] Task decomposition failed:', error);
    }
  }

  /**
   * Execute recursive task tree
   */
  async executeRecursiveTask(
    taskId: string,
    executor: (prompt: string) => Promise<string>
  ): Promise<string> {
    const task = this.recursiveTasks.get(taskId);
    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }

    task.status = 'in_progress';

    // Execute subtasks first (bottom-up)
    const subtaskResults: string[] = [];
    for (const subtask of task.subtasks) {
      const result = await this.executeRecursiveTask(subtask.id, executor);
      subtaskResults.push(result);
    }

    // Execute this task with subtask context
    let taskPrompt = task.prompt;
    if (subtaskResults.length > 0) {
      taskPrompt += `\n\nSubtask results:\n${subtaskResults.join('\n---\n')}`;
    }

    try {
      task.result = await executor(taskPrompt);
      task.status = 'completed';
    } catch (error) {
      task.status = 'failed';
      task.result = `Error: ${error}`;
    }

    return task.result || '';
  }

  /**
   * Initialize reflexion loop
   */
  initReflexion(maxIterations: number = 5): ReflexionState {
    this.reflexionState = {
      iteration: 0,
      maxIterations,
      action: '',
      evaluation: '',
      reflection: '',
      shouldRetry: false,
      history: [],
    };

    return this.reflexionState;
  }

  /**
   * Execute reflexion iteration
   */
  async reflexionIterate(
    action: string,
    result: string,
    evaluator: (result: string) => Promise<{ success: boolean; feedback: string }>
  ): Promise<ReflexionState> {
    if (!this.reflexionState) {
      throw new Error('Reflexion not initialized. Call initReflexion first.');
    }

    if (!this.sendToAI) {
      throw new Error('AI function not set.');
    }

    const state = this.reflexionState;
    state.iteration++;
    state.action = action;

    // Evaluate result
    const evaluation = await evaluator(result);

    // Generate reflection using AI
    const reflectionPrompt = `You are a Reflexion agent. Analyze this action and its result.

Action taken: ${action}
Result: ${result.substring(0, 1000)}...
Evaluation: ${evaluation.success ? 'SUCCESS' : 'FAILURE'}
Feedback: ${evaluation.feedback}

Previous attempts:
${state.history.map(h => `- Iteration ${h.iteration}: ${h.evaluation} - ${h.reflection}`).join('\n')}

Generate a brief reflection (what went wrong/right) and suggest improvement for next attempt.
Format:
REFLECTION: [Your analysis]
IMPROVEMENT: [Specific suggestion]
SHOULD_RETRY: [YES if improvement is possible, NO if action was successful or hopeless]`;

    const reflectionResponse = await this.sendToAI('claude-code', reflectionPrompt);

    // Parse reflection
    const reflectionMatch = reflectionResponse.match(/REFLECTION:\s*(.+?)(?=IMPROVEMENT:|$)/s);
    const improvementMatch = reflectionResponse.match(/IMPROVEMENT:\s*(.+?)(?=SHOULD_RETRY:|$)/s);
    const retryMatch = reflectionResponse.match(/SHOULD_RETRY:\s*(YES|NO)/i);

    state.evaluation = evaluation.feedback;
    state.reflection = reflectionMatch?.[1]?.trim() || 'Unable to reflect';
    state.shouldRetry = !evaluation.success &&
                        retryMatch?.[1]?.toUpperCase() === 'YES' &&
                        state.iteration < state.maxIterations;

    // Record history
    state.history.push({
      iteration: state.iteration,
      action,
      result: result.substring(0, 500),
      evaluation: evaluation.success ? 'success' : 'failure',
      reflection: state.reflection,
      improvement: improvementMatch?.[1]?.trim() || '',
    });

    return state;
  }

  /**
   * Get improved prompt based on reflexion
   */
  getImprovedPrompt(originalPrompt: string): string {
    if (!this.reflexionState || this.reflexionState.history.length === 0) {
      return originalPrompt;
    }

    const lastEntry = this.reflexionState.history[this.reflexionState.history.length - 1];

    return `${originalPrompt}

IMPORTANT - Previous attempt failed. Apply this improvement:
${lastEntry.improvement}

Reflection from previous attempt:
${lastEntry.reflection}`;
  }

  /**
   * Parse JSON array from AI response
   */
  private parseJSONArray(response: string): string[] {
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  }

  /**
   * Generate a PRP (Product Requirements Prompt) for the given user prompt.
   * Uses the holistic phase to analyze the request comprehensively.
   */
  async generatePRP(userPrompt: string): Promise<string> {
    const previousPhase = this.currentPhase;
    this.setPhase('holistic');

    if (!this.sendToAI) {
      this.setPhase(previousPhase);
      return userPrompt; // Fallback: return original
    }

    const metaPrompt = this.getMetaPrompt();
    const prompt = `${metaPrompt.systemPrompt}

User Request: ${userPrompt}

Generate a comprehensive PRP document for this request.`;

    try {
      const result = await this.sendToAI('claude-code', prompt);
      this.setPhase(previousPhase);
      return result;
    } catch {
      this.setPhase(previousPhase);
      return userPrompt;
    }
  }

  /**
   * Inject power keywords into a prompt for higher quality AI output.
   * Based on context-engineering-intro research.
   */
  injectPowerKeywords(prompt: string): string {
    const lower = prompt.toLowerCase();
    const additions: string[] = [];

    // Quality keywords
    if (!lower.includes('production-ready')) additions.push('production-ready');
    if (!lower.includes('no placeholder') && !lower.includes('no todo')) additions.push('no placeholders or TODOs');
    if (!lower.includes('complete')) additions.push('complete implementation');

    // Phase-specific keywords
    const phaseKws: Record<string, string[]> = {
      implement: ['working code', 'proper imports', 'type safety'],
      test: ['edge cases', 'error scenarios'],
      review: ['best practices', 'security'],
      architect: ['scalable', 'maintainable'],
    };

    const relevant = phaseKws[this.currentPhase] || [];
    for (const kw of relevant) {
      if (!lower.includes(kw.toLowerCase())) {
        additions.push(kw);
      }
    }

    if (additions.length === 0) return prompt;
    return `${prompt}\n\nKey requirements: ${additions.slice(0, 5).join(', ')}.`;
  }

  /**
   * Get current context budget info
   */
  getContextInfo(): { maxTokens: number; cached: number } {
    let cachedTokens = 0;
    for (const file of this.contextCache.values()) {
      cachedTokens += file.tokens;
    }

    return {
      maxTokens: this.config.maxTokens - this.config.reservedTokens,
      cached: cachedTokens,
    };
  }

  /**
   * Clear context cache
   */
  clearCache(): void {
    this.contextCache.clear();
  }

  /**
   * Get all meta prompts
   */
  getAllMetaPrompts(): Record<VibePhase, MetaPrompt> {
    return META_PROMPTS;
  }

  /**
   * Get current phase
   */
  getCurrentPhase(): VibePhase {
    return this.currentPhase;
  }

  /**
   * Get reflexion state
   */
  getReflexionState(): ReflexionState | null {
    return this.reflexionState;
  }

  /**
   * Create a rolling context window for clone refinement.
   * Maintains a 2000-token sliding window of context entries.
   */
  createRollingContext(maxTokens = 2000): {
    add: (text: string) => void;
    getContext: () => string;
    clear: () => void;
  } {
    const entries: Array<{ text: string; tokens: number }> = [];

    return {
      add: (text: string) => {
        const tokens = Math.ceil(text.length / 4);
        entries.push({ text, tokens });
        let total = entries.reduce((s, e) => s + e.tokens, 0);
        while (total > maxTokens && entries.length > 1) {
          const removed = entries.shift();
          if (removed) total -= removed.tokens;
        }
      },
      getContext: () => entries.map(e => e.text).join('\n\n'),
      clear: () => { entries.length = 0; },
    };
  }

  /**
   * Build a Webflow/Framer-quality system prompt with all best practices.
   * Integrates: bolt.diy artifact format + context-engineering power keywords + openv0 quality scoring.
   */
  buildWebflowSystemPrompt(intent: string, existingFiles?: string[]): string {
    const isNewProject = !existingFiles || existingFiles.length === 0;

    return `You are an expert AI developer creating Webflow/Framer-quality web applications.

## OUTPUT FORMAT
You MUST output code using this format:
- For each file, start with: // filepath: path/to/file.ext
- Then the complete file content
- Separate files with a blank line
- NEVER use markdown code fences (\`\`\`)
- NEVER include explanations before or after code

## CRITICAL RULES
1. COMPLETE CODE ONLY - No placeholders, no TODOs, no "// add more here"
2. PRODUCTION READY - Handle edge cases, loading states, error states
3. MOBILE FIRST - Start with mobile layout, add responsive breakpoints
4. ANIMATIONS REQUIRED - Every section needs entrance animation, every button needs hover/tap
5. SEMANTIC HTML - Use proper elements: main, section, article, header, footer, nav
6. ACCESSIBLE - aria-labels, proper heading hierarchy, focus states
7. CONSISTENT DESIGN - Use ONE color palette, ONE spacing system (8px grid), ONE typography scale

## DESIGN SYSTEM
Colors: Use Tailwind color families (slate, blue, purple, etc.)
Spacing: p-2(8px), p-4(16px), p-6(24px), p-8(32px), p-12(48px), p-16(64px)
Typography: text-sm, text-base, text-lg, text-xl, text-2xl, text-3xl, text-4xl, text-5xl
Borders: rounded-lg, rounded-xl, rounded-2xl, rounded-full
Shadows: shadow-sm, shadow-md, shadow-lg, shadow-xl

## ANIMATION PATTERNS (Framer Motion)
\`\`\`
// Section entrance (REQUIRED on every section)
<motion.section
  initial={{ opacity: 0, y: 40 }}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, margin: "-100px" }}
  transition={{ duration: 0.6 }}
>

// Staggered children (for card grids, lists)
<motion.div variants={{ show: { transition: { staggerChildren: 0.1 } } }}>
  {items.map((item, i) => (
    <motion.div key={i} variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
      ...
    </motion.div>
  ))}
</motion.div>

// Button hover/tap (REQUIRED on every button)
<motion.button whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.98 }}>

// Scroll progress indicator
const { scrollYProgress } = useScroll();
<motion.div style={{ scaleX: scrollYProgress }} className="fixed top-0 left-0 right-0 h-1 bg-blue-500 origin-left z-50" />
\`\`\`

## RESPONSIVE BREAKPOINTS (TEST MENTALLY AT EACH)
320px → Single column, stack everything, hide non-essential
768px → Two columns where appropriate, show tablet nav
1024px → Full layout, sidebar visible
1440px → Max-width container, comfortable spacing

${isNewProject ? `
## PROJECT STRUCTURE (New Project)
Generate these files:
1. src/App.jsx - Main app with React Router if multi-page
2. src/index.css - Tailwind directives + custom styles
3. src/components/Navbar.jsx - Responsive navigation
4. src/components/Hero.jsx - Hero section with animations
5. src/components/[Sections].jsx - Other sections as separate components
6. src/components/Footer.jsx - Multi-column footer
` : `
## EXISTING PROJECT
Modify only the files relevant to the request.
Use search_replace blocks for targeted edits.
Existing files: ${existingFiles!.slice(0, 10).join(', ')}
`}

USER REQUEST: "${intent}"

Generate complete, high-quality code:`;
  }

  /**
   * Reset all state
   */
  reset(): void {
    this.contextCache.clear();
    this.recursiveTasks.clear();
    this.reflexionState = null;
    this.currentPhase = 'implement';
  }
}

// ============================================
// Singleton Instance
// ============================================

export const contextEngineer = new ContextEngineer();

export default contextEngineer;
