# Stagger Animation Guide

## 개요
NCO Web Downloader에 Framer Motion의 `staggerChildren` 효과를 CSS로 구현한 stagger 애니메이션 시스템이 추가되었습니다.

## 기능
- **자동 순차 애니메이션**: 컨테이너 내 자식 요소들이 순차적으로 나타남
- **nth-child 기반**: CSS만으로 최대 30개 요소의 순차 딜레이 지원
- **커스텀 딜레이**: `data-stagger-delay` 속성으로 개별 딜레이 조절
- **애니메이션 방향**: 좌/우/상/하/스케일 다양한 애니메이션 지원
- **속도 조절**: fast/slow 클래스로 애니메이션 속도 변경

## 사용 방법

### 1. 기본 사용 (자동 감지)
Framer Motion의 staggerChildren 속성을 사용한 컨테이너는 자동으로 CSS로 변환됩니다:

```jsx
// 원본 Framer Motion 코드
<motion.div
  variants={{
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.1 }
    }
  }}
>
  <motion.div variants={itemVariants}>Item 1</motion.div>
  <motion.div variants={itemVariants}>Item 2</motion.div>
  <motion.div variants={itemVariants}>Item 3</motion.div>
</motion.div>
```

다운로드 후 자동 생성되는 CSS:
```css
/* animations.css에 자동 포함됨 */
.nco-stagger-container > *:nth-child(1) { animation-delay: 0s; }
.nco-stagger-container > *:nth-child(2) { animation-delay: 0.1s; }
.nco-stagger-container > *:nth-child(3) { animation-delay: 0.2s; }
/* ... 최대 30개 */
```

### 2. 수동 클래스 적용
다운로드된 HTML을 수정하여 stagger 효과 추가:

```html
<!-- 기본 fade-in-up 애니메이션 -->
<div class="nco-stagger-container">
  <div>Item 1</div>  <!-- 0s delay -->
  <div>Item 2</div>  <!-- 0.1s delay -->
  <div>Item 3</div>  <!-- 0.2s delay -->
</div>

<!-- data 속성 사용 -->
<div data-stagger-container>
  <div>Item 1</div>
  <div>Item 2</div>
  <div>Item 3</div>
</div>
```

### 3. 애니메이션 방향 변경
```html
<!-- 왼쪽에서 나타나기 -->
<div class="nco-stagger-container nco-stagger-left">
  <div>Item 1</div>
  <div>Item 2</div>
</div>

<!-- 오른쪽에서 나타나기 -->
<div class="nco-stagger-container nco-stagger-right">
  <div>Item 1</div>
  <div>Item 2</div>
</div>

<!-- 아래에서 나타나기 -->
<div class="nco-stagger-container nco-stagger-down">
  <div>Item 1</div>
  <div>Item 2</div>
</div>

<!-- 스케일 애니메이션 -->
<div class="nco-stagger-container nco-stagger-scale">
  <div>Item 1</div>
  <div>Item 2</div>
</div>
```

### 4. 속도 조절
```html
<!-- 빠른 애니메이션 (0.3s) -->
<div class="nco-stagger-container nco-stagger-fast">
  <div>Item 1</div>
  <div>Item 2</div>
</div>

<!-- 느린 애니메이션 (1.2s) -->
<div class="nco-stagger-container nco-stagger-slow">
  <div>Item 1</div>
  <div>Item 2</div>
</div>
```

### 5. 커스텀 딜레이
```html
<!-- 개별 요소에 커스텀 딜레이 지정 -->
<div class="nco-stagger-container">
  <div data-stagger-delay="0">즉시 표시</div>
  <div data-stagger-delay="0.2">0.2초 후</div>
  <div data-stagger-delay="0.5">0.5초 후</div>
</div>
```

지원되는 딜레이 값: `0`, `0.05`, `0.1`, `0.15`, `0.2`, `0.3`, `0.5`

## 자동 감지 대상
다음 요소들은 자동으로 stagger 애니메이션이 적용됩니다:

- `.nco-stagger-container` 클래스를 가진 요소
- `[data-stagger-container]` 속성을 가진 요소
- `[data-framer-component-type*="Stack"]` 속성을 가진 Framer Stack 컴포넌트
- `class*="grid"` - grid 레이아웃 컨테이너
- `class*="flex"` - flex 레이아웃 컨테이너

## 애니메이션 종류

| 애니메이션 | 클래스 | 효과 |
|---------|-------|------|
| Fade In Up (기본) | `.nco-stagger-container` | 아래→위로 페이드인 |
| Fade In Left | `.nco-stagger-left` | 왼쪽→오른쪽 |
| Fade In Right | `.nco-stagger-right` | 오른쪽→왼쪽 |
| Fade In Down | `.nco-stagger-down` | 위→아래 |
| Scale In | `.nco-stagger-scale` | 작게→크게 |

## 기술 상세

### CSS 생성 로직
`vite-web-downloader-plugin.ts` (라인 2420~2490):

1. **nth-child 셀렉터**: 최대 30개 자식 요소에 0.1s 간격으로 딜레이 적용
2. **data 속성 오버라이드**: `data-stagger-delay`로 개별 조정 가능
3. **방향 변형**: 클래스로 애니메이션 종류 변경
4. **속도 조절**: `animation-duration` 오버라이드

### 생성 파일
- `animations.css`: 모든 stagger 애니메이션 CSS 포함
- `framer-complete.css`: 전체 Framer 스타일 (stagger 포함)

## 예제

### 카드 그리드
```html
<div class="nco-stagger-container nco-stagger-scale">
  <div class="card">Card 1</div>
  <div class="card">Card 2</div>
  <div class="card">Card 3</div>
  <div class="card">Card 4</div>
</div>
```

### 리스트 아이템
```html
<ul class="nco-stagger-container nco-stagger-left nco-stagger-fast">
  <li>Item 1</li>
  <li>Item 2</li>
  <li>Item 3</li>
</ul>
```

### 네비게이션 메뉴
```html
<nav data-stagger-container>
  <a href="#" data-stagger-delay="0">Home</a>
  <a href="#" data-stagger-delay="0.1">About</a>
  <a href="#" data-stagger-delay="0.2">Contact</a>
</nav>
```

## 제한사항
- 최대 30개 자식 요소까지 자동 딜레이 지원
- 31개 이상은 마지막 딜레이(2.9s)가 반복 적용됨
- 중첩된 stagger 컨테이너는 각각 독립적으로 동작

## 호환성
- 모든 모던 브라우저 지원 (CSS animations 지원 필요)
- IE11 미지원 (CSS animations forwards 미지원)
- Framer Motion v6+ 호환

## 관련 파일
- `/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts` (라인 2420~2490)
- `downloads/{task-id}/css/animations.css`
- `downloads/{task-id}/css/framer-complete.css`
