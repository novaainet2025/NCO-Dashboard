/**
import { File, Regex } from 'lucide-react';

 * Result Ranker
 *
 * 검색 결과 순위 결정
 * - Relevance scoring
 * - Recency boosting
 * - File importance boosting
 * - Exact match boosting
 * - Result diversity
 */

import { SearchResult, SearchResultMetadata } from './semantic-search';

/**
 * Ranking 옵션
 */
export interface RankingOptions {
  // 유사도 가중치 (0-1)
  similarityWeight?: number;

  // 최신성 가중치 (0-1)
  recencyWeight?: number;

  // 파일 중요도 가중치 (0-1)
  importanceWeight?: number;

  // Exact match boost (multiplier)
  exactMatchBoost?: number;

  // 다양성 활성화
  enableDiversity?: boolean;

  // 다양성 패널티 (0-1)
  diversityPenalty?: number;

  // 최대 recency (밀리초, 이보다 오래된 것은 0점)
  maxRecencyMs?: number;

  // 중요 파일 패턴
  importantFilePatterns?: string[];

  // 중요 디렉토리 패턴
  importantDirPatterns?: string[];
}

/**
 * Ranked Result
 */
export interface RankedResult extends SearchResult {
  // 최종 랭킹 점수
  rankingScore: number;

  // 개별 점수들
  scores: {
    similarity: number;
    recency: number;
    importance: number;
    exactMatch: number;
    diversity: number;
  };

  // 랭킹 이유
  rankingReasons: string[];
}

/**
 * File Importance 규칙
 */
interface ImportanceRule {
  pattern: RegExp;
  score: number;
  reason: string;
}

/**
 * Result Ranker
 */
export class ResultRanker {
  private readonly defaultOptions: Required<RankingOptions> = {
    similarityWeight: 0.5,
    recencyWeight: 0.2,
    importanceWeight: 0.2,
    exactMatchBoost: 1.5,
    enableDiversity: true,
    diversityPenalty: 0.3,
    maxRecencyMs: 365 * 24 * 60 * 60 * 1000, // 1년
    importantFilePatterns: [
      'README',
      'package.json',
      'tsconfig.json',
      'index',
      'main',
      'app',
    ],
    importantDirPatterns: ['src', 'lib', 'core', 'components'],
  };

  private importanceRules: ImportanceRule[] = [];

  constructor(options: RankingOptions = {}) {
    const opts = { ...this.defaultOptions, ...options };
    this.initializeImportanceRules(opts.importantFilePatterns, opts.importantDirPatterns);
  }

  /**
   * 검색 결과 랭킹
   */
  rank(
    results: SearchResult[],
    query: string,
    options: RankingOptions = {}
  ): RankedResult[] {
    const opts = { ...this.defaultOptions, ...options };

    // 1. 각 결과에 대한 점수 계산
    const rankedResults = results.map(result =>
      this.calculateRanking(result, query, opts)
    );

    // 2. Diversity 적용
    let finalResults = rankedResults;
    if (opts.enableDiversity) {
      finalResults = this.applyDiversity(rankedResults, opts.diversityPenalty);
    }

    // 3. 최종 점수로 정렬
    finalResults.sort((a, b) => b.rankingScore - a.rankingScore);

    return finalResults;
  }

  /**
   * 개별 결과 랭킹 계산
   */
  private calculateRanking(
    result: SearchResult,
    query: string,
    options: Required<RankingOptions>
  ): RankedResult {
    const scores = {
      similarity: this.calculateSimilarityScore(result),
      recency: this.calculateRecencyScore(result, options.maxRecencyMs),
      importance: this.calculateImportanceScore(result),
      exactMatch: this.calculateExactMatchScore(result, query),
      diversity: 0, // 나중에 계산
    };

    const reasons: string[] = [];

    // Exact match boost 적용
    let finalSimilarity = scores.similarity;
    if (scores.exactMatch > 0) {
      finalSimilarity *= options.exactMatchBoost;
      reasons.push(`Exact match boost (${options.exactMatchBoost.toFixed(1)}x)`);
    }

    // 가중치 적용
    const rankingScore =
      finalSimilarity * options.similarityWeight +
      scores.recency * options.recencyWeight +
      scores.importance * options.importanceWeight;

    // 이유 추가
    if (scores.recency > 0.8) {
      reasons.push('Recently modified');
    }
    if (scores.importance > 0.7) {
      reasons.push('Important file');
    }
    if (scores.similarity > 0.9) {
      reasons.push('High similarity');
    }

    return {
      ...result,
      rankingScore,
      scores,
      rankingReasons: reasons,
    };
  }

