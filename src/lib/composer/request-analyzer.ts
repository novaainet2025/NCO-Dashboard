/**
import { Code, File, Replace, Target } from 'lucide-react';

 * Request Analyzer
 *
 * Analyzes user requests to extract intent, identify target files,
 * and determine the scope of work required.
 *
 * Part of the Composer Orchestrator (AG-06) - TASK-P4-002
 */

import type { Result } from '../types/result';
import { Result as R } from '../types/result';

/**
 * Intent types for code generation requests
 */
export type RequestIntent =
  | 'create'      // Create new files/features
  | 'modify'      // Modify existing code
  | 'refactor'    // Refactor existing code
  | 'fix'         // Fix bugs or issues
  | 'delete'      // Remove code/files
  | 'test'        // Add/modify tests
  | 'document'    // Add/update documentation
  | 'optimize'    // Performance optimization
  | 'unknown';    // Cannot determine intent

/**
 * Scope of the request
 */
export type RequestScope =
  | 'single-file'     // Changes to a single file
  | 'multi-file'      // Changes across multiple related files
  | 'feature'         // New feature spanning multiple files
  | 'project-wide'    // Changes affecting entire project
  | 'architecture';   // Architectural changes

/**
 * Confidence level for analysis results
 */
export type ConfidenceLevel = 'low' | 'medium' | 'high';

/**
 * Target file information
 */
export interface TargetFile {
  path: string;
  exists: boolean;
  action: 'create' | 'modify' | 'delete' | 'read';
  reason: string;
  priority: number; // 1-10, higher = more important
}

/**
 * Parsed request metadata
 */
export interface RequestMetadata {
  hasFileReferences: boolean;
  hasCodeSnippets: boolean;
  hasErrorMessages: boolean;
  hasDependencies: boolean;
  estimatedComplexity: 'trivial' | 'simple' | 'moderate' | 'complex' | 'very-complex';
  language?: string;
  framework?: string;
}

/**
 * Analyzed request result
 */
export interface AnalyzedRequest {
  intent: RequestIntent;
  scope: RequestScope;
  targetFiles: TargetFile[];
  metadata: RequestMetadata;
  confidence: ConfidenceLevel;
  summary: string;
  extractedRequirements: string[];
  suggestedApproach?: string;
}

/**
 * Request analysis options
 */
export interface AnalyzerOptions {
  projectRoot?: string;
  existingFiles?: string[];
  maxTargetFiles?: number;
  strictMode?: boolean;
}

/**
 * Request Analyzer Class
 */
export class RequestAnalyzer {
  private options: Required<AnalyzerOptions>;

  constructor(options: AnalyzerOptions = {}) {
    this.options = {
      projectRoot: options.projectRoot || '/mnt/d/NCO-Dashboard',
      existingFiles: options.existingFiles || [],
      maxTargetFiles: options.maxTargetFiles || 20,
      strictMode: options.strictMode || false,
    };
  }

  /**
   * Analyze a user request
   */
  public async analyze(request: string): Promise<Result<AnalyzedRequest, Error>> {
    try {
      const normalizedRequest = this.normalizeRequest(request);

      const intent = this.extractIntent(normalizedRequest);
      const scope = this.determineScope(normalizedRequest, intent);
      const targetFiles = this.identifyTargetFiles(normalizedRequest, intent);
      const metadata = this.extractMetadata(normalizedRequest);
      const confidence = this.calculateConfidence(normalizedRequest, intent, targetFiles);
      const requirements = this.extractRequirements(normalizedRequest);
      const summary = this.generateSummary(normalizedRequest, intent, scope);
      const suggestedApproach = this.suggestApproach(intent, scope, targetFiles);

      const result: AnalyzedRequest = {
        intent,
        scope,
        targetFiles,
        metadata,
        confidence,
        summary,
        extractedRequirements: requirements,
        suggestedApproach,
      };

      return R.ok(result);
    } catch (error) {
      return R.err(error instanceof Error ? error : new Error('Unknown analysis error'));
    }
  }

