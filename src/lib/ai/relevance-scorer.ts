/**
import { Check, Combine, File, Import, Split } from 'lucide-react';

 * Relevance Scorer - Score code chunks by relevance to query
 *
 * Responsibilities:
 * - Score code chunks based on relevance to user query
 * - Consider semantic similarity, recency, imports
 * - Use TF-IDF for keyword relevance
 * - Combine multiple signals for final score
 *
 * Scoring factors:
 * 1. Keyword matching (TF-IDF)
 * 2. Semantic similarity (basic)
 * 3. Recency (modification time)
 * 4. Import relationships
 * 5. File type/extension match
 */

import { type RelatedFile } from './context-builder';

export interface RelevanceScore {
  score: number; // 0-1, higher = more relevant
  factors: {
    keywords: number;
    semantic: number;
    recency: number;
    imports: number;
    fileType: number;
  };
  breakdown: string[];
}

export interface ScoringOptions {
  query: string;
  content: string;
  filePath?: string;
  language?: string;
  modifiedAt?: Date;
  relationship?: RelatedFile['relationship'];
  imports?: string[];
  weights?: Partial<ScoreWeights>;
}

export interface ScoreWeights {
  keywords: number;
  semantic: number;
  recency: number;
  imports: number;
  fileType: number;
}

const DEFAULT_WEIGHTS: ScoreWeights = {
  keywords: 0.4, // 40% - Most important for code search
  semantic: 0.3, // 30% - Context and meaning
  recency: 0.1, // 10% - Newer files slightly preferred
  imports: 0.15, // 15% - Import relationships matter
  fileType: 0.05, // 5% - File type relevance
};

/**
 * Relevance Scorer - Main class for scoring relevance
 */
export class RelevanceScorer {
  private weights: ScoreWeights;
  private idfCache: Map<string, number> = new Map();

  constructor(weights?: Partial<ScoreWeights>) {
    this.weights = { ...DEFAULT_WEIGHTS, ...weights };
  }

  /**
   * Score content relevance to query
   */
  score(options: ScoringOptions): RelevanceScore {
    const factors = {
      keywords: this.scoreKeywords(options.query, options.content),
      semantic: this.scoreSemantic(options.query, options.content),
      recency: options.modifiedAt ? this.scoreRecency(options.modifiedAt) : 0.5,
      imports: options.relationship ? this.scoreImports(options.relationship) : 0.5,
      fileType: options.filePath && options.language
        ? this.scoreFileType(options.query, options.filePath, options.language)
        : 0.5,
    };

    // Calculate weighted score
    const score =
      factors.keywords * this.weights.keywords +
      factors.semantic * this.weights.semantic +
      factors.recency * this.weights.recency +
      factors.imports * this.weights.imports +
      factors.fileType * this.weights.fileType;

    // Generate breakdown
    const breakdown = this.generateBreakdown(factors);

    return {
      score: Math.min(1, Math.max(0, score)), // Clamp to 0-1
      factors,
      breakdown,
    };
  }

  /**
   * Score multiple items and sort by relevance
   */
  scoreAndSort<T extends { content: string }>(
    items: T[],
    query: string,
    getOptions?: (item: T) => Partial<ScoringOptions>
  ): Array<T & { relevanceScore: RelevanceScore }> {
    const scored = items.map(item => {
      const options: ScoringOptions = {
        query,
        content: item.content,
        ...(getOptions ? getOptions(item) : {}),
      };
      return {
        ...item,
        relevanceScore: this.score(options),
      };
    });

    return scored.sort((a, b) => b.relevanceScore.score - a.relevanceScore.score);
  }

  /**
   * Score keywords using TF-IDF approach
   */
  private scoreKeywords(query: string, content: string): number {
    const queryTerms = this.tokenize(query.toLowerCase());
    const contentTerms = this.tokenize(content.toLowerCase());

    if (queryTerms.length === 0 || contentTerms.length === 0) {
      return 0;
    }

    // Calculate term frequency (TF) for query terms in content
    const termFreq = new Map<string, number>();
    for (const term of contentTerms) {
      termFreq.set(term, (termFreq.get(term) || 0) + 1);
    }

    // Calculate TF-IDF score for each query term
    let totalScore = 0;
    let matchedTerms = 0;

    for (const term of queryTerms) {
      const tf = termFreq.get(term) || 0;
      if (tf > 0) {
        matchedTerms++;
        // Inverse document frequency (simplified - using term rarity in content)
        const idf = Math.log(contentTerms.length / (tf + 1));
        totalScore += tf * (idf > 0 ? idf : 1);
      }
    }

    // Normalize by query length and content length
    const coverage = matchedTerms / queryTerms.length;
    const density = totalScore / Math.sqrt(contentTerms.length);

    return Math.min(1, (coverage * 0.6 + density * 0.4));
  }

