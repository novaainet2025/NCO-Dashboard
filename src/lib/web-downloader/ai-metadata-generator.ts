/**
import { Map } from 'lucide-react';

 * AI Metadata Generator
 * NCO AI를 사용한 스킬/컴포넌트 메타데이터 자동 생성
 *
 * 기능:
 * 1. HTML 분석을 통한 컴포넌트 이름 추천
 * 2. 설명 자동 생성
 * 3. 태그 추천
 * 4. 카테고리 분류
 * 5. 사용 사례 제안
 */

import type { ExtractedSkill } from './skill-extractor';

import { systemLogger } from '../logger';
// ============================================
// 타입 정의
// ============================================

export interface AIGeneratedMetadata {
  name: string;
  description: string;
  tags: string[];
  category: string;
  confidence: number;
  suggestedUseCases: string[];
}

export interface MetadataGenerationOptions {
  useNCO?: boolean;       // NCO AI 사용 여부 (기본: true)
  provider?: string;      // AI 제공자 (기본: 'gemini')
  timeout?: number;       // 타임아웃 (기본: 30초)
  fallbackToRules?: boolean; // NCO 실패 시 규칙 기반 폴백 (기본: true)
}

// ============================================
// 상수
// ============================================

const NCO_API_URL = 'http://localhost:6200';
const DEFAULT_TIMEOUT = 30000;

// 카테고리 키워드 매핑
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  navigation: ['nav', 'menu', 'header', 'navbar', 'sidebar', 'breadcrumb'],
  footer: ['footer', 'copyright', 'bottom'],
  hero: ['hero', 'banner', 'jumbotron', 'splash', 'intro'],
  cards: ['card', 'tile', 'item', 'box', 'panel'],
  forms: ['form', 'input', 'contact', 'subscribe', 'login', 'signup'],
  buttons: ['button', 'btn', 'cta', 'action'],
  modals: ['modal', 'popup', 'dialog', 'overlay', 'lightbox'],
  sliders: ['slider', 'carousel', 'swiper', 'gallery'],
  features: ['feature', 'benefit', 'service', 'solution'],
  testimonials: ['testimonial', 'review', 'quote', 'feedback'],
  pricing: ['pricing', 'price', 'plan', 'tier'],
  about: ['team', 'about', 'staff', 'member', 'profile'],
  gallery: ['gallery', 'portfolio', 'showcase', 'work'],
  stats: ['stat', 'counter', 'number', 'metric'],
  faq: ['faq', 'accordion', 'question', 'answer'],
  cta: ['cta', 'call-to-action', 'signup', 'subscribe'],
};

// 태그 키워드 매핑
const TAG_KEYWORDS: Record<string, string[]> = {
  animated: ['data-aos', 'gsap', 'animate', 'motion', 'transition'],
  responsive: ['media', 'responsive', 'mobile', 'tablet', 'desktop'],
  interactive: ['click', 'hover', 'focus', 'toggle', 'dropdown'],
  video: ['video', 'youtube', 'vimeo', 'player'],
  form: ['form', 'input', 'textarea', 'select', 'checkbox'],
  slider: ['swiper', 'slick', 'carousel', 'slide'],
  dark: ['dark', 'night', 'theme-dark'],
  light: ['light', 'bright', 'theme-light'],
  gradient: ['gradient', 'linear-gradient', 'radial-gradient'],
  icon: ['icon', 'svg', 'fa-', 'lucide', 'heroicon'],
  image: ['img', 'image', 'picture', 'photo'],
  grid: ['grid', 'flexbox', 'flex', 'layout'],
  shadow: ['shadow', 'drop-shadow', 'box-shadow'],
  rounded: ['rounded', 'radius', 'circle', 'pill'],
};

// ============================================
// AIMetadataGenerator 클래스
// ============================================

export class AIMetadataGenerator {
  private options: MetadataGenerationOptions;

  constructor(options: MetadataGenerationOptions = {}) {
    this.options = {
      useNCO: true,
      provider: 'gemini',
      timeout: DEFAULT_TIMEOUT,
      fallbackToRules: true,
      ...options,
    };
  }

  /**
   * 스킬에 대한 AI 메타데이터 생성
   */
  async generateMetadata(skill: ExtractedSkill): Promise<AIGeneratedMetadata> {
    // NCO AI 사용 시도
    if (this.options.useNCO) {
      try {
        const ncoMetadata = await this.generateWithNCO(skill);
        if (ncoMetadata) {
          return ncoMetadata;
        }
      } catch (error) {
        systemLogger.warn('[AIMetadataGenerator] NCO generation failed, falling back to rules:', error);
      }
    }

    // 폴백: 규칙 기반 생성
    if (this.options.fallbackToRules) {
      return this.generateWithRules(skill);
    }

    // 기본값 반환
    return this.getDefaultMetadata(skill);
  }

