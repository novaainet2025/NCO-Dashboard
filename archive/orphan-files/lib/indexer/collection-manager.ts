/**
 * Collection Manager
 *
 * 프로젝트별 Collection 관리
 * - Collection 생성/삭제
 * - Naming Convention
 * - Metadata Schema
 * - Garbage Collection
 */

import { Result, APIError } from '../types/result';
import { ChromaClient, ChromaCollection, getChromaClient } from './chroma-client';

/**
 * Collection Metadata Schema
 */
export interface CollectionMetadata {
  projectPath: string;
  projectName: string;
  createdAt: string;
  lastUpdatedAt: string;
  version: string;
  fileCount?: number;
  totalSize?: number;
  language?: string;
  tags?: string[];
}

/**
 * Collection 정보
 */
export interface ManagedCollection {
  id: string;
  name: string;
  metadata: CollectionMetadata;
}

/**
 * Collection 생성 옵션
 */
export interface CreateCollectionOptions {
  projectPath: string;
  projectName?: string;
  language?: string;
  tags?: string[];
}

/**
 * Garbage Collection 옵션
 */
export interface GarbageCollectionOptions {
  maxAgeMs?: number; // 최대 보관 기간 (밀리초)
  maxCollections?: number; // 최대 컬렉션 개수
  minAccessCount?: number; // 최소 접근 횟수
}

/**
 * Collection Manager 클래스
 */
export class CollectionManager {
  private readonly client: ChromaClient;
  private readonly collectionPrefix: string;
  private readonly version: string;

  constructor(client?: ChromaClient, collectionPrefix = 'nco_project', version = '1.0.0') {
    this.client = client || getChromaClient();
    this.collectionPrefix = collectionPrefix;
    this.version = version;
  }

  /**
   * Collection 이름 생성 (Naming Convention)
   * Format: {prefix}_{sanitized_project_name}_{timestamp}
   */
  private generateCollectionName(projectPath: string, projectName?: string): string {
    const name = projectName || this.extractProjectName(projectPath);
    const sanitized = this.sanitizeName(name);
    const timestamp = Date.now();
    return `${this.collectionPrefix}_${sanitized}_${timestamp}`;
  }

  /**
   * 프로젝트 경로에서 프로젝트 이름 추출
   */
  private extractProjectName(projectPath: string): string {
    const parts = projectPath.replace(/\\/g, '/').split('/');
    return parts[parts.length - 1] || 'unnamed';
  }

