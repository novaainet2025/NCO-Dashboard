/**
 * LearningDatasetGenerator - AI 학습 데이터셋 생성기
 *
 * 추출된 자산들을 AI 학습에 최적화된 형태로
 * 변환하고 데이터셋을 생성합니다.
 */

import { getUnifiedRegistry } from '../registry/unified-registry';
import type {
  ExtractedAsset,
  AssetCategory,
  AssetType,
  LearningDataset,
  PatternStatistics,
  SiteAnalysisData,
  QualityBenchmark,
  FeedbackAggregate,
  CommonPattern,
  CooccurrenceData,
  PlatformCharacteristic,
  CategoryCorrectionStat,
  CommonIssue,
  ImprovementSuggestion,
  SourceSiteInfo,
} from '../types/unified-asset';

// ============================================================================
// Types
// ============================================================================

export interface DatasetOptions {
  includeCategories?: AssetCategory[];
  excludeCategories?: AssetCategory[];
  minQuality?: number;
  minConfidence?: number;
  maxAssets?: number;
  includeVersionHistory?: boolean;
  includeUsageStats?: boolean;
  anonymize?: boolean;
}

export interface ExportFormat {
  type: 'json' | 'jsonl' | 'csv';
  prettyPrint?: boolean;
  includeMetadata?: boolean;
}

export interface TrainingExample {
  id: string;
  input: TrainingInput;
  output: TrainingOutput;
  metadata: TrainingMetadata;
}

export interface TrainingInput {
  html: string;
  css: string;
  context: {
    position: string;
    depth: number;
    siblingCategories?: string[];
  };
}

export interface TrainingOutput {
  category: AssetCategory;
  type: AssetType;
  name: string;
  tags: string[];
  complexity: number;
  qualityScore: number;
}

export interface TrainingMetadata {
  confidence: number;
  platform?: string;
  domain?: string;
  extractionMethod: string;
  isVerified: boolean;
}

// ============================================================================
// LearningDatasetGenerator Class
// ============================================================================

export class LearningDatasetGenerator {
  private registry = getUnifiedRegistry();

  /**
   * 전체 학습 데이터셋 생성
   */
  generateDataset(options: DatasetOptions = {}): LearningDataset {
    const entries = this.registry.getAll();

    // 필터링
    let assets = entries
      .map(e => e.asset)
      .filter(asset => this.filterAsset(asset, options));

    // 제한
    if (options.maxAssets) {
      assets = assets.slice(0, options.maxAssets);
    }

    // 익명화
    if (options.anonymize) {
      assets = assets.map(a => this.anonymizeAsset(a));
    }

    // 통계 계산
    const patterns = this.calculatePatternStatistics(assets);
    const siteAnalysis = this.analyzeSites(assets);
    const qualityBenchmarks = this.calculateQualityBenchmarks(assets);
    const aggregatedFeedback = this.aggregateFeedback(assets);

    return {
      version: '1.0.0',
      generatedAt: Date.now(),
      assets,
      patterns,
      siteAnalysis,
      qualityBenchmarks,
      aggregatedFeedback,
    };
  }

  /**
   * 특정 카테고리 데이터셋 생성
   */
  generateCategoryDataset(
    category: AssetCategory,
    options: DatasetOptions = {}
  ): LearningDataset {
    return this.generateDataset({
      ...options,
      includeCategories: [category],
    });
  }

  /**
   * 증분 업데이트
   */
  generateIncrementalDataset(
    since: number,
    options: DatasetOptions = {}
  ): LearningDataset {
    const entries = this.registry.getAll()
      .filter(e => e.updatedAt >= since);

    let assets = entries.map(e => e.asset);

    if (options.maxAssets) {
      assets = assets.slice(0, options.maxAssets);
    }

    return {
      version: '1.0.0-incremental',
      generatedAt: Date.now(),
      assets,
      patterns: this.calculatePatternStatistics(assets),
      siteAnalysis: this.analyzeSites(assets),
      qualityBenchmarks: this.calculateQualityBenchmarks(assets),
      aggregatedFeedback: this.aggregateFeedback(assets),
    };
  }

  // ============================================================================
  // Training Examples Generation
  // ============================================================================

  /**
   * 학습용 예제 생성
   */
  generateTrainingExamples(options: DatasetOptions = {}): TrainingExample[] {
    const entries = this.registry.getAll();

    return entries
      .filter(e => this.filterAsset(e.asset, options))
      .filter(e => e.asset.source.html && e.asset.source.css)
      .map(e => this.createTrainingExample(e.asset));
  }

