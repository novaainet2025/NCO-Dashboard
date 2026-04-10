/**
import { Check, Component, Layout, Search } from 'lucide-react';

 * Context Injector - Automatically inject relevant assets into AI context
 *
 * When AI is working on UI tasks, this system automatically finds and injects
 * relevant assets from the unified registry to provide context and examples.
 */

import type {
  ExtractedAsset,
  AssetCategory,
  CategoryGroup,
  UnifiedRegistryEntry,
} from './types/unified-asset';
import { getUnifiedSystem } from './unified-system';
import { getNCOSkillBridge, type SkillManifest } from './nco-skill-bridge';
import {
  getAIRecommendationEngine,
  type RecommendationRequest,
  type RecommendedAsset,
  type AssetGroup,
} from './ai-recommendation-engine';

// ============================================================================
// Types
// ============================================================================

export interface TaskContext {
  prompt: string;
  keywords: string[];
  categories?: AssetCategory[];
  projectType?: 'landing' | 'dashboard' | 'ecommerce' | 'blog' | 'portfolio';
  currentFile?: string;
  recentAssets?: string[];
}

export interface InjectedContext {
  assets: ExtractedAsset[];
  skills: SkillManifest[];
  summary: string;
  relevanceScore: number;
  // AI 추천 시스템 확장 필드
  recommendations?: RecommendedAsset[];
  groups?: AssetGroup[];
  detectedIntent?: string[];
}

export interface ContextInjectorConfig {
  maxAssets: number;
  maxSkills: number;
  minRelevanceScore: number;
  includeCode: boolean;
  includeExamples: boolean;
  contextFormat: 'markdown' | 'json' | 'compact';
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG: ContextInjectorConfig = {
  maxAssets: 5,
  maxSkills: 3,
  minRelevanceScore: 0.3,
  includeCode: true,
  includeExamples: true,
  contextFormat: 'markdown',
};

const KEYWORD_PATTERNS: Record<string, AssetCategory[]> = {
  // Layout keywords
  hero: ['hero', 'section', 'layout'],
  header: ['navigation', 'hero'],
  nav: ['navigation'],
  footer: ['footer'],
  sidebar: ['navigation', 'layout'],
  // Component keywords
  button: ['button', 'cta'],
  card: ['card'],
  form: ['form', 'input', 'button'],
  modal: ['modal'],
  dropdown: ['dropdown'],
  table: ['list'],
  list: ['list'],
  grid: ['grid', 'gallery'],
  // Style keywords
  color: ['color-palette'],
  font: ['typography'],
  typography: ['typography'],
  spacing: ['spacing'],
  shadow: ['shadow'],
  animation: ['transition', 'keyframes', 'hover-effect'],
  hover: ['hover-effect', 'transition'],
  // Page type keywords
  landing: ['hero', 'features', 'cta', 'testimonials', 'pricing'],
  pricing: ['pricing', 'card'],
  testimonial: ['testimonials', 'card'],
  dashboard: ['card', 'navigation', 'layout'],
  login: ['form', 'button', 'modal'],
  signup: ['form', 'button'],
};

// ============================================================================
// Context Injector Class
// ============================================================================

export class ContextInjector {
  private config: ContextInjectorConfig;

