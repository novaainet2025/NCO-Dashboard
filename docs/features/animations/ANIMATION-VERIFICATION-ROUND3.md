# 웹사이트 애니메이션 100% 검증 방법론 - Round 3

## 🎯 핵심 철학: "100% 검증"의 실용적 재정의

### 문제 정의
이전 라운드들의 접근은 기술적으로 정확하지만, **"100% 검증"의 정의가 모호**합니다. 완벽한 픽셀 단위 동일성은:
- 브라우저 렌더링 차이로 인해 불가능
- GPU 가속/안티앨리어싱 차이로 인해 불가능
- 폰트 렌더링 차이로 인해 불가능

### 실용적 정의: "기능적 동등성(Functional Equivalence)"

**"100% 검증" = 사용자가 인지할 수 없는 수준의 차이 + 모든 기능적 동작 일치**

```typescript
interface VerificationTolerance {
  // 시각적 허용 오차
  pixelDiff: {
    threshold: number;        // 픽셀 차이 임계값 (기본: 0.5%)
    ignoreRegions: string[];  // 무시할 영역 (예: 동적 콘텐츠)
    colorTolerance: number;   // 색상 차이 허용 범위 (0-255)
  };
  
  // 시간적 허용 오차
  timing: {
    duration: number;         // 애니메이션 지속시간 차이 (기본: ±50ms)
    delay: number;            // 지연시간 차이 (기본: ±10ms)
    fps: number;              // FPS 차이 허용 (기본: ±2fps)
  };
  
  // 기능적 허용 오차
  functional: {
    triggerAccuracy: number;  // 트리거 정확도 (기본: 100%)
    stateConsistency: number; // 상태 일관성 (기본: 100%)
    interactionResponse: number; // 상호작용 응답 (기본: 100%)
  };
}

const DEFAULT_TOLERANCE: VerificationTolerance = {
  pixelDiff: {
    threshold: 0.5,           // 0.5% 픽셀 차이 허용
    ignoreRegions: ['ad-banner', 'dynamic-content'],
    colorTolerance: 2          // RGB ±2 허용
  },
  timing: {
    duration: 50,             // ±50ms
    delay: 10,                // ±10ms
    fps: 2                    // ±2fps
  },
  functional: {
    triggerAccuracy: 100,     // 100% 정확도 필수
    stateConsistency: 100,    // 100% 일관성 필수
    interactionResponse: 100  // 100% 응답 필수
  }
};
```

---

## 🔬 1. CSS 애니메이션/트랜지션 검증 (보완)

### 기존 접근의 한계
- 단순 keyframes 추출만으로는 **계산된 스타일 변화**를 검증할 수 없음
- **트랜지션 중간 상태** 검증 부재
- **하드웨어 가속 차이** 미고려

### 개선된 검증 전략

#### 1.1 Keyframes + Computed Style Timeline 검증

