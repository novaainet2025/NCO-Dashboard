/**
 * Confidence Scorer
 * Based on context-engineering-intro pattern
 *
 * Scores AI-generated plans/code on a 1-10 scale.
 * Low-confidence results can trigger escalation to multi-AI discussion.
 *
 * Scoring dimensions:
 * - Completeness: Does the plan cover all requirements?
 * - Specificity: Are instructions detailed enough?
 * - Feasibility: Is the plan technically sound?
 * - Clarity: Is the plan unambiguous?
 */

// ============================================================================
// Types
// ============================================================================

export interface ConfidenceScore {
  /** Overall score 1-10 */
  overall: number;
  /** Individual dimension scores */
  dimensions: ConfidenceDimensions;
  /** Issues found during scoring */
  issues: ConfidenceIssue[];
  /** Recommended action based on score */
  recommendation: ConfidenceRecommendation;
  /** Timestamp */
  scoredAt: number;
}

export interface ConfidenceDimensions {
  completeness: number; // 1-10
  specificity: number;  // 1-10
  feasibility: number;  // 1-10
  clarity: number;      // 1-10
}

export interface ConfidenceIssue {
  dimension: keyof ConfidenceDimensions;
  severity: 'low' | 'medium' | 'high';
  description: string;
}

export type ConfidenceRecommendation =
  | 'proceed'           // Score >= 7: Go ahead
  | 'enhance'           // Score 5-6: Enhance prompt first
  | 'discussion'        // Score 3-4: Escalate to multi-AI discussion
  | 'redesign';         // Score 1-2: Needs fundamental rethinking

export interface ScorerConfig {
  /** Threshold for auto-proceed (default: 7) */
  proceedThreshold: number;
  /** Threshold for enhancement suggestion (default: 5) */
  enhanceThreshold: number;
  /** Threshold for discussion escalation (default: 3) */
  discussionThreshold: number;
  /** Weight for each dimension in overall score */
  weights: ConfidenceDimensions;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG: ScorerConfig = {
  proceedThreshold: 7,
  enhanceThreshold: 5,
  discussionThreshold: 3,
  weights: {
    completeness: 0.3,
    specificity: 0.25,
    feasibility: 0.25,
    clarity: 0.2,
  },
};

/** Indicators of incomplete prompts */
const INCOMPLETENESS_INDICATORS = [
  /\btodo\b/i,
  /\bfixme\b/i,
  /\bplaceholder\b/i,
  /\blater\b/i,
  /\betc\.?\b/i,
  /\.{3,}/,           // Trailing dots
  /\bsomething\b/i,
  /\bsomehow\b/i,
  /\bwhatever\b/i,
  /\b(뭔가|나중에|기타|등등)\b/,
];

/** Indicators of vague/unspecific prompts */
const VAGUENESS_INDICATORS = [
  /\bnice\b/i,
  /\bgood\b/i,
  /\bcool\b/i,
  /\bmodern\b/i,
  /\bbeautiful\b/i,
  /\bsimple\b/i,
  /\bclean\b/i,
  /\b(좋은|멋진|깔끔한|예쁜|심플한)\b/,
];

/** Indicators of technical specificity */
const SPECIFICITY_INDICATORS = [
  /\bcomponent\b/i,
  /\bfunction\b/i,
  /\bapi\b/i,
  /\bendpoint\b/i,
  /\bstate\b/i,
  /\bprops\b/i,
  /\broute\b/i,
  /\bschema\b/i,
  /\btype\b/i,
  /\binterface\b/i,
  /\d+(?:px|rem|em|%)/,
  /#[0-9a-f]{3,6}/i,
  /\bresponsive\b/i,
  /\b(컴포넌트|함수|상태|라우트|타입)\b/,
];

/** Feasibility red flags */
const FEASIBILITY_RED_FLAGS = [
  /\breal-?time\b.*\b(video|3d|game)\b/i,
  /\b(blockchain|web3|ai.*model)\b/i,
  /\b(ml|machine.?learning)\b.*\b(train|model)\b/i,
  /\b무한\b/,
  /\b동시에.*\d{3,}\b/,
];

// ============================================================================
// Confidence Scorer
// ============================================================================

export class ConfidenceScorer {
  private config: ScorerConfig;
  private history: ConfidenceScore[] = [];