  /**
   * Score semantic similarity (basic implementation)
   */
  private scoreSemantic(query: string, content: string): number {
    const queryLower = query.toLowerCase();
    const contentLower = content.toLowerCase();

    // 1. Exact phrase match
    if (contentLower.includes(queryLower)) {
      return 1.0;
    }

    // 2. Extract key concepts from query
    const concepts = this.extractConcepts(queryLower);
    let matchScore = 0;

    // 3. Check for concept matches
    for (const concept of concepts) {
      if (contentLower.includes(concept)) {
        matchScore += 1;
      } else {
        // Check for partial/fuzzy matches
        const partialMatch = this.findPartialMatch(concept, contentLower);
        if (partialMatch > 0.7) {
          matchScore += partialMatch * 0.5;
        }
      }
    }

    // 4. Check for code-specific patterns
    const codePatterns = this.extractCodePatterns(queryLower);
    for (const pattern of codePatterns) {
      if (new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(content)) {
        matchScore += 0.5;
      }
    }

    // Normalize by number of concepts
    return concepts.length > 0 ? Math.min(1, matchScore / concepts.length) : 0;
  }

  /**
   * Score based on recency (modification time)
   */
  private scoreRecency(modifiedAt: Date): number {
    const now = new Date();
    const ageMs = now.getTime() - modifiedAt.getTime();
    const ageDays = ageMs / (1000 * 60 * 60 * 24);

    // Decay function: newer files score higher
    // Score drops to 0.5 after 30 days, 0.25 after 90 days
    if (ageDays < 1) return 1.0; // Very recent
    if (ageDays < 7) return 0.9; // Last week
    if (ageDays < 30) return 0.8; // Last month
    if (ageDays < 90) return 0.6; // Last 3 months
    if (ageDays < 180) return 0.4; // Last 6 months
    return 0.3; // Older
  }

  /**
   * Score based on import relationship
   */
  private scoreImports(relationship: RelatedFile['relationship']): number {
    const relationshipScores = {
      'import': 0.9, // Direct import - very relevant
      'dependency': 0.7, // Used as dependency - relevant
      'sibling': 0.6, // Same directory - moderately relevant
      'parent': 0.5, // Parent directory - somewhat relevant
    };
    return relationshipScores[relationship] || 0.5;
  }

  /**
   * Score based on file type match
   */
  private scoreFileType(query: string, filePath: string, language: string): number {
    const queryLower = query.toLowerCase();
    const fileExt = filePath.split('.').pop()?.toLowerCase() || '';

    // Check if query mentions specific file types
    const fileTypeKeywords: Record<string, string[]> = {
      'typescript': ['ts', 'tsx', 'typescript'],
      'javascript': ['js', 'jsx', 'javascript'],
      'python': ['py', 'python'],
      'rust': ['rs', 'rust'],
      'go': ['go', 'golang'],
      'java': ['java'],
      'css': ['css', 'style', 'styles'],
      'html': ['html', 'markup'],
      'json': ['json', 'config'],
      'markdown': ['md', 'markdown', 'readme'],
    };

    // Check if query mentions this file type
    const keywords = fileTypeKeywords[language.toLowerCase()] || [];
    for (const keyword of keywords) {
      if (queryLower.includes(keyword)) {
        return 1.0; // Perfect match
      }
    }

    // Check if file is test file and query mentions testing
    if ((filePath.includes('test') || filePath.includes('spec')) &&
        (queryLower.includes('test') || queryLower.includes('spec'))) {
      return 0.9;
    }

    // Check if file is config and query mentions config
    if ((filePath.includes('config') || fileExt === 'json') &&
        (queryLower.includes('config') || queryLower.includes('setup'))) {
      return 0.9;
    }

    // Default: language matches common patterns
    return 0.5;
  }

  /**
   * Tokenize text into terms
   */
  private tokenize(text: string): string[] {
    // Split on non-alphanumeric, but keep camelCase and snake_case together
    const tokens = text
      .replace(/([a-z])([A-Z])/g, '$1 $2') // Split camelCase
      .split(/[^a-zA-Z0-9_]+/)
      .filter(t => t.length > 2) // Remove very short tokens
      .map(t => t.toLowerCase());

    return tokens;
  }

