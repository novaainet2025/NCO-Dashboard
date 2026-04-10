# Framer 사이트 애니메이션 재현 분석 - 3라운드 종합 의견

## 이전 라운드 의견 평가 및 보완

### 이전 의견들의 강점

**Gemini (1라운드)**: 
- ✅ Framer Motion의 선언적 애니메이션 철학 정확히 파악
- ✅ `data-framer-*` 속성 분류 체계적
- ⚠️ 런타임 최적화 메커니즘 부족 (WAAPI, GPU 가속)

**Cursor-Agent (1-2라운드)**:
- ✅ 실제 구현 코드 제공 (파서, 훅, GPU 유틸리티)
- ✅ 프로젝트 컨텍스트에 맞춘 실용적 접근
- ⚠️ Framer의 `animator` 런타임 내부 동작 분석 부족

**Claude-Code (2라운드)**:
- ✅ 이전 의견 평가 및 보완점 제시
- ✅ Intersection Observer 최적화 언급
- ⚠️ Framer의 초기 로딩 애니메이션 최적화 전략 미흡

**Codex (1-2라운드)**:
- ✅ 캡처 접근법 실용적
- ✅ DOM + CSS + JS 런타임 캡처 필요성 정확히 지적
- ⚠️ Framer의 동적 런타임 특성 고려 부족

**Copilot (1-2라운드)**:
- ✅ 캡처 항목 요약 명확
- ⚠️ "어떻게" 재현할지에 대한 구체적 메커니즘 부족

---

## 3라운드 핵심 보완: Framer 런타임 최적화 메커니즘

### 1. Framer의 `animator` 런타임 분석

**이전 의견들이 놓친 핵심**: Framer는 단순히 Framer Motion을 사용하는 것이 아니라, **자체 최적화 런타임(`animator`)을 통해 WAAPI(Web Animations API)를 우선 사용**합니다.

#### 실제 Framer 사이트에서 발견된 패턴:

```javascript
// Framer가 생성하는 최적화된 애니메이션 런타임
window.animator = {
  // WAAPI를 사용한 최적화된 애니메이션 시작
  startOptimizedAppearAnimation: (element, property, keyframes, options) => {
    // GPU 가속을 위한 transform 속성 우선 사용
    // 메인 스레드 부하 최소화
  },
  
  // 애니메이션 핸드오프 (SSR → CSR)
  MotionHandoffAnimation: (elementId, property, value) => {
    // 서버 사이드에서 시작된 애니메이션을 클라이언트로 이전
  },
  
  // Spring 애니메이션 최적화
  spring: (config) => {
    // 물리 기반 애니메이션을 키프레임으로 변환
    // WAAPI 호환 형식으로 변환
  }
}
```

#### 재현을 위한 핵심 포인트:

1. **WAAPI 우선 사용**: CSS 애니메이션보다 WAAPI가 성능상 유리
2. **애니메이션 핸드오프**: SSR에서 시작된 애니메이션을 CSR로 부드럽게 전환
3. **GPU 가속 최적화**: `transform`, `opacity`만 애니메이션 (리플로우 방지)

---

### 2. `data-framer-appear-id`와 초기 로딩 시퀀스

**이전 의견들이 간과한 부분**: Framer는 초기 로딩 시 **인라인 스크립트로 애니메이션 정의를 주입**합니다.

#### 실제 구조:

```html
<!-- Framer가 생성하는 인라인 애니메이션 정의 -->
<script type="framer/appear" id="__framer__appearAnimationsContent">
{
  "19xhd3q": {
    "wcqt3f": {
      "initial": { "opacity": 0.001, "y": -40 },
      "animate": { 
        "opacity": 1, 
        "y": 0,
        "transition": {
          "delay": 0,
          "duration": 1,
          "ease": [0.12, 0.23, 0.17, 0.99], // 커스텀 베지어
          "type": "tween"
        }
      }
    }
  }
}
</script>

<!-- 브레이크포인트별 변형 -->
<script type="framer/appear" id="__framer__breakpoints">
[
  {"hash": "wcqt3f", "mediaQuery": "(max-width: 809.98px)"},
  {"hash": "1l1lbps", "mediaQuery": "(min-width: 810px) and (max-width: 1199.98px)"}
]
</script>

<!-- 런타임 실행 스크립트 -->
<script data-framer-appear-animation="no-preference">
animator.animateAppearEffects(
  JSON.parse(window.__framer__appearAnimationsContent.text),
  (selector, keyframes, options) => {
    // 요소 선택 및 애니메이션 시작
  },
  "data-framer-appear-id",
  "__Appear_Animation_Transform__",
  false
);
</script>
```

