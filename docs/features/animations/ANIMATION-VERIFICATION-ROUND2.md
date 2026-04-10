# 웹사이트 애니메이션 100% 검증 방법론 (Round 2)

## 📋 토론 요약 및 보완점

다른 AI들의 의견을 종합하여 현재 구현의 보완점과 실용적인 전략을 제시합니다.

---

## 🔍 다른 AI들의 핵심 제안 분석

### Gemini: 정적 분석 + 계산된 속성 검증 + 시각적 회귀 테스트
**강점**: 다층 검증 전략, 체계적 접근  
**보완 필요**: 결정론적 재생 메커니즘 부족

### Codex: 결정론적 재생 + 타임라인 캡처 + 시각적/시간적 출력 비교
**강점**: 환경 고정, 시간 동기화, 프레임별 비교  
**보완 필요**: 실제 구현 세부사항 부족

### Ollama: 정확성 + 성능 + 일관성 + 상호작용 검증
**강점**: 포괄적 품질 지표  
**보완 필요**: 구체적 도구/알고리즘 부족

### Copilot: 기준 환경 고정 + 시간 동기화 + 픽셀/시맨틱 비교 병행
**강점**: 실용적 접근, 자동화 도구 활용  
**보완 필요**: GSAP/Framer Motion 심층 분석 부족

### Cursor-Agent: 실제 구현 도구 제공
**강점**: 실행 가능한 코드, CLI 도구  
**보완 필요**: 결정론적 재생, 타임라인 비교 기능 부족

---

## 🎯 통합 검증 전략: "결정론적 다층 검증"

### 핵심 원칙

1. **환경 고정 (Deterministic Environment)**
   - 동일한 브라우저 버전, OS, GPU 설정
   - 시드화된 랜덤 함수 (`Math.random`, `Date.now` 고정)
   - 네트워크 스로틀링 일치
   - CPU 스로틀링 일치

2. **시간 동기화 (Temporal Synchronization)**
   - 프레임별 타임스탬프 비교
   - 애니메이션 이벤트 타임라인 추적
   - 스크롤 위치별 시간대 비교

3. **다층 검증 (Multi-Layer Validation)**
   - 정적 분석: CSS keyframes, JavaScript 코드
   - 동적 분석: 런타임 애니메이션 상태
   - 시각적 비교: 픽셀 단위 이미지 차이
   - 성능 메트릭: FPS, 렌더링 시간, 메모리 사용량

---

## 🔧 구현 전략: 5가지 애니메이션 타입별 검증

### 1. CSS 애니메이션/트랜지션 검증

#### 검증 방법

```typescript
interface CSSAnimationVerification {
  // 정적 분석
  keyframes: {
    original: KeyframeRule[];
    local: KeyframeRule[];
    diff: KeyframeDiff[];
  };
  
  // 동적 분석
  computedProperties: {
    original: ComputedAnimationProperty[];
    local: ComputedAnimationProperty[];
    diff: PropertyDiff[];
  };
  
  // 타임라인 비교
  timeline: {
    original: AnimationEvent[];
    local: AnimationEvent[];
    temporalDiff: number; // ms 단위 시간 차이
  };
}

interface KeyframeDiff {
  name: string;
  missing: boolean;
  different: {
    offset: number;
    original: Record<string, string>;
    local: Record<string, string>;
  }[];
}

interface ComputedAnimationProperty {
  element: string;
  animationName: string;
  duration: number; // ms
  delay: number; // ms
  timingFunction: string;
  iterationCount: number | 'infinite';
  playState: 'running' | 'paused';
  currentTime: number; // ms
}

interface AnimationEvent {
  type: 'start' | 'end' | 'iteration';
  animationName: string;
  element: string;
  timestamp: number; // 고정된 시드 기반
  elapsedTime: number;
}
```

#### 구현 코드

