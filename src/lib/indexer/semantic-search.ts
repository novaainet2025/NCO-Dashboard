/**
import { Code, File, Search } from 'lucide-react';

 * Semantic Search Engine
 *
 * Vector 기반 시맨틱 검색
 * - Natural language query
 * - Code similarity search
 * - File type/path filtering
 * - Hybrid search (vector + keyword)
 */

import { Result, APIError } from '../types/result';
import { ChromaClient, ChromaQueryResult, getChromaClient } from './chroma-client';
import { CollectionManager, getCollectionManager } from './collection-manager';

/**
 * 검색 결과 타입
 */
export interface SearchResult {
  id: string;
  content: string;
  score: number; // 유사도 점수 (0-1, 높을수록 유사)
  metadata: SearchResultMetadata;
}

/**
 * 검색 결과 메타데이터
 */
export interface SearchResultMetadata {
  filePath: string;
  fileName: string;
  fileType: string;
  language?: string;
  lineStart?: number;
  lineEnd?: number;
  chunkIndex?: number;
  lastModified?: string;
  size?: number;
  [key: string]: unknown;
}

/**
 * 검색 옵션
 */
export interface SearchOptions {
  // 결과 개수
  limit?: number;

  // 파일 타입 필터 (예: ['ts', 'tsx', 'js'])
  fileTypes?: string[];

  // 경로 패턴 필터 (예: 'src/components')
  pathPattern?: string;

  // 경로 제외 패턴 (예: 'node_modules')
  excludePattern?: string;

  // 최소 유사도 점수 (0-1)
  minScore?: number;

  // 키워드 검색 포함 여부
  includeKeywordSearch?: boolean;

  // 키워드 검색어
  keywords?: string[];

  // 하이브리드 검색 가중치 (vector vs keyword)
  vectorWeight?: number; // 0-1, 기본 0.7

  // 메타데이터 필터
  metadataFilter?: Record<string, unknown>;
}

/**
 * 하이브리드 검색 결과
 */
export interface HybridSearchResult extends SearchResult {
  vectorScore: number;
  keywordScore: number;
  combinedScore: number;
}

/**
 * Semantic Search Engine
 */
export class SemanticSearchEngine {
  private readonly client: ChromaClient;
  private readonly collectionManager: CollectionManager;

  constructor(client?: ChromaClient, collectionManager?: CollectionManager) {
    this.client = client || getChromaClient();
    this.collectionManager = collectionManager || getCollectionManager(this.client);
  }

  /**
   * Natural Language Query로 검색
   * @param collectionName Collection 이름
   * @param query 자연어 쿼리
   * @param queryEmbedding 쿼리의 embedding vector
   * @param options 검색 옵션
   */
  async searchByQuery(
    collectionName: string,
    query: string,
    queryEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    const {
      limit = 10,
      fileTypes,
      pathPattern,
      excludePattern,
      minScore = 0.0,
      metadataFilter,
    } = options;

    // 메타데이터 필터 구성
    const where = this.buildMetadataFilter({
      fileTypes,
      pathPattern,
      excludePattern,
      customFilter: metadataFilter,
    });

    // ChromaDB 쿼리 실행
    const queryResult = await this.client.query(
      collectionName,
      [queryEmbedding],
      {
        nResults: limit,
        where,
        includeMetadata: true,
        includeDocuments: true,
        includeDistances: true,
      }
    );

    if (!queryResult.success) {
      return { success: false, error: queryResult.error, statusCode: queryResult.statusCode };
    }

    // 결과 변환
    const results = this.transformQueryResults(queryResult.data, minScore);

    return Result.ok(results);
  }

  /**
   * Code Similarity Search
   * @param collectionName Collection 이름
   * @param codeSnippet 코드 스니펫
   * @param codeEmbedding 코드의 embedding vector
   * @param options 검색 옵션
   */
  async searchByCodeSimilarity(
    collectionName: string,
    codeSnippet: string,
    codeEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    // 코드 검색은 자연어 검색과 동일하지만 다른 컨텍스트
    return this.searchByQuery(collectionName, codeSnippet, codeEmbedding, options);
  }

