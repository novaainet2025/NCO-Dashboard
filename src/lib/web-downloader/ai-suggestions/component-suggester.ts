/**
import { Replace, Target } from 'lucide-react';

 * Component Suggester - AI-based Component Matching
 *
 * 선택한 요소와 유사한 저장된 컴포넌트를 찾아 제안
 * NCO 백엔드와 통합하여 AI 기반 분석 수행
 */

import type {
  ComponentMatch,
  ComponentSuggestion,
  ComponentSuggestionRequest,
  ComponentSuggestionResponse,
  NCOAIRequest,
  NCOAIResponse,
} from './types';
import type { AIProvider } from '../../../types/ai-provider';

import { systemLogger } from '../../logger';
// ============================================
// Constants
// ============================================

const NCO_API_BASE = 'http://localhost:6200';
const SIMILARITY_THRESHOLD = 0.3;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5분 캐시
const DEBOUNCE_DELAY_MS = 300; // 300ms 디바운스

// ============================================
// Cache Implementation
// ============================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  hash: string;
}

/**
 * LRU (Least Recently Used) 캐시 구현
 * - 최근 사용 항목 우선 유지
 * - TTL 만료 항목 자동 제거
 */
class SuggestionCache {
  private cache: Map<string, CacheEntry<ComponentSuggestionResponse>> = new Map();
  private maxSize = 100;
  private accessOrder: string[] = []; // LRU 추적용

  private hashRequest(html: string): string {
    // 간단한 해시 함수
    let hash = 0;
    for (let i = 0; i < html.length; i++) {
      const char = html.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * LRU 접근 순서 업데이트
   */
  private updateAccessOrder(hash: string): void {
    const index = this.accessOrder.indexOf(hash);
    if (index > -1) {
      this.accessOrder.splice(index, 1);
    }
    this.accessOrder.push(hash);
  }

  /**
   * LRU 기반으로 가장 오래된 항목 제거
   */
  private evictLRU(): void {
    while (this.cache.size >= this.maxSize && this.accessOrder.length > 0) {
      const lruKey = this.accessOrder.shift();
      if (lruKey) {
        this.cache.delete(lruKey);
      }
    }
  }

  get(html: string): ComponentSuggestionResponse | null {
    const hash = this.hashRequest(html);
    const entry = this.cache.get(hash);

    if (!entry) return null;

    // TTL 확인
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
      this.cache.delete(hash);
      this.accessOrder = this.accessOrder.filter(h => h !== hash);
      return null;
    }

    // LRU: 접근 순서 업데이트 (가장 최근으로)
    this.updateAccessOrder(hash);

    return entry.data;
  }

  set(html: string, data: ComponentSuggestionResponse): void {
    const hash = this.hashRequest(html);

    // 캐시 크기 제한 - LRU 기반 제거
    this.evictLRU();

    this.cache.set(hash, {
      data,
      timestamp: Date.now(),
      hash,
    });

    // LRU 접근 순서 업데이트
    this.updateAccessOrder(hash);
  }

  clear(): void {
    this.cache.clear();
    this.accessOrder = [];
  }

  getStats(): { size: number; maxSize: number; hitRate?: number } {
    return { size: this.cache.size, maxSize: this.maxSize };
  }

  /**
   * 만료된 항목 정리
   */
  prune(): number {
    const now = Date.now();
    let pruned = 0;

    for (const [hash, entry] of this.cache) {
      if (now - entry.timestamp > CACHE_TTL_MS) {
        this.cache.delete(hash);
        this.accessOrder = this.accessOrder.filter(h => h !== hash);
        pruned++;
      }
    }

    return pruned;
  }
}

// ============================================
// Debounce Utility
// ============================================

function debounce<T extends (...args: Parameters<T>) => ReturnType<T>>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => Promise<Awaited<ReturnType<T>>> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let pendingPromise: {
    resolve: (value: Awaited<ReturnType<T>>) => void;
    reject: (reason?: unknown) => void;
  } | null = null;

  return (...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    return new Promise((resolve, reject) => {
      pendingPromise = { resolve, reject };

      timeoutId = setTimeout(async () => {
        try {
          const result = await fn(...args);
          pendingPromise?.resolve(result as Awaited<ReturnType<T>>);
        } catch (error) {
          pendingPromise?.reject(error);
        }
      }, delay);
    });
  };
}