```typescript
/**
 * CSS 애니메이션 완전 검증
 */
class CSSAnimationVerifier {
  /**
   * 1. 정적 분석: @keyframes 규칙 추출 및 비교
   */
  async extractAndCompareKeyframes(
    originalPage: Page,
    localPage: Page
  ): Promise<KeyframeDiff[]> {
    const originalKeyframes = await this.extractKeyframes(originalPage);
    const localKeyframes = await this.extractKeyframes(localPage);
    
    const diffs: KeyframeDiff[] = [];
    const originalMap = new Map(originalKeyframes.map(k => [k.name, k]));
    const localMap = new Map(localKeyframes.map(k => [k.name, k]));
    
    // 원본에만 있는 keyframes
    for (const [name, keyframe] of originalMap) {
      if (!localMap.has(name)) {
        diffs.push({ name, missing: true, different: [] });
      } else {
        const localKeyframe = localMap.get(name)!;
        const frameDiffs = this.compareKeyframeFrames(keyframe, localKeyframe);
        if (frameDiffs.length > 0) {
          diffs.push({ name, missing: false, different: frameDiffs });
        }
      }
    }
    
    return diffs;
  }
  
  /**
   * 2. 동적 분석: 계산된 애니메이션 속성 비교
   */
  async compareComputedProperties(
    originalPage: Page,
    localPage: Page,
    timePoints: number[] = [0, 100, 500, 1000, 2000] // ms
  ): Promise<PropertyDiff[]> {
    const diffs: PropertyDiff[] = [];
    
    for (const timePoint of timePoints) {
      // 고정된 시간으로 애니메이션 진행
      await this.seekAnimation(originalPage, timePoint);
      await this.seekAnimation(localPage, timePoint);
      
      const originalProps = await this.getComputedProperties(originalPage);
      const localProps = await this.getComputedProperties(localPage);
      
      const timeDiffs = this.comparePropertiesAtTime(
        originalProps,
        localProps,
        timePoint
      );
      diffs.push(...timeDiffs);
    }
    
    return diffs;
  }
  
  /**
   * 3. 타임라인 비교: 애니메이션 이벤트 시퀀스 비교
   */
  async compareTimelines(
    originalPage: Page,
    localPage: Page
  ): Promise<{ temporalDiff: number; eventDiffs: EventDiff[] }> {
    // 애니메이션 이벤트 리스너 설정
    await this.setupAnimationEventListeners(originalPage);
    await this.setupAnimationEventListeners(localPage);
    
    // 동일한 트리거 실행 (예: 페이지 로드)
    await originalPage.reload();
    await localPage.reload();
    
    // 고정된 시간 대기
    await this.waitFixedTime(originalPage, 5000);
    await this.waitFixedTime(localPage, 5000);
    
    // 이벤트 타임라인 추출
    const originalEvents = await this.getAnimationEvents(originalPage);
    const localEvents = await this.getAnimationEvents(localPage);
    
    // 시간적 차이 계산
    const temporalDiff = this.calculateTemporalDifference(
      originalEvents,
      localEvents
    );
    
    // 이벤트 시퀀스 차이
    const eventDiffs = this.compareEventSequences(
      originalEvents,
      localEvents
    );
    
    return { temporalDiff, eventDiffs };
  }
  
  /**
   * 애니메이션을 특정 시간으로 이동 (Seek)
   */
  private async seekAnimation(page: Page, timeMs: number): Promise<void> {
    await page.evaluate((time: number) => {
      // 모든 애니메이션을 일시정지하고 특정 시간으로 이동
      document.querySelectorAll('*').forEach(el => {
        const animations = (el as any).getAnimations?.() || [];
        animations.forEach((anim: Animation) => {
          anim.currentTime = time;
        });
      });
    }, timeMs);
  }
  
  /**
   * 고정된 시간 대기 (performance.now() 시드화)
   */
  private async waitFixedTime(page: Page, ms: number): Promise<void> {
    await page.evaluate((duration: number) => {
      return new Promise<void>(resolve => {
        const startTime = performance.now();
        const fixedNow = () => {
          // 시드화된 performance.now() 사용
          const elapsed = (window as any).__fixedPerformanceNow?.() || 
                         (performance.now() - startTime);
          if (elapsed >= duration) {
            resolve();
          } else {
            requestAnimationFrame(fixedNow);
          }
        };
        requestAnimationFrame(fixedNow);
      });
    }, ms);
  }
}
```

---

### 2. GSAP/Framer Motion JavaScript 애니메이션 검증

#### 검증 방법

```typescript
interface JSAnimationVerification {
  // 라이브러리 감지
  libraries: {
    original: AnimationLibrary[];
    local: AnimationLibrary[];
    missing: string[];
  };
  
  // GSAP 애니메이션 상태 비교
  gsapAnimations: {
    original: GSAPAnimationState[];
    local: GSAPAnimationState[];
    diff: GSAPAnimationDiff[];
  };
  
  // Framer Motion variants 비교
  framerMotionVariants: {
    original: FramerMotionVariant[];
    local: FramerMotionVariant[];
    diff: VariantDiff[];
  };
  
  // 타임라인 비교
  timeline: {
    original: GSAPTimelineEvent[];
    local: GSAPTimelineEvent[];
    temporalDiff: number;
  };
}

interface GSAPAnimationState {
  target: string;
  properties: Record<string, number | string>;
  progress: number; // 0-1
  isActive: boolean;
  duration: number;
  ease: string;
}

interface GSAPTimelineEvent {
  type: 'start' | 'update' | 'complete';
  target: string;
  timestamp: number;
  progress: number;
}
```

#### 구현 코드