  /**
   * 유사도 점수 계산
   */
  private calculateSimilarityScore(result: SearchResult): number {
    // 이미 계산된 score 사용 (0-1 범위)
    return result.score;
  }

  /**
   * 최신성 점수 계산
   */
  private calculateRecencyScore(result: SearchResult, maxRecencyMs: number): number {
    const lastModified = result.metadata.lastModified;

    if (!lastModified) {
      return 0.5; // 정보가 없으면 중간 점수
    }

    const now = Date.now();
    const modifiedTime = new Date(lastModified).getTime();
    const age = now - modifiedTime;

    if (age < 0) {
      return 1.0; // 미래 날짜는 최신으로 간주 (에러 케이스)
    }

    if (age > maxRecencyMs) {
      return 0.0; // 너무 오래됨
    }

    // 선형 감소 (최신 = 1.0, 오래될수록 감소)
    return 1.0 - age / maxRecencyMs;
  }

  /**
   * 파일 중요도 점수 계산
   */
  private calculateImportanceScore(result: SearchResult): number {
    const filePath = result.metadata.filePath.toLowerCase();
    const fileName = result.metadata.fileName.toLowerCase();

    let maxScore = 0.0;

    // 규칙 기반 점수 계산
    for (const rule of this.importanceRules) {
      if (rule.pattern.test(filePath) || rule.pattern.test(fileName)) {
        maxScore = Math.max(maxScore, rule.score);
      }
    }

    return maxScore;
  }

  /**
   * Exact match 점수 계산
   */
  private calculateExactMatchScore(result: SearchResult, query: string): number {
    const content = result.content.toLowerCase();
    const normalizedQuery = query.toLowerCase().trim();

    // Exact phrase match
    if (content.includes(normalizedQuery)) {
      return 1.0;
    }

    // Word-level exact matches
    const queryWords = normalizedQuery.split(/\s+/);
    const matchedWords = queryWords.filter(word => {
      const regex = new RegExp(`\\b${this.escapeRegex(word)}\\b`, 'i');
      return regex.test(content);
    });

    return matchedWords.length / queryWords.length;
  }

  /**
   * Diversity 적용
   * 같은 파일에서 너무 많은 결과가 나오면 패널티 부여
   */
  private applyDiversity(
    results: RankedResult[],
    diversityPenalty: number
  ): RankedResult[] {
    const filePathCount = new Map<string, number>();

    return results.map(result => {
      const filePath = result.metadata.filePath;
      const count = filePathCount.get(filePath) || 0;
      filePathCount.set(filePath, count + 1);

      // 같은 파일에서 n번째 결과는 패널티 적용
      const diversityScore = Math.max(0, 1 - count * diversityPenalty);

      const adjustedScore = result.rankingScore * diversityScore;

      if (diversityScore < 1.0) {
        result.rankingReasons.push(
          `Diversity penalty (${count + 1}th from same file)`
        );
      }

      return {
        ...result,
        rankingScore: adjustedScore,
        scores: {
          ...result.scores,
          diversity: diversityScore,
        },
      };
    });
  }

  /**
   * Importance 규칙 초기화
   */
  private initializeImportanceRules(
    filePatterns: string[],
    dirPatterns: string[]
  ): void {
    this.importanceRules = [];

    // 파일명 기반 규칙
    for (const pattern of filePatterns) {
      this.importanceRules.push({
        pattern: new RegExp(pattern, 'i'),
        score: 0.8,
        reason: `Important file: ${pattern}`,
      });
    }

    // 디렉토리 기반 규칙
    for (const pattern of dirPatterns) {
      this.importanceRules.push({
        pattern: new RegExp(`/${pattern}/`, 'i'),
        score: 0.6,
        reason: `Important directory: ${pattern}`,
      });
    }

    // 특수 파일 규칙 (더 높은 점수)
    this.importanceRules.push(
      {
        pattern: /README\.md$/i,
        score: 1.0,
        reason: 'README file',
      },
      {
        pattern: /package\.json$/i,
        score: 0.9,
        reason: 'Package manifest',
      },
      {
        pattern: /index\.(ts|tsx|js|jsx)$/i,
        score: 0.8,
        reason: 'Index file',
      }
    );
  }