```typescript
interface CSSAnimationVerification {
  // 정적 분석: Keyframes 추출 및 비교
  extractKeyframes(page: Page): Promise<KeyframeRule[]>;
  
  // 동적 분석: 애니메이션 타임라인 캡처
  captureAnimationTimeline(
    page: Page,
    selector: string,
    duration: number
  ): Promise<AnimationTimeline>;
  
  // 계산된 스타일 변화 추적
  trackComputedStyles(
    page: Page,
    selector: string,
    properties: string[],
    interval: number
  ): Promise<ComputedStyleSnapshot[]>;
}

interface AnimationTimeline {
  keyframes: Array<{
    time: number;              // 애니메이션 진행 시간 (ms)
    offset: number;            // 0-1 진행률
    computedStyles: Record<string, string>; // 계산된 스타일
    transform: string;         // transform 값
    opacity: number;           // opacity 값
  }>;
}

async function verifyCSSAnimation(
  originalPage: Page,
  localPage: Page,
  selector: string,
  tolerance: VerificationTolerance
): Promise<VerificationResult> {
  // 1. Keyframes 추출 및 비교
  const [origKeyframes, localKeyframes] = await Promise.all([
    extractKeyframes(originalPage),
    extractKeyframes(localPage)
  ]);
  
  const keyframeMatch = compareKeyframes(origKeyframes, localKeyframes);
  if (!keyframeMatch.isMatch) {
    return { success: false, reason: 'Keyframes mismatch', details: keyframeMatch };
  }
  
  // 2. 애니메이션 타임라인 캡처 (50ms 간격)
  const [origTimeline, localTimeline] = await Promise.all([
    captureAnimationTimeline(originalPage, selector, 1000),
    captureAnimationTimeline(localPage, selector, 1000)
  ]);
  
  // 3. 타임라인 비교 (허용 오차 내)
  const timelineMatch = compareTimelines(
    origTimeline,
    localTimeline,
    tolerance.timing
  );
  
  // 4. 계산된 스타일 변화 추적
  const [origStyles, localStyles] = await Promise.all([
    trackComputedStyles(originalPage, selector, ['transform', 'opacity'], 50),
    trackComputedStyles(localPage, selector, ['transform', 'opacity'], 50)
  ]);
  
  const styleMatch = compareStyleSnapshots(
    origStyles,
    localStyles,
    tolerance.pixelDiff
  );
  
  return {
    success: timelineMatch.isMatch && styleMatch.isMatch,
    keyframeMatch,
    timelineMatch,
    styleMatch,
    tolerance
  };
}
```

#### 1.2 트랜지션 중간 상태 검증

```typescript
async function verifyTransition(
  page: Page,
  selector: string,
  trigger: 'hover' | 'click' | 'focus'
): Promise<TransitionVerification> {
  // 초기 상태 캡처
  const initialState = await captureComputedStyle(page, selector);
  
  // 트리거 실행
  await triggerInteraction(page, selector, trigger);
  
  // 트랜지션 중간 상태 캡처 (10ms 간격)
  const transitionStates: ComputedStyleSnapshot[] = [];
  const startTime = Date.now();
  
  while (Date.now() - startTime < 1000) {
    const state = await captureComputedStyle(page, selector);
    transitionStates.push({
      ...state,
      timestamp: Date.now() - startTime
    });
    await page.waitForTimeout(10);
  }
  
  // 최종 상태 캡처
  const finalState = await captureComputedStyle(page, selector);
  
  return {
    initialState,
    transitionStates,
    finalState,
    duration: Date.now() - startTime
  };
}
```

---

## 🎬 2. GSAP/Framer Motion 검증 (보완)

### 기존 접근의 한계
- 라이브러리 존재 여부만 확인 → **실제 애니메이션 동작** 검증 부재
- **GSAP Timeline** 검증 부재
- **Framer Motion variants** 검증 부재

### 개선된 검증 전략

#### 2.1 GSAP Timeline 검증

