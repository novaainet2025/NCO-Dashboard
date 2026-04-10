/**
 * WebCloneAnalyzer - 웹사이트 클론을 위한 종합 분석 모듈
 *
 * 기능:
 * 1. Playwright로 전체 페이지 스크롤 캡처
 * 2. DOM 구조를 섹션별로 추출
 * 3. Computed CSS를 추출
 * 4. 애니메이션 속성 감지
 * 5. 이미지/폰트 에셋 추출
 *
 * Vibe Coding 통합을 위한 설계
 */

import type { Page, Browser, BrowserContext } from 'playwright';

// ============================================
// Type Definitions
// ============================================

/** 섹션 타입 */
export type SectionType =
  | 'header'
  | 'hero'
  | 'nav'
  | 'features'
  | 'testimonials'
  | 'pricing'
  | 'cta'
  | 'footer'
  | 'content'
  | 'gallery'
  | 'form'
  | 'unknown';

/** DOM 노드 정보 */
export interface DOMNode {
  id: string;
  tagName: string;
  className: string;
  attributes: Record<string, string>;
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  computedStyles: Record<string, string>;
  children: DOMNode[];
  textContent?: string;
  innerHTML?: string;
}

/** 섹션 정보 */
export interface PageSection {
  id: string;
  type: SectionType;
  element: DOMNode;
  screenshot?: string; // base64 encoded
  styles: ExtractedStyles;
  animations: AnimationInfo[];
  assets: SectionAssets;
}

/** 추출된 스타일 */
export interface ExtractedStyles {
  /** 기본 스타일 */
  base: Record<string, string>;
  /** Hover 상태 스타일 */
  hover?: Record<string, string>;
  /** Focus 상태 스타일 */
  focus?: Record<string, string>;
  /** Active 상태 스타일 */
  active?: Record<string, string>;
  /** Media Query 스타일 */
  mediaQueries: MediaQueryStyle[];
  /** CSS 변수 */
  cssVariables: Record<string, string>;
  /** ::before 가상 요소 */
  before?: Record<string, string>;
  /** ::after 가상 요소 */
  after?: Record<string, string>;
}

/** Media Query 스타일 */
export interface MediaQueryStyle {
  query: string;
  styles: Record<string, string>;
}

/** 애니메이션 정보 */
export interface AnimationInfo {
  type: 'css-animation' | 'css-transition' | 'gsap' | 'lottie' | 'scroll-trigger' | 'framer-motion';
  name?: string;
  duration?: string;
  timing?: string;
  delay?: string;
  keyframes?: KeyframeInfo[];
  trigger?: 'load' | 'scroll' | 'hover' | 'click';
  properties?: Record<string, unknown>;
}

/** Keyframe 정보 */
export interface KeyframeInfo {
  offset: string; // '0%', '50%', '100%'
  styles: Record<string, string>;
}

/** 섹션 에셋 */
export interface SectionAssets {
  images: AssetInfo[];
  fonts: FontInfo[];
  videos: AssetInfo[];
  icons: AssetInfo[];
}

/** 에셋 정보 */
export interface AssetInfo {
  url: string;
  localPath?: string;
  type: string;
  size?: number;
  dimensions?: { width: number; height: number };
}

/** 폰트 정보 */
export interface FontInfo {
  family: string;
  weight?: string;
  style?: string;
  src?: string;
  format?: string;
}

/** 전체 페이지 분석 결과 */
export interface PageAnalysisResult {
  url: string;
  title: string;
  viewport: { width: number; height: number };
  fullPageHeight: number;
  sections: PageSection[];
  globalStyles: {
    cssVariables: Record<string, string>;
    fonts: FontInfo[];
    keyframes: Record<string, KeyframeInfo[]>;
  };
  assets: {
    images: AssetInfo[];
    fonts: FontInfo[];
    videos: AssetInfo[];
    stylesheets: string[];
    scripts: string[];
  };
  metadata: {
    analyzedAt: Date;
    duration: number;
    errors: string[];
  };
}

/** 스크롤 캡처 옵션 */
export interface ScrollCaptureOptions {
  /** 뷰포트 너비 */
  viewportWidth?: number;
  /** 뷰포트 높이 */
  viewportHeight?: number;
  /** 스크롤 간격 (px) */
  scrollStep?: number;
  /** 스크롤 후 대기 시간 (ms) */
  waitAfterScroll?: number;
  /** 스크린샷 저장 디렉토리 */
  outputDir?: string;
  /** fullPage 스크린샷 사용 */
  useFullPage?: boolean;
  /** 레이지 로딩 요소 대기 */
  waitForLazyLoad?: boolean;
  /** 애니메이션 완료 대기 */
  waitForAnimations?: boolean;
}

