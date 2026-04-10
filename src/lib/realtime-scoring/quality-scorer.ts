/**
import { Check } from 'lucide-react';

 * Quality Scorer
 *
 * Calculates work quality scores using the same weights as BenchmarkScorer.
 * Provides 60% of the total score.
 *
 * @module realtime-scoring/quality-scorer
 */

import type { WorkQualityScore } from './types';
import { QUALITY_WEIGHTS, SPEED_THRESHOLDS } from './types';

// ============================================================================
// Quality Scorer Class
// ============================================================================

export class QualityScorer {
  // ============================================================================
  // Main Scoring Method
  // ============================================================================

  /**
   * Calculate quality scores for a work item
   */
  scoreWork(input: {
    prompt?: string;
    response?: string;
    latencyMs?: number;
    expectedKeywords?: string[];
  }): WorkQualityScore {
    const { prompt, response, latencyMs, expectedKeywords } = input;

    // Calculate individual scores (0-100)
    const quality = this.scoreQuality(response, prompt);
    const accuracy = this.scoreAccuracy(response, expectedKeywords);
    const completeness = this.scoreCompleteness(response, prompt);
    const format = this.scoreFormat(response);
    const speed = this.scoreSpeed(latencyMs);

    // Calculate weighted total
    const total = Math.round(
      quality * QUALITY_WEIGHTS.quality +
        accuracy * QUALITY_WEIGHTS.accuracy +
        completeness * QUALITY_WEIGHTS.completeness +
        format * QUALITY_WEIGHTS.format +
        speed * QUALITY_WEIGHTS.speed
    );

    return {
      total,
      quality,
      accuracy,
      completeness,
      format,
      speed,
    };
  }

  // ============================================================================
  // Individual Score Methods
  // ============================================================================

  /**
   * Score response quality (coherence, structure)
   * 0-100 scale
   */
  private scoreQuality(response?: string, prompt?: string): number {
    if (!response || response.trim() === '') {
      return 0;
    }

    let score = 50; // Base score for having a response

    // Length factor (not too short, not too verbose)
    const responseLength = response.length;
    const promptLength = prompt?.length || 100;

    // Ideal ratio: response should be at least as long as prompt (for complex tasks)
    const lengthRatio = responseLength / Math.max(promptLength, 100);

    if (lengthRatio >= 0.5 && lengthRatio <= 5) {
      score += 15; // Good length
    } else if (lengthRatio < 0.2) {
      score -= 20; // Too short
    } else if (lengthRatio > 10) {
      score -= 10; // Too verbose
    }

    // Structure indicators
    if (response.includes('\n')) score += 5; // Has paragraphs/lines
    if (response.includes('```')) score += 10; // Has code blocks
    if (response.match(/^\d+\./m)) score += 5; // Has numbered lists
    if (response.match(/^[-*]/m)) score += 5; // Has bullet points
    if (response.includes('##') || response.includes('**')) score += 5; // Has markdown

    // Coherence check - no excessive repetition
    const words = response.toLowerCase().split(/\s+/);
    const uniqueWords = new Set(words);
    const uniqueRatio = uniqueWords.size / Math.max(words.length, 1);

    if (uniqueRatio > 0.3) {
      score += 5; // Good vocabulary diversity
    }

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Score accuracy (keyword matching, correctness indicators)
   * 0-100 scale
   */
  private scoreAccuracy(response?: string, expectedKeywords?: string[]): number {
    if (!response || response.trim() === '') {
      return 0;
    }

    let score = 60; // Base score for providing a response

    // If we have expected keywords, check them
    if (expectedKeywords && expectedKeywords.length > 0) {
      const responseWords = response.toLowerCase();
      const matchedKeywords = expectedKeywords.filter((kw) =>
        responseWords.includes(kw.toLowerCase())
      );
      const matchRatio = matchedKeywords.length / expectedKeywords.length;
      score = Math.round(matchRatio * 100);
      return score;
    }

    // Heuristic indicators of accuracy
    const responseLower = response.toLowerCase();

    // Positive indicators
    if (responseLower.includes('implementation') || responseLower.includes('function')) score += 5;
    if (responseLower.includes('example') || responseLower.includes('e.g.')) score += 5;
    if (response.includes('```')) score += 10; // Has code (likely accurate for code tasks)

    // Negative indicators (uncertainty)
    if (responseLower.includes('i think')) score -= 5;
    if (responseLower.includes("i'm not sure")) score -= 10;
    if (responseLower.includes('might be')) score -= 5;

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Score completeness (coverage of requirements)
   * 0-100 scale
   */
  private scoreCompleteness(response?: string, prompt?: string): number {
    if (!response || response.trim() === '') {
      return 0;
    }

    let score = 50; // Base score

    const responseLength = response.length;

    // Minimum length thresholds for completeness
    if (responseLength >= 100) score += 10;
    if (responseLength >= 300) score += 10;
    if (responseLength >= 500) score += 10;
    if (responseLength >= 1000) score += 10;

    // Check if prompt questions are addressed
    if (prompt) {
      const questions = prompt.match(/\?/g);
      const questionCount = questions?.length || 0;

      if (questionCount > 0) {
        // Estimate answers based on response structure
        const paragraphs = response.split(/\n\n+/).length;
        const answerRatio = Math.min(1, paragraphs / questionCount);
        score += Math.round(answerRatio * 10);
      }
    }

    // Has conclusion or summary
    const responseLower = response.toLowerCase();
    if (
      responseLower.includes('in summary') ||
      responseLower.includes('in conclusion') ||
      responseLower.includes('to summarize')
    ) {
      score += 5;
    }

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Score format adherence
   * 0-100 scale
   */
  private scoreFormat(response?: string): number {
    if (!response || response.trim() === '') {
      return 0;
    }

    let score = 60; // Base score for providing a response

    // Check for proper formatting
    const hasMarkdown =
      response.includes('```') ||
      response.includes('**') ||
      response.includes('##') ||
      response.includes('- ') ||
      response.match(/^\d+\./m);

    if (hasMarkdown) {
      score += 20;
    }

    // Check for code block formatting
    const codeBlocks = response.match(/```[\s\S]*?```/g);
    if (codeBlocks && codeBlocks.length > 0) {
      score += 10;

      // Check if code blocks have language specifier
      const languageSpecified = codeBlocks.some((block) =>
        block.match(/```(typescript|javascript|python|bash|sql|json|html|css)/i)
      );
      if (languageSpecified) {
        score += 5;
      }
    }

    // Proper whitespace (not all cramped or excessive spacing)
    const lines = response.split('\n');
    const avgLineLength = response.length / Math.max(lines.length, 1);

    if (avgLineLength > 20 && avgLineLength < 200) {
      score += 5; // Reasonable line lengths
    }

    return Math.min(100, Math.max(0, score));
  }

  /**
   * Score speed (latency normalization)
   * 0-100 scale
   *
   * < 5s = 100 points
   * 5s - 60s = linear scale
   * > 60s = 0 points
   */
  private scoreSpeed(latencyMs?: number): number {
    if (!latencyMs || latencyMs <= 0) {
      return 70; // Default if no latency data
    }

    const { fastMs, slowMs } = SPEED_THRESHOLDS;

    if (latencyMs <= fastMs) {
      return 100;
    }

    if (latencyMs >= slowMs) {
      return 0;
    }

    // Linear interpolation between fast and slow thresholds
    const range = slowMs - fastMs;
    const position = latencyMs - fastMs;
    const score = Math.round(100 * (1 - position / range));

    return Math.max(0, Math.min(100, score));
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

export const qualityScorer = new QualityScorer();
