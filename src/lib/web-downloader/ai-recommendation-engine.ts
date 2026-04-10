/**
 * AI Recommendation Engine - AI 추천 시스템 고도화
 *
 * NCO AI 토론 결과 (4표로 선정):
 * 1. 현재 작업 컨텍스트 기반 추천
 * 2. 사용 빈도 기반 정렬 (시간 가중치 적용)
 * 3. 유사 자산 그룹핑
 */

import type {
  ExtractedAsset,
  AssetCategory,
  CategoryGroup,
  UnifiedRegistryEntry,
  SearchFilter,
} from './types/unified-asset';
import { getUnifiedSystem } from './unified-system';

import { systemLogger } from '../logger';
// ============================================================================
// Types
// ============================================================================

/**
 * 추천 요청 컨텍스트
 */
export interface RecommendationRequest {
  // 현재 작업 컨텍스트
  currentFile?: string;           // 현재 편집 중인 파일
  currentContent?: string;        // 현재 작업 중인 코드/텍스트
  currentCategory?: AssetCategory;
  currentTags?: string[];

  // 세션 컨텍스트
  sessionAssets?: string[];       // 이번 세션에서 본 자산 ID들
  recentlyUsed?: string[];        // 최근 사용한 자산 ID들

  // 프로젝트 컨텍스트
  projectType?: 'landing' | 'dashboard' | 'ecommerce' | 'blog' | 'portfolio' | 'saas';
  projectId?: string;

  // 추천 옵션
  limit?: number;
  includeGroups?: boolean;        // 유사 자산 그룹 포함
  diversify?: boolean;            // 다양한 카테고리 추천
}

/**
 * 추천 결과
 */
export interface RecommendationResult {
  recommendations: RecommendedAsset[];
  groups: AssetGroup[];
  context: {
    detectedIntent: string[];
    matchedKeywords: string[];
    totalCandidates: number;
  };
}

/**
 * 추천된 자산
 */
export interface RecommendedAsset {
  asset: ExtractedAsset;
  score: number;
  reasons: RecommendationReason[];
  groupId?: string;
}

/**
 * 추천 이유
 */
export interface RecommendationReason {
  type: 'usage_frequency' | 'context_match' | 'cooccurrence' | 'quality' | 'recency' | 'similarity';
  description: string;
  weight: number;
}

/**
 * 자산 그룹 (유사 자산 그룹핑)
 */
export interface AssetGroup {
  id: string;
  name: string;
  category: AssetCategory;
  representative: ExtractedAsset;
  members: ExtractedAsset[];
  similarity: number;             // 그룹 내 평균 유사도
}

/**
 * 사용 기록 (세션별)
 */
export interface UsageRecord {
  assetId: string;
  timestamp: number;
  projectId?: string;
  sessionId: string;
  context?: {
    currentFile?: string;
    surroundingAssets?: string[];
  };
}

/**
 * 코-어커런스 데이터
 */
export interface CooccurrenceData {
  assetA: string;
  assetB: string;
  count: number;
  lastSeen: number;
}

// ============================================================================
// Constants
// ============================================================================

const DECAY_HALF_LIFE = 7 * 24 * 60 * 60 * 1000; // 7일 (밀리초)
const MAX_COOCCURRENCE_WINDOW = 5; // 최대 5개 자산 간 코-어커런스 추적
const MIN_GROUP_SIZE = 2;
const GROUP_SIMILARITY_THRESHOLD = 0.6;

// 프로젝트 유형별 선호 카테고리
const PROJECT_TYPE_PREFERENCES: Record<string, AssetCategory[]> = {
  landing: ['hero', 'features', 'cta', 'testimonials', 'pricing', 'footer'],
  dashboard: ['navigation', 'card', 'list', 'form', 'modal', 'layout'],
  ecommerce: ['card', 'gallery', 'pricing', 'form', 'button', 'modal'],
  blog: ['hero', 'card', 'typography', 'navigation', 'footer'],
  portfolio: ['hero', 'gallery', 'card', 'entrance', 'layout'],
  saas: ['hero', 'features', 'pricing', 'cta', 'form', 'testimonials'],
};