```typescript
interface GSAPVerification {
  // GSAP 인스턴스 추출
  extractGSAPAnimations(page: Page): Promise<GSAPAnimation[]>;
  
  // Timeline 이벤트 캡처
  captureTimelineEvents(page: Page): Promise<TimelineEvent[]>;
  
  // 애니메이션 상태 비교
  compareAnimationStates(
    original: GSAPAnimation[],
    local: GSAPAnimation[]
  ): Promise<ComparisonResult>;
}

interface GSAPAnimation {
  target: string;              // 대상 요소
  duration: number;            // 지속시간
  delay: number;               // 지연시간
  ease: string;                // 이징 함수
  properties: Record<string, any>; // 애니메이션 속성
  timeline: {
    start: number;             // 시작 시간
    end: number;              // 종료 시간
  };
}

async function verifyGSAPAnimations(
  originalPage: Page,
  localPage: Page
): Promise<GSAPVerificationResult> {
  // GSAP 인스턴스 주입 및 추출
  await injectGSAPTracker(originalPage);
  await injectGSAPTracker(localPage);
  
  // 페이지 로드 및 애니메이션 실행 대기
  await Promise.all([
    originalPage.waitForTimeout(3000),
    localPage.waitForTimeout(3000)
  ]);
  
  // GSAP 애니메이션 추출
  const [origAnimations, localAnimations] = await Promise.all([
    extractGSAPAnimations(originalPage),
    extractGSAPAnimations(localPage)
  ]);
  
  // Timeline 이벤트 캡처
  const [origTimeline, localTimeline] = await Promise.all([
    captureTimelineEvents(originalPage),
    captureTimelineEvents(localPage)
  ]);
  
  // 비교 검증
  const animationMatch = compareGSAPAnimations(
    origAnimations,
    localAnimations,
    tolerance.timing
  );
  
  const timelineMatch = compareTimelines(
    origTimeline,
    localTimeline,
    tolerance.timing
  );
  
  return {
    success: animationMatch.isMatch && timelineMatch.isMatch,
    animationMatch,
    timelineMatch,
    originalCount: origAnimations.length,
    localCount: localAnimations.length
  };
}

// GSAP 트래커 주입
async function injectGSAPTracker(page: Page) {
  await page.addInitScript(() => {
    (window as any).__gsapAnimations = [];
    
    // GSAP 애니메이션 후킹
    if (window.gsap) {
      const originalTo = window.gsap.to;
      const originalFrom = window.gsap.from;
      const originalFromTo = window.gsap.fromTo;
      
      window.gsap.to = function(...args: any[]) {
        const result = originalTo.apply(this, args);
        (window as any).__gsapAnimations.push({
          type: 'to',
          target: args[0],
          vars: args[1],
          timeline: result.timeline
        });
        return result;
      };
      
      // from, fromTo도 동일하게 후킹
    }
  });
}
```

#### 2.2 Framer Motion Variants 검증

```typescript
interface FramerMotionVerification {
  // Variants 추출
  extractVariants(page: Page): Promise<MotionVariants>;
  
  // 애니메이션 상태 추적
  trackMotionState(page: Page, element: string): Promise<MotionState[]>;
  
  // Variants 비교
  compareVariants(
    original: MotionVariants,
    local: MotionVariants
  ): Promise<VariantsComparison>;
}

interface MotionVariants {
  [key: string]: {
    [variant: string]: {
      [property: string]: string | number;
    };
  };
}

async function verifyFramerMotion(
  originalPage: Page,
  localPage: Page
): Promise<FramerMotionResult> {
  // Framer Motion variants 추출
  const [origVariants, localVariants] = await Promise.all([
    extractVariants(originalPage),
    extractVariants(localPage)
  ]);
  
  // Variants 비교
  const variantsMatch = compareVariants(origVariants, localVariants);
  
  // 애니메이션 상태 추적
  const animatedElements = await findAnimatedElements(originalPage);
  
  const stateComparisons = await Promise.all(
    animatedElements.map(async (selector) => {
      const [origStates, localStates] = await Promise.all([
        trackMotionState(originalPage, selector),
        trackMotionState(localPage, selector)
      ]);
      
      return compareMotionStates(origStates, localStates, tolerance.timing);
    })
  );
  
  return {
    success: variantsMatch.isMatch && stateComparisons.every(c => c.isMatch),
    variantsMatch,
    stateComparisons
  };
}
```

---

## 📜 3. 스크롤 트리거 애니메이션 검증 (보완)

### 기존 접근의 한계
- 단순 스크롤 위치별 스크린샷 비교 → **트리거 정확도** 검증 부재
- **Intersection Observer** 설정 비교 부재
- **Parallax 효과** 검증 부재

### 개선된 검증 전략

#### 3.1 Intersection Observer 검증

