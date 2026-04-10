# Web Downloader: Script to HTML Converter

## 개요

`script-to-html-converter.ts`는 PHP, ASP, JSP 등 동적 서버사이드 스크립트를 Playwright로 렌더링하여 정적 HTML로 변환하는 모듈입니다.

## 주요 기능

### 1. 서버사이드 스크립트 감지 및 변환
- PHP (.php, .phtml)
- ASP (.asp, .aspx)
- JSP (.jsp)
- ColdFusion (.cfm)
- CGI (.cgi)
- Perl (.pl)
- Python (.py)
- Ruby (.rb)
- Java Servlet (.do, .action)
- SSI (.shtml)

### 2. Playwright 기반 렌더링
- 실제 브라우저 환경에서 렌더링
- JavaScript 실행 지원
- 동적 콘텐츠 완전 렌더링
- AJAX/WebSocket 감지

### 3. URL 자동 변환
- 확장자 변환: `.php` → `.html`
- 쿼리 파라미터 파일명화: `?id=123` → `_id_123.html`
- HTML 내부 링크 자동 변환

### 4. 배치 처리
- 여러 URL 동시 렌더링
- 동시 실행 수 제어
- 진행 상황 추적

## 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│                  ScriptToHtmlConverter                       │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌─────────────────────┐      ┌─────────────────────┐       │
│  │ ServerSideConverter │◄─────┤  Playwright Browser │       │
│  │  (URL 변환)         │      │   (렌더링 엔진)      │       │
│  └─────────────────────┘      └─────────────────────┘       │
│           │                              │                   │
│           ▼                              ▼                   │
│  ┌─────────────────────┐      ┌─────────────────────┐       │
│  │   URL Mapping       │      │   HTML Capture      │       │
│  │ .php → .html        │      │ (최종 렌더링 HTML)   │       │
│  └─────────────────────┘      └─────────────────────┘       │
│           │                              │                   │
│           └──────────────┬───────────────┘                   │
│                          ▼                                   │
│                 ┌─────────────────┐                          │
│                 │  정적 HTML 파일  │                          │
│                 └─────────────────┘                          │
└─────────────────────────────────────────────────────────────┘
```

## 사용법

### 기본 사용 예제

```typescript
import { chromium } from 'playwright';
import { renderScriptUrl } from './script-to-html-converter';

// 브라우저 실행
const browser = await chromium.launch({ headless: true });

// URL 렌더링
const result = await renderScriptUrl(
  'https://example.com/contact.php',
  browser
);

console.log(result.renderedHtml); // 렌더링된 HTML
console.log(result.staticUrl);    // /contact.html
console.log(result.localPath);    // contact.html

await browser.close();
```

### 배치 렌더링

```typescript
import { renderScriptUrls } from './script-to-html-converter';

const urls = [
  'https://example.com/about.php',
  'https://example.com/products.php?category=electronics',
  'https://example.com/search.php?q=laptop',
];

const batchResult = await renderScriptUrls(
  urls,
  browser,
  undefined, // options
  3          // concurrency
);

console.log(`성공: ${batchResult.stats.successful}`);
console.log(`실패: ${batchResult.stats.failed}`);
```

### 커스텀 옵션

```typescript
import { createScriptToHtmlConverter } from './script-to-html-converter';

const converter = createScriptToHtmlConverter({
  timeout: 60000,              // 60초 타임아웃
  enableJavaScript: true,      // JavaScript 활성화
  loadImages: false,           // 이미지 로딩 비활성화 (성능 향상)
  waitUntil: 'networkidle',    // 네트워크가 안정될 때까지 대기
  additionalWaitTime: 2000,    // 2초 추가 대기
  userAgent: 'Custom Bot 1.0', // 커스텀 User-Agent
  viewport: {
    width: 1920,
    height: 1080,
  },
  cookies: [
    {
      name: 'sessionId',
      value: 'abc123',
      domain: 'example.com',
    },
  ],
  headers: {
    'X-Custom-Header': 'value',
  },
});

await converter.initBrowser(browser);
const result = await converter.renderUrl('https://example.com/page.php');
```

### ServerSideConverter와 통합

```typescript
import { ServerSideConverter } from './server-side-converter';
import { ScriptToHtmlConverter } from './script-to-html-converter';

// ServerSideConverter 커스터마이징
const serverSideConverter = new ServerSideConverter({
  includeQueryInFilename: true,
  paramSeparator: '-',          // ?id=123 → -id-123.html
  maxFilenameLength: 150,
  specialCharReplacement: '_',
});

// ScriptToHtmlConverter에 주입
const converter = new ScriptToHtmlConverter(serverSideConverter);
await converter.initBrowser(browser);

const result = await converter.renderUrl(
  'https://example.com/page.php?id=123&type=article'
);