  constructor(config: Partial<ContextInjectorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Inject relevant assets for a given task context
   */
  async injectRelevantAssets(context: TaskContext): Promise<InjectedContext> {
    const system = getUnifiedSystem();
    const bridge = getNCOSkillBridge();

    // Extract keywords from prompt
    const extractedKeywords = this.extractKeywords(context.prompt);
    const allKeywords = [...new Set([...context.keywords, ...extractedKeywords])];

    // Find matching categories
    const matchedCategories = this.matchKeywordsToCategories(allKeywords);

    // Search for relevant assets
    const assets = system.search({
      categories: matchedCategories.length > 0 ? matchedCategories : undefined,
      minQuality: 60,
      sortBy: 'quality',
      sortOrder: 'desc',
      limit: this.config.maxAssets * 2, // Get more for scoring
    });

    // Score and filter assets
    const scoredAssets = this.scoreAssets(assets, context, allKeywords);
    const filteredAssets = scoredAssets
      .filter(s => s.score >= this.config.minRelevanceScore)
      .slice(0, this.config.maxAssets)
      .map(s => s.entry.asset);

    // Find relevant skills
    const skills = bridge.findRelevantSkills({
      keywords: allKeywords,
      tags: allKeywords,
    }, this.config.maxSkills);

    // Calculate overall relevance
    const relevanceScore = this.calculateOverallRelevance(scoredAssets, allKeywords);

    // Generate summary
    const summary = this.generateContextSummary(filteredAssets, skills, context);

    return {
      assets: filteredAssets,
      skills,
      summary,
      relevanceScore,
    };
  }

  /**
   * Enrich a prompt with relevant asset context
   */
  enrichPromptWithAssets(
    prompt: string,
    context: InjectedContext
  ): string {
    if (context.assets.length === 0 && context.skills.length === 0) {
      return prompt;
    }

    const contextBlock = this.formatContextBlock(context);

    return `${prompt}

---
## Available UI Assets & Patterns
${contextBlock}
---

Consider using these existing assets when implementing the UI. They provide proven patterns and maintain consistency.`;
  }

  /**
   * Match assets by keywords
   */
  matchAssetsByKeywords(keywords: string[]): ExtractedAsset[] {
    const system = getUnifiedSystem();
    const categories = this.matchKeywordsToCategories(keywords);

    if (categories.length === 0) {
      // Fallback to text search
      const allAssets: ExtractedAsset[] = [];
      for (const keyword of keywords) {
        const results = system.search({
          query: keyword,
          limit: 3,
        });
        allAssets.push(...results.map(r => r.asset));
      }
      return this.deduplicateAssets(allAssets);
    }

    return system.search({
      categories,
      sortBy: 'quality',
      sortOrder: 'desc',
      limit: this.config.maxAssets,
    }).map(r => r.asset);
  }

  /**
   * AI 추천 엔진을 활용한 고급 추천
   */
  async getAIRecommendations(context: TaskContext): Promise<InjectedContext> {
    const engine = getAIRecommendationEngine();
    const bridge = getNCOSkillBridge();

    // AI 추천 엔진에 요청
    const result = await engine.getRecommendations({
      currentContent: context.prompt,
      currentCategory: context.categories?.[0],
      currentTags: context.keywords,
      projectType: context.projectType,
      recentlyUsed: context.recentAssets,
      limit: this.config.maxAssets,
      includeGroups: true,
      diversify: true,
    });

    // 추천된 자산 추출
    const assets = result.recommendations.map(r => r.asset);

    // 관련 스킬 찾기
    const skills = bridge.findRelevantSkills({
      keywords: result.context.matchedKeywords,
      tags: context.keywords,
    }, this.config.maxSkills);

    // 추천 사유 기반 요약 생성
    const summary = this.generateAISummary(result);

    // 관련성 점수 계산
    const relevanceScore = result.recommendations.length > 0
      ? result.recommendations.reduce((sum, r) => sum + r.score, 0) / result.recommendations.length
      : 0;

    return {
      assets,
      skills,
      summary,
      relevanceScore,
      recommendations: result.recommendations,
      groups: result.groups,
      detectedIntent: result.context.detectedIntent,
    };
  }

  private generateAISummary(result: {
    recommendations: RecommendedAsset[];
    context: { detectedIntent: string[]; matchedKeywords: string[] };
  }): string {
    const parts: string[] = [];

    if (result.context.detectedIntent.length > 0) {
      parts.push(`감지된 의도: ${result.context.detectedIntent.join(', ')}`);
    }

    if (result.recommendations.length > 0) {
      const topReasons = result.recommendations
        .flatMap(r => r.reasons)
        .slice(0, 3)
        .map(r => r.description);

      if (topReasons.length > 0) {
        parts.push(`추천 이유: ${topReasons.join(', ')}`);
      }
    }

    return parts.length > 0
      ? `${result.recommendations.length}개 자산 추천됨. ${parts.join('. ')}`
      : '관련 자산을 찾지 못했습니다.';
  }

  /**
   * 자산 사용 기록 (추천 학습용)
   */
  recordAssetUsage(assetId: string, context?: {
    projectId?: string;
    currentFile?: string;
    surroundingAssets?: string[];
  }): void {
    const engine = getAIRecommendationEngine();
    engine.recordUsage(assetId, context);
  }

  /**
   * Get context for a specific category group
   */
  getContextForGroup(group: CategoryGroup): InjectedContext {
    const system = getUnifiedSystem();
    const bridge = getNCOSkillBridge();

    const categoryMap: Record<CategoryGroup, AssetCategory[]> = {
      components: ['hero', 'navigation', 'footer', 'card', 'list', 'gallery'],
      styles: ['color-palette', 'typography', 'spacing', 'shadow', 'gradient'],
      animations: ['transition', 'keyframes', 'hover-effect', 'entrance', 'exit'],
      layouts: ['flexbox', 'grid', 'container', 'section', 'layout'],
      patterns: ['form', 'button', 'modal', 'dropdown', 'tooltip'],
      utilities: ['utility', 'other'],
    };

    const categories = categoryMap[group] || [];

    const assets = system.search({
      categories,
      sortBy: 'quality',
      sortOrder: 'desc',
      limit: this.config.maxAssets,
    }).map(r => r.asset);

    const skills = bridge.findRelevantSkills({
      category: group,
    }, this.config.maxSkills);

    return {
      assets,
      skills,
      summary: `Found ${assets.length} assets and ${skills.length} skills for ${group}`,
      relevanceScore: 1.0,
    };
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private extractKeywords(prompt: string): string[] {
    const words = prompt.toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3);

    const keywords: string[] = [];

    for (const word of words) {
      // Check against known patterns
      for (const [pattern, _] of Object.entries(KEYWORD_PATTERNS)) {
        if (word.includes(pattern) || pattern.includes(word)) {
          keywords.push(pattern);
        }
      }

      // UI-related words
      if (this.isUIKeyword(word)) {
        keywords.push(word);
      }
    }

    return [...new Set(keywords)];
  }

  private isUIKeyword(word: string): boolean {
    const uiTerms = [
      'component', 'button', 'card', 'form', 'input', 'modal', 'dropdown',
      'menu', 'nav', 'header', 'footer', 'sidebar', 'layout', 'grid', 'flex',
      'color', 'font', 'style', 'animation', 'hover', 'transition', 'responsive',
      'mobile', 'desktop', 'tablet', 'section', 'hero', 'banner', 'feature',
      'testimonial', 'pricing', 'cta', 'badge', 'alert', 'toast', 'tooltip',
    ];
    return uiTerms.includes(word);
  }

  private matchKeywordsToCategories(keywords: string[]): AssetCategory[] {
    const categories = new Set<AssetCategory>();

    for (const keyword of keywords) {
      const matches = KEYWORD_PATTERNS[keyword];
      if (matches) {
        matches.forEach(cat => categories.add(cat));
      }
    }

    return Array.from(categories);
  }

  private scoreAssets(
    entries: UnifiedRegistryEntry[],
    context: TaskContext,
    keywords: string[]
  ): { entry: UnifiedRegistryEntry; score: number }[] {
    return entries.map(entry => {
      let score = 0;

      // Quality base score
      score += (entry.asset.learning.qualityScore.overall / 100) * 0.3;

      // Confidence score
      score += entry.asset.learning.confidence * 0.2;

      // Usage score
      score += Math.min(entry.usage.totalUsages / 100, 1) * 0.1;

      // Keyword match score
      const tagMatches = keywords.filter(k =>
        entry.asset.metadata.tags.some(t => t.toLowerCase().includes(k))
      ).length;
      score += (tagMatches / Math.max(keywords.length, 1)) * 0.2;

      // Name match score
      const nameMatch = keywords.some(k =>
        entry.asset.name.toLowerCase().includes(k)
      );
      if (nameMatch) score += 0.15;

      // Recently used penalty (to promote diversity)
      if (context.recentAssets?.includes(entry.asset.id)) {
        score *= 0.5;
      }

      return { entry, score };
    }).sort((a, b) => b.score - a.score);
  }

  private calculateOverallRelevance(
    scoredAssets: { entry: UnifiedRegistryEntry; score: number }[],
    keywords: string[]
  ): number {
    if (scoredAssets.length === 0) return 0;

    const avgScore = scoredAssets.slice(0, 5).reduce((sum, s) => sum + s.score, 0) /
      Math.min(scoredAssets.length, 5);

    // Boost if we have keyword matches
    const hasKeywordMatches = scoredAssets.some(s =>
      keywords.some(k => s.entry.asset.metadata.tags.some(t => t.includes(k)))
    );

    return hasKeywordMatches ? Math.min(avgScore * 1.2, 1) : avgScore;
  }

  private generateContextSummary(
    assets: ExtractedAsset[],
    skills: SkillManifest[],
    context: TaskContext
  ): string {
    const parts: string[] = [];

    if (assets.length > 0) {
      const categories = [...new Set(assets.map(a => a.category))];
      parts.push(`Found ${assets.length} relevant assets in categories: ${categories.join(', ')}`);
    }

    if (skills.length > 0) {
      parts.push(`${skills.length} matching skills available`);
    }

    if (parts.length === 0) {
      return 'No directly matching assets found. Consider extracting patterns from similar websites.';
    }

    return parts.join('. ') + '.';
  }

  private formatContextBlock(context: InjectedContext): string {
    const lines: string[] = [];

    // Assets
    if (context.assets.length > 0) {
      lines.push('### Components & Patterns');
      for (const asset of context.assets) {
        lines.push(`- **${asset.name}** (${asset.category}): ${asset.description}`);
        if (this.config.includeCode && asset.source.html) {
          lines.push(`  \`\`\`html\n  ${asset.source.html.slice(0, 200)}...\n  \`\`\``);
        }
      }
    }

    // Skills
    if (context.skills.length > 0) {
      lines.push('### Available Skills');
      for (const skill of context.skills) {
        lines.push(`- **${skill.name}**: ${skill.description}`);
        if (this.config.includeExamples && skill.context.examples.length > 0) {
          lines.push(`  Example: ${skill.context.examples[0].slice(0, 100)}...`);
        }
      }
    }

    return lines.join('\n');
  }

  private deduplicateAssets(assets: ExtractedAsset[]): ExtractedAsset[] {
    const seen = new Set<string>();
    return assets.filter(asset => {
      if (seen.has(asset.id)) return false;
      seen.add(asset.id);
      return true;
    });
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let injectorInstance: ContextInjector | null = null;

export function getContextInjector(config?: Partial<ContextInjectorConfig>): ContextInjector {
  if (!injectorInstance) {
    injectorInstance = new ContextInjector(config);
  }
  return injectorInstance;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Quick function to get relevant context for a prompt
 */
export async function getContextForPrompt(prompt: string): Promise<InjectedContext> {
  const injector = getContextInjector();
  return injector.injectRelevantAssets({
    prompt,
    keywords: [],
  });
}

/**
 * Quick function to enrich a prompt with context
 */
export async function enrichPrompt(prompt: string): Promise<string> {
  const injector = getContextInjector();
  const context = await injector.injectRelevantAssets({
    prompt,
    keywords: [],
  });
  return injector.enrichPromptWithAssets(prompt, context);
}

/**
 * AI 추천 엔진 기반 고급 추천 함수
 */
export async function getAIContextRecommendations(
  prompt: string,
  options?: {
    projectType?: 'landing' | 'dashboard' | 'ecommerce' | 'blog' | 'portfolio';
    keywords?: string[];
    recentAssets?: string[];
  }
): Promise<InjectedContext> {
  const injector = getContextInjector();
  return injector.getAIRecommendations({
    prompt,
    keywords: options?.keywords || [],
    projectType: options?.projectType,
    recentAssets: options?.recentAssets,
  });
}

/**
 * 자산 사용 기록 함수
 */
export function recordAssetUsage(
  assetId: string,
  context?: {
    projectId?: string;
    currentFile?: string;
    surroundingAssets?: string[];
  }
): void {
  const injector = getContextInjector();
  injector.recordAssetUsage(assetId, context);
}

export default ContextInjector;