// ============================================
// Component Suggester Class
// ============================================

export class ComponentSuggester {
  private savedComponents: Map<string, SavedComponent> = new Map();
  private preferredProvider: string = 'gemini';
  private cache: SuggestionCache = new SuggestionCache();
  private debouncedSuggest: (request: ComponentSuggestionRequest) => Promise<ComponentSuggestionResponse>;

  constructor(options?: { provider?: string }) {
    if (options?.provider) {
      this.preferredProvider = options.provider;
    }

    // 디바운스된 suggestComponents 메서드 생성
    this.debouncedSuggest = debounce<(request: ComponentSuggestionRequest) => Promise<ComponentSuggestionResponse>>(
      this._suggestComponentsInternal.bind(this),
      DEBOUNCE_DELAY_MS
    );
  }

  /**
   * 캐시 통계 조회
   */
  getCacheStats(): { size: number; maxSize: number } {
    return this.cache.getStats();
  }

  /**
   * 캐시 클리어
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * 리소스 정리 (메모리 누수 방지)
   */
  destroy(): void {
    this.cache.clear();
    this.savedComponents.clear();
    systemLogger.info('[ComponentSuggester] Destroyed');
  }

  /**
   * 저장된 컴포넌트 로드
   */
  async loadSavedComponents(): Promise<void> {
    try {
      const response = await fetch('/api/downloader/components');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.components)) {
          this.savedComponents.clear();
          for (const comp of data.components) {
            this.savedComponents.set(comp.id, comp);
          }
        }
      }
    } catch (error) {
      systemLogger.warn('[ComponentSuggester] Failed to load components:', error);
    }
  }

  /**
   * 컴포넌트 매칭 제안 (캐시 + 디바운스 적용)
   */
  async suggestComponents(
    request: ComponentSuggestionRequest
  ): Promise<ComponentSuggestionResponse> {
    // 1. 캐시 확인
    const cached = this.cache.get(request.html);
    if (cached) {
      systemLogger.info('[ComponentSuggester] Cache hit');
      return { ...cached, processingTime: 0 };
    }

    // 2. 디바운스된 내부 메서드 호출
    return this.debouncedSuggest(request);
  }

  /**
   * 내부 컴포넌트 매칭 로직
   */
  private async _suggestComponentsInternal(
    request: ComponentSuggestionRequest
  ): Promise<ComponentSuggestionResponse> {
    const startTime = Date.now();

    // 저장된 컴포넌트가 없으면 로드
    if (this.savedComponents.size === 0) {
      await this.loadSavedComponents();
    }

    const suggestions: ComponentSuggestion[] = [];

    // 1. 구조적 유사도 계산 (빠른 필터링)
    const structuralMatches = this.findStructuralMatches(request.html);

    // 2. AI 기반 의미적 분석 (선택적)
    let aiAnalysis: AIAnalysisResult | null = null;
    if (structuralMatches.length > 0) {
      try {
        aiAnalysis = await this.analyzeWithAI(request.html, structuralMatches);
      } catch (error) {
        systemLogger.warn('[ComponentSuggester] AI analysis failed:', error);
      }
    }

    // 3. 결과 병합
    const matches: ComponentMatch[] = structuralMatches.map((match) => {
      const aiMatch = aiAnalysis?.matches.find((m) => m.componentId === match.componentId);
      return {
        ...match,
        similarity: aiMatch ? (match.similarity + aiMatch.similarity) / 2 : match.similarity,
        matchReasons: [...match.matchReasons, ...(aiMatch?.matchReasons || [])],
      };
    });

    // 유사도 순으로 정렬
    matches.sort((a, b) => b.similarity - a.similarity);

    if (matches.length > 0) {
      suggestions.push({
        targetSelector: extractSelector(request.html),
        targetHtml: request.html,
        matches: matches.slice(0, 5), // 상위 5개만
        aiReasoning: aiAnalysis?.reasoning,
        confidence: matches[0]?.similarity || 0,
      });
    }

    const result: ComponentSuggestionResponse = {
      suggestions,
      processingTime: Date.now() - startTime,
      provider: aiAnalysis ? this.preferredProvider : 'local',
    };

    // 4. 캐시에 저장
    this.cache.set(request.html, result);

    return result;
  }

  /**
   * 구조적 유사도 기반 매칭
   */
  private findStructuralMatches(html: string): ComponentMatch[] {
    const matches: ComponentMatch[] = [];
    const targetFeatures = extractFeatures(html);

    for (const [id, component] of this.savedComponents) {
      const componentFeatures = extractFeatures(component.html);
      const similarity = calculateSimilarity(targetFeatures, componentFeatures);

      if (similarity >= SIMILARITY_THRESHOLD) {
        const matchReasons: string[] = [];

        // 매칭 이유 분석
        if (targetFeatures.tagName === componentFeatures.tagName) {
          matchReasons.push(`동일한 태그 (${targetFeatures.tagName})`);
        }
        if (targetFeatures.hasChildren === componentFeatures.hasChildren) {
          matchReasons.push('유사한 구조');
        }
        if (
          targetFeatures.classPatterns.some((c) => componentFeatures.classPatterns.includes(c))
        ) {
          matchReasons.push('공통 클래스 패턴');
        }

        matches.push({
          componentId: id,
          componentName: component.name,
          similarity,
          matchReasons,
          thumbnail: component.thumbnail,
          category: component.category || 'uncategorized',
          tags: component.tags || [],
        });
      }
    }

    return matches;
  }

  /**
   * NCO AI를 통한 의미적 분석
   */
  private async analyzeWithAI(
    html: string,
    candidates: ComponentMatch[]
  ): Promise<AIAnalysisResult> {
    const prompt = `분석할 HTML 요소:
\`\`\`html
${html}
\`\`\`

후보 컴포넌트:
${candidates
  .slice(0, 5)
  .map(
    (c, i) => `${i + 1}. ${c.componentName} (ID: ${c.componentId})
   - 카테고리: ${c.category}
   - 현재 유사도: ${(c.similarity * 100).toFixed(1)}%`
  )
  .join('\n')}

JSON 형식으로 응답:
{
  "matches": [
    {"componentId": "...", "similarity": 0.0-1.0, "matchReasons": ["이유1", "이유2"]}
  ],
  "reasoning": "분석 설명"
}`;

    try {
      const response = await this.callNCOAI({
        provider: this.preferredProvider as AIProvider,
        prompt,
        maxTokens: 1000,
        temperature: 0.3,
      });

      if (response.success) {
        const parsed = parseJSONResponse(response.response) as {
          matches?: Array<{ componentId: string; similarity: number; matchReasons: string[] }>;
          reasoning?: string;
        };
        return {
          matches: parsed.matches || [],
          reasoning: parsed.reasoning || '',
        };
      }
    } catch (error) {
      systemLogger.warn('[ComponentSuggester] NCO AI call failed:', error);
    }

    return { matches: [], reasoning: '' };
  }

  /**
   * NCO 백엔드 AI 호출
   */
  private async callNCOAI(request: NCOAIRequest): Promise<NCOAIResponse> {
    try {
      const token = typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_NCO_API_TOKEN?: string } }).env?.VITE_NCO_API_TOKEN;
      const response = await fetch(`${NCO_API_BASE}/api/chat/individual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          provider: request.provider,
          message: request.prompt,
          options: {
            maxTokens: request.maxTokens,
            temperature: request.temperature,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`NCO API error: ${response.status}`);
      }

      const data = await response.json();
      return {
        success: true,
        response: data.response || data.message || '',
        provider: request.provider,
        usage: data.usage,
      };
    } catch (error) {
      return {
        success: false,
        response: '',
        provider: request.provider,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * 원클릭 컴포넌트 교체
   */
  async replaceWithComponent(
    targetSelector: string,
    componentId: string,
    iframeDocument: Document
  ): Promise<boolean> {
    const component = this.savedComponents.get(componentId);
    if (!component) {
      systemLogger.error('[ComponentSuggester] Component not found:', componentId);
      return false;
    }

    const targetElement = iframeDocument.querySelector(targetSelector);
    if (!targetElement) {
      systemLogger.error('[ComponentSuggester] Target element not found:', targetSelector);
      return false;
    }

    try {
      // 컴포넌트 HTML로 교체
      targetElement.outerHTML = component.html;

      // 스타일 적용 (있는 경우)
      if (component.css) {
        const styleId = `component-style-${componentId}`;
        let styleEl = iframeDocument.getElementById(styleId);
        if (!styleEl) {
          styleEl = iframeDocument.createElement('style');
          styleEl.id = styleId;
          iframeDocument.head.appendChild(styleEl);
        }
        styleEl.textContent = component.css;
      }

      return true;
    } catch (error) {
      systemLogger.error('[ComponentSuggester] Replace failed:', error);
      return false;
    }
  }
}

// ============================================
// Helper Types
// ============================================

interface SavedComponent {
  id: string;
  name: string;
  html: string;
  css?: string;
  thumbnail?: string;
  category?: string;
  tags?: string[];
}

interface AIAnalysisResult {
  matches: Array<{
    componentId: string;
    similarity: number;
    matchReasons: string[];
  }>;
  reasoning: string;
}

interface Features {
  tagName: string;
  classPatterns: string[];
  hasChildren: boolean;
  childCount: number;
  textContent: boolean;
  hasImages: boolean;
  hasLinks: boolean;
  hasInputs: boolean;
}

// ============================================
// Helper Functions
// ============================================

function extractFeatures(html: string): Features {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild as Element;

  if (!root) {
    return {
      tagName: 'div',
      classPatterns: [],
      hasChildren: false,
      childCount: 0,
      textContent: false,
      hasImages: false,
      hasLinks: false,
      hasInputs: false,
    };
  }

  const firstChild = root.firstElementChild || root;
  const classes = Array.from(firstChild.classList);
  const classPatterns = classes.map((c) => {
    // 클래스 패턴 추출 (예: btn-primary -> btn, card-header -> card)
    const parts = c.split(/[-_]/);
    return parts[0];
  });

  return {
    tagName: firstChild.tagName.toLowerCase(),
    classPatterns: [...new Set(classPatterns)],
    hasChildren: firstChild.children.length > 0,
    childCount: firstChild.children.length,
    textContent: (firstChild.textContent?.trim().length || 0) > 0,
    hasImages: firstChild.querySelectorAll('img').length > 0,
    hasLinks: firstChild.querySelectorAll('a').length > 0,
    hasInputs: firstChild.querySelectorAll('input, textarea, select').length > 0,
  };
}

function calculateSimilarity(a: Features, b: Features): number {
  let score = 0;
  let total = 0;

  // 태그 이름 (가중치 높음)
  total += 3;
  if (a.tagName === b.tagName) score += 3;

  // 클래스 패턴
  total += 2;
  const commonClasses = a.classPatterns.filter((c) => b.classPatterns.includes(c));
  const maxClasses = Math.max(a.classPatterns.length, b.classPatterns.length);
  if (maxClasses > 0) {
    score += (commonClasses.length / maxClasses) * 2;
  }

  // 자식 요소
  total += 1;
  if (a.hasChildren === b.hasChildren) score += 1;

  // 자식 수
  total += 1;
  const childDiff = Math.abs(a.childCount - b.childCount);
  if (childDiff === 0) score += 1;
  else if (childDiff <= 2) score += 0.5;

  // 콘텐츠 유형
  total += 1;
  if (a.textContent === b.textContent) score += 0.5;
  if (a.hasImages === b.hasImages) score += 0.5;

  total += 1;
  if (a.hasLinks === b.hasLinks) score += 0.5;
  if (a.hasInputs === b.hasInputs) score += 0.5;

  return score / total;
}

function extractSelector(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const el = doc.body.firstElementChild?.firstElementChild;

  if (!el) return 'unknown';

  const tag = el.tagName.toLowerCase();
  const id = el.id ? `#${el.id}` : '';
  const classes = Array.from(el.classList)
    .slice(0, 2)
    .map((c) => `.${c}`)
    .join('');

  return `${tag}${id}${classes}` || tag;
}

function parseJSONResponse(text: string): Record<string, unknown> {
  try {
    // JSON 블록 추출
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch {
    // ignore
  }
  return {};
}

// ============================================
// Singleton Export
// ============================================

export const componentSuggester = new ComponentSuggester();

export default ComponentSuggester;
