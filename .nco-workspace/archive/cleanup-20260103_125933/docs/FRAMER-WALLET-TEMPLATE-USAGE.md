# Framer Wallet Template 애니메이션 사용 가이드

> **실전 사용 예제와 빠른 시작 가이드**

---

## 🚀 빠른 시작

### 1. CSS 파일 임포트

```typescript
// main.tsx 또는 App.tsx
import '@/lib/framer/framer-animations.css';
```

### 2. 기본 사용 예제

```tsx
import { FramerScrollSection } from '@/lib/framer/wallet-template-animations';

function MyComponent() {
  return (
    <FramerScrollSection
      config={{
        startOffset: 200,
        properties: ['opacity', 'y'],
        valueRange: { from: 0, to: 1 },
      }}
    >
      <h2>스크롤하면 나타나는 섹션</h2>
    </FramerScrollSection>
  );
}
```

---

## 📚 컴포넌트 API 레퍼런스

### `FramerScrollSection`

스크롤에 반응하는 섹션 컴포넌트입니다.

```tsx
<FramerScrollSection
  config={{
    startOffset?: number;        // 시작 오프셋 (기본: 0)
    endOffset?: number;          // 종료 오프셋 (기본: 0)
    properties?: Array<          // 애니메이션 속성
      'opacity' | 'x' | 'y' | 'scale' | 'rotate' | 'blur'
    >;
    valueRange?: {               // 값 범위
      from: number;
      to: number;
    };
    ease?: [number, number, number, number]; // 이징 함수
    clamp?: boolean;             // 값 클램핑 (기본: true)
  }}
  className?: string;
>
  {children}
</FramerScrollSection>
```

**예제:**

```tsx
// 페이드 인 + 슬라이드 업
<FramerScrollSection
  config={{
    startOffset: 200,
    properties: ['opacity', 'y'],
    valueRange: { from: 0, to: 1 },
  }}
>
  <h2>제목</h2>
</FramerScrollSection>

// 스케일 + 블러
<FramerScrollSection
  config={{
    properties: ['scale', 'blur'],
    valueRange: { from: 0.8, to: 1 },
  }}
>
  <img src="image.jpg" />
</FramerScrollSection>
```

### `FramerEntranceElement`

페이지 로드 시 나타나는 요소입니다.

```tsx
<FramerEntranceElement
  config={{
    delay?: number;              // 지연 시간 (ms)
    duration?: number;           // 지속 시간 (초)
    initial?: TransformValues;   // 초기 상태
    animate?: TransformValues;   // 최종 상태
  }}
  className?: string;
>
  {children}
</FramerEntranceElement>
```

**예제:**

```tsx
<FramerEntranceElement
  config={{
    delay: 300,
    duration: 0.8,
    initial: { opacity: 0, y: 50 },
    animate: { opacity: 1, y: 0 },
  }}
>
  <p>페이지 로드 후 나타나는 텍스트</p>
</FramerEntranceElement>
```

### `FramerStaggerContainer`

자식 요소들이 순차적으로 나타나는 컨테이너입니다.

```tsx
<FramerStaggerContainer
  staggerDelay={0.1}  // 각 요소 간 지연 (초)
  className?: string
>
  {childrenArray}
</FramerStaggerContainer>
```

**예제:**

```tsx
<FramerStaggerContainer staggerDelay={0.1}>
  {items.map(item => (
    <div key={item.id}>{item.title}</div>
  ))}
</FramerStaggerContainer>
```

---

## 🎨 커스텀 훅 사용

### `useFramerScrollAnimation`

커스텀 스크롤 애니메이션을 만들 때 사용합니다.

```tsx
import { useFramerScrollAnimation } from '@/lib/framer/wallet-template-animations';

function CustomComponent() {
  const { ref, opacity, y, scale } = useFramerScrollAnimation({
    startOffset: 100,
    properties: ['opacity', 'y', 'scale'],
    valueRange: { from: 0, to: 1 },
  });
  
  return (
    <motion.div
      ref={ref}
      style={{ opacity, y, scale }}
    >
      커스텀 애니메이션
    </motion.div>
  );
}
```

### `useFramerEntranceAnimation`

커스텀 entrance 애니메이션을 만들 때 사용합니다.

```tsx
import { useFramerEntranceAnimation } from '@/lib/framer/wallet-template-animations';

function CustomEntrance() {
  const { ref, isVisible } = useFramerEntranceAnimation({
    delay: 500,
    duration: 0.6,
    initial: { opacity: 0, x: -50 },
    animate: { opacity: 1, x: 0 },
  });
  
  return (
    <div ref={ref}>
      {isVisible && <p>애니메이션 완료!</p>}
    </div>
  );
}
```

---

## 🔧 순수 JavaScript 사용 (Framer Motion 없이)