```typescript
interface ScrollTriggerVerification {
  // Intersection Observer 설정 추출
  extractIntersectionObservers(page: Page): Promise<ObserverConfig[]>;
  
  // 스크롤 트리거 이벤트 캡처
  captureScrollTriggers(page: Page): Promise<ScrollTriggerEvent[]>;
  
  // 트리거 정확도 검증
  verifyTriggerAccuracy(
    original: ScrollTriggerEvent[],
    local: ScrollTriggerEvent[]
  ): Promise<AccuracyResult>;
}

interface ObserverConfig {
  target: string;
  rootMargin: string;
  threshold: number | number[];
  callback: string; // 콜백 함수 시그니처
}

async function verifyScrollTriggers(
  originalPage: Page,
  localPage: Page,
  scrollPath: number[]
): Promise<ScrollTriggerResult> {
  // Intersection Observer 설정 추출
  const [origObservers, localObservers] = await Promise.all([
    extractIntersectionObservers(originalPage),
    extractIntersectionObservers(localPage)
  ]);
  
  // Observer 설정 비교
  const observerMatch = compareObserverConfigs(origObservers, localObservers);
  
  // 스크롤 이벤트 리스너 주입
  await injectScrollTracker(originalPage);
  await injectScrollTracker(localPage);
  
  // 스크롤 시뮬레이션 및 트리거 이벤트 캡처
  const [origTriggers, localTriggers] = await Promise.all([
    simulateScrollAndCapture(originalPage, scrollPath),
    simulateScrollAndCapture(localPage, scrollPath)
  ]);
  
  // 트리거 정확도 검증
  const accuracy = verifyTriggerAccuracy(origTriggers, localTriggers);
  
  // 각 스크롤 위치에서 요소 상태 비교
  const stateComparisons = await Promise.all(
    scrollPath.map(async (scrollY) => {
      await Promise.all([
        originalPage.evaluate((y) => window.scrollTo(0, y), scrollY),
        localPage.evaluate((y) => window.scrollTo(0, y), scrollY)
      ]);
      
      await Promise.all([
        originalPage.waitForTimeout(100),
        localPage.waitForTimeout(100)
      ]);
      
      const [origState, localState] = await Promise.all([
        captureElementStates(originalPage),
        captureElementStates(localPage)
      ]);
      
      return compareElementStates(origState, localState, tolerance.pixelDiff);
    })
  );
  
  return {
    success: observerMatch.isMatch && 
             accuracy.accuracy >= tolerance.functional.triggerAccuracy &&
             stateComparisons.every(c => c.isMatch),
    observerMatch,
    accuracy,
    stateComparisons
  };
}

// 스크롤 트래커 주입
async function injectScrollTracker(page: Page) {
  await page.addInitScript(() => {
    (window as any).__scrollTriggers = [];
    
    // Intersection Observer 후킹
    const OriginalIntersectionObserver = window.IntersectionObserver;
    window.IntersectionObserver = class extends OriginalIntersectionObserver {
      constructor(callback: any, options?: IntersectionObserverInit) {
        super((entries, observer) => {
          entries.forEach(entry => {
            (window as any).__scrollTriggers.push({
              target: entry.target,
              isIntersecting: entry.isIntersecting,
              intersectionRatio: entry.intersectionRatio,
              timestamp: Date.now()
            });
          });
          callback(entries, observer);
        }, options);
      }
    };
  });
}
```

#### 3.2 Parallax 효과 검증

