# NCO Web Downloader - Library Detection System

**Phase 1.2**: 웹페이지에서 사용 중인 JS 라이브러리 자동 감지 및 설치

---

## 개요

Library Detector는 웹사이트를 다운로드할 때 사용 중인 JavaScript 라이브러리를 자동으로 감지하고, NCO Animation Library Suite와 매핑하여 누락된 라이브러리를 자동으로 추가하는 시스템입니다.

## 주요 기능

### 1. 라이브러리 감지

다음 3가지 방법으로 라이브러리를 감지합니다:

- **Script Tag 분석**: HTML의 `<script src="...">` 태그에서 CDN URL 파싱
- **Inline Code 분석**: JavaScript 코드에서 라이브러리 사용 패턴 감지
- **Window Object 체크**: 브라우저 런타임에서 전역 객체 확인

### 2. 감지 가능한 라이브러리

#### 애니메이션 라이브러리
- **GSAP** (GreenSock Animation Platform)
  - Core
  - ScrollTrigger
  - Draggable
  - Flip
  - MotionPath
  - TextPlugin
- **Lottie** (Bodymovin)
- **Anime.js**
- **Velocity.js**

#### 스크롤 라이브러리
- **Lenis** Smooth Scroll
- **Locomotive Scroll**
- **ScrollMagic**
- **AOS** (Animate On Scroll)

#### 프레임워크
- **React** + React DOM
- **Vue.js**
- **Angular**
- **Svelte**

#### 기타
- **jQuery**
- **Webflow**
- **Three.js**
- **Swiper**
- **Barba.js**

### 3. NCO Animation Library Suite 매핑

감지된 라이브러리를 NCO Suite에서 제공하는 CDN 라이브러리와 자동 매핑합니다:

| 감지된 라이브러리 | NCO Suite 라이브러리 | 버전 |
|-----------------|-------------------|------|
| GSAP | GSAP Core | 3.12.5 |
| ScrollTrigger | GSAP ScrollTrigger | 3.12.5 |
| jQuery | jQuery | 3.7.1 |
| Lottie | Lottie Web | 5.12.2 |
| Webflow | Webflow.js | latest |

### 4. 호환성 평가

각 라이브러리의 호환성을 4단계로 평가합니다:

- **compatible**: NCO Suite와 완벽 호환
- **partial**: 부분 호환 (수동 설정 필요)
- **incompatible**: 호환 불가 (프레임워크 기반 앱)
- **unknown**: 알 수 없음

### 5. 자동 조치

호환성 평가 결과에 따라 자동 조치를 결정합니다:

- **use-existing**: 기존 라이브러리 사용
- **add-cdn**: NCO Suite CDN 추가
- **upgrade-version**: 버전 업그레이드 권장
- **manual-install**: 수동 설치 필요
- **not-supported**: 지원하지 않음

### 6. 버전 충돌 감지

감지된 버전과 NCO Suite 권장 버전을 비교하여 충돌을 감지합니다:

- **warning**: Minor 버전 차이 (호환 가능)
- **error**: Major 버전 차이 (호환성 문제 가능)

---

## 사용법

### 기본 사용

```typescript
import { detectLibraries } from './library-detector';

const html = `
  <!DOCTYPE html>
  <html>
    <head>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
    </head>
    <body></body>
  </html>
`;

const result = detectLibraries({ html });

console.log('Detected:', result.detected.length, 'libraries');
console.log('Summary:', result.summary);
```

### 인라인 코드 분석

```typescript
const html = '<html><body></body></html>';
const js = `
  gsap.to('.box', { x: 100 });
  lottie.loadAnimation({ path: 'animation.json' });
`;

const result = detectLibraries({ html, js });
```

### Window 객체 체크 (브라우저)

```typescript
const windowObjects = ['gsap', 'jQuery', 'lottie'];

const result = detectLibraries({
  html,
  windowObjects
});
```

### CDN 스크립트 자동 추가

```typescript
import { detectLibraries, injectCDNScripts } from './library-detector';

const result = detectLibraries({ html, js });

if (result.cdnScriptTags.length > 0) {
  const updatedHtml = injectCDNScripts(html, result.cdnScriptTags);
  // updatedHtml에 CDN 스크립트가 자동 삽입됨
}
```

