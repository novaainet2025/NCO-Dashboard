/**
import { Component, Fingerprint } from 'lucide-react';

 * Parallel Extraction Orchestrator
 * NCO AI 합의 기반 설계 - 스킬/컴포넌트 병렬 추출 및 AI 분석
 *
 * 기능:
 * 1. SkillExtractor와 ComponentExtractor 병렬 실행
 * 2. NCO AI 프로바이더를 활용한 메타데이터 분석
 * 3. SSE를 통한 실시간 진행 상태 스트리밍
 * 4. 결과 병합 및 중복 제거
 * 5. AI 기반 카테고리 분류 및 태그 생성
 */

import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { SkillExtractor, type ExtractedSkill } from './skill-extractor';
import { ComponentExtractor, type ExtractedComponent, type ExtractionResult } from './component-extractor';
import type { DownloadResult, DownloadedResource } from './types';
import {
  broadcast,
  broadcastRegistrationStarted,
  broadcastRegistrationProgress,
  broadcastSkillRegistered,
  broadcastRegistrationComplete,
  broadcastRegistrationError,
} from './sse-manager';

import { systemLogger } from '../logger';
// ============================================
// 타입 정의
// ============================================

export type ParallelExtractionStage =
  | 'idle'
  | 'initializing'
  | 'extracting_skills'      // 스킬 추출 중
  | 'extracting_components'  // 컴포넌트 추출 중
  | 'parallel_extraction'    // 병렬 추출 진행 중
  | 'ai_analysis'            // AI 분석 중
  | 'merging'                // 결과 병합 중
  | 'deduplicating'          // 중복 제거 중
  | 'registering'            // 등록 중
  | 'complete'
  | 'error';

export interface ParallelExtractionProgress {
  taskId: string;
  stage: ParallelExtractionStage;
  percentage: number;
  skillsExtracted: number;
  componentsExtracted: number;
  aiAnalysisCount: number;
  currentItem?: string;
  parallelTasks: {
    skills: { status: 'pending' | 'running' | 'completed' | 'error'; count: number };
    components: { status: 'pending' | 'running' | 'completed' | 'error'; count: number };
    aiAnalysis: { status: 'pending' | 'running' | 'completed' | 'error'; count: number };
  };
  errors: string[];
  startedAt: Date;
  estimatedTimeRemaining?: number;
}

export interface AIAnalysisResult {
  provider: string;
  skillId: string;
  enhancedName?: string;
  enhancedDescription?: string;
  suggestedTags: string[];
  suggestedCategory: string;
  useCases: string[];
  similarPatterns: string[];
  qualityScore: number;
  confidence: number;
}

export interface UnifiedExtractedItem {
  id: string;
  name: string;
  type: 'skill' | 'component';
  category: string;
  tags: string[];
  html: string;
  css: string;
  reactCode?: string;
  reusabilityScore: number;
  sourceUrl: string;
  fingerprint: {
    contentHash: string;
    structureHash: string;
    combined: string;
  };
  aiAnalysis?: AIAnalysisResult[];
  metadata: {
    extractedAt: string;
    extractorType: 'skill' | 'component' | 'both';
    registeredAt?: string;
    version: string;
  };
}

export interface ParallelExtractionResult {
  success: boolean;
  taskId: string;
  items: UnifiedExtractedItem[];
  statistics: {
    totalExtracted: number;
    skillsExtracted: number;
    componentsExtracted: number;
    duplicatesRemoved: number;
    aiAnalyzed: number;
    byCategory: Record<string, number>;
    byType: Record<string, number>;
  };
  duration: number;
  errors: string[];
}

// ============================================
// 설정 상수
// ============================================

const CONFIG = {
  SKILLS_DIR: '.nco-workspace/skills/installed',
  COMPONENTS_DIR: '.nco-workspace/components/extracted',
  REGISTRY_PATH: '.nco-workspace/components/registry.json',
  FINGERPRINTS_PATH: '.nco-workspace/components/fingerprints.json',
  MIN_REUSABILITY_SCORE: 50,
  MAX_ITEMS_PER_PAGE: 30,
  SIMILARITY_THRESHOLD: 0.85,
  AI_ANALYSIS_TIMEOUT: 10000, // 10초
  NCO_API_URL: 'http://localhost:6260',
  ENABLED_AI_PROVIDERS: ['gemini', 'gemini-api', 'claude-code', 'ollama', 'copilot', 'opencode'],
  MAX_PARALLEL_AI_REQUESTS: 3,
} as const;

