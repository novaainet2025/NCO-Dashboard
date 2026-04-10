/**
 * CSS 폰트 URL 변환 패치
 *
 * 이 파일은 vite-web-downloader-plugin.ts에 적용할 실제 코드 변경사항을 포함합니다.
 *
 * 적용 위치:
 * 1. PATCH_1: Line 1991 다음 (Google Fonts CSS를 cssFilePaths에 추가)
 * 2. PATCH_2: Line 1975 다음 (모든 CSS 파일 재검증 로직)
 */

// ==================== PATCH 1 ====================
// 위치: vite-web-downloader-plugin.ts Line 1988-2002
// Google Fonts CSS 다운로드 로직 내부

/* 기존 코드:
if (fontUrl.includes('fonts.googleapis.com')) {
  const filePath = await downloadUrl(fontUrl, 'css');
  if (filePath) {
    try {
      const cssContent = await fs.readFile(filePath, 'utf-8');
*/

/* 수정 후:
if (fontUrl.includes('fonts.googleapis.com')) {
  const filePath = await downloadUrl(fontUrl, 'css');
  if (filePath) {
    // ✅ PATCH_1: Google Fonts CSS를 cssFilePaths에 추가
    cssFilePaths.push({ filePath, cssUrl: fontUrl });

    try {
      const cssContent = await fs.readFile(filePath, 'utf-8');
*/


// ==================== PATCH 2 ====================
// 위치: vite-web-downloader-plugin.ts Line 1975 다음
// 기존 CSS URL 수정 로직 이후에 삽입

const PATCH_2_CODE = `
            // ✅ PATCH_2: 모든 CSS 파일 재검증 (누락된 파일 처리)
            try {
              const cssDir = path.join(saveDir, 'css');
              const allCssFiles = await fs.readdir(cssDir).catch(() => []);
              const reprocessedFiles = [];

              for (const cssFile of allCssFiles) {
                const cssFilePath = path.join(cssDir, cssFile);

                // 이미 처리된 파일은 스킵
                const alreadyProcessed = cssFilePaths.some(item => item.filePath === cssFilePath);
                if (alreadyProcessed) {
                  continue;
                }

                try {
                  let cssContent = await fs.readFile(cssFilePath, 'utf-8');
                  let cssModified = false;
                  let fixedUrls = [];

                  // 모든 url() 패턴 추출
                  const urlMatches = [...cssContent.matchAll(/url\\(["']?([^"')]+)["']?\\)/g)];

                  for (const match of urlMatches) {
                    const originalUrl = match[1];

                    // data: URL, fragment는 스킵
                    if (originalUrl.startsWith('data:') || originalUrl.startsWith('#')) {
                      continue;
                    }

                    // resourceMap에서 로컬 경로 찾기 (다양한 매칭 방식 시도)
                    let localPath = null;

                    // 1. 완전 일치
                    localPath = resourceMap.get(originalUrl);

                    // 2. URL 정규화 후 매칭
                    if (!localPath) {
                      try {
                        const normalizedUrl = new URL(originalUrl).href;
                        localPath = resourceMap.get(normalizedUrl);
                      } catch {}
                    }

                    // 3. 파일명 기준 매칭 (최후의 수단)
                    if (!localPath) {
                      try {
                        const fileName = path.basename(new URL(originalUrl, 'https://example.com').pathname);
                        for (const [mappedUrl, mappedPath] of resourceMap.entries()) {
                          if (mappedPath.endsWith(fileName)) {
                            localPath = mappedPath;
                            break;
                          }
                        }
                      } catch {}
                    }

                    if (localPath) {
                      // CSS는 css/ 폴더에 있으므로 ../fonts/, ../images/ 등으로 참조
                      const cssRelativePath = '../' + localPath;

                      // URL 치환 (안전한 방식)
                      const originalPattern = originalUrl.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
                      const regex = new RegExp(originalPattern, 'g');
                      cssContent = cssContent.replace(regex, cssRelativePath);

                      cssModified = true;
                      fixedUrls.push({ from: originalUrl, to: cssRelativePath });
                    }
                  }

                  if (cssModified) {
                    await fs.writeFile(cssFilePath, cssContent, 'utf-8');
                    reprocessedFiles.push({
                      file: cssFile,
                      fixedCount: fixedUrls.length,
                      details: fixedUrls
                    });
                    console.log(JSON.stringify({
                      type: 'css-reprocessed',
                      path: cssFilePath,
                      fixedUrls: fixedUrls.length
                    }));
                  }
                } catch (e) {
                  console.error(JSON.stringify({
                    type: 'css-reprocess-error',
                    file: cssFile,
                    error: e.message
                  }));
                }
              }

              // 재처리 통계 출력
              if (reprocessedFiles.length > 0) {
                console.log(JSON.stringify({
                  type: 'css-reprocess-summary',
                  totalReprocessed: reprocessedFiles.length,
                  totalUrlsFixed: reprocessedFiles.reduce((sum, f) => sum + f.fixedCount, 0),
                  files: reprocessedFiles.map(f => ({ file: f.file, fixedCount: f.fixedCount }))
                }));
              }
            } catch (e) {
              console.error(JSON.stringify({
                type: 'css-reprocess-fatal-error',
                error: e.message
              }));
            }
`;