// ============================================================================
// AI Recommendation Engine Class
// ============================================================================

export class AIRecommendationEngine {
  private usageHistory: UsageRecord[] = [];
  private cooccurrenceCache: Map<string, CooccurrenceData> = new Map();
  private currentSessionId: string;

  constructor() {
    this.currentSessionId = this.generateSessionId();
    this.loadUsageHistory();
  }

  // ============================================================================
  // Main Recommendation Method
  // ============================================================================

  /**
   * 컨텍스트 기반 자산 추천
   */
  async getRecommendations(request: RecommendationRequest): Promise<RecommendationResult> {
    const system = getUnifiedSystem();
    await system.waitForInit();

    const limit = request.limit || 10;
    const allEntries = system.search({});

    // 1. 컨텍스트에서 의도 추출
    const detectedIntent = this.detectIntent(request);
    const matchedKeywords = this.extractKeywords(request);

    // 2. 후보 자산 필터링
    const candidates = this.filterCandidates(allEntries, request, detectedIntent);

    // 3. 각 자산에 점수 부여
    const scoredAssets = candidates.map(entry => ({
      entry,
      score: this.calculateScore(entry, request, matchedKeywords),
      reasons: this.getRecommendationReasons(entry, request, matchedKeywords),
    }));

    // 4. 다양성 적용 (선택적)
    let sortedAssets = scoredAssets.sort((a, b) => b.score - a.score);
    if (request.diversify) {
      sortedAssets = this.diversifyResults(sortedAssets);
    }

    // 5. 유사 자산 그룹핑 (선택적)
    let groups: AssetGroup[] = [];
    if (request.includeGroups) {
      groups = this.groupSimilarAssets(
        sortedAssets.slice(0, limit * 2).map(s => s.entry.asset)
      );
    }

    // 6. 최종 결과 생성
    const recommendations: RecommendedAsset[] = sortedAssets
      .slice(0, limit)
      .map(s => ({
        asset: s.entry.asset,
        score: s.score,
        reasons: s.reasons,
        groupId: this.findGroupId(s.entry.asset.id, groups),
      }));

    return {
      recommendations,
      groups,
      context: {
        detectedIntent,
        matchedKeywords,
        totalCandidates: candidates.length,
      },
    };
  }

  // ============================================================================
  // Intent Detection
  // ============================================================================

  private detectIntent(request: RecommendationRequest): string[] {
    const intents: string[] = [];

    // 현재 파일에서 의도 추출
    if (request.currentFile) {
      if (request.currentFile.includes('page') || request.currentFile.includes('Page')) {
        intents.push('page-layout');
      }
      if (request.currentFile.includes('component') || request.currentFile.includes('Component')) {
        intents.push('component');
      }
      if (request.currentFile.includes('form') || request.currentFile.includes('Form')) {
        intents.push('form-elements');
      }
    }

    // 현재 콘텐츠에서 의도 추출
    if (request.currentContent) {
      const content = request.currentContent.toLowerCase();

      if (content.includes('hero') || content.includes('landing')) {
        intents.push('landing-section');
      }
      if (content.includes('card') || content.includes('list')) {
        intents.push('display-elements');
      }
      if (content.includes('button') || content.includes('input')) {
        intents.push('interactive-elements');
      }
      if (content.includes('animation') || content.includes('transition')) {
        intents.push('animations');
      }
    }

    // 프로젝트 유형에서 의도 추출
    if (request.projectType) {
      intents.push(`project-${request.projectType}`);
    }

    return [...new Set(intents)];
  }

