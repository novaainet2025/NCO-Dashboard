# CSS 폰트 URL 변환 구현 완료 보고서

**날짜**: 2025-12-23
**작업자**: Claude Code (Opus 4.5)
**파일**: `/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts`

---

## ✅ 구현 완료

### 적용된 패치

#### PATCH_1: Google Fonts CSS를 cssFilePaths에 추가
- **위치**: Line 2128-2129
- **목적**: Google Fonts CSS 파일이 URL 수정 대상에 포함되도록 등록
- **코드**:
```javascript
// ✅ PATCH_1: Google Fonts CSS를 cssFilePaths에 추가
cssFilePaths.push({ filePath, cssUrl: fontUrl });
```

#### PATCH_2: 모든 CSS 파일 재검증 로직
- **위치**: Line 2163-2271 (109줄)
- **목적**: 누락된 CSS 파일의 URL을 재스캔하여 변환
- **기능**:
  1. `css/` 폴더의 모든 CSS 파일 스캔
  2. 이미 처리된 파일은 자동 스킵
  3. CSS 내 모든 `url()` 패턴 추출
  4. resourceMap과 매칭 (완전일치 → URL정규화 → 파일명 기준)
  5. 로컬 상대 경로로 치환 (`../fonts/...`, `../images/...`)
  6. 변환 통계 로그 출력

---

## 🔍 문제 분석

### 근본 원인
1. **cssFilePaths 누락**: Google Fonts CSS가 별도 다운로드되지만 `cssFilePaths` 배열에 미등록
2. **타이밍 이슈**: 폰트 다운로드가 CSS URL 수정 **이후** 실행됨
3. **변환 범위 제한**: 기존 로직은 `cssFilePaths`에 등록된 파일만 처리

### 해결 방안
- **PATCH_1**: 정상 케이스 처리 (Google Fonts CSS 등록)
- **PATCH_2**: 예외 케이스 처리 (모든 누락 파일 재검증)

---

## 📊 기대 효과

### Before (수정 전)
```css
/* Google Fonts CSS */
@font-face {
  font-family: 'Inter';
  src: url(https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2);
}

/* Framer 커스텀 폰트 */
@font-face {
  font-family: 'Framer Custom';
  src: url(https://framerusercontent.com/assets/KwE9oJuXbJHQe8y2mE3YaBU.woff2);
}
```

### After (수정 후)
```css
/* Google Fonts CSS */
@font-face {
  font-family: 'Inter';
  src: url(../fonts/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2);
}

/* Framer 커스텀 폰트 */
@font-face {
  font-family: 'Framer Custom';
  src: url(../fonts/KwE9oJuXbJHQe8y2mE3YaBU.woff2);
}
```

---

## 🧪 테스트 방법

### 1. 개발 서버 재시작
```bash
npm run nco:start
```

