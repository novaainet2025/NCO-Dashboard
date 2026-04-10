/**
 * ChromaDB HTTP Client
 *
 * ChromaDB REST API 클라이언트
 * - Collection 생성/삭제
 * - Document 추가/업데이트/삭제
 * - Embedding 기반 쿼리
 * - 에러 핸들링 및 재시도 로직
 */

import { Result, APIError } from '../types/result';

/**
 * ChromaDB Collection 타입
 */
export interface ChromaCollection {
  id: string;
  name: string;
  metadata: Record<string, unknown>;
}

/**
 * ChromaDB Document 타입
 */
export interface ChromaDocument {
  id: string;
  document: string;
  metadata: Record<string, unknown>;
  embedding?: number[];
}

/**
 * ChromaDB Query Result 타입
 */
export interface ChromaQueryResult {
  ids: string[][];
  documents: string[][];
  metadatas: Record<string, unknown>[][];
  distances: number[][];
}

/**
 * ChromaDB Add Response 타입
 */
export interface ChromaAddResponse {
  ids: string[];
}

/**
 * ChromaDB 클라이언트 설정
 */
export interface ChromaClientConfig {
  host?: string;
  port?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

/**
 * Query Options
 */
export interface QueryOptions {
  nResults?: number;
  where?: Record<string, unknown>;
  whereDocument?: Record<string, unknown>;
  includeMetadata?: boolean;
  includeDocuments?: boolean;
  includeDistances?: boolean;
}

/**
 * ChromaDB HTTP 클라이언트
 */
export class ChromaClient {
  private readonly baseUrl: string;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;
  private readonly timeoutMs: number;

  constructor(config: ChromaClientConfig = {}) {
    const host = config.host || 'localhost';
    const port = config.port || 8000;
    this.baseUrl = `http://${host}:${port}`;
    this.maxRetries = config.maxRetries || 3;
    this.retryDelayMs = config.retryDelayMs || 1000;
    this.timeoutMs = config.timeoutMs || 30000;
  }

