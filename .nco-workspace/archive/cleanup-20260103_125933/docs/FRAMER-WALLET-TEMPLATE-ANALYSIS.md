# Framer Wallet Template 사이트 분석 및 재현 가이드

> **wallettemplate.framer.website**의 애니메이션 메커니즘 완전 분석 및 로컬 재현 전략

---

## 📋 목차

1. [개요](#개요)
2. [data-framer-* 속성 분석](#1-data-framer--속성-분석)
3. [스크롤 트리거 애니메이션 메커니즘](#2-스크롤-트리거-애니메이션-메커니즘)
4. [CSS 커스텀 속성과 Transform 애니메이션](#3-css-커스텀-속성과-transform-애니메이션)
5. [초기 페이지 로드 애니메이션 시퀀스](#4-초기-페이지-로드-애니메이션-시퀀스)
6. [로컬 재현 구현 전략](#로컬-재현-구현-전략)
7. [실전 예제 코드](#실전-예제-코드)

---

## 개요

Framer 사이트는 **서버 사이드 렌더링(SSR)**과 **클라이언트 사이드 하이드레이션(CSR)**을 결합한 하이브리드 아키텍처를 사용합니다. 모든 애니메이션은 Framer Motion 라이브러리를 기반으로 하며, 성능 최적화를 위해 CSS 변수와 GPU 가속 transform을 적극 활용합니다.

### 핵심 기술 스택

- **Framer Motion**: React 기반 애니메이션 라이브러리
- **GSAP (선택적)**: 복잡한 타임라인 애니메이션용
- **CSS Custom Properties**: 동적 값 관리
- **Intersection Observer API**: 스크롤 트리거
- **requestAnimationFrame**: 부드러운 애니메이션 루프

---

## 1. data-framer-* 속성 분석

### 1.1 속성 카탈로그

Framer는 DOM 요소에 메타데이터를 저장하기 위해 `data-framer-*` 속성을 사용합니다. 이 속성들은 런타임에 애니메이션 설정, 컴포넌트 상태, 레이아웃 정보를 전달합니다.

#### 주요 속성 목록

```typescript
interface FramerDataAttributes {
  // 컴포넌트 식별
  'data-framer-id'?: string;              // 고유 컴포넌트 ID
  'data-framer-name'?: string;            // 컴포넌트 이름
  'data-framer-component-type'?: string;  // 컴포넌트 타입 (Frame, Stack, etc.)
  
  // 애니메이션 설정
  'data-framer-animation'?: string;       // JSON 문자열: 애니메이션 설정
  'data-framer-variant'?: string;         // 애니메이션 variant 이름
  'data-framer-initial'?: string;         // 초기 상태 (JSON)
  'data-framer-while-hover'?: string;      // 호버 상태 (JSON)
  'data-framer-while-tap'?: string;       // 탭 상태 (JSON)
  'data-framer-while-in-view'?: string;   // 뷰포트 진입 상태 (JSON)
  
  // 스크롤 애니메이션
  'data-framer-scroll'?: string;          // 스크롤 트리거 설정 (JSON)
  'data-framer-scroll-progress'?: string; // 스크롤 진행도 바인딩
  
  // 레이아웃
  'data-framer-layout'?: string;          // 레이아웃 애니메이션 활성화
  'data-framer-layout-id'?: string;       // 공유 레이아웃 ID
  
  // 성능 최적화
  'data-framer-opacity'?: string;         // CSS 변수로 관리되는 opacity
  'data-framer-transform'?: string;      // CSS 변수로 관리되는 transform
  'data-framer-will-change'?: string;     // will-change 힌트
  
  // 인터랙션
  'data-framer-interactive'?: string;      // 인터랙션 활성화 플래그
  'data-framer-gesture'?: string;          // 제스처 설정 (JSON)
}
```

### 1.2 속성 파싱 및 활용

#### 예시: data-framer-animation 파싱

```typescript
/**
 * data-framer-animation 속성에서 애니메이션 설정 추출
 */
function parseFramerAnimation(element: HTMLElement): AnimationConfig | null {
  const animData = element.getAttribute('data-framer-animation');
  if (!animData) return null;
  
  try {
    const config = JSON.parse(animData);
    
    return {
      // 기본 애니메이션 속성
      duration: config.duration ?? 0.3,
      delay: config.delay ?? 0,
      ease: config.ease ?? [0.4, 0, 0.2, 1], // Framer 기본 이징
      
      // Transform 속성
      x: config.x ?? 0,
      y: config.y ?? 0,
      scale: config.scale ?? 1,
      rotate: config.rotate ?? 0,
      
      // 시각적 속성
      opacity: config.opacity ?? 1,
      blur: config.blur ?? 0,
      
      // 트리거 설정
      trigger: config.trigger ?? 'entrance', // entrance | scroll | hover | click
      threshold: config.threshold ?? 0.1,    // Intersection Observer threshold
      
      // 스크롤 바인딩
      scrollProgress: config.scrollProgress ?? null,
    };
  } catch (error) {
    console.warn('[Framer] Invalid animation data:', error);
    return null;
  }
}
```

#### 예시: data-framer-scroll 파싱

```typescript
/**
 * 스크롤 트리거 설정 파싱
 */
function parseFramerScroll(element: HTMLElement): ScrollConfig | null {
  const scrollData = element.getAttribute('data-framer-scroll');
  if (!scrollData) return null;
  
  try {
    const config = JSON.parse(scrollData);
    
    return {
      // 스크롤 범위 (0-1)
      start: config.start ?? 0,      // 애니메이션 시작 시점
      end: config.end ?? 1,          // 애니메이션 종료 시점
      
      // 오프셋 (픽셀 단위)
      startOffset: config.startOffset ?? 0,  // 뷰포트 상단으로부터의 거리
      endOffset: config.endOffset ?? 0,
      
      // 애니메이션 값 범위
      valueRange: {
        from: config.valueRange?.from ?? 0,
        to: config.valueRange?.to ?? 1,
      },
      
      // 바인딩할 속성
      properties: config.properties ?? ['opacity', 'y'], // opacity, x, y, scale, rotate 등
      
      // 클램핑
      clamp: config.clamp ?? true,   // 범위를 벗어나도 애니메이션 계속
    };
  } catch (error) {
    console.warn('[Framer] Invalid scroll data:', error);
    return null;
  }
}
```

### 1.3 CSS 변수와의 연동

Framer는 성능 최적화를 위해 CSS 커스텀 속성을 사용합니다:

```css
/* Framer가 생성하는 CSS 변수 예시 */
.element {
  --framer-opacity: 1;
  --framer-x: 0px;
  --framer-y: 0px;
  --framer-scale: 1;
  --framer-rotate: 0deg;
  
  /* 실제 스타일에 적용 */
  opacity: var(--framer-opacity);
  transform: translate3d(
    var(--framer-x),
    var(--framer-y),
    0
  ) scale(var(--framer-scale)) rotate(var(--framer-rotate));
  
  /* GPU 가속 */
  will-change: transform, opacity;
}
```

**JavaScript에서 업데이트:**

```typescript
function updateFramerTransform(element: HTMLElement, values: TransformValues) {
  element.style.setProperty('--framer-opacity', String(values.opacity ?? 1));
  element.style.setProperty('--framer-x', `${values.x ?? 0}px`);
  element.style.setProperty('--framer-y', `${values.y ?? 0}px`);
  element.style.setProperty('--framer-scale', String(values.scale ?? 1));
  element.style.setProperty('--framer-rotate', `${values.rotate ?? 0}deg`);
}
```

---

## 2. 스크롤 트리거 애니메이션 메커니즘

### 2.1 아키텍처 개요

Framer의 스크롤 애니메이션은 **3단계 파이프라인**으로 구성됩니다:

```
스크롤 이벤트 → 진행도 계산 → 값 매핑 → CSS 변수 업데이트 → 브라우저 렌더링
```

### 2.2 진행도 계산 알고리즘

#### 기본 진행도 계산

```typescript
/**
 * 요소의 스크롤 진행도 계산 (0-1)
 */
function calculateScrollProgress(
  element: HTMLElement,
  config: ScrollConfig
): number {
  const rect = element.getBoundingClientRect();
  const viewportHeight = window.innerHeight;
  
  // 요소의 뷰포트 내 위치
  const elementTop = rect.top;
  const elementBottom = rect.bottom;
  const elementHeight = rect.height;
  
  // 스크롤 시작/종료 지점 계산
  const startPoint = viewportHeight - config.startOffset;
  const endPoint = -config.endOffset;
  
  // 현재 진행도 계산
  let progress = 0;
  
  if (elementTop > startPoint) {
    // 아직 시작 전
    progress = 0;
  } else if (elementBottom < endPoint) {
    // 이미 종료 후
    progress = 1;
  } else {
    // 진행 중: 선형 보간
    const totalDistance = startPoint - endPoint;
    const currentDistance = elementTop - endPoint;
    progress = Math.max(0, Math.min(1, currentDistance / totalDistance));
  }
  
  // 이징 적용 (선택적)
  if (config.ease) {
    progress = applyEasing(progress, config.ease);
  }
  
  return progress;
}
```

#### 고급: 스무스 스크롤 진행도

```typescript
/**
 * requestAnimationFrame을 사용한 부드러운 진행도 업데이트
 */
class SmoothScrollProgress {
  private rafId: number | null = null;
  private currentProgress = 0;
  private targetProgress = 0;
  private smoothing = 0.1; // 0-1, 낮을수록 더 부드러움
  
  constructor(
    private element: HTMLElement,
    private config: ScrollConfig,
    private callback: (progress: number) => void
  ) {
    this.start();
  }
  
  private start() {
    const update = () => {
      // 실제 진행도 계산
      this.targetProgress = calculateScrollProgress(this.element, this.config);
      
      // 부드러운 보간
      this.currentProgress += (this.targetProgress - this.currentProgress) * this.smoothing;
      
      // 콜백 호출
      this.callback(this.currentProgress);
      
      // 다음 프레임
      this.rafId = requestAnimationFrame(update);
    };
    
    this.rafId = requestAnimationFrame(update);
  }
  
  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
```

### 2.3 값 매핑 및 애니메이션 적용

#### 선형 매핑

```typescript
/**
 * 진행도(0-1)를 실제 애니메이션 값으로 매핑
 */
function mapScrollProgress(
  progress: number,
  from: number,
  to: number,
  clamp: boolean = true
): number {
  let value = from + (to - from) * progress;
  
  if (clamp) {
    value = Math.max(Math.min(from, to), Math.min(Math.max(from, to), value));
  }
  
  return value;
}
```

#### 다중 속성 애니메이션

```typescript
/**
 * 스크롤 진행도에 따라 여러 속성을 동시에 애니메이션
 */
function applyScrollAnimation(
  element: HTMLElement,
  progress: number,
  config: ScrollConfig
) {
  const values: TransformValues = {};
  
  config.properties.forEach(prop => {
    const propConfig = config.propertyConfigs?.[prop];
    if (!propConfig) return;
    
    switch (prop) {
      case 'opacity':
        values.opacity = mapScrollProgress(
          progress,
          propConfig.from ?? 0,
          propConfig.to ?? 1
        );
        break;
        
      case 'y':
        values.y = mapScrollProgress(
          progress,
          propConfig.from ?? 100,
          propConfig.to ?? 0
        );
        break;
        
      case 'x':
        values.x = mapScrollProgress(
          progress,
          propConfig.from ?? -100,
          propConfig.to ?? 0
        );
        break;
        
      case 'scale':
        values.scale = mapScrollProgress(
          progress,
          propConfig.from ?? 0.8,
          propConfig.to ?? 1
        );
        break;
        
      case 'blur':
        const blur = mapScrollProgress(
          progress,
          propConfig.from ?? 10,
          propConfig.to ?? 0
        );
        element.style.filter = `blur(${blur}px)`;
        break;
    }
  });
  
  // CSS 변수 업데이트
  updateFramerTransform(element, values);
}
```

### 2.4 Intersection Observer 최적화

```typescript
/**
 * 성능 최적화를 위한 Intersection Observer 활용
 */
class OptimizedScrollAnimator {
  private observer: IntersectionObserver;
  private activeElements = new Map<HTMLElement, SmoothScrollProgress>();
  
  constructor() {
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          const element = entry.target as HTMLElement;
          
          if (entry.isIntersecting) {
            // 뷰포트에 진입: 애니메이션 시작
            this.startAnimation(element);
          } else {
            // 뷰포트를 벗어남: 애니메이션 중지 (메모리 절약)
            this.stopAnimation(element);
          }
        });
      },
      {
        root: null,
        rootMargin: '50%', // 뷰포트 밖 50%까지 관찰
        threshold: [0, 0.1, 0.5, 0.9, 1],
      }
    );
  }
  
  observe(element: HTMLElement) {
    this.observer.observe(element);
  }
  
  private startAnimation(element: HTMLElement) {
    if (this.activeElements.has(element)) return;
    
    const config = parseFramerScroll(element);
    if (!config) return;
    
    const animator = new SmoothScrollProgress(
      element,
      config,
      (progress) => {
        applyScrollAnimation(element, progress, config);
      }
    );
    
    this.activeElements.set(element, animator);
  }
  
  private stopAnimation(element: HTMLElement) {
    const animator = this.activeElements.get(element);
    if (animator) {
      animator.stop();
      this.activeElements.delete(element);
    }
  }
}
```

---

## 3. CSS 커스텀 속성과 Transform 애니메이션

### 3.1 CSS 변수 아키텍처

Framer는 **계층적 CSS 변수 시스템**을 사용하여 성능을 최적화합니다:

```css
/* 루트 레벨 변수 (전역) */
:root {
  --framer-scroll-progress: 0;
  --framer-viewport-width: 1920px;
  --framer-viewport-height: 1080px;
}

/* 컴포넌트 레벨 변수 (로컬 스코프) */
[data-framer-component-type="Hero"] {
  --framer-hero-opacity: calc(1 - var(--framer-scroll-progress));
  --framer-hero-y: calc(var(--framer-scroll-progress) * -100px);
}

/* 요소 레벨 변수 (인라인 오버라이드) */
.hero-title {
  --framer-opacity: var(--framer-hero-opacity);
  --framer-transform-y: var(--framer-hero-y);
  
  opacity: var(--framer-opacity);
  transform: translateY(var(--framer-transform-y));
}
```

### 3.2 GPU 가속 Transform 최적화

#### 최적의 Transform 순서

```typescript
/**
 * GPU 가속을 위한 최적화된 transform 문자열 생성
 * 순서: translate → scale → rotate (성능 최적화)
 */
function createOptimizedTransform(values: TransformValues): string {
  const parts: string[] = [];
  
  // 1. translate3d (GPU 가속 강제)
  const x = values.x ?? 0;
  const y = values.y ?? 0;
  const z = values.z ?? 0;
  parts.push(`translate3d(${x}px, ${y}px, ${z}px)`);
  
  // 2. scale
  if (values.scale !== undefined && values.scale !== 1) {
    parts.push(`scale(${values.scale})`);
  }
  
  // 3. rotate
  if (values.rotate !== undefined && values.rotate !== 0) {
    parts.push(`rotate(${values.rotate}deg)`);
  }
  
  // 4. rotateX, rotateY, rotateZ (3D 회전)
  if (values.rotateX !== undefined) {
    parts.push(`rotateX(${values.rotateX}deg)`);
  }
  if (values.rotateY !== undefined) {
    parts.push(`rotateY(${values.rotateY}deg)`);
  }
  if (values.rotateZ !== undefined) {
    parts.push(`rotateZ(${values.rotateZ}deg)`);
  }
  
  return parts.join(' ');
}
```

#### will-change 힌트 최적화

```typescript
/**
 * will-change 속성을 동적으로 관리하여 성능 최적화
 */
class WillChangeManager {
  private activeElements = new Set<HTMLElement>();
  
  /**
   * 애니메이션 시작 시 will-change 활성화
   */
  enable(element: HTMLElement) {
    if (this.activeElements.has(element)) return;
    
    element.style.willChange = 'transform, opacity';
    this.activeElements.add(element);
    
    // 애니메이션 종료 후 자동으로 제거 (메모리 절약)
    setTimeout(() => {
      this.disable(element);
    }, 1000);
  }
  
  /**
   * 애니메이션 종료 시 will-change 제거
   */
  disable(element: HTMLElement) {
    if (!this.activeElements.has(element)) return;
    
    element.style.willChange = 'auto';
    this.activeElements.delete(element);
  }
}
```

### 3.3 복합 애니메이션 (Parallax, Sticky 등)

#### Parallax 효과 구현

```typescript
/**
 * Parallax 스크롤 효과 (배경이 느리게 움직임)
 */
function createParallaxEffect(
  element: HTMLElement,
  speed: number = 0.5 // 0-1, 낮을수록 느림
) {
  let lastScrollY = window.scrollY;
  
  const update = () => {
    const currentScrollY = window.scrollY;
    const deltaY = currentScrollY - lastScrollY;
    
    // 요소의 현재 위치
    const currentY = parseFloat(
      getComputedStyle(element).getPropertyValue('--framer-y') || '0'
    );
    
    // Parallax 오프셋 적용
    const newY = currentY + deltaY * speed;
    element.style.setProperty('--framer-y', `${newY}px`);
    
    lastScrollY = currentScrollY;
    requestAnimationFrame(update);
  };
  
  update();
}
```

#### Sticky 요소 애니메이션

```typescript
/**
 * Sticky 요소의 스크롤 애니메이션
 */
function createStickyAnimation(
  element: HTMLElement,
  config: {
    stickyStart: number;  // sticky 시작 위치
    stickyEnd: number;    // sticky 종료 위치
    animationRange: [number, number]; // 애니메이션 값 범위
  }
) {
  const update = () => {
    const scrollY = window.scrollY;
    const rect = element.getBoundingClientRect();
    
    if (scrollY < config.stickyStart) {
      // 아직 sticky 전: 일반 스크롤
      element.style.position = 'relative';
      element.style.top = '0';
    } else if (scrollY < config.stickyEnd) {
      // Sticky 구간: 고정 + 애니메이션
      element.style.position = 'sticky';
      element.style.top = '0';
      
      // 진행도 계산
      const progress = (scrollY - config.stickyStart) / 
                       (config.stickyEnd - config.stickyStart);
      
      // 값 매핑
      const value = mapScrollProgress(
        progress,
        config.animationRange[0],
        config.animationRange[1]
      );
      
      // 적용
      element.style.setProperty('--framer-progress', String(progress));
      element.style.setProperty('--framer-value', String(value));
    } else {
      // Sticky 종료 후: 일반 스크롤
      element.style.position = 'relative';
      element.style.top = `${config.stickyEnd - config.stickyStart}px`;
    }
    
    requestAnimationFrame(update);
  };
  
  update();
}
```

---

## 4. 초기 페이지 로드 애니메이션 시퀀스

### 4.1 로딩 단계 분석

Framer 사이트의 초기 로드는 **5단계 시퀀스**로 구성됩니다:

```
1. HTML 파싱 → 2. CSS 로드 → 3. JavaScript 실행 → 4. 하이드레이션 → 5. 애니메이션 시작
```

### 4.2 단계별 구현

#### 1단계: 초기 상태 설정 (HTML 파싱)

```html
<!-- Framer가 생성하는 초기 HTML 구조 -->
<div data-framer-id="hero" 
     data-framer-initial='{"opacity": 0, "y": 50}'
     style="opacity: 0; transform: translateY(50px);">
  <h1>Welcome</h1>
</div>
```

**목적**: FOUC(Flash of Unstyled Content) 방지 및 초기 상태 설정

#### 2단계: CSS 로드 및 기본 스타일 적용

```css
/* Framer가 주입하는 초기 CSS */
[data-framer-initial] {
  /* 초기 상태 유지 */
  transition: none; /* 애니메이션 비활성화 */
}

/* 하이드레이션 완료 후 활성화 */
[data-framer-hydrated="true"] {
  transition: opacity 0.6s cubic-bezier(0.4, 0, 0.2, 1),
              transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}
```

#### 3단계: JavaScript 실행 및 하이드레이션 준비

```typescript
/**
 * 페이지 로드 시 초기화 시퀀스
 */
class FramerPageInitializer {
  private initializationPhase: 'loading' | 'hydrating' | 'animating' | 'complete' = 'loading';
  
  async initialize() {
    // Phase 1: 기본 설정
    this.setupGlobals();
    
    // Phase 2: 요소 감지
    const animatedElements = this.detectAnimatedElements();
    
    // Phase 3: 초기 상태 적용
    this.applyInitialStates(animatedElements);
    
    // Phase 4: 하이드레이션 대기
    await this.waitForHydration();
    
    // Phase 5: 애니메이션 시작
    this.startEntranceAnimations(animatedElements);
  }
  
  private setupGlobals() {
    // Framer 전역 객체 설정
    (window as any).__FRAMER__ = {
      isReady: false,
      hydrationComplete: false,
    };
  }
  
  private detectAnimatedElements(): HTMLElement[] {
    return Array.from(
      document.querySelectorAll('[data-framer-initial], [data-framer-animation]')
    ) as HTMLElement[];
  }
  
  private applyInitialStates(elements: HTMLElement[]) {
    elements.forEach(element => {
      const initialData = element.getAttribute('data-framer-initial');
      if (!initialData) return;
      
      try {
        const initial = JSON.parse(initialData);
        
        // 초기 상태 적용 (애니메이션 없이)
        element.style.transition = 'none';
        updateFramerTransform(element, initial);
        
        // 하이드레이션 플래그 설정
        element.setAttribute('data-framer-pending', 'true');
      } catch (error) {
        console.warn('[Framer] Invalid initial data:', error);
      }
    });
  }
  
  private async waitForHydration(): Promise<void> {
    return new Promise((resolve) => {
      // React 하이드레이션 완료 대기
      const checkHydration = () => {
        if ((window as any).__FRAMER__?.hydrationComplete) {
          resolve();
        } else {
          // 최대 5초 대기
          setTimeout(() => {
            if ((window as any).__FRAMER__?.hydrationComplete) {
              resolve();
            } else {
              console.warn('[Framer] Hydration timeout, proceeding anyway');
              resolve();
            }
          }, 5000);
        }
      };
      
      // 즉시 확인
      checkHydration();
      
      // MutationObserver로 감지
      const observer = new MutationObserver(() => {
        checkHydration();
      });
      
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-framer-hydrated'],
      });
    });
  }
  
  private startEntranceAnimations(elements: HTMLElement[]) {
    // 하이드레이션 완료 후 약간의 지연 (브라우저 렌더링 대기)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        elements.forEach((element, index) => {
          // 순차적 애니메이션 (stagger 효과)
          setTimeout(() => {
            this.animateToFinalState(element);
          }, index * 100); // 100ms 간격
        });
      });
    });
  }
  
  private animateToFinalState(element: HTMLElement) {
    // 하이드레이션 플래그 제거
    element.removeAttribute('data-framer-pending');
    element.setAttribute('data-framer-hydrated', 'true');
    
    // 트랜지션 활성화
    element.style.transition = '';
    
    // 최종 상태로 애니메이션
    const finalState = {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      rotate: 0,
    };
    
    updateFramerTransform(element, finalState);
  }
}
```

### 4.3 Stagger 애니메이션 (순차적 등장)

```typescript
/**
 * 요소들이 순차적으로 나타나는 효과
 */
function createStaggerAnimation(
  elements: HTMLElement[],
  config: {
    delay: number;        // 각 요소 간 지연 (ms)
    duration: number;    // 애니메이션 지속 시간 (ms)
    easing: string;      // 이징 함수
  }
) {
  elements.forEach((element, index) => {
    const delay = index * config.delay;
    
    setTimeout(() => {
      // 초기 상태
      element.style.opacity = '0';
      element.style.transform = 'translateY(30px)';
      element.style.transition = `all ${config.duration}ms ${config.easing}`;
      
      // 최종 상태로 애니메이션
      requestAnimationFrame(() => {
        element.style.opacity = '1';
        element.style.transform = 'translateY(0)';
      });
    }, delay);
  });
}
```

### 4.4 페이지 전환 애니메이션

```typescript
/**
 * 페이지 전환 시 애니메이션
 */
class PageTransitionAnimator {
  async exit(currentPage: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      // 페이드 아웃
      currentPage.style.transition = 'opacity 0.3s ease-out';
      currentPage.style.opacity = '0';
      
      setTimeout(() => {
        resolve();
      }, 300);
    });
  }
  
  async enter(newPage: HTMLElement): Promise<void> {
    // 초기 상태
    newPage.style.opacity = '0';
    newPage.style.transform = 'translateY(20px)';
    
    // DOM에 추가
    document.body.appendChild(newPage);
    
    // 다음 프레임에서 애니메이션 시작
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        newPage.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out';
        newPage.style.opacity = '1';
        newPage.style.transform = 'translateY(0)';
      });
    });
  }
}
```

---

## 로컬 재현 구현 전략

### 전략 1: Framer Motion 직접 사용 (권장)

프로젝트에 이미 `framer-motion`이 설치되어 있으므로, 이를 활용하는 것이 가장 효율적입니다.

#### 예시: 스크롤 애니메이션 컴포넌트

```typescript
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

export function ScrollAnimatedSection({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  
  // 스크롤 진행도 추적
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'], // 요소가 뷰포트에 진입할 때 ~ 벗어날 때
  });
  
  // 진행도를 실제 값으로 매핑
  const opacity = useTransform(scrollYProgress, [0, 0.5, 1], [0, 1, 0]);
  const y = useTransform(scrollYProgress, [0, 1], [100, -100]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [0.8, 1, 0.8]);
  
  return (
    <motion.div
      ref={ref}
      style={{
        opacity,
        y,
        scale,
      }}
    >
      {children}
    </motion.div>
  );
}
```

### 전략 2: 순수 CSS + JavaScript (경량화)

Framer Motion 없이 순수 웹 기술만으로 재현:

```typescript
/**
 * 순수 JavaScript로 구현한 스크롤 애니메이션
 */
export class PureScrollAnimator {
  private elements: Map<HTMLElement, AnimationConfig> = new Map();
  private rafId: number | null = null;
  
  register(element: HTMLElement, config: AnimationConfig) {
    this.elements.set(element, config);
    this.start();
  }
  
  private start() {
    if (this.rafId !== null) return;
    
    const update = () => {
      this.elements.forEach((config, element) => {
        const progress = this.calculateProgress(element, config);
        this.applyAnimation(element, progress, config);
      });
      
      this.rafId = requestAnimationFrame(update);
    };
    
    this.rafId = requestAnimationFrame(update);
  }
  
  private calculateProgress(element: HTMLElement, config: AnimationConfig): number {
    const rect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    
    const start = viewportHeight - (config.startOffset ?? 0);
    const end = -(config.endOffset ?? 0);
    
    if (rect.top > start) return 0;
    if (rect.bottom < end) return 1;
    
    const total = start - end;
    const current = rect.top - end;
    return Math.max(0, Math.min(1, current / total));
  }
  
  private applyAnimation(
    element: HTMLElement,
    progress: number,
    config: AnimationConfig
  ) {
    // CSS 변수 업데이트
    const opacity = config.opacity 
      ? config.opacity.from + (config.opacity.to - config.opacity.from) * progress
      : 1;
    
    const y = config.y
      ? config.y.from + (config.y.to - config.y.from) * progress
      : 0;
    
    element.style.setProperty('--framer-opacity', String(opacity));
    element.style.setProperty('--framer-y', `${y}px`);
  }
  
  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
```

### 전략 3: 하이브리드 접근 (최적 성능)

Framer Motion + 순수 CSS 변수를 결합:

```typescript
import { motion, useScroll, useTransform } from 'framer-motion';

export function HybridAnimatedElement({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref });
  
  // Framer Motion으로 값 계산
  const opacity = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [50, 0]);
  
  // CSS 변수로 전달 (성능 최적화)
  return (
    <motion.div
      ref={ref}
      style={{
        '--framer-opacity': opacity,
        '--framer-y': y,
      } as React.CSSProperties}
      className="framer-animated"
    >
      {children}
    </motion.div>
  );
}
```

```css
/* CSS에서 변수 사용 */
.framer-animated {
  opacity: var(--framer-opacity);
  transform: translateY(var(--framer-y));
  will-change: transform, opacity;
}
```

---

## 실전 예제 코드

### 완전한 구현 예제

```typescript
/**
 * Framer Wallet Template 스타일의 Hero 섹션 재현
 */
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef, useEffect } from 'react';

export function FramerHeroSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  
  // 다중 속성 애니메이션
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.8]);
  const y = useTransform(scrollYProgress, [0, 1], [0, -200]);
  const blur = useTransform(scrollYProgress, [0, 0.5], [0, 20]);
  
  return (
    <motion.section
      ref={containerRef}
      className="hero-section"
      style={{
        opacity,
        scale,
        y,
        filter: `blur(${blur}px)`,
      }}
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
    >
      <motion.h1
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
      >
        Welcome to Wallet
      </motion.h1>
      
      <motion.p
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.6 }}
      >
        The future of digital payments
      </motion.p>
    </motion.section>
  );
}
```

---

## 결론 및 권장사항

### 핵심 포인트

1. **data-framer-* 속성**: 메타데이터 저장 및 런타임 설정 전달
2. **스크롤 트리거**: Intersection Observer + requestAnimationFrame 조합
3. **CSS 변수**: 성능 최적화를 위한 동적 값 관리
4. **초기 로드**: 하이드레이션 완료 후 순차적 애니메이션 시작

### 구현 우선순위

1. ✅ **Framer Motion 활용** (이미 설치됨)
2. ✅ **CSS 변수 시스템 구축**
3. ✅ **스크롤 애니메이션 최적화**
4. ✅ **초기 로드 시퀀스 구현**

### 성능 최적화 체크리스트

- [ ] `will-change` 속성 적절히 사용
- [ ] `transform`과 `opacity`만 애니메이션 (레이아웃 변경 방지)
- [ ] `translate3d` 사용으로 GPU 가속 강제
- [ ] Intersection Observer로 뷰포트 밖 요소 관찰 중지
- [ ] `requestAnimationFrame`으로 부드러운 업데이트
- [ ] CSS 변수로 JavaScript-CSS 간 통신 최소화

---

**작성일**: 2025-01-28  
**버전**: 1.0.0  
**프로젝트**: NCO Dashboard