// ============================================
// AI Analysis SSE 이벤트 타입 확장
// ============================================

interface AIAnalysisSSEEvent {
  type: 'ai_analysis_started' | 'ai_analysis_progress' | 'ai_analysis_complete';
  taskId: string;
  data: {
    provider?: string;
    itemId?: string;
    itemName?: string;
    progress?: number;
    totalItems?: number;
    processedItems?: number;
    result?: AIAnalysisResult;
  };
  timestamp: string;
}

function broadcastAIAnalysis(event: AIAnalysisSSEEvent): void {
  broadcast({
    type: event.type as any,
    taskId: event.taskId,
    data: event.data,
    timestamp: event.timestamp,
  });
}

// ============================================
// ParallelExtractionOrchestrator 클래스
// ============================================

export class ParallelExtractionOrchestrator extends EventEmitter {
  private baseDir: string;
  private skillsDir: string;
  private componentsDir: string;
  private registryPath: string;
  private fingerprintsPath: string;
  private fingerprintsDb: Map<string, { hash: string; itemId: string }>;
  private isProcessing: boolean = false;
  private currentTaskId: string | null = null;
  private abortController: AbortController | null = null;

  constructor(baseDir: string = process.cwd()) {
    super();
    this.baseDir = baseDir;
    this.skillsDir = path.join(baseDir, CONFIG.SKILLS_DIR);
    this.componentsDir = path.join(baseDir, CONFIG.COMPONENTS_DIR);
    this.registryPath = path.join(baseDir, CONFIG.REGISTRY_PATH);
    this.fingerprintsPath = path.join(baseDir, CONFIG.FINGERPRINTS_PATH);
    this.fingerprintsDb = new Map();
  }

  // ============================================
  // 메인 병렬 추출 메서드
  // ============================================

