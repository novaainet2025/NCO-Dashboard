/**
import { Type } from 'lucide-react';

 * Skill/Component Extractor
 * NCO AI 합의 기반 설계:
 * - React 컴포넌트 패턴 인식
 * - 재사용 가능한 UI 요소 식별
 * - CSS 모듈 분리
 * - 메타데이터 생성
 */

import * as cheerio from 'cheerio';
import type { Element, AnyNode } from 'domhandler';

// Type guard to check if a node is an Element
function isElement(node: AnyNode): node is Element {
  return node.type === 'tag';
}

// 추출된 스킬/컴포넌트 인터페이스
export interface ExtractedSkill {
  name: string;
  type: 'component' | 'section' | 'widget' | 'utility';
  html: string;
  css: string;
  dependencies: string[];
  props: SkillProp[];
  reusabilityScore: number;
  metadata: SkillMetadata;
}

export interface SkillProp {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface SkillMetadata {
  originalPath?: string;
  extractedAt: string;
  version: string;
  description?: string;
  usageExamples?: string[];
  screenshot?: string;
}

// 컴포넌트 패턴 정의
interface ComponentPattern {
  name: string;
  selector: string;
  type: ExtractedSkill['type'];
  baseScore: number;
}

/**
 * 스킬/컴포넌트 추출기
 */
export class SkillExtractor {
  private html: string;
  private $: cheerio.CheerioAPI;
  private baseUrl: string;
  private cssRules: Map<string, string> = new Map();
  private rawCSS: string = '';

  // 일반적인 UI 컴포넌트 패턴
  private static readonly COMPONENT_PATTERNS: ComponentPattern[] = [
    // 네비게이션
    { name: 'Navigation', selector: 'nav, [role="navigation"], .nav, .navbar, header nav', type: 'component', baseScore: 80 },
    { name: 'Header', selector: 'header, .header, [role="banner"]', type: 'section', baseScore: 75 },
    { name: 'Footer', selector: 'footer, .footer, [role="contentinfo"]', type: 'section', baseScore: 75 },

    // 카드 컴포넌트
    { name: 'Card', selector: '.card, [class*="card"], article.item', type: 'component', baseScore: 85 },
    { name: 'ProductCard', selector: '.product-card, .product, [class*="product-item"]', type: 'component', baseScore: 80 },

    // 버튼
    { name: 'Button', selector: 'button, .btn, [class*="button"], a.btn', type: 'component', baseScore: 90 },
    { name: 'CTA', selector: '.cta, [class*="call-to-action"], [class*="cta-"]', type: 'component', baseScore: 85 },

    // 폼 요소
    { name: 'Form', selector: 'form, .form, [class*="contact-form"]', type: 'component', baseScore: 70 },
    { name: 'Input', selector: 'input[type="text"], input[type="email"], .input, [class*="form-input"]', type: 'utility', baseScore: 85 },

    // 모달/팝업
    { name: 'Modal', selector: '.modal, [class*="modal"], [class*="popup"], [class*="dialog"]', type: 'component', baseScore: 80 },

    // 슬라이더/캐러셀
    { name: 'Carousel', selector: '.carousel, .slider, .swiper, [class*="slideshow"]', type: 'widget', baseScore: 75 },

    // 탭
    { name: 'Tabs', selector: '.tabs, [role="tablist"], [class*="tab-"]', type: 'component', baseScore: 80 },

    // 아코디언
    { name: 'Accordion', selector: '.accordion, [class*="accordion"], [class*="collapse"]', type: 'component', baseScore: 80 },

    // 히어로 섹션
    { name: 'Hero', selector: '.hero, [class*="hero"], .banner, [class*="jumbotron"]', type: 'section', baseScore: 70 },

    // 기능 섹션
    { name: 'Features', selector: '.features, [class*="feature"], [class*="benefits"]', type: 'section', baseScore: 65 },

    // 테스티모니얼
    { name: 'Testimonial', selector: '.testimonial, [class*="testimonial"], .review, [class*="quote"]', type: 'component', baseScore: 75 },

    // 가격표
    { name: 'Pricing', selector: '.pricing, [class*="pricing"], [class*="price-table"]', type: 'section', baseScore: 70 },

    // 갤러리
    { name: 'Gallery', selector: '.gallery, [class*="gallery"], [class*="portfolio"]', type: 'widget', baseScore: 70 },

    // 팀 섹션
    { name: 'Team', selector: '.team, [class*="team"], [class*="staff"]', type: 'section', baseScore: 65 },

    // 소셜 링크
    { name: 'SocialLinks', selector: '.social, [class*="social"], [class*="follow"]', type: 'utility', baseScore: 85 },

    // 브레드크럼
    { name: 'Breadcrumb', selector: '.breadcrumb, [class*="breadcrumb"], nav[aria-label="breadcrumb"]', type: 'utility', baseScore: 85 },

    // 페이지네이션
    { name: 'Pagination', selector: '.pagination, [class*="pagination"], .pager', type: 'utility', baseScore: 85 },
  ];

