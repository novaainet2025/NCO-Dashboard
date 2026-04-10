/**
import { Component, Factory, Grid, Hash } from 'lucide-react';

 * UnifiedExtractor - 통합 자산 추출기
 *
 * ComponentExtractor + SkillExtractor를 통합하여
 * 단일 인터페이스로 모든 자산을 추출합니다.
 *
 * NCO AI 토론 합의사항:
 * - 병목 측정 우선
 * - 점진적 최적화
 * - 재사용 가능한 출력
 */

import type {
  ExtractedAsset,
  AssetType,
  AssetCategory,
  AssetSource,
  AssetMetadata,
  LearningMetadata,
  ExtractionInfo,
  UsageContext,
  QualityScore,
  QualityIssue,
  AccessibilityInfo,
  PerformanceInfo,
  UnifiedExtractionOptions,
  UnifiedExtractionResult,
  ExtractionStatistics,
  DesignSystemExtract,
  ExtractionMethod,
  SourceSiteInfo,
  PropVariable,
} from '../types/unified-asset';

// ============================================================================
// Browser-compatible Hash Function
// ============================================================================

/**
 * Simple hash function that works in the browser
 * Uses djb2 algorithm - fast and has good distribution
 */
function simpleHash(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Create a longer hash by combining multiple passes
 */
function createSimpleHash(content: string): string {
  const h1 = simpleHash(content);
  const h2 = simpleHash(content.split('').reverse().join(''));
  const h3 = simpleHash(h1 + h2);
  const h4 = simpleHash(content.slice(0, Math.floor(content.length / 2)));
  return h1 + h2 + h3 + h4;
}

// ============================================================================
// Constants
// ============================================================================

const EXTRACTOR_VERSION = '1.0.0';

const SEMANTIC_SELECTORS: Record<AssetCategory, string[]> = {
  hero: ['[class*="hero"]', '[class*="banner"]', '[class*="jumbotron"]', 'header > section:first-child'],
  navigation: ['nav', '[class*="nav"]', '[class*="menu"]', 'header'],
  footer: ['footer', '[class*="footer"]'],
  features: ['[class*="feature"]', '[class*="benefit"]', '[class*="service"]'],
  testimonials: ['[class*="testimonial"]', '[class*="review"]', '[class*="quote"]'],
  pricing: ['[class*="pricing"]', '[class*="plan"]'],
  cta: ['[class*="cta"]', '[class*="call-to-action"]'],
  card: ['[class*="card"]', '[class*="tile"]'],
  form: ['form', '[class*="form"]'],
  gallery: ['[class*="gallery"]', '[class*="carousel"]', '[class*="slider"]'],
  button: ['button', '[class*="btn"]', '[role="button"]'],
  input: ['input', 'textarea', 'select', '[class*="input"]'],
  modal: ['[class*="modal"]', '[class*="dialog"]', '[role="dialog"]'],
  dropdown: ['[class*="dropdown"]', '[class*="select"]'],
  tooltip: ['[class*="tooltip"]'],
  badge: ['[class*="badge"]', '[class*="tag"]', '[class*="chip"]'],
  alert: ['[class*="alert"]', '[class*="notification"]', '[class*="toast"]'],
  avatar: ['[class*="avatar"]', '[class*="profile-img"]'],
  progress: ['progress', '[class*="progress"]', '[role="progressbar"]'],
  skeleton: ['[class*="skeleton"]', '[class*="placeholder"]'],
  accordion: ['[class*="accordion"]', '[class*="collapse"]'],
  tabs: ['[class*="tab"]', '[role="tablist"]'],
  list: ['ul', 'ol', '[class*="list"]'],
  layout: ['[class*="container"]', '[class*="wrapper"]', '[class*="section"]'],
  utility: ['[class*="util"]', '[class*="helper"]'],
  'color-palette': [],
  typography: [],
  spacing: [],
  shadow: [],
  border: [],
  gradient: [],
  transition: [],
  keyframes: [],
  'hover-effect': [],
  'scroll-animation': [],
  entrance: [],
  exit: [],
  attention: [],
  flexbox: [],
  grid: [],
  container: [],
  responsive: [],
  section: [],
  unknown: [],
  other: [],
};

// ============================================================================
// UnifiedExtractor Class
// ============================================================================

export class UnifiedExtractor {
  private html: string;
  private css: string;
  private js: string;
  private doc: Document | null = null;
  private styleSheet: CSSStyleSheet | null = null;

  constructor(html: string, css: string, js: string = '') {
    this.html = html;
    this.css = css;
    this.js = js;
  }

  /**
   * 통합 추출 실행
   */
  async extract(options: UnifiedExtractionOptions = {}): Promise<UnifiedExtractionResult> {
    const startTime = performance.now();
    const assets: ExtractedAsset[] = [];
    const warnings: string[] = [];
    const errors: string[] = [];

    try {
      // DOM 파싱
      this.parseHTML();

      // 1. 컴포넌트 추출
      if (options.extractComponents !== false) {
        const components = await this.extractComponents(options);
        assets.push(...components);
      }

      // 2. 스킬 추출 (스타일, 애니메이션, 레이아웃)
      if (options.extractSkills !== false) {
        const skills = await this.extractSkills(options);
        assets.push(...skills);
      }

      // 3. 애니메이션 추출
      if (options.extractAnimations !== false) {
        const animations = await this.extractAnimations(options);
        assets.push(...animations);
      }

      // 4. 패턴 추출
      if (options.extractPatterns !== false) {
        const patterns = await this.extractPatterns(options);
        assets.push(...patterns);
      }

      // 5. 중복 제거
      const dedupedAssets = options.deduplicateByHash !== false
        ? this.deduplicateAssets(assets)
        : assets;

      // 6. 필터링
      const filteredAssets = this.filterAssets(dedupedAssets, options);

      // 7. AI 학습 메타데이터 보강
      const enrichedAssets = options.enrichLearningMetadata !== false
        ? filteredAssets.map(a => this.enrichLearningMetadata(a, options))
        : filteredAssets;

      // 8. 품질 점수 계산
      const scoredAssets = options.calculateQuality !== false
        ? enrichedAssets.map(a => this.calculateQualityScore(a))
        : enrichedAssets;

      // 9. 디자인 시스템 추출
      const designSystem = this.extractDesignSystem();

      // 10. 통계 생성
      const statistics = this.generateStatistics(
        scoredAssets,
        assets.length - dedupedAssets.length,
        performance.now() - startTime
      );

      return {
        assets: scoredAssets.slice(0, options.limit),
        statistics,
        designSystem,
        warnings,
        errors,
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
      return {
        assets: [],
        statistics: this.generateStatistics([], 0, performance.now() - startTime),
        warnings,
        errors,
      };
    }
  }

  // ============================================================================
  // Component Extraction
  // ============================================================================

  private async extractComponents(options: UnifiedExtractionOptions): Promise<ExtractedAsset[]> {
    if (!this.doc) return [];

    const assets: ExtractedAsset[] = [];
    const body = this.doc.body;

    // 시맨틱 섹션 추출
    for (const [category, selectors] of Object.entries(SEMANTIC_SELECTORS)) {
      if (selectors.length === 0) continue;

      for (const selector of selectors) {
        try {
          const elements = body.querySelectorAll(selector);
          elements.forEach((element, index) => {
            const asset = this.createAssetFromElement(
              element as HTMLElement,
              'component',
              category as AssetCategory,
              'semantic-detection',
              index
            );
            if (asset) assets.push(asset);
          });
        } catch {
          // Invalid selector, skip
        }
      }
    }

    // 반복 패턴 감지
    const repeatingPatterns = this.detectRepeatingPatterns(body);
    assets.push(...repeatingPatterns);

    return assets;
  }

  private createAssetFromElement(
    element: HTMLElement,
    type: AssetType,
    category: AssetCategory,
    method: ExtractionMethod,
    index: number
  ): ExtractedAsset | null {
    const html = element.outerHTML;
    if (!html || html.length < 10) return null;

    const css = this.extractRelevantCSS(element);
    const id = this.generateAssetId(html, category);
    const name = this.generateAssetName(element, category, index);
    const props = this.extractProps(element);

    return {
      id,
      name,
      type,
      category,
      description: this.generateDescription(element, category),
      source: {
        html,
        css,
        structureHash: this.generateStructureHash(element),
        selector: this.generateSelector(element),
      },
      metadata: {
        complexity: this.calculateComplexity(element),
        dependencies: this.detectDependencies(element),
        tags: this.generateTags(element, category),
        accessibility: this.analyzeAccessibility(element),
        performance: this.analyzePerformance(element),
        props,
      },
      sourceUrl: this.getSourceInfo().url, // Propagate source URL to root for PreviewGenerator
      learning: {
        confidence: this.calculateConfidence(element, category),
        extractionMethod: method,
        patternSignature: this.generatePatternSignature(element),
        isRepeating: false,
        usageContext: this.analyzeUsageContext(element),
        sourceInfo: this.getSourceInfo(),
        qualityScore: this.getDefaultQualityScore(),
      },
      extraction: {
        extractedAt: Date.now(),
        extractorVersion: EXTRACTOR_VERSION,
        extractionTime: 0,
      },
    };
  }

  // ============================================================================
  // Skill Extraction
  // ============================================================================

  private async extractSkills(options: UnifiedExtractionOptions): Promise<ExtractedAsset[]> {
    const assets: ExtractedAsset[] = [];

    // 색상 팔레트 추출
    const colors = this.extractColors();
    if (colors.length > 0) {
      assets.push(this.createSkillAsset('color-palette', 'Colors', colors.join(', '), {
        colors,
      }));
    }

    // 타이포그래피 추출
    const typography = this.extractTypography();
    if (typography.fontFamilies.length > 0) {
      assets.push(this.createSkillAsset('typography', 'Typography',
        `Fonts: ${typography.fontFamilies.join(', ')}`, typography));
    }

    // 스페이싱 추출
    const spacing = this.extractSpacing();
    if (spacing.length > 0) {
      assets.push(this.createSkillAsset('spacing', 'Spacing Scale',
        spacing.join(', '), { values: spacing }));
    }

    // 그림자 추출
    const shadows = this.extractShadows();
    if (shadows.length > 0) {
      assets.push(this.createSkillAsset('shadow', 'Shadows',
        shadows.join('; '), { shadows }));
    }

    // 보더 추출
    const borders = this.extractBorders();
    if (borders.radii.length > 0 || borders.widths.length > 0) {
      assets.push(this.createSkillAsset('border', 'Borders',
        `Radii: ${borders.radii.join(', ')}`, borders));
    }

    // 그라디언트 추출
    const gradients = this.extractGradients();
    if (gradients.length > 0) {
      assets.push(this.createSkillAsset('gradient', 'Gradients',
        gradients[0], { gradients }));
    }

    return assets;
  }

  private createSkillAsset(
    category: AssetCategory,
    name: string,
    description: string,
    data: Record<string, unknown>
  ): ExtractedAsset {
    const css = JSON.stringify(data, null, 2);
    return {
      id: this.generateAssetId(css, category),
      name,
      type: 'skill',
      category,
      description,
      source: {
        css,
        structureHash: simpleHash(css),
      },
      metadata: {
        complexity: 2,
        dependencies: [],
        tags: [category, 'design-system'],
        accessibility: this.getDefaultAccessibility(),
        performance: this.getDefaultPerformance(),
      },
      learning: {
        confidence: 0.9,
        extractionMethod: 'css-parsing',
        patternSignature: `skill:${category}`,
        isRepeating: false,
        usageContext: { position: 'unknown', depth: 0 },
        sourceInfo: this.getSourceInfo(),
        qualityScore: this.getDefaultQualityScore(),
      },
      extraction: {
        extractedAt: Date.now(),
        extractorVersion: EXTRACTOR_VERSION,
        extractionTime: 0,
      },
    };
  }

  // ============================================================================
  // Animation Extraction
  // ============================================================================

  private async extractAnimations(options: UnifiedExtractionOptions): Promise<ExtractedAsset[]> {
    const assets: ExtractedAsset[] = [];

    // CSS Keyframes 추출
    const keyframeRegex = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/g;
    let match;
    while ((match = keyframeRegex.exec(this.css)) !== null) {
      const name = match[1];
      const content = match[2];
      assets.push({
        id: this.generateAssetId(content, 'keyframes'),
        name: `Animation: ${name}`,
        type: 'animation',
        category: 'keyframes',
        description: `CSS keyframe animation: ${name}`,
        source: {
          css: `@keyframes ${name} {${content}}`,
          structureHash: simpleHash(content),
        },
        metadata: {
          complexity: 3,
          dependencies: [],
          tags: ['animation', 'keyframes', name],
          accessibility: this.getDefaultAccessibility(),
          performance: { hasHeavyAnimations: content.includes('transform') },
        },
        learning: {
          confidence: 0.95,
          extractionMethod: 'css-parsing',
          patternSignature: `animation:keyframes:${name}`,
          isRepeating: false,
          usageContext: { position: 'unknown', depth: 0 },
          sourceInfo: this.getSourceInfo(),
          qualityScore: this.getDefaultQualityScore(),
        },
        extraction: {
          extractedAt: Date.now(),
          extractorVersion: EXTRACTOR_VERSION,
          extractionTime: 0,
        },
      });
    }

    // Transitions 추출
    const transitionRegex = /transition\s*:\s*([^;]+)/g;
    const transitions = new Set<string>();
    while ((match = transitionRegex.exec(this.css)) !== null) {
      transitions.add(match[1].trim());
    }

    if (transitions.size > 0) {
      assets.push({
        id: this.generateAssetId(Array.from(transitions).join(','), 'transition'),
        name: 'Transitions',
        type: 'animation',
        category: 'transition',
        description: `${transitions.size} CSS transitions found`,
        source: {
          css: Array.from(transitions).map(t => `transition: ${t};`).join('\n'),
        },
        metadata: {
          complexity: 2,
          dependencies: [],
          tags: ['animation', 'transition'],
          accessibility: this.getDefaultAccessibility(),
          performance: { hasHeavyAnimations: false },
        },
        learning: {
          confidence: 0.9,
          extractionMethod: 'css-parsing',
          patternSignature: 'animation:transitions',
          isRepeating: false,
          usageContext: { position: 'unknown', depth: 0 },
          sourceInfo: this.getSourceInfo(),
          qualityScore: this.getDefaultQualityScore(),
        },
        extraction: {
          extractedAt: Date.now(),
          extractorVersion: EXTRACTOR_VERSION,
          extractionTime: 0,
        },
      });
    }

    // GSAP/Lottie 감지 (JS 분석)
    if (this.js.includes('gsap') || this.js.includes('TweenMax')) {
      assets.push(this.createAnimationLibraryAsset('GSAP', 'scroll-animation'));
    }
    if (this.js.includes('lottie') || this.js.includes('bodymovin')) {
      assets.push(this.createAnimationLibraryAsset('Lottie', 'entrance'));
    }

    return assets;
  }

  private createAnimationLibraryAsset(library: string, category: AssetCategory): ExtractedAsset {
    return {
      id: this.generateAssetId(library, category),
      name: `${library} Animations`,
      type: 'animation',
      category,
      description: `${library} animation library detected`,
      source: {
        js: `// ${library} usage detected`,
      },
      metadata: {
        complexity: 5,
        dependencies: [library.toLowerCase()],
        tags: ['animation', library.toLowerCase()],
        accessibility: this.getDefaultAccessibility(),
        performance: { hasHeavyAnimations: true },
      },
      learning: {
        confidence: 0.85,
        extractionMethod: 'js-analysis',
        patternSignature: `animation:${library.toLowerCase()}`,
        isRepeating: false,
        usageContext: { position: 'unknown', depth: 0 },
        sourceInfo: this.getSourceInfo(),
        qualityScore: this.getDefaultQualityScore(),
      },
      extraction: {
        extractedAt: Date.now(),
        extractorVersion: EXTRACTOR_VERSION,
        extractionTime: 0,
      },
    };
  }

  // ============================================================================
  // Pattern Extraction
  // ============================================================================

  private async extractPatterns(options: UnifiedExtractionOptions): Promise<ExtractedAsset[]> {
    const assets: ExtractedAsset[] = [];

    // Flexbox 패턴
    const flexPatterns = this.extractFlexPatterns();
    assets.push(...flexPatterns);

    // Grid 패턴
    const gridPatterns = this.extractGridPatterns();
    assets.push(...gridPatterns);

    return assets;
  }

  private extractFlexPatterns(): ExtractedAsset[] {
    const flexRegex = /display\s*:\s*flex[^}]*/g;
    const matches = this.css.match(flexRegex) || [];

    if (matches.length === 0) return [];

    return [{
      id: this.generateAssetId(matches.join(''), 'flexbox'),
      name: 'Flexbox Layouts',
      type: 'pattern',
      category: 'flexbox',
      description: `${matches.length} flexbox patterns found`,
      source: {
        css: matches.join('\n'),
      },
      metadata: {
        complexity: 3,
        dependencies: [],
        tags: ['layout', 'flexbox'],
        accessibility: this.getDefaultAccessibility(),
        performance: this.getDefaultPerformance(),
      },
      learning: {
        confidence: 0.9,
        extractionMethod: 'css-parsing',
        patternSignature: 'pattern:flexbox',
        isRepeating: true,
        repeatCount: matches.length,
        usageContext: { position: 'unknown', depth: 0 },
        sourceInfo: this.getSourceInfo(),
        qualityScore: this.getDefaultQualityScore(),
      },
      extraction: {
        extractedAt: Date.now(),
        extractorVersion: EXTRACTOR_VERSION,
        extractionTime: 0,
      },
    }];
  }

  private extractGridPatterns(): ExtractedAsset[] {
    const gridRegex = /display\s*:\s*grid[^}]*/g;
    const matches = this.css.match(gridRegex) || [];

    if (matches.length === 0) return [];

    return [{
      id: this.generateAssetId(matches.join(''), 'grid'),
      name: 'CSS Grid Layouts',
      type: 'pattern',
      category: 'grid',
      description: `${matches.length} grid patterns found`,
      source: {
        css: matches.join('\n'),
      },
      metadata: {
        complexity: 4,
        dependencies: [],
        tags: ['layout', 'grid'],
        accessibility: this.getDefaultAccessibility(),
        performance: this.getDefaultPerformance(),
      },
      learning: {
        confidence: 0.9,
        extractionMethod: 'css-parsing',
        patternSignature: 'pattern:grid',
        isRepeating: true,
        repeatCount: matches.length,
        usageContext: { position: 'unknown', depth: 0 },
        sourceInfo: this.getSourceInfo(),
        qualityScore: this.getDefaultQualityScore(),
      },
      extraction: {
        extractedAt: Date.now(),
        extractorVersion: EXTRACTOR_VERSION,
        extractionTime: 0,
      },
    }];
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private parseHTML(): void {
    if (typeof DOMParser !== 'undefined') {
      const parser = new DOMParser();
      this.doc = parser.parseFromString(this.html, 'text/html');
    }
  }

  private generateAssetId(content: string, category: string): string {
    const hash = createSimpleHash(content + category).slice(0, 12);
    return `asset_${category}_${hash}`;
  }

  private generateAssetName(element: HTMLElement, category: AssetCategory, index: number): string {
    const className = element.className?.split(' ')[0] || '';
    const id = element.id || '';
    const tagName = element.tagName.toLowerCase();

    if (id) return `${category}-${id}`;
    if (className) return `${category}-${className}`;
    return `${category}-${tagName}-${index}`;
  }

  private generateDescription(element: HTMLElement, category: AssetCategory): string {
    const textContent = element.textContent?.slice(0, 50) || '';
    const childCount = element.children.length;
    return `${category} component with ${childCount} children. ${textContent}...`;
  }

  private generateStructureHash(element: HTMLElement): string {
    const structure = this.getStructureString(element);
    return simpleHash(structure);
  }

  private getStructureString(element: HTMLElement): string {
    const tag = element.tagName.toLowerCase();
    const children = Array.from(element.children)
      .map(c => this.getStructureString(c as HTMLElement))
      .join('');
    return `<${tag}>${children}</${tag}>`;
  }

  private generateSelector(element: HTMLElement): string {
    if (element.id) return `#${element.id}`;
    if (element.className) return `.${element.className.split(' ')[0]}`;
    return element.tagName.toLowerCase();
  }

  private generatePatternSignature(element: HTMLElement): string {
    const tag = element.tagName.toLowerCase();
    const childTags = Array.from(element.children)
      .slice(0, 5)
      .map(c => c.tagName.toLowerCase())
      .join(',');
    return `${tag}:${childTags}`;
  }

  private extractProps(element: HTMLElement): PropVariable[] {
    const props: PropVariable[] = [];

    // 텍스트 추출
    const textNodes = Array.from(element.querySelectorAll('h1,h2,h3,h4,h5,h6,p,span,a'));
    textNodes.forEach((node, i) => {
      const text = node.textContent?.trim();
      if (text && text.length > 0 && text.length < 200) {
        props.push({
          name: `text_${i}`,
          type: 'text',
          defaultValue: text,
          required: false,
        });
      }
    });

    // 이미지 추출
    const images = Array.from(element.querySelectorAll('img'));
    images.forEach((img, i) => {
      props.push({
        name: `image_${i}`,
        type: 'image',
        defaultValue: img.getAttribute('src') || '',
        required: false,
      });
    });

    // 링크 추출
    const links = Array.from(element.querySelectorAll('a[href]'));
    links.forEach((link, i) => {
      props.push({
        name: `link_${i}`,
        type: 'link',
        defaultValue: link.getAttribute('href') || '',
        required: false,
      });
    });

    return props;
  }

  private extractRelevantCSS(element: HTMLElement): string {
    // Simplified CSS extraction
    const classes = element.className?.split(' ') || [];
    const relevantRules: string[] = [];

    for (const cls of classes) {
      if (!cls) continue;
      const regex = new RegExp(`\\.${cls}[^{]*\\{[^}]+\\}`, 'g');
      const matches = this.css.match(regex) || [];
      relevantRules.push(...matches);
    }

    return relevantRules.join('\n');
  }

  private calculateComplexity(element: HTMLElement): number {
    const nodeCount = element.querySelectorAll('*').length;
    const depth = this.getDepth(element);
    const classCount = element.className?.split(' ').length || 0;

    // 1-10 scale
    const score = Math.min(10, Math.ceil((nodeCount / 10) + (depth / 2) + (classCount / 5)));
    return Math.max(1, score);
  }

  private getDepth(element: HTMLElement): number {
    let depth = 0;
    let current = element.firstElementChild;
    while (current) {
      depth++;
      current = current.firstElementChild;
    }
    return depth;
  }

  private detectDependencies(element: HTMLElement): string[] {
    const deps: string[] = [];
    const html = element.outerHTML;

    if (html.includes('fa-') || html.includes('fontawesome')) deps.push('font-awesome');
    if (html.includes('lucide') || html.includes('feather')) deps.push('lucide-icons');
    if (html.includes('material-icon')) deps.push('material-icons');

    return deps;
  }

  private generateTags(element: HTMLElement, category: AssetCategory): string[] {
    const tags: string[] = [category];
    const className = element.className || '';

    if (className.includes('dark')) tags.push('dark-mode');
    if (className.includes('responsive')) tags.push('responsive');
    if (className.includes('mobile')) tags.push('mobile');
    if (className.includes('animate')) tags.push('animated');

    return tags;
  }

  private calculateConfidence(element: HTMLElement, category: AssetCategory): number {
    let confidence = 0.5;

    // ID나 명확한 클래스명이 있으면 신뢰도 증가
    if (element.id) confidence += 0.2;
    if (element.className?.includes(category)) confidence += 0.2;

    // 시맨틱 태그 사용시 신뢰도 증가
    const semanticTags = ['nav', 'header', 'footer', 'main', 'article', 'section'];
    if (semanticTags.includes(element.tagName.toLowerCase())) {
      confidence += 0.15;
    }

    return Math.min(1, confidence);
  }

  private analyzeUsageContext(element: HTMLElement): UsageContext {
    let position: UsageContext['position'] = 'unknown';

    // 위치 분석
    const parent = element.parentElement;
    if (parent) {
      const parentTag = parent.tagName.toLowerCase();
      if (parentTag === 'header' || parent.className?.includes('header')) {
        position = 'header';
      } else if (parentTag === 'footer' || parent.className?.includes('footer')) {
        position = 'footer';
      } else if (parentTag === 'main' || parent.className?.includes('main')) {
        position = 'main';
      } else if (parent.className?.includes('sidebar')) {
        position = 'sidebar';
      } else if (parent.className?.includes('modal')) {
        position = 'modal';
      }
    }

    return {
      position,
      depth: this.getElementDepth(element),
    };
  }

  private getElementDepth(element: HTMLElement): number {
    let depth = 0;
    let current: HTMLElement | null = element;
    while (current.parentElement) {
      depth++;
      current = current.parentElement;
    }
    return depth;
  }

  private analyzeAccessibility(element: HTMLElement): AccessibilityInfo {
    const images = element.querySelectorAll('img');
    const hasAltTexts = Array.from(images).every(img => img.hasAttribute('alt'));

    const ariaElements = element.querySelectorAll('[aria-label], [aria-labelledby], [role]');
    const hasAriaLabels = ariaElements.length > 0;

    const semanticTags = ['nav', 'header', 'footer', 'main', 'article', 'section', 'aside'];
    const hasSemanticHTML = semanticTags.includes(element.tagName.toLowerCase()) ||
      element.querySelector(semanticTags.join(',')) !== null;

    return {
      hasAltTexts,
      hasAriaLabels,
      hasSemanticHTML,
      wcagLevel: hasAltTexts && hasAriaLabels && hasSemanticHTML ? 'AA' : 'A',
    };
  }

  private analyzePerformance(element: HTMLElement): PerformanceInfo {
    const domNodesCount = element.querySelectorAll('*').length;
    const hasHeavyAnimations = element.outerHTML.includes('animation') ||
      element.outerHTML.includes('transition');

    return {
      domNodesCount,
      hasHeavyAnimations,
      lazyLoadable: element.querySelector('img, video, iframe') !== null,
    };
  }

  private detectRepeatingPatterns(body: HTMLElement): ExtractedAsset[] {
    const assets: ExtractedAsset[] = [];
    const hashCounts = new Map<string, HTMLElement[]>();

    // 모든 주요 요소의 구조 해시 생성
    const elements = body.querySelectorAll('div, section, article, li');
    elements.forEach(el => {
      const hash = this.generateStructureHash(el as HTMLElement);
      const existing = hashCounts.get(hash) || [];
      existing.push(el as HTMLElement);
      hashCounts.set(hash, existing);
    });

    // 3회 이상 반복되는 패턴 추출
    hashCounts.forEach((elements, hash) => {
      if (elements.length >= 3) {
        const firstElement = elements[0];
        const asset = this.createAssetFromElement(
          firstElement,
          'component',
          'card',
          'repetition-detection',
          0
        );
        if (asset) {
          asset.learning.isRepeating = true;
          asset.learning.repeatCount = elements.length;
          asset.description = `Repeating pattern found ${elements.length} times`;
          assets.push(asset);
        }
      }
    });

    return assets;
  }

  // ============================================================================
  // Style Extraction Helpers
  // ============================================================================

  private extractColors(): string[] {
    const colorRegex = /#[0-9a-fA-F]{3,8}|rgb\([^)]+\)|rgba\([^)]+\)|hsl\([^)]+\)|hsla\([^)]+\)/g;
    const matches = this.css.match(colorRegex) || [];
    return [...new Set(matches)].slice(0, 20);
  }

  private extractTypography(): { fontFamilies: string[]; fontSizes: string[]; fontWeights: number[] } {
    const fontFamilyRegex = /font-family\s*:\s*([^;]+)/g;
    const fontSizeRegex = /font-size\s*:\s*([^;]+)/g;
    const fontWeightRegex = /font-weight\s*:\s*(\d+)/g;

    const families = new Set<string>();
    const sizes = new Set<string>();
    const weights = new Set<number>();

    let match;
    while ((match = fontFamilyRegex.exec(this.css)) !== null) {
      families.add(match[1].trim());
    }
    while ((match = fontSizeRegex.exec(this.css)) !== null) {
      sizes.add(match[1].trim());
    }
    while ((match = fontWeightRegex.exec(this.css)) !== null) {
      weights.add(parseInt(match[1]));
    }

    return {
      fontFamilies: [...families].slice(0, 10),
      fontSizes: [...sizes].slice(0, 15),
      fontWeights: [...weights].sort((a, b) => a - b),
    };
  }

  private extractSpacing(): string[] {
    const spacingRegex = /(?:margin|padding|gap)\s*:\s*([^;]+)/g;
    const values = new Set<string>();
    let match;
    while ((match = spacingRegex.exec(this.css)) !== null) {
      values.add(match[1].trim());
    }
    return [...values].slice(0, 20);
  }

  private extractShadows(): string[] {
    const shadowRegex = /box-shadow\s*:\s*([^;]+)/g;
    const shadows = new Set<string>();
    let match;
    while ((match = shadowRegex.exec(this.css)) !== null) {
      shadows.add(match[1].trim());
    }
    return [...shadows].slice(0, 10);
  }

  private extractBorders(): { radii: string[]; widths: string[] } {
    const radiusRegex = /border-radius\s*:\s*([^;]+)/g;
    const widthRegex = /border-width\s*:\s*([^;]+)/g;

    const radii = new Set<string>();
    const widths = new Set<string>();

    let match;
    while ((match = radiusRegex.exec(this.css)) !== null) {
      radii.add(match[1].trim());
    }
    while ((match = widthRegex.exec(this.css)) !== null) {
      widths.add(match[1].trim());
    }

    return {
      radii: [...radii].slice(0, 10),
      widths: [...widths].slice(0, 10),
    };
  }

  private extractGradients(): string[] {
    const gradientRegex = /(?:linear|radial|conic)-gradient\([^)]+\)/g;
    const matches = this.css.match(gradientRegex) || [];
    return [...new Set(matches)].slice(0, 10);
  }

  // ============================================================================
  // Design System Extraction
  // ============================================================================

  private extractDesignSystem(): DesignSystemExtract {
    const colors = this.extractColors();
    const typography = this.extractTypography();
    const spacing = this.extractSpacing();
    const shadows = this.extractShadows();
    const borders = this.extractBorders();

    return {
      colors: {
        primary: colors.slice(0, 3),
        secondary: colors.slice(3, 6),
        accent: colors.slice(6, 9),
        neutral: colors.slice(9, 15),
        semantic: {
          success: colors.find(c => c.includes('22') || c.includes('green')) || '#22c55e',
          warning: colors.find(c => c.includes('f5') || c.includes('yellow')) || '#f59e0b',
          error: colors.find(c => c.includes('ef') || c.includes('red')) || '#ef4444',
          info: colors.find(c => c.includes('38') || c.includes('blue')) || '#3b82f6',
        },
      },
      typography: {
        ...typography,
        lineHeights: [],
        letterSpacings: [],
      },
      spacing: {
        scale: spacing.map(s => parseFloat(s) || 0).filter(n => n > 0).sort((a, b) => a - b),
        baseUnit: 4,
      },
      shadows: { shadows },
      borders: {
        ...borders,
        styles: ['solid', 'dashed'],
      },
    };
  }

  // ============================================================================
  // Processing Methods
  // ============================================================================

  private deduplicateAssets(assets: ExtractedAsset[]): ExtractedAsset[] {
    const seen = new Map<string, ExtractedAsset>();

    for (const asset of assets) {
      const key = asset.source.structureHash || asset.id;
      if (!seen.has(key)) {
        seen.set(key, asset);
      }
    }

    return Array.from(seen.values());
  }

  private filterAssets(assets: ExtractedAsset[], options: UnifiedExtractionOptions): ExtractedAsset[] {
    return assets.filter(asset => {
      if (options.includeCategories && !options.includeCategories.includes(asset.category)) {
        return false;
      }
      if (options.excludeCategories && options.excludeCategories.includes(asset.category)) {
        return false;
      }
      if (options.minComplexity && asset.metadata.complexity < options.minComplexity) {
        return false;
      }
      if (options.maxComplexity && asset.metadata.complexity > options.maxComplexity) {
        return false;
      }
      if (options.minConfidence && asset.learning.confidence < options.minConfidence) {
        return false;
      }
      return true;
    });
  }

  private enrichLearningMetadata(
    asset: ExtractedAsset,
    options: UnifiedExtractionOptions
  ): ExtractedAsset {
    if (options.sourceUrl) {
      asset.learning.sourceInfo.url = options.sourceUrl;
      try {
        asset.learning.sourceInfo.domain = new URL(options.sourceUrl).hostname;
      } catch {
        // Invalid URL
      }
    }
    if (options.sourcePlatform) {
      asset.learning.sourceInfo.platform = options.sourcePlatform;
    }

    return asset;
  }

  private calculateQualityScore(asset: ExtractedAsset): ExtractedAsset {
    const issues: QualityIssue[] = [];
    let accessibility = 70;
    let performance = 80;
    let maintainability = 75;
    let reusability = 70;

    // 접근성 점수
    if (!asset.metadata.accessibility.hasAltTexts) {
      accessibility -= 20;
      issues.push({
        severity: 'warning',
        category: 'accessibility',
        message: 'Missing alt texts on images',
        suggestion: 'Add descriptive alt attributes to all images',
      });
    }
    if (!asset.metadata.accessibility.hasSemanticHTML) {
      accessibility -= 15;
      issues.push({
        severity: 'info',
        category: 'accessibility',
        message: 'Could use more semantic HTML',
      });
    }

    // 성능 점수
    if (asset.metadata.performance.domNodesCount && asset.metadata.performance.domNodesCount > 100) {
      performance -= 20;
      issues.push({
        severity: 'warning',
        category: 'performance',
        message: 'High DOM node count',
        suggestion: 'Consider simplifying the component structure',
      });
    }
    if (asset.metadata.performance.hasHeavyAnimations) {
      performance -= 10;
    }

    // 유지보수성 점수
    if (asset.metadata.complexity > 7) {
      maintainability -= 25;
      issues.push({
        severity: 'warning',
        category: 'maintainability',
        message: 'High complexity component',
        suggestion: 'Consider breaking into smaller components',
      });
    }

    // 재사용성 점수
    if (asset.metadata.props && asset.metadata.props.length > 3) {
      reusability += 10;
    }
    if (asset.learning.isRepeating) {
      reusability += 15;
    }

    const overall = Math.round((accessibility + performance + maintainability + reusability) / 4);

    asset.learning.qualityScore = {
      overall,
      accessibility,
      performance,
      maintainability,
      reusability,
      issues,
    };

    return asset;
  }

  private generateStatistics(
    assets: ExtractedAsset[],
    duplicatesRemoved: number,
    extractionTime: number
  ): ExtractionStatistics {
    const byType: Record<AssetType, number> = {
      component: 0,
      skill: 0,
      pattern: 0,
      animation: 0,
    };

    const byCategory: Partial<Record<AssetCategory, number>> = {};

    let totalConfidence = 0;
    let totalQuality = 0;

    for (const asset of assets) {
      byType[asset.type]++;
      byCategory[asset.category] = (byCategory[asset.category] || 0) + 1;
      totalConfidence += asset.learning.confidence;
      totalQuality += asset.learning.qualityScore.overall;
    }

    return {
      totalAssets: assets.length,
      byType,
      byCategory,
      duplicatesRemoved,
      extractionTime: Math.round(extractionTime),
      averageConfidence: assets.length > 0 ? totalConfidence / assets.length : 0,
      averageQuality: assets.length > 0 ? totalQuality / assets.length : 0,
    };
  }

  // ============================================================================
  // Default Values
  // ============================================================================

  private getSourceInfo(): SourceSiteInfo {
    return {
      url: '',
      domain: '',
      extractedAt: Date.now(),
    };
  }

  private getDefaultQualityScore(): QualityScore {
    return {
      overall: 70,
      accessibility: 70,
      performance: 80,
      maintainability: 75,
      reusability: 70,
      issues: [],
    };
  }

  private getDefaultAccessibility(): AccessibilityInfo {
    return {
      hasAltTexts: false,
      hasAriaLabels: false,
      hasSemanticHTML: false,
    };
  }

  private getDefaultPerformance(): PerformanceInfo {
    return {
      domNodesCount: 0,
      hasHeavyAnimations: false,
    };
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createUnifiedExtractor(
  html: string,
  css: string,
  js?: string
): UnifiedExtractor {
  return new UnifiedExtractor(html, css, js || '');
}

export default UnifiedExtractor;
