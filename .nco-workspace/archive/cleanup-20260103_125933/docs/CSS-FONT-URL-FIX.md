# CSS 폰트 URL 변환 구현 가이드

## 문제 분석

### 현재 동작
1. `cssFilePaths` 배열은 일반 CSS 파일만 포함 (line 1918-1942)
2. Google Fonts CSS는 별도로 다운로드되지만 `cssFilePaths`에 추가 안됨 (line 1988-2002)
3. CSS URL 수정 로직은 `cssFilePaths`만 처리 (line 1944-1975)
4. **결과**: Google Fonts CSS 내 폰트 URL이 변환되지 않음

### 근본 원인
- Google Fonts CSS 다운로드 후 `cssFilePaths.push()` 누락
- 폰트 다운로드가 CSS URL 수정 **이후**에 실행됨

---

## 해결 방안

### 방안 1: Google Fonts CSS를 cssFilePaths에 추가 (권장)

**위치**: `vite-web-downloader-plugin.ts` line 1984-2007

**수정 전**:
```javascript
// 폰트 다운로드 (강화)
for (const fontUrl of [...new Set(resourceUrls.fonts)]) {
  if (!downloadedUrls.has(fontUrl) && !fontUrl.startsWith('data:')) {
    // Google Fonts CSS는 css로, 폰트 파일은 fonts로
    if (fontUrl.includes('fonts.googleapis.com')) {
      const filePath = await downloadUrl(fontUrl, 'css');
      if (filePath) {
        try {
          const cssContent = await fs.readFile(filePath, 'utf-8');
          // @font-face 내 URL 추출
          const fontFileUrls = cssContent.match(/url\(["']?([^"')]+\.(?:woff2?|ttf|eot|otf)[^"')]*?)["']?\)/gi) || [];
          for (const match of fontFileUrls) {
            const url = match.replace(/url\(["']?/, '').replace(/["']?\)/, '');
            if (url && !downloadedUrls.has(url)) {
              await downloadUrl(url, 'fonts');
            }
          }
        } catch {}
      }
    } else {
      await downloadUrl(fontUrl, 'fonts');
    }
  }
}
```

**수정 후**:
```javascript
// 폰트 다운로드 (강화)
for (const fontUrl of [...new Set(resourceUrls.fonts)]) {
  if (!downloadedUrls.has(fontUrl) && !fontUrl.startsWith('data:')) {
    // Google Fonts CSS는 css로, 폰트 파일은 fonts로
    if (fontUrl.includes('fonts.googleapis.com')) {
      const filePath = await downloadUrl(fontUrl, 'css');
      if (filePath) {
        // ✅ cssFilePaths에 추가 (URL 수정 대상으로 등록)
        cssFilePaths.push({ filePath, cssUrl: fontUrl });

        try {
          const cssContent = await fs.readFile(filePath, 'utf-8');
          // @font-face 내 URL 추출
          const fontFileUrls = cssContent.match(/url\(["']?([^"')]+\.(?:woff2?|ttf|eot|otf)[^"')]*?)["']?\)/gi) || [];
          for (const match of fontFileUrls) {
            const url = match.replace(/url\(["']?/, '').replace(/["']?\)/, '');
            if (url && !downloadedUrls.has(url)) {
              await downloadUrl(url, 'fonts');
            }
          }
        } catch {}
      }
    } else {
      await downloadUrl(fontUrl, 'fonts');
    }
  }
}
```

**변경 사항**:
- Line 1991 다음에 `cssFilePaths.push({ filePath, cssUrl: fontUrl });` 추가
- 이후 CSS URL 수정 로직(line 1944-1975)에서 자동 처리됨

---

### 방안 2: CSS URL 수정 로직 강화 (더 안전)

Google Fonts CSS 외에도 놓치는 CSS가 있을 수 있으므로, CSS URL 수정 로직에서 **모든 CSS 파일을 재스캔**하는 방식:

**위치**: `vite-web-downloader-plugin.ts` line 1944 이후에 삽입

