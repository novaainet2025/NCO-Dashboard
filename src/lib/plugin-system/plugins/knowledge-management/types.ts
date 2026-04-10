/**
 * NCO Knowledge Management Plugin - Type Definitions
 *
 * 지식 관리 시스템 타입 정의
 *
 * @module plugin-system/plugins/knowledge-management/types
 * @version 1.0.0
 */

import type { AIProvider } from '../cli-adapter/types';

// ============================================================================
// Knowledge Types
// ============================================================================

/**
 * 지식 소스 타입
 */
export type KnowledgeSource =
  | 'discussion'       // 토론에서 생성
  | 'consensus'        // 합의에서 생성
  | 'parallel'         // 병렬 분석에서 생성
  | 'learning'         // 학습 시스템에서 생성
  | 'manual'           // 수동 입력
  | 'external';        // 외부 소스

/**
 * 지식 타입
 */
export type KnowledgeType =
  | 'fact'             // 사실
  | 'pattern'          // 패턴
  | 'solution'         // 솔루션
  | 'best_practice'    // 모범 사례
  | 'lesson_learned'   // 교훈
  | 'reference';       // 참조

/**
 * 지식 엔트리
 */
export interface KnowledgeEntry {
  /** 지식 ID */
  id: string;
  /** 제목 */
  title: string;
  /** 내용 */
  content: string;
  /** 지식 타입 */
  type: KnowledgeType;
  /** 소스 */
  source: KnowledgeSource;
  /** 소스 ID (토론 ID, 태스크 ID 등) */
  sourceId?: string;
  /** 기여한 AI */
  contributors: AIProvider[];
  /** 태그 */
  tags: string[];
  /** 관련 지식 ID */
  relatedIds?: string[];
  /** 신뢰도 (0-1) */
  confidence: number;
  /** 검증 여부 */
  verified: boolean;
  /** 검증자 */
  verifiedBy?: AIProvider | 'user';
  /** 사용 횟수 */
  usageCount: number;
  /** 마지막 사용 시간 */
  lastUsedAt?: string;
  /** 생성 시간 */
  createdAt: string;
  /** 수정 시간 */
  updatedAt: string;
  /** 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * 지식 검색 쿼리
 */
export interface KnowledgeQuery {
  /** 검색 텍스트 */
  text?: string;
  /** 태그 필터 */
  tags?: string[];
  /** 타입 필터 */
  types?: KnowledgeType[];
  /** 소스 필터 */
  sources?: KnowledgeSource[];
  /** 최소 신뢰도 */
  minConfidence?: number;
  /** 검증된 것만 */
  verifiedOnly?: boolean;
  /** 정렬 기준 */
  sortBy?: 'relevance' | 'confidence' | 'usage' | 'date';
  /** 제한 */
  limit?: number;
}

/**
 * 지식 검색 결과
 */
export interface KnowledgeSearchResult {
  /** 결과 목록 */
  entries: KnowledgeEntry[];
  /** 총 개수 */
  totalCount: number;
  /** 쿼리 */
  query: KnowledgeQuery;
  /** 검색 시간 (ms) */
  searchTime: number;
}

// ============================================================================
// Vector Embedding Types
// ============================================================================

/**
 * 벡터 임베딩
 */
export interface VectorEmbedding {
  /** 지식 ID */
  knowledgeId: string;
  /** 벡터 */
  vector: number[];
  /** 차원 */
  dimensions: number;
  /** 모델 */
  model: string;
  /** 생성 시간 */
  createdAt: string;
}

/**
 * 시맨틱 검색 결과
 */
export interface SemanticSearchResult {
  /** 지식 엔트리 */
  entry: KnowledgeEntry;
  /** 유사도 (0-1) */
  similarity: number;
  /** 임베딩 */
  embedding?: VectorEmbedding;
}

// ============================================================================
// Knowledge Graph Types
// ============================================================================

/**
 * 지식 그래프 노드
 */
export interface KnowledgeNode {
  /** 노드 ID (지식 ID) */
  id: string;
  /** 라벨 */
  label: string;
  /** 타입 */
  type: KnowledgeType;
  /** 가중치 */
  weight: number;
}

/**
 * 지식 그래프 엣지
 */
export interface KnowledgeEdge {
  /** 소스 노드 ID */
  source: string;
  /** 타겟 노드 ID */
  target: string;
  /** 관계 타입 */
  relation: KnowledgeRelation;
  /** 가중치 */
  weight: number;
}

/**
 * 지식 관계 타입
 */
export type KnowledgeRelation =
  | 'related_to'
  | 'derived_from'
  | 'contradicts'
  | 'supports'
  | 'extends'
  | 'supersedes';

/**
 * 지식 그래프
 */
export interface KnowledgeGraph {
  /** 노드 목록 */
  nodes: KnowledgeNode[];
  /** 엣지 목록 */
  edges: KnowledgeEdge[];
  /** 생성 시간 */
  generatedAt: string;
}

// ============================================================================
// Knowledge Manager Interface
// ============================================================================

/**
 * 지식 관리자 인터페이스
 */
export interface IKnowledgeManager {
  /** 지식 추가 */
  add(entry: Omit<KnowledgeEntry, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>): Promise<KnowledgeEntry>;