  /**
   * Regex escape helper
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * 결과 재랭킹 (추가 컨텍스트 기반)
   */
  rerank(
    results: RankedResult[],
    context: RerankContext
  ): RankedResult[] {
    const reranked = results.map(result => {
      let boost = 1.0;
      const newReasons = [...result.rankingReasons];

      // 현재 파일과 관련성 boost
      if (context.currentFile && result.metadata.filePath === context.currentFile) {
        boost *= 1.3;
        newReasons.push('Current file');
      }

      // 최근 편집 파일 boost
      if (context.recentFiles && context.recentFiles.includes(result.metadata.filePath)) {
        boost *= 1.2;
        newReasons.push('Recently edited');
      }

      // 같은 디렉토리 boost
      if (context.currentDirectory) {
        const resultDir = this.getDirectory(result.metadata.filePath);
        if (resultDir.startsWith(context.currentDirectory)) {
          boost *= 1.1;
          newReasons.push('Same directory');
        }
      }

      return {
        ...result,
        rankingScore: result.rankingScore * boost,
        rankingReasons: newReasons,
      };
    });

    reranked.sort((a, b) => b.rankingScore - a.rankingScore);

    return reranked;
  }

  /**
   * 파일 경로에서 디렉토리 추출
   */
  private getDirectory(filePath: string): string {
    const parts = filePath.split('/');
    parts.pop();
    return parts.join('/');
  }

  /**
   * 결과 그룹핑 (파일별)
   */
  groupByFile(results: RankedResult[]): Map<string, RankedResult[]> {
    const grouped = new Map<string, RankedResult[]>();

    for (const result of results) {
      const filePath = result.metadata.filePath;
      const existing = grouped.get(filePath) || [];
      existing.push(result);
      grouped.set(filePath, existing);
    }

    return grouped;
  }

  /**
   * Top K 결과 선택 (diversity 고려)
   */
  selectTopK(results: RankedResult[], k: number, maxPerFile = 3): RankedResult[] {
    const selected: RankedResult[] = [];
    const fileCount = new Map<string, number>();

    for (const result of results) {
      if (selected.length >= k) {
        break;
      }

      const filePath = result.metadata.filePath;
      const count = fileCount.get(filePath) || 0;

      if (count < maxPerFile) {
        selected.push(result);
        fileCount.set(filePath, count + 1);
      }
    }

    return selected;
  }

  /**
   * 결과 통계 계산
   */
  calculateStats(results: RankedResult[]): RankingStats {
    if (results.length === 0) {
      return {
        count: 0,
        avgScore: 0,
        maxScore: 0,
        minScore: 0,
        uniqueFiles: 0,
      };
    }

    const scores = results.map(r => r.rankingScore);
    const uniqueFiles = new Set(results.map(r => r.metadata.filePath)).size;

    return {
      count: results.length,
      avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
      maxScore: Math.max(...scores),
      minScore: Math.min(...scores),
      uniqueFiles,
    };
  }
}

/**
 * Rerank Context
 */
export interface RerankContext {
  currentFile?: string;
  currentDirectory?: string;
  recentFiles?: string[];
  userPreferences?: Record<string, unknown>;
}

/**
 * Ranking Statistics
 */
export interface RankingStats {
  count: number;
  avgScore: number;
  maxScore: number;
  minScore: number;
  uniqueFiles: number;
}

/**
 * 싱글톤 ResultRanker 인스턴스
 */
let rankerInstance: ResultRanker | null = null;

/**
 * ResultRanker 인스턴스 가져오기
 */
export function getResultRanker(options?: RankingOptions): ResultRanker {
  if (!rankerInstance) {
    rankerInstance = new ResultRanker(options);
  }
  return rankerInstance;
}

/**
 * ResultRanker 인스턴스 초기화
 */
export function resetResultRanker(): void {
  rankerInstance = null;
}

/**
 * Quick rank helper function
 */
export function quickRank(
  results: SearchResult[],
  query: string,
  options?: RankingOptions
): RankedResult[] {
  const ranker = new ResultRanker(options);
  return ranker.rank(results, query, options);
}