  private extractKeywords(request: RecommendationRequest): string[] {
    const keywords: string[] = [];

    // 태그에서 키워드 추출
    if (request.currentTags) {
      keywords.push(...request.currentTags.map(t => t.toLowerCase()));
    }

    // 현재 콘텐츠에서 키워드 추출
    if (request.currentContent) {
      const uiKeywords = [
        'button', 'card', 'form', 'input', 'modal', 'dropdown',
        'menu', 'nav', 'header', 'footer', 'hero', 'banner',
        'feature', 'testimonial', 'pricing', 'cta', 'gallery',
      ];

      const content = request.currentContent.toLowerCase();
      for (const keyword of uiKeywords) {
        if (content.includes(keyword)) {
          keywords.push(keyword);
        }
      }
    }

    // 카테고리를 키워드로 변환
    if (request.currentCategory) {
      keywords.push(request.currentCategory);
    }

    return [...new Set(keywords)];
  }

  // ============================================================================
  // Candidate Filtering
  // ============================================================================

  private filterCandidates(
    entries: UnifiedRegistryEntry[],
    request: RecommendationRequest,
    intents: string[]
  ): UnifiedRegistryEntry[] {
    let candidates = [...entries];

    // 이미 본 자산 필터링 (세션 기반)
    if (request.sessionAssets && request.sessionAssets.length > 0) {
      const sessionSet = new Set(request.sessionAssets);
      // 점수 감소만 적용, 완전 제거하지 않음
    }

    // 프로젝트 유형별 카테고리 우선 필터링
    if (request.projectType) {
      const preferredCategories = PROJECT_TYPE_PREFERENCES[request.projectType] || [];
      if (preferredCategories.length > 0) {
        candidates = candidates.filter(entry =>
          preferredCategories.includes(entry.asset.category) ||
          entry.usage.totalUsages > 5 // 많이 사용된 자산은 유지
        );
      }
    }

    // 최소 품질 필터링
    candidates = candidates.filter(entry =>
      entry.asset.learning.qualityScore.overall >= 40
    );

    return candidates;
  }

  // ============================================================================
  // Scoring Algorithm
  // ============================================================================

  private calculateScore(
    entry: UnifiedRegistryEntry,
    request: RecommendationRequest,
    keywords: string[]
  ): number {
    let score = 0;

    // 1. 사용 빈도 점수 (시간 가중치 적용) - 30%
    const usageScore = this.calculateUsageScore(entry, request.projectId);
    score += usageScore * 0.30;

    // 2. 컨텍스트 매칭 점수 - 25%
    const contextScore = this.calculateContextScore(entry, request, keywords);
    score += contextScore * 0.25;

    // 3. 코-어커런스 점수 - 15%
    if (request.recentlyUsed && request.recentlyUsed.length > 0) {
      const cooccurrenceScore = this.calculateCooccurrenceScore(
        entry.asset.id,
        request.recentlyUsed
      );
      score += cooccurrenceScore * 0.15;
    } else {
      // 코-어커런스 데이터 없으면 품질로 대체
      score += (entry.asset.learning.qualityScore.overall / 100) * 0.15;
    }

    // 4. 품질 점수 - 15%
    const qualityScore = entry.asset.learning.qualityScore.overall / 100;
    score += qualityScore * 0.15;

    // 5. 신뢰도 점수 - 10%
    const confidenceScore = entry.asset.learning.confidence;
    score += confidenceScore * 0.10;

    // 6. 최신성 점수 - 5%
    const recencyScore = this.calculateRecencyScore(entry);
    score += recencyScore * 0.05;

    return Math.min(score, 1.0);
  }

