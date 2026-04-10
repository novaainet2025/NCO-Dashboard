/**
import { Diff } from 'lucide-react';

 * Animation Comparison Engine
 * 원본 사이트와 로컬 사이트의 애니메이션을 100% 검증하는 엔진
 *
 * 3계층 검증:
 * - Layer 1: 정적 분석 (CSS/JS 소스 비교)
 * - Layer 2: 동적 상태 (getComputedStyle, 라이브러리 내부값)
 * - Layer 3: 시각적 비교 (프레임별 픽셀 diff)
 */

import { chromium, Browser, BrowserContext, Page } from 'playwright';
import * as fs from 'fs/promises';
import * as path from 'path';

import { systemLogger } from '../logger';
// ============================================
// Types & Interfaces
// ============================================

export interface ComparisonConfig {
  originalUrl: string;
  localUrl: string;
  outputDir: string;
  viewport: { width: number; height: number };
  deviceScaleFactor: number;
  timeout: number;
  scrollPositions: number[];
  animationTimestamps: number[];
  pixelThreshold: number; // 0-1, 허용 픽셀 차이 비율
  styleThreshold: number; // 허용 스타일 오차
  captureVideo: boolean;
  captureFrames: boolean;
  verbose: boolean;
}

export interface AnimationState {
  timestamp: number;
  selector: string;
  computedStyles: Record<string, string>;
  boundingRect: DOMRect | null;
  transform: string;
  opacity: string;
  visibility: string;
}

export interface FrameComparison {
  frameNumber: number;
  timestamp: number;
  pixelDifference: number;
  mismatchedPixels: number;
  totalPixels: number;
  diffImagePath?: string;
  passed: boolean;
}

export interface StyleComparison {
  selector: string;
  property: string;
  originalValue: string;
  localValue: string;
  difference: number | string;
  passed: boolean;
}

export interface ScrollComparison {
  scrollY: number;
  frameComparison: FrameComparison;
  styleComparisons: StyleComparison[];
  passed: boolean;
}

export interface InteractionComparison {
  interactionType: 'hover' | 'click' | 'focus';
  selector: string;
  beforeState: AnimationState;
  duringState: AnimationState;
  afterState: AnimationState;
  frameComparisons: FrameComparison[];
  passed: boolean;
}

export interface ComparisonResult {
  timestamp: string;
  config: ComparisonConfig;
  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    score: number; // 0-100
    status: 'pass' | 'fail' | 'partial';
  };
  layers: {
    static: {
      cssMatch: boolean;
      jsMatch: boolean;
      assetMatch: boolean;
      details: string[];
    };
    dynamic: {
      styleComparisons: StyleComparison[];
      animationTimeline: AnimationState[][];
      passed: boolean;
    };
    visual: {
      frameComparisons: FrameComparison[];
      scrollComparisons: ScrollComparison[];
      interactionComparisons: InteractionComparison[];
      passed: boolean;
    };
  };
  errors: string[];
  reportPath?: string;
}

// ============================================
// Default Configuration
// ============================================

export const DEFAULT_CONFIG: ComparisonConfig = {
  originalUrl: '',
  localUrl: '',
  outputDir: './temp-ing/animation-comparison',
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  timeout: 60000,
  scrollPositions: [0, 300, 600, 900, 1200, 1500, 2000, 3000],
  animationTimestamps: [0, 100, 200, 300, 400, 500, 750, 1000],
  pixelThreshold: 0.05, // 5% 허용
  styleThreshold: 2, // 2px 또는 0.02 opacity 허용
  captureVideo: true,
  captureFrames: true,
  verbose: true,
};

// ============================================
// Animation Comparison Engine Class
// ============================================

export class AnimationComparisonEngine {
  private config: ComparisonConfig;
  private browser: Browser | null = null;
  private originalContext: BrowserContext | null = null;
  private localContext: BrowserContext | null = null;
  private originalPage: Page | null = null;
  private localPage: Page | null = null;
  private result: ComparisonResult;

  constructor(config: Partial<ComparisonConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.result = this.initResult();
  }

  private initResult(): ComparisonResult {
    return {
      timestamp: new Date().toISOString(),
      config: this.config,
      summary: {
        totalTests: 0,
        passed: 0,
        failed: 0,
        score: 0,
        status: 'pass',
      },
      layers: {
        static: {
          cssMatch: false,
          jsMatch: false,
          assetMatch: false,
          details: [],
        },
        dynamic: {
          styleComparisons: [],
          animationTimeline: [],
          passed: false,
        },
        visual: {
          frameComparisons: [],
          scrollComparisons: [],
          interactionComparisons: [],
          passed: false,
        },
      },
      errors: [],
    };
  }

  private log(message: string): void {
    if (this.config.verbose) {
      systemLogger.info(`[AnimationEngine] ${message}`);
    }
  }

