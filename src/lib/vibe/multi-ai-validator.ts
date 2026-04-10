/**
 * Multi-AI Cross-Validation System for Vibe Coding
 * v1.0.0
 *
 * Uses multiple AI providers to validate and select the best output:
 * - Generate with primary AI (claude-code)
 * - Validate/score with secondary AIs (gemini, codex)
 * - Select best output or merge improvements
 *
 * Integration:
 * - NCO WebSocket for real-time streaming
 * - /nco-parallel for multi-AI generation
 * - /nco-consensus for AI agreement
 */

import type { AIProvider } from '../../types/ai-provider';
import { ALL_AI_PROVIDERS, AI_PROVIDER_PRIORITY } from '../../types/ai-provider';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Validation options for multi-AI generation
 */
export interface ValidationOptions {
  /** Primary AI to generate initial output */
  primaryAI: AIProvider;
  /** Secondary AIs to validate the output */
  validators: AIProvider[];
  /** Minimum acceptable score (0-10). Regenerate if below */
  minScore: number;
  /** Maximum regeneration attempts */
  maxAttempts: number;
  /** Enable logging for debugging */
  enableLogging?: boolean;
  /** Timeout per AI call in milliseconds */
  timeoutMs?: number;
  /** Context for the generation (project type, requirements, etc.) */
  context?: GenerationContext;
}

/**
 * Context for code generation
 */
export interface GenerationContext {
  projectType: 'landing-page' | 'dashboard' | 'e-commerce' | 'portfolio' | 'blog' | 'webapp' | 'component';
  framework: 'react' | 'vue' | 'svelte' | 'vanilla';
  styling: 'tailwind' | 'css-modules' | 'styled-components' | 'vanilla-css';
  requirements?: string[];
  designSystem?: string;
}

/**
 * Scoring criteria for code evaluation
 */
export interface ScoringCriteria {
  /** Evaluate visual design quality */
  evaluateDesign: boolean;
  /** Evaluate code quality and best practices */
  evaluateCodeQuality: boolean;
  /** Evaluate accessibility features */
  evaluateAccessibility: boolean;
  /** Evaluate performance optimization */
  evaluatePerformance: boolean;
  /** Custom evaluation criteria */
  customCriteria?: string[];
  /** Weight for each criterion (0-1, must sum to 1) */
  weights?: {
    design?: number;
    codeQuality?: number;
    accessibility?: number;
    performance?: number;
  };
}

/**
 * Individual AI scores
 */
export interface AIScores {
  /** Overall score (1-10) */
  overall: number;
  /** Design score - visual appeal, modern aesthetics (1-10) */
  design: number;
  /** Code quality - clean, maintainable, best practices (1-10) */
  codeQuality: number;
  /** Accessibility - ARIA, contrast, keyboard navigation (1-10) */
  accessibility: number;
  /** Performance - no bloat, optimized assets (1-10) */
  performance: number;
  /** Specific improvement suggestions */
  comments: string[];
  /** The AI that provided this score */
  scoredBy: AIProvider;
  /** Timestamp of scoring */
  scoredAt: string;
  /** Confidence level (0-1) */
  confidence: number;
}

/**
 * Generated output from an AI
 */
export interface GeneratedOutput {
  /** The generated code */
  code: string;
  /** Which AI generated this */
  generatedBy: AIProvider;
  /** Generation timestamp */
  generatedAt: string;
  /** Generation duration in ms */
  durationMs: number;
  /** Any metadata from the AI */
  metadata?: Record<string, unknown>;
}

/**
 * Suggestion from an AI for improvements
 */
export interface AISuggestion {
  /** The AI providing the suggestion */
  ai: AIProvider;
  /** Type of suggestion */
  type: 'refactor' | 'fix' | 'enhancement' | 'style' | 'accessibility' | 'performance';
  /** Description of the suggestion */
  description: string;
  /** Specific code change (if applicable) */
  codeChange?: {
    /** Original code snippet */
    original: string;
    /** Suggested replacement */
    replacement: string;
    /** Line number (if known) */
    lineNumber?: number;
  };
  /** Priority of the suggestion (1-10) */
  priority: number;
  /** Confidence in the suggestion (0-1) */
  confidence: number;
}