  constructor(config: Partial<ScorerConfig> = {}) {
    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      weights: { ...DEFAULT_CONFIG.weights, ...config?.weights },
    };
  }

  /**
   * Score a prompt or plan for confidence
   */
  score(text: string, context?: { existingFiles?: string[]; framework?: string }): ConfidenceScore {
    const issues: ConfidenceIssue[] = [];

    const completeness = this.scoreCompleteness(text, issues);
    const specificity = this.scoreSpecificity(text, issues);
    const feasibility = this.scoreFeasibility(text, issues);
    const clarity = this.scoreClarity(text, issues);

    const dimensions: ConfidenceDimensions = {
      completeness,
      specificity,
      feasibility,
      clarity,
    };

    // Weighted overall
    const overall = Math.round(
      (completeness * this.config.weights.completeness +
       specificity * this.config.weights.specificity +
       feasibility * this.config.weights.feasibility +
       clarity * this.config.weights.clarity) * 10
    ) / 10;

    const recommendation = this.getRecommendation(overall);

    const result: ConfidenceScore = {
      overall,
      dimensions,
      issues,
      recommendation,
      scoredAt: Date.now(),
    };

    this.history.push(result);
    if (this.history.length > 100) {
      this.history = this.history.slice(-100);
    }

    return result;
  }

  /**
   * Score completeness: Does it cover all necessary aspects?
   */
  private scoreCompleteness(text: string, issues: ConfidenceIssue[]): number {
    let score = 5;
    const wordCount = text.split(/\s+/).length;

    // Length-based completeness
    if (wordCount < 10) {
      score -= 3;
      issues.push({ dimension: 'completeness', severity: 'high', description: 'Very short prompt, likely missing details' });
    } else if (wordCount < 30) {
      score -= 1;
      issues.push({ dimension: 'completeness', severity: 'medium', description: 'Short prompt, may lack details' });
    } else if (wordCount > 50) {
      score += 1;
    } else if (wordCount > 100) {
      score += 2;
    }

    // Check for incompleteness indicators
    for (const pattern of INCOMPLETENESS_INDICATORS) {
      if (pattern.test(text)) {
        score -= 1;
        issues.push({ dimension: 'completeness', severity: 'medium', description: `Contains incompleteness indicator: ${pattern.source}` });
        break; // Only penalize once
      }
    }

    // Bonus for having sections/structure
    if (text.includes('\n') && text.split('\n').filter(l => l.trim()).length > 3) {
      score += 1;
    }

    // Bonus for having requirements-like content
    if (/\b(must|should|require|need|필수|필요|해야)\b/i.test(text)) {
      score += 1;
    }

    return Math.max(1, Math.min(10, score));
  }

  /**
   * Score specificity: Are the requirements detailed enough?
   */
  private scoreSpecificity(text: string, issues: ConfidenceIssue[]): number {
    let score = 5;

    // Count specificity indicators
    let specificCount = 0;
    for (const pattern of SPECIFICITY_INDICATORS) {
      if (pattern.test(text)) specificCount++;
    }
    score += Math.min(3, specificCount * 0.5);

    // Count vagueness indicators
    let vagueCount = 0;
    for (const pattern of VAGUENESS_INDICATORS) {
      if (pattern.test(text)) vagueCount++;
    }
    if (vagueCount > 2) {
      score -= 2;
      issues.push({ dimension: 'specificity', severity: 'medium', description: 'Multiple vague terms without concrete details' });
    } else if (vagueCount > 0) {
      score -= 1;
    }

    // Bonus for having concrete values (colors, sizes, counts)
    const concreteValues = text.match(/\d+/g) || [];
    if (concreteValues.length > 2) score += 1;

    return Math.max(1, Math.min(10, score));
  }

