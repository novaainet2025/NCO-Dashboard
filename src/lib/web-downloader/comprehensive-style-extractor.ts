/**
import { Grid, Replace } from 'lucide-react';

 * Comprehensive Style Extractor
 * 다운로드된 CSS 파일에서 실제 스타일 규칙을 추출하여
 * AI가 바로 사용 가능한 형태로 변환
 *
 * 추출 항목:
 * - 완전한 CSS 규칙 (클래스별)
 * - 색상 팔레트
 * - 타이포그래피
 * - 애니메이션/트랜지션
 * - 반응형 브레이크포인트
 * - 레이아웃 패턴
 */

import * as fs from 'fs/promises';
import * as path from 'path';

// ============================================
// 타입 정의
// ============================================

export interface ColorInfo {
  value: string;
  format: 'hex' | 'rgb' | 'rgba' | 'hsl' | 'hsla' | 'named';
  usage: ('background' | 'text' | 'border' | 'shadow' | 'gradient')[];
  occurrences: number;
}

export interface TypographyInfo {
  fontFamily: string[];
  fontSize: string[];
  fontWeight: string[];
  lineHeight: string[];
  letterSpacing: string[];
}

export interface AnimationInfo {
  name: string;
  keyframes?: string;
  duration?: string;
  timing?: string;
  type: 'keyframe' | 'transition';
}

export interface BreakpointInfo {
  name: string;
  query: string;
  minWidth?: string;
  maxWidth?: string;
}

export interface LayoutPattern {
  type: 'flexbox' | 'grid' | 'float' | 'position';
  selector: string;
  properties: Record<string, string>;
}

export interface ExtractedStyles {
  // 기본 CSS 규칙
  cssRules: Map<string, string>;

  // 색상 팔레트
  colors: ColorInfo[];

  // 타이포그래피
  typography: TypographyInfo;

  // 애니메이션
  animations: AnimationInfo[];

  // 브레이크포인트
  breakpoints: BreakpointInfo[];

  // 레이아웃 패턴
  layouts: LayoutPattern[];

  // CSS 변수
  cssVariables: Record<string, string>;

  // 원본 CSS
  rawCSS: string;
}

export interface AIReadySkillFormat {
  // 기본 정보
  id: string;
  name: string;
  type: 'component' | 'section' | 'widget' | 'utility';
  category: string;

  // 코드
  html: string;
  css: string;
  js?: string;

  // 스타일 정보
  styles: {
    // 이 컴포넌트에 사용된 CSS 규칙
    componentCSS: string;
    // 관련 클래스 목록
    classes: string[];
    // 인라인 스타일
    inlineStyles: Record<string, string>;
  };

  // 색상 정보
  colors: {
    primary: string[];
    secondary: string[];
    accent: string[];
    text: string[];
    background: string[];
  };

  // 타이포그래피
  typography: {
    fonts: string[];
    sizes: string[];
    weights: string[];
  };

  // 애니메이션
  animations: {
    css: AnimationInfo[];
    js: string[];  // GSAP, Lottie 등
  };

  // 반응형
  responsive: {
    breakpoints: string[];
    mobileStyles?: string;
    tabletStyles?: string;
    desktopStyles?: string;
  };

  // AI 참조용 메타데이터
  aiMetadata: {
    description: string;
    useCases: string[];
    dependencies: string[];
    implementationNotes: string[];
    codeSnippets: {
      react?: string;
      vue?: string;
      html?: string;
    };
  };

  // 소스 정보
  source: {
    url: string;
    file: string;
    extractedAt: string;
  };
}

// ============================================
// CSS 파서
// ============================================

export class CSSParser {
  private css: string;

  constructor(css: string) {
    this.css = css;
  }