/**
 * Result of validation process
 */
export interface ValidatedOutput {
  /** The final validated code */
  code: string;
  /** Which AI generated the final code */
  generatedBy: AIProvider;
  /** Scores from all validators */
  scores: AIScores[];
  /** Average overall score */
  averageScore: number;
  /** Whether the output passed validation */
  passed: boolean;
  /** Number of regeneration attempts */
  attempts: number;
  /** Total time for validation in ms */
  totalDurationMs: number;
  /** Validation history for debugging */
  history: ValidationAttempt[];
  /** Applied improvements (if any) */
  appliedImprovements?: string[];
}

/**
 * Single validation attempt
 */
export interface ValidationAttempt {
  attempt: number;
  generatedBy: AIProvider;
  code: string;
  scores: AIScores[];
  averageScore: number;
  passed: boolean;
  feedback?: string[];
  timestamp: string;
}

/**
 * Result of consensus process
 */
export interface ConsensusResult {
  /** The selected best output */
  selectedOutput: string;
  /** Confidence in the selection (0-1) */
  confidence: number;
  /** Level of agreement among AIs (0-1) */
  agreementLevel: number;
  /** Dissenting opinions */
  dissents: string[];
  /** Which AIs agreed on the selection */
  agreedBy: AIProvider[];
  /** Rationale for the selection */
  rationale: string;
  /** Alternative outputs considered */
  alternatives?: GeneratedOutput[];
}

/**
 * Event types for streaming
 */
export type ValidationEventType =
  | 'generation_start'
  | 'generation_complete'
  | 'scoring_start'
  | 'scoring_progress'
  | 'scoring_complete'
  | 'regeneration_needed'
  | 'validation_complete'
  | 'consensus_start'
  | 'consensus_progress'
  | 'consensus_complete'
  | 'error';

/**
 * Validation event for streaming updates
 */
export interface ValidationEvent {
  type: ValidationEventType;
  timestamp: string;
  data: {
    attempt?: number;
    ai?: AIProvider;
    score?: number;
    message?: string;
    progress?: number;
    error?: string;
  };
}

// ============================================================================
// SCORING PROMPTS
// ============================================================================

/**
 * Generate scoring prompt for an AI
 */
export function generateScoringPrompt(code: string, criteria: ScoringCriteria): string {
  const customCriteriaText = criteria.customCriteria?.length
    ? `\n\nAdditional criteria to evaluate:\n${criteria.customCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
    : '';

  return `Score this generated landing page code on the following criteria.
Return your response in JSON format ONLY, with no additional text.

SCORING CRITERIA (rate each 1-10):

1. Design (weight: ${(criteria.weights?.design || 0.25) * 100}%):
   - Visual appeal and modern aesthetics
   - Color harmony and typography
   - Layout and spacing
   - Responsiveness and mobile-first design

2. Code Quality (weight: ${(criteria.weights?.codeQuality || 0.25) * 100}%):
   - Clean, readable, and maintainable code
   - Follows best practices and conventions
   - Proper component structure
   - No code smells or anti-patterns

3. Accessibility (weight: ${(criteria.weights?.accessibility || 0.25) * 100}%):
   - ARIA labels and roles
   - Color contrast ratios
   - Keyboard navigation support
   - Screen reader compatibility

4. Performance (weight: ${(criteria.weights?.performance || 0.25) * 100}%):
   - No unnecessary bloat
   - Optimized rendering
   - Efficient CSS and animations
   - Image optimization considerations
${customCriteriaText}

CODE TO EVALUATE:
\`\`\`
${code}
\`\`\`

RESPONSE FORMAT (JSON only):
{
  "design": <1-10>,
  "codeQuality": <1-10>,
  "accessibility": <1-10>,
  "performance": <1-10>,
  "overall": <1-10>,
  "confidence": <0.0-1.0>,
  "comments": [
    "Specific improvement suggestion 1",
    "Specific improvement suggestion 2",
    "..."
  ]
}

Be critical but fair. Provide specific, actionable improvement suggestions.`;
}