// 결과: page-id-123-type-article.html
console.log(result.staticUrl);
```

### 파일 저장

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

const outputDir = path.join(process.cwd(), 'downloads', 'converted');
await fs.mkdir(outputDir, { recursive: true });

const result = await converter.renderUrl('https://example.com/index.php');

const filePath = path.join(outputDir, result.localPath);
await fs.writeFile(filePath, result.renderedHtml, 'utf-8');

console.log(`Saved: ${filePath}`);
```

## API 레퍼런스

### ScriptToHtmlConverter

#### 생성자
```typescript
constructor(
  serverSideConverter?: ServerSideConverter,
  options?: RenderOptions
)
```

#### 메서드

##### initBrowser(browser: Browser)
브라우저 인스턴스 초기화

##### closeBrowser()
브라우저 종료

##### isServerSideScript(url: string): boolean
URL이 서버사이드 스크립트인지 확인

##### renderUrl(url: string, browser?: Browser, options?: RenderOptions): Promise<ScriptRenderResult>
단일 URL 렌더링

##### renderUrls(urls: string[], browser?: Browser, options?: RenderOptions, concurrency?: number): Promise<BatchRenderResult>
여러 URL 배치 렌더링

##### updateOptions(options: Partial<RenderOptions>)
옵션 업데이트

##### getOptions(): Required<RenderOptions>
현재 옵션 조회

##### getServerSideConverter(): ServerSideConverter
ServerSideConverter 인스턴스 조회

### ScriptRenderResult

```typescript
interface ScriptRenderResult {
  originalUrl: string;           // 원본 URL
  renderedHtml: string;          // 렌더링된 HTML
  staticUrl: string;             // 정적 URL
  localPath: string;             // 로컬 저장 경로
  renderTime: number;            // 렌더링 시간 (ms)
  hasDynamicContent: boolean;    // 동적 콘텐츠 여부
  queryParams: Record<string, string>; // 쿼리 파라미터
  originalExtension: string;     // 원본 확장자
  error?: string;                // 에러 메시지
  warnings: string[];            // 경고 메시지
}
```

### BatchRenderResult

```typescript
interface BatchRenderResult {
  successful: ScriptRenderResult[];  // 성공 목록
  failed: Array<{                   // 실패 목록
    url: string;
    error: string;
  }>;
  totalTime: number;                // 총 시간 (ms)
  averageRenderTime: number;        // 평균 렌더링 시간 (ms)
  stats: {
    total: number;
    successful: number;
    failed: number;
    withDynamicContent: number;
  };
}
```

### RenderOptions

```typescript
interface RenderOptions {
  timeout?: number;                  // 타임아웃 (ms, 기본: 30000)
  enableJavaScript?: boolean;        // JS 활성화 (기본: true)
  loadImages?: boolean;              // 이미지 로딩 (기본: true)
  waitUntil?: 'load' | 'domcontentloaded' | 'networkidle'; // 대기 전략
  additionalWaitTime?: number;       // 추가 대기 (ms)
  userAgent?: string;                // User-Agent
  viewport?: {                       // 뷰포트
    width: number;
    height: number;
  };
  cookies?: Array<{                  // 쿠키
    name: string;
    value: string;
    domain?: string;
    path?: string;
  }>;
  headers?: Record<string, string>;  // HTTP 헤더
}
```

## 헬퍼 함수

### createScriptToHtmlConverter(options?: RenderOptions)
기본 인스턴스 생성

### renderScriptUrl(url: string, browser: Browser, options?: RenderOptions)
단일 URL 렌더링 (브라우저 자동 관리)

### renderScriptUrls(urls: string[], browser: Browser, options?: RenderOptions, concurrency?: number)
배치 렌더링 (브라우저 자동 관리)

### isServerSideScript(url: string)
서버사이드 스크립트 확인

### generateRenderStats(results: ScriptRenderResult[])
렌더링 통계 생성

## 변환 규칙

### URL 변환 예시

| 원본 URL | 변환된 URL | 로컬 경로 |
|---------|-----------|----------|
| `/contact.php` | `/contact.html` | `contact.html` |
| `/page.php?id=123` | `/page_id_123.html` | `page_id_123.html` |
| `/api/data.php?type=json&id=5` | `/api/data_type_json_id_5.html` | `api/data_type_json_id_5.html` |
| `/index.php` | `/index.html` | `index.html` |

### HTML 내부 링크 변환

```html
<!-- 원본 -->
<a href="/page.php?id=123">Link</a>
<form action="/submit.php" method="POST">...</form>
<script src="/api.php?type=json"></script>

<!-- 변환 후 -->
<a href="/page_id_123.html">Link</a>
<form action="/submit.html" method="POST">...</form>
<script src="/api_type_json.html"></script>
```