  /**
   * CSS 규칙을 클래스별로 파싱
   */
  parseRules(): Map<string, string> {
    const rules = new Map<string, string>();
    const cleanCSS = this.removeComments(this.css);

    // 미디어 쿼리 외부의 규칙 파싱
    const ruleRegex = /([^{@]+)\{([^}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(cleanCSS)) !== null) {
      const selector = match[1].trim();
      const properties = match[2].trim();

      // 미디어 쿼리 내부는 스킵 (별도 처리)
      if (selector.includes('@')) continue;

      // 여러 선택자가 있는 경우 분리
      const selectors = selector.split(',').map(s => s.trim());
      for (const sel of selectors) {
        if (sel && !sel.startsWith('@')) {
          const existing = rules.get(sel) || '';
          rules.set(sel, existing ? `${existing}\n${properties}` : properties);
        }
      }
    }

    return rules;
  }

  /**
   * 색상 추출
   */
  extractColors(): ColorInfo[] {
    const colorMap = new Map<string, ColorInfo>();

    // HEX 색상
    const hexRegex = /#([0-9a-fA-F]{3,8})\b/g;
    let match;
    while ((match = hexRegex.exec(this.css)) !== null) {
      const color = match[0].toLowerCase();
      this.addColor(colorMap, color, 'hex', this.detectColorUsage(match.index));
    }

    // RGB/RGBA 색상
    const rgbRegex = /rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)/gi;
    while ((match = rgbRegex.exec(this.css)) !== null) {
      const color = match[0].toLowerCase().replace(/\s+/g, '');
      const format = color.startsWith('rgba') ? 'rgba' : 'rgb';
      this.addColor(colorMap, color, format, this.detectColorUsage(match.index));
    }

    // HSL/HSLA 색상
    const hslRegex = /hsla?\s*\(\s*\d+\s*,\s*[\d.]+%\s*,\s*[\d.]+%(?:\s*,\s*[\d.]+)?\s*\)/gi;
    while ((match = hslRegex.exec(this.css)) !== null) {
      const color = match[0].toLowerCase().replace(/\s+/g, '');
      const format = color.startsWith('hsla') ? 'hsla' : 'hsl';
      this.addColor(colorMap, color, format, this.detectColorUsage(match.index));
    }

    // 색상 정렬 (사용 빈도순)
    return Array.from(colorMap.values()).sort((a, b) => b.occurrences - a.occurrences);
  }

  private addColor(
    map: Map<string, ColorInfo>,
    color: string,
    format: ColorInfo['format'],
    usage: ColorInfo['usage'][number]
  ) {
    const existing = map.get(color);
    if (existing) {
      existing.occurrences++;
      if (!existing.usage.includes(usage)) {
        existing.usage.push(usage);
      }
    } else {
      map.set(color, {
        value: color,
        format,
        usage: [usage],
        occurrences: 1,
      });
    }
  }

  private detectColorUsage(index: number): ColorInfo['usage'][number] {
    // 색상이 발견된 위치 주변 컨텍스트 분석
    const context = this.css.substring(Math.max(0, index - 50), index).toLowerCase();
    if (context.includes('background')) return 'background';
    if (context.includes('color:') || context.includes('color :')) return 'text';
    if (context.includes('border')) return 'border';
    if (context.includes('shadow')) return 'shadow';
    if (context.includes('gradient')) return 'gradient';
    return 'background';
  }