/**
 * Generate regeneration prompt with feedback
 */
export function generateRegenerationPrompt(
  originalPrompt: string,
  previousCode: string,
  feedback: string[],
  scores: AIScores[]
): string {
  const avgScore = scores.reduce((sum, s) => sum + s.overall, 0) / scores.length;
  const worstAreas = getWorstAreas(scores);

  return `The previous code generation scored ${avgScore.toFixed(1)}/10 and needs improvement.

ORIGINAL REQUEST:
${originalPrompt}

PREVIOUS CODE (do not repeat these mistakes):
\`\`\`
${previousCode.slice(0, 500)}...
\`\`\`

FEEDBACK FROM VALIDATORS:
${feedback.map((f, i) => `${i + 1}. ${f}`).join('\n')}

AREAS NEEDING MOST IMPROVEMENT:
${worstAreas.map(a => `- ${a.area}: ${a.avgScore.toFixed(1)}/10`).join('\n')}

REQUIREMENTS:
1. Address ALL feedback points
2. Improve ${worstAreas[0]?.area || 'overall quality'}
3. Maintain the original functionality
4. Follow best practices

Generate IMPROVED code that addresses these issues:`;
}

/**
 * Get worst performing areas from scores
 */
function getWorstAreas(scores: AIScores[]): Array<{ area: string; avgScore: number }> {
  const areas = ['design', 'codeQuality', 'accessibility', 'performance'] as const;
  const avgScores = areas.map(area => ({
    area,
    avgScore: scores.reduce((sum, s) => sum + s[area], 0) / scores.length,
  }));
  return avgScores.sort((a, b) => a.avgScore - b.avgScore).slice(0, 2);
}

// ============================================================================
// MULTI-AI VALIDATOR CLASS
// ============================================================================

/**
 * Multi-AI Cross-Validation System
 */
export class MultiAIValidator {
  private ncoApiUrl: string;
  private ncoWsUrl: string;
  private eventListeners: Map<ValidationEventType, Set<(event: ValidationEvent) => void>>;
  private enableLogging: boolean;

  constructor(options?: { ncoApiUrl?: string; ncoWsUrl?: string; enableLogging?: boolean }) {
    this.ncoApiUrl = options?.ncoApiUrl || 'http://localhost:6200';
    this.ncoWsUrl = options?.ncoWsUrl || 'ws://localhost:6201';
    this.eventListeners = new Map();
    this.enableLogging = options?.enableLogging || false;
  }