  /**
   * 다운로드 결과에서 스킬/컴포넌트 병렬 추출 및 AI 분석
   */
  async extractParallel(result: DownloadResult): Promise<ParallelExtractionResult> {
    const taskId = `parallel-${result.taskId}-${Date.now()}`;
    this.currentTaskId = taskId;
    this.isProcessing = true;
    this.abortController = new AbortController();

    const startTime = Date.now();
    const extractionResult: ParallelExtractionResult = {
      success: true,
      taskId,
      items: [],
      statistics: {
        totalExtracted: 0,
        skillsExtracted: 0,
        componentsExtracted: 0,
        duplicatesRemoved: 0,
        aiAnalyzed: 0,
        byCategory: {},
        byType: {},
      },
      duration: 0,
      errors: [],
    };

    try {
      // 초기화
      await this.ensureDirectories();
      await this.loadFingerprintsDb();

      // SSE: 추출 시작 알림
      broadcastRegistrationStarted(result.taskId, taskId);
      this.emitProgress(taskId, 'initializing', 0, extractionResult);

      // HTML 리소스 필터링
      const htmlResources = result.resources.filter(
        r => r.type === 'html' && r.status === 'success'
      );

      if (htmlResources.length === 0) {
        systemLogger.info('[ParallelExtractor] No HTML resources to extract from');
        extractionResult.duration = Date.now() - startTime;
        return extractionResult;
      }

      systemLogger.info(`[ParallelExtractor] Starting parallel extraction from ${htmlResources.length} HTML files`);

      // ============================================
      // 1단계: 병렬 추출 (스킬 + 컴포넌트 동시 실행)
      // ============================================
      this.emitProgress(taskId, 'parallel_extraction', 5, extractionResult);

      // [P15-FIX] CSS 리소스 로드 - 실제 스타일 추출용
      const cssResources = result.resources.filter(
        r => r.type === 'css' && r.status === 'success'
      );
      let combinedCSS = '';
      for (const cssResource of cssResources) {
        try {
          const cssContent = await fs.readFile(cssResource.localPath, 'utf-8');
          combinedCSS += `/* Source: ${cssResource.originalUrl} */\n${cssContent}\n\n`;
        } catch {
          // CSS 로드 실패는 무시
        }
      }
      systemLogger.info(`[ParallelExtractor] Loaded ${cssResources.length} CSS files (${combinedCSS.length} bytes)`);

      const [skillResults, componentResults] = await Promise.all([
        this.extractAllSkills(htmlResources, taskId, result.url, combinedCSS),
        this.extractAllComponents(htmlResources, taskId, combinedCSS),
      ]);

      extractionResult.statistics.skillsExtracted = skillResults.length;
      extractionResult.statistics.componentsExtracted = componentResults.length;

      systemLogger.info(`[ParallelExtractor] Extracted ${skillResults.length} skills, ${componentResults.length} components`);

      // ============================================
      // 2단계: 결과 통합 및 변환
      // ============================================
      this.emitProgress(taskId, 'merging', 40, extractionResult);

      const allItems: UnifiedExtractedItem[] = [
        ...this.convertSkillsToUnified(skillResults, result.url),
        ...this.convertComponentsToUnified(componentResults, result.url),
      ];

      // ============================================
      // 3단계: 중복 제거
      // ============================================
      this.emitProgress(taskId, 'deduplicating', 50, extractionResult);

      const uniqueItems = this.deduplicateItems(allItems);
      extractionResult.statistics.duplicatesRemoved = allItems.length - uniqueItems.length;

      systemLogger.info(`[ParallelExtractor] Deduplicated: ${allItems.length} -> ${uniqueItems.length} items`);

      // ============================================
      // 4단계: AI 분석 (병렬)
      // ============================================
      this.emitProgress(taskId, 'ai_analysis', 55, extractionResult);

      const itemsWithAI = await this.runParallelAIAnalysis(uniqueItems, taskId);
      extractionResult.statistics.aiAnalyzed = itemsWithAI.filter(i => i.aiAnalysis && i.aiAnalysis.length > 0).length;

      // ============================================
      // 5단계: 등록 및 저장
      // ============================================
      this.emitProgress(taskId, 'registering', 80, extractionResult);

      for (let i = 0; i < itemsWithAI.length; i++) {
        const item = itemsWithAI[i];
        try {
          await this.saveItem(item);
          extractionResult.items.push(item);

          // SSE: 개별 아이템 등록 알림
          broadcastSkillRegistered(taskId, {
            id: item.id,
            name: item.name,
            category: item.category,
            type: item.type,
            reusabilityScore: item.reusabilityScore,
          });

          // 통계 업데이트
          extractionResult.statistics.byCategory[item.category] =
            (extractionResult.statistics.byCategory[item.category] || 0) + 1;
          extractionResult.statistics.byType[item.type] =
            (extractionResult.statistics.byType[item.type] || 0) + 1;

        } catch (error) {
          extractionResult.errors.push(`Failed to save ${item.name}: ${error}`);
        }

        // 진행률 업데이트
        const progress = 80 + Math.round((i / itemsWithAI.length) * 18);
        this.emitProgress(taskId, 'registering', progress, extractionResult, item.name);
      }

      // ============================================
      // 6단계: 완료
      // ============================================
      await this.saveFingerprintsDb();
      extractionResult.statistics.totalExtracted = extractionResult.items.length;
      extractionResult.duration = Date.now() - startTime;

      this.emitProgress(taskId, 'complete', 100, extractionResult);

      // SSE: 완료 알림
      broadcastRegistrationComplete(taskId, {
        skillsRegistered: extractionResult.statistics.skillsExtracted,
        componentsRegistered: extractionResult.statistics.componentsExtracted,
        skippedDuplicates: extractionResult.statistics.duplicatesRemoved,
        errors: extractionResult.errors,
        duration: extractionResult.duration,
      });

      systemLogger.info(`[ParallelExtractor] Completed in ${extractionResult.duration}ms`);

    } catch (error) {
      extractionResult.success = false;
      extractionResult.errors.push(`Extraction failed: ${error}`);
      extractionResult.duration = Date.now() - startTime;

      broadcastRegistrationError(taskId, String(error));
      systemLogger.error('[ParallelExtractor] Error:', error);
    } finally {
      this.isProcessing = false;
      this.currentTaskId = null;
      this.abortController = null;
    }

    return extractionResult;
  }