### 리포트 생성

```typescript
import { detectLibraries, generateDetectionReport } from './library-detector';

const result = detectLibraries({ html, js });
const report = generateDetectionReport(result);

console.log(report);
```

출력 예시:

```
=== NCO Web Downloader - Library Detection Report ===

📊 Summary:
  - Total libraries detected: 3
  - Compatible with NCO Suite: 3
  - Needs addition: 1
  - Incompatible: 0

🔍 Detected Libraries:
  - GSAP (GreenSock Animation Platform) (v3.12.5) [script-tag, 95%]
    URL: https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js
  - GSAP ScrollTrigger (v3.12.5) [script-tag, 95%]
    URL: https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js
  - jQuery (v3.7.1) [script-tag, 95%]
    URL: https://code.jquery.com/jquery-3.7.1.min.js

🔧 Recommendations:
  - GSAP (GreenSock Animation Platform):
    Action: use-existing
    Compatibility: compatible
    Note: 기존 GSAP 사용 (버전: 3.12.5)
  - GSAP ScrollTrigger:
    Action: use-existing
    Compatibility: compatible
  - jQuery:
    Action: use-existing
    Compatibility: compatible
    Note: 기존 jQuery 사용

⚠️  Missing Recommended Libraries:
  - GSAP ScrollToPlugin (v3.12.5)

📦 Generated CDN Script Tags:
  <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollToPlugin.min.js"></script>
```

---

## API Reference

### `detectLibraries(options)`

웹페이지에서 라이브러리를 감지합니다.

**Parameters:**

```typescript
{
  html: string;           // HTML 코드 (필수)
  js?: string;            // JavaScript 코드 (선택)
  windowObjects?: string[]; // 브라우저 전역 객체 목록 (선택)
}
```

**Returns:**

```typescript
interface LibraryDetectionResult {
  detected: DetectedLibrary[];      // 감지된 라이브러리 목록
  mappings: LibraryMapping[];       // NCO Suite 매핑
  missing: CdnLibrary[];            // 누락된 권장 라이브러리
  cdnScriptTags: string[];          // 생성할 CDN 스크립트 태그
  versionConflicts: Array<{...}>;   // 버전 충돌 경고
  summary: {                        // 요약 통계
    totalDetected: number;
    compatible: number;
    needsAddition: number;
    incompatible: number;
  };
}
```

### `generateDetectionReport(result)`

사람이 읽을 수 있는 리포트를 생성합니다.

**Parameters:**
- `result: LibraryDetectionResult` - 감지 결과

**Returns:**
- `string` - 포맷된 리포트 텍스트

### `injectCDNScripts(html, scriptTags)`

HTML에 CDN 스크립트 태그를 자동 삽입합니다.

**Parameters:**
- `html: string` - 원본 HTML
- `scriptTags: string[]` - 삽입할 스크립트 태그 배열

**Returns:**
- `string` - 업데이트된 HTML

**삽입 위치:**
1. `</head>` 태그 직전 (권장)
2. `<body>` 태그 직후 (head가 없을 경우)

---

## 타입 정의

### `LibraryType`

```typescript
type LibraryType =
  | 'gsap'
  | 'gsap-scrolltrigger'
  | 'gsap-draggable'
  | 'lenis'
  | 'lottie'
  | 'jquery'
  | 'webflow'
  | 'react'
  | 'vue'
  // ... 기타
```

### `DetectedLibrary`

```typescript
interface DetectedLibrary {
  type: LibraryType;
  name: string;
  version?: string;
  cdnUrl?: string;
  localPath?: string;
  detectionMethod: 'script-tag' | 'inline-code' | 'window-object' | 'npm-package';
  confidence: number; // 0-1
  metadata?: Record<string, unknown>;
}
```

### `LibraryMapping`

```typescript
interface LibraryMapping {
  detected: DetectedLibrary;
  ncoLibrary?: CdnLibrary;
  compatibility: 'compatible' | 'partial' | 'incompatible' | 'unknown';
  action: 'use-existing' | 'add-cdn' | 'upgrade-version' | 'manual-install' | 'not-supported';
  recommendation?: string;
}
```

---

## 감지 패턴

### GSAP