  /**
   * Normalize the request text
   */
  private normalizeRequest(request: string): string {
    return request
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  /**
   * Extract the primary intent from the request
   */
  private extractIntent(request: string): RequestIntent {
    const intentPatterns: Record<RequestIntent, RegExp[]> = {
      create: [
        /\b(create|add|new|generate|build|make|implement)\b/,
        /\bscaffold\b/,
        /\bfrom scratch\b/,
      ],
      modify: [
        /\b(modify|change|update|edit|alter|adjust)\b/,
        /\b(enhance|improve|extend)\b/,
      ],
      refactor: [
        /\b(refactor|restructure|reorganize|clean up)\b/,
        /\bimprove (code|structure)\b/,
      ],
      fix: [
        /\b(fix|repair|resolve|solve|debug)\b/,
        /\b(bug|error|issue|problem)\b/,
      ],
      delete: [
        /\b(delete|remove|drop|eliminate)\b/,
      ],
      test: [
        /\b(test|spec|unit test|integration test)\b/,
        /\btest (coverage|suite)\b/,
      ],
      document: [
        /\b(document|comment|doc|readme)\b/,
        /\badd (documentation|comments)\b/,
      ],
      optimize: [
        /\b(optimize|performance|speed up|improve performance)\b/,
        /\breduce (memory|cpu|latency)\b/,
      ],
      unknown: [],
    };

    // Count matches for each intent
    const intentScores: Record<string, number> = {};

    for (const [intent, patterns] of Object.entries(intentPatterns)) {
      if (intent === 'unknown') continue;

      let score = 0;
      for (const pattern of patterns) {
        if (pattern.test(request)) {
          score++;
        }
      }
      intentScores[intent] = score;
    }

    // Find the intent with highest score
    const maxScore = Math.max(...Object.values(intentScores));
    if (maxScore === 0) return 'unknown';

    const topIntent = Object.entries(intentScores)
      .find(([, score]) => score === maxScore)?.[0];

    return (topIntent as RequestIntent) || 'unknown';
  }

  /**
   * Determine the scope of the request
   */
  private determineScope(request: string, intent: RequestIntent): RequestScope {
    // Architecture scope indicators
    if (
      /\b(architecture|design pattern|system|entire project)\b/.test(request) ||
      /\brefactor (all|entire|whole)\b/.test(request)
    ) {
      return 'architecture';
    }

    // Project-wide scope indicators
    if (
      /\b(project-wide|everywhere|all files|globally)\b/.test(request) ||
      /\bacross (the )?(entire )?project\b/.test(request)
    ) {
      return 'project-wide';
    }

    // Feature scope indicators
    if (
      /\b(feature|module|component|system)\b/.test(request) ||
      intent === 'create' && /\bnew\b/.test(request)
    ) {
      return 'feature';
    }

    // Multi-file scope indicators
    if (
      /\b(multiple|several|files|components)\b/.test(request) ||
      /\band\b.*\band\b/.test(request) // Multiple "and" suggests multiple items
    ) {
      return 'multi-file';
    }

    // Default to single-file
    return 'single-file';
  }

  /**
   * Identify target files from the request
   */
  private identifyTargetFiles(request: string, intent: RequestIntent): TargetFile[] {
    const targetFiles: TargetFile[] = [];

    // Extract file paths from request
    const pathPatterns = [
      /(?:^|\s)((?:\/|\.\/|@\/)?(?:[\w-]+\/)*[\w-]+\.[a-z]+)/gi,
      /`([^`]+\.[a-z]+)`/gi,
      /['"]([^'"]+\.[a-z]+)['"]/gi,
    ];

    const foundPaths = new Set<string>();
    for (const pattern of pathPatterns) {
      const matches = request.matchAll(pattern);
      for (const match of matches) {
        foundPaths.add(match[1]);
      }
    }

    // Convert found paths to TargetFile objects
    for (const path of foundPaths) {
      const normalizedPath = this.normalizePath(path);
      const exists = this.options.existingFiles.includes(normalizedPath);

      targetFiles.push({
        path: normalizedPath,
        exists,
        action: this.inferFileAction(intent, exists),
        reason: `Referenced in request`,
        priority: exists ? 8 : 6,
      });
    }

    // Infer additional files based on intent and context
    const inferredFiles = this.inferAdditionalFiles(request, intent);
    targetFiles.push(...inferredFiles);

    // Sort by priority
    targetFiles.sort((a, b) => b.priority - a.priority);

    // Limit to max target files
    return targetFiles.slice(0, this.options.maxTargetFiles);
  }

  /**
   * Infer file action based on intent and file existence
   */
  private inferFileAction(
    intent: RequestIntent,
    exists: boolean
  ): 'create' | 'modify' | 'delete' | 'read' {
    if (intent === 'delete') return 'delete';
    if (intent === 'create' && !exists) return 'create';
    if (exists) return 'modify';
    return 'create';
  }

  /**
   * Normalize file path
   */
  private normalizePath(path: string): string {
    // Replace @/ with src/
    path = path.replace(/^@\//, 'src/');

    // Ensure it starts with project root
    if (!path.startsWith('/')) {
      path = `${this.options.projectRoot}/src/${path}`;
    }

    return path;
  }

  /**
   * Infer additional files based on context
   */
  private inferAdditionalFiles(request: string, intent: RequestIntent): TargetFile[] {
    const inferred: TargetFile[] = [];

    // If creating a component, suggest related files
    if (intent === 'create' && /component/.test(request)) {
      const componentName = this.extractComponentName(request);
      if (componentName) {
        inferred.push({
          path: `${this.options.projectRoot}/src/components/${componentName}.tsx`,
          exists: false,
          action: 'create',
          reason: 'Inferred component file',
          priority: 9,
        });
      }
    }

    // If creating a hook, suggest hook file
    if (intent === 'create' && /hook/.test(request)) {
      const hookName = this.extractHookName(request);
      if (hookName) {
        inferred.push({
          path: `${this.options.projectRoot}/src/hooks/${hookName}.ts`,
          exists: false,
          action: 'create',
          reason: 'Inferred hook file',
          priority: 9,
        });
      }
    }

    return inferred;
  }

  /**
   * Extract component name from request
   */
  private extractComponentName(request: string): string | null {
    const match = request.match(/(?:component|create)\s+(\w+)/i);
    return match ? match[1] : null;
  }

  /**
   * Extract hook name from request
   */
  private extractHookName(request: string): string | null {
    const match = request.match(/(?:hook|create)\s+(use\w+)/i);
    return match ? match[1] : null;
  }

  /**
   * Extract metadata from the request
   */
  private extractMetadata(request: string): RequestMetadata {
    return {
      hasFileReferences: /\.([a-z]+)\b/.test(request),
      hasCodeSnippets: /```|`\w+`/.test(request),
      hasErrorMessages: /error|exception|failed|traceback/.test(request),
      hasDependencies: /import|require|dependency|package/.test(request),
      estimatedComplexity: this.estimateComplexity(request),
      language: this.detectLanguage(request),
      framework: this.detectFramework(request),
    };
  }

  /**
   * Estimate complexity of the request
   */
  private estimateComplexity(request: string): 'trivial' | 'simple' | 'moderate' | 'complex' | 'very-complex' {
    const length = request.length;
    const wordCount = request.split(/\s+/).length;
    const technicalTerms = (request.match(/\b(api|database|authentication|algorithm|optimization)\b/gi) || []).length;

    if (wordCount < 10 && technicalTerms === 0) return 'trivial';
    if (wordCount < 20 && technicalTerms < 2) return 'simple';
    if (wordCount < 50 && technicalTerms < 5) return 'moderate';
    if (wordCount < 100) return 'complex';
    return 'very-complex';
  }

  /**
   * Detect programming language from request
   */
  private detectLanguage(request: string): string | undefined {
    const languages = {
      typescript: /typescript|\.tsx?/i,
      javascript: /javascript|\.jsx?/i,
      python: /python|\.py/i,
      rust: /rust|\.rs/i,
      go: /golang|\.go/i,
    };

    for (const [lang, pattern] of Object.entries(languages)) {
      if (pattern.test(request)) return lang;
    }

    return undefined;
  }

  /**
   * Detect framework from request
   */
  private detectFramework(request: string): string | undefined {
    const frameworks = {
      react: /react|jsx|tsx/i,
      vue: /vue/i,
      angular: /angular/i,
      svelte: /svelte/i,
      nextjs: /next\.js|nextjs/i,
    };

    for (const [framework, pattern] of Object.entries(frameworks)) {
      if (pattern.test(request)) return framework;
    }

    return undefined;
  }

  /**
   * Calculate confidence level
   */
  private calculateConfidence(
    request: string,
    intent: RequestIntent,
    targetFiles: TargetFile[]
  ): ConfidenceLevel {
    let score = 0;

    // Clear intent increases confidence
    if (intent !== 'unknown') score += 30;

    // File references increase confidence
    if (targetFiles.length > 0) score += 30;

    // Detailed request increases confidence
    if (request.split(/\s+/).length > 20) score += 20;

    // Code snippets increase confidence
    if (/```/.test(request)) score += 20;

    if (score >= 70) return 'high';
    if (score >= 40) return 'medium';
    return 'low';
  }

  /**
   * Extract requirements from the request
   */
  private extractRequirements(request: string): string[] {
    const requirements: string[] = [];

    // Extract bullet points
    const bullets = request.match(/[-•*]\s*(.+)/g);
    if (bullets) {
      requirements.push(...bullets.map(b => b.replace(/^[-•*]\s*/, '')));
    }

    // Extract numbered lists
    const numbered = request.match(/\d+\.\s*(.+)/g);
    if (numbered) {
      requirements.push(...numbered.map(n => n.replace(/^\d+\.\s*/, '')));
    }

    // If no structured requirements, split by sentences
    if (requirements.length === 0) {
      const sentences = request.split(/[.!?]+/).filter(s => s.trim().length > 10);
      requirements.push(...sentences.slice(0, 5));
    }

    return requirements;
  }

  /**
   * Generate a summary of the analysis
   */
  private generateSummary(request: string, intent: RequestIntent, scope: RequestScope): string {
    const intentVerb = intent.charAt(0).toUpperCase() + intent.slice(1);
    return `${intentVerb} operation with ${scope} scope`;
  }

  /**
   * Suggest an approach based on analysis
   */
  private suggestApproach(
    intent: RequestIntent,
    scope: RequestScope,
    targetFiles: TargetFile[]
  ): string | undefined {
    if (scope === 'single-file' && targetFiles.length === 1) {
      return 'Direct file modification - single agent can handle this';
    }

    if (scope === 'multi-file' && targetFiles.length < 5) {
      return 'Sequential file processing - single agent with file ordering';
    }

    if (scope === 'feature' || scope === 'project-wide') {
      return 'Parallel agent dispatch - distribute files across multiple agents';
    }

    if (scope === 'architecture') {
      return 'Hierarchical planning - break down into phases and delegate';
    }

    return undefined;
  }
}

/**
 * Convenience function to analyze a request
 */
export async function analyzeRequest(
  request: string,
  options?: AnalyzerOptions
): Promise<Result<AnalyzedRequest, Error>> {
  const analyzer = new RequestAnalyzer(options);
  return analyzer.analyze(request);
}