```typescript
/**
 * GSAP/Framer Motion 애니메이션 검증
 */
class JSAnimationVerifier {
  /**
   * GSAP 애니메이션 상태 추출
   */
  async extractGSAPAnimations(page: Page): Promise<GSAPAnimationState[]> {
    return await page.evaluate(() => {
      const states: GSAPAnimationState[] = [];
      
      // GSAP 글로벌 객체에서 활성 애니메이션 추출
      if ((window as any).gsap) {
        const gsap = (window as any).gsap;
        const activeAnimations = gsap.globalTimeline?.getChildren?.() || [];
        
        activeAnimations.forEach((anim: any) => {
          if (anim.targets && anim.targets.length > 0) {
            const target = anim.targets[0];
            const progress = anim.progress?.() || 0;
            const vars = anim.vars || {};
            
            states.push({
              target: target.tagName || target.toString(),
              properties: vars,
              progress,
              isActive: anim.isActive?.() || false,
              duration: anim.duration() || 0,
              ease: vars.ease || 'power1.out',
            });
          }
        });
      }
      
      return states;
    });
  }
  
  /**
   * Framer Motion variants 추출
   */
  async extractFramerMotionVariants(page: Page): Promise<FramerMotionVariant[]> {
    return await page.evaluate(() => {
      const variants: FramerMotionVariant[] = [];
      
      // Framer Motion 컴포넌트 찾기
      const framerElements = document.querySelectorAll('[data-framer-appear-id]');
      
      framerElements.forEach(el => {
        const component = (el as any).__framerComponent;
        if (component && component.variants) {
          variants.push({
            name: component.name || 'unknown',
            variants: component.variants,
            transition: component.transition,
          });
        }
      });
      
      return variants;
    });
  }
  
  /**
   * GSAP 타임라인 이벤트 추출
   */
  async extractGSAPTimeline(
    page: Page,
    duration: number = 5000
  ): Promise<GSAPTimelineEvent[]> {
    return await page.evaluate((dur: number) => {
      return new Promise<GSAPTimelineEvent[]>((resolve) => {
        const events: GSAPTimelineEvent[] = [];
        const startTime = performance.now();
        
        if (!(window as any).gsap) {
          resolve([]);
          return;
        }
        
        const gsap = (window as any).gsap;
        const timeline = gsap.globalTimeline;
        
        if (!timeline) {
          resolve([]);
          return;
        }
        
        // 타임라인 이벤트 리스너
        const checkTimeline = () => {
          const elapsed = performance.now() - startTime;
          
          if (elapsed < dur) {
            const progress = timeline.progress();
            const children = timeline.getChildren() || [];
            
            children.forEach((anim: any, index: number) => {
              if (anim.isActive?.()) {
                events.push({
                  type: 'update',
                  target: anim.targets?.[0]?.tagName || `anim-${index}`,
                  timestamp: elapsed,
                  progress: anim.progress(),
                });
              }
            });
            
            requestAnimationFrame(checkTimeline);
          } else {
            resolve(events);
          }
        };
        
        requestAnimationFrame(checkTimeline);
      });
    }, duration);
  }
  
  /**
   * GSAP 애니메이션 비교
   */
  async compareGSAPAnimations(
    originalPage: Page,
    localPage: Page,
    timePoints: number[] = [0, 500, 1000, 2000]
  ): Promise<GSAPAnimationDiff[]> {
    const diffs: GSAPAnimationDiff[] = [];
    
    for (const timePoint of timePoints) {
      // 애니메이션을 특정 시간으로 이동
      await this.seekGSAPAnimation(originalPage, timePoint);
      await this.seekGSAPAnimation(localPage, timePoint);
      
      const originalStates = await this.extractGSAPAnimations(originalPage);
      const localStates = await this.extractGSAPAnimations(localPage);
      
      // 상태 비교
      const stateDiffs = this.compareGSAPStates(originalStates, localStates, timePoint);
      diffs.push(...stateDiffs);
    }
    
    return diffs;
  }
  
  /**
   * GSAP 애니메이션을 특정 시간으로 이동
   */
  private async seekGSAPAnimation(page: Page, timeMs: number): Promise<void> {
    await page.evaluate((time: number) => {
      if ((window as any).gsap) {
        const gsap = (window as any).gsap;
        const timeline = gsap.globalTimeline;
        if (timeline) {
          // 타임라인을 특정 시간으로 이동
          timeline.time(time / 1000); // GSAP은 초 단위
        }
      }
    }, timeMs);
  }
}
```

---

### 3. 스크롤 트리거 애니메이션 검증

#### 검증 방법

