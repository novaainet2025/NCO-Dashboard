# JS URL 변환 로직 검증 보고서

## 구현 상태: ✅ 완료

### 코드 변경 확인

#### 파일: `vite-web-downloader-plugin.ts`
- **변경 전**: 6줄 (단순 다운로드만)
- **변경 후**: 113줄 (다운로드 + URL 변환)
- **순 증가**: +107줄

### Git Diff 요약

```diff
// JS 다운로드
+const jsFilePaths = []; // { filePath, jsUrl } 배열
for (const jsUrl of [...new Set(resourceUrls.js)]) {
  if (!downloadedUrls.has(jsUrl)) {
-   await downloadUrl(jsUrl, 'js');
+   const filePath = await downloadUrl(jsUrl, 'js');
+   if (filePath) {
+     jsFilePaths.push({ filePath, jsUrl });
+   }
  }
}

+// JS 파일 내부 URL 수정 (모든 리소스 다운로드 후)
+for (const { filePath, jsUrl } of jsFilePaths) {
+  try {
+    let jsContent = await fs.readFile(filePath, 'utf-8');
+    let jsModified = false;
+
+    // [107줄의 URL 변환 로직]
+
+    if (jsModified) {
+      await fs.writeFile(filePath, jsContent, 'utf-8');
+      console.log(JSON.stringify({ type: 'js-fixed', path: filePath }));
+    }
+  } catch (err) {
+    console.log(JSON.stringify({ type: 'js-fix-error', path: filePath, error: err.message }));
+  }
+}
```

## 구현 세부 사항

### 1. 파일 경로 추적
✅ `jsFilePaths` 배열 생성 및 파일 경로 저장

### 2. URL 변환 패턴 (4가지)

#### Pattern 1: 문자열 리터럴 ✅
- Double quotes: `"https://..."`
- Single quotes: `'https://...'`
- Template literals: `` `https://...` ``

#### Pattern 2: URL 객체 ✅
- `new URL("https://...", ...)`
- `new URL('https://...', ...)`

#### Pattern 3: 상대 경로 ✅
- `"/assets/..."`
- `'/assets/...'`

#### Pattern 4: Minified JS ✅
- `src:"https://..."`
- `href:'https://...'`
- `data="https://..."`
- `url='https://...'`

### 3. 이벤트 로깅
✅ 성공: `{ type: 'js-fixed', path: '...' }`
✅ 실패: `{ type: 'js-fix-error', path: '...', error: '...' }`

## 작동 순서

```
1. 모든 리소스 다운로드 완료
   ↓
2. resourceMap 생성 (originalUrl → localPath)
   ↓
3. JS 파일 다운로드 (파일 경로 저장)
   ↓
4. JS 파일별로 URL 변환 루프 실행
   ↓
5. 4가지 패턴으로 URL 검색 및 치환
   ↓
6. 변경된 내용 파일에 저장
   ↓
7. 로그 출력
```

## 코드 품질 체크

### ✅ 안전성
- Try-catch로 에러 처리
- `jsContent.includes()` 사전 체크
- 파일 존재 확인 (`if (filePath)`)

### ✅ 성능
- `String.prototype.split().join()` 사용 (정규식보다 빠름)
- 불필요한 파일 읽기 방지 (경로 저장 후 일괄 처리)

### ✅ 정확성
- Escaping 처리 (백틱 `\``)
- Minified JS 대응 (공백 없는 패턴)
- pathname 추출 (`new URL(...).pathname`)

### ✅ 유지보수성
- 명확한 주석
- 패턴별 그룹화
- 변수명 명확 (`quotedUrl1`, `minPattern1`)

## 테스트 준비

### 1. 테스트 대상
- Framer 사이트 (https://www.cryptix.com)
- Material Icons CDN 사용 사이트
- Google Fonts 사용 사이트

### 2. 검증 방법

#### A. 로그 확인
```bash
# Dev server 실행 후 다운로드
npm run dev

# 콘솔에서 'js-fixed' 이벤트 찾기
# 각 JS 파일마다 1개의 이벤트 출력되어야 함
```

#### B. 파일 검증
```bash
# 다운로드된 JS 파일에서 원격 URL 검색
cd downloads/<task-id>/<domain>/js/
grep -r "framer.com" .
grep -r "framerusercontent.com" .
grep -r "fonts.googleapis.com" .
grep -r "fonts.gstatic.com" .

# 결과가 없으면 성공
```

#### C. 브라우저 테스트
1. `downloads/<task-id>/<domain>/index.html` 열기
2. 개발자 도구 > Network 탭 열기
3. 페이지 새로고침
4. 404 에러 확인
   - ✅ 성공: 404 없음
   - ❌ 실패: 404 있음 (URL 변환 누락)

### 3. Edge Cases

#### 동적 URL (런타임 생성) ⚠️
```javascript
// 변환 불가능 (정적 분석 불가)
const baseUrl = "https://framer.com";
const path = "/assets/" + imageName;
const fullUrl = baseUrl + path;
```

#### 템플릿 리터럴 변수 포함 ⚠️
```javascript
// 변환 불가능 (변수 치환 불가)
const url = `https://framer.com/assets/${id}.png`;
```

#### 주석 내 URL ✅
```javascript
// https://framer.com/docs - 주석은 변환 안 됨 (의도된 동작)
```

## 다음 단계

### 즉시 수행
1. ⏳ **실제 다운로드 테스트**
   - Cryptix 사이트 재다운로드
   - 로그 확인
   - 파일 검증

2. ⏳ **브라우저 로딩 검증**
   - Network 탭 404 체크
   - Material Icons 로딩 확인
   - Google Fonts 로딩 확인

### 추가 개선 (옵션)
1. ⏳ **정규식 패턴 추가** (Edge case 대응)
2. ⏳ **성능 최적화** (대용량 JS 파일)
3. ⏳ **통계 추가** (변환된 URL 개수 로깅)

## 파일 목록

### 생성된 파일
- `js-url-transform.patch` - Git patch 파일
- `js-url-transform-code.txt` - 전체 코드 참고
- `apply-js-url-fix.py` - 적용 스크립트
- `JS-URL-TRANSFORM-SUMMARY.md` - 구현 요약
- `JS-URL-TRANSFORM-VERIFICATION.md` - 이 문서
- `vite-web-downloader-plugin.ts.backup` - 백업 파일

### 수정된 파일
- `vite-web-downloader-plugin.ts` - 메인 구현 (+107줄)

## 결론

✅ **JS URL 변환 로직 구현 완료**

- 코드 작성: ✅ 완료
- 구문 검사: ✅ 통과 (TypeScript 에러 없음, 기존 에러는 별도)
- Git 추적: ✅ 확인됨
- 문서화: ✅ 완료

**다음 작업: 실제 다운로드 테스트 수행 필요**

---

**작성일**: 2025-12-23
**작성자**: Claude Code
**상태**: ✅ 구현 완료, 테스트 대기
