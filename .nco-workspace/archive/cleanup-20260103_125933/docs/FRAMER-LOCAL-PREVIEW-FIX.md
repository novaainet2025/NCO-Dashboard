# Framer 로컬 프리뷰 100% 시각적 일치 해결 방안

## 🔍 문제 분석

### 현재 문제점

1. **히어로 텍스트 미렌더링**: "Reimagine How You Interact With Bitcoin"이 로컬에서 표시되지 않음
2. **폰 목업 UI 희미함**: 원본보다 투명도/밝기가 낮게 표시됨
3. **Framer 런타임 JS 미실행**: 동적 스크립트 로딩이 실패

### 근본 원인

#### 1. 동적 스크립트 로딩 실패

```html
<!-- HTML에서 발견된 스크립트 태그 -->
<script async="" src="js/script" data-fid="..." data-no-nt=""></script>
```

**문제**: 확장자 없는 `js/script` 파일을 요청하지만, 실제 파일은 `js/script_main.QO5UVYE6.mjs`입니다.

**원인 분석**:
- Framer는 서버 사이드에서 `js/script` 요청을 받아 적절한 해시된 파일로 리다이렉트합니다
- 로컬 프리뷰 서버는 이 매핑을 처리하지 못함
- 결과적으로 React hydration이 실패하여 클라이언트 사이드 렌더링이 작동하지 않음

#### 2. SSR vs CSR 불일치

HTML에는 SSR된 콘텐츠가 포함되어 있지만:
- 히어로 텍스트: `hidden-jqs9bc` 클래스로 모바일에서 숨김 처리됨
- 폰 목업: 초기 opacity가 낮게 설정됨 (`opacity: 0.0265009`)

**문제**: JavaScript가 실행되지 않아:
- 브레이크포인트 기반 표시/숨김 로직이 작동하지 않음
- 애니메이션/인터랙션으로 인한 opacity 변경이 발생하지 않음

#### 3. 모듈 해시 불일치

Framer는 빌드 시 파일명에 해시를 추가합니다:
- `script_main.QO5UVYE6.mjs` (해시: `QO5UVYE6`)
- 원본 서버는 동적으로 올바른 파일을 매핑하지만, 로컬에서는 이 정보가 없음

---

## ✅ 해결 방안

### 방안 1: 스크립트 경로 자동 매핑 (권장)

**핵심 아이디어**: `js/script` 요청을 받으면 `js/` 폴더에서 `script_main.*.mjs` 파일을 자동으로 찾아 서빙

#### 구현 단계

1. **프리뷰 서버에 스크립트 매핑 로직 추가**

```typescript
// vite-web-downloader-plugin.ts의 프리뷰 핸들러 수정

// js/script 요청 처리
if (decodedFileName === 'js/script' || decodedFileName.endsWith('/js/script')) {
  // js 폴더에서 script_main.*.mjs 파일 찾기
  const jsDir = path.join(task.saveDir, 'js');
  const jsFiles = await fs.readdir(jsDir);
  const scriptMainFile = jsFiles.find(f => 
    f.startsWith('script_main.') && f.endsWith('.mjs')
  );
  
  if (scriptMainFile) {
    const filePath = path.join(jsDir, scriptMainFile);
    const fileBuffer = await fs.readFile(filePath);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    return res.end(fileBuffer);
  }
}
```

2. **HTML에서 스크립트 경로 자동 수정**

```typescript
// HTML 변환 시 스크립트 태그 수정
html = html.replace(
  /<script\s+([^>]*?)src=["']js\/script["']([^>]*?)>/gi,
  (match, before, after) => {
    // script_main.*.mjs 파일 찾기
    const scriptMainFile = findScriptMainFile(task.saveDir);
    if (scriptMainFile) {
      return `<script ${before}src="/api/downloader/preview/${taskId}/js/${scriptMainFile}"${after}>`;
    }
    return match;
  }
);
```

**장점**:
- ✅ 최소한의 변경으로 문제 해결
- ✅ Framer의 동적 로딩 메커니즘과 호환
- ✅ 다른 해시된 파일도 자동 처리 가능

