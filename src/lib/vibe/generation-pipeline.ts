/**
 * Generation Pipeline v1.0
 *
 * Integrates Multi-AI Validation into the code generation flow.
 * Ensures all generated code meets quality standards before delivery.
 *
 * Pipeline Flow:
 * 1. Parse request → detect intent (landing page, component, etc.)
 * 2. If landing page → use bulletproof generator first
 * 3. If AI generation needed → call with design system prompts
 * 4. Validate output with multi-ai-validator
 * 5. If score < 70 → regenerate with feedback
 * 6. If score < 50 after 3 attempts → use template fallback
 * 7. Return validated, high-quality code
 */

import type { AIProvider } from '../../types/ai-provider';
import { vibeLogger } from '../logger';
import {
  MultiAIValidator,
  multiAIValidator,
  validateWithMultiAI,
  quickScore,
  type ValidationOptions,
  type ValidatedOutput,
  type AIScores,
  type ValidationEvent,
  type ValidationEventType,
} from './multi-ai-validator';
import {
  autoFixCode,
  validateCode,
  validateCSS,
  fixReactComponent,
  type CodeFixResult,
} from './code-quality-fixer';
import {
  generateOneShotLandingPage,
  isLandingPageRequest,
  extractBrandName,
  parseLandingPageIntent,
  generateDynamicLandingPage,
  WEBFLOW_SYSTEM_PROMPT,
} from './webflow-design-system';
import {
  PREMIUM_SYSTEM_PROMPT,
  generatePremiumPrompt,
  QUALITY_STANDARDS,
} from './premium-design-system';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Generation options for the pipeline
 */
export interface GenerationOptions {
  /** Primary AI provider to use */
  primaryAI?: AIProvider;
  /** Validators for quality checking */
  validators?: AIProvider[];
  /** Minimum acceptable quality score (0-100) */
  minScore?: number;
  /** Maximum generation attempts before fallback */
  maxAttempts?: number;
  /** Enable auto-fix for common issues */
  enableAutoFix?: boolean;
  /** Enable template fallback if AI generation fails */
  enableFallback?: boolean;
  /** Project context for better generation */
  context?: GenerationContext;
  /** Timeout for AI calls in ms */
  timeoutMs?: number;
  /** Enable detailed logging */
  debug?: boolean;
  /** Callback for pipeline events */
  onEvent?: (event: PipelineEvent) => void;
  /** Enable multipass pipeline (openv0 pattern): generate → validate → fix → refine */
  multipass?: boolean;
  /** Number of multipass refinement passes (default: 2) */
  multipassPasses?: number;
  /** Enable component-only generation mode (openv0 pattern) */
  componentMode?: boolean;
}

/**
 * Context for generation
 */
export interface GenerationContext {
  projectType: ProjectType;
  framework: 'react' | 'vue' | 'svelte' | 'vanilla';
  styling: 'tailwind' | 'css-modules' | 'styled-components' | 'vanilla-css';
  existingFiles?: string[];
  activeFile?: string;
  activeFileContent?: string;
  requirements?: string[];
  brandName?: string;
}

/**
 * Valid project types for generation
 */
export type ProjectType =
  | 'landing-page'
  | 'dashboard'
  | 'e-commerce'
  | 'portfolio'
  | 'blog'
  | 'webapp'
  | 'component';

/**
 * Quality score breakdown
 */
export interface QualityScore {
  /** Overall score (0-100) */
  overall: number;
  /** Design quality score (0-100) */
  design: number;
  /** Animation quality score (0-100) */
  animation: number;
  /** Responsiveness score (0-100) */
  responsiveness: number;
  /** Code quality score (0-100) */
  codeQuality: number;
  /** Accessibility score (0-100) */
  accessibility: number;
  /** Performance score (0-100) */
  performance: number;
}

/**
 * Generated file
 */
export interface GeneratedFile {
  path: string;
  content: string;
  language?: string;
  fixed?: boolean;
  fixes?: string[];
}

/**
 * Generation result
 */
export interface GenerationResult {
  /** Whether generation was successful */
  success: boolean;
  /** Generated code (main file or combined) */
  code: string;
  /** All generated files */
  files: GeneratedFile[];
  /** Quality score breakdown */
  quality: QualityScore;
  /** Whether validation passed */
  validationPassed: boolean;
  /** Applied improvements */
  improvements?: string[];
  /** Generation source */
  source: 'template' | 'ai' | 'fallback';
  /** Provider that generated the code */
  generatedBy: AIProvider | 'template';
  /** Number of attempts made */
  attempts: number;
  /** Total generation time in ms */
  durationMs: number;
  /** Any warnings or notes */
  warnings?: string[];
  /** Error message if failed */
  error?: string;
}

/**
 * Intent analysis for request classification
 */
export interface IntentAnalysis {
  type: 'landing-page' | 'component' | 'page' | 'style-change' | 'text-change' | 'config' | 'general';
  complexity: 'trivial' | 'simple' | 'moderate' | 'complex';
  needsAI: boolean;
  suggestedApproach: 'template' | 'ai-generation' | 'direct-modification';
  brandName?: string;
  targetFile?: string;
  cssProperty?: string;
  newValue?: string;
}

/**
 * Pipeline event for progress tracking
 */
export interface PipelineEvent {
  type: PipelineEventType;
  timestamp: string;
  data: {
    stage?: string;
    attempt?: number;
    score?: number;
    message?: string;
    progress?: number;
    ai?: string;
    error?: string;
  };
}

export type PipelineEventType =
  | 'pipeline_start'
  | 'intent_analyzed'
  | 'template_used'
  | 'ai_generation_start'
  | 'ai_generation_complete'
  | 'validation_start'
  | 'validation_complete'
  | 'auto_fix_applied'
  | 'regeneration_triggered'
  | 'fallback_used'
  | 'pipeline_complete'
  | 'pipeline_error';