  private createTrainingExample(asset: ExtractedAsset): TrainingExample {
    return {
      id: asset.id,
      input: {
        html: asset.source.html || '',
        css: asset.source.css || '',
        context: {
          position: asset.learning.usageContext.position,
          depth: asset.learning.usageContext.depth,
          siblingCategories: asset.learning.usageContext.siblingCategories,
        },
      },
      output: {
        category: asset.category,
        type: asset.type,
        name: asset.name,
        tags: asset.metadata.tags,
        complexity: asset.metadata.complexity,
        qualityScore: asset.learning.qualityScore.overall,
      },
      metadata: {
        confidence: asset.learning.confidence,
        platform: asset.learning.sourceInfo.platform,
        domain: asset.learning.sourceInfo.domain,
        extractionMethod: asset.learning.extractionMethod,
        isVerified: (asset.learning.feedback?.userRating || 0) >= 4,
      },
    };
  }

  // ============================================================================
  // Export Methods
  // ============================================================================

  /**
   * JSON 형식으로 내보내기
   */
  exportJSON(dataset: LearningDataset, prettyPrint: boolean = true): string {
    return JSON.stringify(dataset, null, prettyPrint ? 2 : 0);
  }

  /**
   * JSONL 형식으로 내보내기 (한 줄에 하나의 예제)
   */
  exportJSONL(examples: TrainingExample[]): string {
    return examples
      .map(e => JSON.stringify(e))
      .join('\n');
  }

  /**
   * CSV 형식으로 내보내기
   */
  exportCSV(dataset: LearningDataset): string {
    const headers = [
      'id',
      'name',
      'type',
      'category',
      'complexity',
      'confidence',
      'quality_score',
      'platform',
      'domain',
      'tags',
      'is_repeating',
      'extraction_method',
    ];

    const rows = dataset.assets.map(asset => [
      asset.id,
      `"${asset.name.replace(/"/g, '""')}"`,
      asset.type,
      asset.category,
      asset.metadata.complexity,
      asset.learning.confidence,
      asset.learning.qualityScore.overall,
      asset.learning.sourceInfo.platform || '',
      asset.learning.sourceInfo.domain,
      `"${asset.metadata.tags.join(',')}"`,
      asset.learning.isRepeating ? 'true' : 'false',
      asset.learning.extractionMethod,
    ]);

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  // ============================================================================
  // Pattern Analysis
  // ============================================================================

  private calculatePatternStatistics(assets: ExtractedAsset[]): PatternStatistics {
    // 카테고리 빈도
    const categoryFrequency: Partial<Record<AssetCategory, number>> = {};
    for (const asset of assets) {
      categoryFrequency[asset.category] = (categoryFrequency[asset.category] || 0) + 1;
    }

    // 공통 패턴
    const patternCounts = new Map<string, ExtractedAsset[]>();
    for (const asset of assets) {
      const sig = asset.learning.patternSignature;
      const existing = patternCounts.get(sig) || [];
      existing.push(asset);
      patternCounts.set(sig, existing);
    }

    const commonPatterns: CommonPattern[] = Array.from(patternCounts.entries())
      .filter(([_, assets]) => assets.length >= 2)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 50)
      .map(([signature, assets]) => ({
        signature,
        count: assets.length,
        categories: [...new Set(assets.map(a => a.category))],
        exampleAssetIds: assets.slice(0, 5).map(a => a.id),
      }));

    // 동시 출현 분석
    const cooccurrence = this.calculateCooccurrence(assets);

    // 플랫폼 특성
    const platformCharacteristics = this.analyzePlatformCharacteristics(assets);

    return {
      categoryFrequency,
      commonPatterns,
      cooccurrence,
      platformCharacteristics,
    };
  }

  private calculateCooccurrence(assets: ExtractedAsset[]): CooccurrenceData[] {
    const domainAssets = new Map<string, ExtractedAsset[]>();

    // 도메인별로 그룹화
    for (const asset of assets) {
      const domain = asset.learning.sourceInfo.domain;
      if (!domain) continue;

      const existing = domainAssets.get(domain) || [];
      existing.push(asset);
      domainAssets.set(domain, existing);
    }

    // 카테고리 쌍 빈도 계산
    const pairCounts = new Map<string, number>();
    const categoryTotals = new Map<AssetCategory, number>();

    for (const assets of domainAssets.values()) {
      const categories = [...new Set(assets.map(a => a.category))];

      for (const cat of categories) {
        categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + 1);
      }

      for (let i = 0; i < categories.length; i++) {
        for (let j = i + 1; j < categories.length; j++) {
          const pair = [categories[i], categories[j]].sort().join(':');
          pairCounts.set(pair, (pairCounts.get(pair) || 0) + 1);
        }
      }
    }

