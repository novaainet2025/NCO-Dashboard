# 웹사이트 애니메이션 100% 검증 가이드

> **원본 사이트와 다운로드된 로컬 사이트의 애니메이션을 완벽하게 비교 검증하는 종합 방법론**

---

## 📋 목차

1. [개요](#개요)
2. [검증 전략 개요](#검증-전략-개요)
3. [CSS 애니메이션/트랜지션 검증](#1-css-애니메이션트랜지션-검증)
4. [GSAP/Framer Motion JavaScript 애니메이션 검증](#2-gsapframer-motion-javascript-애니메이션-검증)
5. [스크롤 트리거 애니메이션 검증](#3-스크롤-트리거-애니메이션-검증)
6. [초기 로딩 애니메이션 검증](#4-초기-로딩-애니메이션-검증)
7. [호버/인터랙션 애니메이션 검증](#5-호버인터랙션-애니메이션-검증)
8. [통합 검증 도구](#통합-검증-도구)
9. [자동화 테스트 전략](#자동화-테스트-전략)
10. [성능 벤치마크](#성능-벤치마크)

---

## 개요

웹사이트 애니메이션 검증은 **시각적 일치**, **타이밍 정확성**, **성능 지표** 세 가지 차원에서 이루어져야 합니다.

### 검증 목표

- ✅ **시각적 정확도**: 원본과 로컬의 애니메이션이 동일하게 보이는가?
- ✅ **타이밍 일치**: duration, delay, easing이 동일한가?
- ✅ **트리거 정확성**: 스크롤, 호버, 로딩 등 트리거가 올바르게 작동하는가?
- ✅ **성능 일치**: FPS, 메모리 사용량이 유사한가?

---

## 검증 전략 개요

### 3단계 검증 프로세스

```
1. 정적 분석 (Static Analysis)
   ├─ CSS 규칙 추출 및 비교
   ├─ JavaScript 코드 분석
   └─ DOM 구조 비교

2. 동적 분석 (Dynamic Analysis)
   ├─ 런타임 스타일 측정
   ├─ 애니메이션 이벤트 추적
   └─ 성능 메트릭 수집

3. 시각적 비교 (Visual Comparison)
   ├─ 스크린샷 비교
   ├─ 비디오 녹화 분석
   └─ 픽셀 단위 차이 검출
```

### 도구 스택

| 카테고리 | 도구 | 용도 |
|---------|------|------|
| **브라우저 자동화** | Playwright | 페이지 제어 및 스크린샷 |
| **이미지 비교** | pixelmatch | 픽셀 단위 차이 검출 |
| **성능 측정** | Performance API | FPS, 메모리, 타이밍 |
| **CSS 분석** | CSSOM API | 스타일시트 규칙 추출 |
| **애니메이션 추적** | Web Animations API | 애니메이션 상태 모니터링 |

---

## 1. CSS 애니메이션/트랜지션 검증

### 1.1 @keyframes 규칙 비교

#### 검증 방법

```typescript
interface KeyframeRule {
  name: string;
  keyframes: Array<{
    offset: number;
    properties: Record<string, string>;
  }>;
}

async function extractKeyframes(page: Page): Promise<KeyframeRule[]> {
  return await page.evaluate(() => {
    const keyframes: KeyframeRule[] = [];
    
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE) {
            const keyframeRule = rule as CSSKeyframesRule;
            const frames: Array<{ offset: number; properties: Record<string, string> }> = [];
            
            for (let i = 0; i < keyframeRule.cssRules.length; i++) {
              const frame = keyframeRule.cssRules[i] as CSSKeyframeRule;
              const offset = parseFloat(frame.keyText.replace('%', '')) / 100;
              const properties: Record<string, string> = {};
              
              for (const prop of frame.style) {
                properties[prop] = frame.style.getPropertyValue(prop);
              }
              
              frames.push({ offset, properties });
            }
            
            keyframes.push({
              name: keyframeRule.name,
              keyframes: frames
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
```

#### 비교 알고리즘

```typescript
function compareKeyframes(
  original: KeyframeRule[],
  local: KeyframeRule[]
): ComparisonResult {
  const results: ComparisonResult = {
    missing: [],
    different: [],
    extra: [],
    matches: []
  };
  
  const originalMap = new Map(original.map(k => [k.name, k]));
  const localMap = new Map(local.map(k => [k.name, k]));
  
  // 원본에만 있는 keyframes
  for (const [name, keyframe] of originalMap) {
    if (!localMap.has(name)) {
      results.missing.push({ name, keyframe });
    } else {
      const localKeyframe = localMap.get(name)!;
      if (!deepEqual(keyframe, localKeyframe)) {
        results.different.push({
          name,
          original: keyframe,
          local: localKeyframe
        });
      } else {
        results.matches.push(name);
      }
    }
  }
  
  // 로컬에만 있는 keyframes
  for (const [name] of localMap) {
    if (!originalMap.has(name)) {
      results.extra.push(name);
    }
  }
  
  return results;
}
```

### 1.2 애니메이션 속성 비교

#### 검증 항목

```typescript
interface AnimationProperties {
  name: string;
  duration: string;
  timingFunction: string;
  delay: string;
  iterationCount: string;
  direction: string;
  fillMode: string;
  playState: string;
}

async function extractAnimationProperties(
  page: Page,
  selector: string
): Promise<AnimationProperties[]> {
  return await page.evaluate((sel) => {
    const elements = document.querySelectorAll(sel);
    const results: AnimationProperties[] = [];
    
    elements.forEach(el => {
      const style = getComputedStyle(el);
      if (style.animationName && style.animationName !== 'none') {
        results.push({
          name: style.animationName,
          duration: style.animationDuration,
          timingFunction: style.animationTimingFunction,
          delay: style.animationDelay,
          iterationCount: style.animationIterationCount,
          direction: style.animationDirection,
          fillMode: style.animationFillMode,
          playState: style.animationPlayState
        });
      }
    });
    
    return results;
  }, selector);
}
```

### 1.3 트랜지션 속성 비교

```typescript
interface TransitionProperties {
  property: string;
  duration: string;
  timingFunction: string;
  delay: string;
}

async function extractTransitionProperties(
  page: Page,
  selector: string
): Promise<TransitionProperties[]> {
  return await page.evaluate((sel) => {
    const elements = document.querySelectorAll(sel);
    const results: TransitionProperties[] = [];
    
    elements.forEach(el => {
      const style = getComputedStyle(el);
      const transitions = style.transitionProperty.split(',');
      const durations = style.transitionDuration.split(',');
      const timingFunctions = style.transitionTimingFunction.split(',');
      const delays = style.transitionDelay.split(',');
      
      transitions.forEach((prop, i) => {
        if (prop.trim() !== 'none') {
          results.push({
            property: prop.trim(),
            duration: durations[i]?.trim() || '0s',
            timingFunction: timingFunctions[i]?.trim() || 'ease',
            delay: delays[i]?.trim() || '0s'
          });
        }
      });
    });
    
    return results;
  }, selector);
}
```

---

## 2. GSAP/Framer Motion JavaScript 애니메이션 검증

### 2.1 라이브러리 감지 및 버전 확인

```typescript
interface AnimationLibrary {
  name: 'gsap' | 'framer-motion' | 'anime' | 'lottie' | 'none';
  version?: string;
  loaded: boolean;
}

async function detectAnimationLibraries(page: Page): Promise<AnimationLibrary[]> {
  return await page.evaluate(() => {
    const libraries: AnimationLibrary[] = [];
    
    // GSAP 감지
    if (window.gsap) {
      libraries.push({
        name: 'gsap',
        version: window.gsap.version,
        loaded: true
      });
    }
    
    // Framer Motion 감지 (React 기반)
    if (window.__FRAMER__ || window.__FRAMER_MOTION_LOADED__) {
      libraries.push({
        name: 'framer-motion',
        version: window.__FRAMER__?.version,
        loaded: true
      });
    }
    
    // Anime.js 감지
    if (window.anime) {
      libraries.push({
        name: 'anime',
        version: window.anime.version,
        loaded: true
      });
    }
    
    // Lottie 감지
    if (window.lottie) {
      libraries.push({
        name: 'lottie',
        version: window.lottie.version,
        loaded: true
      });
    }
    
    return libraries;
  });
}
```

### 2.2 GSAP 애니메이션 추적

```typescript
interface GSAPAnimation {
  target: string;
  properties: Record<string, any>;
  duration: number;
  delay: number;
  ease: string;
  timeline?: boolean;
}

async function trackGSAPAnimations(page: Page): Promise<GSAPAnimation[]> {
  return await page.evaluate(() => {
    const animations: GSAPAnimation[] = [];
    
    // GSAP Timeline 추적
    if (window.gsap) {
      const timelines = window.gsap.globalTimeline.getChildren();
      
      timelines.forEach((tl: any) => {
        const children = tl.getChildren();
        children.forEach((anim: any) => {
          animations.push({
            target: anim.targets()?.[0]?.tagName || 'unknown',
            properties: anim.vars || {},
            duration: anim.duration(),
            delay: anim.delay(),
            ease: anim.ease || 'power1.out',
            timeline: true
          });
        });
      });
    }
    
    return animations;
  });
}
```

### 2.3 Framer Motion 애니메이션 추적

```typescript
interface FramerMotionAnimation {
  elementId: string;
  appearId?: string;
  animationType: 'appear' | 'scroll' | 'hover' | 'custom';
  initial: Record<string, any>;
  animate: Record<string, any>;
  transition: Record<string, any>;
}

async function trackFramerMotionAnimations(
  page: Page
): Promise<FramerMotionAnimation[]> {
  return await page.evaluate(() => {
    const animations: FramerMotionAnimation[] = [];
    
    // data-framer-appear-id 요소 추적
    document.querySelectorAll('[data-framer-appear-id]').forEach(el => {
      const appearId = el.getAttribute('data-framer-appear-id');
      const style = getComputedStyle(el);
      
      animations.push({
        elementId: el.id || el.className,
        appearId,
        animationType: 'appear',
        initial: {
          opacity: style.opacity === '0' ? 0 : 1,
          transform: style.transform
        },
        animate: {
          opacity: 1,
          transform: 'none'
        },
        transition: {
          duration: parseFloat(style.animationDuration) || 0.6,
          ease: style.animationTimingFunction || 'ease-out'
        }
      });
    });
    
    return animations;
  });
}
```

### 2.4 애니메이션 이벤트 리스너

```typescript
async function setupAnimationEventListeners(page: Page) {
  await page.addInitScript(() => {
    // Web Animations API 이벤트 추적
    document.addEventListener('animationstart', (e) => {
      window.__animationEvents = window.__animationEvents || [];
      window.__animationEvents.push({
        type: 'start',
        target: e.target,
        animationName: e.animationName,
        elapsedTime: e.elapsedTime,
        timestamp: Date.now()
      });
    });
    
    document.addEventListener('animationend', (e) => {
      window.__animationEvents = window.__animationEvents || [];
      window.__animationEvents.push({
        type: 'end',
        target: e.target,
        animationName: e.animationName,
        elapsedTime: e.elapsedTime,
        timestamp: Date.now()
      });
    });
    
    // GSAP 이벤트 추적
    if (window.gsap) {
      const originalTo = window.gsap.to;
      window.gsap.to = function(...args: any[]) {
        const result = originalTo.apply(this, args);
        window.__gsapAnimations = window.__gsapAnimations || [];
        window.__gsapAnimations.push({
          target: args[0],
          properties: args[1],
          timestamp: Date.now()
        });
        return result;
      };
    }
  });
}
```

---

## 3. 스크롤 트리거 애니메이션 검증

### 3.1 Intersection Observer 추적

```typescript
interface ScrollTrigger {
  element: string;
  threshold: number;
  rootMargin: string;
  triggerPoint: number; // viewport에서의 위치
  animationState: 'pending' | 'triggered' | 'completed';
}

async function trackScrollTriggers(page: Page): Promise<ScrollTrigger[]> {
  return await page.evaluate(() => {
    const triggers: ScrollTrigger[] = [];
    
    // IntersectionObserver 인스턴스 추적
    const originalObserver = window.IntersectionObserver;
    const observers: IntersectionObserver[] = [];
    
    window.IntersectionObserver = class extends originalObserver {
      constructor(callback: any, options?: IntersectionObserverInit) {
        super(callback, options);
        observers.push(this);
        
        // 옵션 저장
        triggers.push({
          element: 'unknown',
          threshold: Array.isArray(options?.threshold)
            ? options.threshold[0]
            : options?.threshold || 0,
          rootMargin: options?.rootMargin || '0px',
          triggerPoint: 0,
          animationState: 'pending'
        });
      }
    };
    
    return triggers;
  });
}
```

### 3.2 스크롤 위치별 스크린샷 비교

```typescript
async function captureScrollPositions(
  page: Page,
  positions: number[]
): Promise<Buffer[]> {
  const screenshots: Buffer[] = [];
  
  for (const position of positions) {
    await page.evaluate((pos) => {
      window.scrollTo(0, pos);
    }, position);
    
    await page.waitForTimeout(500); // 애니메이션 완료 대기
    
    const screenshot = await page.screenshot({ fullPage: false });
    screenshots.push(screenshot);
  }
  
  return screenshots;
}
```

### 3.3 스크롤 애니메이션 타이밍 검증

```typescript
interface ScrollAnimationTiming {
  scrollPosition: number;
  elementSelector: string;
  animationStartTime: number;
  animationEndTime: number;
  duration: number;
}

async function measureScrollAnimationTiming(
  page: Page,
  selector: string
): Promise<ScrollAnimationTiming[]> {
  return await page.evaluate((sel) => {
    const timings: ScrollAnimationTiming[] = [];
    const elements = document.querySelectorAll(sel);
    
    elements.forEach((el, index) => {
      const rect = el.getBoundingClientRect();
      const scrollPosition = window.scrollY + rect.top;
      
      // 애니메이션 시작/종료 이벤트 리스너
      let startTime: number | null = null;
      let endTime: number | null = null;
      
      el.addEventListener('animationstart', () => {
        startTime = performance.now();
      });
      
      el.addEventListener('animationend', () => {
        endTime = performance.now();
        if (startTime) {
          timings.push({
            scrollPosition,
            elementSelector: sel,
            animationStartTime: startTime,
            animationEndTime: endTime!,
            duration: endTime - startTime
          });
        }
      });
    });
    
    return timings;
  }, selector);
}
```

---

## 4. 초기 로딩 애니메이션 검증

### 4.1 로딩 애니메이션 감지

```typescript
interface LoadingAnimation {
  type: 'spinner' | 'skeleton' | 'fade-in' | 'slide-in' | 'none';
  duration: number;
  elements: string[];
  startTime: number;
  endTime?: number;
}

async function detectLoadingAnimations(page: Page): Promise<LoadingAnimation> {
  return await page.evaluate(() => {
    const loadingAnim: LoadingAnimation = {
      type: 'none',
      duration: 0,
      elements: [],
      startTime: performance.timing.navigationStart
    };
    
    // 스피너 감지
    const spinners = document.querySelectorAll(
      '[class*="spinner"], [class*="loading"], [class*="loader"]'
    );
    if (spinners.length > 0) {
      loadingAnim.type = 'spinner';
      spinners.forEach(s => {
        loadingAnim.elements.push(s.className);
      });
    }
    
    // 스켈레톤 감지
    const skeletons = document.querySelectorAll(
      '[class*="skeleton"], [class*="shimmer"]'
    );
    if (skeletons.length > 0) {
      loadingAnim.type = 'skeleton';
      skeletons.forEach(s => {
        loadingAnim.elements.push(s.className);
      });
    }
    
    // 페이드인 감지
    const fadeIns = document.querySelectorAll('[style*="opacity: 0"]');
    if (fadeIns.length > 0) {
      loadingAnim.type = 'fade-in';
      fadeIns.forEach(f => {
        loadingAnim.elements.push(f.className);
      });
    }
    
    return loadingAnim;
  });
}
```

### 4.2 로딩 완료 시점 추적

```typescript
async function trackLoadingCompletion(page: Page): Promise<number> {
  return await page.evaluate(() => {
    return new Promise<number>((resolve) => {
      if (document.readyState === 'complete') {
        resolve(performance.now());
        return;
      }
      
      window.addEventListener('load', () => {
        resolve(performance.now());
      });
      
      // 최대 10초 대기
      setTimeout(() => {
        resolve(performance.now());
      }, 10000);
    });
  });
}
```

### 4.3 초기 렌더링 프레임 비교

```typescript
async function captureInitialFrames(
  page: Page,
  frameCount: number = 60,
  interval: number = 16
): Promise<Buffer[]> {
  const frames: Buffer[] = [];
  
  await page.goto(page.url(), { waitUntil: 'domcontentloaded' });
  
  for (let i = 0; i < frameCount; i++) {
    const frame = await page.screenshot({ fullPage: false });
    frames.push(frame);
    await page.waitForTimeout(interval);
  }
  
  return frames;
}
```

---

## 5. 호버/인터랙션 애니메이션 검증

### 5.1 호버 가능 요소 감지

```typescript
interface HoverableElement {
  selector: string;
  hoverProperties: Record<string, string>;
  transitionDuration: string;
  transitionTimingFunction: string;
}

async function detectHoverableElements(
  page: Page
): Promise<HoverableElement[]> {
  return await page.evaluate(() => {
    const hoverables: HoverableElement[] = [];
    
    // 모든 요소 검사
    document.querySelectorAll('*').forEach(el => {
      const style = getComputedStyle(el);
      const hoverStyle = getComputedStyle(el, ':hover');
      
      // 호버 시 변화가 있는 요소만 선택
      const hasHoverChange =
        style.transform !== hoverStyle.transform ||
        style.opacity !== hoverStyle.opacity ||
        style.backgroundColor !== hoverStyle.backgroundColor ||
        style.scale !== hoverStyle.scale;
      
      if (hasHoverChange && style.transitionProperty !== 'none') {
        hoverables.push({
          selector: el.tagName.toLowerCase() + 
            (el.id ? `#${el.id}` : '') +
            (el.className ? `.${el.className.split(' ')[0]}` : ''),
          hoverProperties: {
            transform: hoverStyle.transform,
            opacity: hoverStyle.opacity,
            backgroundColor: hoverStyle.backgroundColor
          },
          transitionDuration: style.transitionDuration,
          transitionTimingFunction: style.transitionTimingFunction
        });
      }
    });
    
    return hoverables;
  });
}
```

### 5.2 호버 애니메이션 테스트

```typescript
async function testHoverAnimation(
  page: Page,
  selector: string
): Promise<{
  before: Buffer;
  during: Buffer;
  after: Buffer;
  transitionTime: number;
}> {
  // 호버 전
  const before = await page.screenshot({ fullPage: false });
  
  // 호버 시작
  const startTime = Date.now();
  await page.hover(selector);
  
  // 트랜지션 완료 대기
  await page.waitForTimeout(500);
  const during = await page.screenshot({ fullPage: false });
  
  // 호버 해제
  await page.mouse.move(0, 0);
  await page.waitForTimeout(500);
  const after = await page.screenshot({ fullPage: false });
  
  const transitionTime = Date.now() - startTime;
  
  return { before, during, after, transitionTime };
}
```

### 5.3 클릭/터치 인터랙션 검증

```typescript
interface InteractionAnimation {
  type: 'click' | 'touch' | 'focus' | 'active';
  element: string;
  animationProperties: Record<string, string>;
  duration: number;
}

async function testInteractionAnimations(
  page: Page,
  selector: string
): Promise<InteractionAnimation[]> {
  const interactions: InteractionAnimation[] = [];
  
  // 클릭 애니메이션
  await page.click(selector);
  await page.waitForTimeout(300);
  const clickProps = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const style = getComputedStyle(el);
    return {
      transform: style.transform,
      opacity: style.opacity,
      backgroundColor: style.backgroundColor
    };
  }, selector);
  
  if (clickProps) {
    interactions.push({
      type: 'click',
      element: selector,
      animationProperties: clickProps,
      duration: 300
    });
  }
  
  return interactions;
}
```

---

## 통합 검증 도구

### 검증 리포트 생성

```typescript
interface VerificationReport {
  timestamp: string;
  originalUrl: string;
  localUrl: string;
  cssAnimations: ComparisonResult;
  jsAnimations: ComparisonResult;
  scrollTriggers: ComparisonResult;
  loadingAnimations: ComparisonResult;
  hoverAnimations: ComparisonResult;
  performance: PerformanceComparison;
  visualDiff: VisualDiffResult;
  overallScore: number;
}