  /**
   * Hybrid Search (Vector + Keyword)
   * @param collectionName Collection 이름
   * @param query 검색 쿼리
   * @param queryEmbedding 쿼리의 embedding vector
   * @param options 검색 옵션
   */
  async hybridSearch(
    collectionName: string,
    query: string,
    queryEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<HybridSearchResult[], APIError>> {
    const {
      limit = 10,
      keywords = [],
      vectorWeight = 0.7,
      minScore = 0.0,
    } = options;

    const keywordWeight = 1 - vectorWeight;

    // 1. Vector Search
    const vectorResult = await this.searchByQuery(
      collectionName,
      query,
      queryEmbedding,
      { ...options, limit: limit * 2 } // 더 많은 결과 가져오기
    );

    if (!vectorResult.success) {
      return { success: false, error: vectorResult.error, statusCode: vectorResult.statusCode };
    }

    // 2. Keyword Search (간단한 텍스트 매칭)
    const keywordScores = this.calculateKeywordScores(
      vectorResult.data,
      keywords.length > 0 ? keywords : this.extractKeywords(query)
    );

    // 3. 점수 결합
    const hybridResults: HybridSearchResult[] = vectorResult.data.map(result => {
      const vectorScore = result.score;
      const keywordScore = keywordScores.get(result.id) || 0;
      const combinedScore = vectorScore * vectorWeight + keywordScore * keywordWeight;

      return {
        ...result,
        vectorScore,
        keywordScore,
        combinedScore,
      };
    });

    // 4. Combined score로 재정렬 및 필터링
    const filtered = hybridResults
      .filter(result => result.combinedScore >= minScore)
      .sort((a, b) => b.combinedScore - a.combinedScore)
      .slice(0, limit);

    return Result.ok(filtered);
  }

  /**
   * Multi-Query Search (여러 쿼리 동시 검색)
   * @param collectionName Collection 이름
   * @param queries 쿼리 배열
   * @param queryEmbeddings 쿼리 embedding 배열
   * @param options 검색 옵션
   */
  async multiQuerySearch(
    collectionName: string,
    queries: string[],
    queryEmbeddings: number[][],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    if (queries.length !== queryEmbeddings.length) {
      return Result.err(
        new APIError('Queries and embeddings length mismatch', 400),
        400
      );
    }

    const allResults: SearchResult[] = [];
    const seenIds = new Set<string>();

    // 각 쿼리 실행
    for (let i = 0; i < queries.length; i++) {
      const result = await this.searchByQuery(
        collectionName,
        queries[i],
        queryEmbeddings[i],
        options
      );

      if (result.success) {
        // 중복 제거하면서 추가
        for (const item of result.data) {
          if (!seenIds.has(item.id)) {
            allResults.push(item);
            seenIds.add(item.id);
          }
        }
      }
    }

    // 점수로 정렬
    allResults.sort((a, b) => b.score - a.score);

    // 제한 적용
    const limit = options.limit || 10;
    const limited = allResults.slice(0, limit);

    return Result.ok(limited);
  }

  /**
   * 프로젝트 전체 검색 (활성 collection 자동 선택)
   * @param projectPath 프로젝트 경로
   * @param query 검색 쿼리
   * @param queryEmbedding 쿼리 embedding
   * @param options 검색 옵션
   */
  async searchInProject(
    projectPath: string,
    query: string,
    queryEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    // 활성 collection 조회
    const collectionResult = await this.collectionManager.getActiveCollection(projectPath);

    if (!collectionResult.success) {
      return { success: false, error: collectionResult.error, statusCode: collectionResult.statusCode };
    }

    if (!collectionResult.data) {
      return Result.err(
        new APIError(`No active collection found for project: ${projectPath}`, 404),
        404
      );
    }

    // 검색 실행
    return this.searchByQuery(collectionResult.data.name, query, queryEmbedding, options);
  }

  /**
   * 메타데이터 필터 구성
   */
  private buildMetadataFilter(params: {
    fileTypes?: string[];
    pathPattern?: string;
    excludePattern?: string;
    customFilter?: Record<string, unknown>;
  }): Record<string, unknown> | undefined {
    const { fileTypes, pathPattern, excludePattern, customFilter } = params;

    const filters: Record<string, unknown>[] = [];

    // 파일 타입 필터
    if (fileTypes && fileTypes.length > 0) {
      filters.push({
        fileType: { $in: fileTypes },
      });
    }

    // 경로 패턴 필터
    if (pathPattern) {
      filters.push({
        filePath: { $contains: pathPattern },
      });
    }

    // 경로 제외 패턴
    if (excludePattern) {
      filters.push({
        filePath: { $not_contains: excludePattern },
      });
    }

    // 커스텀 필터
    if (customFilter) {
      filters.push(customFilter);
    }

    if (filters.length === 0) {
      return undefined;
    }

    if (filters.length === 1) {
      return filters[0];
    }

    return { $and: filters };
  }

  /**
   * ChromaDB 쿼리 결과를 SearchResult로 변환
   */
  private transformQueryResults(
    queryResult: ChromaQueryResult,
    minScore: number
  ): SearchResult[] {
    const results: SearchResult[] = [];

    // ChromaDB는 distance를 반환 (낮을수록 유사)
    // Similarity score로 변환 (높을수록 유사)
    for (let i = 0; i < queryResult.ids[0].length; i++) {
      const distance = queryResult.distances[0][i];
      const score = this.distanceToSimilarity(distance);

      if (score < minScore) {
        continue;
      }

      results.push({
        id: queryResult.ids[0][i],
        content: queryResult.documents[0][i],
        score,
        metadata: queryResult.metadatas[0][i] as SearchResultMetadata,
      });
    }

    return results;
  }

  /**
   * Distance를 Similarity Score로 변환
   * ChromaDB는 L2 distance 또는 cosine distance 사용
   */
  private distanceToSimilarity(distance: number): number {
    // L2 distance의 경우: similarity = 1 / (1 + distance)
    // Cosine distance의 경우: similarity = 1 - distance
    // 여기서는 L2 distance 가정
    return 1 / (1 + distance);
  }

  /**
   * 쿼리에서 키워드 추출
   */
  private extractKeywords(query: string): string[] {
    // 간단한 키워드 추출 (stopwords 제거 등은 생략)
    return query
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 2);
  }