  /**
   * ChromaDB 서버 헬스 체크
   */
  async healthCheck(): Promise<Result<boolean, APIError>> {
    try {
      const response = await this.fetchWithRetry(`${this.baseUrl}/api/v1/heartbeat`, {
        method: 'GET',
      });

      if (!response.ok) {
        return Result.err(
          new APIError('ChromaDB health check failed', response.status),
          response.status
        );
      }

      return Result.ok(true);
    } catch (error) {
      return Result.err(
        new APIError(
          `ChromaDB connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Collection 목록 조회
   */
  async listCollections(): Promise<Result<ChromaCollection[], APIError>> {
    try {
      const response = await this.fetchWithRetry(`${this.baseUrl}/api/v1/collections`, {
        method: 'GET',
      });

      if (!response.ok) {
        return Result.err(
          new APIError('Failed to list collections', response.status),
          response.status
        );
      }

      const data = await response.json();
      return Result.ok(data as ChromaCollection[]);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to list collections: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Collection 생성
   */
  async createCollection(
    name: string,
    metadata: Record<string, unknown> = {}
  ): Promise<Result<ChromaCollection, APIError>> {
    try {
      const response = await this.fetchWithRetry(`${this.baseUrl}/api/v1/collections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          metadata,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return Result.err(
          new APIError(
            `Failed to create collection: ${JSON.stringify(errorData)}`,
            response.status,
            errorData
          ),
          response.status
        );
      }

      const data = await response.json();
      return Result.ok(data as ChromaCollection);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to create collection: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Collection 조회
   */
  async getCollection(name: string): Promise<Result<ChromaCollection, APIError>> {
    try {
      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(name)}`,
        {
          method: 'GET',
        }
      );

      if (!response.ok) {
        return Result.err(
          new APIError(`Collection not found: ${name}`, response.status),
          response.status
        );
      }

      const data = await response.json();
      return Result.ok(data as ChromaCollection);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to get collection: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Collection 삭제
   */
  async deleteCollection(name: string): Promise<Result<void, APIError>> {
    try {
      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(name)}`,
        {
          method: 'DELETE',
        }
      );

      if (!response.ok) {
        return Result.err(
          new APIError(`Failed to delete collection: ${name}`, response.status),
          response.status
        );
      }

      return Result.ok(undefined);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to delete collection: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Document 추가
   */
  async addDocuments(
    collectionName: string,
    documents: ChromaDocument[]
  ): Promise<Result<ChromaAddResponse, APIError>> {
    try {
      const ids = documents.map(doc => doc.id);
      const texts = documents.map(doc => doc.document);
      const metadatas = documents.map(doc => doc.metadata);
      const embeddings = documents
        .filter(doc => doc.embedding)
        .map(doc => doc.embedding!);

      const body: Record<string, unknown> = {
        ids,
        documents: texts,
        metadatas,
      };

      // Embeddings가 있는 경우만 포함
      if (embeddings.length === documents.length) {
        body.embeddings = embeddings;
      }

      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(collectionName)}/add`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return Result.err(
          new APIError(
            `Failed to add documents: ${JSON.stringify(errorData)}`,
            response.status,
            errorData
          ),
          response.status
        );
      }

      const data = await response.json();
      return Result.ok(data as ChromaAddResponse);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to add documents: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Document 업데이트
   */
  async updateDocuments(
    collectionName: string,
    documents: ChromaDocument[]
  ): Promise<Result<void, APIError>> {
    try {
      const ids = documents.map(doc => doc.id);
      const texts = documents.map(doc => doc.document);
      const metadatas = documents.map(doc => doc.metadata);
      const embeddings = documents
        .filter(doc => doc.embedding)
        .map(doc => doc.embedding!);

      const body: Record<string, unknown> = {
        ids,
        documents: texts,
        metadatas,
      };

      if (embeddings.length === documents.length) {
        body.embeddings = embeddings;
      }

      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(collectionName)}/update`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return Result.err(
          new APIError(
            `Failed to update documents: ${JSON.stringify(errorData)}`,
            response.status,
            errorData
          ),
          response.status
        );
      }

      return Result.ok(undefined);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to update documents: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Document 삭제
   */
  async deleteDocuments(
    collectionName: string,
    ids: string[]
  ): Promise<Result<void, APIError>> {
    try {
      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(collectionName)}/delete`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ids }),
        }
      );

      if (!response.ok) {
        return Result.err(
          new APIError(`Failed to delete documents`, response.status),
          response.status
        );
      }

      return Result.ok(undefined);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to delete documents: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Embedding 기반 쿼리
   */
  async query(
    collectionName: string,
    queryEmbeddings: number[][],
    options: QueryOptions = {}
  ): Promise<Result<ChromaQueryResult, APIError>> {
    try {
      const {
        nResults = 10,
        where,
        whereDocument,
        includeMetadata = true,
        includeDocuments = true,
        includeDistances = true,
      } = options;

      const body: Record<string, unknown> = {
        query_embeddings: queryEmbeddings,
        n_results: nResults,
        include: [],
      };

      if (includeMetadata) {
        (body.include as string[]).push('metadatas');
      }
      if (includeDocuments) {
        (body.include as string[]).push('documents');
      }
      if (includeDistances) {
        (body.include as string[]).push('distances');
      }

      if (where) {
        body.where = where;
      }
      if (whereDocument) {
        body.where_document = whereDocument;
      }

      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(collectionName)}/query`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return Result.err(
          new APIError(
            `Failed to query collection: ${JSON.stringify(errorData)}`,
            response.status,
            errorData
          ),
          response.status
        );
      }

      const data = await response.json();
      return Result.ok(data as ChromaQueryResult);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to query collection: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Collection의 모든 문서 조회
   */
  async getDocuments(
    collectionName: string,
    limit?: number,
    offset?: number
  ): Promise<Result<ChromaQueryResult, APIError>> {
    try {
      const params = new URLSearchParams();
      if (limit !== undefined) {
        params.set('limit', limit.toString());
      }
      if (offset !== undefined) {
        params.set('offset', offset.toString());
      }

      const url = `${this.baseUrl}/api/v1/collections/${encodeURIComponent(collectionName)}/get${
        params.toString() ? '?' + params.toString() : ''
      }`;

      const response = await this.fetchWithRetry(url, {
        method: 'GET',
      });

      if (!response.ok) {
        return Result.err(
          new APIError(`Failed to get documents`, response.status),
          response.status
        );
      }

      const data = await response.json();
      return Result.ok(data as ChromaQueryResult);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to get documents: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Collection 카운트 조회
   */
  async countDocuments(collectionName: string): Promise<Result<number, APIError>> {
    try {
      const response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/collections/${encodeURIComponent(collectionName)}/count`,
        {
          method: 'GET',
        }
      );

      if (!response.ok) {
        return Result.err(
          new APIError(`Failed to count documents`, response.status),
          response.status
        );
      }

      const count = await response.json();
      return Result.ok(typeof count === 'number' ? count : 0);
    } catch (error) {
      return Result.err(
        new APIError(
          `Failed to count documents: ${error instanceof Error ? error.message : 'Unknown error'}`,
          0
        ),
        0
      );
    }
  }

  /**
   * Retry 로직이 포함된 fetch
   */
  private async fetchWithRetry(
    url: string,
    options: RequestInit,
    retryCount = 0
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // 5xx 에러이고 재시도 가능한 경우
      if (response.status >= 500 && retryCount < this.maxRetries) {
        await this.delay(this.retryDelayMs * Math.pow(2, retryCount));
        return this.fetchWithRetry(url, options, retryCount + 1);
      }

      return response;
    } catch (error) {
      clearTimeout(timeoutId);

      // 네트워크 에러이고 재시도 가능한 경우
      if (retryCount < this.maxRetries) {
        await this.delay(this.retryDelayMs * Math.pow(2, retryCount));
        return this.fetchWithRetry(url, options, retryCount + 1);
      }

      throw error;
    }
  }

  /**
   * Delay 헬퍼
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * 싱글톤 ChromaDB 클라이언트 인스턴스
 */
let chromaClientInstance: ChromaClient | null = null;

/**
 * ChromaDB 클라이언트 인스턴스 가져오기
 */
export function getChromaClient(config?: ChromaClientConfig): ChromaClient {
  if (!chromaClientInstance) {
    chromaClientInstance = new ChromaClient(config);
  }
  return chromaClientInstance;
}

/**
 * ChromaDB 클라이언트 인스턴스 초기화
 */
export function resetChromaClient(): void {
  chromaClientInstance = null;
}