interface PerformanceComparison {
  original: {
    fps: number;
    memoryUsage: number;
    loadTime: number;
  };
  local: {
    fps: number;
    memoryUsage: number;
    loadTime: number;
  };
  difference: {
    fps: number;
    memoryUsage: number;
    loadTime: number;
  };
}

interface VisualDiffResult {
  totalPixels: number;
  differentPixels: number;
  percentage: number;
  diffImage: Buffer;
}
```

---

## 자동화 테스트 전략

### Playwright 테스트 구조

```typescript
test.describe('Animation Verification', () => {
  test('CSS animations match', async ({ page, context }) => {
    // 원본과 로컬 페이지 준비
    const originalPage = await context.newPage();
    const localPage = await context.newPage();
    
    await originalPage.goto(ORIGINAL_URL);
    await localPage.goto(LOCAL_URL);
    
    // CSS 애니메이션 추출 및 비교
    const originalKeyframes = await extractKeyframes(originalPage);
    const localKeyframes = await extractKeyframes(localPage);
    
    const comparison = compareKeyframes(originalKeyframes, localKeyframes);
    
    expect(comparison.missing.length).toBe(0);
    expect(comparison.different.length).toBe(0);
  });
  
  test('Scroll animations trigger correctly', async ({ page }) => {
    // 스크롤 위치별 스크린샷 비교
    const positions = [0, 500, 1000, 1500, 2000];
    const originalScreenshots = await captureScrollPositions(originalPage, positions);
    const localScreenshots = await captureScrollPositions(localPage, positions);
    
    for (let i = 0; i < positions.length; i++) {
      const diff = await compareImages(
        originalScreenshots[i],
        localScreenshots[i]
      );
      expect(diff.percentage).toBeLessThan(1); // 1% 이하 차이 허용
    }
  });
});
```

---

## 성능 벤치마크

### FPS 측정

```typescript
async function measureFPS(page: Page, duration: number = 5000): Promise<number> {
  return await page.evaluate((dur) => {
    return new Promise<number>((resolve) => {
      let frames = 0;
      const startTime = performance.now();
      
      function countFrame() {
        frames++;
        const elapsed = performance.now() - startTime;
        
        if (elapsed < dur) {
          requestAnimationFrame(countFrame);
        } else {
          resolve(Math.round((frames / elapsed) * 1000));
        }
      }
      
      requestAnimationFrame(countFrame);
    });
  }, duration);
}
```

### 메모리 사용량 측정

```typescript
async function measureMemoryUsage(page: Page): Promise<number> {
  return await page.evaluate(() => {
    if ('memory' in performance) {
      return (performance as any).memory.usedJSHeapSize;
    }
    return 0;
  });
}
```

---

## 결론

이 가이드는 웹사이트 애니메이션을 **100% 검증**하기 위한 포괄적인 방법론을 제공합니다. 각 검증 단계는 독립적으로 실행 가능하며, 통합하여 전체적인 검증 리포트를 생성할 수 있습니다.

**핵심 원칙:**
1. **다층 검증**: 정적 분석 + 동적 분석 + 시각적 비교
2. **정량적 측정**: 모든 비교를 수치화하여 객관적 평가
3. **자동화**: 수동 검증을 최소화하고 자동화된 테스트 활용
4. **성능 고려**: 애니메이션 품질뿐만 아니라 성능도 함께 검증