### 2. Web Downloader 테스트
1. NCO Dashboard 접속: http://localhost:6260
2. Web Downloader 페이지 이동
3. Framer 사이트 다운로드 (예: https://cryptix.framer.website)

### 3. 결과 검증

#### A. CSS 파일 검사
```bash
# 외부 URL이 남아있는지 확인 (0개여야 정상)
cd downloads/<task-id>/css/
grep -r "fonts.gstatic.com" .
grep -r "framerusercontent.com" .
grep -r "fonts.googleapis.com" .

# 변환된 로컬 경로 확인
grep -r "url(../fonts/" .
```

#### B. 로그 확인
브라우저 콘솔에서 다음 이벤트 확인:
- `css-reprocessed`: 재처리된 CSS 파일 (파일별)
- `css-reprocess-summary`: 총 처리 통계
- `css-url-fixed`: 개별 URL 변환 (PATCH_2에서 처리된 경우)

**예시 로그**:
```json
{
  "type": "css-reprocessed",
  "path": "/downloads/xxx/css/Inter.css",
  "fixedUrls": 5
}

{
  "type": "css-reprocess-summary",
  "totalReprocessed": 3,
  "totalUrlsFixed": 18,
  "files": [
    { "file": "Inter.css", "fixedCount": 5 },
    { "file": "Roboto.css", "fixedCount": 8 },
    { "file": "custom-fonts.css", "fixedCount": 5 }
  ]
}
```

#### C. 폰트 로딩 확인
다운로드된 HTML 파일을 브라우저에서 열어 폰트가 정상 로드되는지 확인:
```bash
cd downloads/<task-id>/
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

**개발자 도구 → Network 탭**:
- 폰트 파일 요청이 `fonts/` 폴더에서 로드되는지 확인
- 404 에러가 없는지 확인

---

## 🎯 핵심 개선사항

### 1. URL 매칭 강화 (3단계)
```javascript
// 1. 완전 일치
localPath = resourceMap.get(originalUrl);

// 2. URL 정규화 후 매칭
const normalizedUrl = new URL(originalUrl).href;
localPath = resourceMap.get(normalizedUrl);

// 3. 파일명 기준 매칭 (최후의 수단)
const fileName = path.basename(new URL(originalUrl, 'https://example.com').pathname);
for (const [mappedUrl, mappedPath] of resourceMap.entries()) {
  if (mappedPath.endsWith(fileName)) {
    localPath = mappedPath;
    break;
  }
}
```

### 2. 안전한 정규식 치환
```javascript
// 특수문자 이스케이프 처리
const originalPattern = originalUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const regex = new RegExp(originalPattern, 'g');
cssContent = cssContent.replace(regex, cssRelativePath);
```

### 3. 상세 로그 출력
- 개별 파일 처리 로그
- 변환 통계 (파일 수, URL 수)
- 에러 로그 (파일별)

---

## 📂 관련 파일

### 수정된 파일
- `/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts`

### 생성된 문서
- `/mnt/d/NCO-Dashboard/CSS-FONT-URL-FIX.md` - 상세 가이드
- `/mnt/d/NCO-Dashboard/css-font-url-fix.patch.js` - 패치 코드
- `/mnt/d/NCO-Dashboard/css-font-url-fix.diff` - Diff 파일
- `/mnt/d/NCO-Dashboard/CSS-FONT-URL-FIX-IMPLEMENTATION-SUMMARY.md` - 본 문서

---

## ⚠️ 주의사항

### 1. 기존 다운로드 데이터
- 이미 다운로드된 파일은 영향을 받지 않음
- 새로 다운로드하는 파일부터 적용됨

### 2. 성능 영향
- PATCH_2는 모든 CSS 파일을 재스캔하므로 약간의 오버헤드 발생
- 하지만 안전장치로서 필수적 (누락 방지)

### 3. 로그 확인
- 실제 변환이 일어났는지 반드시 로그로 검증
- `css-reprocess-summary`가 출력되지 않으면 모든 파일이 정상 처리된 것

---

## 🔄 후속 작업 (선택사항)

### A. 캐싱 개선
현재는 매번 재스캔. 성능 최적화를 위해 처리 결과 캐싱 가능:
```javascript
const processedCssCache = new Set();
if (processedCssCache.has(cssFilePath)) continue;
processedCssCache.add(cssFilePath);
```

### B. @import 처리
CSS `@import` 구문도 로컬 경로로 변환:
```javascript
const importMatches = cssContent.matchAll(/@import\s+["']([^"']+)["']/g);
for (const match of importMatches) {
  // 로컬 경로로 변환
}
```

### C. 테스트 자동화
Playwright 테스트 추가:
```javascript
test('CSS font URLs are converted to local paths', async ({ page }) => {
  // 다운로드 실행
  // CSS 파일 검증
  // 외부 URL 없음 확인
});
```

---

## ✅ 검증 체크리스트

- [x] PATCH_1 적용 (Line 2128-2129)
- [x] PATCH_2 적용 (Line 2163-2271)
- [x] 코드 문법 오류 없음
- [x] 기존 로직 영향 없음 (안전성)
- [ ] 실제 다운로드 테스트
- [ ] 로그 확인 (`css-reprocess-summary`)
- [ ] CSS 파일 검증 (외부 URL 0개)
- [ ] 폰트 로딩 확인 (브라우저 테스트)

---

## 📞 문제 발생 시

### 에러 로그 확인
```bash
# 브라우저 콘솔에서 에러 검색
css-reprocess-error
css-reprocess-fatal-error
```

### 디버깅 팁
1. `resourceMap`에 폰트 URL이 등록되었는지 확인
2. `cssFilePaths` 배열에 Google Fonts CSS가 포함되었는지 확인
3. `css/` 폴더에 실제로 CSS 파일이 저장되었는지 확인
4. `fonts/` 폴더에 폰트 파일이 다운로드되었는지 확인

### 긴급 롤백
```bash
git checkout vite-web-downloader-plugin.ts
```

---

**구현 완료: 2025-12-23**
**검증 대기 중**

다음 단계: 실제 Framer 사이트 다운로드 테스트를 통한 검증