// ============================================================================
// DEFAULT CONFIGURATION
// ============================================================================

const DEFAULT_OPTIONS: Required<GenerationOptions> = {
  primaryAI: 'claude-code',
  validators: ['gemini', 'codex'],
  minScore: 70, // 70/100 = 7/10 in validator scale
  maxAttempts: 3,
  enableAutoFix: true,
  enableFallback: true,
  context: {
    projectType: 'landing-page',
    framework: 'react',
    styling: 'tailwind',
  },
  timeoutMs: 60000,
  debug: false,
  onEvent: () => {},
  multipass: false,
  multipassPasses: 2,
  componentMode: false,
};

// ============================================================================
// GENERATION PIPELINE CLASS
// ============================================================================

/**
 * Main generation pipeline that integrates multi-AI validation
 */
export class GenerationPipeline {
  private options: Required<GenerationOptions>;
  private validator: MultiAIValidator;
  private ncoApiUrl: string;

  constructor(options?: GenerationOptions) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.validator = multiAIValidator;
    this.ncoApiUrl = 'http://localhost:6200';
  }

  /**
   * Main entry point for code generation
   */
  async generate(request: string, options?: Partial<GenerationOptions>): Promise<GenerationResult> {
    const startTime = Date.now();
    const opts = { ...this.options, ...options };

    this.emit(opts, 'pipeline_start', { message: `Starting generation for: ${request.slice(0, 50)}...` });

    try {
      // Step 1: Analyze intent
      const intent = this.analyzeIntent(request, opts.context);
      this.emit(opts, 'intent_analyzed', {
        message: `Intent: ${intent.type}, complexity: ${intent.complexity}, approach: ${intent.suggestedApproach}`,
      });

      // Step 2: Route based on intent
      let result: GenerationResult;

      // ALWAYS use AI generation for better results (no templates)
      // Templates produce identical outputs - users expect unique AI-generated content
      if (intent.suggestedApproach === 'direct-modification') {
        // Simple modifications don't need full generation
        result = this.createDirectModificationResult(request, intent, opts);
      } else {
        // Full AI generation with validation
        result = await this.generateWithValidation(request, intent, opts);
      }

      // Step 3: Apply auto-fix if enabled
      if (opts.enableAutoFix && result.files.length > 0) {
        result = this.applyAutoFix(result, opts);
      }

      // Step 4: Final validation
      if (!result.validationPassed && opts.enableFallback) {
        this.emit(opts, 'fallback_used', { message: 'Using fallback template due to validation failure' });
        result = await this.generateFallback(request, intent, opts);
      }

      result.durationMs = Date.now() - startTime;
      this.emit(opts, 'pipeline_complete', {
        score: result.quality.overall,
        message: `Generation complete: ${result.source}, score: ${result.quality.overall}`,
      });

      return result;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.emit(opts, 'pipeline_error', { error: errorMsg });

      return {
        success: false,
        code: '',
        files: [],
        quality: this.createEmptyScore(),
        validationPassed: false,
        source: 'ai',
        generatedBy: opts.primaryAI,
        attempts: 1,
        durationMs: Date.now() - startTime,
        error: errorMsg,
      };
    }
  }

  /**
   * Analyze request intent to determine best generation approach
   */
  private analyzeIntent(request: string, context?: GenerationContext): IntentAnalysis {
    const lowerRequest = request.toLowerCase();

    // Check for landing page patterns
    if (isLandingPageRequest(request)) {
      const brandName = extractBrandName(request);
      return {
        type: 'landing-page',
        complexity: 'complex',
        needsAI: false, // Can use template
        suggestedApproach: 'template',
        brandName: brandName || context?.brandName,
      };
    }

    // Check for simple style changes
    const styleChangePatterns = [
      /(?:change|set|make|update)\s+(?:the\s+)?(?:color|background|font-size|width|height)/i,
      /(?:버튼|헤더|배경|텍스트)\s*(?:색|크기|폭)/,
      /(?:색상?|색깔|배경색?)을?\s*([가-힣a-zA-Z#0-9]+)(?:으로|로)/,
    ];

    for (const pattern of styleChangePatterns) {
      if (pattern.test(request)) {
        return {
          type: 'style-change',
          complexity: 'trivial',
          needsAI: false,
          suggestedApproach: 'direct-modification',
          cssProperty: this.inferCssProperty(request),
          newValue: this.inferValue(request),
        };
      }
    }

    // Check for component creation
    const componentPatterns = [
      /(?:create|add|make)\s+(?:a\s+)?(?:new\s+)?(?:component|button|header|footer|nav|modal|card)/i,
      /(?:컴포넌트|버튼|헤더|푸터|네비|모달|카드)\s*(?:만들어|추가|생성)/,
    ];

    for (const pattern of componentPatterns) {
      if (pattern.test(request)) {
        return {
          type: 'component',
          complexity: 'moderate',
          needsAI: true,
          suggestedApproach: 'ai-generation',
        };
      }
    }

    // Check for page creation
    const pagePatterns = [
      /(?:create|build|make)\s+(?:a\s+)?(?:new\s+)?page/i,
      /(?:페이지|화면)\s*(?:만들어|생성|추가)/,
    ];

    for (const pattern of pagePatterns) {
      if (pattern.test(request)) {
        return {
          type: 'page',
          complexity: 'complex',
          needsAI: true,
          suggestedApproach: 'ai-generation',
        };
      }
    }

    // Default to AI generation
    return {
      type: 'general',
      complexity: request.length > 100 ? 'complex' : 'moderate',
      needsAI: true,
      suggestedApproach: 'ai-generation',
    };
  }

  /**
   * Generate using pre-built template (for landing pages)
   */
  private async generateFromTemplate(
    request: string,
    intent: IntentAnalysis,
    opts: Required<GenerationOptions>
  ): Promise<GenerationResult> {
    this.emit(opts, 'template_used', { message: `Using template for ${intent.type}` });

    const brandName = intent.brandName || opts.context?.brandName || 'InnovatePro';
    const { files, plan } = generateOneShotLandingPage(brandName);

    // Validate template output
    const mainFile = files.find(f => f.path.includes('App'));
    const score = mainFile ? await this.quickValidate(mainFile.content) : 70;

    return {
      success: true,
      code: mainFile?.content || '',
      files: files.map(f => ({
        path: f.path,
        content: f.content,
        language: this.inferLanguage(f.path),
      })),
      quality: this.createScoreFromOverall(score),
      validationPassed: score >= opts.minScore,
      source: 'template',
      generatedBy: 'template',
      attempts: 1,
      durationMs: 0,
    };
  }

  /**
   * Generate with full AI validation loop
   */
  private async generateWithValidation(
    request: string,
    intent: IntentAnalysis,
    opts: Required<GenerationOptions>
  ): Promise<GenerationResult> {
    const validationOptions: ValidationOptions = {
      primaryAI: opts.primaryAI,
      validators: opts.validators,
      minScore: opts.minScore / 10, // Convert 0-100 to 0-10 scale
      maxAttempts: opts.maxAttempts,
      enableLogging: opts.debug,
      timeoutMs: opts.timeoutMs,
      context: opts.context ? {
        projectType: opts.context.projectType,
        framework: opts.context.framework,
        styling: opts.context.styling,
        requirements: opts.context.requirements,
      } : undefined,
    };

    // Subscribe to validation events
    const unsubscribers: Array<() => void> = [];
    const eventTypes: ValidationEventType[] = [
      'generation_start', 'generation_complete',
      'scoring_start', 'scoring_complete',
      'regeneration_needed', 'validation_complete',
    ];

    for (const eventType of eventTypes) {
      const unsub = this.validator.on(eventType, (event) => {
        this.emit(opts, this.mapValidationEvent(eventType), {
          attempt: event.data.attempt,
          score: event.data.score,
          message: event.data.message,
          ai: event.data.ai,
        });
      });
      unsubscribers.push(unsub);
    }

    try {
      this.emit(opts, 'ai_generation_start', { message: `Starting AI generation with ${opts.primaryAI}` });

      // Build enhanced prompt with design system
      const enhancedPrompt = this.buildEnhancedPrompt(request, intent, opts);

      // Run validation pipeline
      const validatedOutput = await this.validator.generateWithValidation(enhancedPrompt, validationOptions);

      this.emit(opts, 'ai_generation_complete', {
        score: validatedOutput.averageScore * 10,
        attempt: validatedOutput.attempts,
      });

      // Parse files from generated code
      const files = this.parseFilesFromCode(validatedOutput.code);

      return {
        success: validatedOutput.passed,
        code: validatedOutput.code,
        files,
        quality: this.convertAIScoresToQuality(validatedOutput.scores),
        validationPassed: validatedOutput.passed,
        improvements: validatedOutput.appliedImprovements,
        source: 'ai',
        generatedBy: validatedOutput.generatedBy,
        attempts: validatedOutput.attempts,
        durationMs: validatedOutput.totalDurationMs,
      };
    } finally {
      // Cleanup subscriptions
      unsubscribers.forEach(unsub => unsub());
    }
  }

  /**
   * Create result for direct modifications (no AI needed)
   */
  private createDirectModificationResult(
    request: string,
    intent: IntentAnalysis,
    opts: Required<GenerationOptions>
  ): GenerationResult {
    // For trivial changes, create a simple CSS rule or direct modification
    const cssRule = intent.cssProperty && intent.newValue
      ? `/* NCO Auto-generated */\n.target-element {\n  ${intent.cssProperty}: ${intent.newValue} !important;\n}\n`
      : '';

    return {
      success: true,
      code: cssRule,
      files: cssRule ? [{
        path: 'src/index.css',
        content: cssRule,
        language: 'css',
      }] : [],
      quality: this.createScoreFromOverall(80), // Direct modifications are considered good quality
      validationPassed: true,
      source: 'ai', // Technically rule-based
      generatedBy: 'template',
      attempts: 1,
      durationMs: 0,
    };
  }

  /**
   * Generate fallback when validation fails
   */
  private async generateFallback(
    request: string,
    intent: IntentAnalysis,
    opts: Required<GenerationOptions>
  ): Promise<GenerationResult> {
    // For landing pages, use the template
    if (intent.type === 'landing-page' || intent.type === 'page') {
      const brandName = intent.brandName || 'NCO App';
      const { files, plan } = generateOneShotLandingPage(brandName);

      return {
        success: true,
        code: files[0]?.content || '',
        files: files.map(f => ({
          path: f.path,
          content: f.content,
          language: this.inferLanguage(f.path),
        })),
        quality: this.createScoreFromOverall(75), // Templates are good but generic
        validationPassed: true,
        source: 'fallback',
        generatedBy: 'template',
        attempts: opts.maxAttempts,
        durationMs: 0,
        warnings: ['Used fallback template due to AI validation failure'],
      };
    }

    // For other types, return minimal working code
    const fallbackCode = this.createMinimalFallback(request, intent);

    return {
      success: true,
      code: fallbackCode,
      files: [{
        path: 'src/components/Generated.jsx',
        content: fallbackCode,
        language: 'jsx',
      }],
      quality: this.createScoreFromOverall(60),
      validationPassed: true,
      source: 'fallback',
      generatedBy: 'template',
      attempts: opts.maxAttempts,
      durationMs: 0,
      warnings: ['Used minimal fallback due to AI validation failure'],
    };
  }

  /**
   * Apply auto-fix to generated files
   */
  private applyAutoFix(result: GenerationResult, opts: Required<GenerationOptions>): GenerationResult {
    const fixedFiles: GeneratedFile[] = [];
    let anyFixed = false;

    for (const file of result.files) {
      const fixResult = autoFixCode(file.content, file.path);

      if (fixResult.fixed) {
        anyFixed = true;
        this.emit(opts, 'auto_fix_applied', {
          message: `Fixed ${fixResult.fixes.length} issues in ${file.path}`,
        });
      }

      fixedFiles.push({
        ...file,
        content: fixResult.content,
        fixed: fixResult.fixed,
        fixes: fixResult.fixes,
      });
    }

    // Update quality score if fixes were applied
    if (anyFixed) {
      result.quality.codeQuality = Math.min(100, result.quality.codeQuality + 5);
      result.quality.overall = this.calculateOverallScore(result.quality);
    }

    return {
      ...result,
      files: fixedFiles,
      improvements: [
        ...(result.improvements || []),
        ...fixedFiles.filter(f => f.fixed).flatMap(f => f.fixes || []),
      ],
    };
  }

  /**
   * Quick validation for template output
   */
  private async quickValidate(code: string): Promise<number> {
    try {
      const score = await quickScore(code);
      return score * 10; // Convert 0-10 to 0-100
    } catch {
      // If validation fails, use heuristic scoring
      return this.heuristicScore(code);
    }
  }

  /**
   * Heuristic scoring when AI validation unavailable
   */
  private heuristicScore(code: string): number {
    let score = 50; // Base score

    // Check for React imports
    if (code.includes('import React') || code.includes("from 'react'")) {
      score += 5;
    }

    // Check for Framer Motion
    if (code.includes('framer-motion') || code.includes('motion.')) {
      score += 10;
    }

    // Check for Tailwind classes
    if (code.includes('className=') && code.includes('flex')) {
      score += 5;
    }

    // Check for responsive classes (increased weight)
    const responsiveCount = (code.match(/(?:sm|md|lg|xl|2xl):/g) || []).length;
    if (responsiveCount > 0) score += 5;
    if (responsiveCount > 10) score += 5;
    if (responsiveCount > 20) score += 3;

    // Check for animations
    if (code.includes('animate-') || code.includes('transition')) {
      score += 5;
    }

    // Check for whileInView scroll animations
    if (code.includes('whileInView')) {
      score += 5;
    }

    // Check for gradients
    if (code.includes('gradient') || code.includes('bg-gradient')) {
      score += 5;
    }

    // Check for dark mode classes
    if (code.includes('dark:')) {
      score += 5;
    } else if (code.includes('bg-slate-900')) {
      score += 2;
    }

    // Check for proper semantic HTML
    const semanticTags = ['<main', '<section', '<article', '<header', '<footer', '<nav'];
    const semanticCount = semanticTags.filter(tag => code.includes(tag)).length;
    if (semanticCount >= 3) score += 5;
    if (semanticCount >= 5) score += 3;

    // Check for proper spacing system (8px grid)
    if (code.includes('p-4') || code.includes('p-8') || code.includes('p-16') || code.includes('gap-')) {
      score += 3;
    }

    // Penalize incomplete code
    if (code.includes('// TODO') || code.includes('// ...')) {
      score -= 10;
    }

    // Check code length (too short is bad)
    if (code.length < 500) {
      score -= 10;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Build enhanced prompt with design system
   */
  private buildEnhancedPrompt(
    request: string,
    intent: IntentAnalysis,
    opts: Required<GenerationOptions>
  ): string {
    const contextInfo = opts.context
      ? `
Project Context:
- Type: ${opts.context.projectType}
- Framework: ${opts.context.framework}
- Styling: ${opts.context.styling}
${opts.context.requirements?.length ? `- Requirements: ${opts.context.requirements.join(', ')}` : ''}`
      : '';

    return `${PREMIUM_SYSTEM_PROMPT}

USER REQUEST:
${request}

${contextInfo}

QUALITY REQUIREMENTS:
- Generate production-ready, complete code
- Include Framer Motion animations on interactive elements
- Use Tailwind CSS with responsive design (sm:, md:, lg:)
- Apply modern design patterns (glassmorphism, gradients, shadows)
- NO placeholders, NO TODOs, NO incomplete sections
- Include proper imports and exports

WEBFLOW/FRAMER QUALITY REQUIREMENTS:
- Every section MUST have entrance animations (whileInView from framer-motion)
- Every interactive element MUST have hover/tap feedback
- Typography MUST follow a clear hierarchy (headings decreasing, body text consistent)
- Color palette MUST be consistent (use Tailwind color families, not random colors)
- Spacing MUST follow 8px grid system (multiples of p-2)
- EVERY layout MUST work at 320px, 768px, and 1440px widths
- Navigation MUST be responsive (hamburger on mobile, full on desktop)
- Images MUST use placeholder services or emoji icons (never broken URLs)
- Dark mode support via dark: Tailwind variants
- Glass effects: bg-white/5 backdrop-blur-xl for floating cards

CSS RULES (CRITICAL):
- All @keyframes blocks MUST have complete from/to or percentage steps with proper closing braces
- All @media queries MUST be properly closed with matching braces
- NEVER use // comments in CSS files - use /* */ only
- Ensure every CSS rule block has matching opening and closing braces
- Do NOT truncate CSS - if long, split into logical sections but keep each complete

CRITICAL OUTPUT FORMAT:
- Return ONLY raw code. Do NOT wrap code in markdown code fences (\`\`\`).
- Do NOT include explanations, descriptions, or commentary before or after the code.
- Do NOT use markdown headings or formatting. Output pure executable code only.
- ALWAYS generate TWO separate files using this format:
  // filepath: src/App.jsx
  [React/JSX code here - imports, components, exports ONLY]
  // filepath: src/index.css
  [@tailwind directives, @layer blocks, custom CSS, @keyframes]
- NEVER put CSS (@tailwind, @layer, @import, .class{}, body{}) in App.jsx - it causes Babel parse errors.
- NEVER put JSX (import React, export default, function App) in index.css.

Generate the complete, high-quality code (TWO FILES - App.jsx + index.css):`;
  }

  /**
   * Parse files from generated code
   */
  private parseFilesFromCode(code: string): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    // Pattern 1: Code blocks with file path in header
    const codeBlockPattern = /```(\w+):([^\n]+)\n([\s\S]*?)```/g;
    let match;

    while ((match = codeBlockPattern.exec(code)) !== null) {
      // Strip any filepath comments from content (prevents CSS parse errors)
      const cleanContent = match[3].trim().replace(/^\/\/\s*filepath:\s*[^\n]+\n?/gm, '').trim();
      files.push({
        path: match[2].trim(),
        content: cleanContent,
        language: match[1],
      });
    }

    // Pattern 2: Code blocks with filepath comment
    const commentPattern = /```(\w+)\n\/\/\s*filepath:\s*([^\n]+)\n([\s\S]*?)```/g;

    while ((match = commentPattern.exec(code)) !== null) {
      // Avoid duplicates
      if (!files.some(f => f.path === match[2].trim())) {
        // Strip any remaining filepath comments from content
        const cleanContent = match[3].trim().replace(/^\/\/\s*filepath:\s*[^\n]+\n?/gm, '').trim();
        files.push({
          path: match[2].trim(),
          content: cleanContent,
          language: match[1],
        });
      }
    }

    // If no files found, treat entire code as single file
    if (files.length === 0 && code.trim()) {
      // Remove any filepath comments before processing
      let finalCode = code.replace(/^\/\/\s*filepath:\s*[^\n]+\n?/gm, '').trim();

      // SAFETY: Check if the code is actually markdown prose (AI preamble + code fences)
      const looksLikeMarkdown = this.isMarkdownResponse(code);
      if (looksLikeMarkdown) {
        // Try to extract actual code from markdown
        const extracted = this.extractCodeFromMarkdownResponse(code);
        if (extracted) {
          finalCode = extracted;
        }
      }

      // Try to determine file type
      const hasJSX = finalCode.includes('import React') || finalCode.includes('jsx') ||
        finalCode.includes('export default function') || finalCode.includes('from \'react\'') ||
        finalCode.includes('export default') || /function\s+[A-Z]\w*\s*\(/.test(finalCode);
      const hasCSS = /^@tailwind\s/m.test(finalCode) || /^@import\s/m.test(finalCode) ||
        /^[.#@][a-zA-Z][\s\S]*?\{/m.test(finalCode);

      // CRITICAL FIX: If code contains BOTH JSX and CSS, split them into separate files
      if (hasJSX && hasCSS) {
        const { jsxCode, cssCode } = this.splitJSXAndCSS(finalCode);
        if (jsxCode.trim()) {
          files.push({
            path: 'src/App.jsx',
            content: jsxCode.trim(),
            language: 'jsx',
          });
        }
        if (cssCode.trim()) {
          files.push({
            path: 'src/index.css',
            content: cssCode.trim(),
            language: 'css',
          });
        }
      } else {
        files.push({
          path: hasJSX ? 'src/App.jsx' : hasCSS ? 'src/index.css' : 'src/generated.txt',
          content: finalCode,
          language: hasJSX ? 'jsx' : hasCSS ? 'css' : 'text',
        });
      }
    }

    // Post-process: Split CSS from JSX files (catches ALL paths including pattern-matched files)
    const extraFiles: GeneratedFile[] = [];
    const hasCSSFile = files.some(f => /\.css$/.test(f.path));

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isJSXFile = /\.(jsx|tsx)$/.test(file.path);
      if (!isJSXFile) continue;

      const hasCSSContent = /^@tailwind\s/m.test(file.content) ||
        /^@import\s/m.test(file.content) ||
        /^@layer\s/m.test(file.content) ||
        /^@keyframes\s/m.test(file.content) ||
        /^\.[a-z][\w-]*\s*\{/m.test(file.content) ||
        /^(?:body|html|main|header|footer|nav|section|:root)\s*\{/m.test(file.content);

      if (hasCSSContent) {
        vibeLogger.debug(`[GenerationPipeline] Post-process: Found CSS in JSX file ${file.path}, splitting...`);
        const { jsxCode, cssCode } = this.splitJSXAndCSS(file.content);
        if (jsxCode.trim()) {
          files[i] = { ...file, content: jsxCode.trim() };
        }
        if (cssCode.trim() && !hasCSSFile) {
          extraFiles.push({
            path: 'src/index.css',
            content: cssCode.trim(),
            language: 'css',
          });
        }
      }
    }
    files.push(...extraFiles);

    // Post-process: validate and auto-fix CSS files
    for (const file of files) {
      const fileExt = file.path.split('.').pop()?.toLowerCase();
      if (fileExt === 'css' || fileExt === 'scss') {
        const cssValidation = validateCSS(file.content);
        if (!cssValidation.valid && cssValidation.autoFixed) {
          vibeLogger.debug(`[GenerationPipeline] Auto-fixed CSS in ${file.path}:`, cssValidation.errors.join(', '));
          file.content = cssValidation.autoFixed;
        }
      }
    }

    return files;
  }

  /**
   * Split mixed JSX+CSS content into separate files.
   * AI sometimes generates a single response with both React component and CSS styles.
   * This separates them so JSX goes to App.jsx and CSS goes to index.css.
   */
  private splitJSXAndCSS(code: string): { jsxCode: string; cssCode: string } {
    const lines = code.split('\n');
    const jsxLines: string[] = [];
    const cssLines: string[] = [];

    // CSS patterns that should NOT be in a JSX file
    const cssLinePatterns = [
      /^@tailwind\s/,
      /^@import\s/,
      /^@layer\s/,
      /^@apply\s/,
      /^@font-face\s*\{/,
      /^@keyframes\s/,
      /^@media\s/,
      /^[.#][a-zA-Z][\w-]*\s*\{/,        // .class { or #id {
      /^[a-z][\w-]*\s*\{/,                // element { (body, html, etc)
      /^\s+[\w-]+\s*:\s*[^;]+;/,          // property: value; (inside CSS block)
      /^\/\*[\s\S]*?\*\//,                // CSS comments
      /^\s*\}/,                            // closing brace (context-dependent)
    ];

    // Track if we're inside a CSS block
    let inCSSBlock = false;
    let braceDepth = 0;

    for (const line of lines) {
      const trimmed = line.trim();

      // Skip empty lines - add to whichever section we're in
      if (!trimmed) {
        if (inCSSBlock) cssLines.push(line);
        else jsxLines.push(line);
        continue;
      }

      // Detect CSS block start
      const isCSSStart = /^@tailwind\s/.test(trimmed) ||
        /^@import\s/.test(trimmed) ||
        /^@layer\s/.test(trimmed) ||
        /^@font-face\s*\{/.test(trimmed) ||
        /^@keyframes\s/.test(trimmed) ||
        /^@media\s/.test(trimmed) ||
        (/^[.#][a-zA-Z][\w-]*\s*\{/.test(trimmed) && !inCSSBlock) ||
        (/^[a-z][\w-]+\s*\{/.test(trimmed) && !trimmed.startsWith('import') && !trimmed.startsWith('export') && !trimmed.startsWith('const') && !trimmed.startsWith('function') && !trimmed.startsWith('return') && !trimmed.startsWith('let') && !trimmed.startsWith('var'));

      if (isCSSStart) {
        inCSSBlock = true;
      }

      if (inCSSBlock) {
        cssLines.push(line);
        // Track braces to know when CSS block ends
        for (const ch of trimmed) {
          if (ch === '{') braceDepth++;
          if (ch === '}') braceDepth--;
        }
        // CSS block ended
        if (braceDepth <= 0 && !trimmed.startsWith('@tailwind') && !trimmed.startsWith('@import')) {
          // Check if next meaningful line is also CSS
          braceDepth = 0;
          // Stay in CSS mode only if line ends a block
          if (trimmed === '}') {
            // Peek ahead - if next non-empty line looks like JS, exit CSS mode
            // For now, stay in CSS mode and let import/export lines pull us out
            inCSSBlock = true;
          }
        }
      } else {
        jsxLines.push(line);
      }

      // Force exit CSS mode if we see JS/JSX code
      if (inCSSBlock && (
        trimmed.startsWith('import ') ||
        trimmed.startsWith('export ') ||
        trimmed.startsWith('function ') ||
        trimmed.startsWith('const ') ||
        trimmed.startsWith('return (')
      )) {
        // This line is actually JSX - move it back
        cssLines.pop();
        jsxLines.push(line);
        inCSSBlock = false;
        braceDepth = 0;
      }
    }

    return {
      jsxCode: jsxLines.join('\n'),
      cssCode: cssLines.join('\n'),
    };
  }

  /**
   * Convert AI scores to quality score
   */
  private convertAIScoresToQuality(scores: AIScores[]): QualityScore {
    if (scores.length === 0) {
      return this.createEmptyScore();
    }

    const avg = (key: keyof AIScores) =>
      (scores.reduce((sum, s) => sum + (typeof s[key] === 'number' ? s[key] as number : 0), 0) / scores.length) * 10;

    const quality: QualityScore = {
      overall: avg('overall'),
      design: avg('design'),
      animation: avg('design') * 0.8, // Estimate from design
      responsiveness: avg('design') * 0.9, // Estimate from design
      codeQuality: avg('codeQuality'),
      accessibility: avg('accessibility'),
      performance: avg('performance'),
    };

    // Recalculate overall
    quality.overall = this.calculateOverallScore(quality);

    return quality;
  }

  /**
   * Calculate overall score from components
   */
  private calculateOverallScore(quality: QualityScore): number {
    return (
      quality.design * 0.2 +
      quality.animation * 0.1 +
      quality.responsiveness * 0.1 +
      quality.codeQuality * 0.25 +
      quality.accessibility * 0.2 +
      quality.performance * 0.15
    );
  }

  /**
   * Create score from overall value
   */
  private createScoreFromOverall(overall: number): QualityScore {
    return {
      overall,
      design: overall,
      animation: overall * 0.9,
      responsiveness: overall,
      codeQuality: overall,
      accessibility: overall * 0.85,
      performance: overall * 0.9,
    };
  }

  /**
   * Create empty score
   */
  private createEmptyScore(): QualityScore {
    return {
      overall: 0,
      design: 0,
      animation: 0,
      responsiveness: 0,
      codeQuality: 0,
      accessibility: 0,
      performance: 0,
    };
  }

  /**
   * Create minimal fallback code
   */
  private createMinimalFallback(request: string, intent: IntentAnalysis): string {
    const componentName = this.extractComponentName(request) || 'GeneratedComponent';

    return `import { motion } from 'framer-motion';

/**
 * ${componentName}
 * Auto-generated fallback component
 * Request: ${request.slice(0, 100)}...
 */
export default function ${componentName}() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 p-8"
    >
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-white mb-4">
          ${componentName}
        </h1>
        <p className="text-gray-300">
          This is a placeholder component. Please regenerate or customize.
        </p>
      </div>
    </motion.div>
  );
}
`;
  }

  /**
   * Extract component name from request
   */
  private extractComponentName(request: string): string | null {
    // Try to find component name patterns
    const patterns = [
      /(?:create|make|build)\s+(?:a\s+)?(\w+)\s*(?:component|page)?/i,
      /(\w+)\s*(?:컴포넌트|페이지)/,
    ];

    for (const pattern of patterns) {
      const match = request.match(pattern);
      if (match && match[1]) {
        // Capitalize first letter
        return match[1].charAt(0).toUpperCase() + match[1].slice(1);
      }
    }

    return null;
  }

  /**
   * Infer CSS property from request
   */
  private inferCssProperty(request: string): string {
    const lower = request.toLowerCase();

    if (lower.includes('color') || lower.includes('색')) {
      if (lower.includes('background') || lower.includes('배경')) {
        return 'background-color';
      }
      return 'color';
    }

    if (lower.includes('size') || lower.includes('크기')) {
      return 'font-size';
    }

    if (lower.includes('width') || lower.includes('폭') || lower.includes('너비')) {
      return 'width';
    }

    if (lower.includes('height') || lower.includes('높이')) {
      return 'height';
    }

    return 'color'; // Default
  }

  /**
   * Infer value from request
   */
  private inferValue(request: string): string {
    // Color patterns
    const hexMatch = request.match(/#[0-9a-fA-F]{3,6}/);
    if (hexMatch) return hexMatch[0];

    // Named colors in Korean
    const koreanColors: Record<string, string> = {
      '빨간': 'red', '빨강': 'red', '빨간색': 'red',
      '파란': 'blue', '파랑': 'blue', '파란색': 'blue',
      '초록': 'green', '녹색': 'green', '초록색': 'green',
      '노란': 'yellow', '노랑': 'yellow', '노란색': 'yellow',
      '검은': 'black', '검정': 'black', '검은색': 'black',
      '흰': 'white', '하얀': 'white', '흰색': 'white',
      '보라': 'purple', '보라색': 'purple',
      '분홍': 'pink', '핑크': 'pink', '분홍색': 'pink',
      '주황': 'orange', '오렌지': 'orange', '주황색': 'orange',
    };

    for (const [korean, english] of Object.entries(koreanColors)) {
      if (request.includes(korean)) return english;
    }

    // English colors
    const englishColors = ['red', 'blue', 'green', 'yellow', 'black', 'white', 'purple', 'pink', 'orange', 'gray'];
    for (const color of englishColors) {
      if (request.toLowerCase().includes(color)) return color;
    }

    // Size patterns
    const sizeMatch = request.match(/(\d+)\s*(px|rem|em|%)/i);
    if (sizeMatch) return `${sizeMatch[1]}${sizeMatch[2]}`;

    return '';
  }

  /**
   * Infer file language from path
   */
  private inferLanguage(path: string): string {
    const ext = path.split('.').pop()?.toLowerCase();
    const langMap: Record<string, string> = {
      'js': 'javascript',
      'jsx': 'jsx',
      'ts': 'typescript',
      'tsx': 'tsx',
      'css': 'css',
      'json': 'json',
      'html': 'html',
    };
    return langMap[ext || ''] || 'text';
  }

  /**
   * Check if code looks like markdown prose instead of executable code
   */
  private isMarkdownResponse(code: string): boolean {
    const trimmed = code.trim();
    if (!trimmed) return false;

    const hasCodeFences = /^```/m.test(trimmed);
    const hasMarkdownHeadings = /^#{1,6}\s+/m.test(trimmed);

    // Quick exit: starts with valid code → not markdown
    const codeStarters = ['import ', 'export ', 'function ', 'const ', 'let ', 'var ',
      'class ', '//', '/*', '<', '@', '{', '(', '"use', "'use"];
    if (codeStarters.some(s => trimmed.startsWith(s))) return false;

    // AI preamble patterns (English + Korean)
    const firstLine = trimmed.split('\n')[0];
    const aiPreamblePatterns = [
      /^(Okay|Sure|Here|I('ll| will)|Let me|Below|The following|This|Alright|Great)/i,
      /^(네|알겠|이|다음|좋|아래|생성|수정|만들|코드)/,
      /^(I've (created|updated|modified|generated|written))/i,
      /^(Here's|Here is|Below is|Following is)/i,
    ];
    const looksLikeAIPreamble = aiPreamblePatterns.some(p => p.test(firstLine));

    if (looksLikeAIPreamble && hasCodeFences) return true;
    if (hasMarkdownHeadings && hasCodeFences) return true;

    // Prose text followed by code
    const firstLineIsText = firstLine.length > 20 &&
      !/[(){}=;]/.test(firstLine) &&
      !firstLine.startsWith('#');
    if (firstLineIsText && hasCodeFences) return true;

    // Multiple code fences indicate explanation with blocks
    const fenceCount = (trimmed.match(/^```/gm) || []).length;
    if (fenceCount >= 4) return true;

    return false;
  }

  /**
   * Extract actual code from markdown response
   */
  private extractCodeFromMarkdownResponse(markdown: string): string | null {
    // Match all fenced code blocks (with optional filepath in language line)
    const codeBlockRegex = /```(\w*(?::[^\n]*)?)?\n([\s\S]*?)```/g;
    const blocks: Array<{ lang: string; filePath?: string; code: string }> = [];
    let match;

    while ((match = codeBlockRegex.exec(markdown)) !== null) {
      const header = match[1] || '';
      let code = match[2].trim();
      if (code.length < 5) continue; // Skip tiny/empty blocks

      let lang = header;
      let filePath: string | undefined;

      // Parse "tsx:src/App.tsx" format
      if (header.includes(':')) {
        const [l, ...rest] = header.split(':');
        lang = l;
        filePath = rest.join(':').trim();
      }

      // Check for filepath comment in first line and remove it from code
      if (!filePath) {
        const firstLine = code.split('\n')[0];
        const fpMatch = firstLine.match(/\/\/\s*filepath:\s*(.+)/);
        if (fpMatch) {
          filePath = fpMatch[1].trim();
          // Remove the filepath comment line from code content
          code = code.split('\n').slice(1).join('\n').trim();
        }
      }

      // Strip any remaining filepath comments from code (especially harmful in CSS)
      code = code.replace(/^\/\/\s*filepath:\s*[^\n]+\n?/gm, '').trim();

      blocks.push({ lang: lang.toLowerCase(), filePath, code });
    }

    if (blocks.length === 0) return null;

    // Priority 1: Block with explicit file path (most specific)
    const withPath = blocks.filter(b => b.filePath);
    if (withPath.length > 0) {
      // Return the primary component file (App.jsx/App.tsx) or the largest file
      const appFile = withPath.find(b => b.filePath?.includes('App.'));
      return appFile ? appFile.code : withPath[0].code;
    }

    // Priority 2: JSX/TSX/React blocks
    const reactLangs = ['jsx', 'tsx', 'javascript', 'typescript', 'react'];
    const jsxBlock = blocks.find(b => reactLangs.includes(b.lang));
    if (jsxBlock && jsxBlock.code.length > 50) return jsxBlock.code;

    // Priority 3: CSS blocks (if looking for styles)
    const cssBlock = blocks.find(b => ['css', 'scss', 'sass'].includes(b.lang));
    if (cssBlock && cssBlock.code.length > 30) return cssBlock.code;

    // Priority 4: Largest block that looks like code
    const sorted = [...blocks].sort((a, b) => b.code.length - a.code.length);
    if (sorted[0].code.length > 50) return sorted[0].code;

    return null;
  }

  /**
   * Map validation event to pipeline event
   */
  private mapValidationEvent(eventType: ValidationEventType): PipelineEventType {
    const map: Record<ValidationEventType, PipelineEventType> = {
      'generation_start': 'ai_generation_start',
      'generation_complete': 'ai_generation_complete',
      'scoring_start': 'validation_start',
      'scoring_progress': 'validation_start',
      'scoring_complete': 'validation_complete',
      'regeneration_needed': 'regeneration_triggered',
      'validation_complete': 'validation_complete',
      'consensus_start': 'validation_start',
      'consensus_progress': 'validation_start',
      'consensus_complete': 'validation_complete',
      'error': 'pipeline_error',
    };
    return map[eventType] || 'pipeline_start';
  }

  /**
   * Emit pipeline event
   */
  private emit(opts: Required<GenerationOptions>, type: PipelineEventType, data: PipelineEvent['data']): void {
    const event: PipelineEvent = {
      type,
      timestamp: new Date().toISOString(),
      data,
    };

    if (opts.debug) {
      vibeLogger.debug(`[GenerationPipeline] ${type}:`, data);
    }

    opts.onEvent?.(event);
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

/**
 * Singleton pipeline instance
 */
export const generationPipeline = new GenerationPipeline({
  debug: true,
  enableAutoFix: true,
  enableFallback: true,
});

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Generate code with default options
 */
export async function generateCode(
  request: string,
  options?: Partial<GenerationOptions>
): Promise<GenerationResult> {
  return generationPipeline.generate(request, options);
}

/**
 * Generate landing page with validation
 */
export async function generateLandingPage(
  brandName: string,
  requirements?: string[]
): Promise<GenerationResult> {
  return generationPipeline.generate(`Create a premium landing page for ${brandName}`, {
    context: {
      projectType: 'landing-page',
      framework: 'react',
      styling: 'tailwind',
      brandName,
      requirements,
    },
  });
}

/**
 * Generate component with validation
 */
export async function generateComponent(
  componentName: string,
  description: string
): Promise<GenerationResult> {
  return generationPipeline.generate(`Create a ${componentName} component: ${description}`, {
    context: {
      projectType: 'component',
      framework: 'react',
      styling: 'tailwind',
    },
  });
}

/**
 * Validate existing code
 */
export async function validateGeneratedCode(code: string): Promise<QualityScore> {
  try {
    const scores = await multiAIValidator.scoreOutput(code, {
      evaluateDesign: true,
      evaluateCodeQuality: true,
      evaluateAccessibility: true,
      evaluatePerformance: true,
    });

    const avg = (key: keyof AIScores) =>
      (scores.reduce((sum, s) => sum + (typeof s[key] === 'number' ? s[key] as number : 0), 0) / scores.length) * 10;

    return {
      overall: avg('overall'),
      design: avg('design'),
      animation: avg('design') * 0.8,
      responsiveness: avg('design') * 0.9,
      codeQuality: avg('codeQuality'),
      accessibility: avg('accessibility'),
      performance: avg('performance'),
    };
  } catch {
    // Fallback to heuristic scoring
    const pipeline = new GenerationPipeline();
    const score = (pipeline as any).heuristicScore(code);
    return {
      overall: score,
      design: score,
      animation: score * 0.9,
      responsiveness: score,
      codeQuality: score,
      accessibility: score * 0.85,
      performance: score * 0.9,
    };
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export default GenerationPipeline;