```typescript
interface ScrollTriggerVerification {
  // 스크롤 위치별 애니메이션 상태
  scrollPositions: {
    position: number;
    original: ScrollAnimationState;
    local: ScrollAnimationState;
    diff: ScrollAnimationDiff;
  }[];
  
  // Intersection Observer 설정 비교
  intersectionObservers: {
    original: IntersectionObserverConfig[];
    local: IntersectionObserverConfig[];
    diff: ObserverDiff[];
  };
  
  // 스크롤 속도별 애니메이션 비교
  scrollVelocity: {
    original: VelocityAnimationState[];
    local: VelocityAnimationState[];
    diff: VelocityDiff[];
  };
}

interface ScrollAnimationState {
  elements: Array<{
    selector: string;
    transform: string;
    opacity: number;
    visibility: string;
    inViewport: boolean;
  }>;
  scrollProgress: number; // 0-1
}

interface IntersectionObserverConfig {
  root: string | null;
  rootMargin: string;
  threshold: number[];
  callback: string; // 함수 이름 또는 코드
}
```

#### 구현 코드

```typescript
/**
 * 스크롤 트리거 애니메이션 검증
 */
class ScrollTriggerVerifier {
  /**
   * 스크롤 위치별 애니메이션 상태 비교
   */
  async compareScrollAnimations(
    originalPage: Page,
    localPage: Page,
    positions: number[] = [0, 500, 1000, 1500, 2000, 3000]
  ): Promise<ScrollTriggerVerification> {
    const scrollPositions: ScrollTriggerVerification['scrollPositions'] = [];
    
    for (const position of positions) {
      // 원본 페이지 스크롤
      await originalPage.evaluate((pos: number) => {
        window.scrollTo({ top: pos, behavior: 'instant' });
      }, position);
      await this.waitForScrollAnimation(originalPage, 500);
      
      // 로컬 페이지 스크롤
      await localPage.evaluate((pos: number) => {
        window.scrollTo({ top: pos, behavior: 'instant' });
      }, position);
      await this.waitForScrollAnimation(localPage, 500);
      
      // 애니메이션 상태 추출
      const originalState = await this.extractScrollAnimationState(originalPage);
      const localState = await this.extractScrollAnimationState(localPage);
      
      // 차이 계산
      const diff = this.compareScrollStates(originalState, localState);
      
      scrollPositions.push({
        position,
        original: originalState,
        local: localState,
        diff,
      });
    }
    
    return { scrollPositions, intersectionObservers: [], scrollVelocity: [] };
  }
  
  /**
   * 스크롤 애니메이션 상태 추출
   */
  private async extractScrollAnimationState(
    page: Page
  ): Promise<ScrollAnimationState> {
    return await page.evaluate(() => {
      const elements: ScrollAnimationState['elements'] = [];
      const scrollProgress = window.scrollY / 
        (document.documentElement.scrollHeight - window.innerHeight);
      
      // 애니메이션 가능한 요소 찾기
      document.querySelectorAll('*').forEach(el => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const inViewport = rect.top < window.innerHeight && 
                          rect.bottom > 0;
        
        // transform, opacity, visibility가 있는 요소
        if (style.transform !== 'none' || 
            parseFloat(style.opacity) < 1 ||
            style.visibility !== 'visible') {
          elements.push({
            selector: el.tagName + (el.id ? `#${el.id}` : '') + 
                     (el.className ? `.${el.className.split(' ')[0]}` : ''),
            transform: style.transform,
            opacity: parseFloat(style.opacity),
            visibility: style.visibility,
            inViewport,
          });
        }
      });
      
      return { elements, scrollProgress };
    });
  }
  
  /**
   * 스크롤 애니메이션 완료 대기
   */
  private async waitForScrollAnimation(
    page: Page,
    maxWait: number = 1000
  ): Promise<void> {
    await page.evaluate((max: number) => {
      return new Promise<void>((resolve) => {
        let lastScrollY = window.scrollY;
        let stableCount = 0;
        const startTime = performance.now();
        
        const checkStable = () => {
          const elapsed = performance.now() - startTime;
          
          if (elapsed > max) {
            resolve();
            return;
          }
          
          if (window.scrollY === lastScrollY) {
            stableCount++;
            if (stableCount > 5) {
              // 5프레임 연속 안정적이면 완료
              resolve();
              return;
            }
          } else {
            stableCount = 0;
            lastScrollY = window.scrollY;
          }
          
          requestAnimationFrame(checkStable);
        };
        
        requestAnimationFrame(checkStable);
      });
    }, maxWait);
  }
}
```

---

### 4. 초기 로딩 애니메이션 검증

#### 검증 방법

```typescript
interface LoadingAnimationVerification {
  // 로딩 애니메이션 타입 비교
  type: {
    original: LoadingAnimationType;
    local: LoadingAnimationType;
    match: boolean;
  };
  
  // 로딩 시간 비교
  duration: {
    original: number; // ms
    local: number; // ms
    diff: number; // ms
    diffPercent: number; // %
  };
  