Framer Motion을 사용하지 않고 순수 JavaScript로 구현할 수도 있습니다.

```typescript
import { PureScrollAnimator } from '@/lib/framer/wallet-template-animations';

// 초기화
const animator = new PureScrollAnimator();

// 요소 등록
const element = document.querySelector('.my-element') as HTMLElement;
animator.register(element, {
  startOffset: 200,
  properties: ['opacity', 'y'],
  valueRange: { from: 0, to: 1 },
});

// 정리 (컴포넌트 언마운트 시)
animator.destroy();
```

---

## 📖 실전 예제

### 예제 1: Hero 섹션

```tsx
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

export function HeroSection() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  });
  
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 1], [0, -200]);
  
  return (
    <motion.section
      ref={ref}
      style={{ opacity, y }}
      className="min-h-screen flex items-center justify-center"
    >
      <h1 className="text-6xl font-bold">Welcome</h1>
    </motion.section>
  );
}
```

### 예제 2: 카드 그리드 (Stagger)

```tsx
import { FramerStaggerContainer } from '@/lib/framer/wallet-template-animations';
import { motion } from 'framer-motion';

export function CardGrid({ items }: { items: Item[] }) {
  return (
    <FramerStaggerContainer staggerDelay={0.1}>
      {items.map(item => (
        <motion.div
          key={item.id}
          className="card"
          whileHover={{ scale: 1.05 }}
        >
          <h3>{item.title}</h3>
        </motion.div>
      ))}
    </FramerStaggerContainer>
  );
}
```

### 예제 3: Parallax 배경

```tsx
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

export function ParallaxBackground() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  
  const backgroundY = useTransform(scrollYProgress, [0, 1], ['0%', '50%']);
  
  return (
    <section ref={containerRef} className="relative h-screen overflow-hidden">
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-blue-500 to-purple-500"
        style={{ y: backgroundY, scale: 1.2 }}
      />
      <div className="relative z-10">
        콘텐츠
      </div>
    </section>
  );
}
```

---

## 🎯 일반적인 패턴

### 패턴 1: 페이드 인 + 슬라이드 업

```tsx
<FramerScrollSection
  config={{
    properties: ['opacity', 'y'],
    valueRange: { from: 0, to: 1 },
  }}
>
  내용
</FramerScrollSection>
```

### 패턴 2: 스케일 인

```tsx
<FramerScrollSection
  config={{
    properties: ['opacity', 'scale'],
    valueRange: { from: 0.8, to: 1 },
  }}
>
  내용
</FramerScrollSection>
```

### 패턴 3: 블러 제거

```tsx
<FramerScrollSection
  config={{
    properties: ['blur'],
    valueRange: { from: 10, to: 0 },
  }}
>
  이미지
</FramerScrollSection>
```

---

## ⚡ 성능 최적화 팁

### 1. `will-change` 사용

```tsx
<motion.div
  style={{ willChange: 'transform, opacity' }}
>
  애니메이션 요소
</motion.div>
```

### 2. GPU 가속 강제

```tsx
<motion.div
  style={{ transform: 'translateZ(0)' }}
>
  요소
</motion.div>
```

### 3. Intersection Observer 활용

뷰포트 밖 요소는 애니메이션을 중지하여 성능을 향상시킵니다.

```tsx
// 자동으로 처리됨 (PureScrollAnimator 사용 시)
```

### 4. CSS 변수 사용

JavaScript-CSS 간 통신을 최소화합니다.

```css
.element {
  opacity: var(--framer-opacity);
  transform: translateY(var(--framer-y));
}
```

---

## 🐛 문제 해결

### 애니메이션이 작동하지 않을 때

1. **CSS 파일 임포트 확인**
   ```tsx
   import '@/lib/framer/framer-animations.css';
   ```

2. **요소가 뷰포트에 있는지 확인**
   - `startOffset`과 `endOffset` 값을 조정해보세요.

3. **브라우저 콘솔 확인**
   - 에러 메시지가 있는지 확인하세요.

### 성능 문제

1. **애니메이션 요소 수 줄이기**
   - 동시에 많은 요소를 애니메이션하지 마세요.

2. **`will-change` 제거**
   - 애니메이션이 끝나면 `will-change: auto`로 변경하세요.

3. **`transform`과 `opacity`만 사용**
   - 레이아웃 변경을 유발하는 속성은 피하세요.

---

## 📚 추가 리소스

- [Framer Motion 공식 문서](https://www.framer.com/motion/)
- [애니메이션 분석 문서](./FRAMER-WALLET-TEMPLATE-ANALYSIS.md)
- [예제 컴포넌트](../src/components/framer/WalletTemplateExample.tsx)

---

**작성일**: 2025-01-28  
**버전**: 1.0.0
