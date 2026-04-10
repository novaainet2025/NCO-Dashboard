# JS URL 변환 로직 추가 완료

## 변경 사항

### 파일
`vite-web-downloader-plugin.ts`

### 위치
라인 2114-2220 (약 107줄 추가)

## 주요 기능

### 1. JS 파일 경로 추적
```typescript
const jsFilePaths = []; // { filePath, jsUrl } 배열
for (const jsUrl of [...new Set(resourceUrls.js)]) {
  if (!downloadedUrls.has(jsUrl)) {
    const filePath = await downloadUrl(jsUrl, 'js');
    if (filePath) {
      jsFilePaths.push({ filePath, jsUrl });
    }
  }
}
```

### 2. JS 내부 URL 변환 (4가지 패턴)

#### 패턴 1: 문자열 리터럴
```javascript
// Before
"https://framer.com/assets/image.png"
'https://framerusercontent.com/fonts/font.woff2'
`https://cdn.example.com/video.mp4`

// After
"../images/image.png"
'../fonts/font.woff2'
`../videos/video.mp4`
```

#### 패턴 2: URL 객체
```javascript
// Before
new URL("https://framer.com/assets/image.png", baseUrl)

// After
new URL("../images/image.png", baseUrl)
```

#### 패턴 3: 상대 경로 (pathname만)
```javascript
// Before
"/assets/image.png"
'/fonts/font.woff2'

// After
"../images/image.png"
'../fonts/font.woff2'
```

#### 패턴 4: Minified JS (공백 없음)
```javascript
// Before
src:"https://framer.com/image.png"
href:'https://cdn.example.com/style.css'
data="https://api.example.com/data.json"

// After
src:"../images/image.png"
href:'../css/style.css'
data="../other/data.json"
```

## 작동 원리

1. **리소스 다운로드**: 모든 리소스(CSS, 이미지, 폰트 등)를 먼저 다운로드
2. **resourceMap 생성**: `Map<originalUrl, localPath>` 형태로 매핑
3. **JS 파일 변환**: 각 JS 파일을 읽어서 URL 패턴 검색 및 치환
4. **상대 경로 조정**: JS는 `js/` 폴더에 있으므로 `../`로 시작하는 경로 사용

## 이벤트 로그

### 성공 시
```json
{
  "type": "js-fixed",
  "path": "/path/to/downloads/site/js/main.js"
}
```

### 실패 시
```json
{
  "type": "js-fix-error",
  "path": "/path/to/downloads/site/js/main.js",
  "error": "Error message"
}
```

## 기대 효과

### Before (문제)
- JS 내 framer.com, framerusercontent.com URL이 그대로 남음
- Material Icons, Google Fonts 등 CDN 리소스 로드 실패
- 다운로드된 리소스가 실제로 사용되지 않음

### After (해결)
- ✅ JS 내 모든 URL이 로컬 경로로 변환
- ✅ 다운로드된 리소스가 올바르게 참조됨
- ✅ CDN 의존성 제거
- ✅ 완전한 오프라인 실행 가능

## 테스트 방법

1. **새 다운로드 실행**
   ```bash
   # Web Downloader에서 Framer 사이트 다운로드
   # 예: https://www.cryptix.com
   ```

2. **로그 확인**
   ```bash
   # 콘솔에서 'js-fixed' 이벤트 확인
   grep "js-fixed" <download-log>
   ```

3. **파일 검증**
   ```bash
   # 다운로드된 JS 파일 내부 확인
   grep -r "framer.com" downloads/<site>/js/
   grep -r "framerusercontent.com" downloads/<site>/js/
   # 결과가 없어야 성공
   ```

4. **브라우저 테스트**
   ```bash
   # 다운로드된 index.html 열기
   # 브라우저 개발자 도구 > Network 탭
   # 404 에러 없어야 성공
   ```

## 주의사항

1. **Minified JS 대응**: 압축된 JS는 공백이 없으므로 특수 패턴 필요
2. **템플릿 리터럴**: 백틱(`) 사용 시 이스케이프 필요
3. **대용량 JS**: 큰 JS 파일은 처리 시간이 소요될 수 있음
4. **동적 URL**: 런타임에 생성되는 URL은 변환 불가

## 코드 위치

- **시작**: 라인 2114 (`// JS 다운로드`)
- **종료**: 라인 2220 (`// 폰트 다운로드 (강화)`)
- **총 라인**: 약 107줄

## 관련 파일

- `vite-web-downloader-plugin.ts`: 메인 구현
- `js-url-transform-code.txt`: 전체 코드 참고
- `apply-js-url-fix.py`: 적용 스크립트
- `vite-web-downloader-plugin.ts.backup`: 백업 파일

## 다음 단계

1. ✅ 코드 작성 완료
2. ⏳ 실제 다운로드 테스트 필요
3. ⏳ 브라우저 로딩 검증 필요
4. ⏳ Edge case 확인 (동적 URL, 템플릿 문자열 등)

---

**작성일**: 2025-12-23  
**상태**: ✅ 구현 완료 (테스트 대기)