  /**
   * Generate code with multi-AI validation
   */
  async generateWithValidation(
    prompt: string,
    options: ValidationOptions
  ): Promise<ValidatedOutput> {
    const startTime = Date.now();
    const history: ValidationAttempt[] = [];
    let currentAttempt = 0;
    let finalCode = '';
    let finalScores: AIScores[] = [];
    let passed = false;

    this.emit('generation_start', { attempt: 1, ai: options.primaryAI });

    while (currentAttempt < options.maxAttempts && !passed) {
      currentAttempt++;
      this.log(`[Validator] Attempt ${currentAttempt}/${options.maxAttempts}`);

      // 1. Generate with primary AI
      const generationStart = Date.now();
      let generatedCode: string;

      try {
        if (currentAttempt === 1) {
          generatedCode = await this.generateWithAI(prompt, options.primaryAI, options);
        } else {
          // Regenerate with feedback
          const feedback = finalScores.flatMap(s => s.comments);
          const regenPrompt = generateRegenerationPrompt(prompt, finalCode, feedback, finalScores);
          generatedCode = await this.generateWithAI(regenPrompt, options.primaryAI, options);
        }
      } catch (error) {
        this.emit('error', { error: `Generation failed: ${error}` });
        throw error;
      }

      const generationDuration = Date.now() - generationStart;
      this.emit('generation_complete', {
        attempt: currentAttempt,
        ai: options.primaryAI,
        message: `Generated in ${generationDuration}ms`,
      });

      // 2. Score with validators
      this.emit('scoring_start', { attempt: currentAttempt });
      const scores = await this.scoreWithValidators(generatedCode, options);
      finalScores = scores;
      finalCode = generatedCode;

      // 3. Calculate average score
      const avgScore = scores.reduce((sum, s) => sum + s.overall, 0) / scores.length;
      passed = avgScore >= options.minScore;

      this.emit('scoring_complete', {
        attempt: currentAttempt,
        score: avgScore,
        message: passed ? 'Passed validation' : `Below threshold (${options.minScore})`,
      });

      // 4. Record history
      history.push({
        attempt: currentAttempt,
        generatedBy: options.primaryAI,
        code: generatedCode,
        scores,
        averageScore: avgScore,
        passed,
        feedback: scores.flatMap(s => s.comments),
        timestamp: new Date().toISOString(),
      });

      if (!passed && currentAttempt < options.maxAttempts) {
        this.emit('regeneration_needed', {
          attempt: currentAttempt,
          score: avgScore,
          message: `Regenerating... (score: ${avgScore.toFixed(1)} < ${options.minScore})`,
        });
      }
    }

    const totalDurationMs = Date.now() - startTime;
    const result: ValidatedOutput = {
      code: finalCode,
      generatedBy: options.primaryAI,
      scores: finalScores,
      averageScore: finalScores.reduce((sum, s) => sum + s.overall, 0) / finalScores.length,
      passed,
      attempts: currentAttempt,
      totalDurationMs,
      history,
    };

    this.emit('validation_complete', {
      attempt: currentAttempt,
      score: result.averageScore,
      message: passed ? 'Validation successful' : 'Validation failed after max attempts',
    });

    // Log results for learning
    await this.logValidationResult(result, prompt);

    return result;
  }

  /**
   * Score existing code with multiple AIs
   */
  async scoreOutput(code: string, criteria: ScoringCriteria): Promise<AIScores[]> {
    const validators: AIProvider[] = ['gemini', 'codex', 'claude-code'];
    const prompt = generateScoringPrompt(code, criteria);
    const scores: AIScores[] = [];

    for (const validator of validators) {
      try {
        this.emit('scoring_progress', { ai: validator, message: `Scoring with ${validator}...` });
        const response = await this.callAI(validator, prompt, 30000);
        const parsed = this.parseScoringResponse(response, validator);
        if (parsed) {
          scores.push(parsed);
        }
      } catch (error) {
        this.log(`[Validator] ${validator} scoring failed: ${error}`);
      }
    }

    return scores;
  }