  // ============================================
  // 스킬 추출 (병렬)
  // ============================================

  private async extractAllSkills(
    htmlResources: DownloadedResource[],
    taskId: string,
    baseUrl: string,
    combinedCSS: string = ''
  ): Promise<(ExtractedSkill & { sourceUrl: string })[]> {
    const allSkills: (ExtractedSkill & { sourceUrl: string })[] = [];

    // Promise.allSettled로 병렬 실행 (실패해도 다른 것들은 계속)
    const extractionPromises = htmlResources.map(async (resource) => {
      try {
        const html = await fs.readFile(resource.localPath, 'utf-8');
        const extractor = new SkillExtractor(html, resource.originalUrl);

        // [P15-FIX] CSS 설정 - 실제 스타일 추출
        if (combinedCSS) {
          extractor.setCSS(combinedCSS);
        }

        const skills = extractor.extractAll();

        return skills
          .filter(s => s.reusabilityScore >= CONFIG.MIN_REUSABILITY_SCORE)
          .slice(0, CONFIG.MAX_ITEMS_PER_PAGE)
          .map(s => ({ ...s, sourceUrl: resource.originalUrl }));
      } catch (error) {
        systemLogger.warn(`[ParallelExtractor] Skill extraction failed for ${resource.originalUrl}:`, error);
        return [];
      }
    });

    const results = await Promise.allSettled(extractionPromises);

    for (const result of results) {
      if (result.status === 'fulfilled') {
        allSkills.push(...result.value);
      }
    }

    return allSkills;
  }

  // ============================================
  // 컴포넌트 추출 (병렬)
  // ============================================

  private async extractAllComponents(
    htmlResources: DownloadedResource[],
    taskId: string,
    combinedCSS: string = ''
  ): Promise<ExtractedComponent[]> {
    const allComponents: ExtractedComponent[] = [];

    const extractionPromises = htmlResources.map(async (resource) => {
      try {
        const html = await fs.readFile(resource.localPath, 'utf-8');
        const extractor = new ComponentExtractor(html, combinedCSS);
        const result = extractor.extract({
          minComplexity: 2,
          maxComplexity: 9,
          detectPatterns: true,
          minPatternCount: 2,
        });

        return result.components;
      } catch (error) {
        systemLogger.warn(`[ParallelExtractor] Component extraction failed for ${resource.originalUrl}:`, error);
        return [];
      }
    });

    const results = await Promise.allSettled(extractionPromises);

    for (const result of results) {
      if (result.status === 'fulfilled') {
        allComponents.push(...result.value);
      }
    }

    return allComponents;
  }

  // ============================================
  // 통합 형식 변환
  // ============================================

  private convertSkillsToUnified(
    skills: (ExtractedSkill & { sourceUrl: string })[],
    baseUrl: string
  ): UnifiedExtractedItem[] {
    return skills.map(skill => {
      const id = this.generateItemId(skill.html, 'skill');
      const fingerprint = this.generateFingerprint(skill.html, skill.css);

      return {
        id,
        name: skill.name,
        type: 'skill' as const,
        category: this.categorizeItem(skill.name, skill.html),
        tags: this.generateTags(skill),
        html: skill.html,
        css: skill.css,
        reusabilityScore: skill.reusabilityScore,
        sourceUrl: skill.sourceUrl || baseUrl,
        fingerprint,
        metadata: {
          extractedAt: new Date().toISOString(),
          extractorType: 'skill' as const,
          version: '1.0.0',
        },
      };
    });
  }

  private convertComponentsToUnified(
    components: ExtractedComponent[],
    baseUrl: string
  ): UnifiedExtractedItem[] {
    return components.map(comp => {
      const id = comp.id || this.generateItemId(comp.html, 'component');
      const fingerprint = this.generateFingerprint(comp.html, comp.css);

      return {
        id,
        name: comp.name,
        type: 'component' as const,
        category: comp.category,
        tags: comp.tags,
        html: comp.html,
        css: comp.css,
        reactCode: comp.reactCode,
        reusabilityScore: comp.metadata.complexity * 10, // 1-10 -> 10-100
        sourceUrl: baseUrl,
        fingerprint,
        metadata: {
          extractedAt: new Date().toISOString(),
          extractorType: 'component' as const,
          version: '1.0.0',
        },
      };
    });
  }

