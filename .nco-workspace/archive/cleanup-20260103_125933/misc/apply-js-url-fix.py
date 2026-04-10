#!/usr/bin/env python3
"""
Apply JS URL transformation logic to vite-web-downloader-plugin.ts
"""

import re

# Read the file
with open('vite-web-downloader-plugin.ts', 'r', encoding='utf-8') as f:
    content = f.read()

# Define the old code to replace
old_code = '''            // JS 다운로드
            for (const jsUrl of [...new Set(resourceUrls.js)]) {
              if (!downloadedUrls.has(jsUrl)) {
                await downloadUrl(jsUrl, 'js');
              }
            }

            // 폰트 다운로드 (강화)'''

# Define the new code
new_code = '''            // JS 다운로드
            const jsFilePaths = []; // { filePath, jsUrl } 배열
            for (const jsUrl of [...new Set(resourceUrls.js)]) {
              if (!downloadedUrls.has(jsUrl)) {
                const filePath = await downloadUrl(jsUrl, 'js');
                if (filePath) {
                  jsFilePaths.push({ filePath, jsUrl });
                }
              }
            }

            // JS 파일 내부 URL 수정 (모든 리소스 다운로드 후)
            for (const { filePath, jsUrl } of jsFilePaths) {
              try {
                let jsContent = await fs.readFile(filePath, 'utf-8');
                let jsModified = false;

                // JS는 js/ 폴더에 있으므로 ../fonts/, ../images/ 등으로 참조
                for (const [originalUrl, localPath] of resourceMap.entries()) {
                  const jsRelativePath = '../' + localPath;

                  // 1. 절대 URL 치환 (문자열 리터럴 내)
                  // 패턴: "https://framer.com/...", 'https://framerusercontent.com/...'
                  const quotedUrl1 = '"' + originalUrl + '"';
                  const quotedUrl2 = "'" + originalUrl + "'";
                  const quotedUrl3 = '\\`' + originalUrl + '\\`';

                  if (jsContent.includes(quotedUrl1)) {
                    jsContent = jsContent.split(quotedUrl1).join('"' + jsRelativePath + '"');
                    jsModified = true;
                  }
                  if (jsContent.includes(quotedUrl2)) {
                    jsContent = jsContent.split(quotedUrl2).join("'" + jsRelativePath + "'");
                    jsModified = true;
                  }
                  if (jsContent.includes(quotedUrl3)) {
                    jsContent = jsContent.split(quotedUrl3).join('\\`' + jsRelativePath + '\\`');
                    jsModified = true;
                  }

                  // 2. URL 객체 내 치환
                  // 패턴: new URL("https://...", ...), new URL('https://...', ...)
                  const urlPattern1 = 'new URL("' + originalUrl + '"';
                  const urlPattern2 = "new URL('" + originalUrl + "'";

                  if (jsContent.includes(urlPattern1)) {
                    jsContent = jsContent.split(urlPattern1).join('new URL("' + jsRelativePath + '"');
                    jsModified = true;
                  }
                  if (jsContent.includes(urlPattern2)) {
                    jsContent = jsContent.split(urlPattern2).join("new URL('" + jsRelativePath + "'");
                    jsModified = true;
                  }

                  // 3. 상대 URL 치환 (pathname만 있는 경우)
                  // 패턴: "/assets/...", '/assets/...'
                  try {
                    const urlPath = new URL(originalUrl).pathname;
                    if (urlPath && urlPath.length > 1) {
                      const quotedPath1 = '"' + urlPath + '"';
                      const quotedPath2 = "'" + urlPath + "'";

                      if (jsContent.includes(quotedPath1)) {
                        jsContent = jsContent.split(quotedPath1).join('"' + jsRelativePath + '"');
                        jsModified = true;
                      }
                      if (jsContent.includes(quotedPath2)) {
                        jsContent = jsContent.split(quotedPath2).join("'" + jsRelativePath + "'");
                        jsModified = true;
                      }
                    }
                  } catch {}

                  // 4. Minified JS 대응: 연속된 URL (공백 없이)
                  // 패턴: src:"https://...", href:'https://...'
                  const minPattern1 = ':"' + originalUrl + '"';
                  const minPattern2 = ":'" + originalUrl + "'";
                  const minPattern3 = '="' + originalUrl + '"';
                  const minPattern4 = "='" + originalUrl + "'";

                  if (jsContent.includes(minPattern1)) {
                    jsContent = jsContent.split(minPattern1).join(':"' + jsRelativePath + '"');
                    jsModified = true;
                  }
                  if (jsContent.includes(minPattern2)) {
                    jsContent = jsContent.split(minPattern2).join(":'" + jsRelativePath + "'");
                    jsModified = true;
                  }
                  if (jsContent.includes(minPattern3)) {
                    jsContent = jsContent.split(minPattern3).join('="' + jsRelativePath + '"');
                    jsModified = true;
                  }
                  if (jsContent.includes(minPattern4)) {
                    jsContent = jsContent.split(minPattern4).join("='" + jsRelativePath + "'");
                    jsModified = true;
                  }
                }

                if (jsModified) {
                  await fs.writeFile(filePath, jsContent, 'utf-8');
                  console.log(JSON.stringify({ type: 'js-fixed', path: filePath }));
                }
              } catch (err) {
                console.log(JSON.stringify({ type: 'js-fix-error', path: filePath, error: err.message }));
              }
            }

            // 폰트 다운로드 (강화)'''

# Check if the old code exists
if old_code in content:
    # Replace the code
    new_content = content.replace(old_code, new_code, 1)

    # Write the new content
    with open('vite-web-downloader-plugin.ts', 'w', encoding='utf-8') as f:
        f.write(new_content)

    print("✅ JS URL transformation logic successfully added!")
    print("📍 Location: Lines 2114-2120 (now expanded to include URL transformation)")
    print("📝 Changes:")
    print("  - Added jsFilePaths array to track downloaded JS files")
    print("  - Added URL transformation loop for JS files")
    print("  - Supports 4 URL patterns: string literals, URL objects, relative paths, minified JS")
else:
    print("❌ Old code not found. File may have been modified.")
    print("Please check the file manually.")