```typescript
async function verifyParallaxEffect(
  originalPage: Page,
  localPage: Page,
  selector: string
): Promise<ParallaxVerification> {
  const scrollPositions = [0, 250, 500, 750, 1000];
  const parallaxData: Array<{
    scrollY: number;
    original: { transform: string; opacity: number };
    local: { transform: string; opacity: number };
  }> = [];
  
  for (const scrollY of scrollPositions) {
    // 원본 스크롤 및 상태 캡처
    await originalPage.evaluate((y) => window.scrollTo(0, y), scrollY);
    await originalPage.waitForTimeout(100);
    const origState = await originalPage.evaluate((sel) => {
      const el = document.querySelector(sel) as HTMLElement;
      if (!el) return null;
      const style = getComputedStyle(el);
      return {
        transform: style.transform,
        opacity: parseFloat(style.opacity),
        translateY: parseTransform(style.transform).translateY
      };
    }, selector);
    
    // 로컬 스크롤 및 상태 캡처
    await localPage.evaluate((y) => window.scrollTo(0, y), scrollY);
    await localPage.waitForTimeout(100);
    const localState = await localPage.evaluate((sel) => {
      const el = document.querySelector(sel) as HTMLElement;
      if (!el) return null;
      const style = getComputedStyle(el);
      return {
        transform: style.transform,
        opacity: parseFloat(style.opacity),
        translateY: parseTransform(style.transform).translateY
      };
    }, selector);
    
    if (origState && localState) {
      parallaxData.push({
        scrollY,
        original: origState,
        local: localState
      });
    }
  }
  
  // Parallax 비율 계산 및 비교
  const parallaxRatios = parallaxData.map((data, i) => {
    if (i === 0) return null;
    const prev = parallaxData[i - 1];
    const origRatio = (data.original.translateY - prev.original.translateY) / 
                      (data.scrollY - prev.scrollY);
    const localRatio = (data.local.translateY - prev.local.translateY) / 
                       (data.scrollY - prev.scrollY);
    return { original: origRatio, local: localRatio };
  }).filter(Boolean);
  
  // 비율 차이 검증
  const ratioDifferences = parallaxRatios.map(r => 
    Math.abs(r!.original - r!.local) / Math.abs(r!.original) * 100
  );
  
  const maxDifference = Math.max(...ratioDifferences);
  
  return {
    success: maxDifference < 5, // 5% 이내 차이 허용
    parallaxData,
    parallaxRatios,
    maxDifference
  };
}
```

---

## ⚡ 4. 초기 로딩 애니메이션 검증 (보완)

### 기존 접근의 한계
- 로딩 애니메이션 타입만 확인 → **로딩 완료 시점** 검증 부재
- **로딩 순서** 검증 부재
- **로딩 성능** 검증 부재

### 개선된 검증 전략

```typescript
interface LoadingAnimationVerification {
  // 로딩 애니메이션 타입 감지
  detectLoadingType(page: Page): Promise<LoadingType>;
  
  // 로딩 타임라인 캡처
  captureLoadingTimeline(page: Page): Promise<LoadingTimeline>;
  
  // 로딩 완료 시점 검증
  verifyLoadingCompletion(
    original: LoadingTimeline,
    local: LoadingTimeline
  ): Promise<CompletionVerification>;
}

interface LoadingTimeline {
  startTime: number;
  events: Array<{
    timestamp: number;
    type: 'spinner-start' | 'skeleton-start' | 'content-appear' | 'animation-end';
    element?: string;
  }>;
  endTime: number;
  duration: number;
}

async function verifyLoadingAnimation(
  originalPage: Page,
  localPage: Page
): Promise<LoadingVerificationResult> {
  // 로딩 트래커 주입
  await injectLoadingTracker(originalPage);
  await injectLoadingTracker(localPage);
  
  // 페이지 로드 시작
  const [origTimeline, localTimeline] = await Promise.all([
    captureLoadingTimeline(originalPage, ORIGINAL_URL),
    captureLoadingTimeline(localPage, LOCAL_URL)
  ]);
  
  // 로딩 타입 비교
  const [origType, localType] = await Promise.all([
    detectLoadingType(originalPage),
    detectLoadingType(localPage)
  ]);
  
  // 로딩 완료 시점 검증
  const completionMatch = verifyLoadingCompletion(origTimeline, localTimeline);
  
  // 로딩 순서 검증
  const orderMatch = compareLoadingOrder(origTimeline.events, localTimeline.events);
  
  // 로딩 성능 비교
  const performanceDiff = Math.abs(
    origTimeline.duration - localTimeline.duration
  );
  
  return {
    success: origType === localType &&
             completionMatch.isMatch &&
             orderMatch.isMatch &&
             performanceDiff < tolerance.timing.duration,
    typeMatch: origType === localType,
    completionMatch,
    orderMatch,
    performanceDiff
  };
}
```