  // ============================================
  // AI 분석 (NCO 프로바이더 병렬 호출)
  // ============================================

  private async runParallelAIAnalysis(
    items: UnifiedExtractedItem[],
    taskId: string
  ): Promise<UnifiedExtractedItem[]> {
    // 상위 아이템만 AI 분석 (비용 절감)
    const topItems = items
      .sort((a, b) => b.reusabilityScore - a.reusabilityScore)
      .slice(0, 10);

    broadcastAIAnalysis({
      type: 'ai_analysis_started',
      taskId,
      data: { totalItems: topItems.length },
      timestamp: new Date().toISOString(),
    });

    // 각 아이템에 대해 여러 AI 프로바이더로 병렬 분석
    const analysisPromises = topItems.map(async (item, index) => {
      try {
        const aiResults = await this.analyzeWithNCOProviders(item, taskId);
        item.aiAnalysis = aiResults;

        // AI 분석 결과로 메타데이터 강화
        if (aiResults.length > 0) {
          const bestResult = aiResults.reduce((best, curr) =>
            curr.confidence > best.confidence ? curr : best
          );

          if (bestResult.suggestedCategory) {
            item.category = bestResult.suggestedCategory;
          }
          if (bestResult.suggestedTags.length > 0) {
            item.tags = [...new Set([...item.tags, ...bestResult.suggestedTags])];
          }
        }

        broadcastAIAnalysis({
          type: 'ai_analysis_progress',
          taskId,
          data: {
            itemId: item.id,
            itemName: item.name,
            processedItems: index + 1,
            totalItems: topItems.length,
            progress: Math.round(((index + 1) / topItems.length) * 100),
          },
          timestamp: new Date().toISOString(),
        });

      } catch (error) {
        systemLogger.warn(`[ParallelExtractor] AI analysis failed for ${item.name}:`, error);
      }
      return item;
    });

    await Promise.allSettled(analysisPromises);

    broadcastAIAnalysis({
      type: 'ai_analysis_complete',
      taskId,
      data: { totalItems: topItems.length },
      timestamp: new Date().toISOString(),
    });

    // 분석된 아이템들로 전체 목록 업데이트
    const itemMap = new Map(topItems.map(i => [i.id, i]));
    return items.map(item => itemMap.get(item.id) || item);
  }

