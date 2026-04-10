/**
import { Filter, Import, Search } from 'lucide-react';

 * UnifiedRegistry - 통합 자산 레지스트리
 *
 * 추출된 모든 자산(컴포넌트, 스킬, 패턴, 애니메이션)을
 * 통합 관리하고 검색, 필터링, 피드백 기능을 제공합니다.
 */

import type {
  ExtractedAsset,
  AssetType,
  AssetCategory,
  UnifiedRegistryEntry,
  AssetVersion,
  UsageStats,
  SearchFilter,
  LearningFeedback,
  SourceSiteInfo,
} from '../types/unified-asset';

// ============================================================================
// Types
// ============================================================================

export interface RegistryStatistics {
  totalAssets: number;
  byType: Record<AssetType, number>;
  byCategory: Partial<Record<AssetCategory, number>>;
  byPlatform: Record<string, number>;
  byDomain: Record<string, number>;
  averageQuality: number;
  averageConfidence: number;
  totalUsages: number;
  recentlyAdded: number;
  recentlyUsed: number;
}

export interface RecommendationContext {
  currentCategory?: AssetCategory;
  currentTags?: string[];
  projectType?: string;
  recentlyUsed?: string[];
  limit?: number;
}

export interface SimilarityResult {
  asset: ExtractedAsset;
  score: number;
  matchType: 'exact' | 'structural' | 'semantic' | 'tag';
}

// ============================================================================
// UnifiedRegistry Class
// ============================================================================

export class UnifiedRegistry {
  private entries: Map<string, UnifiedRegistryEntry> = new Map();

  // 다중 인덱스
  private indexByType: Map<AssetType, Set<string>> = new Map();
  private indexByCategory: Map<AssetCategory, Set<string>> = new Map();
  private indexByTag: Map<string, Set<string>> = new Map();
  private indexByDomain: Map<string, Set<string>> = new Map();
  private indexByPlatform: Map<string, Set<string>> = new Map();
  private indexByPattern: Map<string, Set<string>> = new Map();

  constructor() {
    // 타입 인덱스 초기화
    const types: AssetType[] = ['component', 'skill', 'pattern', 'animation'];
    types.forEach(type => this.indexByType.set(type, new Set()));
  }

  // ============================================================================
  // CRUD Operations
  // ============================================================================