  // 프레임별 스크린샷 비교
  frames: Array<{
    time: number; // ms
    original: Buffer;
    local: Buffer;
    diff: number; // 픽셀 차이 %
  }>;
  
  // 로딩 완료 시점 비교
  completion: {
    original: number; // ms
    local: number; // ms
    diff: number; // ms
  };
}

type LoadingAnimationType = 
  | 'spinner'
  | 'skeleton'
  | 'fade-in'
  | 'slide-in'
  | 'progress-bar'
  | 'none';
```

#### 구현 코드

```typescript
/**
 * 초기 로딩 애니메이션 검증
 */
class LoadingAnimationVerifier {
  /**
   * 로딩 애니메이션 완전 검증
   */
  async verifyLoadingAnimation(
    originalPage: Page,
    localPage: Page
  ): Promise<LoadingAnimationVerification> {
    // 1. 로딩 애니메이션 타입 감지
    const originalType = await this.detectLoadingType(originalPage);
    const localType = await this.detectLoadingType(localPage);
    
    // 2. 로딩 시간 측정
    const originalDuration = await this.measureLoadingDuration(originalPage);
    const localDuration = await this.measureLoadingDuration(localPage);
    
    // 3. 프레임별 스크린샷 비교
    const frames = await this.compareLoadingFrames(
      originalPage,
      localPage,
      originalDuration
    );
    
    // 4. 로딩 완료 시점 비교
    const originalCompletion = await this.detectCompletionTime(originalPage);
    const localCompletion = await this.detectCompletionTime(localPage);
    
    return {
      type: {
        original: originalType,
        local: localType,
        match: originalType === localType,
      },
      duration: {
        original: originalDuration,
        local: localDuration,
        diff: Math.abs(originalDuration - localDuration),
        diffPercent: (Math.abs(originalDuration - localDuration) / 
                     originalDuration) * 100,
      },
      frames,
      completion: {
        original: originalCompletion,
        local: localCompletion,
        diff: Math.abs(originalCompletion - localCompletion),
      },
    };
  }
  
  /**
   * 로딩 애니메이션 타입 감지
   */
  private async detectLoadingType(
    page: Page
  ): Promise<LoadingAnimationType> {
    return await page.evaluate(() => {
      // Spinner 감지
      const spinners = document.querySelectorAll(
        '[class*="spinner"], [class*="loading"], [class*="loader"], ' +
        '[data-loading="true"], .spinner, .loading, .loader'
      );
      if (spinners.length > 0) return 'spinner';
      
      // Skeleton 감지
      const skeletons = document.querySelectorAll(
        '[class*="skeleton"], [class*="shimmer"], .skeleton, .shimmer'
      );
      if (skeletons.length > 0) return 'skeleton';
      
      // Progress bar 감지
      const progressBars = document.querySelectorAll(
        '[class*="progress"], [role="progressbar"], .progress-bar'
      );
      if (progressBars.length > 0) return 'progress-bar';
      
      // Fade-in 감지 (초기 opacity: 0 요소)
      const fadeIns = Array.from(document.querySelectorAll('*')).filter(el => {
        const style = getComputedStyle(el);
        return parseFloat(style.opacity) === 0 && 
               style.animationName !== 'none';
      });
      if (fadeIns.length > 0) return 'fade-in';
      
      // Slide-in 감지 (초기 transform: translate 요소)
      const slideIns = Array.from(document.querySelectorAll('*')).filter(el => {
        const style = getComputedStyle(el);
        return style.transform.includes('translate') &&
               style.animationName !== 'none';
      });
      if (slideIns.length > 0) return 'slide-in';
      
      return 'none';
    });
  }
  
  /**
   * 로딩 시간 측정
   */
  private async measureLoadingDuration(page: Page): Promise<number> {
    return await page.evaluate(() => {
      return new Promise<number>((resolve) => {
        const startTime = performance.now();
        let lastChangeTime = startTime;
        let stableCount = 0;
        
        const checkLoading = () => {
          const currentTime = performance.now();
          
          // DOM 변화 감지
          const currentHTML = document.documentElement.innerHTML.length;
          const currentAnimations = document.querySelectorAll('*').length;
          
          if (currentHTML !== (window as any).__lastHTML ||
              currentAnimations !== (window as any).__lastAnimations) {
            lastChangeTime = currentTime;
            stableCount = 0;
            (window as any).__lastHTML = currentHTML;
            (window as any).__lastAnimations = currentAnimations;
          } else {
            stableCount++;
          }
          
          // 2초간 변화 없으면 로딩 완료
          if (currentTime - lastChangeTime > 2000 && stableCount > 60) {
            resolve(currentTime - startTime);
            return;
          }
          
          // 최대 10초 대기
          if (currentTime - startTime > 10000) {
            resolve(currentTime - startTime);
            return;
          }
          
          requestAnimationFrame(checkLoading);
        };
        
        requestAnimationFrame(checkLoading);
      });
    });
  }
  