  /**
   * NCO AI를 사용한 메타데이터 생성
   */
  private async generateWithNCO(skill: ExtractedSkill): Promise<AIGeneratedMetadata | null> {
    const prompt = this.buildPrompt(skill);

    try {
      // NCO Gateway가 실행 중인지 확인
      const healthResponse = await fetch(`${NCO_API_URL}/health`, {
        signal: AbortSignal.timeout(5000),
      });

      if (!healthResponse.ok) {
        return null;
      }

      // NCO Task 생성
      const taskResponse = await fetch(`${NCO_API_URL}/api/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: this.options.provider,
          prompt,
          options: {
            maxTokens: 1000,
            temperature: 0.3,
          },
        }),
        signal: AbortSignal.timeout(this.options.timeout || DEFAULT_TIMEOUT),
      });

      if (!taskResponse.ok) {
        return null;
      }

      const taskData = await taskResponse.json();
      const taskId = taskData.taskId;

      // 결과 폴링
      const result = await this.pollTaskResult(taskId);
      if (!result) {
        return null;
      }

      // 응답 파싱
      return this.parseNCOResponse(result, skill);
    } catch (error) {
      systemLogger.warn('[AIMetadataGenerator] NCO request failed:', error);
      return null;
    }
  }

  /**
   * 프롬프트 빌드
   */
  private buildPrompt(skill: ExtractedSkill): string {
    // HTML 샘플 (최대 2000자)
    const htmlSample = skill.html.substring(0, 2000);
    const cssSample = skill.css.substring(0, 500);

    return `Analyze this HTML component and generate metadata in JSON format:

HTML:
\`\`\`html
${htmlSample}
\`\`\`

CSS (partial):
\`\`\`css
${cssSample}
\`\`\`

Current name: ${skill.name}
Type: ${skill.type}
Dependencies: ${skill.dependencies.join(', ') || 'none'}

Please respond with JSON only:
{
  "name": "PascalCase component name",
  "description": "Brief description of what this component does (1-2 sentences)",
  "tags": ["tag1", "tag2", "tag3"],
  "category": "one of: navigation, footer, hero, cards, forms, buttons, modals, sliders, features, testimonials, pricing, about, gallery, stats, faq, cta, other",
  "suggestedUseCases": ["use case 1", "use case 2"]
}`;
  }

  /**
   * Task 결과 폴링
   */
  private async pollTaskResult(taskId: string, maxWait: number = 30000): Promise<string | null> {
    const startTime = Date.now();
    const pollInterval = 500;

    while (Date.now() - startTime < maxWait) {
      try {
        const response = await fetch(`${NCO_API_URL}/api/tasks/${taskId}`, {
          signal: AbortSignal.timeout(5000),
        });

        if (!response.ok) {
          await this.sleep(pollInterval);
          continue;
        }

        const data = await response.json();

        if (data.status === 'completed' && data.response) {
          return data.response;
        }

        if (data.status === 'failed') {
          return null;
        }

        await this.sleep(pollInterval);
      } catch {
        await this.sleep(pollInterval);
      }
    }

    return null;
  }

  /**
   * NCO 응답 파싱
   */
  private parseNCOResponse(response: string, skill: ExtractedSkill): AIGeneratedMetadata | null {
    try {
      // JSON 블록 추출
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return null;
      }

      const parsed = JSON.parse(jsonMatch[0]);

      return {
        name: this.sanitizeName(parsed.name) || skill.name,
        description: parsed.description || `${skill.type} component`,
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 10) : [],
        category: this.validateCategory(parsed.category) || 'other',
        confidence: 0.85, // NCO 생성 시 신뢰도
        suggestedUseCases: Array.isArray(parsed.suggestedUseCases)
          ? parsed.suggestedUseCases.slice(0, 5)
          : [],
      };
    } catch (error) {
      systemLogger.warn('[AIMetadataGenerator] Failed to parse NCO response:', error);
      return null;
    }
  }

  /**
   * 규칙 기반 메타데이터 생성
   */
  private generateWithRules(skill: ExtractedSkill): AIGeneratedMetadata {
    const html = skill.html.toLowerCase();
    const name = skill.name.toLowerCase();

    // 카테고리 감지
    let category = 'other';
    let maxMatches = 0;

    for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      const matches = keywords.filter(kw => name.includes(kw) || html.includes(kw)).length;
      if (matches > maxMatches) {
        maxMatches = matches;
        category = cat;
      }
    }

    // 태그 생성
    const tags: string[] = [skill.type];

    for (const [tag, keywords] of Object.entries(TAG_KEYWORDS)) {
      if (keywords.some(kw => html.includes(kw))) {
        tags.push(tag);
      }
    }

    // 의존성 기반 태그
    for (const dep of skill.dependencies) {
      if (dep.includes('swiper')) tags.push('swiper');
      if (dep.includes('gsap')) tags.push('gsap');
      if (dep.includes('aos')) tags.push('aos');
      if (dep.includes('lottie')) tags.push('lottie');
    }

    // 설명 생성
    const description = this.generateDescription(skill, category);

