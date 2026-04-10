#!/usr/bin/env tsx
/**
 * 웹사이트 애니메이션 완벽 검증 도구 (Enhanced)
 * 
 * Round 2 보완사항:
 * - 결정론적 환경 설정 (시드화된 랜덤, 고정 시간)
 * - 타임라인 기반 프레임별 비교
 * - GSAP/Framer Motion 심층 분석
 * - 스크롤 트리거 상세 검증
 * - 호버/인터랙션 애니메이션 검증
 * 
 * 사용법:
 *   tsx scripts/animation-verification-enhanced.ts --original <URL> --local <URL>
 *   tsx scripts/animation-verification-enhanced.ts --original <URL> --local <URL> --report --deterministic
 */

import { chromium, Browser, Page, BrowserContext } from 'playwright';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

// ============================================================================
// 타입 정의
// ============================================================================

interface KeyframeRule {
  name: string;
  keyframes: Array<{
    offset: number;
    properties: Record<string, string>;
  }>;
}

interface AnimationEvent {
  type: 'start' | 'end' | 'iteration';
  animationName: string;
  element: string;
  timestamp: number;
  elapsedTime: number;
}

interface GSAPAnimationState {
  target: string;
  properties: Record<string, unknown>;
  progress: number;
  isActive: boolean;
  duration: number;
  ease: string;
}

interface TimelineFrame {
  time: number; // ms
  original: {
    screenshot: Buffer;
    animations: AnimationEvent[];
    gsapStates: GSAPAnimationState[];
  };
  local: {
    screenshot: Buffer;
    animations: AnimationEvent[];
    gsapStates: GSAPAnimationState[];
  };
  diff: {
    pixelDiff: number; // %
    temporalDiff: number; // ms
  };
}

interface ComprehensiveVerificationReport {
  timestamp: string;
  originalUrl: string;
  localUrl: string;
  
  // CSS 애니메이션 검증
  cssAnimations: {
    keyframes: {
      original: KeyframeRule[];
      local: KeyframeRule[];
      missing: string[];
      different: Array<{
        name: string;
        original: KeyframeRule;
        local: KeyframeRule;
      }>;
    };
    computedProperties: {
      original: number;
      local: number;
      matchRate: number; // %
    };
  };
  
  // JavaScript 애니메이션 검증
  jsAnimations: {
    libraries: {
      original: string[];
      local: string[];
      missing: string[];
    };
    gsapStates: {
      original: GSAPAnimationState[];
      local: GSAPAnimationState[];
      diff: number; // %
    };
  };
  
  // 타임라인 비교
  timeline: {
    frames: TimelineFrame[];
    averageTemporalDiff: number; // ms
    maxTemporalDiff: number; // ms
  };
  
  // 스크롤 트리거 검증
  scrollTriggers: {
    positions: Array<{
      position: number;
      original: Buffer;
      local: Buffer;
      diff: number; // %
    }>;
  };
  
  // 호버 애니메이션 검증
  hoverAnimations: {
    elements: Array<{
      selector: string;
      original: {
        before: Record<string, string>;
        during: Record<string, string>;
      };
      local: {
        before: Record<string, string>;
        during: Record<string, string>;
      };
      match: boolean;
    }>;
  };
  
  // 전체 점수
  overallScore: {
    css: number;
    js: number;
    timeline: number;
    scroll: number;
    hover: number;
    total: number;
  };
  
  // 차이점 요약
  differences: {
    critical: string[];
    major: string[];
    minor: string[];
  };
}

// ============================================================================
// 결정론적 환경 설정
// ============================================================================

class DeterministicEnvironment {
  private static readonly RANDOM_SEED = 12345;
  private static startTime: number = Date.now();
  