  /**
   * 프레임별 스크린샷 비교
   */
  private async compareLoadingFrames(
    originalPage: Page,
    localPage: Page,
    duration: number
  ): Promise<LoadingAnimationVerification['frames']> {
    const frames: LoadingAnimationVerification['frames'] = [];
    const frameInterval = 100; // 100ms 간격
    
    // 페이지 리로드하여 로딩 애니메이션 시작
    await originalPage.reload({ waitUntil: 'domcontentloaded' });
    await localPage.reload({ waitUntil: 'domcontentloaded' });
    
    for (let time = 0; time <= duration; time += frameInterval) {
      await this.waitFixedTime(originalPage, frameInterval);
      await this.waitFixedTime(localPage, frameInterval);
      
      const originalScreenshot = await originalPage.screenshot({ 
        fullPage: false 
      });
      const localScreenshot = await localPage.screenshot({ 
        fullPage: false 
      });
      
      const diff = await this.compareImages(
        originalScreenshot,
        localScreenshot
      );
      
      frames.push({
        time,
        original: originalScreenshot,
        local: localScreenshot,
        diff: diff.percentage,
      });
    }
    
    return frames;
  }
}
```

---

### 5. 호버/인터랙션 애니메이션 검증

#### 검증 방법

```typescript
interface InteractionAnimationVerification {
  // 호버 애니메이션 비교
  hover: {
    elements: Array<{
      selector: string;
      original: HoverState;
      local: HoverState;
      diff: HoverDiff;
    }>;
  };
  
  // 클릭 애니메이션 비교
  click: {
    elements: Array<{
      selector: string;
      original: ClickState;
      local: ClickState;
      diff: ClickDiff;
    }>;
  };
  
  // 포커스 애니메이션 비교
  focus: {
    elements: Array<{
      selector: string;
      original: FocusState;
      local: FocusState;
      diff: FocusDiff;
    }>;
  };
}

interface HoverState {
  before: ComputedStyle;
  during: ComputedStyle;
  after: ComputedStyle;
  transitionDuration: number; // ms
  transitionTimingFunction: string;
}

interface ComputedStyle {
  transform: string;
  opacity: number;
  backgroundColor: string;
  scale: number;
  translateX: number;
  translateY: number;
}
```

#### 구현 코드

```typescript
/**
 * 호버/인터랙션 애니메이션 검증
 */
class InteractionAnimationVerifier {
  /**
   * 호버 애니메이션 검증
   */
  async verifyHoverAnimations(
    originalPage: Page,
    localPage: Page
  ): Promise<InteractionAnimationVerification['hover']> {
    // 호버 가능한 요소 찾기
    const hoverableElements = await this.findHoverableElements(originalPage);
    
    const elements: InteractionAnimationVerification['hover']['elements'] = [];
    
    for (const selector of hoverableElements) {
      // 원본 페이지 호버 상태 추출
      const originalState = await this.extractHoverState(
        originalPage,
        selector
      );
      
      // 로컬 페이지 호버 상태 추출
      const localState = await this.extractHoverState(
        localPage,
        selector
      );
      
      // 차이 계산
      const diff = this.compareHoverStates(originalState, localState);
      
      elements.push({
        selector,
        original: originalState,
        local: localState,
        diff,
      });
    }
    
    return { elements };
  }
  
  /**
   * 호버 가능한 요소 찾기
   */
  private async findHoverableElements(page: Page): Promise<string[]> {
    return await page.evaluate(() => {
      const hoverables: string[] = [];
      
      document.querySelectorAll('*').forEach(el => {
        const style = getComputedStyle(el);
        const hoverStyle = getComputedStyle(el, ':hover');
        
        // 호버 시 변화가 있는 요소
        const hasHoverChange =
          style.transform !== hoverStyle.transform ||
          style.opacity !== hoverStyle.opacity ||
          style.backgroundColor !== hoverStyle.backgroundColor ||
          style.scale !== hoverStyle.scale;
        
        if (hasHoverChange && style.transitionProperty !== 'none') {
          const selector = el.tagName.toLowerCase() +
            (el.id ? `#${el.id}` : '') +
            (el.className ? `.${el.className.split(' ')[0]}` : '');
          hoverables.push(selector);
        }
      });
      
      return hoverables.slice(0, 10); // 최대 10개
    });
  }
  
