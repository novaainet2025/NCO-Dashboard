/**
 * NCO Self-Learning System - Confidence Scorer
 * TypeScript implementation for frontend/backend use
 */

export interface ConfidenceScore {
  regex: number;
  semantic: number;
  frequency: number;
  final: number;
  type: 'high' | 'medium' | 'low' | 'semantic' | null;
  isCorrection: boolean;
}

export interface CorrectionMatch {
  type: 'high' | 'medium' | 'low';
  confidence: number;
  matches: string[];
  pattern: string;
}

// Correction patterns by confidence level
const CORRECTION_PATTERNS = {
  high: [
    { regex: /no[,.]?\s*(use|try|do)\s+(.+?)\s+instead/i, confidence: 0.95 },
    { regex: /don'?t\s+(use|do)\s+(.+)/i, confidence: 0.93 },
    { regex: /wrong[,.]?\s+(.+)/i, confidence: 0.92 },
    { regex: /actually[,.]?\s+(.+)/i, confidence: 0.90 },
    { regex: /remember[:\s]+(.+)/i, confidence: 0.95 },
    { regex: /always\s+(use|do|prefer)\s+(.+)/i, confidence: 0.93 },
    { regex: /never\s+(use|do)\s+(.+)/i, confidence: 0.93 },
    // Korean
    { regex: /아니[,.]?\s*(.+)\s*(사용|쓰|써)/i, confidence: 0.95 },
    { regex: /(.+)\s*(말고|대신)\s*(.+)\s*(써|사용|해)/i, confidence: 0.93 },
    { regex: /기억[해]?[:\s]+(.+)/i, confidence: 0.95 },
  ],
  medium: [
    { regex: /perfect!?/i, confidence: 0.80 },
    { regex: /exactly\s+(right|what|that)/i, confidence: 0.78 },
    { regex: /that'?s?\s+(correct|right|good|great)/i, confidence: 0.75 },
    { regex: /yes[,.]?\s+that'?s?\s+it/i, confidence: 0.75 },
    // Korean
    { regex: /완벽[해요]?!?/i, confidence: 0.80 },
    { regex: /맞[아요]?!?/i, confidence: 0.75 },
  ],
  low: [
    { regex: /have\s+you\s+considered/i, confidence: 0.60 },
    { regex: /maybe\s+(try|use|consider)/i, confidence: 0.55 },
    { regex: /what\s+about\s+(.+)\??/i, confidence: 0.55 },
    // Korean
    { regex: /(.+)\s*어떨까[요]?\??/i, confidence: 0.55 },
  ]
};

/**
 * Match input against correction patterns
 */
export function matchCorrectionPatterns(input: string): CorrectionMatch | null {
  if (!input || typeof input !== 'string') return null;

  const normalized = input.trim();

  for (const level of ['high', 'medium', 'low'] as const) {
    for (const pattern of CORRECTION_PATTERNS[level]) {
      const match = normalized.match(pattern.regex);
      if (match) {
        return {
          type: level,
          confidence: pattern.confidence,
          matches: match.slice(1).filter(Boolean),
          pattern: pattern.regex.source
        };
      }
    }
  }

  return null;
}

/**
 * Check if input is likely a correction
 */
export function isLikelyCorrection(input: string): boolean {
  // Filter out questions
  if (/^\s*(what|how|why|when|where|who|which|can|could|would|should)\s/i.test(input)) {
    if (!/instead|rather|better/i.test(input)) {
      return false;
    }
  }

  // Filter out task instructions
  if (/^(create|make|build|write|add|remove|delete|update)\s+a?\s*(file|function|class|component)/i.test(input)) {
    return false;
  }

  // Filter out greetings
  if (/^(hi|hello|hey|good\s+(morning|afternoon|evening))/i.test(input)) {
    return false;
  }

  return true;
}

/**
 * Calculate semantic confidence (simplified heuristic version)
 */
export function calculateSemanticConfidence(input: string): number {
  if (!input) return 0;

  const normalized = input.toLowerCase();
  let score = 0;

  const keywords = [
    { word: 'instead', weight: 0.3 },
    { word: 'rather', weight: 0.25 },
    { word: 'better', weight: 0.2 },
    { word: 'should', weight: 0.15 },
    { word: 'must', weight: 0.15 },
    { word: 'always', weight: 0.2 },
    { word: 'never', weight: 0.2 },
    { word: 'correct', weight: 0.25 },
    { word: 'wrong', weight: 0.3 },
    { word: 'fix', weight: 0.2 },
    { word: '대신', weight: 0.3 },
    { word: '말고', weight: 0.3 },
    { word: '항상', weight: 0.2 },
  ];

  for (const { word, weight } of keywords) {
    if (normalized.includes(word)) {
      score += weight;
    }
  }

  if (/don'?t|not|no\s|never|절대|하지마/.test(normalized)) {
    score += 0.15;
  }

  return Math.min(score, 0.85);
}

/**
 * Calculate full confidence score
 */
export async function calculateConfidence(
  input: string,
  context: { history?: Array<{ text: string; status: string }>; similarCount?: number } = {}
): Promise<ConfidenceScore> {
  const regexResult = matchCorrectionPatterns(input);
  const regexScore = regexResult?.confidence ?? 0;
  const patternType = regexResult?.type ?? null;

  const semanticScore = calculateSemanticConfidence(input);
  const frequencyWeight = calculateFrequencyWeight(input, context);

  const baseScore = Math.max(regexScore, semanticScore);
  const finalScore = Math.min(baseScore * frequencyWeight, 1.0);

  return {
    regex: regexScore,
    semantic: semanticScore,
    frequency: frequencyWeight,
    final: finalScore,
    type: patternType || (semanticScore > 0.5 ? 'semantic' : null),
    isCorrection: isLikelyCorrection(input) && finalScore > 0.3
  };
}

function calculateFrequencyWeight(
  input: string,
  context: { history?: Array<{ text: string; status: string }>; similarCount?: number }
): number {
  const { history = [], similarCount = 0 } = context;
  let weight = 1.0;

  if (similarCount > 0) {
    weight = Math.min(1.0 + similarCount * 0.1, 1.3);
  }

  const rejectedBefore = history.some(h => h.text === input && h.status === 'rejected');
  if (rejectedBefore) {
    weight *= 0.5;
  }

  return weight;
}

export const THRESHOLDS = {
  HIGH: 0.8,
  MEDIUM: 0.6,
  LOW: 0.4,
  MINIMUM: 0.3
};

export function getConfidenceLevel(score: number): 'high' | 'medium' | 'low' | 'insufficient' {
  if (score >= THRESHOLDS.HIGH) return 'high';
  if (score >= THRESHOLDS.MEDIUM) return 'medium';
  if (score >= THRESHOLDS.LOW) return 'low';
  return 'insufficient';
}