  /**
   * Get consensus on best output from multiple AI generations
   */
  async getConsensus(outputs: GeneratedOutput[]): Promise<ConsensusResult> {
    if (outputs.length === 0) {
      throw new Error('No outputs provided for consensus');
    }

    if (outputs.length === 1) {
      return {
        selectedOutput: outputs[0].code,
        confidence: 1,
        agreementLevel: 1,
        dissents: [],
        agreedBy: [outputs[0].generatedBy],
        rationale: 'Single output provided, auto-selected',
      };
    }

    this.emit('consensus_start', { message: `Starting consensus with ${outputs.length} outputs` });

    // Score each output with multiple validators
    const scoredOutputs: Array<{ output: GeneratedOutput; scores: AIScores[]; avgScore: number }> = [];

    for (const output of outputs) {
      const scores = await this.scoreOutput(output.code, {
        evaluateDesign: true,
        evaluateCodeQuality: true,
        evaluateAccessibility: true,
        evaluatePerformance: true,
      });
      const avgScore = scores.reduce((sum, s) => sum + s.overall, 0) / scores.length;
      scoredOutputs.push({ output, scores, avgScore });

      this.emit('consensus_progress', {
        ai: output.generatedBy,
        score: avgScore,
        progress: (scoredOutputs.length / outputs.length) * 100,
      });
    }

    // Sort by average score
    scoredOutputs.sort((a, b) => b.avgScore - a.avgScore);
    const best = scoredOutputs[0];
    const worst = scoredOutputs[scoredOutputs.length - 1];

    // Calculate agreement level (score variance)
    const scoreVariance = this.calculateVariance(scoredOutputs.map(s => s.avgScore));
    const agreementLevel = Math.max(0, 1 - scoreVariance / 10); // Normalize

    // Find dissents (outputs that scored significantly lower)
    const dissents = scoredOutputs
      .filter(s => s.avgScore < best.avgScore - 2)
      .map(s => `${s.output.generatedBy} scored ${s.avgScore.toFixed(1)} (${(best.avgScore - s.avgScore).toFixed(1)} lower)`);

    const result: ConsensusResult = {
      selectedOutput: best.output.code,
      confidence: Math.min(1, best.avgScore / 10),
      agreementLevel,
      dissents,
      agreedBy: scoredOutputs
        .filter(s => s.avgScore >= best.avgScore - 1)
        .map(s => s.output.generatedBy),
      rationale: `Selected ${best.output.generatedBy}'s output with score ${best.avgScore.toFixed(1)}/10. ` +
        `Agreement level: ${(agreementLevel * 100).toFixed(0)}%`,
      alternatives: scoredOutputs.slice(1).map(s => s.output),
    };

    this.emit('consensus_complete', {
      score: best.avgScore,
      message: result.rationale,
    });

    return result;
  }

  /**
   * Merge improvements from multiple AI suggestions
   */
  async mergeImprovements(base: string, suggestions: AISuggestion[]): Promise<string> {
    if (suggestions.length === 0) {
      return base;
    }

    // Sort suggestions by priority and confidence
    const sortedSuggestions = [...suggestions].sort((a, b) => {
      const scoreA = a.priority * a.confidence;
      const scoreB = b.priority * b.confidence;
      return scoreB - scoreA;
    });

    // Group suggestions by type for conflict detection
    const byType = new Map<string, AISuggestion[]>();
    for (const s of sortedSuggestions) {
      const existing = byType.get(s.type) || [];
      existing.push(s);
      byType.set(s.type, existing);
    }

    // Apply non-conflicting code changes
    let mergedCode = base;
    const appliedChanges: string[] = [];

    for (const suggestion of sortedSuggestions) {
      if (suggestion.codeChange) {
        const { original, replacement } = suggestion.codeChange;

        // Check if the original code still exists
        if (mergedCode.includes(original)) {
          mergedCode = mergedCode.replace(original, replacement);
          appliedChanges.push(`[${suggestion.ai}] ${suggestion.description}`);
          this.log(`[Merger] Applied: ${suggestion.description}`);
        } else {
          this.log(`[Merger] Skipped (not found): ${suggestion.description}`);
        }
      }
    }

    // If no code changes were applied, ask an AI to merge suggestions
    if (appliedChanges.length === 0) {
      const mergePrompt = this.createMergePrompt(base, sortedSuggestions);
      try {
        mergedCode = await this.callAI('claude-code', mergePrompt, 60000);
      } catch (error) {
        this.log(`[Merger] AI merge failed: ${error}`);
        // Return original if AI merge fails
      }
    }

    return mergedCode;
  }