  /**
   * Extract key concepts from query
   */
  private extractConcepts(query: string): string[] {
    // Common stop words to filter out
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
      'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
      'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it',
      'we', 'they', 'what', 'which', 'who', 'where', 'when', 'why', 'how',
    ]);

    const tokens = this.tokenize(query);
    const concepts = tokens.filter(t => !stopWords.has(t) && t.length > 2);

    // Extract quoted phrases
    const quotedRegex = /"([^"]+)"|'([^']+)'/g;
    let match;
    while ((match = quotedRegex.exec(query)) !== null) {
      concepts.push(match[1] || match[2]);
    }

    return [...new Set(concepts)]; // Remove duplicates
  }

  /**
   * Extract code-specific patterns (function names, class names, etc.)
   */
  private extractCodePatterns(query: string): string[] {
    const patterns: string[] = [];

    // Match function/method calls: functionName()
    const functionRegex = /\b([a-zA-Z_]\w+)\s*\(/g;
    let match;
    while ((match = functionRegex.exec(query)) !== null) {
      patterns.push(match[1]);
    }

    // Match class/type names: ClassName, TypeName
    const classRegex = /\b([A-Z][a-zA-Z0-9]*)\b/g;
    while ((match = classRegex.exec(query)) !== null) {
      patterns.push(match[1]);
    }

    // Match camelCase identifiers
    const camelCaseRegex = /\b([a-z]+[A-Z][a-zA-Z0-9]*)\b/g;
    while ((match = camelCaseRegex.exec(query)) !== null) {
      patterns.push(match[1]);
    }

    return [...new Set(patterns)];
  }

  /**
   * Find partial match using simple edit distance
   */
  private findPartialMatch(needle: string, haystack: string): number {
    // Simple substring matching with tolerance
    const needleLen = needle.length;
    let bestMatch = 0;

    for (let i = 0; i <= haystack.length - needleLen; i++) {
      const substring = haystack.substr(i, needleLen);
      const similarity = this.calculateSimilarity(needle, substring);
      if (similarity > bestMatch) {
        bestMatch = similarity;
      }
    }

    return bestMatch;
  }

  /**
   * Calculate similarity between two strings
   */
  private calculateSimilarity(a: string, b: string): number {
    if (a === b) return 1.0;
    if (a.length === 0 || b.length === 0) return 0;

    let matches = 0;
    const minLen = Math.min(a.length, b.length);

    for (let i = 0; i < minLen; i++) {
      if (a[i] === b[i]) matches++;
    }

    return matches / Math.max(a.length, b.length);
  }

  /**
   * Generate human-readable breakdown
   */
  private generateBreakdown(factors: RelevanceScore['factors']): string[] {
    const breakdown: string[] = [];

    if (factors.keywords > 0.7) {
      breakdown.push('Strong keyword match');
    } else if (factors.keywords > 0.4) {
      breakdown.push('Moderate keyword match');
    } else if (factors.keywords > 0.2) {
      breakdown.push('Weak keyword match');
    }

    if (factors.semantic > 0.7) {
      breakdown.push('High semantic similarity');
    } else if (factors.semantic > 0.4) {
      breakdown.push('Moderate semantic similarity');
    }

    if (factors.recency > 0.8) {
      breakdown.push('Recently modified');
    } else if (factors.recency < 0.4) {
      breakdown.push('Older file');
    }

    if (factors.imports > 0.7) {
      breakdown.push('Direct dependency');
    } else if (factors.imports > 0.5) {
      breakdown.push('Related file');
    }

    if (factors.fileType > 0.8) {
      breakdown.push('File type match');
    }

    return breakdown;
  }

  /**
   * Update scoring weights
   */
  setWeights(weights: Partial<ScoreWeights>): void {
    this.weights = { ...this.weights, ...weights };
  }

  /**
   * Get current weights
   */
  getWeights(): ScoreWeights {
    return { ...this.weights };
  }
}

// Export singleton
export const relevanceScorer = new RelevanceScorer();

// Utility functions
export function scoreRelevance(options: ScoringOptions): RelevanceScore {
  return relevanceScorer.score(options);
}

export function rankByRelevance<T extends { content: string }>(
  items: T[],
  query: string,
  getOptions?: (item: T) => Partial<ScoringOptions>
): Array<T & { relevanceScore: RelevanceScore }> {
  return relevanceScorer.scoreAndSort(items, query, getOptions);
}

export function filterByRelevance<T extends { content: string }>(
  items: T[],
  query: string,
  minScore: number = 0.3,
  getOptions?: (item: T) => Partial<ScoringOptions>
): Array<T & { relevanceScore: RelevanceScore }> {
  const scored = relevanceScorer.scoreAndSort(items, query, getOptions);
  return scored.filter(item => item.relevanceScore.score >= minScore);
}