## 동적 콘텐츠 감지

다음 패턴이 감지되면 `hasDynamicContent`가 `true`로 설정됩니다:

- AJAX 요청 (XMLHttpRequest, fetch)
- WebSocket 연결
- 타이머 기반 업데이트
- Lazy loading (`[data-lazy]`, `[loading="lazy"]`)
- 무한 스크롤 (`[data-infinite-scroll]`, `.infinite-scroll`)

## 성능 최적화

### 1. 이미지 로딩 비활성화
```typescript
const options = {
  loadImages: false, // 이미지 로딩 건너뛰기
};
```

### 2. 빠른 대기 전략
```typescript
const options = {
  waitUntil: 'domcontentloaded', // load 대신 domcontentloaded
  additionalWaitTime: 0,         // 추가 대기 없음
};
```

### 3. 동시 실행 수 조절
```typescript
// 동시에 5개 URL 렌더링
await renderScriptUrls(urls, browser, options, 5);
```

### 4. 타임아웃 단축
```typescript
const options = {
  timeout: 10000, // 10초로 단축
};
```

## 에러 처리

```typescript
const result = await converter.renderUrl(url);

if (result.error) {
  console.error(`Render failed: ${result.error}`);
  // 에러 처리 로직
} else {
  // 정상 처리
  console.log(`Success: ${result.staticUrl}`);
}

// 경고 확인
if (result.warnings.length > 0) {
  console.warn('Warnings:', result.warnings);
}
```

## 배치 처리 에러 핸들링

```typescript
const batchResult = await renderScriptUrls(urls, browser);

// 실패한 URL 재시도
const failedUrls = batchResult.failed.map(f => f.url);
if (failedUrls.length > 0) {
  console.log(`Retrying ${failedUrls.length} failed URLs...`);
  const retryResult = await renderScriptUrls(failedUrls, browser);
  // ...
}
```

## 통합 예제: Web Downloader와 결합

```typescript
import { chromium } from 'playwright';
import { ScriptToHtmlConverter } from './script-to-html-converter';
import * as fs from 'fs/promises';

async function downloadAndConvertSite(baseUrl: string) {
  const browser = await chromium.launch({ headless: true });
  const converter = new ScriptToHtmlConverter();
  await converter.initBrowser(browser);

  try {
    // 1. 사이트맵에서 URL 목록 가져오기
    const urls = await fetchSitemapUrls(baseUrl);

    // 2. 서버사이드 URL만 필터링
    const scriptUrls = urls.filter(url => converter.isServerSideScript(url));

    console.log(`Found ${scriptUrls.length} server-side scripts`);

    // 3. 배치 렌더링
    const batchResult = await converter.renderUrls(
      scriptUrls,
      browser,
      { loadImages: false },
      5 // 동시 5개
    );

    // 4. 결과 저장
    const outputDir = './downloads/converted';
    await fs.mkdir(outputDir, { recursive: true });

    for (const result of batchResult.successful) {
      const filePath = `${outputDir}/${result.localPath}`;
      const fileDir = path.dirname(filePath);
      await fs.mkdir(fileDir, { recursive: true });
      await fs.writeFile(filePath, result.renderedHtml, 'utf-8');
    }

    console.log(`Saved ${batchResult.successful.length} files`);

    // 5. 통계 출력
    console.log('\nStatistics:');
    console.log(`Total Time: ${(batchResult.totalTime / 1000).toFixed(2)}s`);
    console.log(`Average: ${batchResult.averageRenderTime.toFixed(2)}ms per page`);
    console.log(`Dynamic Content: ${batchResult.stats.withDynamicContent}`);
  } finally {
    await browser.close();
  }
}
```

## 테스트

```bash
# TypeScript 컴파일 확인
npx tsc --noEmit src/lib/web-downloader/script-to-html-converter.ts

# 예제 실행 (URL 검증만)
npx ts-node src/lib/web-downloader/script-to-html-converter.example.ts
```

## 제한사항

1. **JavaScript 의존성**: Playwright가 필요하므로 브라우저 환경 필수
2. **메모리 사용량**: 동시 렌더링 수가 많을수록 메모리 사용량 증가
3. **렌더링 시간**: 실제 브라우저 렌더링이므로 정적 다운로드보다 느림
4. **동적 콘텐츠**: 완벽한 감지가 어려울 수 있음 (추가 대기 시간 권장)
5. **인증**: 로그인이 필요한 페이지는 쿠키/헤더 설정 필요

## 참고 자료

- [Playwright 공식 문서](https://playwright.dev/)
- [Server-Side Converter](./server-side-converter.ts)
- [Web Downloader Plugin](../../vite-web-downloader-plugin.ts)