**단점**:
- ⚠️ Framer 업데이트 시 파일명 패턴 변경 가능성

---

### 방안 2: Framer 런타임 완전 재현

**핵심 아이디어**: Framer의 서버 사이드 스크립트 매핑 로직을 완전히 재현

#### 구현 단계

1. **스크립트 매핑 파일 생성**

다운로드 시 `js/script` → 실제 파일 매핑을 JSON으로 저장:

```typescript
// 다운로드 완료 시 매핑 파일 생성
const scriptMapping = {
  'js/script': 'js/script_main.QO5UVYE6.mjs',
  'js/chunk-*': 'js/chunk-*.mjs', // 와일드카드 패턴
};

await fs.writeFile(
  path.join(task.saveDir, '.framer-mapping.json'),
  JSON.stringify(scriptMapping, null, 2)
);
```

2. **프리뷰 서버에서 매핑 파일 로드**

```typescript
// 프리뷰 요청 시 매핑 파일 읽기
const mappingPath = path.join(task.saveDir, '.framer-mapping.json');
let scriptMapping = {};
try {
  scriptMapping = JSON.parse(await fs.readFile(mappingPath, 'utf-8'));
} catch {}

// js/script 요청 처리
if (decodedFileName in scriptMapping) {
  const actualFile = scriptMapping[decodedFileName];
  const filePath = path.join(task.saveDir, actualFile);
  // 파일 서빙...
}
```

**장점**:
- ✅ 정확한 매핑 보장
- ✅ 확장 가능한 구조

**단점**:
- ⚠️ 다운로드 프로세스 수정 필요
- ⚠️ 추가 파일 관리 필요

---

### 방안 3: HTML 사전 변환 (가장 확실)

**핵심 아이디어**: 다운로드 시점에 HTML의 모든 스크립트 경로를 실제 파일명으로 변환

#### 구현 단계

1. **다운로드 완료 후 HTML 변환**

```typescript
// processPage 함수에서 HTML 저장 전 변환
async function fixScriptPaths(html: string, saveDir: string): Promise<string> {
  const jsDir = path.join(saveDir, 'js');
  const jsFiles = await fs.readdir(jsDir);
  
  // script_main.*.mjs 찾기
  const scriptMain = jsFiles.find(f => f.startsWith('script_main.') && f.endsWith('.mjs'));
  
  if (scriptMain) {
    // js/script → 실제 파일명으로 변환
    html = html.replace(
      /src=["']js\/script["']/g,
      `src="js/${scriptMain}"`
    );
  }
  
  // chunk 파일들도 매핑
  const chunkFiles = jsFiles.filter(f => f.startsWith('chunk-') && f.endsWith('.mjs'));
  // 정규식으로 chunk 파일 참조 찾아서 변환...
  
  return html;
}
```

2. **프리뷰 서버는 변환된 HTML 그대로 서빙**

**장점**:
- ✅ 프리뷰 서버 로직 단순화
- ✅ 정적 파일로 완전히 작동
- ✅ 디버깅 용이

**단점**:
- ⚠️ 다운로드 프로세스 수정 필요
- ⚠️ HTML 파일이 원본과 달라짐

---

### 방안 4: 브레이크포인트 및 애니메이션 폴백 (보완)

**핵심 아이디어**: JavaScript가 실패해도 최소한의 시각적 일치를 위한 CSS 폴백 제공

#### 구현 단계

1. **CSS로 브레이크포인트 처리**

```css
/* hidden-jqs9bc 클래스: 모바일에서 숨김 */
@media (max-width: 809px) {
  .hidden-jqs9bc {
    display: none !important;
  }
}

/* hidden-1niqwpz 클래스: 태블릿에서 숨김 */
@media (min-width: 810px) and (max-width: 1199px) {
  .hidden-1niqwpz {
    display: none !important;
  }
}
```

2. **초기 opacity 조정**

```css
/* 폰 목업 초기 opacity 증가 (JavaScript 없이도 보이도록) */
.framer-1xzddvr-container {
  opacity: 1 !important; /* 원본: opacity: 1이지만 JS로 조정됨 */
}

.framer-49url6,
.framer-3p2y9m,
.framer-g39bc7,
.framer-14uqovu {
  opacity: 0.5 !important; /* 원본보다 높게 설정하여 보이도록 */
}
```