  /**
   * 이름 sanitize (특수문자 제거, 소문자 변환)
   */
  private sanitizeName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .substring(0, 50);
  }

  /**
   * Collection 생성
   */
  async createCollection(
    options: CreateCollectionOptions
  ): Promise<Result<ManagedCollection, APIError>> {
    const { projectPath, projectName, language, tags } = options;

    const collectionName = this.generateCollectionName(projectPath, projectName);

    const metadata: CollectionMetadata = {
      projectPath,
      projectName: projectName || this.extractProjectName(projectPath),
      createdAt: new Date().toISOString(),
      lastUpdatedAt: new Date().toISOString(),
      version: this.version,
      fileCount: 0,
      totalSize: 0,
      language,
      tags,
    };

    const result = await this.client.createCollection(
      collectionName,
      metadata as unknown as Record<string, unknown>
    );

    if (!result.success) {
      return {
        success: false,
        error: result.error,
        statusCode: result.statusCode,
      };
    }

    return Result.ok({
      id: result.data.id,
      name: result.data.name,
      metadata: result.data.metadata as unknown as CollectionMetadata,
    });
  }

  /**
   * 프로젝트에 해당하는 모든 Collection 조회
   */
  async getCollectionsByProject(
    projectPath: string
  ): Promise<Result<ManagedCollection[], APIError>> {
    const listResult = await this.client.listCollections();

    if (!listResult.success) {
      return {
        success: false,
        error: listResult.error,
        statusCode: listResult.statusCode,
      };
    }

    const collections = listResult.data
      .filter((col) => {
        const metadata = col.metadata as unknown as CollectionMetadata;
        return col.name.startsWith(this.collectionPrefix) && metadata.projectPath === projectPath;
      })
      .map((col) => ({
        id: col.id,
        name: col.name,
        metadata: col.metadata as unknown as CollectionMetadata,
      }))
      .sort((a, b) => {
        // 최신 Collection이 먼저 오도록 정렬
        return (
          new Date(b.metadata.lastUpdatedAt).getTime() -
          new Date(a.metadata.lastUpdatedAt).getTime()
        );
      });

    return Result.ok(collections);
  }

  /**
   * 프로젝트의 활성 Collection 조회 (가장 최근 것)
   */
  async getActiveCollection(
    projectPath: string
  ): Promise<Result<ManagedCollection | null, APIError>> {
    const result = await this.getCollectionsByProject(projectPath);

    if (!result.success) {
      return {
        success: false,
        error: result.error,
        statusCode: result.statusCode,
      };
    }

    if (result.data.length === 0) {
      return Result.ok(null);
    }

    return Result.ok(result.data[0]);
  }

  /**
   * Collection 조회 (이름으로)
   */
  async getCollection(name: string): Promise<Result<ManagedCollection, APIError>> {
    const result = await this.client.getCollection(name);

    if (!result.success) {
      return {
        success: false,
        error: result.error,
        statusCode: result.statusCode,
      };
    }

    return Result.ok({
      id: result.data.id,
      name: result.data.name,
      metadata: result.data.metadata as unknown as CollectionMetadata,
    });
  }

  /**
   * Collection 메타데이터 업데이트
   */
  async updateCollectionMetadata(
    name: string,
    updates: Partial<CollectionMetadata>
  ): Promise<Result<void, APIError>> {
    const getResult = await this.client.getCollection(name);

    if (!getResult.success) {
      return {
        success: false,
        error: getResult.error,
        statusCode: getResult.statusCode,
      };
    }

    const currentMetadata = getResult.data.metadata as unknown as CollectionMetadata;
    const newMetadata: CollectionMetadata = {
      ...currentMetadata,
      ...updates,
      lastUpdatedAt: new Date().toISOString(),
    };

    // ChromaDB는 collection metadata 업데이트를 직접 지원하지 않으므로
    // 필요시 재생성하거나 document level에서 관리해야 함
    // 여기서는 로직만 정의

    return Result.ok(undefined);
  }

  /**
   * Collection 삭제
   */
  async deleteCollection(name: string): Promise<Result<void, APIError>> {
    return await this.client.deleteCollection(name);
  }

  /**
   * 프로젝트의 모든 Collection 삭제
   */
  async deleteProjectCollections(projectPath: string): Promise<Result<number, APIError>> {
    const collectionsResult = await this.getCollectionsByProject(projectPath);

    if (!collectionsResult.success) {
      return {
        success: false,
        error: collectionsResult.error,
        statusCode: collectionsResult.statusCode,
      };
    }

    let deletedCount = 0;

    for (const collection of collectionsResult.data) {
      const deleteResult = await this.deleteCollection(collection.name);
      if (deleteResult.success) {
        deletedCount++;
      }
    }

    return Result.ok(deletedCount);
  }

  /**
   * Garbage Collection 실행
   * 오래된 Collection 또는 사용하지 않는 Collection 삭제
   */
  async runGarbageCollection(
    options: GarbageCollectionOptions = {}
  ): Promise<Result<number, APIError>> {
    const {
      maxAgeMs = 30 * 24 * 60 * 60 * 1000, // 기본 30일
      maxCollections = 100,
      minAccessCount = 0,
    } = options;

    const listResult = await this.client.listCollections();

    if (!listResult.success) {
      return {
        success: false,
        error: listResult.error,
        statusCode: listResult.statusCode,
      };
    }

    const now = Date.now();
    const managedCollections = listResult.data
      .filter((col) => col.name.startsWith(this.collectionPrefix))
      .map((col) => ({
        name: col.name,
        metadata: col.metadata as unknown as CollectionMetadata,
        age: now - new Date((col.metadata as any).lastUpdatedAt as string).getTime(),
      }));

    // 삭제 대상 선정
    const toDelete: string[] = [];

    // 1. 최대 보관 기간 초과
    for (const col of managedCollections) {
      if (col.age > maxAgeMs) {
        toDelete.push(col.name);
      }
    }

    // 2. 최대 개수 초과 (오래된 순서로 삭제)
    if (managedCollections.length > maxCollections) {
      const sorted = [...managedCollections].sort((a, b) => b.age - a.age);
      const excess = sorted.slice(maxCollections);
      for (const col of excess) {
        if (!toDelete.includes(col.name)) {
          toDelete.push(col.name);
        }
      }
    }

    // 삭제 실행
    let deletedCount = 0;
    for (const name of toDelete) {
      const deleteResult = await this.deleteCollection(name);
      if (deleteResult.success) {
        deletedCount++;
      }
    }

    return Result.ok(deletedCount);
  }

  /**
   * 모든 관리되는 Collection 목록 조회
   */
  async listManagedCollections(): Promise<Result<ManagedCollection[], APIError>> {
    const listResult = await this.client.listCollections();

    if (!listResult.success) {
      return {
        success: false,
        error: listResult.error,
        statusCode: listResult.statusCode,
      };
    }

    const collections = listResult.data
      .filter((col) => col.name.startsWith(this.collectionPrefix))
      .map((col) => ({
        id: col.id,
        name: col.name,
        metadata: col.metadata as unknown as CollectionMetadata,
      }))
      .sort((a, b) => {
        return (
          new Date(b.metadata.lastUpdatedAt).getTime() -
          new Date(a.metadata.lastUpdatedAt).getTime()
        );
      });

    return Result.ok(collections);
  }

  /**
   * Collection 통계 조회
   */
  async getCollectionStats(name: string): Promise<Result<CollectionStats, APIError>> {
    const countResult = await this.client.countDocuments(name);

    if (!countResult.success) {
      return {
        success: false,
        error: countResult.error,
        statusCode: countResult.statusCode,
      };
    }

    const collectionResult = await this.getCollection(name);

    if (!collectionResult.success) {
      return {
        success: false,
        error: collectionResult.error,
        statusCode: collectionResult.statusCode,
      };
    }

    const stats: CollectionStats = {
      name,
      documentCount: countResult.data,
      metadata: collectionResult.data.metadata,
      createdAt: collectionResult.data.metadata.createdAt,
      lastUpdatedAt: collectionResult.data.metadata.lastUpdatedAt,
    };

    return Result.ok(stats);
  }

  /**
   * Collection이 존재하는지 확인
   */
  async collectionExists(name: string): Promise<boolean> {
    const result = await this.client.getCollection(name);
    return result.success;
  }

  /**
   * 프로젝트에 대한 Collection이 존재하는지 확인
   */
  async projectHasCollection(projectPath: string): Promise<boolean> {
    const result = await this.getActiveCollection(projectPath);
    return result.success && result.data !== null;
  }
}

/**
 * Collection 통계
 */
export interface CollectionStats {
  name: string;
  documentCount: number;
  metadata: CollectionMetadata;
  createdAt: string;
  lastUpdatedAt: string;
}

/**
 * 싱글톤 CollectionManager 인스턴스
 */
let collectionManagerInstance: CollectionManager | null = null;

/**
 * CollectionManager 인스턴스 가져오기
 */
export function getCollectionManager(client?: ChromaClient): CollectionManager {
  if (!collectionManagerInstance) {
    collectionManagerInstance = new CollectionManager(client);
  }
  return collectionManagerInstance;
}

/**
 * CollectionManager 인스턴스 초기화
 */
export function resetCollectionManager(): void {
  collectionManagerInstance = null;
}