  /**
   * 호버 상태 추출
   */
  private async extractHoverState(
    page: Page,
    selector: string
  ): Promise<HoverState> {
    return await page.evaluate((sel: string) => {
      const el = document.querySelector(sel);
      if (!el) {
        throw new Error(`Element not found: ${sel}`);
      }
      
      // 호버 전 상태
      const beforeStyle = getComputedStyle(el);
      const before = this.extractComputedStyle(beforeStyle);
      
      // 호버 시뮬레이션 (마우스 이벤트)
      const hoverEvent = new MouseEvent('mouseenter', {
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(hoverEvent);
      
      // 호버 중 상태 (트랜지션 완료 대기)
      await new Promise(resolve => setTimeout(resolve, 100));
      const duringStyle = getComputedStyle(el);
      const during = this.extractComputedStyle(duringStyle);
      
      // 호버 해제
      const leaveEvent = new MouseEvent('mouseleave', {
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(leaveEvent);
      
      // 호버 후 상태
      await new Promise(resolve => setTimeout(resolve, 100));
      const afterStyle = getComputedStyle(el);
      const after = this.extractComputedStyle(afterStyle);
      
      // 트랜지션 속성 추출
      const transitionDuration = parseFloat(
        beforeStyle.transitionDuration || '0'
      ) * 1000; // ms 변환
      const transitionTimingFunction = beforeStyle.transitionTimingFunction;
      
      return {
        before,
        during,
        after,
        transitionDuration,
        transitionTimingFunction,
      };
    }, selector);
  }
  
  /**
   * 계산된 스타일 추출
   */
  private extractComputedStyle(style: CSSStyleDeclaration): ComputedStyle {
    // transform 파싱
    const transform = style.transform || 'none';
    const scaleMatch = transform.match(/scale\(([^)]+)\)/);
    const translateMatch = transform.match(/translate\(([^)]+)\)/);
    const translateXMatch = transform.match(/translateX\(([^)]+)\)/);
    const translateYMatch = transform.match(/translateY\(([^)]+)\)/);
    
    return {
      transform,
      opacity: parseFloat(style.opacity || '1'),
      backgroundColor: style.backgroundColor || 'transparent',
      scale: scaleMatch ? parseFloat(scaleMatch[1]) : 1,
      translateX: translateXMatch ? parseFloat(translateXMatch[1]) : 0,
      translateY: translateYMatch ? parseFloat(translateYMatch[1]) : 0,
    };
  }
}
```

---

## 🛠️ 통합 검증 도구 구현

### 결정론적 환경 설정

```typescript
/**
 * 결정론적 환경 설정
 */
class DeterministicEnvironment {
  /**
   * 브라우저 컨텍스트를 결정론적으로 설정
   */
  static async createDeterministicContext(
    browser: Browser
  ): Promise<BrowserContext> {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      // GPU 가속 고정
      ignoreHTTPSErrors: true,
    });
    
    // 시드화된 랜덤 함수 주입
    await context.addInitScript(() => {
      // Math.random() 고정
      const seed = 12345;
      let randomValue = seed;
      Math.random = () => {
        randomValue = (randomValue * 9301 + 49297) % 233280;
        return randomValue / 233280;
      };
      
      // Date.now() 고정 (테스트 시작 시간 기준)
      const startTime = Date.now();
      Date.now = () => startTime + performance.now();
      
      // performance.now() 시드화
      const perfStart = performance.now();
      const originalNow = performance.now;
      (window as any).__fixedPerformanceNow = () => {
        return originalNow.call(performance) - perfStart;
      };
    });
    
    // 네트워크 스로틀링 설정
    await context.route('**/*', async route => {
      // 동일한 지연 시간 적용
      await new Promise(resolve => setTimeout(resolve, 10));
      await route.continue();
    });
    
    return context;
  }
}
```

---

## 📊 검증 리포트 생성

```typescript
/**
 * 종합 검증 리포트 생성
 */
interface ComprehensiveVerificationReport {
  timestamp: string;
  originalUrl: string;
  localUrl: string;
  
  // 각 애니메이션 타입별 검증 결과
  cssAnimations: CSSAnimationVerification;
  jsAnimations: JSAnimationVerification;
  scrollTriggers: ScrollTriggerVerification;
  loadingAnimations: LoadingAnimationVerification;
  interactions: InteractionAnimationVerification;
  
  // 전체 점수
  overallScore: {
    css: number; // 0-100
    js: number;
    scroll: number;
    loading: number;
    interaction: number;
    total: number;
  };
  
  // 차이점 요약
  differences: {
    critical: string[]; // 치명적 차이
    major: string[]; // 주요 차이
    minor: string[]; // 사소한 차이
  };
  
  // 권장 사항
  recommendations: string[];
}