  /**
   * 자산 등록
   */
  register(asset: ExtractedAsset): UnifiedRegistryEntry {
    const existing = this.entries.get(asset.id);

    if (existing) {
      // 버전 업데이트
      return this.updateEntry(existing, asset);
    }

    // 새 엔트리 생성
    const entry: UnifiedRegistryEntry = {
      asset,
      versions: [{
        version: 1,
        timestamp: Date.now(),
        changes: ['Initial registration'],
        snapshot: { ...asset },
      }],
      usage: {
        totalUsages: 0,
        usageByProject: {},
        ratingCount: 0,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.entries.set(asset.id, entry);
    this.addToIndices(asset);

    return entry;
  }

  /**
   * 다수의 자산 일괄 등록
   */
  registerBatch(assets: ExtractedAsset[]): UnifiedRegistryEntry[] {
    return assets.map(asset => this.register(asset));
  }

  /**
   * 자산 조회
   */
  get(id: string): UnifiedRegistryEntry | undefined {
    return this.entries.get(id);
  }

  /**
   * 자산 삭제
   */
  delete(id: string): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;

    this.removeFromIndices(entry.asset);
    this.entries.delete(id);
    return true;
  }

  /**
   * 전체 자산 목록
   */
  getAll(): UnifiedRegistryEntry[] {
    return Array.from(this.entries.values());
  }

  /**
   * 엔트리 업데이트
   */
  private updateEntry(existing: UnifiedRegistryEntry, newAsset: ExtractedAsset): UnifiedRegistryEntry {
    const changes = this.detectChanges(existing.asset, newAsset);

    if (changes.length > 0) {
      const newVersion: AssetVersion = {
        version: existing.versions.length + 1,
        timestamp: Date.now(),
        changes,
        snapshot: { ...newAsset },
      };

      existing.versions.push(newVersion);
      existing.asset = newAsset;
      existing.updatedAt = Date.now();

      // 인덱스 업데이트
      this.removeFromIndices(existing.asset);
      this.addToIndices(newAsset);
    }

    return existing;
  }

  private detectChanges(oldAsset: ExtractedAsset, newAsset: ExtractedAsset): string[] {
    const changes: string[] = [];

    if (oldAsset.source.html !== newAsset.source.html) changes.push('HTML updated');
    if (oldAsset.source.css !== newAsset.source.css) changes.push('CSS updated');
    if (oldAsset.category !== newAsset.category) changes.push(`Category changed: ${oldAsset.category} -> ${newAsset.category}`);
    if (oldAsset.metadata.complexity !== newAsset.metadata.complexity) changes.push('Complexity updated');

    return changes;
  }

  // ============================================================================
  // Indexing
  // ============================================================================

  private addToIndices(asset: ExtractedAsset): void {
    // 타입 인덱스
    this.getOrCreateSet(this.indexByType, asset.type).add(asset.id);

    // 카테고리 인덱스
    this.getOrCreateSet(this.indexByCategory, asset.category).add(asset.id);

    // 태그 인덱스
    for (const tag of asset.metadata.tags) {
      this.getOrCreateSet(this.indexByTag, tag.toLowerCase()).add(asset.id);
    }

    // 도메인 인덱스
    if (asset.learning.sourceInfo.domain) {
      this.getOrCreateSet(this.indexByDomain, asset.learning.sourceInfo.domain).add(asset.id);
    }

    // 플랫폼 인덱스
    if (asset.learning.sourceInfo.platform) {
      this.getOrCreateSet(this.indexByPlatform, asset.learning.sourceInfo.platform).add(asset.id);
    }

    // 패턴 시그니처 인덱스
    if (asset.learning.patternSignature) {
      this.getOrCreateSet(this.indexByPattern, asset.learning.patternSignature).add(asset.id);
    }
  }

  private removeFromIndices(asset: ExtractedAsset): void {
    this.indexByType.get(asset.type)?.delete(asset.id);
    this.indexByCategory.get(asset.category)?.delete(asset.id);

    for (const tag of asset.metadata.tags) {
      this.indexByTag.get(tag.toLowerCase())?.delete(asset.id);
    }

    if (asset.learning.sourceInfo.domain) {
      this.indexByDomain.get(asset.learning.sourceInfo.domain)?.delete(asset.id);
    }

    if (asset.learning.sourceInfo.platform) {
      this.indexByPlatform.get(asset.learning.sourceInfo.platform)?.delete(asset.id);
    }

    if (asset.learning.patternSignature) {
      this.indexByPattern.get(asset.learning.patternSignature)?.delete(asset.id);
    }
  }

  private getOrCreateSet<K>(map: Map<K, Set<string>>, key: K): Set<string> {
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    return set;
  }

  // ============================================================================
  // Search & Filter
  // ============================================================================

  /**
   * 검색
   */
  search(filter: SearchFilter): UnifiedRegistryEntry[] {
    let results: Set<string> | null = null;

    // 타입 필터
    if (filter.types && filter.types.length > 0) {
      const typeResults = new Set<string>();
      for (const type of filter.types) {
        const ids = this.indexByType.get(type);
        if (ids) ids.forEach(id => typeResults.add(id));
      }
      results = this.intersect(results, typeResults);
    }

    // 카테고리 필터
    if (filter.categories && filter.categories.length > 0) {
      const categoryResults = new Set<string>();
      for (const category of filter.categories) {
        const ids = this.indexByCategory.get(category);
        if (ids) ids.forEach(id => categoryResults.add(id));
      }
      results = this.intersect(results, categoryResults);
    }

    // 태그 필터
    if (filter.tags && filter.tags.length > 0) {
      const tagResults = new Set<string>();
      for (const tag of filter.tags) {
        const ids = this.indexByTag.get(tag.toLowerCase());
        if (ids) ids.forEach(id => tagResults.add(id));
      }
      results = this.intersect(results, tagResults);
    }

    // 도메인 필터
    if (filter.domains && filter.domains.length > 0) {
      const domainResults = new Set<string>();
      for (const domain of filter.domains) {
        const ids = this.indexByDomain.get(domain);
        if (ids) ids.forEach(id => domainResults.add(id));
      }
      results = this.intersect(results, domainResults);
    }

    // 플랫폼 필터
    if (filter.platforms && filter.platforms.length > 0) {
      const platformResults = new Set<string>();
      for (const platform of filter.platforms) {
        if (platform) {
          const ids = this.indexByPlatform.get(platform);
          if (ids) ids.forEach(id => platformResults.add(id));
        }
      }
      results = this.intersect(results, platformResults);
    }

    // 결과가 없으면 전체에서 시작
    if (results === null) {
      results = new Set(this.entries.keys());
    }

    // 엔트리 변환 및 추가 필터링
    let entries = Array.from(results)
      .map(id => this.entries.get(id)!)
      .filter(entry => entry !== undefined);

    // 텍스트 검색
    if (filter.query) {
      const query = filter.query.toLowerCase();
      entries = entries.filter(entry =>
        entry.asset.name.toLowerCase().includes(query) ||
        entry.asset.description.toLowerCase().includes(query) ||
        entry.asset.metadata.tags.some(t => t.toLowerCase().includes(query))
      );
    }

    // 품질 필터
    if (filter.minQuality !== undefined) {
      entries = entries.filter(entry =>
        entry.asset.learning.qualityScore.overall >= filter.minQuality!
      );
    }

    // 신뢰도 필터
    if (filter.minConfidence !== undefined) {
      entries = entries.filter(entry =>
        entry.asset.learning.confidence >= filter.minConfidence!
      );
    }

    // 날짜 범위 필터
    if (filter.dateRange) {
      entries = entries.filter(entry =>
        entry.createdAt >= filter.dateRange!.from &&
        entry.createdAt <= filter.dateRange!.to
      );
    }

    // 변형 필터
    if (filter.hasVariants !== undefined) {
      entries = entries.filter(entry =>
        filter.hasVariants
          ? (entry.asset.metadata.variants?.length || 0) > 0
          : (entry.asset.metadata.variants?.length || 0) === 0
      );
    }

    // 반복 패턴 필터
    if (filter.isRepeating !== undefined) {
      entries = entries.filter(entry =>
        entry.asset.learning.isRepeating === filter.isRepeating
      );
    }

    // 정렬
    entries = this.sortEntries(entries, filter.sortBy, filter.sortOrder);

    // 페이지네이션
    if (filter.offset) {
      entries = entries.slice(filter.offset);
    }
    if (filter.limit) {
      entries = entries.slice(0, filter.limit);
    }

    return entries;
  }

  private intersect(a: Set<string> | null, b: Set<string>): Set<string> {
    if (a === null) return b;
    return new Set([...a].filter(x => b.has(x)));
  }

  private sortEntries(
    entries: UnifiedRegistryEntry[],
    sortBy?: SearchFilter['sortBy'],
    sortOrder?: SearchFilter['sortOrder']
  ): UnifiedRegistryEntry[] {
    const order = sortOrder === 'asc' ? 1 : -1;

    switch (sortBy) {
      case 'quality':
        return entries.sort((a, b) =>
          order * (a.asset.learning.qualityScore.overall - b.asset.learning.qualityScore.overall)
        );
      case 'confidence':
        return entries.sort((a, b) =>
          order * (a.asset.learning.confidence - b.asset.learning.confidence)
        );
      case 'usage':
        return entries.sort((a, b) =>
          order * (a.usage.totalUsages - b.usage.totalUsages)
        );
      case 'date':
        return entries.sort((a, b) => order * (a.createdAt - b.createdAt));
      case 'name':
        return entries.sort((a, b) => order * a.asset.name.localeCompare(b.asset.name));
      default:
        return entries.sort((a, b) => -1 * (a.createdAt - b.createdAt)); // 최신순
    }
  }

  // ============================================================================
  // Similarity Search
  // ============================================================================

  /**
   * 유사 자산 찾기
   */
  findSimilar(asset: ExtractedAsset, threshold: number = 0.5): SimilarityResult[] {
    const results: SimilarityResult[] = [];

    for (const entry of this.entries.values()) {
      if (entry.asset.id === asset.id) continue;

      const score = this.calculateSimilarity(asset, entry.asset);
      if (score >= threshold) {
        results.push({
          asset: entry.asset,
          score,
          matchType: this.getMatchType(asset, entry.asset, score),
        });
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }

  private calculateSimilarity(a: ExtractedAsset, b: ExtractedAsset): number {
    let score = 0;
    let weights = 0;

    // 구조 해시 일치 (가장 높은 가중치)
    if (a.source.structureHash && a.source.structureHash === b.source.structureHash) {
      score += 0.5;
    }
    weights += 0.5;

    // 패턴 시그니처 일치
    if (a.learning.patternSignature === b.learning.patternSignature) {
      score += 0.2;
    }
    weights += 0.2;

    // 카테고리 일치
    if (a.category === b.category) {
      score += 0.1;
    }
    weights += 0.1;

    // 태그 유사도
    const tagSimilarity = this.calculateTagSimilarity(a.metadata.tags, b.metadata.tags);
    score += tagSimilarity * 0.15;
    weights += 0.15;

    // 복잡도 유사성
    const complexityDiff = Math.abs(a.metadata.complexity - b.metadata.complexity);
    const complexitySimilarity = Math.max(0, 1 - complexityDiff / 10);
    score += complexitySimilarity * 0.05;
    weights += 0.05;

    return score / weights;
  }

  private calculateTagSimilarity(tagsA: string[], tagsB: string[]): number {
    if (tagsA.length === 0 && tagsB.length === 0) return 1;
    if (tagsA.length === 0 || tagsB.length === 0) return 0;

    const setA = new Set(tagsA.map(t => t.toLowerCase()));
    const setB = new Set(tagsB.map(t => t.toLowerCase()));
    const intersection = [...setA].filter(x => setB.has(x));
    const union = new Set([...setA, ...setB]);

    return intersection.length / union.size; // Jaccard similarity
  }

  private getMatchType(
    a: ExtractedAsset,
    b: ExtractedAsset,
    score: number
  ): SimilarityResult['matchType'] {
    if (a.source.structureHash === b.source.structureHash) return 'exact';
    if (a.learning.patternSignature === b.learning.patternSignature) return 'structural';
    if (a.category === b.category) return 'semantic';
    return 'tag';
  }

  // ============================================================================
  // Feedback & Usage
  // ============================================================================

  /**
   * 피드백 기록
   */
  recordFeedback(assetId: string, feedback: Partial<LearningFeedback>): boolean {
    const entry = this.entries.get(assetId);
    if (!entry) return false;

    const existing = entry.asset.learning.feedback || {
      usageCount: 0,
      corrections: [],
      notes: [],
    };

    // 평가 업데이트
    if (feedback.userRating !== undefined) {
      const oldRating = entry.usage.averageRating || 0;
      const oldCount = entry.usage.ratingCount;
      entry.usage.averageRating = (oldRating * oldCount + feedback.userRating) / (oldCount + 1);
      entry.usage.ratingCount++;
      existing.userRating = feedback.userRating;
    }

    // 카테고리 수정 기록
    if (feedback.corrections && feedback.corrections.length > 0) {
      existing.corrections = [...(existing.corrections || []), ...feedback.corrections];

      // 카테고리 인덱스 업데이트
      const lastCorrection = feedback.corrections[feedback.corrections.length - 1];
      if (lastCorrection) {
        this.indexByCategory.get(entry.asset.category)?.delete(assetId);
        entry.asset.category = lastCorrection.correctedCategory;
        this.getOrCreateSet(this.indexByCategory, entry.asset.category).add(assetId);
      }
    }

    // 메모 추가
    if (feedback.notes && feedback.notes.length > 0) {
      existing.notes = [...(existing.notes || []), ...feedback.notes];
    }

    entry.asset.learning.feedback = existing;
    entry.updatedAt = Date.now();

    return true;
  }

  /**
   * 사용 기록
   */
  recordUsage(assetId: string, projectId: string): boolean {
    const entry = this.entries.get(assetId);
    if (!entry) return false;

    entry.usage.totalUsages++;
    entry.usage.lastUsed = Date.now();
    entry.usage.usageByProject[projectId] = (entry.usage.usageByProject[projectId] || 0) + 1;

    if (entry.asset.learning.feedback) {
      entry.asset.learning.feedback.usageCount++;
      entry.asset.learning.feedback.lastUsed = Date.now();
    }

    return true;
  }

  // ============================================================================
  // Recommendations
  // ============================================================================

  /**
   * AI 추천
   */
  getRecommendations(context: RecommendationContext): ExtractedAsset[] {
    const limit = context.limit || 10;
    let candidates = this.getAll();

    // 카테고리 기반 추천
    if (context.currentCategory) {
      const similarCategories = this.getSimilarCategories(context.currentCategory);
      candidates = candidates.filter(entry =>
        similarCategories.includes(entry.asset.category)
      );
    }

    // 태그 기반 추천
    if (context.currentTags && context.currentTags.length > 0) {
      candidates = candidates.filter(entry =>
        entry.asset.metadata.tags.some(tag =>
          context.currentTags!.some(ct => ct.toLowerCase() === tag.toLowerCase())
        )
      );
    }

    // 최근 사용된 자산 제외
    if (context.recentlyUsed && context.recentlyUsed.length > 0) {
      const recentSet = new Set(context.recentlyUsed);
      candidates = candidates.filter(entry => !recentSet.has(entry.asset.id));
    }

    // 점수 계산 및 정렬
    const scored = candidates.map(entry => ({
      entry,
      score: this.calculateRecommendationScore(entry, context),
    }));

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.entry.asset);
  }

  private getSimilarCategories(category: AssetCategory): AssetCategory[] {
    const categoryGroups: Record<string, AssetCategory[]> = {
      layout: ['hero', 'navigation', 'footer', 'features', 'cta', 'layout', 'section'],
      form: ['form', 'input', 'button', 'dropdown'],
      display: ['card', 'list', 'gallery', 'testimonials', 'pricing'],
      feedback: ['modal', 'tooltip', 'alert', 'badge', 'progress'],
      style: ['color-palette', 'typography', 'spacing', 'shadow', 'border', 'gradient'],
      animation: ['transition', 'keyframes', 'hover-effect', 'scroll-animation', 'entrance', 'exit'],
    };

    for (const group of Object.values(categoryGroups)) {
      if (group.includes(category)) return group;
    }

    return [category];
  }

  private safePlatform(platform: string | undefined): string {
    return platform || 'unknown';
  }

  private calculateRecommendationScore(
    entry: UnifiedRegistryEntry,
    context: RecommendationContext
  ): number {
    let score = 0;

    // 품질 점수
    score += entry.asset.learning.qualityScore.overall / 100 * 0.3;

    // 사용 빈도
    score += Math.min(entry.usage.totalUsages / 100, 1) * 0.2;

    // 평가 점수
    if (entry.usage.averageRating) {
      score += entry.usage.averageRating / 5 * 0.2;
    }

    // 신뢰도
    score += entry.asset.learning.confidence * 0.15;

    // 최신성
    const ageInDays = (Date.now() - entry.createdAt) / (1000 * 60 * 60 * 24);
    score += Math.max(0, 1 - ageInDays / 365) * 0.15;

    return score;
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  /**
   * 통계
   */
  getStatistics(): RegistryStatistics {
    const byType: Record<AssetType, number> = {
      component: 0,
      skill: 0,
      pattern: 0,
      animation: 0,
    };
    const byCategory: Partial<Record<AssetCategory, number>> = {};
    const byPlatform: Record<string, number> = {};
    const byDomain: Record<string, number> = {};

    let totalQuality = 0;
    let totalConfidence = 0;
    let totalUsages = 0;
    let recentlyAdded = 0;
    let recentlyUsed = 0;

    const now = Date.now();
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;

    for (const entry of this.entries.values()) {
      const asset = entry.asset;

      // 타입별
      byType[asset.type]++;

      // 카테고리별
      byCategory[asset.category] = (byCategory[asset.category] || 0) + 1;

      // 플랫폼별
      const platform = this.safePlatform(asset.learning.sourceInfo.platform);
      byPlatform[platform] = (byPlatform[platform] || 0) + 1;

      // 도메인별
      if (asset.learning.sourceInfo.domain) {
        byDomain[asset.learning.sourceInfo.domain] =
          (byDomain[asset.learning.sourceInfo.domain] || 0) + 1;
      }

      totalQuality += asset.learning.qualityScore.overall;
      totalConfidence += asset.learning.confidence;
      totalUsages += entry.usage.totalUsages;

      if (entry.createdAt >= oneWeekAgo) recentlyAdded++;
      if (entry.usage.lastUsed && entry.usage.lastUsed >= oneWeekAgo) recentlyUsed++;
    }

    const count = this.entries.size;

    return {
      totalAssets: count,
      byType,
      byCategory,
      byPlatform,
      byDomain,
      averageQuality: count > 0 ? totalQuality / count : 0,
      averageConfidence: count > 0 ? totalConfidence / count : 0,
      totalUsages,
      recentlyAdded,
      recentlyUsed,
    };
  }

  // ============================================================================
  // Export / Import
  // ============================================================================

  /**
   * JSON 내보내기
   */
  export(): string {
    const data = {
      version: '1.0.0',
      exportedAt: Date.now(),
      entries: Array.from(this.entries.entries()),
    };
    return JSON.stringify(data, null, 2);
  }

  /**
   * JSON 가져오기
   */
  import(json: string): number {
    const data = JSON.parse(json);
    let imported = 0;

    for (const [id, entry] of data.entries) {
      if (!this.entries.has(id)) {
        this.entries.set(id, entry);
        this.addToIndices(entry.asset);
        imported++;
      }
    }

    return imported;
  }

  /**
   * 레지스트리 초기화
   */
  clear(): void {
    this.entries.clear();
    this.indexByType.forEach(set => set.clear());
    this.indexByCategory.clear();
    this.indexByTag.clear();
    this.indexByDomain.clear();
    this.indexByPlatform.clear();
    this.indexByPattern.clear();
  }

  /**
   * 자산 개수
   */
  get size(): number {
    return this.entries.size;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let registryInstance: UnifiedRegistry | null = null;

export function getUnifiedRegistry(): UnifiedRegistry {
  if (!registryInstance) {
    registryInstance = new UnifiedRegistry();
  }
  return registryInstance;
}

export function resetUnifiedRegistry(): void {
  registryInstance = null;
}

export default UnifiedRegistry;
