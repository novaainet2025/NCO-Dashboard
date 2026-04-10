# NCO Web Downloader Verification Rules

**Priority**: P1 - HIGH
**Scope**: Web Downloader 모듈 및 관련 작업
**Last Updated**: 2026-01-20

---

## 1. 다운로드 검증 필수 규칙

### 1.1 3계층 검증 필수

```
✅ 필수:
- 모든 다운로드 완료 후 3계층 검증 실행
- Layer 1: 정적 분석 (CSS, JS 라이브러리)
- Layer 2: 동적 분석 (transform, opacity, timeline)
- Layer 3: 시각적 분석 (스크린샷, 픽셀 diff)

❌ 금지:
- 검증 없이 다운로드 완료 선언
- 부분 검증만으로 통과 처리
- 시각적 검증 스킵
```

### 1.2 검증 점수 기준

| 점수 | 상태 | 조치 |
|------|------|------|
| 95-100% | `pass` | 완료 처리 가능 |
| 80-94% | `warning` | 수정 후 재검증 |
| 0-79% | `fail` | 자동 수정 또는 수동 개입 |

### 1.3 iframe 프리뷰 헤더 정합성 (필수)

```
✅ 필수:
- 프리뷰 응답은 메인 앱의 COOP/COEP 정책과 반드시 정합
- COOP: same-origin, COEP: credentialless 고정
- CORP: cross-origin 설정으로 리소스 차단 방지

❌ 금지:
- 프리뷰 응답에 COOP/COEP = unsafe-none 강제
- 프리뷰 응답에서 COOP/COEP 제거로 브라우저 기본값 의존
```

---

## 2. 검증 API 사용법

### 2.1 빠른 비교 (필수)

```typescript
// 다운로드 완료 후 반드시 실행
const result = await fetch('/api/downloader/quick-compare', {
  method: 'POST',
  body: JSON.stringify({
    originalUrl: 'https://example.com',
    localUrl: 'http://localhost:3003',
    scrollPositions: [0, 500, 1000]
  })
});
```

### 2.2 전체 비교 (권장)

```typescript
// 복잡한 애니메이션 사이트
const result = await fetch('/api/downloader/animation-compare', {
  method: 'POST',
  body: JSON.stringify({
    originalUrl: 'https://example.com',
    localUrl: 'http://localhost:3003',
    options: {
      captureVideo: true,
      pixelThreshold: 0.05
    }
  })
});
```

---

## 3. 자동 수정 규칙

### 3.1 감지 가능한 문제

| 문제 | 자동 수정 | 방법 |
|------|----------|------|
| Lenis 중복 정의 | ✅ | 중복 제거 |
| GSAP 플러그인 미등록 | ✅ | 자동 등록 |
| ScrollTrigger 미작동 | ✅ | 초기화 코드 주입 |
| 외부 리소스 404 | ✅ | 로컬 경로 변환 |
| CSS 변수 미정의 | ✅ | 폴백 값 주입 |

### 3.2 수동 개입 필요

| 문제 | 조치 |
|------|------|
| 동적 데이터 의존 | API 모킹 필요 |
| 인증 필요 콘텐츠 | 수동 처리 |
| Canvas/WebGL | 커스텀 핸들러 |

---

## 4. 애니메이션 라이브러리 지원

### 4.1 자동 주입 라이브러리

```typescript
// NCO Animation Library Suite
import { generateAnimationSuite } from '@/lib/web-downloader/animation-libraries';

const libraries = {
  jQuery: '3.7.1',
  GSAP: '3.12.5',
  ScrollTrigger: '3.12.5',
  Lottie: '5.12.2',
  FramerMotion: 'polyfill',
  WebflowIX2: 'engine',
  Lenis: '1.x'
};
```

### 4.2 라이브러리 우선순위

```
1. 원본 사이트 라이브러리 유지
2. 누락된 경우 NCO 라이브러리 주입
3. 충돌 시 NCO 버전 우선
```

---

## 5. CLI 명령어

```bash
# 다운로드 후 검증
/nco-compare-animation <original-url> <local-url>

# 빠른 검증
/nco-compare-animation https://example.com http://localhost:3003 --quick

# 전체 검증 (비디오 포함)
/nco-compare-animation https://example.com http://localhost:3003 --full --video

# 특정 스크롤 위치
/nco-compare-animation https://example.com http://localhost:3003 --scroll 0,300,600,900
```

---

## 6. E2E 테스트 실행

```bash
# 전체 검증 테스트
npm run animation:compare:test

# 브라우저에서 디버깅
npm run animation:compare:test:headed

# 특정 테스트만
npx playwright test animation-comparison.spec.ts
```

---

## 7. 보고서 형식

```json
{
  "comparisonId": "compare-123",
  "timestamp": "2025-12-25T12:00:00Z",
  "original": "https://example.com",
  "local": "http://localhost:3003",
  "layers": {
    "static": { "score": 100, "details": {...} },
    "dynamic": { "score": 98, "details": {...} },
    "visual": { "score": 100, "details": {...} }
  },
  "overallScore": 99.3,
  "status": "pass",
  "issues": [],
  "autoFixes": []
}
```

---

## 8. 체크리스트

### 다운로드 전
- [ ] 원본 URL 접근 가능 확인
- [ ] 로컬 서버 포트 확인
- [ ] 저장 디렉토리 권한 확인

### 다운로드 후
- [ ] 3계층 검증 실행
- [ ] 점수 95% 이상 확인
- [ ] 이슈 로그 확인
- [ ] 스크린샷 비교 확인

### 마이그레이션 전
- [ ] 컴포넌트 추출 완료
- [ ] Next.js 호환성 확인
- [ ] 빌드 테스트 통과

---

*NCO Web Downloader v1.0*
*이 규칙은 모든 다운로드 작업에 적용됩니다.*