  /**
   * 타이포그래피 추출
   */
  extractTypography(): TypographyInfo {
    const typography: TypographyInfo = {
      fontFamily: [],
      fontSize: [],
      fontWeight: [],
      lineHeight: [],
      letterSpacing: [],
    };

    // Font Family
    const fontFamilyRegex = /font-family:\s*([^;]+)/gi;
    let match;
    while ((match = fontFamilyRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      if (!typography.fontFamily.includes(value)) {
        typography.fontFamily.push(value);
      }
    }

    // Font Size
    const fontSizeRegex = /font-size:\s*([^;]+)/gi;
    while ((match = fontSizeRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      if (!typography.fontSize.includes(value)) {
        typography.fontSize.push(value);
      }
    }

    // Font Weight
    const fontWeightRegex = /font-weight:\s*([^;]+)/gi;
    while ((match = fontWeightRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      if (!typography.fontWeight.includes(value)) {
        typography.fontWeight.push(value);
      }
    }

    // Line Height
    const lineHeightRegex = /line-height:\s*([^;]+)/gi;
    while ((match = lineHeightRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      if (!typography.lineHeight.includes(value)) {
        typography.lineHeight.push(value);
      }
    }

    // Letter Spacing
    const letterSpacingRegex = /letter-spacing:\s*([^;]+)/gi;
    while ((match = letterSpacingRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      if (!typography.letterSpacing.includes(value)) {
        typography.letterSpacing.push(value);
      }
    }

    return typography;
  }

  /**
   * 애니메이션 추출
   */
  extractAnimations(): AnimationInfo[] {
    const animations: AnimationInfo[] = [];

    // @keyframes
    const keyframesRegex = /@keyframes\s+([^\s{]+)\s*\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/gi;
    let match;
    while ((match = keyframesRegex.exec(this.css)) !== null) {
      animations.push({
        name: match[1],
        keyframes: match[2].trim(),
        type: 'keyframe',
      });
    }

    // animation 속성
    const animationRegex = /animation:\s*([^;]+)/gi;
    while ((match = animationRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      const parts = value.split(/\s+/);
      const name = parts[0];

      // 이미 추출된 keyframe에 duration/timing 추가
      const existing = animations.find(a => a.name === name);
      if (existing) {
        existing.duration = parts[1];
        existing.timing = parts[2];
      } else if (!animations.some(a => a.name === name)) {
        animations.push({
          name,
          duration: parts[1],
          timing: parts[2],
          type: 'keyframe',
        });
      }
    }

    // transition 속성
    const transitionRegex = /transition:\s*([^;]+)/gi;
    while ((match = transitionRegex.exec(this.css)) !== null) {
      const value = match[1].trim();
      if (value !== 'none' && value !== 'inherit') {
        animations.push({
          name: `transition-${animations.length}`,
          duration: value,
          type: 'transition',
        });
      }
    }

    return animations;
  }

  /**
   * 미디어 쿼리 브레이크포인트 추출
   */
  extractBreakpoints(): BreakpointInfo[] {
    const breakpoints: BreakpointInfo[] = [];
    const seen = new Set<string>();

    const mediaRegex = /@media\s*([^{]+)/gi;
    let match;
    while ((match = mediaRegex.exec(this.css)) !== null) {
      const query = match[1].trim();
      if (seen.has(query)) continue;
      seen.add(query);

      const bp: BreakpointInfo = {
        name: this.inferBreakpointName(query),
        query,
      };

      // min-width 추출
      const minMatch = query.match(/min-width:\s*(\d+(?:px|em|rem))/i);
      if (minMatch) bp.minWidth = minMatch[1];

      // max-width 추출
      const maxMatch = query.match(/max-width:\s*(\d+(?:px|em|rem))/i);
      if (maxMatch) bp.maxWidth = maxMatch[1];

      breakpoints.push(bp);
    }

    return breakpoints;
  }

  private inferBreakpointName(query: string): string {
    const minMatch = query.match(/min-width:\s*(\d+)/i);
    const maxMatch = query.match(/max-width:\s*(\d+)/i);

    if (minMatch) {
      const width = parseInt(minMatch[1]);
      if (width >= 1200) return 'xl';
      if (width >= 992) return 'lg';
      if (width >= 768) return 'md';
      if (width >= 576) return 'sm';
      return 'xs';
    }

    if (maxMatch) {
      const width = parseInt(maxMatch[1]);
      if (width <= 576) return 'mobile';
      if (width <= 768) return 'tablet';
      if (width <= 992) return 'laptop';
      return 'desktop';
    }

    return 'custom';
  }

  /**
   * CSS 변수 추출
   */
  extractVariables(): Record<string, string> {
    const variables: Record<string, string> = {};

    const varRegex = /--([^:]+):\s*([^;]+)/g;
    let match;
    while ((match = varRegex.exec(this.css)) !== null) {
      variables[`--${match[1].trim()}`] = match[2].trim();
    }

    return variables;
  }

  /**
   * 레이아웃 패턴 추출
   */
  extractLayouts(): LayoutPattern[] {
    const layouts: LayoutPattern[] = [];
    const rules = this.parseRules();

    for (const [selector, properties] of rules) {
      // Flexbox
      if (properties.includes('display: flex') || properties.includes('display:flex')) {
        const props: Record<string, string> = {};
        const propsArr = properties.split(';').filter(p => p.trim());

        for (const prop of propsArr) {
          const [key, value] = prop.split(':').map(s => s.trim());
          if (['display', 'flex-direction', 'justify-content', 'align-items', 'flex-wrap', 'gap'].includes(key)) {
            props[key] = value;
          }
        }

        layouts.push({ type: 'flexbox', selector, properties: props });
      }

      // Grid
      if (properties.includes('display: grid') || properties.includes('display:grid')) {
        const props: Record<string, string> = {};
        const propsArr = properties.split(';').filter(p => p.trim());

        for (const prop of propsArr) {
          const [key, value] = prop.split(':').map(s => s.trim());
          if (key && key.includes('grid')) {
            props[key] = value;
          }
        }

        layouts.push({ type: 'grid', selector, properties: props });
      }
    }

    return layouts;
  }

  private removeComments(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, '');
  }
}

// ============================================
// ComprehensiveStyleExtractor 클래스
// ============================================

export class ComprehensiveStyleExtractor {
  private downloadDir: string;
  private cssFiles: string[] = [];
  private combinedCSS: string = '';
  private extractedStyles: ExtractedStyles | null = null;

  constructor(downloadDir: string) {
    this.downloadDir = downloadDir;
  }

  /**
   * 모든 CSS 파일 로드 및 분석
   */
  async analyze(): Promise<ExtractedStyles> {
    // CSS 파일 찾기
    await this.findCSSFiles();

    // CSS 파일 로드
    await this.loadCSSFiles();

    // 파싱
    const parser = new CSSParser(this.combinedCSS);

    this.extractedStyles = {
      cssRules: parser.parseRules(),
      colors: parser.extractColors(),
      typography: parser.extractTypography(),
      animations: parser.extractAnimations(),
      breakpoints: parser.extractBreakpoints(),
      layouts: parser.extractLayouts(),
      cssVariables: parser.extractVariables(),
      rawCSS: this.combinedCSS,
    };

    return this.extractedStyles;
  }

  /**
   * CSS 파일 찾기
   */
  private async findCSSFiles(): Promise<void> {
    const cssDir = path.join(this.downloadDir, 'css');
    try {
      const files = await fs.readdir(cssDir);
      this.cssFiles = files
        .filter(f => f.endsWith('.css'))
        .map(f => path.join(cssDir, f));
    } catch {
      // css 폴더가 없으면 전체 디렉토리 검색
      await this.findCSSFilesRecursive(this.downloadDir);
    }
  }

  private async findCSSFilesRecursive(dir: string): Promise<void> {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await this.findCSSFilesRecursive(fullPath);
        } else if (entry.name.endsWith('.css')) {
          this.cssFiles.push(fullPath);
        }
      }
    } catch {
      // 무시
    }
  }

  /**
   * CSS 파일 로드
   */
  private async loadCSSFiles(): Promise<void> {
    const cssContents: string[] = [];

    for (const file of this.cssFiles) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        cssContents.push(`/* Source: ${path.basename(file)} */\n${content}`);
      } catch {
        // 무시
      }
    }

    this.combinedCSS = cssContents.join('\n\n');
  }

  /**
   * 특정 클래스들에 대한 CSS 추출
   */
  getStylesForClasses(classes: string[]): string {
    if (!this.extractedStyles) return '';

    const relevantRules: string[] = [];

    for (const cls of classes) {
      // 정확한 클래스 매칭
      const selector = `.${cls}`;
      const rule = this.extractedStyles.cssRules.get(selector);
      if (rule) {
        relevantRules.push(`${selector} {\n  ${rule.replace(/\n/g, '\n  ')}\n}`);
      }

      // 부분 매칭 (예: .btn-primary가 .btn도 포함)
      for (const [sel, props] of this.extractedStyles.cssRules) {
        if (sel.includes(selector) && !relevantRules.some(r => r.startsWith(sel))) {
          relevantRules.push(`${sel} {\n  ${props.replace(/\n/g, '\n  ')}\n}`);
        }
      }
    }

    return relevantRules.join('\n\n');
  }

  /**
   * AI-Ready 스킬 형식으로 변환
   */
  async createAIReadySkill(
    html: string,
    sourceUrl: string,
    sourceFile: string,
    options?: {
      name?: string;
      type?: AIReadySkillFormat['type'];
      category?: string;
    }
  ): Promise<AIReadySkillFormat> {
    if (!this.extractedStyles) {
      await this.analyze();
    }

    // HTML에서 클래스 추출
    const classRegex = /class="([^"]+)"/g;
    const classes: string[] = [];
    let match;
    while ((match = classRegex.exec(html)) !== null) {
      classes.push(...match[1].split(/\s+/).filter(c => c));
    }
    const uniqueClasses = [...new Set(classes)];

    // 관련 CSS 추출
    const componentCSS = this.getStylesForClasses(uniqueClasses);

    // 인라인 스타일 추출
    const inlineStyles: Record<string, string> = {};
    const styleRegex = /style="([^"]+)"/g;
    while ((match = styleRegex.exec(html)) !== null) {
      const styles = match[1].split(';').filter(s => s.trim());
      for (const style of styles) {
        const [prop, value] = style.split(':').map(s => s.trim());
        if (prop && value) {
          inlineStyles[prop] = value;
        }
      }
    }

    // 색상 분류
    const colors = this.categorizeColors();

    // 컴포넌트 타입 및 카테고리 추론
    const inferredType = options?.type || this.inferComponentType(html, uniqueClasses);
    const inferredCategory = options?.category || this.inferCategory(html, uniqueClasses);
    const inferredName = options?.name || this.inferComponentName(html, uniqueClasses, inferredType);

    // 애니메이션 정보 추출
    const componentAnimations = this.extractedStyles!.animations.filter(a =>
      uniqueClasses.some(c => componentCSS.includes(a.name) || html.includes(a.name))
    );

    // JS 애니메이션 라이브러리 감지
    const jsAnimations: string[] = [];
    if (html.includes('data-aos')) jsAnimations.push('AOS');
    if (html.includes('gsap') || html.includes('TweenMax')) jsAnimations.push('GSAP');
    if (html.includes('lottie')) jsAnimations.push('Lottie');
    if (html.includes('swiper')) jsAnimations.push('Swiper');

    return {
      id: `skill-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      name: inferredName,
      type: inferredType,
      category: inferredCategory,

      html,
      css: componentCSS,
      js: jsAnimations.length > 0 ? `// Detected libraries: ${jsAnimations.join(', ')}` : undefined,

      styles: {
        componentCSS,
        classes: uniqueClasses,
        inlineStyles,
      },

      colors,

      typography: {
        fonts: this.extractedStyles!.typography.fontFamily.slice(0, 5),
        sizes: this.extractedStyles!.typography.fontSize.slice(0, 10),
        weights: this.extractedStyles!.typography.fontWeight,
      },

      animations: {
        css: componentAnimations,
        js: jsAnimations,
      },

      responsive: {
        breakpoints: this.extractedStyles!.breakpoints.map(b => b.query),
        mobileStyles: this.getResponsiveStyles(uniqueClasses, 'mobile'),
        tabletStyles: this.getResponsiveStyles(uniqueClasses, 'tablet'),
        desktopStyles: this.getResponsiveStyles(uniqueClasses, 'desktop'),
      },

      aiMetadata: {
        description: `${inferredType} component for ${inferredCategory}. Contains ${uniqueClasses.length} CSS classes.`,
        useCases: this.generateUseCases(inferredType, inferredCategory),
        dependencies: jsAnimations,
        implementationNotes: this.generateImplementationNotes(html, uniqueClasses, jsAnimations),
        codeSnippets: {
          react: this.generateReactSnippet(html, inferredName),
          html: html,
        },
      },

      source: {
        url: sourceUrl,
        file: sourceFile,
        extractedAt: new Date().toISOString(),
      },
    };
  }

  /**
   * 색상 분류
   */
  private categorizeColors(): AIReadySkillFormat['colors'] {
    const colors = this.extractedStyles?.colors || [];

    // 색상을 밝기로 분류
    const categorized: AIReadySkillFormat['colors'] = {
      primary: [],
      secondary: [],
      accent: [],
      text: [],
      background: [],
    };

    for (const color of colors.slice(0, 20)) {
      if (color.usage.includes('text')) {
        categorized.text.push(color.value);
      } else if (color.usage.includes('background')) {
        categorized.background.push(color.value);
      } else if (categorized.primary.length < 3) {
        categorized.primary.push(color.value);
      } else if (categorized.secondary.length < 3) {
        categorized.secondary.push(color.value);
      } else {
        categorized.accent.push(color.value);
      }
    }

    return categorized;
  }

  /**
   * 컴포넌트 타입 추론
   */
  private inferComponentType(html: string, classes: string[]): AIReadySkillFormat['type'] {
    const lowerHtml = html.toLowerCase();
    const classStr = classes.join(' ').toLowerCase();

    if (lowerHtml.includes('<nav') || classStr.includes('nav') || classStr.includes('menu')) {
      return 'component';
    }
    if (lowerHtml.includes('<section') || classStr.includes('section') || classStr.includes('hero')) {
      return 'section';
    }
    if (classStr.includes('slider') || classStr.includes('carousel') || classStr.includes('widget')) {
      return 'widget';
    }
    if (classStr.includes('btn') || classStr.includes('input') || classStr.includes('icon')) {
      return 'utility';
    }
    return 'component';
  }

  /**
   * 카테고리 추론
   */
  private inferCategory(html: string, classes: string[]): string {
    const lowerHtml = html.toLowerCase();
    const classStr = classes.join(' ').toLowerCase();
    const combined = lowerHtml + ' ' + classStr;

    if (combined.includes('nav') || combined.includes('menu')) return 'navigation';
    if (combined.includes('hero') || combined.includes('banner')) return 'hero';
    if (combined.includes('footer')) return 'footer';
    if (combined.includes('card')) return 'cards';
    if (combined.includes('btn') || combined.includes('button')) return 'buttons';
    if (combined.includes('form') || combined.includes('input')) return 'forms';
    if (combined.includes('modal') || combined.includes('popup')) return 'modals';
    if (combined.includes('slider') || combined.includes('carousel')) return 'sliders';
    if (combined.includes('testimonial') || combined.includes('review')) return 'testimonials';
    if (combined.includes('pricing') || combined.includes('price')) return 'pricing';
    if (combined.includes('feature')) return 'features';
    if (combined.includes('team') || combined.includes('about')) return 'about';
    if (combined.includes('gallery') || combined.includes('portfolio')) return 'gallery';

    return 'general';
  }

  /**
   * 컴포넌트 이름 추론
   */
  private inferComponentName(html: string, classes: string[], type: string): string {
    // 첫 번째 의미 있는 클래스 찾기
    const meaningfulClass = classes.find(c =>
      !c.startsWith('w-') &&
      !c.match(/^(flex|grid|container|wrapper|block|inline)$/) &&
      c.length > 2
    );

    if (meaningfulClass) {
      return this.toPascalCase(meaningfulClass);
    }

    // HTML 태그 기반
    const tagMatch = html.match(/<(\w+)/);
    if (tagMatch) {
      const tag = tagMatch[1];
      if (['nav', 'header', 'footer', 'section', 'article'].includes(tag)) {
        return this.toPascalCase(tag);
      }
    }

    return `${this.toPascalCase(type)}Component`;
  }

  private toPascalCase(str: string): string {
    return str
      .replace(/[-_]+/g, ' ')
      .replace(/[^\w\s]/g, '')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join('');
  }

  /**
   * 반응형 스타일 추출
   */
  private getResponsiveStyles(classes: string[], breakpoint: string): string {
    if (!this.extractedStyles) return '';

    const bp = this.extractedStyles.breakpoints.find(b => b.name === breakpoint);
    if (!bp) return '';

    // 해당 브레이크포인트의 미디어 쿼리 내 규칙 추출
    const mediaRegex = new RegExp(`@media[^{]*${bp.query.replace(/[()]/g, '\\$&')}[^{]*\\{([\\s\\S]*?)\\}\\s*\\}`, 'gi');
    const match = mediaRegex.exec(this.combinedCSS);

    if (match) {
      return match[1].trim();
    }

    return '';
  }

  /**
   * 사용 사례 생성
   */
  private generateUseCases(type: string, category: string): string[] {
    const useCases: Record<string, string[]> = {
      navigation: ['Main site navigation', 'Mobile menu', 'Breadcrumbs'],
      hero: ['Landing page hero', 'Product showcase banner', 'Welcome section'],
      footer: ['Site footer', 'Contact information', 'Social links'],
      cards: ['Product cards', 'Blog posts', 'Team members'],
      buttons: ['CTA buttons', 'Form submit', 'Navigation links'],
      forms: ['Contact form', 'Newsletter signup', 'Login form'],
      modals: ['Confirmation dialog', 'Image lightbox', 'Newsletter popup'],
      sliders: ['Image carousel', 'Testimonials', 'Featured products'],
      testimonials: ['Customer reviews', 'Case studies', 'Social proof'],
      pricing: ['Pricing tables', 'Plan comparison', 'Feature lists'],
      features: ['Service highlights', 'Product features', 'Benefits'],
      about: ['Team section', 'Company history', 'Mission statement'],
      gallery: ['Portfolio', 'Photo gallery', 'Work samples'],
      general: ['Reusable component', 'Page section', 'UI element'],
    };

    return useCases[category] || useCases.general;
  }

  /**
   * 구현 노트 생성
   */
  private generateImplementationNotes(html: string, classes: string[], jsLibs: string[]): string[] {
    const notes: string[] = [];

    if (classes.some(c => c.startsWith('w-'))) {
      notes.push('Contains Webflow-specific classes (w-*). May need adjustment for non-Webflow projects.');
    }

    if (jsLibs.length > 0) {
      notes.push(`Requires JavaScript libraries: ${jsLibs.join(', ')}`);
    }

    if (html.includes('data-')) {
      notes.push('Uses data attributes for functionality. Ensure proper initialization.');
    }

    if (html.includes('href="#"')) {
      notes.push('Contains placeholder links. Replace # with actual URLs.');
    }

    if (classes.length > 20) {
      notes.push('Complex component with many classes. Consider simplifying for maintainability.');
    }

    return notes;
  }

  /**
   * React 스니펫 생성
   */
  private generateReactSnippet(html: string, name: string): string {
    // 기본 React 컴포넌트 템플릿
    const cleanHtml = html
      .replace(/class="/g, 'className="')
      .replace(/for="/g, 'htmlFor="')
      .replace(/<!--[\s\S]*?-->/g, '')
      .trim();

    return `import React from 'react';

interface ${name}Props {
  className?: string;
}

export const ${name}: React.FC<${name}Props> = ({ className }) => {
  return (
    <div className={className}>
      ${cleanHtml.split('\n').map(line => '      ' + line).join('\n').trim()}
    </div>
  );
};

export default ${name};`;
  }

  /**
   * Markdown 형식으로 내보내기 (AI 참조용)
   */
  exportAsMarkdown(skill: AIReadySkillFormat): string {
    return `# ${skill.name}

## Overview
- **Type:** ${skill.type}
- **Category:** ${skill.category}
- **Source:** ${skill.source.url}
- **Extracted:** ${skill.source.extractedAt}

## Description
${skill.aiMetadata.description}

## Use Cases
${skill.aiMetadata.useCases.map(u => `- ${u}`).join('\n')}

## HTML
\`\`\`html
${skill.html}
\`\`\`

## CSS
\`\`\`css
${skill.css}
\`\`\`

## Styles
### Classes Used
${skill.styles.classes.map(c => `- \`.${c}\``).join('\n')}

### Colors
- **Primary:** ${skill.colors.primary.join(', ') || 'N/A'}
- **Secondary:** ${skill.colors.secondary.join(', ') || 'N/A'}
- **Text:** ${skill.colors.text.join(', ') || 'N/A'}
- **Background:** ${skill.colors.background.join(', ') || 'N/A'}

### Typography
- **Fonts:** ${skill.typography.fonts.join(', ') || 'N/A'}
- **Sizes:** ${skill.typography.sizes.slice(0, 5).join(', ') || 'N/A'}
- **Weights:** ${skill.typography.weights.join(', ') || 'N/A'}

## Animations
### CSS Animations
${skill.animations.css.length > 0
  ? skill.animations.css.map(a => `- **${a.name}:** ${a.type} (${a.duration || 'N/A'})`).join('\n')
  : 'None detected'}

### JavaScript Libraries
${skill.animations.js.length > 0
  ? skill.animations.js.map(j => `- ${j}`).join('\n')
  : 'None detected'}

## Responsive
### Breakpoints
${skill.responsive.breakpoints.slice(0, 5).map(b => `- \`${b}\``).join('\n') || 'None detected'}

## Implementation Notes
${skill.aiMetadata.implementationNotes.map(n => `- ${n}`).join('\n')}

## React Component
\`\`\`tsx
${skill.aiMetadata.codeSnippets.react}
\`\`\`

## Dependencies
${skill.aiMetadata.dependencies.length > 0
  ? skill.aiMetadata.dependencies.map(d => `- ${d}`).join('\n')
  : 'None'}
`;
  }
}

// ============================================
// 팩토리 함수
// ============================================

export async function extractComprehensiveStyles(downloadDir: string): Promise<ExtractedStyles> {
  const extractor = new ComprehensiveStyleExtractor(downloadDir);
  return extractor.analyze();
}

export async function createAIReadySkillFromHTML(
  downloadDir: string,
  html: string,
  sourceUrl: string,
  sourceFile: string
): Promise<AIReadySkillFormat> {
  const extractor = new ComprehensiveStyleExtractor(downloadDir);
  await extractor.analyze();
  return extractor.createAIReadySkill(html, sourceUrl, sourceFile);
}

export default ComprehensiveStyleExtractor;