**장점**:
- ✅ JavaScript 실패 시에도 기본 렌더링 보장
- ✅ 빠른 구현 가능

**단점**:
- ⚠️ 완전한 일치는 불가능 (애니메이션 등)
- ⚠️ 원본과 시각적 차이 존재

---

## 🎯 권장 구현 순서

### Phase 1: 즉시 적용 (방안 1)

1. 프리뷰 서버에 `js/script` → `script_main.*.mjs` 자동 매핑 추가
2. HTML 변환 시 스크립트 경로 수정
3. 테스트 및 검증

**예상 효과**: 히어로 텍스트 및 기본 렌더링 복구

### Phase 2: 보완 (방안 4)

1. CSS 폴백 추가로 브레이크포인트 처리
2. 초기 opacity 조정
3. 시각적 비교 테스트

**예상 효과**: JavaScript 실패 시에도 기본 시각적 일치

### Phase 3: 완전성 (방안 2 또는 3)

1. 스크립트 매핑 파일 생성 또는 HTML 사전 변환
2. 모든 동적 경로 처리
3. 완전한 시각적 일치 달성

**예상 효과**: 100% 시각적 일치

---

## 🔧 구체적 구현 코드

### 1. 프리뷰 서버 스크립트 매핑 추가

```typescript
// vite-web-downloader-plugin.ts의 프리뷰 핸들러에 추가

// js/script 요청 처리 함수
async function resolveScriptPath(
  requestedPath: string,
  saveDir: string
): Promise<string | null> {
  // js/script 요청인 경우
  if (requestedPath === 'js/script' || requestedPath.endsWith('/js/script')) {
    const jsDir = path.join(saveDir, 'js');
    try {
      const jsFiles = await fs.readdir(jsDir);
      // script_main.*.mjs 파일 찾기
      const scriptMain = jsFiles.find(f => 
        f.startsWith('script_main.') && f.endsWith('.mjs')
      );
      if (scriptMain) {
        return path.join(jsDir, scriptMain);
      }
    } catch (e) {
      console.error('[Preview] Failed to resolve script:', e);
    }
  }
  
  // chunk 파일 매핑 (예: chunk-TGATQRQ3.mjs)
  const chunkMatch = requestedPath.match(/js\/chunk-([^\/]+)/);
  if (chunkMatch) {
    const chunkName = chunkMatch[1];
    const jsDir = path.join(saveDir, 'js');
    try {
      const jsFiles = await fs.readdir(jsDir);
      const chunkFile = jsFiles.find(f => 
        f.startsWith(`chunk-${chunkName}`) && f.endsWith('.mjs')
      );
      if (chunkFile) {
        return path.join(jsDir, chunkFile);
      }
    } catch (e) {
      console.error('[Preview] Failed to resolve chunk:', e);
    }
  }
  
  return null;
}

// 프리뷰 핸들러에서 사용
if (fileName) {
  const resolvedPath = await resolveScriptPath(decodedFileName, task.saveDir);
  if (resolvedPath) {
    const fileBuffer = await fs.readFile(resolvedPath);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    return res.end(fileBuffer);
  }
}
```

### 2. HTML 변환 시 스크립트 경로 수정

```typescript
// HTML 변환 함수에 추가

async function fixFramerScriptPaths(html: string, saveDir: string, taskId: string): Promise<string> {
  const jsDir = path.join(saveDir, 'js');
  
  try {
    const jsFiles = await fs.readdir(jsDir);
    
    // script_main.*.mjs 찾기
    const scriptMain = jsFiles.find(f => 
      f.startsWith('script_main.') && f.endsWith('.mjs')
    );
    
    if (scriptMain) {
      // js/script → 실제 파일명으로 변환
      html = html.replace(
        /src=["']js\/script["']/g,
        `src="/api/downloader/preview/${taskId}/js/${scriptMain}"`
      );
    }
    
    // chunk 파일들도 변환 (정규식으로 패턴 매칭)
    const chunkFiles = jsFiles.filter(f => f.startsWith('chunk-') && f.endsWith('.mjs'));
    for (const chunkFile of chunkFiles) {
      const chunkName = chunkFile.match(/chunk-([^.]+)/)?.[1];
      if (chunkName) {
        const regex = new RegExp(`js/chunk-${chunkName}(["'\\s>])`, 'g');
        html = html.replace(regex, `js/${chunkFile}$1`);
      }
    }
  } catch (e) {
    console.error('[Preview] Failed to fix script paths:', e);
  }
  
  return html;
}
```

### 3. CSS 폴백 추가

```typescript
// HTML 변환 시 <head>에 인라인 스타일 추가