**Script Tags:**
```
https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js
https://unpkg.com/gsap@3.12.5/dist/gsap.min.js
```

**Code Patterns:**
```javascript
gsap.to('.element', { x: 100 });
gsap.from('.element', { opacity: 0 });
gsap.timeline().to(...);
TweenMax.to(...);
```

**Window Objects:**
```javascript
window.gsap
window.GSAP
window.GreenSockGlobals
```

### jQuery

**Script Tags:**
```
https://code.jquery.com/jquery-3.7.1.min.js
https://ajax.googleapis.com/ajax/libs/jquery/3.7.1/jquery.min.js
```

**Code Patterns:**
```javascript
$('.element').fadeIn();
jQuery('.element').animate(...);
```

**Window Objects:**
```javascript
window.jQuery
window.$
```

### Lottie

**Script Tags:**
```
https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js
```

**Code Patterns:**
```javascript
lottie.loadAnimation({ ... });
bodymovin.loadAnimation({ ... });
```

**Window Objects:**
```javascript
window.lottie
window.bodymovin
```

---

## 통합 예시

### Web Downloader Plugin 통합

```typescript
import { detectLibraries, injectCDNScripts, generateDetectionReport } from './library-detector';

// vite-web-downloader-plugin.ts 내부
async function processDownloadedSite(html: string, js: string) {
  // 1. 라이브러리 감지
  const detection = detectLibraries({ html, js });

  // 2. 리포트 생성
  const report = generateDetectionReport(detection);
  console.log(report);

  // 3. 호환성 체크
  if (detection.summary.incompatible > 0) {
    console.warn('⚠️  Incompatible libraries detected');
    // 프레임워크 기반 앱은 별도 처리
    return { html, report, needsManualMigration: true };
  }

  // 4. CDN 스크립트 자동 추가
  let updatedHtml = html;
  if (detection.cdnScriptTags.length > 0) {
    updatedHtml = injectCDNScripts(html, detection.cdnScriptTags);
    console.log(`✅ Added ${detection.cdnScriptTags.length} CDN scripts`);
  }

  // 5. 버전 충돌 경고
  if (detection.versionConflicts.length > 0) {
    detection.versionConflicts.forEach(conflict => {
      console.warn(`⚠️  Version conflict: ${conflict.library}`);
    });
  }

  return {
    html: updatedHtml,
    report,
    needsManualMigration: false
  };
}
```

---

## 제한사항

### 1. 감지 불가 케이스

- **번들된 코드**: Webpack/Vite로 번들된 코드는 난독화되어 감지 어려움
- **동적 로딩**: `import()` 동적 로딩은 런타임에만 확인 가능
- **Private CDN**: 커스텀 CDN은 패턴 매칭 실패 가능

### 2. 호환성 제한

- **React/Vue/Angular**: 프레임워크 기반 앱은 변환 불가 (별도 마이그레이션 필요)
- **Lenis/Locomotive**: Smooth scroll 라이브러리는 수동 설치 필요

### 3. 버전 호환성

- **Major 버전 차이**: 메이저 버전이 다르면 API 호환성 문제 가능
- **Breaking Changes**: 라이브러리별 Breaking Changes는 수동 확인 필요

---

## 향후 개선 방향

### Phase 1.3 (계획)

- [ ] **번들 분석기**: Webpack/Vite 번들에서 라이브러리 추출
- [ ] **동적 로딩 감지**: `import()` 문 파싱
- [ ] **커스텀 패턴 등록**: 사용자 정의 라이브러리 패턴 추가
- [ ] **자동 마이그레이션**: 호환되지 않는 라이브러리 자동 변환

### Phase 2.0 (미래)

- [ ] **AI 기반 감지**: LLM을 활용한 코드 패턴 인식
- [ ] **실시간 브라우저 분석**: Playwright로 런타임 객체 수집
- [ ] **의존성 그래프**: 라이브러리 간 의존성 시각화
- [ ] **성능 최적화**: 중복 라이브러리 제거, Tree Shaking

---

## 라이센스

NCO Dashboard - MIT License

## 기여

버그 리포트 및 기능 제안은 GitHub Issues에 등록해주세요.

---

**Last Updated**: 2025-12-25
**Version**: 1.2.0