    // 사용 사례 생성
    const useCases = this.generateUseCases(category);

    return {
      name: skill.name,
      description,
      tags: [...new Set(tags)].slice(0, 10),
      category,
      confidence: 0.6, // 규칙 기반 신뢰도
      suggestedUseCases: useCases,
    };
  }

  /**
   * 설명 생성
   */
  private generateDescription(skill: ExtractedSkill, category: string): string {
    const typeLabel = {
      component: 'UI component',
      section: 'page section',
      widget: 'interactive widget',
      utility: 'utility element',
    }[skill.type] || 'element';

    const categoryLabel = {
      navigation: 'for site navigation',
      footer: 'for page footer',
      hero: 'for hero/banner sections',
      cards: 'for displaying content cards',
      forms: 'for user input forms',
      buttons: 'for call-to-action buttons',
      modals: 'for modal dialogs',
      sliders: 'for image/content sliders',
      features: 'for showcasing features',
      testimonials: 'for customer testimonials',
      pricing: 'for pricing plans',
      about: 'for team/about sections',
      gallery: 'for image galleries',
      stats: 'for statistics display',
      faq: 'for FAQ sections',
      cta: 'for call-to-action sections',
    }[category] || '';

    const scoreLabel =
      skill.reusabilityScore >= 80
        ? 'Highly reusable'
        : skill.reusabilityScore >= 60
          ? 'Moderately reusable'
          : 'Basic';

    return `${scoreLabel} ${typeLabel} ${categoryLabel}. Extracted from ${skill.metadata.originalPath || 'web page'}.`;
  }

  /**
   * 사용 사례 생성
   */
  private generateUseCases(category: string): string[] {
    const useCaseMap: Record<string, string[]> = {
      navigation: ['Main site navigation', 'Mobile menu', 'Secondary navigation'],
      footer: ['Site footer with links', 'Contact information', 'Newsletter signup'],
      hero: ['Landing page hero', 'Product showcase', 'Welcome banner'],
      cards: ['Product cards', 'Blog post previews', 'Service listings'],
      forms: ['Contact forms', 'Login/signup forms', 'Newsletter subscriptions'],
      buttons: ['Primary actions', 'Form submissions', 'Navigation links'],
      modals: ['Confirmation dialogs', 'Image lightboxes', 'Form popups'],
      sliders: ['Image galleries', 'Testimonial carousels', 'Product showcases'],
      features: ['Service highlights', 'Product features', 'Key benefits'],
      testimonials: ['Customer reviews', 'Case studies', 'Social proof'],
      pricing: ['Pricing tables', 'Plan comparisons', 'Subscription options'],
      about: ['Team members', 'Company history', 'Mission statements'],
      gallery: ['Portfolio displays', 'Photo galleries', 'Work samples'],
      stats: ['Achievement counters', 'Performance metrics', 'Key statistics'],
      faq: ['Common questions', 'Help sections', 'Knowledge base'],
      cta: ['Email signups', 'Free trials', 'Contact requests'],
    };

    return useCaseMap[category] || ['General purpose component'];
  }

  /**
   * 기본 메타데이터
   */
  private getDefaultMetadata(skill: ExtractedSkill): AIGeneratedMetadata {
    return {
      name: skill.name,
      description: `${skill.type} component`,
      tags: [skill.type],
      category: 'other',
      confidence: 0.3,
      suggestedUseCases: ['General purpose'],
    };
  }

  /**
   * 이름 정제
   */
  private sanitizeName(name: string): string {
    if (!name) return '';
    // PascalCase 변환
    return name
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  /**
   * 카테고리 검증
   */
  private validateCategory(category: string): string | null {
    const validCategories = Object.keys(CATEGORY_KEYWORDS);
    if (validCategories.includes(category)) {
      return category;
    }
    return null;
  }

  /**
   * Sleep 유틸리티
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================
// 팩토리 함수
// ============================================

/**
 * AI 메타데이터 생성기 생성
 */
export function createMetadataGenerator(
  options?: MetadataGenerationOptions
): AIMetadataGenerator {
  return new AIMetadataGenerator(options);
}

/**
 * 스킬에 대한 메타데이터 생성 (편의 함수)
 */
export async function generateSkillMetadata(
  skill: ExtractedSkill,
  options?: MetadataGenerationOptions
): Promise<AIGeneratedMetadata> {
  const generator = new AIMetadataGenerator(options);
  return generator.generateMetadata(skill);
}

/**
 * 여러 스킬에 대한 메타데이터 일괄 생성
 */
export async function generateBatchMetadata(
  skills: ExtractedSkill[],
  options?: MetadataGenerationOptions
): Promise<Map<string, AIGeneratedMetadata>> {
  const generator = new AIMetadataGenerator(options);
  const results = new Map<string, AIGeneratedMetadata>();

  for (const skill of skills) {
    const metadata = await generator.generateMetadata(skill);
    results.set(skill.name, metadata);
  }

  return results;
}

export default AIMetadataGenerator;