  /**
   * 사용 빈도 점수 계산 (시간 가중치 적용)
   */
  private calculateUsageScore(
    entry: UnifiedRegistryEntry,
    projectId?: string
  ): number {
    let score = 0;

    // 전체 사용량 (로그 스케일)
    const totalUsages = entry.usage.totalUsages;
    score += Math.log10(totalUsages + 1) / 3; // 최대 ~0.5

    // 프로젝트별 사용량 가중치
    if (projectId && entry.usage.usageByProject[projectId]) {
      const projectUsages = entry.usage.usageByProject[projectId];
      score += Math.log10(projectUsages + 1) / 2; // 추가 ~0.3
    }

    // 최근 사용에 대한 시간 가중치 (지수 감쇠)
    if (entry.usage.lastUsed) {
      const timeSinceLastUse = Date.now() - entry.usage.lastUsed;
      const decayFactor = Math.exp(-timeSinceLastUse / DECAY_HALF_LIFE);
      score += decayFactor * 0.2;
    }

    return Math.min(score, 1.0);
  }

  /**
   * 컨텍스트 매칭 점수 계산
   */
  private calculateContextScore(
    entry: UnifiedRegistryEntry,
    request: RecommendationRequest,
    keywords: string[]
  ): number {
    let score = 0;

    // 카테고리 일치
    if (request.currentCategory && entry.asset.category === request.currentCategory) {
      score += 0.4;
    }

    // 키워드 매칭
    if (keywords.length > 0) {
      const matchedTags = entry.asset.metadata.tags.filter(tag =>
        keywords.some(k => tag.toLowerCase().includes(k) || k.includes(tag.toLowerCase()))
      );
      score += (matchedTags.length / keywords.length) * 0.3;
    }

    // 이름 매칭
    const name = entry.asset.name.toLowerCase();
    const nameMatches = keywords.filter(k => name.includes(k)).length;
    score += (nameMatches / Math.max(keywords.length, 1)) * 0.2;

    // 프로젝트 유형 매칭
    if (request.projectType) {
      const preferredCategories = PROJECT_TYPE_PREFERENCES[request.projectType] || [];
      if (preferredCategories.includes(entry.asset.category)) {
        score += 0.1;
      }
    }

    return Math.min(score, 1.0);
  }

  /**
   * 코-어커런스 점수 계산 (함께 사용된 자산)
   */
  private calculateCooccurrenceScore(assetId: string, recentAssets: string[]): number {
    let totalScore = 0;
    let count = 0;

    for (const recentId of recentAssets) {
      const key = this.getCooccurrenceKey(assetId, recentId);
      const data = this.cooccurrenceCache.get(key);

      if (data) {
        // 코-어커런스 횟수에 따른 점수
        const coScore = Math.log10(data.count + 1) / 2;

        // 시간 가중치
        const timeSince = Date.now() - data.lastSeen;
        const decayFactor = Math.exp(-timeSince / DECAY_HALF_LIFE);

        totalScore += coScore * decayFactor;
        count++;
      }
    }

    return count > 0 ? Math.min(totalScore / count, 1.0) : 0;
  }

  /**
   * 최신성 점수 계산
   */
  private calculateRecencyScore(entry: UnifiedRegistryEntry): number {
    const ageInDays = (Date.now() - entry.createdAt) / (1000 * 60 * 60 * 24);
    return Math.max(0, 1 - ageInDays / 365); // 1년 이내
  }

  // ============================================================================
  // Recommendation Reasons
  // ============================================================================

  private getRecommendationReasons(
    entry: UnifiedRegistryEntry,
    request: RecommendationRequest,
    keywords: string[]
  ): RecommendationReason[] {
    const reasons: RecommendationReason[] = [];

    // 사용 빈도
    if (entry.usage.totalUsages >= 5) {
      reasons.push({
        type: 'usage_frequency',
        description: `${entry.usage.totalUsages}회 사용됨`,
        weight: 0.3,
      });
    }

    // 컨텍스트 매칭
    const matchedTags = entry.asset.metadata.tags.filter(tag =>
      keywords.some(k => tag.toLowerCase().includes(k))
    );
    if (matchedTags.length > 0) {
      reasons.push({
        type: 'context_match',
        description: `태그 일치: ${matchedTags.slice(0, 3).join(', ')}`,
        weight: 0.25,
      });
    }

    // 품질
    if (entry.asset.learning.qualityScore.overall >= 80) {
      reasons.push({
        type: 'quality',
        description: `고품질 자산 (${Math.round(entry.asset.learning.qualityScore.overall)}점)`,
        weight: 0.15,
      });
    }

    // 최근 사용
    if (entry.usage.lastUsed) {
      const daysSince = (Date.now() - entry.usage.lastUsed) / (1000 * 60 * 60 * 24);
      if (daysSince < 7) {
        reasons.push({
          type: 'recency',
          description: '최근에 사용됨',
          weight: 0.1,
        });
      }
    }

    return reasons;
  }