  constructor(html: string, baseUrl: string) {
    this.html = html;
    this.$ = cheerio.load(html);
    this.baseUrl = baseUrl;
  }

  /**
   * CSS 문자열 설정 (외부에서 로드한 CSS)
   */
  setCSS(css: string): void {
    this.rawCSS = css;
    this.parseCSS(css);
  }

  /**
   * CSS 파싱하여 규칙 맵 생성
   */
  private parseCSS(css: string): void {
    this.cssRules.clear();
    const cleanCSS = css.replace(/\/\*[\s\S]*?\*\//g, ''); // 주석 제거

    // CSS 규칙 파싱
    const ruleRegex = /([^{@]+)\{([^}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(cleanCSS)) !== null) {
      const selector = match[1].trim();
      const properties = match[2].trim();

      // 미디어 쿼리 내부는 스킵
      if (selector.includes('@')) continue;

      // 여러 선택자가 있는 경우 분리
      const selectors = selector.split(',').map(s => s.trim());
      for (const sel of selectors) {
        if (sel && !sel.startsWith('@')) {
          const existing = this.cssRules.get(sel) || '';
          this.cssRules.set(sel, existing ? `${existing}\n${properties}` : properties);
        }
      }
    }
  }

  /**
   * 모든 스킬/컴포넌트 추출
   */
  extractAll(): ExtractedSkill[] {
    const skills: ExtractedSkill[] = [];
    const extractedElements = new Set<Element>();

    for (const pattern of SkillExtractor.COMPONENT_PATTERNS) {
      const elements = this.$(pattern.selector);

      elements.each((_, node) => {
        // Type guard: only process Element nodes
        if (!isElement(node)) return;
        const element = node;

        // 이미 추출된 요소는 스킵
        if (extractedElements.has(element)) return;

        // 너무 작은 요소는 스킵
        const html = this.$(element).html() || '';
        if (html.length < 50) return;

        const skill = this.extractSkill(element, pattern);
        if (skill && skill.reusabilityScore >= 50) {
          skills.push(skill);
          extractedElements.add(element);
        }
      });
    }

    // 점수 순으로 정렬
    return skills.sort((a, b) => b.reusabilityScore - a.reusabilityScore);
  }

  /**
   * 단일 요소에서 스킬 추출
   */
  private extractSkill(element: Element, pattern: ComponentPattern): ExtractedSkill | null {
    const $el = this.$(element);
    const html = $el.prop('outerHTML') || '';

    // 고유 이름 생성
    const id = $el.attr('id');
    const className = $el.attr('class')?.split(' ')[0];
    const name = this.generateSkillName(pattern.name, id, className);

    // CSS 추출 (파싱된 CSS 규칙 전달)
    const css = this.extractElementCSS($el, this.cssRules.size > 0 ? this.cssRules : undefined);

    // 의존성 식별
    const dependencies = this.identifyDependencies($el);

    // Props 식별
    const props = this.identifyProps($el);

    // 재사용성 점수 계산
    const reusabilityScore = this.calculateReusabilityScore($el, pattern);

    return {
      name,
      type: pattern.type,
      html,
      css,
      dependencies,
      props,
      reusabilityScore,
      metadata: {
        extractedAt: new Date().toISOString(),
        version: '1.0.0',
        description: `${pattern.name} component extracted from ${this.baseUrl}`,
      },
    };
  }

  /**
   * 스킬 이름 생성
   */
  private generateSkillName(baseName: string, id?: string, className?: string): string {
    if (id) {
      return this.toPascalCase(id);
    }
    if (className && className !== baseName.toLowerCase()) {
      return this.toPascalCase(className);
    }
    return baseName;
  }

  /**
   * Pascal Case 변환
   */
  private toPascalCase(str: string): string {
    return str
      .replace(/[-_]+/g, ' ')
      .replace(/[^\w\s]/g, '')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  /**
   * 요소의 관련 CSS 추출
   * @param $el - Cheerio 요소
   * @param parsedCSSRules - 파싱된 CSS 규칙 맵 (클래스별 실제 CSS)
   */
  private extractElementCSS($el: cheerio.Cheerio<Element>, parsedCSSRules?: Map<string, string>): string {
    const cssRules: string[] = [];
    const addedSelectors = new Set<string>();

    // 인라인 스타일 추출
    const inlineStyle = $el.attr('style');
    if (inlineStyle) {
      const selector = this.generateCSSSelector($el);
      cssRules.push(`${selector} { ${inlineStyle} }`);
      addedSelectors.add(selector);
    }

    // 클래스 기반 CSS 규칙 - 실제 CSS 사용
    const classes = $el.attr('class')?.split(' ') || [];
    for (const cls of classes) {
      if (cls.trim()) {
        const selector = `.${cls}`;
        if (addedSelectors.has(selector)) continue;

        // 파싱된 CSS 규칙에서 실제 스타일 가져오기
        if (parsedCSSRules && parsedCSSRules.has(selector)) {
          const properties = parsedCSSRules.get(selector)!;
          cssRules.push(`${selector} {\n  ${properties.replace(/\n/g, '\n  ')}\n}`);
          addedSelectors.add(selector);
        }
      }
    }

    // 자식 요소의 클래스도 추출
    if (parsedCSSRules) {
      $el.find('[class]').each((_, child) => {
        const $child = this.$(child);
        const childClasses = $child.attr('class')?.split(' ') || [];
        for (const cls of childClasses) {
          if (cls.trim()) {
            const selector = `.${cls}`;
            if (addedSelectors.has(selector)) continue;
            if (parsedCSSRules.has(selector)) {
              const properties = parsedCSSRules.get(selector)!;
              cssRules.push(`${selector} {\n  ${properties.replace(/\n/g, '\n  ')}\n}`);
              addedSelectors.add(selector);
            }
          }
        }
      });
    }

    // 자식 요소의 인라인 스타일도 추출
    $el.find('[style]').each((_, child) => {
      const $child = this.$(child);
      const childStyle = $child.attr('style');
      const childSelector = this.generateCSSSelector($child);
      if (childStyle && childSelector && !addedSelectors.has(childSelector)) {
        cssRules.push(`${childSelector} { ${childStyle} }`);
        addedSelectors.add(childSelector);
      }
    });

    return cssRules.join('\n\n');
  }

  /**
   * CSS 선택자 생성
   */
  private generateCSSSelector($el: cheerio.Cheerio<Element>): string {
    const tag = ($el.prop('tagName') || 'div').toLowerCase();
    const id = $el.attr('id');
    const classes = $el.attr('class')?.split(' ').slice(0, 2).join('.') || '';

    if (id) return `#${id}`;
    if (classes) return `${tag}.${classes}`;
    return tag;
  }

  /**
   * 의존성 식별
   */
  private identifyDependencies($el: cheerio.Cheerio<Element>): string[] {
    const deps: string[] = [];

    // 외부 스크립트 의존성
    $el.find('script[src]').each((_, script) => {
      const src = this.$(script).attr('src');
      if (src) deps.push(src);
    });

    // 외부 스타일시트 의존성
    $el.find('link[rel="stylesheet"]').each((_, link) => {
      const href = this.$(link).attr('href');
      if (href) deps.push(href);
    });

    // 일반적인 라이브러리 감지
    const html = $el.html() || '';
    if (html.includes('data-aos')) deps.push('aos');
    if (html.includes('swiper')) deps.push('swiper');
    if (html.includes('slick')) deps.push('slick');
    if (html.includes('gsap') || html.includes('TweenMax')) deps.push('gsap');
    if (html.includes('lottie')) deps.push('lottie');

    return [...new Set(deps)];
  }

  /**
   * Props 식별 (데이터 속성, 가변 콘텐츠 기반)
   */
  private identifyProps($el: cheerio.Cheerio<Element>): SkillProp[] {
    const props: SkillProp[] = [];

    // data-* 속성에서 props 추출
    const attrs = $el.attr();
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key.startsWith('data-') && key !== 'data-aos') {
        const propName = key.replace('data-', '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        props.push({
          name: propName,
          type: 'string',
          required: false,
          defaultValue: value as string,
        });
      }
    }

    // 일반적인 props 추가
    if ($el.find('img').length > 0) {
      props.push({ name: 'imageSrc', type: 'string', required: false });
      props.push({ name: 'imageAlt', type: 'string', required: false });
    }

    if ($el.find('a').length > 0) {
      props.push({ name: 'href', type: 'string', required: false });
    }

    // 텍스트 콘텐츠가 있으면 children prop
    const text = $el.text().trim();
    if (text.length > 0 && text.length < 200) {
      props.push({
        name: 'children',
        type: 'ReactNode',
        required: false,
        description: 'Component content',
      });
    }

    return props;
  }