---

## 🖱️ 5. 호버/인터랙션 애니메이션 검증 (보완)

### 기존 접근의 한계
- 단순 호버 상태 스크린샷 비교 → **트랜지션 중간 상태** 검증 부재
- **터치 이벤트** 검증 부재
- **키보드 인터랙션** 검증 부재

### 개선된 검증 전략

```typescript
interface InteractionVerification {
  // 호버 가능한 요소 감지
  detectHoverableElements(page: Page): Promise<HoverableElement[]>;
  
  // 호버 애니메이션 캡처
  captureHoverAnimation(
    page: Page,
    selector: string
  ): Promise<HoverAnimationTimeline>;
  
  // 인터랙션 응답 시간 측정
  measureInteractionResponse(
    page: Page,
    selector: string,
    interaction: 'hover' | 'click' | 'focus'
  ): Promise<ResponseTime>;
}

interface HoverAnimationTimeline {
  before: ComputedStyleSnapshot;
  transition: ComputedStyleSnapshot[]; // 트랜지션 중간 상태
  after: ComputedStyleSnapshot;
  duration: number;
}

async function verifyHoverAnimation(
  originalPage: Page,
  localPage: Page,
  selector: string
): Promise<HoverVerificationResult> {
  // 호버 전 상태 캡처
  const [origBefore, localBefore] = await Promise.all([
    captureComputedStyle(originalPage, selector),
    captureComputedStyle(localPage, selector)
  ]);
  
  // 호버 애니메이션 캡처 (트랜지션 중간 상태 포함)
  const [origHover, localHover] = await Promise.all([
    captureHoverAnimation(originalPage, selector),
    captureHoverAnimation(localPage, selector)
  ]);
  
  // 호버 후 상태 캡처
  const [origAfter, localAfter] = await Promise.all([
    captureComputedStyle(originalPage, selector),
    captureComputedStyle(localPage, selector)
  ]);
  
  // 트랜지션 중간 상태 비교
  const transitionMatch = compareTransitionStates(
    origHover.transition,
    localHover.transition,
    tolerance.timing
  );
  
  // 최종 상태 비교
  const finalStateMatch = compareComputedStyles(
    origAfter,
    localAfter,
    tolerance.pixelDiff
  );
  
  // 응답 시간 비교
  const responseTimeDiff = Math.abs(
    origHover.duration - localHover.duration
  );
  
  return {
    success: transitionMatch.isMatch &&
             finalStateMatch.isMatch &&
             responseTimeDiff < tolerance.timing.delay,
    transitionMatch,
    finalStateMatch,
    responseTimeDiff
  };
}

// 호버 애니메이션 캡처 (고해상도)
async function captureHoverAnimation(
  page: Page,
  selector: string
): Promise<HoverAnimationTimeline> {
  const before = await captureComputedStyle(page, selector);
  
  // 호버 시작
  await page.hover(selector);
  
  // 트랜지션 중간 상태 캡처 (5ms 간격)
  const transition: ComputedStyleSnapshot[] = [];
  const startTime = Date.now();
  
  while (Date.now() - startTime < 1000) {
    const state = await captureComputedStyle(page, selector);
    transition.push({
      ...state,
      timestamp: Date.now() - startTime
    });
    await page.waitForTimeout(5);
  }
  
  const after = await captureComputedStyle(page, selector);
  
  return {
    before,
    transition,
    after,
    duration: Date.now() - startTime
  };
}
```

---

## 🎯 6. 통합 검증 프레임워크

### 6.1 검증 파이프라인