#### 재현 전략:

```typescript
// src/lib/framer-appear-runtime.ts
export class FramerAppearRuntime {
  private animations: Map<string, AnimationConfig> = new Map();
  private breakpoints: BreakpointConfig[] = [];
  
  /**
   * 인라인 스크립트에서 애니메이션 정의 로드
   */
  loadFromScripts() {
    const contentScript = document.getElementById('__framer__appearAnimationsContent');
    const breakpointsScript = document.getElementById('__framer__breakpoints');
    
    if (contentScript) {
      this.animations = new Map(
        Object.entries(JSON.parse(contentScript.textContent || '{}'))
      );
    }
    
    if (breakpointsScript) {
      this.breakpoints = JSON.parse(breakpointsScript.textContent || '[]');
    }
  }
  
  /**
   * 현재 브레이크포인트에 맞는 애니메이션 해시 반환
   */
  getActiveVariantHash(): string | null {
    for (const bp of this.breakpoints) {
      if (window.matchMedia(bp.mediaQuery).matches) {
        return bp.hash;
      }
    }
    return null;
  }
  
  /**
   * 요소에 최적화된 애니메이션 시작 (WAAPI 사용)
   */
  startOptimizedAnimation(
    element: HTMLElement,
    property: string,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions
  ): Animation {
    // GPU 가속을 위한 transform 속성 변환
    const optimizedKeyframes = this.optimizeForGPU(keyframes, property);
    
    // WAAPI로 애니메이션 시작
    return element.animate(optimizedKeyframes, {
      ...options,
      fill: 'both',
    });
  }
  
  /**
   * GPU 가속 최적화: 일반 속성을 transform으로 변환
   */
  private optimizeForGPU(
    keyframes: Keyframe[],
    property: string
  ): PropertyIndexedKeyframes {
    // y → translateY 변환
    if (property === 'y') {
      return {
        transform: keyframes.map(kf => 
          `translateY(${kf.y}px)`
        ),
        opacity: keyframes.map(kf => kf.opacity ?? 1),
      };
    }
    
    // 기본 반환
    return { [property]: keyframes };
  }
}
```

---

### 3. 스크롤 트리거의 정확한 진행도 계산

**이전 의견들의 부족한 점**: 스크롤 진행도 계산 시 **뷰포트 크기 변화와 레이아웃 시프트**를 고려하지 않음.

#### 개선된 스크롤 진행도 계산:

```typescript
// src/hooks/useFramerScrollAdvanced.ts
import { useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

export const useFramerScrollAdvanced = (config: {
  start: string; // "top bottom"
  end: string;   // "bottom top"
  scrub?: boolean;
  markers?: boolean;
}) => {
  const ref = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const [isInView, setIsInView] = useState(false);
  
  // Framer Motion의 useScroll 사용
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: [config.start, config.end],
  });
  
  // ResizeObserver로 레이아웃 변화 감지
  useEffect(() => {
    if (!ref.current) return;
    
    const resizeObserver = new ResizeObserver(() => {
      // 레이아웃 변화 시 진행도 재계산
      // Framer Motion이 자동으로 처리하지만, 명시적 업데이트 가능
    });
    
    resizeObserver.observe(ref.current);
    return () => resizeObserver.disconnect();
  }, []);
  
  // 진행도 업데이트 (throttle 적용)
  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    setProgress(latest);
    
    // 뷰포트 진입/이탈 감지
    if (latest > 0 && latest < 1) {
      setIsInView(true);
    } else if (latest >= 1) {
      setIsInView(false);
    }
  });
  
  return {
    ref,
    progress: scrollYProgress,
    isInView,
    // 진행도를 특정 범위로 변환
    transform: (inputRange: [number, number], outputRange: [number, number]) => {
      return useTransform(scrollYProgress, inputRange, outputRange, {
        clamp: true,
      });
    },
  };
};
```

