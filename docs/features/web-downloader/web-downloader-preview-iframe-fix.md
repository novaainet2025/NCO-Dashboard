# Web Downloader Preview iframe 연결 거부 문제 분석 및 해결책

## 🔍 문제 분석

### 현재 상황
- **증상**: iframe에서 `/api/downloader/preview?taskId=xxx&file=yyy` URL을 로드할 때 "localhost에서 연결을 거부했습니다" 오류 발생
- **curl 테스트**: 정상 작동 (HTML 반환됨)
- **브라우저 iframe**: 연결 거부

### 근본 원인 분석

#### 0. **COOP/COEP 정책 불일치 (근본 원인) ✅**

- 메인 앱은 `Cross-Origin-Embedder-Policy: credentialless`로 동작
- 프리뷰 응답이 `Cross-Origin-Opener-Policy: unsafe-none` + `Cross-Origin-Embedder-Policy: unsafe-none`로 강제되면
- 브라우저가 iframe을 차단 (COEP 불일치)

**결론:** 프리뷰 응답은 메인 앱과 동일하게 `COOP: same-origin` + `COEP: credentialless`로 맞춰야 함.

#### 1. **응답 헤더 누락 (가장 가능성 높음) ⚠️**

현재 `vite-web-downloader-plugin.ts`의 HTML 응답 헤더(9861-9867줄):

```typescript
res.writeHead(200, {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Length': Buffer.byteLength(html),
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
});
```

**문제점:**
- ❌ `X-Frame-Options` 헤더 없음 → 브라우저가 기본적으로 `DENY`로 해석할 수 있음
- ❌ `Access-Control-Allow-Origin` 헤더 없음 → CORS 문제 가능성
- ❌ `Content-Security-Policy` 헤더 없음 → CSP 정책 위반 가능성

**비교: 비-HTML 파일 응답(9245-9251줄)에는 CORS 헤더가 있음:**
```typescript
res.setHeader('Access-Control-Allow-Origin', '*');
```

#### 2. **Windows WSL 환경의 localhost 해석 문제**

- Windows에서 WSL로 접속 시 `localhost`가 제대로 해석되지 않을 수 있음
- iframe의 `src`가 상대 경로(`/api/downloader/preview...`)이므로 브라우저가 현재 페이지의 호스트를 사용
- Vite 개발 서버가 `0.0.0.0:6260`으로 바인딩되어 있지만, 브라우저는 Windows에서 실행되므로 호스트 해석 불일치 가능

#### 3. **iframe sandbox 속성 제한**

현재 `WebDownloaderPage.tsx` 2923줄:
```typescript
sandbox={useLocalServerPreview ? undefined : "allow-scripts allow-same-origin"}
```

**문제점:**
- `allow-same-origin`이 있어도 다른 제한이 있을 수 있음
- 네트워크 요청 제한 가능성

#### 4. **Vite 프록시 설정 누락**

`vite.config.ts`에 `/api/downloader/*` 프록시 설정이 없음:
- Preview 엔드포인트는 Vite 플러그인에서 직접 처리되므로 프록시 불필요
- 하지만 헤더 설정이 Vite 미들웨어에 의해 덮어씌워질 수 있음

#### 5. **다운로드된 HTML 내부의 외부 리소스 참조**

- 다운로드된 HTML이 외부 리소스(CDN, 외부 API)를 참조할 경우
- Mixed Content 정책 위반 가능성
- CSP 정책 위반 가능성

---

## ✅ 해결책

### 해결책 1: 응답 헤더 추가 (우선 적용) 🔥

**위치**: `vite-web-downloader-plugin.ts` 9861-9867줄

**수정 전:**
```typescript
res.writeHead(200, {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Length': Buffer.byteLength(html),
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
});
```

**수정 후:**
```typescript
res.writeHead(200, {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Length': Buffer.byteLength(html),
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
  // iframe에서 로드 허용
  'X-Frame-Options': 'SAMEORIGIN', // 또는 'ALLOWALL' (보안상 SAMEORIGIN 권장)
  // CORS 허용
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  // CSP 완화 (필요시)
  'Content-Security-Policy': "frame-ancestors 'self' *; default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: http: https:;",
  // COOP/COEP 정합성 유지
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Resource-Policy': 'cross-origin',
});
```

**또한 htmlDir 경로 처리 부분(10000줄 근처)도 동일하게 수정 필요**

### 해결책 2: OPTIONS 요청 처리 추가

**위치**: `vite-web-downloader-plugin.ts` 9104줄 근처

**추가:**
```typescript
if (url.startsWith('/api/downloader/preview') && req.method === 'OPTIONS') {
  res.writeHead(200, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  });
  res.end();
  return;
}
```

### 해결책 3: iframe sandbox 속성 조정

**위치**: `src/pages/WebDownloaderPage.tsx` 2923줄

**수정 전:**
```typescript
sandbox={useLocalServerPreview ? undefined : "allow-scripts allow-same-origin"}
```