  /**
   * 재사용성 점수 계산
   */
  private calculateReusabilityScore(
    $el: cheerio.Cheerio<Element>,
    pattern: ComponentPattern
  ): number {
    let score = pattern.baseScore;

    // 요소 크기에 따른 점수 조정
    const html = $el.html() || '';
    if (html.length > 5000) score -= 10; // 너무 큰 컴포넌트
    if (html.length < 100) score -= 20; // 너무 작은 컴포넌트

    // data-* 속성 수에 따른 점수 (설정 가능성)
    const dataAttrs = Object.keys($el.attr() || {}).filter(k => k.startsWith('data-'));
    score += Math.min(dataAttrs.length * 2, 10);

    // 클래스 수에 따른 점수
    const classes = $el.attr('class')?.split(' ').length || 0;
    if (classes >= 2 && classes <= 5) score += 5;

    // 자식 요소 수에 따른 점수
    const childrenCount = $el.children().length;
    if (childrenCount >= 2 && childrenCount <= 10) score += 5;
    if (childrenCount > 20) score -= 10;

    // 시맨틱 태그 사용 보너스
    const tagName = ($el.prop('tagName') || '').toLowerCase();
    if (['article', 'section', 'aside', 'nav', 'header', 'footer', 'main'].includes(tagName)) {
      score += 5;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * React 컴포넌트 코드 생성
   */
  generateReactComponent(skill: ExtractedSkill): string {
    const propsInterface = skill.props.length > 0
      ? `interface ${skill.name}Props {\n${skill.props.map(p =>
          `  ${p.name}${p.required ? '' : '?'}: ${p.type};`
        ).join('\n')}\n}\n\n`
      : '';

    const propsDestructure = skill.props.length > 0
      ? `{ ${skill.props.map(p => p.name).join(', ')} }: ${skill.name}Props`
      : '';

    return `/**
 * ${skill.name}
 * ${skill.metadata.description || 'Extracted component'}
 * Reusability Score: ${skill.reusabilityScore}/100
 */

import React from 'react';

${propsInterface}export const ${skill.name}: React.FC<${skill.props.length > 0 ? `${skill.name}Props` : '{}'}> = (${propsDestructure}) => {
  return (
    <div dangerouslySetInnerHTML={{ __html: \`${skill.html.replace(/`/g, '\\`')}\` }} />
  );
};

export default ${skill.name};
`;
  }
}

/**
 * HTML에서 모든 스킬 추출
 * @param html - HTML 문자열
 * @param baseUrl - 소스 URL
 * @param css - 선택적 CSS 문자열 (실제 스타일 추출용)
 */
export function extractSkills(html: string, baseUrl: string, css?: string): ExtractedSkill[] {
  const extractor = new SkillExtractor(html, baseUrl);
  if (css) {
    extractor.setCSS(css);
  }
  return extractor.extractAll();
}

/**
 * 스킬을 저장 가능한 형식으로 변환
 */
export function skillToJSON(skill: ExtractedSkill): string {
  return JSON.stringify(skill, null, 2);
}