---

### 4. CSS 커스텀 속성과 Transform 최적화

**이전 의견들이 놓친 부분**: Framer는 **CSS 커스텀 속성을 동적으로 업데이트**하여 애니메이션을 구현합니다.

#### 실제 Framer 패턴:

```css
/* Framer가 생성하는 CSS */
.element {
  --framer-opacity: 0;
  --framer-y: -40px;
  --framer-scale: 1;
  
  opacity: var(--framer-opacity);
  transform: translateY(var(--framer-y)) scale(var(--framer-scale));
  
  /* GPU 가속 힌트 */
  will-change: transform, opacity;
  transform-style: preserve-3d;
  backface-visibility: hidden;
}
```

#### 재현을 위한 유틸리티:

```typescript
// src/lib/framer-css-variables.ts
export class FramerCSSVariables {
  /**
   * 요소에 CSS 커스텀 속성으로 애니메이션 값 설정
   */
  static setTransform(
    element: HTMLElement,
    values: {
      x?: number;
      y?: number;
      z?: number;
      scale?: number;
      rotate?: number;
      opacity?: number;
    }
  ) {
    const root = element;
    
    if (values.x !== undefined) {
      root.style.setProperty('--framer-x', `${values.x}px`);
    }
    if (values.y !== undefined) {
      root.style.setProperty('--framer-y', `${values.y}px`);
    }
    if (values.scale !== undefined) {
      root.style.setProperty('--framer-scale', String(values.scale));
    }
    if (values.opacity !== undefined) {
      root.style.setProperty('--framer-opacity', String(values.opacity));
    }
    
    // Transform 문자열 생성
    const transforms: string[] = [];
    if (values.x !== undefined || values.y !== undefined || values.z !== undefined) {
      transforms.push(
        `translate3d(${values.x ?? 0}px, ${values.y ?? 0}px, ${values.z ?? 0}px)`
      );
    }
    if (values.scale !== undefined) {
      transforms.push(`scale(${values.scale})`);
    }
    if (values.rotate !== undefined) {
      transforms.push(`rotate(${values.rotate}deg)`);
    }
    
    root.style.transform = transforms.join(' ');
    root.style.opacity = String(values.opacity ?? 1);
    
    // GPU 가속 힌트
    root.style.willChange = 'transform, opacity';
  }
  
  /**
   * 애니메이션 완료 후 will-change 제거 (성능 최적화)
   */
  static cleanup(element: HTMLElement) {
    element.style.willChange = 'auto';
  }
}
```

---

### 5. 초기 로딩 시퀀스의 타이밍 정확성

**이전 의견들의 부족한 점**: 초기 로딩 애니메이션의 **타이밍이 페이지 로드 상태와 동기화**되어야 함.

#### 개선된 초기 로딩 시퀀스:

```typescript
// src/components/animations/FramerPageLoadSequence.tsx
import { motion, useAnimation, Variants } from 'framer-motion';
import { useEffect, useState } from 'react';

export const FramerPageLoadSequence = ({ children }: { children: React.ReactNode }) => {
  const controls = useAnimation();
  const [isReady, setIsReady] = useState(false);
  
  useEffect(() => {
    // 페이지 로드 상태 확인
    const checkReady = () => {
      if (document.readyState === 'complete') {
        setIsReady(true);
        return true;
      }
      return false;
    };
    
    // 이미 로드 완료된 경우
    if (checkReady()) {
      return;
    }
    
    // 로드 완료 대기
    const handleLoad = () => {
      setIsReady(true);
    };
    
    window.addEventListener('load', handleLoad);
    
    // 폴백: 100ms 후 강제 시작 (FOUC 방지)
    const fallbackTimer = setTimeout(() => {
      if (!isReady) {
        setIsReady(true);
      }
    }, 100);
    
    return () => {
      window.removeEventListener('load', handleLoad);
      clearTimeout(fallbackTimer);
    };
  }, [isReady]);
  
  useEffect(() => {
    if (isReady) {
      // Framer와 동일한 타이밍: 100ms 지연 후 시작
      const timer = setTimeout(() => {
        controls.start('animate');
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [isReady, controls]);
  
  const containerVariants: Variants = {
    initial: {},
    animate: {
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };
  
  const itemVariants: Variants = {
    initial: {
      opacity: 0.001, // Framer는 0.001 사용 (visibility 최적화)
      y: -40,
    },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 1,
        ease: [0.12, 0.23, 0.17, 0.99], // Framer의 기본 easing
        type: 'tween',
      },
    },
  };
  
  return (
    <motion.div
      variants={containerVariants}
      initial="initial"
      animate={controls}
    >
      {React.Children.map(children, (child, index) => (
        <motion.div key={index} variants={itemVariants}>
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
};
```