class VerificationReportGenerator {
  /**
   * 종합 리포트 생성
   */
  async generateReport(
    cssVerification: CSSAnimationVerification,
    jsVerification: JSAnimationVerification,
    scrollVerification: ScrollTriggerVerification,
    loadingVerification: LoadingAnimationVerification,
    interactionVerification: InteractionAnimationVerification
  ): Promise<ComprehensiveVerificationReport> {
    // 점수 계산
    const cssScore = this.calculateCSSScore(cssVerification);
    const jsScore = this.calculateJSScore(jsVerification);
    const scrollScore = this.calculateScrollScore(scrollVerification);
    const loadingScore = this.calculateLoadingScore(loadingVerification);
    const interactionScore = this.calculateInteractionScore(interactionVerification);
    
    const totalScore = (
      cssScore * 0.25 +
      jsScore * 0.25 +
      scrollScore * 0.20 +
      loadingScore * 0.15 +
      interactionScore * 0.15
    );
    
    // 차이점 분석
    const differences = this.analyzeDifferences(
      cssVerification,
      jsVerification,
      scrollVerification,
      loadingVerification,
      interactionVerification
    );
    
    // 권장 사항 생성
    const recommendations = this.generateRecommendations(differences);
    
    return {
      timestamp: new Date().toISOString(),
      originalUrl: '',
      localUrl: '',
      cssAnimations: cssVerification,
      jsAnimations: jsVerification,
      scrollTriggers: scrollVerification,
      loadingAnimations: loadingVerification,
      interactions: interactionVerification,
      overallScore: {
        css: cssScore,
        js: jsScore,
        scroll: scrollScore,
        loading: loadingScore,
        interaction: interactionScore,
        total: Math.round(totalScore),
      },
      differences,
      recommendations,
    };
  }
}
```

---

## 🎯 실행 전략

### 1. 단계별 검증 실행

```typescript
/**
 * 통합 검증 실행
 */
async function runComprehensiveVerification(
  originalUrl: string,
  localUrl: string
): Promise<ComprehensiveVerificationReport> {
  const browser = await chromium.launch({ headless: false });
  
  try {
    // 결정론적 환경 설정
    const context = await DeterministicEnvironment.createDeterministicContext(
      browser
    );
    
    const originalPage = await context.newPage();
    const localPage = await context.newPage();
    
    // 1. CSS 애니메이션 검증
    const cssVerifier = new CSSAnimationVerifier();
    const cssVerification = await cssVerifier.verify(
      originalPage,
      localPage
    );
    
    // 2. JavaScript 애니메이션 검증
    const jsVerifier = new JSAnimationVerifier();
    const jsVerification = await jsVerifier.verify(
      originalPage,
      localPage
    );
    
    // 3. 스크롤 트리거 검증
    const scrollVerifier = new ScrollTriggerVerifier();
    const scrollVerification = await scrollVerifier.verify(
      originalPage,
      localPage
    );
    
    // 4. 로딩 애니메이션 검증
    const loadingVerifier = new LoadingAnimationVerifier();
    const loadingVerification = await loadingVerifier.verify(
      originalPage,
      localPage
    );
    
    // 5. 인터랙션 애니메이션 검증
    const interactionVerifier = new InteractionAnimationVerifier();
    const interactionVerification = await interactionVerifier.verify(
      originalPage,
      localPage
    );
    
    // 리포트 생성
    const reportGenerator = new VerificationReportGenerator();
    const report = await reportGenerator.generateReport(
      cssVerification,
      jsVerification,
      scrollVerification,
      loadingVerification,
      interactionVerification
    );
    
    return report;
  } finally {
    await browser.close();
  }
}
```

---

## ✅ 검증 완료 기준

### 각 애니메이션 타입별 허용 오차

1. **CSS 애니메이션**: keyframes 일치율 100%, 속성 차이 < 1%
2. **JavaScript 애니메이션**: 라이브러리 일치, 타임라인 차이 < 50ms
3. **스크롤 트리거**: 스크롤 위치별 픽셀 차이 < 2%
4. **로딩 애니메이션**: 타입 일치, 완료 시간 차이 < 200ms
5. **인터랙션**: 호버/클릭 상태 차이 < 3%

### 전체 점수 기준

- **100점**: 완벽 일치
- **95-99점**: 미세한 차이 (허용 가능)
- **90-94점**: 사소한 차이 (검토 필요)
- **90점 미만**: 주요 차이 (수정 필요)

---

## 📝 결론

다른 AI들의 의견을 종합하여 **"결정론적 다층 검증"** 전략을 제시했습니다:

1. **환경 고정**: 시드화된 랜덤, 고정 시간, 동일 브라우저 설정
2. **다층 검증**: 정적 분석 + 동적 분석 + 시각적 비교 + 성능 메트릭
3. **타임라인 비교**: 프레임별 애니메이션 상태 추적 및 비교
4. **자동화 도구**: Playwright 기반 통합 검증 도구

이 전략을 통해 원본 사이트와 로컬 사이트의 애니메이션을 **100%에 가깝게 검증**할 수 있습니다.