  /**
   * 결정론적 브라우저 컨텍스트 생성
   */
  static async createDeterministicContext(
    browser: Browser
  ): Promise<BrowserContext> {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      ignoreHTTPSErrors: true,
    });
    
    // 시드화된 랜덤 및 시간 함수 주입
    await context.addInitScript(() => {
      // Math.random() 고정
      let randomValue = DeterministicEnvironment.RANDOM_SEED;
      Math.random = () => {
        randomValue = (randomValue * 9301 + 49297) % 233280;
        return randomValue / 233280;
      };
      
      // Date.now() 고정
      const fixedStartTime = DeterministicEnvironment.startTime;
      const originalNow = Date.now;
      Date.now = () => {
        return fixedStartTime + (performance.now() - performance.timeOrigin);
      };
      
      // performance.now() 시드화
      const perfStart = performance.now();
      (window as any).__fixedPerformanceNow = () => {
        return performance.now() - perfStart;
      };
      
      // 애니메이션 이벤트 추적
      (window as any).__animationEvents = [];
      (window as any).__gsapAnimations = [];
      
      // Web Animations API 이벤트 리스너
      document.addEventListener('animationstart', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'start',
          animationName: e.animationName,
          element: (e.target as Element).tagName,
          timestamp: (window as any).__fixedPerformanceNow(),
          elapsedTime: e.elapsedTime,
        });
      });
      
      document.addEventListener('animationend', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'end',
          animationName: e.animationName,
          element: (e.target as Element).tagName,
          timestamp: (window as any).__fixedPerformanceNow(),
          elapsedTime: e.elapsedTime,
        });
      });
      
      document.addEventListener('animationiteration', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'iteration',
          animationName: e.animationName,
          element: (e.target as Element).tagName,
          timestamp: (window as any).__fixedPerformanceNow(),
          elapsedTime: e.elapsedTime,
        });
      });
    });
    
    // 네트워크 스로틀링 (일관된 지연)
    await context.route('**/*', async route => {
      await new Promise(resolve => setTimeout(resolve, 10));
      await route.continue();
    });
    
    return context;
  }
}

// ============================================================================
// 확장된 애니메이션 검증기
// ============================================================================

class EnhancedAnimationVerifier {
  private browser: Browser | null = null;
  private originalPage: Page | null = null;
  private localPage: Page | null = null;
  private reportDir: string;
  private deterministic: boolean = false;
  
  constructor(
    private originalUrl: string,
    private localUrl: string,
    private outputDir: string = 'animation-verification-results',
    deterministic: boolean = false
  ) {
    this.reportDir = join(process.cwd(), outputDir, Date.now().toString());
    mkdirSync(this.reportDir, { recursive: true });
    this.deterministic = deterministic;
  }
  
  async initialize() {
    this.browser = await chromium.launch({ headless: false });
    
    let context: BrowserContext;
    if (this.deterministic) {
      context = await DeterministicEnvironment.createDeterministicContext(
        this.browser!
      );
    } else {
      context = await this.browser!.newContext({
        viewport: { width: 1920, height: 1080 },
      });
      await this.setupAnimationListeners(context);
    }
    
    this.originalPage = await context.newPage();
    this.localPage = await context.newPage();
  }
  
  private async setupAnimationListeners(context: BrowserContext) {
    await context.addInitScript(() => {
      (window as any).__animationEvents = [];
      (window as any).__gsapAnimations = [];
      
      document.addEventListener('animationstart', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'start',
          animationName: e.animationName,
          element: (e.target as Element).tagName,
          timestamp: Date.now(),
          elapsedTime: e.elapsedTime,
        });
      });
      