const fallbackCSS = `
<style id="framer-fallback-css">
  /* 브레이크포인트 처리 */
  @media (max-width: 809px) {
    .hidden-jqs9bc {
      display: none !important;
    }
  }
  
  @media (min-width: 810px) and (max-width: 1199px) {
    .hidden-1niqwpz {
      display: none !important;
    }
  }
  
  @media (min-width: 1200px) {
    .hidden-72rtr7 {
      display: none !important;
    }
  }
  
  /* 초기 opacity 조정 (JavaScript 없이도 보이도록) */
  .framer-oi60uo {
    opacity: 1 !important;
  }
  
  .framer-1xzddvr-container {
    opacity: 1 !important;
  }
  
  /* 폰 목업 이미지 opacity 증가 */
  .framer-49url6,
  .framer-3p2y9m,
  .framer-g39bc7,
  .framer-14uqovu,
  .framer-1iqu2rd,
  .framer-1v22gl6 {
    opacity: 0.3 !important; /* 원본 0.026보다 높게 */
  }
</style>
`;

// HTML의 </head> 앞에 삽입
html = html.replace('</head>', fallbackCSS + '</head>');
```

---

## 📊 예상 결과

### Phase 1 완료 후
- ✅ 히어로 텍스트 정상 렌더링
- ✅ 기본 React hydration 작동
- ✅ 폰 목업 기본 표시

### Phase 2 완료 후
- ✅ 브레이크포인트별 올바른 표시/숨김
- ✅ JavaScript 실패 시에도 기본 시각적 일치

### Phase 3 완료 후
- ✅ 100% 시각적 일치
- ✅ 모든 애니메이션 및 인터랙션 작동
- ✅ 원본과 동일한 사용자 경험

---

## 🧪 테스트 방법

1. **로컬 프리뷰 접속**
   ```
   http://localhost:6260/api/downloader/preview?taskId=dl-1766645024572-7vnxg3n
   ```

2. **브라우저 개발자 도구 확인**
   - Network 탭: `js/script` 요청이 성공하는지 확인
   - Console 탭: JavaScript 에러 확인
   - Elements 탭: 히어로 텍스트 요소 존재 확인

3. **시각적 비교**
   - 원본: `https://wallettemplate.framer.website/`
   - 로컬: 위 프리뷰 URL
   - 스크린샷 비교 도구 사용

4. **자동화 테스트**
   ```typescript
   // tests/e2e/wallettemplate-check.spec.ts 확장
   test('히어로 텍스트 렌더링 확인', async ({ page }) => {
     await page.goto(localUrl);
     const heroText = await page.locator('h1:has-text("Reimagine")');
     await expect(heroText).toBeVisible();
   });
   ```

---

## 📝 참고 사항

1. **Framer 업데이트 대응**: 파일명 패턴이 변경될 수 있으므로 정기적 검증 필요
2. **성능**: 스크립트 매핑은 캐싱하여 성능 최적화 권장
3. **에러 처리**: 스크립트 파일을 찾지 못할 경우 명확한 에러 메시지 제공

---

## 🎯 결론

**즉시 적용 가능한 해결책**: 방안 1 (스크립트 경로 자동 매핑)을 먼저 구현하여 기본 렌더링 문제를 해결하고, 이후 방안 4 (CSS 폴백)로 보완하는 것이 가장 효율적입니다.

이 접근 방식으로 **최소한의 코드 변경**으로 **최대한의 시각적 일치**를 달성할 수 있습니다.