  // ============================================================================
  // Diversity & Grouping
  // ============================================================================

  /**
   * 결과 다양화 (같은 카테고리 연속 방지)
   */
  private diversifyResults(
    scored: { entry: UnifiedRegistryEntry; score: number; reasons: RecommendationReason[] }[]
  ): typeof scored {
    const result: typeof scored = [];
    const categoryCounts: Map<AssetCategory, number> = new Map();
    const maxPerCategory = 3;

    for (const item of scored) {
      const category = item.entry.asset.category;
      const count = categoryCounts.get(category) || 0;

      if (count < maxPerCategory) {
        result.push(item);
        categoryCounts.set(category, count + 1);
      } else {
        // 점수를 낮춰서 뒤에 배치
        result.push({ ...item, score: item.score * 0.5 });
      }
    }

    return result.sort((a, b) => b.score - a.score);
  }

  /**
   * 유사 자산 그룹핑
   */
  groupSimilarAssets(assets: ExtractedAsset[]): AssetGroup[] {
    const system = getUnifiedSystem();
    const groups: AssetGroup[] = [];
    const assigned = new Set<string>();

    for (const asset of assets) {
      if (assigned.has(asset.id)) continue;

      // 유사 자산 찾기
      const similar = system.findSimilar(asset, GROUP_SIMILARITY_THRESHOLD);
      const members = similar
        .filter(s => !assigned.has(s.asset.id) && assets.some(a => a.id === s.asset.id))
        .map(s => s.asset);

      if (members.length >= MIN_GROUP_SIZE - 1) {
        const group: AssetGroup = {
          id: `group-${asset.id.slice(0, 8)}`,
          name: `${asset.category} 그룹`,
          category: asset.category,
          representative: asset,
          members: [asset, ...members],
          similarity: similar.length > 0
            ? similar.reduce((sum, s) => sum + s.score, 0) / similar.length
            : 1,
        };

        groups.push(group);
        assigned.add(asset.id);
        members.forEach(m => assigned.add(m.id));
      }
    }

    return groups;
  }

  private findGroupId(assetId: string, groups: AssetGroup[]): string | undefined {
    for (const group of groups) {
      if (group.members.some(m => m.id === assetId)) {
        return group.id;
      }
    }
    return undefined;
  }

  // ============================================================================
  // Usage Tracking
  // ============================================================================

  /**
   * 자산 사용 기록
   */
  recordUsage(assetId: string, context?: {
    projectId?: string;
    currentFile?: string;
    surroundingAssets?: string[];
  }): void {
    const record: UsageRecord = {
      assetId,
      timestamp: Date.now(),
      projectId: context?.projectId,
      sessionId: this.currentSessionId,
      context: {
        currentFile: context?.currentFile,
        surroundingAssets: context?.surroundingAssets,
      },
    };

    this.usageHistory.push(record);

    // 코-어커런스 업데이트
    if (context?.surroundingAssets) {
      for (const surroundingId of context.surroundingAssets.slice(0, MAX_COOCCURRENCE_WINDOW)) {
        this.updateCooccurrence(assetId, surroundingId);
      }
    }

    // 저장
    this.saveUsageHistory();

    // UnifiedSystem에도 기록
    const system = getUnifiedSystem();
    system.recordUsage(assetId, context?.projectId || 'default');
  }