// ============================================
// 1. Playwright 전체 페이지 스크롤 캡처
// ============================================

/**
 * 전체 페이지를 스크롤하며 캡처하는 함수
 *
 * @description
 * - 페이지를 점진적으로 스크롤하면서 레이지 로딩 요소 로드
 * - 각 스크롤 위치에서 뷰포트 스크린샷 또는 전체 fullPage 스크린샷
 * - 스크롤 애니메이션/트리거 감지를 위한 상태 기록
 */
export async function captureFullPageWithScroll(
  page: Page,
  options: ScrollCaptureOptions = {}
): Promise<{
  screenshots: Array<{ scrollY: number; path: string }>;
  fullPageScreenshot?: string;
  pageHeight: number;
}> {
  const {
    viewportWidth = 1920,
    viewportHeight = 1080,
    scrollStep = 500,
    waitAfterScroll = 300,
    outputDir = './screenshots',
    useFullPage = true,
    waitForLazyLoad = true,
    waitForAnimations = true,
  } = options;

  // 뷰포트 설정
  await page.setViewportSize({ width: viewportWidth, height: viewportHeight });

  // 페이지 전체 높이 계산
  const pageHeight = await page.evaluate(() => {
    return Math.max(
      document.body.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.clientHeight,
      document.documentElement.scrollHeight,
      document.documentElement.offsetHeight
    );
  });

  const screenshots: Array<{ scrollY: number; path: string }> = [];

  // 점진적 스크롤로 레이지 로딩 요소 트리거
  let currentScrollY = 0;
  let scrollIndex = 0;

  while (currentScrollY < pageHeight) {
    // 스크롤 이동
    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'instant' });
    }, currentScrollY);

    // 스크롤 후 대기 (레이지 로딩 및 애니메이션)
    await page.waitForTimeout(waitAfterScroll);

    // 레이지 로딩 요소 대기
    if (waitForLazyLoad) {
      await waitForLazyLoadedImages(page);
    }

    // 애니메이션 완료 대기
    if (waitForAnimations) {
      await waitForAnimationsComplete(page);
    }

    // 현재 뷰포트 스크린샷 (옵션)
    if (!useFullPage) {
      const screenshotPath = `${outputDir}/scroll-${scrollIndex}-y${currentScrollY}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: false });
      screenshots.push({ scrollY: currentScrollY, path: screenshotPath });
    }

    currentScrollY += scrollStep;
    scrollIndex++;
  }

  // 페이지 상단으로 복귀
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);

  // 전체 페이지 스크린샷
  let fullPageScreenshot: string | undefined;
  if (useFullPage) {
    const fullPagePath = `${outputDir}/fullpage.png`;
    await page.screenshot({ path: fullPagePath, fullPage: true });
    fullPageScreenshot = fullPagePath;
  }

  return {
    screenshots,
    fullPageScreenshot,
    pageHeight,
  };
}

/**
 * 레이지 로딩 이미지 대기
 */
async function waitForLazyLoadedImages(page: Page, timeout = 5000): Promise<void> {
  await page.evaluate(async (timeoutMs) => {
    const images = Array.from(document.querySelectorAll('img[loading="lazy"], img[data-src]'));

    await Promise.all(
      images.map(
        (img) =>
          new Promise<void>((resolve) => {
            if ((img as unknown as HTMLImageElement).complete) {
              resolve();
              return;
            }
            const timer = setTimeout(resolve, timeoutMs);
            img.addEventListener('load', () => {
              clearTimeout(timer);
              resolve();
            });
            img.addEventListener('error', () => {
              clearTimeout(timer);
              resolve();
            });
          })
      )
    );
  }, timeout);
}

/**
 * CSS 애니메이션 완료 대기
 */
async function waitForAnimationsComplete(page: Page, timeout = 3000): Promise<void> {
  await page.evaluate(async (timeoutMs) => {
    const animations = document.getAnimations();
    if (animations.length === 0) return;

    const animationPromises = animations.map(
      (animation) =>
        new Promise<void>((resolve) => {
          if (animation.playState === 'finished') {
            resolve();
            return;
          }
          const timer = setTimeout(resolve, timeoutMs);
          animation.addEventListener('finish', () => {
            clearTimeout(timer);
            resolve();
          });
        })
    );

    await Promise.race([Promise.all(animationPromises), new Promise((r) => setTimeout(r, timeoutMs))]);
  }, timeout);
}

// ============================================
// 2. DOM 구조 섹션별 추출
// ============================================

/**
 * DOM 구조를 섹션별로 추출
 *
 * @description
 * - semantic 태그 기반 섹션 식별 (header, nav, main, section, article, footer)
 * - 계층적 DOM 트리 구조 추출
 * - 각 섹션의 역할 자동 분류
 */
export async function extractDOMBySections(page: Page): Promise<PageSection[]> {
  const sectionsData = await page.evaluate(() => {
    // 섹션 타입 추론
    function inferSectionType(element: Element): string {
      const tag = element.tagName.toLowerCase();
      const className = element.className?.toString().toLowerCase() || '';
      const id = element.id?.toLowerCase() || '';
      const text = element.textContent?.toLowerCase() || '';

      // 태그 기반 추론
      if (tag === 'header') return 'header';
      if (tag === 'nav') return 'nav';
      if (tag === 'footer') return 'footer';

      // 클래스/ID 기반 추론
      const patterns: Array<{ type: string; keywords: string[] }> = [
        { type: 'hero', keywords: ['hero', 'banner', 'jumbotron', 'showcase', 'intro'] },
        { type: 'nav', keywords: ['nav', 'menu', 'navigation'] },
        { type: 'features', keywords: ['feature', 'benefit', 'service', 'capability'] },
        { type: 'testimonials', keywords: ['testimonial', 'review', 'feedback', 'quote'] },
        { type: 'pricing', keywords: ['pricing', 'price', 'plan', 'subscription'] },
        { type: 'cta', keywords: ['cta', 'call-to-action', 'subscribe', 'signup'] },
        { type: 'footer', keywords: ['footer', 'bottom'] },
        { type: 'gallery', keywords: ['gallery', 'portfolio', 'showcase', 'grid'] },
        { type: 'form', keywords: ['form', 'contact', 'input'] },
      ];

      for (const { type, keywords } of patterns) {
        for (const keyword of keywords) {
          if (className.includes(keyword) || id.includes(keyword)) {
            return type;
          }
        }
      }

      // 콘텐츠 기반 추론
      if (element.querySelector('form')) return 'form';
      if (element.querySelectorAll('img').length > 3) return 'gallery';

      return 'content';
    }

    // BoundingBox 추출
    function getBoundingBox(element: Element) {
      const rect = element.getBoundingClientRect();
      return {
        x: Math.round(rect.x + window.scrollX),
        y: Math.round(rect.y + window.scrollY),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    }

    // 속성 추출
    function getAttributes(element: Element): Record<string, string> {
      const attrs: Record<string, string> = {};
      for (const attr of Array.from(element.attributes)) {
        if (attr.value.length < 500) {
          attrs[attr.name] = attr.value;
        }
      }
      return attrs;
    }

    // Computed Styles 추출 (중요 속성만)
    function getComputedStyles(element: Element): Record<string, string> {
      const computed = window.getComputedStyle(element);
      const importantProps = [
        'display',
        'position',
        'width',
        'height',
        'max-width',
        'max-height',
        'margin',
        'padding',
        'background',
        'background-color',
        'background-image',
        'color',
        'font-family',
        'font-size',
        'font-weight',
        'line-height',
        'text-align',
        'flex-direction',
        'justify-content',
        'align-items',
        'gap',
        'grid-template-columns',
        'border',
        'border-radius',
        'box-shadow',
        'opacity',
        'transform',
        'transition',
        'animation',
      ];

      const styles: Record<string, string> = {};
      for (const prop of importantProps) {
        const value = computed.getPropertyValue(prop);
        if (value && value !== 'none' && value !== 'auto' && value !== 'normal' && value !== '0px') {
          styles[prop] = value;
        }
      }
      return styles;
    }

    // 섹션 요소 찾기
    const sectionSelectors = ['header', 'nav', 'main', 'section', 'article', 'aside', 'footer'];
    const sections: Element[] = [];

    // 1단계: semantic 태그 찾기
    for (const selector of sectionSelectors) {
      const elements = document.querySelectorAll(selector);
      elements.forEach((el) => {
        // 중첩된 섹션 제외 (부모가 이미 섹션인 경우)
        const parentSection = el.parentElement?.closest(sectionSelectors.join(','));
        if (!parentSection || parentSection === el) {
          sections.push(el);
        }
      });
    }

    // 2단계: body 직계 자식 중 섹션이 없으면 div도 포함
    if (sections.length === 0) {
      const bodyChildren = document.body.children;
      for (const child of Array.from(bodyChildren)) {
        if (child.tagName !== 'SCRIPT' && child.tagName !== 'STYLE') {
          sections.push(child);
        }
      }
    }

    // 섹션 데이터 구성
    return sections.map((element, index) => ({
      id: element.id || `section-${index}`,
      type: inferSectionType(element),
      tagName: element.tagName.toLowerCase(),
      className: element.className?.toString() || '',
      attributes: getAttributes(element),
      boundingBox: getBoundingBox(element),
      computedStyles: getComputedStyles(element),
      innerHTML: element.innerHTML.substring(0, 50000), // 50KB 제한
      textContent: element.textContent?.substring(0, 5000) || '',
    }));
  });

  // PageSection 형식으로 변환
  return sectionsData.map((data) => ({
    id: data.id,
    type: data.type as SectionType,
    element: {
      id: data.id,
      tagName: data.tagName,
      className: data.className,
      attributes: data.attributes,
      boundingBox: data.boundingBox,
      computedStyles: data.computedStyles,
      children: [], // 필요시 재귀 추출
      innerHTML: data.innerHTML,
      textContent: data.textContent,
    },
    styles: {
      base: data.computedStyles,
      mediaQueries: [],
      cssVariables: {},
    },
    animations: [],
    assets: {
      images: [],
      fonts: [],
      videos: [],
      icons: [],
    },
  }));
}

// ============================================
// 3. Computed CSS 추출
// ============================================

/**
 * 요소의 완전한 Computed CSS 추출
 *
 * @description
 * - getComputedStyle로 모든 계산된 스타일 추출
 * - pseudo-class 스타일 (:hover, :focus, :active)
 * - pseudo-element 스타일 (::before, ::after)
 * - CSS 변수 해석
 */
export async function extractComputedCSS(
  page: Page,
  selector: string
): Promise<ExtractedStyles | null> {
  return await page.evaluate((sel) => {
    const element = document.querySelector(sel);
    if (!element) return null;

    // 모든 CSS 속성
    const allProperties = [
      // Layout
      'display',
      'position',
      'top',
      'right',
      'bottom',
      'left',
      'float',
      'clear',
      'z-index',
      // Flexbox
      'flex',
      'flex-direction',
      'flex-wrap',
      'justify-content',
      'align-items',
      'align-content',
      'order',
      'flex-grow',
      'flex-shrink',
      'flex-basis',
      'gap',
      // Grid
      'grid-template-columns',
      'grid-template-rows',
      'grid-column',
      'grid-row',
      'grid-gap',
      // Box Model
      'width',
      'height',
      'min-width',
      'min-height',
      'max-width',
      'max-height',
      'margin',
      'margin-top',
      'margin-right',
      'margin-bottom',
      'margin-left',
      'padding',
      'padding-top',
      'padding-right',
      'padding-bottom',
      'padding-left',
      'box-sizing',
      // Typography
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'line-height',
      'letter-spacing',
      'word-spacing',
      'text-align',
      'text-decoration',
      'text-transform',
      'white-space',
      'color',
      // Background
      'background',
      'background-color',
      'background-image',
      'background-position',
      'background-size',
      'background-repeat',
      'background-attachment',
      // Border
      'border',
      'border-width',
      'border-style',
      'border-color',
      'border-radius',
      'border-top',
      'border-right',
      'border-bottom',
      'border-left',
      // Effects
      'opacity',
      'box-shadow',
      'text-shadow',
      'filter',
      'backdrop-filter',
      // Transform
      'transform',
      'transform-origin',
      'perspective',
      // Transition & Animation
      'transition',
      'transition-property',
      'transition-duration',
      'transition-timing-function',
      'transition-delay',
      'animation',
      'animation-name',
      'animation-duration',
      'animation-timing-function',
      'animation-delay',
      'animation-iteration-count',
      'animation-direction',
      'animation-fill-mode',
      // Other
      'overflow',
      'overflow-x',
      'overflow-y',
      'cursor',
      'visibility',
      'pointer-events',
      'user-select',
      'clip-path',
      'mask',
      'outline',
    ];

    function extractStyles(el: Element, pseudo?: string): Record<string, string> {
      const computed = window.getComputedStyle(el, pseudo || null);
      const styles: Record<string, string> = {};

      for (const prop of allProperties) {
        const value = computed.getPropertyValue(prop);
        // 기본값이 아닌 것만 추출
        if (value && value !== 'none' && value !== 'auto' && value !== 'normal' && value !== '0px' && value !== 'rgba(0, 0, 0, 0)') {
          styles[prop] = value;
        }
      }

      return styles;
    }

    // CSS 변수 추출
    function extractCSSVariables(): Record<string, string> {
      const variables: Record<string, string> = {};

      // :root에서 변수 추출
      const rootStyles = window.getComputedStyle(document.documentElement);
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const rules = (sheet as CSSStyleSheet).cssRules;
          if (!rules) continue;

          for (const rule of Array.from(rules)) {
            if (rule instanceof CSSStyleRule && (rule.selectorText === ':root' || rule.selectorText === 'html')) {
              for (let i = 0; i < rule.style.length; i++) {
                const prop = rule.style[i];
                if (prop.startsWith('--')) {
                  variables[prop] = rule.style.getPropertyValue(prop);
                }
              }
            }
          }
        } catch {
          // CORS 제한
        }
      }

      return variables;
    }

    // Media Query 추출
    function extractMediaQueries(el: Element): Array<{ query: string; styles: Record<string, string> }> {
      const mediaStyles: Array<{ query: string; styles: Record<string, string> }> = [];

      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const rules = (sheet as CSSStyleSheet).cssRules;
          if (!rules) continue;

          for (const rule of Array.from(rules)) {
            if (rule instanceof CSSMediaRule) {
              const query = rule.conditionText || rule.media.mediaText;
              const matchingStyles: Record<string, string> = {};

              for (const innerRule of Array.from(rule.cssRules)) {
                if (innerRule instanceof CSSStyleRule) {
                  try {
                    if (el.matches(innerRule.selectorText)) {
                      for (let i = 0; i < innerRule.style.length; i++) {
                        const prop = innerRule.style[i];
                        matchingStyles[prop] = innerRule.style.getPropertyValue(prop);
                      }
                    }
                  } catch {
                    // Invalid selector
                  }
                }
              }

              if (Object.keys(matchingStyles).length > 0) {
                mediaStyles.push({ query, styles: matchingStyles });
              }
            }
          }
        } catch {
          // CORS 제한
        }
      }

      return mediaStyles;
    }

    return {
      base: extractStyles(element),
      hover: extractStyles(element), // 실제 hover는 트리거 필요
      focus: extractStyles(element),
      active: extractStyles(element),
      before: extractStyles(element, '::before'),
      after: extractStyles(element, '::after'),
      mediaQueries: extractMediaQueries(element),
      cssVariables: extractCSSVariables(),
    };
  }, selector);
}

// ============================================
// 4. 애니메이션 속성 감지
// ============================================

/**
 * 페이지의 모든 애니메이션 감지
 *
 * @description
 * - CSS @keyframes 애니메이션
 * - CSS transition
 * - GSAP 애니메이션 감지
 * - ScrollTrigger/Intersection Observer 패턴
 * - Framer Motion variants
 * - Lottie 애니메이션
 */
export async function detectAnimations(page: Page): Promise<AnimationInfo[]> {
  return await page.evaluate(() => {
    const animations: AnimationInfo[] = [];

    // 1. CSS Keyframes 애니메이션 추출
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSKeyframesRule) {
            const keyframes: Array<{ offset: string; styles: Record<string, string> }> = [];

            for (const keyframe of Array.from(rule.cssRules)) {
              if (keyframe instanceof CSSKeyframeRule) {
                const styles: Record<string, string> = {};
                for (let i = 0; i < keyframe.style.length; i++) {
                  const prop = keyframe.style[i];
                  styles[prop] = keyframe.style.getPropertyValue(prop);
                }
                keyframes.push({
                  offset: keyframe.keyText,
                  styles,
                });
              }
            }

            animations.push({
              type: 'css-animation',
              name: rule.name,
              keyframes,
            });
          }
        }
      } catch {
        // CORS 제한
      }
    }

    // 2. 요소의 CSS transition/animation 감지
    document.querySelectorAll('*').forEach((element) => {
      const computed = window.getComputedStyle(element);

      // Transition 감지
      const transitionProperty = computed.transitionProperty;
      if (transitionProperty && transitionProperty !== 'none' && transitionProperty !== 'all') {
        const properties = transitionProperty.split(',').map((p) => p.trim());
        const durations = computed.transitionDuration.split(',').map((d) => d.trim());
        const timings = computed.transitionTimingFunction.split(',').map((t) => t.trim());
        const delays = computed.transitionDelay.split(',').map((d) => d.trim());

        properties.forEach((prop, i) => {
          if (prop && prop !== 'none') {
            animations.push({
              type: 'css-transition',
              name: `transition-${prop}`,
              properties: { property: prop },
              duration: durations[i] || durations[0],
              timing: timings[i] || timings[0],
              delay: delays[i] || delays[0],
              trigger: 'hover',
            });
          }
        });
      }

      // Animation 감지
      const animationName = computed.animationName;
      if (animationName && animationName !== 'none') {
        const names = animationName.split(',').map((n) => n.trim());
        const durations = computed.animationDuration.split(',').map((d) => d.trim());
        const timings = computed.animationTimingFunction.split(',').map((t) => t.trim());
        const delays = computed.animationDelay.split(',').map((d) => d.trim());
        const iterations = computed.animationIterationCount.split(',').map((i) => i.trim());

        names.forEach((name, i) => {
          if (name && name !== 'none') {
            animations.push({
              type: 'css-animation',
              name,
              duration: durations[i] || durations[0],
              timing: timings[i] || timings[0],
              delay: delays[i] || delays[0],
              properties: {
                iterationCount: iterations[i] || iterations[0],
              },
              trigger: 'load',
            });
          }
        });
      }
    });

    // 3. GSAP/ScrollTrigger 감지 (전역 객체 확인)
    const windowWithGsap = window as unknown as { gsap?: unknown; ScrollTrigger?: unknown; lottie?: unknown };
    if (windowWithGsap.gsap) {
      animations.push({
        type: 'gsap',
        name: 'gsap-detected',
        properties: { detected: true },
      });
    }

    if (windowWithGsap.ScrollTrigger) {
      animations.push({
        type: 'scroll-trigger',
        name: 'scrolltrigger-detected',
        trigger: 'scroll',
        properties: { detected: true },
      });
    }

    // 4. Framer Motion 감지
    const framerElements = document.querySelectorAll('[data-framer-component-type]');
    if (framerElements.length > 0) {
      animations.push({
        type: 'framer-motion',
        name: 'framer-motion-detected',
        properties: {
          elementCount: framerElements.length,
        },
      });
    }

    // 5. Lottie 감지
    if (windowWithGsap.lottie) {
      animations.push({
        type: 'lottie',
        name: 'lottie-detected',
        properties: { detected: true },
      });
    }

    // 6. 스크롤 기반 애니메이션 요소 감지 (data 속성)
    const scrollAnimElements = document.querySelectorAll(
      '[data-aos], [data-scroll], [data-animate], [data-reveal], [class*="aos-"], [class*="scroll-"]'
    );
    scrollAnimElements.forEach((el, i) => {
      animations.push({
        type: 'scroll-trigger',
        name: `scroll-animation-${i}`,
        trigger: 'scroll',
        properties: {
          element: el.tagName,
          className: el.className,
        },
      });
    });

    return animations;
  });
}

// ============================================
// 5. 이미지/폰트 에셋 추출
// ============================================

/**
 * 페이지의 모든 에셋 추출
 *
 * @description
 * - 이미지: img src, srcset, background-image, SVG
 * - 폰트: @font-face, Google Fonts, 시스템 폰트
 * - 비디오: video src, source
 * - 아이콘: SVG inline, icon fonts
 */
export async function extractAssets(page: Page): Promise<{
  images: AssetInfo[];
  fonts: FontInfo[];
  videos: AssetInfo[];
  icons: AssetInfo[];
  stylesheets: string[];
  scripts: string[];
}> {
  return await page.evaluate(() => {
    const assets = {
      images: [] as Array<{ url: string; type: string; dimensions?: { width: number; height: number } }>,
      fonts: [] as Array<{ family: string; weight?: string; style?: string; src?: string; format?: string }>,
      videos: [] as Array<{ url: string; type: string }>,
      icons: [] as Array<{ url: string; type: string }>,
      stylesheets: [] as string[],
      scripts: [] as string[],
    };

    const seenUrls = new Set<string>();

    // 이미지 추출
    document.querySelectorAll('img').forEach((img) => {
      const src = img.src || img.getAttribute('data-src');
      if (src && !seenUrls.has(src)) {
        seenUrls.add(src);
        assets.images.push({
          url: src,
          type: 'img',
          dimensions: img.naturalWidth
            ? { width: img.naturalWidth, height: img.naturalHeight }
            : undefined,
        });
      }

      // srcset 파싱
      const srcset = img.getAttribute('srcset');
      if (srcset) {
        srcset.split(',').forEach((entry) => {
          const url = entry.trim().split(/\s+/)[0];
          if (url && !seenUrls.has(url)) {
            seenUrls.add(url);
            assets.images.push({ url, type: 'srcset' });
          }
        });
      }
    });

    // picture > source
    document.querySelectorAll('picture source').forEach((source) => {
      const srcset = source.getAttribute('srcset');
      if (srcset) {
        srcset.split(',').forEach((entry) => {
          const url = entry.trim().split(/\s+/)[0];
          if (url && !seenUrls.has(url)) {
            seenUrls.add(url);
            assets.images.push({ url, type: 'picture-source' });
          }
        });
      }
    });

    // background-image
    document.querySelectorAll('*').forEach((el) => {
      const bg = window.getComputedStyle(el).backgroundImage;
      if (bg && bg !== 'none') {
        const matches = Array.from(bg.matchAll(/url\(['"]?([^'")\s]+)['"]?\)/g));
        for (const match of matches) {
          const url = match[1];
          if (url && !url.startsWith('data:') && !seenUrls.has(url)) {
            seenUrls.add(url);
            assets.images.push({ url, type: 'background' });
          }
        }
      }
    });

    // 폰트 추출
    const seenFonts = new Set<string>();
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSFontFaceRule) {
            const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
            const weight = rule.style.getPropertyValue('font-weight');
            const style = rule.style.getPropertyValue('font-style');
            const src = rule.style.getPropertyValue('src');

            const key = `${family}-${weight}-${style}`;
            if (!seenFonts.has(key)) {
              seenFonts.add(key);

              // format 추출
              const formatMatch = src.match(/format\(['"]?([^'")\s]+)['"]?\)/);
              const format = formatMatch ? formatMatch[1] : undefined;

              assets.fonts.push({
                family,
                weight: weight || undefined,
                style: style || undefined,
                src: src || undefined,
                format,
              });
            }
          }
        }
      } catch {
        // CORS 제한
      }
    }

    // Google Fonts 링크
    document.querySelectorAll('link[href*="fonts.googleapis.com"]').forEach((link) => {
      const href = (link as HTMLLinkElement).href;
      const familyMatch = href.match(/family=([^&]+)/);
      if (familyMatch) {
        const families = decodeURIComponent(familyMatch[1]).split('|');
        families.forEach((f) => {
          const [family] = f.split(':');
          if (!seenFonts.has(family)) {
            seenFonts.add(family);
            assets.fonts.push({
              family,
              src: href,
              format: 'google-fonts',
            });
          }
        });
      }
    });

    // 비디오 추출
    document.querySelectorAll('video').forEach((video) => {
      const src = video.src || video.getAttribute('data-src');
      if (src && !seenUrls.has(src)) {
        seenUrls.add(src);
        assets.videos.push({ url: src, type: 'video' });
      }

      video.querySelectorAll('source').forEach((source) => {
        const srcUrl = source.src;
        if (srcUrl && !seenUrls.has(srcUrl)) {
          seenUrls.add(srcUrl);
          assets.videos.push({ url: srcUrl, type: 'video-source' });
        }
      });
    });

    // SVG 아이콘 (inline)
    document.querySelectorAll('svg').forEach((svg, i) => {
      const svgString = svg.outerHTML;
      if (svgString.length < 10000) {
        // 10KB 미만만
        assets.icons.push({
          url: `data:image/svg+xml,${encodeURIComponent(svgString)}`,
          type: 'svg-inline',
        });
      }
    });

    // 스타일시트
    document.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
      const href = (link as HTMLLinkElement).href;
      if (href) {
        assets.stylesheets.push(href);
      }
    });

    // 스크립트
    document.querySelectorAll('script[src]').forEach((script) => {
      const src = (script as HTMLScriptElement).src;
      if (src) {
        assets.scripts.push(src);
      }
    });

    return assets;
  });
}

// ============================================
// 메인 분석 함수
// ============================================

/**
 * 웹페이지 전체 분석
 *
 * @description
 * 모든 분석 기능을 통합하여 실행하고 결과 반환
 */
export async function analyzeWebPage(
  page: Page,
  options: {
    captureScreenshots?: boolean;
    outputDir?: string;
  } = {}
): Promise<PageAnalysisResult> {
  const startTime = Date.now();
  const errors: string[] = [];

  // 기본 정보 추출
  const url = page.url();
  const title = await page.title();
  const viewport = page.viewportSize() || { width: 1920, height: 1080 };

  // 1. 전체 페이지 스크롤 캡처 (레이지 로딩 트리거)
  let fullPageHeight = 0;
  if (options.captureScreenshots) {
    try {
      const captureResult = await captureFullPageWithScroll(page, {
        outputDir: options.outputDir || './screenshots',
      });
      fullPageHeight = captureResult.pageHeight;
    } catch (e) {
      errors.push(`Screenshot capture failed: ${e}`);
      fullPageHeight = await page.evaluate(() => document.body.scrollHeight);
    }
  } else {
    fullPageHeight = await page.evaluate(() => document.body.scrollHeight);
    // 레이지 로딩 트리거를 위한 빠른 스크롤
    await page.evaluate(async () => {
      const height = document.body.scrollHeight;
      for (let y = 0; y < height; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 100));
      }
      window.scrollTo(0, 0);
    });
  }

  // 2. DOM 섹션 추출
  let sections: PageSection[] = [];
  try {
    sections = await extractDOMBySections(page);
  } catch (e) {
    errors.push(`DOM extraction failed: ${e}`);
  }

  // 3. 애니메이션 감지
  let animations: AnimationInfo[] = [];
  try {
    animations = await detectAnimations(page);
  } catch (e) {
    errors.push(`Animation detection failed: ${e}`);
  }

  // 4. 에셋 추출
  let assets = {
    images: [] as AssetInfo[],
    fonts: [] as FontInfo[],
    videos: [] as AssetInfo[],
    stylesheets: [] as string[],
    scripts: [] as string[],
  };
  try {
    const extractedAssets = await extractAssets(page);
    assets = {
      images: extractedAssets.images,
      fonts: extractedAssets.fonts,
      videos: extractedAssets.videos,
      stylesheets: extractedAssets.stylesheets,
      scripts: extractedAssets.scripts,
    };
  } catch (e) {
    errors.push(`Asset extraction failed: ${e}`);
  }

  // 5. 전역 CSS 변수 추출
  let cssVariables: Record<string, string> = {};
  try {
    const globalStyles = await extractComputedCSS(page, ':root');
    cssVariables = globalStyles?.cssVariables || {};
  } catch (e) {
    errors.push(`CSS variables extraction failed: ${e}`);
  }

  // 6. Keyframes 추출
  const keyframes: Record<string, KeyframeInfo[]> = {};
  animations
    .filter((a) => a.type === 'css-animation' && a.keyframes)
    .forEach((a) => {
      if (a.name && a.keyframes) {
        keyframes[a.name] = a.keyframes;
      }
    });

  return {
    url,
    title,
    viewport,
    fullPageHeight,
    sections,
    globalStyles: {
      cssVariables,
      fonts: assets.fonts,
      keyframes,
    },
    assets,
    metadata: {
      analyzedAt: new Date(),
      duration: Date.now() - startTime,
      errors,
    },
  };
}

// ============================================
// Vibe Coding 통합 헬퍼
// ============================================

/**
 * Vibe Coding용 컴포넌트 생성 데이터로 변환
 */
export function toVibeComponentData(section: PageSection): {
  componentType: string;
  props: Record<string, unknown>;
  styles: Record<string, string>;
  children: unknown[];
} {
  return {
    componentType: section.type,
    props: {
      id: section.id,
      className: section.element.className,
      ...section.element.attributes,
    },
    styles: section.styles.base,
    children: [],
  };
}

/**
 * Tailwind CSS 클래스로 변환
 */
export function toTailwindClasses(styles: Record<string, string>): string {
  const classes: string[] = [];

  // Display
  if (styles.display === 'flex') classes.push('flex');
  if (styles.display === 'grid') classes.push('grid');
  if (styles.display === 'block') classes.push('block');
  if (styles.display === 'inline-flex') classes.push('inline-flex');

  // Flex direction
  if (styles['flex-direction'] === 'column') classes.push('flex-col');
  if (styles['flex-direction'] === 'row') classes.push('flex-row');

  // Justify content
  if (styles['justify-content'] === 'center') classes.push('justify-center');
  if (styles['justify-content'] === 'space-between') classes.push('justify-between');
  if (styles['justify-content'] === 'flex-start') classes.push('justify-start');
  if (styles['justify-content'] === 'flex-end') classes.push('justify-end');

  // Align items
  if (styles['align-items'] === 'center') classes.push('items-center');
  if (styles['align-items'] === 'flex-start') classes.push('items-start');
  if (styles['align-items'] === 'flex-end') classes.push('items-end');

  // Text alignment
  if (styles['text-align'] === 'center') classes.push('text-center');
  if (styles['text-align'] === 'left') classes.push('text-left');
  if (styles['text-align'] === 'right') classes.push('text-right');

  // Position
  if (styles.position === 'relative') classes.push('relative');
  if (styles.position === 'absolute') classes.push('absolute');
  if (styles.position === 'fixed') classes.push('fixed');
  if (styles.position === 'sticky') classes.push('sticky');

  // 추가적인 변환은 필요에 따라 확장

  return classes.join(' ');
}

export default {
  captureFullPageWithScroll,
  extractDOMBySections,
  extractComputedCSS,
  detectAnimations,
  extractAssets,
  analyzeWebPage,
  toVibeComponentData,
  toTailwindClasses,
};