// ==================== 적용 가이드 ====================

console.log(`
====================================================================
CSS 폰트 URL 변환 패치 적용 가이드
====================================================================

📋 적용할 파일: vite-web-downloader-plugin.ts

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ PATCH 1: Google Fonts CSS를 cssFilePaths에 추가

위치: Line 1991 (Google Fonts CSS 다운로드 직후)

변경 전:
──────────────────────────────────────────────────────────────────
if (fontUrl.includes('fonts.googleapis.com')) {
  const filePath = await downloadUrl(fontUrl, 'css');
  if (filePath) {
    try {
      const cssContent = await fs.readFile(filePath, 'utf-8');
──────────────────────────────────────────────────────────────────

변경 후:
──────────────────────────────────────────────────────────────────
if (fontUrl.includes('fonts.googleapis.com')) {
  const filePath = await downloadUrl(fontUrl, 'css');
  if (filePath) {
    // ✅ Google Fonts CSS를 cssFilePaths에 추가
    cssFilePaths.push({ filePath, cssUrl: fontUrl });

    try {
      const cssContent = await fs.readFile(filePath, 'utf-8');
──────────────────────────────────────────────────────────────────

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ PATCH 2: 모든 CSS 파일 재검증 로직 추가

위치: Line 1975 다음 (기존 CSS URL 수정 로직 이후)

추가할 코드:
──────────────────────────────────────────────────────────────────
${PATCH_2_CODE}
──────────────────────────────────────────────────────────────────

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🧪 테스트 방법:

1. 패치 적용 후 NCO 재시작:
   npm run nco:start

2. Web Downloader로 Framer 사이트 다운로드

3. CSS 파일 검증:
   # 외부 URL이 남아있는지 확인 (0개여야 정상)
   grep -r "fonts.gstatic.com" downloads/*/css/
   grep -r "framerusercontent.com" downloads/*/css/

4. 로그 확인:
   - "css-reprocessed" 이벤트: 재처리된 CSS 파일
   - "css-reprocess-summary": 총 처리 통계
   - "css-url-fixed": 개별 URL 변환 내역

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 예상 결과:

Before:
  @font-face {
    font-family: 'Inter';
    src: url(https://fonts.gstatic.com/s/inter/v12/UcCO3FwrK3iLTe...woff2);
  }

After:
  @font-face {
    font-family: 'Inter';
    src: url(../fonts/UcCO3FwrK3iLTe...woff2);
  }

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📚 상세 문서: CSS-FONT-URL-FIX.md

====================================================================
`);

// Export for programmatic use
module.exports = {
  PATCH_1: {
    location: 'Line 1991',
    description: 'Add Google Fonts CSS to cssFilePaths array',
    code: 'cssFilePaths.push({ filePath, cssUrl: fontUrl });'
  },
  PATCH_2: {
    location: 'Line 1975',
    description: 'Reprocess all CSS files for missed URL conversions',
    code: PATCH_2_CODE
  }
};