  /**
   * 키워드 기반 점수 계산
   */
  private calculateKeywordScores(
    results: SearchResult[],
    keywords: string[]
  ): Map<string, number> {
    const scores = new Map<string, number>();

    for (const result of results) {
      const content = result.content.toLowerCase();
      let matchCount = 0;

      for (const keyword of keywords) {
        const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
        const matches = content.match(regex);
        if (matches) {
          matchCount += matches.length;
        }
      }

      // Normalize score (0-1)
      const score = Math.min(matchCount / (keywords.length * 2), 1.0);
      scores.set(result.id, score);
    }

    return scores;
  }

  /**
   * 파일 타입별 검색
   */
  async searchByFileType(
    collectionName: string,
    fileType: string,
    query: string,
    queryEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    return this.searchByQuery(collectionName, query, queryEmbedding, {
      ...options,
      fileTypes: [fileType],
    });
  }

  /**
   * 경로 기반 검색
   */
  async searchByPath(
    collectionName: string,
    pathPattern: string,
    query: string,
    queryEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    return this.searchByQuery(collectionName, query, queryEmbedding, {
      ...options,
      pathPattern,
    });
  }

  /**
   * 유사한 코드 조각 찾기
   */
  async findSimilarCode(
    collectionName: string,
    codeSnippet: string,
    codeEmbedding: number[],
    options: SearchOptions = {}
  ): Promise<Result<SearchResult[], APIError>> {
    // 코드 언어 추론
    const language = this.inferLanguage(codeSnippet);

    return this.searchByCodeSimilarity(collectionName, codeSnippet, codeEmbedding, {
      ...options,
      metadataFilter: language ? { language } : undefined,
    });
  }

  /**
   * 코드에서 언어 추론 (간단한 휴리스틱)
   */
  private inferLanguage(code: string): string | undefined {
    if (code.includes('import React') || code.includes('useState')) return 'typescript';
    if (code.includes('def ') || code.includes('import numpy')) return 'python';
    if (code.includes('package ') || code.includes('func ')) return 'go';
    if (code.includes('public class') || code.includes('import java')) return 'java';
    return undefined;
  }
}

/**
 * 싱글톤 SemanticSearchEngine 인스턴스
 */
let searchEngineInstance: SemanticSearchEngine | null = null;

/**
 * SemanticSearchEngine 인스턴스 가져오기
 */
export function getSemanticSearchEngine(
  client?: ChromaClient,
  collectionManager?: CollectionManager
): SemanticSearchEngine {
  if (!searchEngineInstance) {
    searchEngineInstance = new SemanticSearchEngine(client, collectionManager);
  }
  return searchEngineInstance;
}

/**
 * SemanticSearchEngine 인스턴스 초기화
 */
export function resetSemanticSearchEngine(): void {
  searchEngineInstance = null;
}