  /**
   * Score feasibility: Is this technically achievable in a single session?
   */
  private scoreFeasibility(text: string, issues: ConfidenceIssue[]): number {
    let score = 8; // Start optimistic

    // Check for red flags
    for (const pattern of FEASIBILITY_RED_FLAGS) {
      if (pattern.test(text)) {
        score -= 3;
        issues.push({ dimension: 'feasibility', severity: 'high', description: `Complex requirement detected: ${pattern.source}` });
        break;
      }
    }

    // Check for scope creep indicators
    const scopeWords = text.match(/\b(and|also|plus|additionally|또한|추가로)\b/gi) || [];
    if (scopeWords.length > 5) {
      score -= 2;
      issues.push({ dimension: 'feasibility', severity: 'medium', description: 'Many additive requirements suggest scope creep' });
    }

    // Backend requirements in a frontend context
    if (/\b(database|server|backend|api.*server|서버|데이터베이스)\b/i.test(text)) {
      score -= 1;
      issues.push({ dimension: 'feasibility', severity: 'low', description: 'Backend requirements may need separate handling' });
    }

    return Math.max(1, Math.min(10, score));
  }

  /**
   * Score clarity: Is the prompt unambiguous?
   */
  private scoreClarity(text: string, issues: ConfidenceIssue[]): number {
    let score = 6;

    // Ambiguity indicators
    const ambiguous = text.match(/\b(maybe|perhaps|or|either|possibly|아마|또는|어쩌면)\b/gi) || [];
    if (ambiguous.length > 3) {
      score -= 2;
      issues.push({ dimension: 'clarity', severity: 'medium', description: 'Multiple ambiguous terms' });
    }

    // Contradictions (rough check)
    if (/\bbut\b.*\balso\b/i.test(text) || /\bhowever\b/i.test(text)) {
      score -= 1;
      issues.push({ dimension: 'clarity', severity: 'low', description: 'Potential contradicting requirements' });
    }

    // Good structure improves clarity
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length > 1) score += 1;
    if (text.includes('- ') || text.includes('* ') || /^\d+\./m.test(text)) score += 1; // Lists

    // Questions in prompt reduce clarity
    const questions = text.match(/\?/g) || [];
    if (questions.length > 2) {
      score -= 1;
      issues.push({ dimension: 'clarity', severity: 'low', description: 'Multiple questions suggest unclear requirements' });
    }

    return Math.max(1, Math.min(10, score));
  }

  /**
   * Get recommendation based on overall score
   */
  private getRecommendation(score: number): ConfidenceRecommendation {
    if (score >= this.config.proceedThreshold) return 'proceed';
    if (score >= this.config.enhanceThreshold) return 'enhance';
    if (score >= this.config.discussionThreshold) return 'discussion';
    return 'redesign';
  }

  /**
   * Get human-readable recommendation message
   */
  getRecommendationMessage(score: ConfidenceScore, isKorean?: boolean): string {
    const kr = isKorean ?? false;

    switch (score.recommendation) {
      case 'proceed':
        return kr ? `신뢰도 ${score.overall}/10 - 진행 가능` : `Confidence ${score.overall}/10 - Ready to proceed`;
      case 'enhance':
        return kr ? `신뢰도 ${score.overall}/10 - 프롬프트 강화 권장` : `Confidence ${score.overall}/10 - Prompt enhancement recommended`;
      case 'discussion':
        return kr ? `신뢰도 ${score.overall}/10 - AI 토론 에스컬레이션 권장` : `Confidence ${score.overall}/10 - Multi-AI discussion recommended`;
      case 'redesign':
        return kr ? `신뢰도 ${score.overall}/10 - 요구사항 재설계 필요` : `Confidence ${score.overall}/10 - Requirements redesign needed`;
    }
  }

  /**
   * Get score history
   */
  getHistory(): ConfidenceScore[] {
    return [...this.history];
  }

  /**
   * Get average score from history
   */
  getAverageScore(): number {
    if (this.history.length === 0) return 0;
    const sum = this.history.reduce((acc, s) => acc + s.overall, 0);
    return Math.round((sum / this.history.length) * 10) / 10;
  }

  /**
   * Clear history
   */
  clearHistory(): void {
    this.history = [];
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const confidenceScorer = new ConfidenceScorer();
export default confidenceScorer;