      document.addEventListener('animationend', (e: AnimationEvent) => {
        (window as any).__animationEvents.push({
          type: 'end',
          animationName: e.animationName,
          element: (e.target as Element).tagName,
          timestamp: Date.now(),
          elapsedTime: e.elapsedTime,
        });
      });
    });
  }
  
  // ========================================================================
  // CSS 애니메이션 검증
  // ========================================================================
  
  async extractKeyframes(page: Page): Promise<KeyframeRule[]> {
    return await page.evaluate(() => {
      const keyframes: KeyframeRule[] = [];
      
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules) {
            if (rule.type === CSSRule.KEYFRAMES_RULE) {
              const keyframeRule = rule as CSSKeyframesRule;
              const frames: Array<{
                offset: number;
                properties: Record<string, string>;
              }> = [];
              
              for (let i = 0; i < keyframeRule.cssRules.length; i++) {
                const frame = keyframeRule.cssRules[i] as CSSKeyframeRule;
                const keyText = frame.keyText;
                const offset =
                  keyText === 'from'
                    ? 0
                    : keyText === 'to'
                    ? 1
                    : parseFloat(keyText.replace('%', '')) / 100;
                
                const properties: Record<string, string> = {};
                for (let j = 0; j < frame.style.length; j++) {
                  const prop = frame.style[j];
                  properties[prop] = frame.style.getPropertyValue(prop);
                }
                
                frames.push({ offset, properties });
              }
              
              keyframes.push({
                name: keyframeRule.name,
                keyframes: frames,
              });
            }
          }
        } catch (e) {
          // Cross-origin stylesheet, skip
        }
      }
      
      return keyframes;
    });
  }
  
  async countComputedAnimations(page: Page): Promise<number> {
    return await page.evaluate(() => {
      let count = 0;
      document.querySelectorAll('*').forEach(el => {
        const style = getComputedStyle(el);
        if (style.animationName && style.animationName !== 'none') {
          count++;
        }
      });
      return count;
    });
  }
  
  // ========================================================================
  // JavaScript 애니메이션 검증
  // ========================================================================
  
  async detectAnimationLibraries(page: Page): Promise<string[]> {
    return await page.evaluate(() => {
      const libraries: string[] = [];
      
      if ((window as any).gsap) {
        libraries.push('gsap');
      }
      if ((window as any).__FRAMER__ || (window as any).__FRAMER_MOTION_LOADED__) {
        libraries.push('framer-motion');
      }
      if ((window as any).lottie) {
        libraries.push('lottie');
      }
      if ((window as any).ScrollTrigger) {
        libraries.push('scrolltrigger');
      }
      
      return libraries;
    });
  }
  
  async extractGSAPAnimations(page: Page): Promise<GSAPAnimationState[]> {
    return await page.evaluate(() => {
      const states: GSAPAnimationState[] = [];
      
      if ((window as any).gsap) {
        const gsap = (window as any).gsap;
        try {
          const timeline = gsap.globalTimeline;
          if (timeline && timeline.getChildren) {
            const children = timeline.getChildren();
            children.forEach((anim: any) => {
              if (anim.targets && anim.targets.length > 0) {
                const target = anim.targets[0];
                states.push({
                  target: target.tagName || target.toString(),
                  properties: anim.vars || {},
                  progress: anim.progress?.() || 0,
                  isActive: anim.isActive?.() || false,
                  duration: anim.duration?.() || 0,
                  ease: anim.vars?.ease || 'power1.out',
                });
              }
            });
          }
        } catch (e) {
          // GSAP 접근 실패 시 무시
        }
      }
      
      return states;
    });
  }
  
  // ========================================================================
  // 타임라인 비교
  // ========================================================================
  
  async compareTimeline(
    duration: number = 5000,
    frameInterval: number = 100
  ): Promise<TimelineFrame[]> {
    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not initialized');
    }
    
    const frames: TimelineFrame[] = [];
    
    // 페이지 리로드하여 애니메이션 시작
    await this.originalPage.reload({ waitUntil: 'domcontentloaded' });
    await this.localPage.reload({ waitUntil: 'domcontentloaded' });
    
    for (let time = 0; time <= duration; time += frameInterval) {
      // 고정된 시간 대기
      await this.waitFixedTime(this.originalPage, frameInterval);
      await this.waitFixedTime(this.localPage, frameInterval);
      
      // 애니메이션 이벤트 추출
      const originalEvents = await this.getAnimationEvents(this.originalPage);
      const localEvents = await this.getAnimationEvents(this.localPage);
      
      // GSAP 상태 추출
      const originalGSAP = await this.extractGSAPAnimations(this.originalPage);
      const localGSAP = await this.extractGSAPAnimations(this.localPage);
      
      // 스크린샷
      const originalScreenshot = await this.originalPage.screenshot({
        fullPage: false,
      });
      const localScreenshot = await this.localPage.screenshot({
        fullPage: false,
      });
      
      // 이미지 차이 계산
      const pixelDiff = await this.compareImages(
        originalScreenshot,
        localScreenshot
      );
      
      // 시간적 차이 계산
      const temporalDiff = this.calculateTemporalDifference(
        originalEvents,
        localEvents
      );
      
      frames.push({
        time,
        original: {
          screenshot: originalScreenshot,
          animations: originalEvents,
          gsapStates: originalGSAP,
        },
        local: {
          screenshot: localScreenshot,
          animations: localEvents,
          gsapStates: localGSAP,
        },
        diff: {
          pixelDiff: pixelDiff.percentage,
          temporalDiff,
        },
      });
    }
    
    return frames;
  }
  
  private async getAnimationEvents(page: Page): Promise<AnimationEvent[]> {
    return await page.evaluate(() => {
      return (window as any).__animationEvents || [];
    });
  }
  
  private calculateTemporalDifference(
    original: AnimationEvent[],
    local: AnimationEvent[]
  ): number {
    if (original.length === 0 && local.length === 0) return 0;
    if (original.length === 0 || local.length === 0) return Infinity;
    
    // 같은 타입의 이벤트 간 시간 차이 계산
    const originalTimestamps = original.map(e => e.timestamp).sort((a, b) => a - b);
    const localTimestamps = local.map(e => e.timestamp).sort((a, b) => a - b);
    
    let totalDiff = 0;
    const minLength = Math.min(originalTimestamps.length, localTimestamps.length);
    
    for (let i = 0; i < minLength; i++) {
      totalDiff += Math.abs(originalTimestamps[i] - localTimestamps[i]);
    }
    
    return minLength > 0 ? totalDiff / minLength : 0;
  }
  
  private async waitFixedTime(page: Page, ms: number): Promise<void> {
    await page.evaluate((duration: number) => {
      return new Promise<void>(resolve => {
        const startTime = (window as any).__fixedPerformanceNow?.() || performance.now();
        const checkTime = () => {
          const elapsed = ((window as any).__fixedPerformanceNow?.() || performance.now()) - startTime;
          if (elapsed >= duration) {
            resolve();
          } else {
            requestAnimationFrame(checkTime);
          }
        };
        requestAnimationFrame(checkTime);
      });
    }, ms);
  }
  
  // ========================================================================
  // 스크롤 트리거 검증
  // ========================================================================
  
  async verifyScrollTriggers(
    positions: number[] = [0, 500, 1000, 1500, 2000]
  ) {
    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not initialized');
    }
    
    const results = [];
    
    for (const position of positions) {
      // 원본 스크롤
      await this.originalPage.evaluate((pos: number) => {
        window.scrollTo({ top: pos, behavior: 'instant' });
      }, position);
      await this.waitForScrollAnimation(this.originalPage);
      
      // 로컬 스크롤
      await this.localPage.evaluate((pos: number) => {
        window.scrollTo({ top: pos, behavior: 'instant' });
      }, position);
      await this.waitForScrollAnimation(this.localPage);
      
      // 스크린샷 비교
      const originalScreenshot = await this.originalPage.screenshot({
        fullPage: false,
      });
      const localScreenshot = await this.localPage.screenshot({
        fullPage: false,
      });
      
      const diff = await this.compareImages(
        originalScreenshot,
        localScreenshot
      );
      
      results.push({
        position,
        original: originalScreenshot,
        local: localScreenshot,
        diff: diff.percentage,
      });
    }
    
    return results;
  }
  
  private async waitForScrollAnimation(page: Page): Promise<void> {
    await page.waitForTimeout(500); // 애니메이션 완료 대기
  }
  
  // ========================================================================
  // 호버 애니메이션 검증
  // ========================================================================
  
  async verifyHoverAnimations() {
    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not initialized');
    }
    
    // 호버 가능한 요소 찾기
    const hoverableSelectors = await this.findHoverableElements(
      this.originalPage
    );
    
    const results = [];
    
    for (const selector of hoverableSelectors.slice(0, 5)) {
      // 원본 호버 상태
      const originalState = await this.extractHoverState(
        this.originalPage,
        selector
      );
      
      // 로컬 호버 상태
      const localState = await this.extractHoverState(
        this.localPage,
        selector
      );
      
      // 비교
      const match = this.compareHoverStates(originalState, localState);
      
      results.push({
        selector,
        original: originalState,
        local: localState,
        match,
      });
    }
    
    return results;
  }
  
  private async findHoverableElements(page: Page): Promise<string[]> {
    return await page.evaluate(() => {
      const hoverables: string[] = [];
      
      document.querySelectorAll('*').forEach(el => {
        const style = getComputedStyle(el);
        const hoverStyle = getComputedStyle(el, ':hover');
        
        const hasHoverChange =
          style.transform !== hoverStyle.transform ||
          style.opacity !== hoverStyle.opacity ||
          style.backgroundColor !== hoverStyle.backgroundColor;
        
        if (hasHoverChange && style.transitionProperty !== 'none') {
          const selector =
            el.tagName.toLowerCase() +
            (el.id ? `#${el.id}` : '') +
            (el.className ? `.${el.className.split(' ')[0]}` : '');
          hoverables.push(selector);
        }
      });
      
      return hoverables;
    });
  }
  
  private async extractHoverState(
    page: Page,
    selector: string
  ): Promise<{ before: Record<string, string>; during: Record<string, string> }> {
    return await page.evaluate((sel: string) => {
      const el = document.querySelector(sel);
      if (!el) return { before: {}, during: {} };
      
      const beforeStyle = getComputedStyle(el);
      const before = {
        transform: beforeStyle.transform,
        opacity: beforeStyle.opacity,
        backgroundColor: beforeStyle.backgroundColor,
      };
      
      // 호버 시뮬레이션
      const hoverEvent = new MouseEvent('mouseenter', {
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(hoverEvent);
      
      // 트랜지션 완료 대기
      return new Promise<{ before: Record<string, string>; during: Record<string, string> }>(
        resolve => {
          setTimeout(() => {
            const duringStyle = getComputedStyle(el);
            const during = {
              transform: duringStyle.transform,
              opacity: duringStyle.opacity,
              backgroundColor: duringStyle.backgroundColor,
            };
            resolve({ before, during });
          }, 300);
        }
      );
    }, selector);
  }
  
  private compareHoverStates(
    original: { before: Record<string, string>; during: Record<string, string> },
    local: { before: Record<string, string>; during: Record<string, string> }
  ): boolean {
    const originalChange = {
      transform: original.during.transform !== original.before.transform,
      opacity: original.during.opacity !== original.before.opacity,
      backgroundColor: original.during.backgroundColor !== original.before.backgroundColor,
    };
    
    const localChange = {
      transform: local.during.transform !== local.before.transform,
      opacity: local.during.opacity !== local.before.opacity,
      backgroundColor: local.during.backgroundColor !== local.before.backgroundColor,
    };
    
    return (
      originalChange.transform === localChange.transform &&
      originalChange.opacity === localChange.opacity &&
      originalChange.backgroundColor === localChange.backgroundColor
    );
  }
  
  // ========================================================================
  // 이미지 비교
  // ========================================================================
  
  private async compareImages(
    img1: Buffer,
    img2: Buffer
  ): Promise<{ percentage: number; diffImage: Buffer }> {
    const png1 = PNG.sync.read(img1);
    const png2 = PNG.sync.read(img2);
    
    const { width, height } = png1;
    const diff = new PNG({ width, height });
    
    const numDiffPixels = pixelmatch(
      png1.data,
      png2.data,
      diff.data,
      width,
      height,
      {
        threshold: 0.1,
      }
    );
    
    const percentage = (numDiffPixels / (width * height)) * 100;
    const diffImage = PNG.sync.write(diff);
    
    return { percentage, diffImage };
  }
  
  // ========================================================================
  // 종합 검증 실행
  // ========================================================================
  
  async verify(): Promise<ComprehensiveVerificationReport> {
    if (!this.originalPage || !this.localPage) {
      throw new Error('Pages not initialized. Call initialize() first.');
    }
    
    console.log('🔍 Loading pages...');
    await this.originalPage.goto(this.originalUrl, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    await this.localPage.goto(this.localUrl, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    
    await this.originalPage.waitForTimeout(3000);
    await this.localPage.waitForTimeout(3000);
    
    // 1. CSS 애니메이션 검증
    console.log('📊 Verifying CSS animations...');
    const originalKeyframes = await this.extractKeyframes(this.originalPage);
    const localKeyframes = await this.extractKeyframes(this.localPage);
    
    const missingKeyframes = originalKeyframes
      .filter(k => !localKeyframes.some(lk => lk.name === k.name))
      .map(k => k.name);
    
    const differentKeyframes = originalKeyframes
      .filter(k => {
        const local = localKeyframes.find(lk => lk.name === k.name);
        return local && !this.deepEqual(k, local);
      })
      .map(k => ({
        name: k.name,
        original: k,
        local: localKeyframes.find(lk => lk.name === k.name)!,
      }));
    
    const originalAnimCount = await this.countComputedAnimations(
      this.originalPage
    );
    const localAnimCount = await this.countComputedAnimations(this.localPage);
    const matchRate =
      originalAnimCount > 0
        ? (localAnimCount / originalAnimCount) * 100
        : 100;
    
    // 2. JavaScript 애니메이션 검증
    console.log('📊 Verifying JavaScript animations...');
    const originalLibs = await this.detectAnimationLibraries(this.originalPage);
    const localLibs = await this.detectAnimationLibraries(this.localPage);
    const missingLibs = originalLibs.filter(l => !localLibs.includes(l));
    
    const originalGSAP = await this.extractGSAPAnimations(this.originalPage);
    const localGSAP = await this.extractGSAPAnimations(this.localPage);
    const gsapDiff =
      originalGSAP.length > 0
        ? Math.abs(
            (localGSAP.length - originalGSAP.length) / originalGSAP.length
          ) * 100
        : 0;
    
    // 3. 타임라인 비교
    console.log('📊 Comparing timeline...');
    const timelineFrames = await this.compareTimeline(5000, 100);
    const avgTemporalDiff =
      timelineFrames.reduce((sum, f) => sum + f.diff.temporalDiff, 0) /
      timelineFrames.length;
    const maxTemporalDiff = Math.max(
      ...timelineFrames.map(f => f.diff.temporalDiff)
    );
    
    // 4. 스크롤 트리거 검증
    console.log('📊 Verifying scroll triggers...');
    const scrollResults = await this.verifyScrollTriggers();
    
    // 5. 호버 애니메이션 검증
    console.log('📊 Verifying hover animations...');
    const hoverResults = await this.verifyHoverAnimations();
    
    // 점수 계산
    const cssScore = Math.max(
      0,
      100 -
        (missingKeyframes.length * 10 + differentKeyframes.length * 5) -
        (100 - matchRate)
    );
    const jsScore = Math.max(
      0,
      100 - missingLibs.length * 20 - gsapDiff
    );
    const timelineScore = Math.max(
      0,
      100 - (avgTemporalDiff / 10) - (maxTemporalDiff / 50)
    );
    const scrollScore = Math.max(
      0,
      100 -
        scrollResults.reduce((sum, r) => sum + r.diff, 0) / scrollResults.length
    );
    const hoverScore =
      hoverResults.length > 0
        ? (hoverResults.filter(r => r.match).length / hoverResults.length) *
          100
        : 100;
    
    const totalScore =
      cssScore * 0.25 +
      jsScore * 0.25 +
      timelineScore * 0.20 +
      scrollScore * 0.15 +
      hoverScore * 0.15;
    
    // 차이점 분석
    const differences = this.analyzeDifferences(
      missingKeyframes,
      differentKeyframes,
      missingLibs,
      timelineFrames,
      scrollResults,
      hoverResults
    );
    
    return {
      timestamp: new Date().toISOString(),
      originalUrl: this.originalUrl,
      localUrl: this.localUrl,
      cssAnimations: {
        keyframes: {
          original: originalKeyframes,
          local: localKeyframes,
          missing: missingKeyframes,
          different: differentKeyframes,
        },
        computedProperties: {
          original: originalAnimCount,
          local: localAnimCount,
          matchRate,
        },
      },
      jsAnimations: {
        libraries: {
          original: originalLibs,
          local: localLibs,
          missing: missingLibs,
        },
        gsapStates: {
          original: originalGSAP,
          local: localGSAP,
          diff: gsapDiff,
        },
      },
      timeline: {
        frames: timelineFrames,
        averageTemporalDiff: avgTemporalDiff,
        maxTemporalDiff,
      },
      scrollTriggers: {
        positions: scrollResults,
      },
      hoverAnimations: {
        elements: hoverResults,
      },
      overallScore: {
        css: Math.round(cssScore),
        js: Math.round(jsScore),
        timeline: Math.round(timelineScore),
        scroll: Math.round(scrollScore),
        hover: Math.round(hoverScore),
        total: Math.round(totalScore),
      },
      differences,
    };
  }
  
  private deepEqual(a: any, b: any): boolean {
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (typeof a !== 'object' || typeof b !== 'object') return false;
    
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    
    if (keysA.length !== keysB.length) return false;
    
    for (const key of keysA) {
      if (!keysB.includes(key)) return false;
      if (!this.deepEqual(a[key], b[key])) return false;
    }
    
    return true;
  }
  
  private analyzeDifferences(
    missingKeyframes: string[],
    differentKeyframes: any[],
    missingLibs: string[],
    timelineFrames: TimelineFrame[],
    scrollResults: any[],
    hoverResults: any[]
  ): {
    critical: string[];
    major: string[];
    minor: string[];
  } {
    const critical: string[] = [];
    const major: string[] = [];
    const minor: string[] = [];
    
    // Critical: 필수 라이브러리 누락
    if (missingLibs.includes('gsap') || missingLibs.includes('framer-motion')) {
      critical.push(`Missing critical animation library: ${missingLibs.join(', ')}`);
    }
    
    // Major: 주요 keyframes 누락 또는 차이
    if (missingKeyframes.length > 0) {
      major.push(`Missing ${missingKeyframes.length} keyframe animations`);
    }
    if (differentKeyframes.length > 0) {
      major.push(`${differentKeyframes.length} keyframes have different properties`);
    }
    
    // Major: 큰 시간적 차이
    const largeTemporalDiffs = timelineFrames.filter(
      f => f.diff.temporalDiff > 100
    );
    if (largeTemporalDiffs.length > 0) {
      major.push(`${largeTemporalDiffs.length} timeline frames have >100ms temporal difference`);
    }
    
    // Minor: 작은 픽셀 차이
    const pixelDiffs = timelineFrames.filter(f => f.diff.pixelDiff > 2);
    if (pixelDiffs.length > 0) {
      minor.push(`${pixelDiffs.length} frames have >2% pixel difference`);
    }
    
    // Minor: 호버 애니메이션 차이
    const hoverMismatches = hoverResults.filter(r => !r.match);
    if (hoverMismatches.length > 0) {
      minor.push(`${hoverMismatches.length} hover animations don't match`);
    }
    
    return { critical, major, minor };
  }
  
  async cleanup() {
    if (this.originalPage) await this.originalPage.close();
    if (this.localPage) await this.localPage.close();
    if (this.browser) await this.browser.close();
  }
}

// ============================================================================
// CLI 실행
// ============================================================================

async function main() {
  const args = process.argv.slice(2);
  const originalIndex = args.indexOf('--original');
  const localIndex = args.indexOf('--local');
  const reportIndex = args.indexOf('--report');
  const deterministicIndex = args.indexOf('--deterministic');
  
  if (originalIndex === -1 || localIndex === -1) {
    console.error(
      'Usage: tsx scripts/animation-verification-enhanced.ts --original <URL> --local <URL> [--report] [--deterministic]'
    );
    process.exit(1);
  }
  
  const originalUrl = args[originalIndex + 1];
  const localUrl = args[localIndex + 1];
  const generateReport = reportIndex !== -1;
  const deterministic = deterministicIndex !== -1;
  
  const verifier = new EnhancedAnimationVerifier(
    originalUrl,
    localUrl,
    'animation-verification-results',
    deterministic
  );
  
  try {
    await verifier.initialize();
    const report = await verifier.verify();
    
    console.log('\n📊 Verification Complete!');
    console.log(`Overall Score: ${report.overallScore.total}/100`);
    console.log(`  CSS: ${report.overallScore.css}/100`);
    console.log(`  JS: ${report.overallScore.js}/100`);
    console.log(`  Timeline: ${report.overallScore.timeline}/100`);
    console.log(`  Scroll: ${report.overallScore.scroll}/100`);
    console.log(`  Hover: ${report.overallScore.hover}/100`);
    
    if (report.differences.critical.length > 0) {
      console.log('\n❌ Critical Differences:');
      report.differences.critical.forEach(d => console.log(`  - ${d}`));
    }
    
    if (report.differences.major.length > 0) {
      console.log('\n⚠️  Major Differences:');
      report.differences.major.forEach(d => console.log(`  - ${d}`));
    }
    
    if (report.differences.minor.length > 0) {
      console.log('\nℹ️  Minor Differences:');
      report.differences.minor.forEach(d => console.log(`  - ${d}`));
    }
    
    if (generateReport) {
      const reportPath = join(verifier['reportDir'], 'report.json');
      writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`\n📄 Report saved to: ${reportPath}`);
    }
  } catch (error) {
    console.error('❌ Verification failed:', error);
    process.exit(1);
  } finally {
    await verifier.cleanup();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { EnhancedAnimationVerifier, DeterministicEnvironment };