**추가 코드**:
```javascript
// CSS 파일 내부 URL 수정 (모든 리소스 다운로드 후)
for (const { filePath, cssUrl } of cssFilePaths) {
  // ... 기존 코드 ...
}

// ✅ 추가: 모든 CSS 파일 재검증 (Google Fonts CSS 등 누락된 파일 처리)
const allCssFiles = await fs.readdir(path.join(saveDir, 'css')).catch(() => []);
for (const cssFile of allCssFiles) {
  const cssFilePath = path.join(saveDir, 'css', cssFile);

  // 이미 처리된 파일은 스킵
  if (cssFilePaths.some(item => item.filePath === cssFilePath)) {
    continue;
  }

  try {
    let cssContent = await fs.readFile(cssFilePath, 'utf-8');
    let cssModified = false;

    // 모든 url() 패턴 추출
    const urlMatches = [...cssContent.matchAll(/url\(["']?([^"')]+)["']?\)/g)];

    for (const match of urlMatches) {
      const originalUrl = match[1];

      // data: URL은 스킵
      if (originalUrl.startsWith('data:') || originalUrl.startsWith('#')) {
        continue;
      }

      // resourceMap에서 로컬 경로 찾기
      let localPath = null;
      for (const [mappedUrl, mappedPath] of resourceMap.entries()) {
        if (mappedUrl === originalUrl || mappedUrl.includes(originalUrl) || originalUrl.includes(new URL(mappedUrl).pathname)) {
          localPath = mappedPath;
          break;
        }
      }

      if (localPath) {
        const cssRelativePath = '../' + localPath;
        cssContent = cssContent.split(originalUrl).join(cssRelativePath);
        cssModified = true;
        console.log(JSON.stringify({
          type: 'css-url-fixed',
          file: cssFile,
          from: originalUrl,
          to: cssRelativePath
        }));
      }
    }

    if (cssModified) {
      await fs.writeFile(cssFilePath, cssContent, 'utf-8');
      console.log(JSON.stringify({ type: 'css-reprocessed', path: cssFilePath }));
    }
  } catch (e) {
    console.error(JSON.stringify({ type: 'css-reprocess-error', file: cssFile, error: e.message }));
  }
}
```

**장점**:
- Google Fonts CSS뿐만 아니라 모든 누락된 CSS 파일 처리
- 기존 로직과 독립적으로 동작 (부작용 없음)
- 로그를 통해 실제 변환 내역 확인 가능

---

## 권장 방안

**방안 1 + 방안 2 조합**:
1. Google Fonts CSS를 `cssFilePaths`에 추가 (방안 1)
2. 재검증 로직 추가 (방안 2) - 안전장치

이렇게 하면:
- 정상 케이스: 방안 1로 처리됨
- 예외 케이스: 방안 2가 안전망 역할
- 로그를 통해 어떤 파일이 재처리되었는지 파악 가능

---

## 적용 방법

### Step 1: 방안 1 적용
```bash
# vite-web-downloader-plugin.ts line 1991 다음에 추가
cssFilePaths.push({ filePath, cssUrl: fontUrl });
```

### Step 2: 방안 2 적용
```bash
# vite-web-downloader-plugin.ts line 1975 다음에 추가
# (위의 "추가 코드" 전체 복사)
```

### Step 3: 테스트
```bash
# NCO Dashboard 재시작
npm run nco:start

# Web Downloader로 Framer 사이트 다운로드
# 다운로드 완료 후 CSS 파일 확인:
cat downloads/<task-id>/css/*.css | grep -E "(fonts.gstatic.com|framerusercontent.com)"
# 출력이 없으면 성공 (모든 URL이 로컬 경로로 변환됨)

# 또는 로그 확인:
# Console에서 "css-url-fixed", "css-reprocessed" 로그 검색
```

---

## 예상 결과

### Before (현재):
```css
/* Google Fonts CSS */
@font-face {
  font-family: 'Inter';
  src: url(https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2);
}
```

### After (수정 후):
```css
/* Google Fonts CSS */
@font-face {
  font-family: 'Inter';
  src: url(../fonts/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2);
}
```

---

## 추가 개선 사항

### A. URL 매칭 강화
현재 `resourceMap`은 완전 일치만 지원. 부분 일치도 지원하도록 개선:

```javascript
// 기존: 완전 일치만
const localPath = resourceMap.get(originalUrl);

// 개선: 부분 일치 지원 (파일명 기준)
let localPath = resourceMap.get(originalUrl);
if (!localPath) {
  const fileName = path.basename(new URL(originalUrl).pathname);
  for (const [url, path] of resourceMap.entries()) {
    if (path.endsWith(fileName)) {
      localPath = path;
      break;
    }
  }
}
```

### B. 로그 개선
CSS URL 변환 통계 출력:

```javascript
let totalFixed = 0;
let totalChecked = 0;

// ... CSS 수정 로직 ...

console.log(JSON.stringify({
  type: 'css-fix-summary',
  totalCssFiles: cssFilePaths.length,
  totalUrlsChecked: totalChecked,
  totalUrlsFixed: totalFixed
}));
```

---

## 관련 파일

- **메인 로직**: `/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts`
- **CSS URL 매핑**: Line 1944-1975
- **폰트 다운로드**: Line 1984-2007
- **resourceMap 정의**: Line 1004
- **downloadUrl 함수**: Line 1015-1075

---

## 검증 체크리스트

- [ ] Google Fonts CSS가 `cssFilePaths`에 추가되는가?
- [ ] 폰트 파일이 `fonts/` 폴더에 다운로드되는가?
- [ ] CSS 내 폰트 URL이 `../fonts/...`로 변환되는가?
- [ ] `resourceMap`에 폰트 URL이 등록되는가?
- [ ] 재검증 로직이 누락된 CSS 파일을 처리하는가?
- [ ] 로그에 `css-url-fixed` 이벤트가 출력되는가?

---

**작성자**: Claude Code (Opus 4.5)
**날짜**: 2025-12-23
**이슈**: CSS 폰트 URL 변환 미작동 (82개 외부 URL 잔존)