  private async analyzeWithNCOProviders(
    item: UnifiedExtractedItem,
    taskId: string
  ): Promise<AIAnalysisResult[]> {
    const results: AIAnalysisResult[] = [];
    const providers = CONFIG.ENABLED_AI_PROVIDERS.slice(0, CONFIG.MAX_PARALLEL_AI_REQUESTS);

    const prompt = `다음 UI 컴포넌트를 분석해주세요:

이름: ${item.name}
타입: ${item.type}
HTML (처음 500자):
${item.html.substring(0, 500)}

다음 형식으로 응답해주세요:
1. 추천 카테고리: (hero, navigation, footer, card, button, form 등)
2. 추천 태그: (쉼표로 구분)
3. 사용 사례: (이 컴포넌트가 적합한 상황)
4. 품질 점수: (1-100)`;

    const analysisPromises = providers.map(async (provider) => {
      try {
        const response = await fetch(`${CONFIG.NCO_API_URL}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider,
            message: prompt,
            options: { maxTokens: 500, timeout: CONFIG.AI_ANALYSIS_TIMEOUT },
          }),
          signal: AbortSignal.timeout(CONFIG.AI_ANALYSIS_TIMEOUT),
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.response || data.content || '';

          return {
            provider,
            skillId: item.id,
            suggestedTags: this.extractTagsFromAIResponse(content),
            suggestedCategory: this.extractCategoryFromAIResponse(content),
            useCases: this.extractUseCasesFromAIResponse(content),
            similarPatterns: [],
            qualityScore: this.extractScoreFromAIResponse(content),
            confidence: 0.8,
          };
        }
      } catch (error) {
        // AI 분석 실패는 무시 (선택적 기능)
      }
      return null;
    });

    const settledResults = await Promise.allSettled(analysisPromises);

    for (const result of settledResults) {
      if (result.status === 'fulfilled' && result.value) {
        results.push(result.value);
      }
    }

    return results;
  }

  // ============================================
  // AI 응답 파싱 헬퍼
  // ============================================

  private extractTagsFromAIResponse(content: string): string[] {
    const tagMatch = content.match(/태그[:\s]*([^\n]+)/i);
    if (tagMatch) {
      return tagMatch[1].split(/[,\s]+/).filter(t => t.length > 1);
    }
    return [];
  }

  private extractCategoryFromAIResponse(content: string): string {
    const categoryMatch = content.match(/카테고리[:\s]*(\w+)/i);
    if (categoryMatch) {
      return categoryMatch[1].toLowerCase();
    }
    return 'unknown';
  }

  private extractUseCasesFromAIResponse(content: string): string[] {
    const useCaseMatch = content.match(/사용\s*사례[:\s]*([^\n]+)/i);
    if (useCaseMatch) {
      return [useCaseMatch[1].trim()];
    }
    return [];
  }

  private extractScoreFromAIResponse(content: string): number {
    const scoreMatch = content.match(/점수[:\s]*(\d+)/i);
    if (scoreMatch) {
      return Math.min(100, Math.max(0, parseInt(scoreMatch[1], 10)));
    }
    return 70;
  }

  // ============================================
  // 유틸리티 메서드
  // ============================================

  private generateItemId(html: string, type: string): string {
    const hash = crypto.createHash('md5').update(html).digest('hex').slice(0, 12);
    return `${type}-${hash}-${Date.now()}`;
  }

  private generateFingerprint(html: string, css: string): UnifiedExtractedItem['fingerprint'] {
    const contentHash = crypto.createHash('sha256')
      .update(html.replace(/\s+/g, ' ').trim())
      .digest('hex').slice(0, 16);

    const structureHash = crypto.createHash('sha256')
      .update(html.replace(/<[^>]*>/g, m => m.split(' ')[0] + '>'))
      .digest('hex').slice(0, 16);

    const combined = crypto.createHash('sha256')
      .update(contentHash + structureHash)
      .digest('hex').slice(0, 24);

    return { contentHash, structureHash, combined };
  }

  private categorizeItem(name: string, html: string): string {
    const lowerName = name.toLowerCase();
    const lowerHtml = html.toLowerCase();

    const categories: [string, string[]][] = [
      ['navigation', ['nav', 'menu', 'header']],
      ['hero', ['hero', 'banner', 'jumbotron']],
      ['footer', ['footer']],
      ['card', ['card', 'item', 'tile']],
      ['button', ['button', 'btn', 'cta']],
      ['form', ['form', 'input', 'contact']],
      ['pricing', ['pricing', 'price', 'plan']],
      ['testimonials', ['testimonial', 'review', 'quote']],
      ['features', ['feature', 'benefit', 'service']],
      ['gallery', ['gallery', 'portfolio', 'showcase']],
    ];

    for (const [category, keywords] of categories) {
      if (keywords.some(kw => lowerName.includes(kw) || lowerHtml.includes(kw))) {
        return category;
      }
    }

    return 'other';
  }

  private generateTags(skill: ExtractedSkill): string[] {
    const tags: string[] = [skill.type];
    const html = skill.html.toLowerCase();

    if (skill.dependencies.length > 0) {
      for (const dep of skill.dependencies) {
        if (dep.includes('swiper')) tags.push('carousel');
        if (dep.includes('gsap')) tags.push('animation');
        if (dep.includes('aos')) tags.push('scroll-animation');
      }
    }

    if (html.includes('video') || html.includes('youtube')) tags.push('video');
    if (html.includes('form')) tags.push('interactive');
    if (html.includes('flex') || html.includes('grid')) tags.push('modern-layout');

    return [...new Set(tags)];
  }

  private deduplicateItems(items: UnifiedExtractedItem[]): UnifiedExtractedItem[] {
    const seen = new Map<string, UnifiedExtractedItem>();

    for (const item of items) {
      const existingByFingerprint = seen.get(item.fingerprint.combined);

      if (!existingByFingerprint) {
        // Fingerprint DB에서 기존 항목 확인
        const dbEntry = this.fingerprintsDb.get(item.fingerprint.combined);
        if (!dbEntry) {
          seen.set(item.fingerprint.combined, item);
          this.fingerprintsDb.set(item.fingerprint.combined, {
            hash: item.fingerprint.combined,
            itemId: item.id,
          });
        }
      } else if (item.reusabilityScore > existingByFingerprint.reusabilityScore) {
        // 더 높은 점수의 아이템으로 교체
        seen.set(item.fingerprint.combined, item);
      }
    }

    return Array.from(seen.values());
  }

  private async saveItem(item: UnifiedExtractedItem): Promise<void> {
    const targetDir = item.type === 'skill' ? this.skillsDir : this.componentsDir;
    const filename = `${item.id}.json`;
    const filepath = path.join(targetDir, filename);

    item.metadata.registeredAt = new Date().toISOString();

    await fs.writeFile(filepath, JSON.stringify(item, null, 2), 'utf-8');

    // React 컴포넌트 파일 생성
    if (item.reactCode) {
      const componentPath = path.join(targetDir, `${item.id}.tsx`);
      await fs.writeFile(componentPath, item.reactCode, 'utf-8');
    }
  }

  private emitProgress(
    taskId: string,
    stage: ParallelExtractionStage,
    percentage: number,
    result: ParallelExtractionResult,
    currentItem?: string
  ): void {
    const progress: Partial<ParallelExtractionProgress> = {
      taskId,
      stage,
      percentage,
      skillsExtracted: result.statistics.skillsExtracted,
      componentsExtracted: result.statistics.componentsExtracted,
      aiAnalysisCount: result.statistics.aiAnalyzed,
      currentItem,
    };

    broadcastRegistrationProgress(taskId, {
      stage,
      percentage,
      currentItem,
      totalItems: result.statistics.totalExtracted,
      processedItems: result.items.length,
      skippedDuplicates: result.statistics.duplicatesRemoved,
    });

    this.emit('progress', progress);
  }

  // ============================================
  // 파일 시스템 메서드
  // ============================================

  private async ensureDirectories(): Promise<void> {
    await fs.mkdir(this.skillsDir, { recursive: true });
    await fs.mkdir(this.componentsDir, { recursive: true });
    await fs.mkdir(path.dirname(this.registryPath), { recursive: true });
  }

  private async loadFingerprintsDb(): Promise<void> {
    try {
      const content = await fs.readFile(this.fingerprintsPath, 'utf-8');
      const data = JSON.parse(content);
      this.fingerprintsDb = new Map(Object.entries(data));
    } catch {
      this.fingerprintsDb = new Map();
    }
  }

  private async saveFingerprintsDb(): Promise<void> {
    const data = Object.fromEntries(this.fingerprintsDb);
    await fs.writeFile(this.fingerprintsPath, JSON.stringify(data, null, 2), 'utf-8');
  }

  // ============================================
  // 공개 API
  // ============================================

  isCurrentlyProcessing(): boolean {
    return this.isProcessing;
  }

  getCurrentTaskId(): string | null {
    return this.currentTaskId;
  }

  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
  }
}

// ============================================
// 싱글톤 인스턴스
// ============================================

let orchestratorInstance: ParallelExtractionOrchestrator | null = null;

export function getParallelExtractionOrchestrator(baseDir?: string): ParallelExtractionOrchestrator {
  if (!orchestratorInstance) {
    orchestratorInstance = new ParallelExtractionOrchestrator(baseDir);
  }
  return orchestratorInstance;
}

/**
 * 다운로드 결과에서 병렬 추출 실행 (편의 함수)
 */
export async function extractParallelFromDownload(
  result: DownloadResult,
  baseDir?: string
): Promise<ParallelExtractionResult> {
  const orchestrator = getParallelExtractionOrchestrator(baseDir);
  return orchestrator.extractParallel(result);
}

export default ParallelExtractionOrchestrator;
