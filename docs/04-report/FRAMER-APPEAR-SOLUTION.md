# Framer Appear 애니메이션 100% 시각적 일치 솔루션

## 문제 분석

### 현재 문제점

1. **Framer appear 애니메이션이 로컬에서 실행되지 않음**
   - 원본: `opacity: 0.001 → 1` 애니메이션
   - 로컬: 즉시 `opacity: 1` (애니메이션 없음)

2. **`__framer__appearAnimationsContent` 인라인 스크립트 미실행**
   - 스크립트는 다운로드되지만 파싱/실행되지 않음
   - IntersectionObserver 트리거 실패

3. **텍스트 렌더링 차이**
   - 로컬이 희미함 (font-smoothing 미적용)

## 해결책 구조

### 1. Framer 런타임 완벽 재현 (`framer-appear-executor.ts`)

**핵심 기능:**
- `__framer__appearAnimationsContent` 스크립트 파싱
- IntersectionObserver로 appear 트리거
- WAAPI (Web Animations API)로 GPU 가속 애니메이션
- 원본과 동일한 타이밍 및 easing 재현

**실행 순서:**
1. DOMContentLoaded 대기
2. 인라인 스크립트 데이터 파싱
3. 모든 `[data-framer-appear-id]` 요소 찾기
4. 초기 상태 강제 설정 (`opacity: 0.001`)
5. IntersectionObserver로 뷰포트 진입 감지
6. WAAPI로 애니메이션 실행

**주요 특징:**
- GPU 가속 최적화 (transform, opacity만 사용)
- 브레이크포인트별 variant 지원
- prefers-reduced-motion 지원
- 리사이즈 시 자동 재초기화

### 2. CSS-only 폴백 전략 (`framer-css-fallback.ts`)

**사용 시나리오:**
- JS 실행 실패 시 자동 폴백
- 성능 최적화 (CSS 애니메이션이 더 가벼움)
- 접근성 (prefers-reduced-motion)

**변환 과정:**
1. `__framer__appearAnimationsContent` 데이터 파싱
2. 각 컴포넌트별 `@keyframes` 생성
3. 초기 상태 CSS 규칙 생성
4. 브레이크포인트별 미디어 쿼리 적용

### 3. HTML 전처리 개선 (`vite-web-downloader-plugin.ts`)

**개선 사항:**

#### A. 초기 상태 강제 설정
```css
[data-framer-appear-id] {
  opacity: 0.001 !important; /* Framer 원본과 동일 */
  transition: none !important; /* executor가 제어 */
}
```

#### B. 텍스트 렌더링 최적화
```css
body, h1, h2, h3, h4, h5, h6, p, span, a, div {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  font-feature-settings: "kern" 1;
  font-kerning: normal;
}
```

#### C. Executor 스크립트 삽입
- `scripts/framer-appear-executor-inline.js`를 `</body>` 앞에 삽입
- 실행 순서 보장 (다른 스크립트보다 먼저 실행)

### 4. 로컬 HTTP 서버 최적화

**실행 환경 개선:**
- 스크립트 실행 순서 보장
- 인라인 스크립트 파싱 보장
- CORS 및 보안 정책 완화 (로컬 미리보기용)

## 구현 파일

### TypeScript 라이브러리
- `src/lib/framer-appear-executor.ts` - 실행 엔진
- `src/lib/framer-css-fallback.ts` - CSS 폴백 생성기

### 인라인 스크립트
- `scripts/framer-appear-executor-inline.js` - HTML에 삽입되는 실행 스크립트

### 플러그인 수정
- `vite-web-downloader-plugin.ts` - HTML 전처리 개선

## 사용 방법

### 1. 다운로드 시 옵션 설정

```typescript
const task = {
  url: 'https://example.framer.website',
  options: {
    preserveFramerRuntime: true, // 원본 런타임 보존 + executor 실행
    extractAnimations: true,      // 애니메이션 CSS 추출
  },
};
```

### 2. 로컬 미리보기

다운로드 후 자동으로:
1. 초기 상태 CSS 주입 (`opacity: 0.001`)
2. Executor 스크립트 삽입
3. 텍스트 렌더링 최적화 적용

### 3. 수동 실행 (디버깅용)

```javascript
// 브라우저 콘솔에서
window.framerAppearExecutor.initialize();
```

## 검증 체크리스트

### 시각적 일치 확인

- [ ] **초기 상태**: 모든 appear 요소가 `opacity: 0.001`로 시작
- [ ] **애니메이션**: 스크롤 시 부드럽게 `opacity: 0.001 → 1` 전환
- [ ] **타이밍**: 원본과 동일한 duration/delay/easing
- [ ] **텍스트**: 선명하게 렌더링 (희미하지 않음)
- [ ] **브레이크포인트**: 반응형 variant 정확히 작동

### 기술적 검증

- [ ] `__framer__appearAnimationsContent` 스크립트 파싱 성공
- [ ] IntersectionObserver 정상 작동
- [ ] WAAPI 애니메이션 실행 확인
- [ ] GPU 가속 적용 (transform, opacity만 사용)
- [ ] prefers-reduced-motion 지원

## 성능 최적화

### GPU 가속
- `transform` 및 `opacity`만 애니메이션 (reflow 최소화)
- `will-change: transform, opacity` 힌트 적용
- 애니메이션 완료 후 `will-change` 제거

### 메모리 관리
- IntersectionObserver 자동 정리 (unobserve)
- 완료된 애니메이션 자동 취소
- 리사이즈 시 기존 애니메이션 정리 후 재초기화

## 문제 해결 가이드

### 애니메이션이 실행되지 않는 경우

1. **스크립트 파싱 실패**
   ```javascript
   // 콘솔에서 확인
   console.log(window.framerAppearExecutor.animationData);
   ```

2. **요소 선택 실패**
   ```javascript
   // appear 요소 확인
   document.querySelectorAll('[data-framer-appear-id]');
   ```

3. **IntersectionObserver 미작동**
   ```javascript
   // 수동 트리거
   window.framerAppearExecutor.initialize();
   ```

### 텍스트가 희미한 경우

1. **font-smoothing 미적용 확인**
   ```css
   -webkit-font-smoothing: antialiased;
   -moz-osx-font-smoothing: grayscale;
   ```

2. **폰트 로딩 확인**
   ```javascript
   document.fonts.ready.then(() => {
     console.log('Fonts loaded');
   });
   ```

## 참고 자료

- [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API)
- [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)
- [Framer Motion Documentation](https://www.framer.com/motion/)