  private updateCooccurrence(assetA: string, assetB: string): void {
    if (assetA === assetB) return;

    const key = this.getCooccurrenceKey(assetA, assetB);
    const existing = this.cooccurrenceCache.get(key);

    if (existing) {
      existing.count++;
      existing.lastSeen = Date.now();
    } else {
      this.cooccurrenceCache.set(key, {
        assetA,
        assetB,
        count: 1,
        lastSeen: Date.now(),
      });
    }
  }

  private getCooccurrenceKey(a: string, b: string): string {
    return [a, b].sort().join(':');
  }

  // ============================================================================
  // Persistence
  // ============================================================================

  private loadUsageHistory(): void {
    try {
      const stored = localStorage.getItem('nco-recommendation-usage');
      if (stored) {
        const data = JSON.parse(stored);
        this.usageHistory = data.usageHistory || [];

        // 코-어커런스 복원
        if (data.cooccurrence) {
          this.cooccurrenceCache = new Map(Object.entries(data.cooccurrence));
        }
      }
    } catch (error) {
      systemLogger.warn('[AIRecommendationEngine] Failed to load usage history:', error);
    }
  }

  private saveUsageHistory(): void {
    try {
      // 최근 1000개만 유지
      const recentHistory = this.usageHistory.slice(-1000);

      const data = {
        usageHistory: recentHistory,
        cooccurrence: Object.fromEntries(this.cooccurrenceCache),
        savedAt: Date.now(),
      };

      localStorage.setItem('nco-recommendation-usage', JSON.stringify(data));
    } catch (error) {
      systemLogger.warn('[AIRecommendationEngine] Failed to save usage history:', error);
    }
  }

  private generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * 새 세션 시작
   */
  startNewSession(): void {
    this.currentSessionId = this.generateSessionId();
  }

  /**
   * 통계 조회
   */
  getStatistics(): {
    totalRecords: number;
    cooccurrencePairs: number;
    sessionId: string;
    topAssets: { id: string; count: number }[];
  } {
    // 자산별 사용 횟수 집계
    const assetCounts = new Map<string, number>();
    for (const record of this.usageHistory) {
      assetCounts.set(record.assetId, (assetCounts.get(record.assetId) || 0) + 1);
    }

    const topAssets = Array.from(assetCounts.entries())
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalRecords: this.usageHistory.length,
      cooccurrencePairs: this.cooccurrenceCache.size,
      sessionId: this.currentSessionId,
      topAssets,
    };
  }

  /**
   * 데이터 초기화
   */
  reset(): void {
    this.usageHistory = [];
    this.cooccurrenceCache.clear();
    this.currentSessionId = this.generateSessionId();
    localStorage.removeItem('nco-recommendation-usage');
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let engineInstance: AIRecommendationEngine | null = null;

export function getAIRecommendationEngine(): AIRecommendationEngine {
  if (!engineInstance) {
    engineInstance = new AIRecommendationEngine();
  }
  return engineInstance;
}

export function resetAIRecommendationEngine(): void {
  if (engineInstance) {
    engineInstance.reset();
  }
  engineInstance = null;
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * 빠른 추천 함수
 */
export async function quickRecommend(
  options?: Partial<RecommendationRequest>
): Promise<RecommendedAsset[]> {
  const engine = getAIRecommendationEngine();
  const result = await engine.getRecommendations({
    limit: 5,
    ...options,
  });
  return result.recommendations;
}

/**
 * 컨텍스트 기반 추천 함수
 */
export async function getContextualRecommendations(
  currentContent: string,
  options?: Partial<RecommendationRequest>
): Promise<RecommendationResult> {
  const engine = getAIRecommendationEngine();
  return engine.getRecommendations({
    currentContent,
    limit: 10,
    includeGroups: true,
    ...options,
  });
}

export default AIRecommendationEngine;