  /** 지식 수정 */
  update(id: string, updates: Partial<KnowledgeEntry>): Promise<KnowledgeEntry | null>;

  /** 지식 삭제 */
  delete(id: string): Promise<boolean>;

  /** 지식 조회 */
  get(id: string): Promise<KnowledgeEntry | null>;

  /** 지식 검색 */
  search(query: KnowledgeQuery): Promise<KnowledgeSearchResult>;

  /** 시맨틱 검색 */
  semanticSearch(text: string, limit?: number): Promise<SemanticSearchResult[]>;

  /** 관련 지식 조회 */
  getRelated(id: string, limit?: number): Promise<KnowledgeEntry[]>;

  /** 지식 그래프 생성 */
  generateGraph(filter?: KnowledgeQuery): Promise<KnowledgeGraph>;

  /** 지식 검증 */
  verify(id: string, verifier: AIProvider | 'user'): Promise<boolean>;

  /** 사용 기록 */
  recordUsage(id: string): Promise<void>;

  /** 통계 조회 */
  getStats(): Promise<KnowledgeStats>;

  /** 이벤트 구독 */
  onEvent(handler: (event: KnowledgeEvent) => void): () => void;
}

/**
 * 지식 통계
 */
export interface KnowledgeStats {
  /** 총 지식 수 */
  totalCount: number;
  /** 타입별 개수 */
  byType: Record<KnowledgeType, number>;
  /** 소스별 개수 */
  bySource: Record<KnowledgeSource, number>;
  /** 검증된 개수 */
  verifiedCount: number;
  /** 평균 신뢰도 */
  avgConfidence: number;
  /** 최근 사용된 지식 */
  recentlyUsed: KnowledgeEntry[];
  /** 최다 사용 지식 */
  mostUsed: KnowledgeEntry[];
}

// ============================================================================
// Knowledge Extraction Types
// ============================================================================

/**
 * 지식 추출 결과
 */
export interface KnowledgeExtraction {
  /** 추출된 지식 */
  entries: Omit<KnowledgeEntry, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>[];
  /** 소스 텍스트 */
  sourceText: string;
  /** 추출자 AI */
  extractedBy: AIProvider;
  /** 추출 시간 */
  extractedAt: string;
  /** 신뢰도 */
  confidence: number;
}

/**
 * 지식 추출기 인터페이스
 */
export interface IKnowledgeExtractor {
  /** 토론에서 지식 추출 */
  extractFromDiscussion(discussionId: string): Promise<KnowledgeExtraction>;

  /** 텍스트에서 지식 추출 */
  extractFromText(text: string, source: KnowledgeSource): Promise<KnowledgeExtraction>;

  /** 태스크 결과에서 지식 추출 */
  extractFromTask(taskId: string): Promise<KnowledgeExtraction>;
}

// ============================================================================
// Events
// ============================================================================

/**
 * 지식 관리 이벤트
 */
export type KnowledgeEvent =
  | { type: 'knowledge:added'; entry: KnowledgeEntry }
  | { type: 'knowledge:updated'; entry: KnowledgeEntry }
  | { type: 'knowledge:deleted'; id: string }
  | { type: 'knowledge:verified'; id: string; verifier: AIProvider | 'user' }
  | { type: 'knowledge:used'; id: string }
  | { type: 'knowledge:extracted'; extraction: KnowledgeExtraction }
  | { type: 'graph:generated'; graph: KnowledgeGraph }
  | { type: 'search:performed'; query: KnowledgeQuery; resultCount: number };