    // 상관관계 계산 (Lift)
    const totalDomains = domainAssets.size;
    const results: CooccurrenceData[] = [];

    for (const [pair, count] of pairCounts.entries()) {
      const [cat1, cat2] = pair.split(':') as [AssetCategory, AssetCategory];
      const prob1 = (categoryTotals.get(cat1) || 0) / totalDomains;
      const prob2 = (categoryTotals.get(cat2) || 0) / totalDomains;
      const probBoth = count / totalDomains;

      const correlation = prob1 * prob2 > 0 ? probBoth / (prob1 * prob2) - 1 : 0;

      results.push({
        pair: [cat1, cat2],
        frequency: count,
        correlation: Math.round(correlation * 100) / 100,
      });
    }

    return results.sort((a, b) => b.frequency - a.frequency).slice(0, 30);
  }

  private analyzePlatformCharacteristics(
    assets: ExtractedAsset[]
  ): Record<string, PlatformCharacteristic> {
    const platformAssets = new Map<string, ExtractedAsset[]>();

    for (const asset of assets) {
      const platform = asset.learning.sourceInfo.platform || 'unknown';
      const existing = platformAssets.get(platform) || [];
      existing.push(asset);
      platformAssets.set(platform, existing);
    }

    const result: Record<string, PlatformCharacteristic> = {};

    for (const [platform, platformAssetList] of platformAssets.entries()) {
      // 카테고리 빈도
      const catCounts = new Map<AssetCategory, number>();
      const tagCounts = new Map<string, number>();
      let totalComplexity = 0;

      for (const asset of platformAssetList) {
        catCounts.set(asset.category, (catCounts.get(asset.category) || 0) + 1);
        totalComplexity += asset.metadata.complexity;

        for (const tag of asset.metadata.tags) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      }

      const dominantCategories = Array.from(catCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([cat]) => cat);

      const commonTags = Array.from(tagCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([tag]) => tag);

      result[platform] = {
        dominantCategories,
        averageComplexity: platformAssetList.length > 0
          ? Math.round(totalComplexity / platformAssetList.length * 10) / 10
          : 0,
        commonTags,
      };
    }

    return result;
  }

  // ============================================================================
  // Site Analysis
  // ============================================================================

  private analyzeSites(assets: ExtractedAsset[]): SiteAnalysisData[] {
    const domainData = new Map<string, {
      assets: ExtractedAsset[];
      platform?: string;
    }>();

    for (const asset of assets) {
      const domain = asset.learning.sourceInfo.domain;
      if (!domain) continue;

      const existing = domainData.get(domain) || {
        assets: [],
        platform: asset.learning.sourceInfo.platform,
      };
      existing.assets.push(asset);
      domainData.set(domain, existing);
    }

    return Array.from(domainData.entries())
      .map(([domain, data]): SiteAnalysisData => {
        const catCounts = new Map<AssetCategory, number>();
        const patterns = new Set<string>();
        let totalQuality = 0;
        let successCount = 0;

        for (const asset of data.assets) {
          catCounts.set(asset.category, (catCounts.get(asset.category) || 0) + 1);
          patterns.add(asset.learning.patternSignature);
          totalQuality += asset.learning.qualityScore.overall;
          if (asset.learning.confidence >= 0.7) successCount++;
        }

        const dominantCategories = Array.from(catCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([cat]) => cat);

        return {
          domain,
          platform: data.platform as SourceSiteInfo['platform'],
          assetCount: data.assets.length,
          extractionSuccessRate: data.assets.length > 0
            ? Math.round(successCount / data.assets.length * 100) / 100
            : 0,
          averageAssetQuality: data.assets.length > 0
            ? Math.round(totalQuality / data.assets.length * 10) / 10
            : 0,
          dominantCategories,
          uniquePatterns: Array.from(patterns),
          lastAnalyzed: Math.max(...data.assets.map(a => a.extraction.extractedAt)),
        };
      })
      .sort((a, b) => b.assetCount - a.assetCount);
  }

  // ============================================================================
  // Quality Benchmarks
  // ============================================================================

  private calculateQualityBenchmarks(assets: ExtractedAsset[]): QualityBenchmark[] {
    const categoryAssets = new Map<AssetCategory, ExtractedAsset[]>();

    for (const asset of assets) {
      const existing = categoryAssets.get(asset.category) || [];
      existing.push(asset);
      categoryAssets.set(asset.category, existing);
    }

    return Array.from(categoryAssets.entries())
      .map(([category, catAssets]) => {
        const scores = catAssets
          .map(a => a.learning.qualityScore.overall)
          .sort((a, b) => a - b);

        const percentile = (p: number) => {
          const index = Math.floor(scores.length * p);
          return scores[Math.min(index, scores.length - 1)] || 0;
        };

        const topPerformers = catAssets
          .sort((a, b) => b.learning.qualityScore.overall - a.learning.qualityScore.overall)
          .slice(0, 5)
          .map(a => a.id);

        return {
          category,
          percentiles: {
            p25: percentile(0.25),
            p50: percentile(0.5),
            p75: percentile(0.75),
            p90: percentile(0.9),
            p99: percentile(0.99),
          },
          averageScore: scores.length > 0
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10
            : 0,
          topPerformers,
        };
      });
  }

  // ============================================================================
  // Feedback Aggregation
  // ============================================================================

  private aggregateFeedback(assets: ExtractedAsset[]): FeedbackAggregate {
    let totalFeedbacks = 0;
    let ratingSum = 0;
    const corrections: CategoryCorrectionStat[] = [];
    const correctionMap = new Map<string, number>();
    const issueMap = new Map<string, { count: number; categories: Set<AssetCategory> }>();
    const suggestionMap = new Map<string, number>();

    for (const asset of assets) {
      const feedback = asset.learning.feedback;
      if (feedback) {
        if (feedback.userRating) {
          totalFeedbacks++;
          ratingSum += feedback.userRating;
        }

        for (const correction of feedback.corrections || []) {
          const key = `${correction.originalCategory}:${correction.correctedCategory}`;
          correctionMap.set(key, (correctionMap.get(key) || 0) + 1);
        }
      }

      // 품질 이슈 집계
      for (const issue of asset.learning.qualityScore.issues) {
        const existing = issueMap.get(issue.message) || { count: 0, categories: new Set() };
        existing.count++;
        existing.categories.add(asset.category);
        issueMap.set(issue.message, existing);

        // 개선 제안 집계
        if (issue.suggestion) {
          suggestionMap.set(issue.suggestion, (suggestionMap.get(issue.suggestion) || 0) + 1);
        }
      }
    }

    // 카테고리 수정 통계
    const categoryCorrections: CategoryCorrectionStat[] = Array.from(correctionMap.entries())
      .map(([key, count]) => {
        const [from, to] = key.split(':') as [AssetCategory, AssetCategory];
        return { from, to, count };
      })
      .sort((a, b) => b.count - a.count);

    // 공통 이슈
    const commonIssues: CommonIssue[] = Array.from(issueMap.entries())
      .map(([issue, data]) => ({
        issue,
        count: data.count,
        affectedCategories: Array.from(data.categories),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    // 개선 제안
    const improvementSuggestions: ImprovementSuggestion[] = Array.from(suggestionMap.entries())
      .map(([suggestion, count]) => ({ suggestion, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    return {
      totalFeedbacks,
      averageRating: totalFeedbacks > 0 ? Math.round(ratingSum / totalFeedbacks * 10) / 10 : 0,
      categoryCorrections,
      commonIssues,
      improvementSuggestions,
    };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private filterAsset(asset: ExtractedAsset, options: DatasetOptions): boolean {
    if (options.includeCategories && !options.includeCategories.includes(asset.category)) {
      return false;
    }
    if (options.excludeCategories && options.excludeCategories.includes(asset.category)) {
      return false;
    }
    if (options.minQuality && asset.learning.qualityScore.overall < options.minQuality) {
      return false;
    }
    if (options.minConfidence && asset.learning.confidence < options.minConfidence) {
      return false;
    }
    return true;
  }

  private anonymizeAsset(asset: ExtractedAsset): ExtractedAsset {
    return {
      ...asset,
      learning: {
        ...asset.learning,
        sourceInfo: {
          ...asset.learning.sourceInfo,
          url: 'https://example.com',
          domain: 'example.com',
          pageTitle: undefined,
        },
      },
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let datasetGeneratorInstance: LearningDatasetGenerator | null = null;

export function getDatasetGenerator(): LearningDatasetGenerator {
  if (!datasetGeneratorInstance) {
    datasetGeneratorInstance = new LearningDatasetGenerator();
  }
  return datasetGeneratorInstance;
}

export default LearningDatasetGenerator;