```typescript
class AnimationVerificationFramework {
  private tolerance: VerificationTolerance;
  private originalPage: Page;
  private localPage: Page;
  
  constructor(
    originalPage: Page,
    localPage: Page,
    tolerance: VerificationTolerance = DEFAULT_TOLERANCE
  ) {
    this.originalPage = originalPage;
    this.localPage = localPage;
    this.tolerance = tolerance;
  }
  
  async verifyAll(): Promise<ComprehensiveVerificationResult> {
    const results = {
      css: await this.verifyCSSAnimations(),
      gsap: await this.verifyGSAPAnimations(),
      framerMotion: await this.verifyFramerMotion(),
      scrollTriggers: await this.verifyScrollTriggers(),
      loading: await this.verifyLoadingAnimation(),
      interactions: await this.verifyInteractions()
    };
    
    const overallSuccess = Object.values(results).every(r => r.success);
    const score = this.calculateScore(results);
    
    return {
      success: overallSuccess,
      score,
      results,
      tolerance: this.tolerance
    };
  }
  
  private calculateScore(results: VerificationResults): number {
    const weights = {
      css: 0.2,
      gsap: 0.15,
      framerMotion: 0.15,
      scrollTriggers: 0.2,
      loading: 0.15,
      interactions: 0.15
    };
    
    let totalScore = 0;
    for (const [key, result] of Object.entries(results)) {
      const weight = weights[key as keyof typeof weights];
      const score = result.success ? 100 : result.score || 0;
      totalScore += score * weight;
    }
    
    return Math.round(totalScore);
  }
}
```

### 6.2 CI/CD 통합

```typescript
// GitHub Actions / GitLab CI 예시
test('Animation Verification in CI', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    // 결정론적 환경 설정
    locale: 'en-US',
    timezoneId: 'UTC'
  });
  
  const [originalPage, localPage] = await Promise.all([
    context.newPage(),
    context.newPage()
  ]);
  
  // 환경 고정
  await fixEnvironment(originalPage);
  await fixEnvironment(localPage);
  
  // 검증 실행
  const framework = new AnimationVerificationFramework(
    originalPage,
    localPage,
    CI_TOLERANCE // CI 환경용 더 엄격한 허용 오차
  );
  
  const result = await framework.verifyAll();
  
  // 결과 리포트 생성
  await generateReport(result, 'test-results/animation-verification.json');
  
  // 실패 시 스크린샷 저장
  if (!result.success) {
    await saveFailureScreenshots(originalPage, localPage, result);
  }
  
  expect(result.success).toBe(true);
  expect(result.score).toBeGreaterThan(95); // 최소 95점
});
```

---

## 📊 7. 성능 및 접근성 검증

### 7.1 성능 회귀 감지

```typescript
interface PerformanceVerification {
  // FPS 측정
  measureFPS(page: Page, duration: number): Promise<number>;
  
  // 애니메이션 성능 메트릭
  measureAnimationPerformance(
    page: Page,
    selector: string
  ): Promise<PerformanceMetrics>;
  
  // 메모리 사용량 측정
  measureMemoryUsage(page: Page): Promise<MemoryUsage>;
}

async function verifyPerformance(
  originalPage: Page,
  localPage: Page
): Promise<PerformanceVerificationResult> {
  const [origFPS, localFPS] = await Promise.all([
    measureFPS(originalPage, 5000),
    measureFPS(localPage, 5000)
  ]);
  
  const [origMetrics, localMetrics] = await Promise.all([
    measureAnimationPerformance(originalPage, 'body'),
    measureAnimationPerformance(localPage, 'body')
  ]);
  
  const [origMemory, localMemory] = await Promise.all([
    measureMemoryUsage(originalPage),
    measureMemoryUsage(localPage)
  ]);
  
  // 성능 회귀 검증
  const fpsRegression = localFPS < origFPS * 0.9; // 10% 이상 감소 시 회귀
  const memoryRegression = localMemory.usedJSHeapSize > origMemory.usedJSHeapSize * 1.2; // 20% 이상 증가 시 회귀
  
  return {
    success: !fpsRegression && !memoryRegression,
    fps: { original: origFPS, local: localFPS, regression: fpsRegression },
    memory: { original: origMemory, local: localMemory, regression: memoryRegression },
    metrics: { original: origMetrics, local: localMetrics }
  };
}
```