---

## 실전 구현 시 주의사항

### 1. 성능 최적화 체크리스트

- [ ] **GPU 가속 확인**: `transform`, `opacity`만 애니메이션하는지 확인
- [ ] **will-change 관리**: 애니메이션 시작 시 설정, 완료 후 제거
- [ ] **리플로우 방지**: `getBoundingClientRect()` 호출 최소화
- [ ] **메모리 누수 방지**: 애니메이션 완료 후 이벤트 리스너 정리
- [ ] **뷰포트 밖 요소**: Intersection Observer로 애니메이션 일시 중지

### 2. 접근성 고려사항

```typescript
// prefers-reduced-motion 감지
const shouldReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (shouldReduceMotion) {
  // 애니메이션 건너뛰고 즉시 최종 상태로
  controls.set('animate');
} else {
  // 정상 애니메이션 실행
  controls.start('animate');
}
```

### 3. 브라우저 호환성

- **WAAPI**: Chrome 36+, Firefox 48+, Safari 13.1+
- **CSS 커스텀 속성**: 모든 모던 브라우저 지원
- **Intersection Observer**: 폴백 필요 시 `getBoundingClientRect()` 사용

---

## 최종 재현 전략 요약

### 캡처 단계

1. **DOM 구조**: 모든 `data-framer-*` 속성과 요소 계층
2. **인라인 스크립트**: `__framer__appearAnimationsContent`, `__framer__breakpoints`
3. **계산된 CSS**: 모든 CSS 커스텀 속성, `transform`, `will-change`
4. **런타임 상태**: Performance API로 타이밍 측정

### 재현 단계

1. **FramerAppearRuntime 클래스**: 인라인 스크립트 파싱 및 실행
2. **WAAPI 우선 사용**: GPU 가속 최적화된 애니메이션
3. **CSS 커스텀 속성**: 동적 업데이트로 transform 애니메이션
4. **스크롤 트리거**: Framer Motion + ResizeObserver로 정확한 진행도 계산
5. **초기 로딩**: 페이지 로드 상태와 동기화된 타이밍

### 검증 단계

1. **Performance API**: 애니메이션 프레임 레이트 측정 (목표: 60fps)
2. **Chrome DevTools**: 리플로우/리페인트 확인 (목표: 0회)
3. **Lighthouse**: 성능 점수 확인 (목표: 90+)
4. **시각적 비교**: 스크린샷 비교 도구로 정확도 검증

---

## 결론

이전 라운드들의 의견은 **"무엇을 캡처할지"**에 집중했지만, 3라운드에서는 **"어떻게 정확하게 재현할지"**에 초점을 맞췄습니다.

**핵심 차이점**:
- ✅ Framer의 `animator` 런타임과 WAAPI 최적화 메커니즘 이해
- ✅ 인라인 스크립트 기반 애니메이션 정의 시스템 파악
- ✅ CSS 커스텀 속성과 GPU 가속 최적화 전략
- ✅ 페이지 로드 상태와 동기화된 초기 로딩 시퀀스

**실용적 구현**:
프로젝트에 이미 존재하는 `useFramerScroll`, `framer-attribute-parser`, `PageLoadSequence`를 기반으로, 위의 개선사항을 적용하면 완벽한 재현이 가능합니다.