**수정 후:**
```typescript
sandbox={useLocalServerPreview ? undefined : "allow-scripts allow-same-origin allow-forms allow-popups allow-modals"}
```

또는 더 완화:
```typescript
sandbox={useLocalServerPreview ? undefined : "allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-top-navigation-by-user-activation"}
```

### 해결책 4: 절대 URL 사용 (Windows WSL 환경 대응)

**위치**: `src/pages/WebDownloaderPage.tsx` 428-432줄

**수정 전:**
```typescript
const getPreviewUrl = (taskId: string, fileName?: string) => {
  return fileName
    ? `/api/downloader/preview?taskId=${taskId}&file=${encodeURIComponent(fileName)}`
    : `/api/downloader/preview?taskId=${taskId}`;
};
```

**수정 후:**
```typescript
const getPreviewUrl = (taskId: string, fileName?: string) => {
  // Windows WSL 환경에서 localhost 해석 문제 방지
  const baseUrl = window.location.origin;
  return fileName
    ? `${baseUrl}/api/downloader/preview?taskId=${taskId}&file=${encodeURIComponent(fileName)}`
    : `${baseUrl}/api/downloader/preview?taskId=${taskId}`;
};
```

### 해결책 5: 에러 핸들링 및 디버깅 개선

**위치**: `src/pages/WebDownloaderPage.tsx` 508줄 근처 `handleIframeLoad`

**추가:**
```typescript
const handleIframeLoad = useCallback(() => {
  try {
    const iframeWindow = previewIframeRef.current?.contentWindow;
    if (!iframeWindow) {
      console.error('[Preview] iframe contentWindow is null - possible CORS/X-Frame-Options issue');
      return;
    }
    
    // iframe 내부 URL 추적
    const iframeLocation = iframeWindow.location;
    // ... 기존 코드
  } catch (e) {
    console.error('[Preview] iframe access error:', e);
    // CORS 또는 X-Frame-Options 문제일 가능성
    if (e instanceof DOMException && e.name === 'SecurityError') {
      console.error('[Preview] SecurityError: Check X-Frame-Options and CORS headers');
    }
  }
}, []);
```

---

## 🔧 구현 우선순위

1. **즉시 적용**: COOP/COEP 정합성 (근본 원인)
2. **즉시 적용**: 해결책 1 (응답 헤더 추가) - 가장 가능성 높은 원인
3. **즉시 적용**: 해결책 2 (OPTIONS 요청 처리) - CORS 사전 요청 대응
4. **검토 필요**: 해결책 3 (sandbox 속성) - 기능 요구사항에 따라
5. **검토 필요**: 해결책 4 (절대 URL) - Windows WSL 환경에서만 필요할 수 있음
6. **개선 사항**: 해결책 5 (에러 핸들링) - 디버깅 용이성 향상

---

## 🧪 테스트 방법

### 1. 브라우저 개발자 도구 확인
```javascript
// 콘솔에서 실행
fetch('/api/downloader/preview?taskId=TEST&file=index.html')
  .then(r => {
    console.log('Status:', r.status);
    console.log('Headers:', [...r.headers.entries()]);
    return r.text();
  })
  .then(html => console.log('HTML length:', html.length))
  .catch(e => console.error('Error:', e));
```

### 2. Network 탭 확인
- Preview 요청의 Response Headers 확인
- `X-Frame-Options`, `Access-Control-Allow-Origin` 헤더 존재 여부 확인
- Status Code가 200인지 확인

### 3. Console 에러 확인
- SecurityError 발생 여부
- CORS 관련 에러 메시지 확인

### 4. curl 테스트 (이미 통과)
```bash
curl -v http://localhost:6260/api/downloader/preview?taskId=TEST&file=index.html
```

---

## 📝 추가 고려사항

### 보안
- `X-Frame-Options: SAMEORIGIN` 사용 시 같은 origin에서만 iframe 로드 가능
- `Access-Control-Allow-Origin: *`는 개발 환경에서만 사용, 프로덕션에서는 특정 origin으로 제한 권장
- COOP/COEP는 메인 앱과 반드시 동일하게 맞출 것 (iframe 차단 방지)

### 성능
- OPTIONS 요청 캐싱을 위해 `Access-Control-Max-Age` 헤더 사용
- HTML 응답 크기가 클 경우 스트리밍 고려

### 호환성
- Windows WSL 환경뿐만 아니라 일반 Linux 환경에서도 동작 확인 필요
- 다양한 브라우저(Chrome, Firefox, Edge)에서 테스트 필요

---

## 🎯 예상 결과

해결책 1, 2 적용 후:
- ✅ iframe에서 preview 페이지 정상 로드
- ✅ 브라우저 콘솔에 SecurityError 없음
- ✅ Network 탭에서 200 OK 응답 확인
- ✅ 다운로드된 사이트 미리보기 정상 작동