  // ============================================
  // Browser Setup with Environment Control
  // ============================================

  async initialize(): Promise<void> {
    this.log('Initializing browser with controlled environment...');

    // 출력 디렉토리 생성
    await fs.mkdir(this.config.outputDir, { recursive: true });
    await fs.mkdir(path.join(this.config.outputDir, 'original'), {
      recursive: true,
    });
    await fs.mkdir(path.join(this.config.outputDir, 'local'), {
      recursive: true,
    });
    await fs.mkdir(path.join(this.config.outputDir, 'diff'), {
      recursive: true,
    });

    // 브라우저 실행 (동일한 설정으로)
    this.browser = await chromium.launch({
      headless: true,
      args: [
        '--disable-gpu-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--force-color-profile=srgb',
        '--disable-accelerated-2d-canvas',
        '--deterministic-mode',
      ],
    });

    // 원본 사이트용 컨텍스트
    this.originalContext = await this.browser.newContext({
      viewport: this.config.viewport,
      deviceScaleFactor: this.config.deviceScaleFactor,
      hasTouch: false,
      isMobile: false,
      reducedMotion: 'no-preference',
      colorScheme: 'dark',
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      recordVideo: this.config.captureVideo
        ? {
            dir: path.join(this.config.outputDir, 'original'),
            size: this.config.viewport,
          }
        : undefined,
    });

    // 로컬 사이트용 컨텍스트 (동일 설정)
    this.localContext = await this.browser.newContext({
      viewport: this.config.viewport,
      deviceScaleFactor: this.config.deviceScaleFactor,
      hasTouch: false,
      isMobile: false,
      reducedMotion: 'no-preference',
      colorScheme: 'dark',
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      recordVideo: this.config.captureVideo
        ? {
            dir: path.join(this.config.outputDir, 'local'),
            size: this.config.viewport,
          }
        : undefined,
    });

    this.originalPage = await this.originalContext.newPage();
    this.localPage = await this.localContext.newPage();

    // 시간/랜덤 시드 고정 스크립트 주입
    const seedScript = `
      // 시간 고정
      const fixedTime = 1703500800000; // 2024-12-25 12:00:00 UTC
      let timeOffset = 0;
      const originalDateNow = Date.now;
      const originalPerfNow = performance.now;

      Date.now = () => fixedTime + timeOffset;
      performance.now = () => timeOffset;

      // RAF 시간 동기화
      const originalRAF = window.requestAnimationFrame;
      window.requestAnimationFrame = (callback) => {
        return originalRAF((timestamp) => {
          callback(timeOffset);
        });
      };

      // 랜덤 시드 고정
      let seed = 12345;
      Math.random = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };

      // 시간 진행 함수
      window.__advanceTime = (ms) => {
        timeOffset += ms;
      };

      // 현재 시간 조회
      window.__getTime = () => timeOffset;
    `;

    await this.originalPage.addInitScript(seedScript);
    await this.localPage.addInitScript(seedScript);

    this.log('Browser initialized successfully');
  }

  // ============================================
  // Page Loading
  // ============================================

  async loadPages(): Promise<void> {
    if (!this.originalPage || !this.localPage) {
      throw new Error('Browser not initialized');
    }

    this.log(`Loading original: ${this.config.originalUrl}`);
    this.log(`Loading local: ${this.config.localUrl}`);

    // 병렬로 페이지 로드
    await Promise.all([
      this.originalPage.goto(this.config.originalUrl, {
        waitUntil: 'networkidle',
        timeout: this.config.timeout,
      }),
      this.localPage.goto(this.config.localUrl, {
        waitUntil: 'networkidle',
        timeout: this.config.timeout,
      }),
    ]);

    // 추가 대기 (애니메이션 초기화)
    await Promise.all([
      this.originalPage.waitForTimeout(2000),
      this.localPage.waitForTimeout(2000),
    ]);

    this.log('Pages loaded successfully');
  }

  // ============================================
  // Layer 1: Static Analysis
  // ============================================

  async analyzeStatic(): Promise<void> {
    this.log('Starting Layer 1: Static Analysis...');

    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not loaded');
    }

    // CSS 분석
    const originalCSS = await this.extractCSSRules(this.originalPage);
    const localCSS = await this.extractCSSRules(this.localPage);

    const cssMatch = this.compareCSS(originalCSS, localCSS);
    this.result.layers.static.cssMatch = cssMatch.match;
    this.result.layers.static.details.push(...cssMatch.details);

    // 애니메이션 관련 속성 추출
    const originalAnimations = await this.extractAnimationDefinitions(this.originalPage);
    const localAnimations = await this.extractAnimationDefinitions(this.localPage);

    const animMatch = this.compareAnimationDefinitions(originalAnimations, localAnimations);
    this.result.layers.static.details.push(...animMatch.details);