### 7.2 접근성 검증 (prefers-reduced-motion)

```typescript
async function verifyAccessibility(
  originalPage: Page,
  localPage: Page
): Promise<AccessibilityVerificationResult> {
  // prefers-reduced-motion 활성화
  await Promise.all([
    originalPage.emulateMedia({ reducedMotion: 'reduce' }),
    localPage.emulateMedia({ reducedMotion: 'reduce' })
  ]);
  
  // 애니메이션 비활성화 확인
  const [origAnimationsDisabled, localAnimationsDisabled] = await Promise.all([
    checkAnimationsDisabled(originalPage),
    checkAnimationsDisabled(localPage)
  ]);
  
  return {
    success: origAnimationsDisabled === localAnimationsDisabled,
    original: origAnimationsDisabled,
    local: localAnimationsDisabled
  };
}
```

---

## 🔍 8. 실용적 검증 전략 요약

### 8.1 검증 우선순위

1. **P0 (필수)**: 기능적 동등성
   - 모든 애니메이션 트리거 정확도 100%
   - 상태 일관성 100%
   - 상호작용 응답 100%

2. **P1 (중요)**: 시각적 동등성
   - 픽셀 차이 < 0.5%
   - 색상 차이 < 2 RGB 단위
   - FPS 차이 < 2fps

3. **P2 (권장)**: 시간적 동등성
   - 애니메이션 지속시간 차이 < 50ms
   - 지연시간 차이 < 10ms

### 8.2 허용 오차 설정 가이드

```typescript
// 엄격한 검증 (프로덕션 배포 전)
const STRICT_TOLERANCE: VerificationTolerance = {
  pixelDiff: { threshold: 0.1, colorTolerance: 1 },
  timing: { duration: 20, delay: 5, fps: 1 },
  functional: { triggerAccuracy: 100, stateConsistency: 100, interactionResponse: 100 }
};

// 일반 검증 (일반 개발 중)
const DEFAULT_TOLERANCE: VerificationTolerance = {
  pixelDiff: { threshold: 0.5, colorTolerance: 2 },
  timing: { duration: 50, delay: 10, fps: 2 },
  functional: { triggerAccuracy: 100, stateConsistency: 100, interactionResponse: 100 }
};

// 완화된 검증 (초기 개발 단계)
const RELAXED_TOLERANCE: VerificationTolerance = {
  pixelDiff: { threshold: 2.0, colorTolerance: 5 },
  timing: { duration: 100, delay: 20, fps: 5 },
  functional: { triggerAccuracy: 95, stateConsistency: 95, interactionResponse: 95 }
};
```

---

## 🎯 결론: 실용적 "100% 검증" 달성

### 핵심 원칙

1. **"100% 검증" = 기능적 동등성 + 허용 오차 내 시각적/시간적 동등성**
2. **다층적 검증**: 정적 분석 + 동적 분석 + 시각적 회귀 테스트
3. **결정론적 환경**: 시간, 랜덤, viewport 고정
4. **점진적 검증**: 개발 단계별 허용 오차 조정
5. **자동화**: CI/CD 통합으로 지속적 검증

### 구현 체크리스트

- [ ] 허용 오차 범위 정의 및 문서화
- [ ] CSS 애니메이션 타임라인 검증 구현
- [ ] GSAP/Framer Motion 애니메이션 추출 및 비교 구현
- [ ] 스크롤 트리거 정확도 검증 구현
- [ ] 로딩 애니메이션 타임라인 검증 구현
- [ ] 호버/인터랙션 트랜지션 중간 상태 검증 구현
- [ ] 성능 회귀 감지 구현
- [ ] 접근성 검증 구현
- [ ] CI/CD 통합 및 리포트 생성
- [ ] 실패 시 자동 스크린샷 저장

이 접근 방식으로 **실용적이고 실행 가능한 "100% 검증"**을 달성할 수 있습니다.