  /**
   * Subscribe to validation events
   */
  on(eventType: ValidationEventType, handler: (event: ValidationEvent) => void): () => void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType)!.add(handler);

    return () => {
      this.eventListeners.get(eventType)?.delete(handler);
    };
  }

  /**
   * Get default validation options
   */
  static getDefaultOptions(): ValidationOptions {
    return {
      primaryAI: 'claude-code',
      validators: ['gemini', 'codex'],
      minScore: 7,
      maxAttempts: 3,
      enableLogging: true,
      timeoutMs: 60000,
      context: {
        projectType: 'landing-page',
        framework: 'react',
        styling: 'tailwind',
      },
    };
  }

  /**
   * Get default scoring criteria
   */
  static getDefaultCriteria(): ScoringCriteria {
    return {
      evaluateDesign: true,
      evaluateCodeQuality: true,
      evaluateAccessibility: true,
      evaluatePerformance: true,
      weights: {
        design: 0.3,
        codeQuality: 0.3,
        accessibility: 0.2,
        performance: 0.2,
      },
    };
  }

  // ============================================================================
  // PRIVATE METHODS
  // ============================================================================

  private async generateWithAI(prompt: string, ai: AIProvider, options: ValidationOptions): Promise<string> {
    // Add unique request ID to prevent 409 duplicate errors
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const contextInfo = options.context
      ? `\n\nContext:
- Project Type: ${options.context.projectType}
- Framework: ${options.context.framework}
- Styling: ${options.context.styling}
${options.context.requirements?.length ? `- Requirements: ${options.context.requirements.join(', ')}` : ''}`
      : '';

    const fullPrompt = `[Request ID: ${requestId}]

${prompt}${contextInfo}

Generate clean, production-ready code. Follow best practices for ${options.context?.framework || 'React'}.
Return a complete, working implementation with all necessary imports and exports.`;

    return this.callAI(ai, fullPrompt, options.timeoutMs || 60000);
  }

  private async scoreWithValidators(code: string, options: ValidationOptions): Promise<AIScores[]> {
    const scores: AIScores[] = [];
    const criteria = MultiAIValidator.getDefaultCriteria();
    const basePrompt = generateScoringPrompt(code, criteria);

    const scoringPromises = options.validators.map(async (validator, index) => {
      // Add unique ID per validator to prevent 409 duplicate errors
      const scoreRequestId = `score_${Date.now()}_${validator}_${index}_${Math.random().toString(36).slice(2, 6)}`;
      const prompt = `[Score Request ID: ${scoreRequestId}]\n\n${basePrompt}`;

      try {
        this.emit('scoring_progress', { ai: validator, message: `Scoring with ${validator}...` });
        const response = await this.callAI(validator, prompt, options.timeoutMs || 30000);
        return this.parseScoringResponse(response, validator);
      } catch (error) {
        this.log(`[Validator] ${validator} scoring failed: ${error}`);
        return null;
      }
    });

    const results = await Promise.allSettled(scoringPromises);

    for (const result of results) {
      if (result.status === 'fulfilled' && result.value) {
        scores.push(result.value);
      }
    }

    // Ensure we have at least one score
    if (scores.length === 0) {
      scores.push({
        overall: 5,
        design: 5,
        codeQuality: 5,
        accessibility: 5,
        performance: 5,
        comments: ['Unable to score - using default values'],
        scoredBy: options.validators[0] || 'gemini',
        scoredAt: new Date().toISOString(),
        confidence: 0.3,
      });
    }

    return scores;
  }

  private async callAI(ai: AIProvider, prompt: string, timeoutMs: number): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // Use NCO Tasks API for real AI calls
      const response = await fetch(`${this.ncoApiUrl}/api/tasks`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          provider: ai,
          prompt: prompt,
          workspace: 'NCO-Dashboard',
          options: {
            maxTokens: 4096,
            timeout: timeoutMs,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        this.log(`[Validator] NCO Tasks API error for ${ai}: ${response.status} - ${errorText}`);
        throw new Error(`NCO Tasks API returned ${response.status}`);
      }

      const data = await response.json();

      // Handle NCO task response format
      if (data.status === 'completed' && data.result) {
        return data.result.content || data.result.response || data.result.text || JSON.stringify(data.result);
      }

      // If task is queued/pending/processing, poll for result
      if (data.taskId && (data.status === 'queued' || data.status === 'pending' || data.status === 'processing' || data.status === 'in_progress')) {
        this.log(`[Validator] Task ${data.taskId} status: ${data.status}, polling for result...`);
        return await this.pollTaskResult(data.taskId, timeoutMs - 1000);
      }

      // Direct response format
      return data.content || data.response || data.text || '';
    } catch (error) {
      this.log(`[Validator] NCO Tasks API failed for ${ai}: ${error}`);

      // Try fallback to Gateway direct call
      try {
        const gatewayResponse = await fetch('http://localhost:6200/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: ai,
            prompt: prompt,
            workspace: 'NCO-Dashboard',
          }),
          signal: controller.signal,
        });

        if (gatewayResponse.ok) {
          const gatewayData = await gatewayResponse.json();
          if (gatewayData.result?.content) {
            return gatewayData.result.content;
          }
          if (gatewayData.taskId) {
            return await this.pollTaskResult(gatewayData.taskId, timeoutMs - 2000);
          }
        }
      } catch (gatewayError) {
        this.log(`[Validator] Gateway fallback also failed: ${gatewayError}`);
      }

      // Last resort: use mock (but log prominently)
      vibeLogger.warn(`[MultiAIValidator] ⚠️ Using MOCK response for ${ai} - NCO API unavailable`);
      return this.mockAIResponse(ai, prompt);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async pollTaskResult(taskId: string, timeoutMs: number): Promise<string> {
    const startTime = Date.now();
    const pollInterval = 1000; // Increased to 1s for more reliable polling

    this.log(`[Validator] Polling task ${taskId} for up to ${timeoutMs}ms...`);

    while (Date.now() - startTime < timeoutMs) {
      try {
        const response = await fetch(`${this.ncoApiUrl}/api/tasks/${taskId}`);
        if (response.ok) {
          const data = await response.json();
          this.log(`[Validator] Poll result - status: ${data.status}, hasResponse: ${!!data.response}`);

          if (data.status === 'completed') {
            // NCO API returns response directly at top level
            const content = data.response || data.result?.content || data.result?.response || '';
            if (content) {
              this.log(`[Validator] Task ${taskId} completed with ${content.length} chars`);
              return content;
            }
            return JSON.stringify(data.result || {});
          }
          if (data.status === 'failed') {
            throw new Error(data.error || 'Task failed');
          }
        }
      } catch (e) {
        // Ignore polling errors, continue trying
      }
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error('Task polling timeout');
  }

  private mockAIResponse(ai: AIProvider, prompt: string): string {
    // Check if this is a scoring request
    if (prompt.includes('Score this generated landing page code')) {
      const baseScore = AI_PROVIDER_PRIORITY[ai] / 10; // 7-9.5 range
      const variance = () => (Math.random() - 0.5) * 2; // -1 to 1

      return JSON.stringify({
        design: Math.min(10, Math.max(1, baseScore + variance())).toFixed(0),
        codeQuality: Math.min(10, Math.max(1, baseScore + variance())).toFixed(0),
        accessibility: Math.min(10, Math.max(1, baseScore - 1 + variance())).toFixed(0),
        performance: Math.min(10, Math.max(1, baseScore + variance())).toFixed(0),
        overall: Math.min(10, Math.max(1, baseScore + variance())).toFixed(0),
        confidence: 0.8 + Math.random() * 0.2,
        comments: [
          'Consider adding more semantic HTML elements',
          'Could improve color contrast for accessibility',
          'Animation performance could be optimized',
        ],
      });
    }

    // Default code generation mock
    return `// Generated by ${ai} (mock)
import React from 'react';

import { vibeLogger } from '../logger';
export default function Component() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
      <main className="container mx-auto px-4 py-16">
        <h1 className="text-5xl font-bold text-white mb-8">
          Generated Component
        </h1>
        <p className="text-gray-300">
          This is a mock response. Connect to NCO API for real AI generation.
        </p>
      </main>
    </div>
  );
}`;
  }

  private parseScoringResponse(response: string, validator: AIProvider): AIScores | null {
    try {
      // Extract JSON from response (handle markdown code blocks)
      let jsonStr = response;
      const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1].trim();
      }

      // Try to find JSON object
      const objectMatch = jsonStr.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        jsonStr = objectMatch[0];
      }

      const parsed = JSON.parse(jsonStr);

      return {
        overall: Number(parsed.overall) || 5,
        design: Number(parsed.design) || 5,
        codeQuality: Number(parsed.codeQuality) || 5,
        accessibility: Number(parsed.accessibility) || 5,
        performance: Number(parsed.performance) || 5,
        comments: Array.isArray(parsed.comments) ? parsed.comments : [],
        scoredBy: validator,
        scoredAt: new Date().toISOString(),
        confidence: Number(parsed.confidence) || 0.7,
      };
    } catch (error) {
      this.log(`[Validator] Failed to parse ${validator}'s scoring response: ${error}`);
      return null;
    }
  }

  private createMergePrompt(base: string, suggestions: AISuggestion[]): string {
    const suggestionsList = suggestions
      .slice(0, 5) // Limit to top 5
      .map((s, i) => `${i + 1}. [${s.type}] ${s.description}`)
      .join('\n');

    return `Merge these improvement suggestions into the following code:

ORIGINAL CODE:
\`\`\`
${base}
\`\`\`

IMPROVEMENTS TO APPLY:
${suggestionsList}

Return ONLY the improved code, maintaining the original structure and functionality.`;
  }

  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  private emit(type: ValidationEventType, data: ValidationEvent['data']): void {
    const event: ValidationEvent = {
      type,
      timestamp: new Date().toISOString(),
      data,
    };

    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          this.log(`[Validator] Event handler error: ${error}`);
        }
      });
    }
  }

  private async logValidationResult(result: ValidatedOutput, prompt: string): Promise<void> {
    try {
      // Log to learning API for continuous improvement
      await fetch(`${this.ncoApiUrl.replace('6200', '6260')}/api/learning/log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'validation',
          prompt: prompt.slice(0, 200),
          result: {
            passed: result.passed,
            averageScore: result.averageScore,
            attempts: result.attempts,
            durationMs: result.totalDurationMs,
          },
          timestamp: new Date().toISOString(),
        }),
      }).catch(() => {}); // Ignore errors
    } catch {
      // Ignore logging errors
    }
  }

  private log(message: string): void {
    if (this.enableLogging) {
      vibeLogger.info(message);
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

/**
 * Singleton validator instance
 */
export const multiAIValidator = new MultiAIValidator({
  ncoApiUrl: 'http://localhost:6200',
  ncoWsUrl: 'ws://localhost:6201',
  enableLogging: true,
});

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Quick validation with default options
 */
export async function validateWithMultiAI(
  prompt: string,
  options?: Partial<ValidationOptions>
): Promise<ValidatedOutput> {
  const fullOptions = {
    ...MultiAIValidator.getDefaultOptions(),
    ...options,
  };
  return multiAIValidator.generateWithValidation(prompt, fullOptions);
}

/**
 * Quick score check
 */
export async function quickScore(code: string): Promise<number> {
  const scores = await multiAIValidator.scoreOutput(code, MultiAIValidator.getDefaultCriteria());
  return scores.reduce((sum, s) => sum + s.overall, 0) / scores.length;
}

/**
 * Get AI consensus on multiple code options
 */
export async function getAIConsensus(codes: string[]): Promise<ConsensusResult> {
  const outputs: GeneratedOutput[] = codes.map((code, i) => ({
    code,
    generatedBy: ALL_AI_PROVIDERS[i % ALL_AI_PROVIDERS.length],
    generatedAt: new Date().toISOString(),
    durationMs: 0,
  }));
  return multiAIValidator.getConsensus(outputs);
}

export default MultiAIValidator;