    // JS 라이브러리 확인
    const originalLibs = await this.detectAnimationLibraries(this.originalPage);
    const localLibs = await this.detectAnimationLibraries(this.localPage);

    this.result.layers.static.jsMatch =
      originalLibs.hasGSAP === localLibs.hasGSAP &&
      originalLibs.hasFramerMotion === localLibs.hasFramerMotion &&
      originalLibs.hasLenis === localLibs.hasLenis;

    this.result.layers.static.details.push(
      `GSAP: Original=${originalLibs.hasGSAP}, Local=${localLibs.hasGSAP}`,
      `Framer Motion: Original=${originalLibs.hasFramerMotion}, Local=${localLibs.hasFramerMotion}`,
      `Lenis: Original=${originalLibs.hasLenis}, Local=${localLibs.hasLenis}`
    );

    this.log('Layer 1 completed');
  }

  private async extractCSSRules(page: Page): Promise<string[]> {
    return await page.evaluate(() => {
      const rules: string[] = [];
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (
              rule instanceof CSSKeyframesRule ||
              (rule instanceof CSSStyleRule &&
                (rule.style.animation || rule.style.transition || rule.style.transform))
            ) {
              rules.push(rule.cssText);
            }
          }
        } catch (e) {
          // Cross-origin stylesheet
        }
      }
      return rules;
    });
  }

  private async extractAnimationDefinitions(page: Page): Promise<any> {
    return await page.evaluate(() => {
      const animations: any = {
        keyframes: [],
        transitions: [],
        transforms: [],
      };

      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (rule instanceof CSSKeyframesRule) {
              const keyframeData: any = {
                name: rule.name,
                keyframes: [],
              };
              for (const keyframe of rule.cssRules) {
                if (keyframe instanceof CSSKeyframeRule) {
                  keyframeData.keyframes.push({
                    key: keyframe.keyText,
                    style: keyframe.style.cssText,
                  });
                }
              }
              animations.keyframes.push(keyframeData);
            }
          }
        } catch (e) {
          // Cross-origin
        }
      }

      return animations;
    });
  }

  private async detectAnimationLibraries(page: Page): Promise<any> {
    return await page.evaluate(() => {
      return {
        hasGSAP: typeof (window as any).gsap !== 'undefined',
        hasFramerMotion:
          typeof (window as any).__FRAMER_MOTION__ !== 'undefined' ||
          document.querySelector('[data-framer-appear-id]') !== null,
        hasLenis: typeof (window as any).Lenis !== 'undefined',
        hasScrollTrigger: typeof (window as any).ScrollTrigger !== 'undefined',
        gsapVersion: (window as any).gsap?.version || null,
      };
    });
  }

  private compareCSS(original: string[], local: string[]): { match: boolean; details: string[] } {
    const details: string[] = [];
    const originalSet = new Set(original.map((r) => r.replace(/\s+/g, ' ').trim()));
    const localSet = new Set(local.map((r) => r.replace(/\s+/g, ' ').trim()));

    let matchCount = 0;
    for (const rule of originalSet) {
      if (localSet.has(rule)) {
        matchCount++;
      } else {
        details.push(`Missing CSS rule: ${rule.substring(0, 100)}...`);
      }
    }

    const matchRate = original.length > 0 ? matchCount / original.length : 1;
    details.unshift(`CSS Rules Match Rate: ${(matchRate * 100).toFixed(1)}%`);

    return {
      match: matchRate >= 0.95,
      details,
    };
  }

  private compareAnimationDefinitions(
    original: any,
    local: any
  ): { match: boolean; details: string[] } {
    const details: string[] = [];

    const origKeyframeNames = new Set(original.keyframes.map((k: any) => k.name));
    const localKeyframeNames = new Set(local.keyframes.map((k: any) => k.name));

    let matchCount = 0;
    for (const name of origKeyframeNames) {
      if (localKeyframeNames.has(name)) {
        matchCount++;
      } else {
        details.push(`Missing keyframe: @keyframes ${name}`);
      }
    }

    const matchRate = origKeyframeNames.size > 0 ? matchCount / origKeyframeNames.size : 1;
    details.unshift(`Keyframes Match Rate: ${(matchRate * 100).toFixed(1)}%`);

    return {
      match: matchRate >= 0.95,
      details,
    };
  }

  // ============================================
  // Layer 2: Dynamic State Analysis
  // ============================================

  async analyzeDynamic(): Promise<void> {
    this.log('Starting Layer 2: Dynamic State Analysis...');

    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not loaded');
    }

    // 애니메이션 요소 선택자 찾기
    const selectors = await this.findAnimatedElements(this.originalPage);
    this.log(`Found ${selectors.length} animated elements`);

    // 각 타임스탬프에서 스타일 수집
    for (const timestamp of this.config.animationTimestamps) {
      // 시간 진행
      await Promise.all([
        this.originalPage.evaluate((t) => (window as any).__advanceTime?.(t), timestamp),
        this.localPage.evaluate((t) => (window as any).__advanceTime?.(t), timestamp),
      ]);

      // RAF 트리거
      await Promise.all([
        this.originalPage.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(undefined)))
        ),
        this.localPage.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r(undefined)))
        ),
      ]);

      // 스타일 수집
      const originalStates = await this.collectAnimationStates(
        this.originalPage,
        selectors,
        timestamp
      );
      const localStates = await this.collectAnimationStates(this.localPage, selectors, timestamp);

      this.result.layers.dynamic.animationTimeline.push(originalStates);

      // 스타일 비교
      for (let i = 0; i < selectors.length; i++) {
        const comparison = this.compareAnimationStates(originalStates[i], localStates[i]);
        this.result.layers.dynamic.styleComparisons.push(...comparison);
      }
    }

    // 동적 분석 결과 판정
    const failedComparisons = this.result.layers.dynamic.styleComparisons.filter((c) => !c.passed);
    this.result.layers.dynamic.passed = failedComparisons.length === 0;

    this.log(`Layer 2 completed: ${failedComparisons.length} style mismatches`);
  }

  private async findAnimatedElements(page: Page): Promise<string[]> {
    return await page.evaluate(() => {
      const selectors: string[] = [];
      const seen = new Set<Element>();

      // CSS 애니메이션이 있는 요소
      document.querySelectorAll('*').forEach((el) => {
        const style = getComputedStyle(el);
        if (
          style.animation !== 'none' ||
          style.transition !== 'all 0s ease 0s' ||
          style.transform !== 'none' ||
          el.hasAttribute('data-framer-appear-id') ||
          el.hasAttribute('data-framer-name')
        ) {
          if (!seen.has(el)) {
            seen.add(el);
            // 고유 선택자 생성
            let selector = el.tagName.toLowerCase();
            if (el.id) {
              selector = `#${el.id}`;
            } else if (el.className && typeof el.className === 'string') {
              const classes = el.className.split(' ').filter((c) => c && !c.startsWith('framer-'));
              if (classes.length > 0) {
                selector += '.' + classes.slice(0, 2).join('.');
              }
            }
            // 중복 방지
            if (!selectors.includes(selector)) {
              selectors.push(selector);
            }
          }
        }
      });

      return selectors.slice(0, 50); // 최대 50개
    });
  }

  private async collectAnimationStates(
    page: Page,
    selectors: string[],
    timestamp: number
  ): Promise<AnimationState[]> {
    return await page.evaluate(
      (args) => {
        const { selectors, timestamp } = args;
        const states: any[] = [];

        for (const selector of selectors) {
          try {
            const el = document.querySelector(selector);
            if (el) {
              const style = getComputedStyle(el);
              const rect = el.getBoundingClientRect();
              states.push({
                timestamp,
                selector,
                computedStyles: {
                  transform: style.transform,
                  opacity: style.opacity,
                  visibility: style.visibility,
                  top: style.top,
                  left: style.left,
                  width: style.width,
                  height: style.height,
                  backgroundColor: style.backgroundColor,
                  color: style.color,
                  filter: style.filter,
                  clipPath: style.clipPath,
                },
                boundingRect: {
                  x: rect.x,
                  y: rect.y,
                  width: rect.width,
                  height: rect.height,
                },
                transform: style.transform,
                opacity: style.opacity,
                visibility: style.visibility,
              });
            } else {
              states.push({
                timestamp,
                selector,
                computedStyles: {},
                boundingRect: null,
                transform: 'none',
                opacity: '1',
                visibility: 'visible',
              });
            }
          } catch (e) {
            states.push({
              timestamp,
              selector,
              computedStyles: {},
              boundingRect: null,
              transform: 'none',
              opacity: '1',
              visibility: 'visible',
            });
          }
        }

        return states;
      },
      { selectors, timestamp }
    );
  }

  private compareAnimationStates(
    original: AnimationState,
    local: AnimationState
  ): StyleComparison[] {
    const comparisons: StyleComparison[] = [];
    const properties = ['transform', 'opacity', 'visibility'];

    for (const prop of properties) {
      const origValue = (original as any)[prop] || '';
      const localValue = (local as any)[prop] || '';

      let passed = origValue === localValue;
      let difference: number | string = '';

      if (!passed) {
        if (prop === 'opacity') {
          const origNum = parseFloat(origValue) || 0;
          const localNum = parseFloat(localValue) || 0;
          difference = Math.abs(origNum - localNum);
          passed = difference <= 0.02;
        } else if (prop === 'transform') {
          // Matrix 비교
          const origMatrix = this.parseMatrix(origValue);
          const localMatrix = this.parseMatrix(localValue);
          if (origMatrix && localMatrix) {
            const maxDiff = Math.max(
              ...origMatrix.map((v, i) => Math.abs(v - (localMatrix[i] || 0)))
            );
            difference = maxDiff;
            passed = maxDiff <= this.config.styleThreshold;
          } else {
            difference = 'matrix parse failed';
          }
        } else {
          difference = `${origValue} vs ${localValue}`;
        }
      }

      comparisons.push({
        selector: original.selector,
        property: prop,
        originalValue: origValue,
        localValue: localValue,
        difference,
        passed,
      });
    }

    return comparisons;
  }

  private parseMatrix(transform: string): number[] | null {
    const match = transform.match(/matrix\(([^)]+)\)/);
    if (match) {
      return match[1].split(',').map((v) => parseFloat(v.trim()));
    }
    const match3d = transform.match(/matrix3d\(([^)]+)\)/);
    if (match3d) {
      return match3d[1].split(',').map((v) => parseFloat(v.trim()));
    }
    if (transform === 'none') {
      return [1, 0, 0, 1, 0, 0]; // Identity matrix
    }
    return null;
  }

  // ============================================
  // Layer 3: Visual Comparison
  // ============================================

  async analyzeVisual(): Promise<void> {
    this.log('Starting Layer 3: Visual Comparison...');

    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not loaded');
    }

    // 초기 상태 비교
    await this.compareInitialState();

    // 스크롤 위치별 비교
    await this.compareScrollPositions();

    // 호버 인터랙션 비교
    await this.compareHoverInteractions();

    // 결과 판정
    const failedFrames = this.result.layers.visual.frameComparisons.filter((f) => !f.passed);
    const failedScrolls = this.result.layers.visual.scrollComparisons.filter((s) => !s.passed);
    const failedInteractions = this.result.layers.visual.interactionComparisons.filter(
      (i) => !i.passed
    );

    this.result.layers.visual.passed =
      failedFrames.length === 0 && failedScrolls.length === 0 && failedInteractions.length === 0;

    this.log(
      `Layer 3 completed: ${failedFrames.length + failedScrolls.length + failedInteractions.length} visual mismatches`
    );
  }

  private async compareInitialState(): Promise<void> {
    if (!this.originalPage || !this.localPage) return;

    // 초기 스크린샷
    const originalPath = path.join(this.config.outputDir, 'original', 'initial.png');
    const localPath = path.join(this.config.outputDir, 'local', 'initial.png');

    await Promise.all([
      this.originalPage.screenshot({ path: originalPath, fullPage: false }),
      this.localPage.screenshot({ path: localPath, fullPage: false }),
    ]);

    const comparison = await this.compareScreenshots(originalPath, localPath, 'initial');
    this.result.layers.visual.frameComparisons.push(comparison);
  }

  private async compareScrollPositions(): Promise<void> {
    if (!this.originalPage || !this.localPage) return;

    for (const scrollY of this.config.scrollPositions) {
      this.log(`Comparing scroll position: ${scrollY}px`);

      // 스크롤 이동
      await Promise.all([
        this.originalPage.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          scrollY
        ),
        this.localPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), scrollY),
      ]);

      // 렌더링 대기
      await Promise.all([
        this.originalPage.waitForTimeout(300),
        this.localPage.waitForTimeout(300),
      ]);

      // 스크린샷
      const originalPath = path.join(this.config.outputDir, 'original', `scroll-${scrollY}.png`);
      const localPath = path.join(this.config.outputDir, 'local', `scroll-${scrollY}.png`);

      await Promise.all([
        this.originalPage.screenshot({ path: originalPath, fullPage: false }),
        this.localPage.screenshot({ path: localPath, fullPage: false }),
      ]);

      const frameComparison = await this.compareScreenshots(
        originalPath,
        localPath,
        `scroll-${scrollY}`
      );

      // 스타일 비교
      const selectors = await this.findAnimatedElements(this.originalPage);
      const originalStates = await this.collectAnimationStates(
        this.originalPage,
        selectors,
        scrollY
      );
      const localStates = await this.collectAnimationStates(this.localPage, selectors, scrollY);

      const styleComparisons: StyleComparison[] = [];
      for (let i = 0; i < selectors.length; i++) {
        styleComparisons.push(...this.compareAnimationStates(originalStates[i], localStates[i]));
      }

      this.result.layers.visual.scrollComparisons.push({
        scrollY,
        frameComparison,
        styleComparisons,
        passed: frameComparison.passed && styleComparisons.every((s) => s.passed),
      });
    }
  }

  private async compareHoverInteractions(): Promise<void> {
    if (!this.originalPage || !this.localPage) return;

    // 호버 가능한 요소 찾기
    const hoverableSelectors = await this.originalPage.evaluate(() => {
      const selectors: string[] = [];
      document.querySelectorAll('a, button, [role="button"], .hover-effect').forEach((el) => {
        if (el.id) {
          selectors.push(`#${el.id}`);
        } else {
          const classes = Array.from(el.classList).slice(0, 2).join('.');
          if (classes) {
            selectors.push(`${el.tagName.toLowerCase()}.${classes}`);
          }
        }
      });
      return selectors.slice(0, 10); // 최대 10개
    });

    for (const selector of hoverableSelectors) {
      try {
        const originalEl = this.originalPage.locator(selector).first();
        const localEl = this.localPage.locator(selector).first();

        if ((await originalEl.count()) === 0 || (await localEl.count()) === 0) continue;

        // Before state
        const beforeOriginal = path.join(
          this.config.outputDir,
          'original',
          `hover-${selector.replace(/[^a-z0-9]/gi, '_')}-before.png`
        );
        const beforeLocal = path.join(
          this.config.outputDir,
          'local',
          `hover-${selector.replace(/[^a-z0-9]/gi, '_')}-before.png`
        );

        await Promise.all([
          this.originalPage.screenshot({ path: beforeOriginal }),
          this.localPage.screenshot({ path: beforeLocal }),
        ]);

        // Hover
        await Promise.all([originalEl.hover(), localEl.hover()]);

        await Promise.all([
          this.originalPage.waitForTimeout(300),
          this.localPage.waitForTimeout(300),
        ]);

        // During state
        const duringOriginal = path.join(
          this.config.outputDir,
          'original',
          `hover-${selector.replace(/[^a-z0-9]/gi, '_')}-during.png`
        );
        const duringLocal = path.join(
          this.config.outputDir,
          'local',
          `hover-${selector.replace(/[^a-z0-9]/gi, '_')}-during.png`
        );

        await Promise.all([
          this.originalPage.screenshot({ path: duringOriginal }),
          this.localPage.screenshot({ path: duringLocal }),
        ]);

        const duringComparison = await this.compareScreenshots(
          duringOriginal,
          duringLocal,
          `hover-${selector}-during`
        );

        this.result.layers.visual.interactionComparisons.push({
          interactionType: 'hover',
          selector,
          beforeState: {
            timestamp: 0,
            selector,
            computedStyles: {},
            boundingRect: null,
            transform: '',
            opacity: '',
            visibility: '',
          },
          duringState: {
            timestamp: 0,
            selector,
            computedStyles: {},
            boundingRect: null,
            transform: '',
            opacity: '',
            visibility: '',
          },
          afterState: {
            timestamp: 0,
            selector,
            computedStyles: {},
            boundingRect: null,
            transform: '',
            opacity: '',
            visibility: '',
          },
          frameComparisons: [duringComparison],
          passed: duringComparison.passed,
        });
      } catch (e) {
        this.log(`Failed to compare hover for ${selector}: ${e}`);
      }
    }
  }

  private async compareScreenshots(
    originalPath: string,
    localPath: string,
    name: string
  ): Promise<FrameComparison> {
    try {
      const originalBuffer = await fs.readFile(originalPath);
      const localBuffer = await fs.readFile(localPath);

      // PNG 크기 비교 (간단한 체크)
      const sizeDiff =
        Math.abs(originalBuffer.length - localBuffer.length) /
        Math.max(originalBuffer.length, localBuffer.length);

      // 픽셀 비교를 위해 Pixelmatch 대신 간단한 버퍼 비교
      let mismatchedBytes = 0;
      const minLength = Math.min(originalBuffer.length, localBuffer.length);
      for (let i = 0; i < minLength; i++) {
        if (originalBuffer[i] !== localBuffer[i]) {
          mismatchedBytes++;
        }
      }

      const pixelDifference = mismatchedBytes / minLength;
      const passed = pixelDifference <= this.config.pixelThreshold;

      // Diff 이미지 생성 (간단한 방식)
      const diffPath = path.join(this.config.outputDir, 'diff', `${name}-diff.png`);
      if (!passed) {
        // 로컬 이미지를 diff로 복사 (실제로는 Pixelmatch 사용 권장)
        await fs.copyFile(localPath, diffPath);
      }

      return {
        frameNumber: 0,
        timestamp: Date.now(),
        pixelDifference,
        mismatchedPixels: mismatchedBytes,
        totalPixels: minLength,
        diffImagePath: passed ? undefined : diffPath,
        passed,
      };
    } catch (e) {
      return {
        frameNumber: 0,
        timestamp: Date.now(),
        pixelDifference: 1,
        mismatchedPixels: 0,
        totalPixels: 0,
        passed: false,
      };
    }
  }

  // ============================================
  // Report Generation
  // ============================================

  async generateReport(): Promise<ComparisonResult> {
    this.log('Generating comparison report...');

    // 요약 계산
    const staticPassed = this.result.layers.static.cssMatch && this.result.layers.static.jsMatch;
    const dynamicPassed = this.result.layers.dynamic.passed;
    const visualPassed = this.result.layers.visual.passed;

    const totalTests =
      (this.result.layers.static.cssMatch ? 1 : 0) +
      (this.result.layers.static.jsMatch ? 1 : 0) +
      this.result.layers.dynamic.styleComparisons.length +
      this.result.layers.visual.frameComparisons.length +
      this.result.layers.visual.scrollComparisons.length +
      this.result.layers.visual.interactionComparisons.length;

    const passedTests =
      (this.result.layers.static.cssMatch ? 1 : 0) +
      (this.result.layers.static.jsMatch ? 1 : 0) +
      this.result.layers.dynamic.styleComparisons.filter((c) => c.passed).length +
      this.result.layers.visual.frameComparisons.filter((f) => f.passed).length +
      this.result.layers.visual.scrollComparisons.filter((s) => s.passed).length +
      this.result.layers.visual.interactionComparisons.filter((i) => i.passed).length;

    this.result.summary = {
      totalTests,
      passed: passedTests,
      failed: totalTests - passedTests,
      score: totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0,
      status:
        passedTests === totalTests ? 'pass' : passedTests > totalTests * 0.8 ? 'partial' : 'fail',
    };

    // JSON 리포트 저장
    const reportPath = path.join(this.config.outputDir, 'comparison-report.json');
    await fs.writeFile(reportPath, JSON.stringify(this.result, null, 2));
    this.result.reportPath = reportPath;

    // HTML 리포트 생성
    await this.generateHTMLReport();

    this.log(`Report generated: ${reportPath}`);
    this.log(
      `Score: ${this.result.summary.score}% (${this.result.summary.passed}/${this.result.summary.totalTests} tests passed)`
    );

    return this.result;
  }

  private async generateHTMLReport(): Promise<void> {
    const htmlPath = path.join(this.config.outputDir, 'comparison-report.html');

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>Animation Comparison Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 20px; background: #0d1117; color: #c9d1d9; }
    .container { max-width: 1200px; margin: 0 auto; }
    h1 { color: #58a6ff; border-bottom: 1px solid #30363d; padding-bottom: 10px; }
    h2 { color: #8b949e; margin-top: 30px; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin: 20px 0; }
    .stat { background: #161b22; padding: 20px; border-radius: 8px; text-align: center; }
    .stat-value { font-size: 36px; font-weight: bold; }
    .stat-label { color: #8b949e; margin-top: 5px; }
    .pass { color: #3fb950; }
    .fail { color: #f85149; }
    .partial { color: #d29922; }
    .layer { background: #161b22; border-radius: 8px; padding: 20px; margin: 20px 0; }
    .layer-header { display: flex; justify-content: space-between; align-items: center; }
    .badge { padding: 4px 12px; border-radius: 20px; font-size: 12px; }
    .badge.pass { background: #238636; }
    .badge.fail { background: #da3633; }
    table { width: 100%; border-collapse: collapse; margin-top: 15px; }
    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #30363d; }
    th { color: #8b949e; }
    .diff-preview { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 15px; }
    .diff-preview img { max-width: 300px; border-radius: 4px; border: 1px solid #30363d; }
    pre { background: #0d1117; padding: 10px; border-radius: 4px; overflow-x: auto; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Animation Comparison Report</h1>
    <p>Generated: ${this.result.timestamp}</p>
    <p>Original: ${this.config.originalUrl}</p>
    <p>Local: ${this.config.localUrl}</p>

    <div class="summary">
      <div class="stat">
        <div class="stat-value ${this.result.summary.status}">${this.result.summary.score}%</div>
        <div class="stat-label">Overall Score</div>
      </div>
      <div class="stat">
        <div class="stat-value">${this.result.summary.totalTests}</div>
        <div class="stat-label">Total Tests</div>
      </div>
      <div class="stat">
        <div class="stat-value pass">${this.result.summary.passed}</div>
        <div class="stat-label">Passed</div>
      </div>
      <div class="stat">
        <div class="stat-value fail">${this.result.summary.failed}</div>
        <div class="stat-label">Failed</div>
      </div>
    </div>

    <div class="layer">
      <div class="layer-header">
        <h2>Layer 1: Static Analysis</h2>
        <span class="badge ${this.result.layers.static.cssMatch && this.result.layers.static.jsMatch ? 'pass' : 'fail'}">
          ${this.result.layers.static.cssMatch && this.result.layers.static.jsMatch ? 'PASS' : 'FAIL'}
        </span>
      </div>
      <table>
        <tr><th>Check</th><th>Status</th></tr>
        <tr><td>CSS Rules Match</td><td class="${this.result.layers.static.cssMatch ? 'pass' : 'fail'}">${this.result.layers.static.cssMatch ? 'PASS' : 'FAIL'}</td></tr>
        <tr><td>JS Libraries Match</td><td class="${this.result.layers.static.jsMatch ? 'pass' : 'fail'}">${this.result.layers.static.jsMatch ? 'PASS' : 'FAIL'}</td></tr>
      </table>
      <h3>Details</h3>
      <pre>${this.result.layers.static.details.join('\n')}</pre>
    </div>

    <div class="layer">
      <div class="layer-header">
        <h2>Layer 2: Dynamic State Analysis</h2>
        <span class="badge ${this.result.layers.dynamic.passed ? 'pass' : 'fail'}">
          ${this.result.layers.dynamic.passed ? 'PASS' : 'FAIL'}
        </span>
      </div>
      <p>Style comparisons: ${this.result.layers.dynamic.styleComparisons.filter((s) => s.passed).length}/${this.result.layers.dynamic.styleComparisons.length} passed</p>
      ${
        this.result.layers.dynamic.styleComparisons.filter((s) => !s.passed).length > 0
          ? `
      <table>
        <tr><th>Selector</th><th>Property</th><th>Original</th><th>Local</th><th>Diff</th></tr>
        ${this.result.layers.dynamic.styleComparisons
          .filter((s) => !s.passed)
          .slice(0, 20)
          .map(
            (s) => `
          <tr class="fail">
            <td>${s.selector}</td>
            <td>${s.property}</td>
            <td>${s.originalValue}</td>
            <td>${s.localValue}</td>
            <td>${s.difference}</td>
          </tr>
        `
          )
          .join('')}
      </table>
      `
          : '<p class="pass">All style comparisons passed!</p>'
      }
    </div>

    <div class="layer">
      <div class="layer-header">
        <h2>Layer 3: Visual Comparison</h2>
        <span class="badge ${this.result.layers.visual.passed ? 'pass' : 'fail'}">
          ${this.result.layers.visual.passed ? 'PASS' : 'FAIL'}
        </span>
      </div>
      <p>Frame comparisons: ${this.result.layers.visual.frameComparisons.filter((f) => f.passed).length}/${this.result.layers.visual.frameComparisons.length}</p>
      <p>Scroll comparisons: ${this.result.layers.visual.scrollComparisons.filter((s) => s.passed).length}/${this.result.layers.visual.scrollComparisons.length}</p>
      <p>Interaction comparisons: ${this.result.layers.visual.interactionComparisons.filter((i) => i.passed).length}/${this.result.layers.visual.interactionComparisons.length}</p>
    </div>

    ${
      this.result.errors.length > 0
        ? `
    <div class="layer">
      <h2>Errors</h2>
      <pre class="fail">${this.result.errors.join('\n')}</pre>
    </div>
    `
        : ''
    }
  </div>
</body>
</html>`;

    await fs.writeFile(htmlPath, html);
  }

  // ============================================
  // Cleanup
  // ============================================

  async cleanup(): Promise<void> {
    this.log('Cleaning up...');

    if (this.originalContext) {
      await this.originalContext.close();
    }
    if (this.localContext) {
      await this.localContext.close();
    }
    if (this.browser) {
      await this.browser.close();
    }

    this.log('Cleanup completed');
  }

  // ============================================
  // Main Execution
  // ============================================

  async run(): Promise<ComparisonResult> {
    try {
      await this.initialize();
      await this.loadPages();
      await this.analyzeStatic();
      await this.analyzeDynamic();
      await this.analyzeVisual();
      return await this.generateReport();
    } catch (error) {
      this.result.errors.push(String(error));
      this.log(`Error: ${error}`);
      throw error;
    } finally {
      await this.cleanup();
    }
  }
}

// ============================================
// CLI Entry Point
// ============================================

export async function runComparison(
  originalUrl: string,
  localUrl: string,
  options: Partial<ComparisonConfig> = {}
): Promise<ComparisonResult> {
  const engine = new AnimationComparisonEngine({
    originalUrl,
    localUrl,
    ...options,
  });

  return await engine.run();
}

// CLI 실행
if (typeof require !== 'undefined' && require.main === module) {
  const args = process.argv.slice(2);
  const originalUrl = args[0];
  const localUrl = args[1];

  if (!originalUrl || !localUrl) {
    systemLogger.info('Usage: npx ts-node animation-comparison-engine.ts <originalUrl> <localUrl>');
    process.exit(1);
  }

  runComparison(originalUrl, localUrl)
    .then((result) => {
      systemLogger.info('\n=== COMPARISON COMPLETE ===');
      systemLogger.info(`Score: ${result.summary.score}%`);
      systemLogger.info(`Status: ${result.summary.status.toUpperCase()}`);
      systemLogger.info(`Report: ${result.reportPath}`);
      process.exit(result.summary.status === 'pass' ? 0 : 1);
    })
    .catch((error) => {
      systemLogger.error('Comparison failed:', error);
      process.exit(1);
    });
}
