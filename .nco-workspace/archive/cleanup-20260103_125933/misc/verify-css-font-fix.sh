#!/bin/bash

# CSS 폰트 URL 변환 패치 검증 스크립트

echo "======================================================================"
echo "CSS 폰트 URL 변환 패치 검증"
echo "======================================================================"
echo ""

# 1. PATCH_1 확인
echo "✅ PATCH_1 확인..."
if grep -q "PATCH_1: Google Fonts CSS를 cssFilePaths에 추가" vite-web-downloader-plugin.ts; then
  LINE=$(grep -n 'PATCH_1' vite-web-downloader-plugin.ts | cut -d: -f1)
  echo "   ✓ PATCH_1 발견 (Line $LINE)"
else
  echo "   ✗ PATCH_1 없음 - 패치 실패!"
  exit 1
fi

# 2. PATCH_2 확인
echo "✅ PATCH_2 확인..."
if grep -q "PATCH_2: 모든 CSS 파일 재검증" vite-web-downloader-plugin.ts; then
  LINE=$(grep -n 'PATCH_2' vite-web-downloader-plugin.ts | cut -d: -f1)
  echo "   ✓ PATCH_2 발견 (Line $LINE)"
else
  echo "   ✗ PATCH_2 없음 - 패치 실패!"
  exit 1
fi

# 3. cssFilePaths.push 확인 (수정된 검증)
echo "✅ cssFilePaths.push 확인..."
if grep -B3 -A3 "PATCH_1" vite-web-downloader-plugin.ts | grep -q "cssFilePaths.push"; then
  echo "   ✓ Google Fonts CSS가 cssFilePaths에 추가됨"
else
  echo "   ✗ cssFilePaths.push 없음 - 패치 불완전!"
  exit 1
fi

# 4. 재검증 로직 확인
echo "✅ CSS 재검증 로직 확인..."
if grep -q "css-reprocess-summary" vite-web-downloader-plugin.ts; then
  echo "   ✓ 재검증 로그 출력 코드 존재"
else
  echo "   ✗ 재검증 로직 없음 - 패치 불완전!"
  exit 1
fi

# 5. 파일 크기 확인
echo "✅ 파일 크기 확인..."
FILE_SIZE=$(wc -l < vite-web-downloader-plugin.ts)
if [ "$FILE_SIZE" -gt 2500 ]; then
  echo "   ✓ 파일 크기 정상 ($FILE_SIZE lines)"
else
  echo "   ✗ 파일 크기 비정상 ($FILE_SIZE lines) - 패치 누락 가능성"
  exit 1
fi

# 6. 문서 존재 확인
echo "✅ 문서 확인..."
DOCS=(
  "CSS-FONT-URL-FIX.md"
  "css-font-url-fix.patch.js"
  "css-font-url-fix.diff"
  "CSS-FONT-URL-FIX-IMPLEMENTATION-SUMMARY.md"
  "CSS-FONT-URL-FIX-QUICK-TEST.md"
  "CSS-FONT-URL-FIX-COMPLETE.md"
)

DOC_COUNT=0
for doc in "${DOCS[@]}"; do
  if [ -f "$doc" ]; then
    echo "   ✓ $doc"
    ((DOC_COUNT++))
  fi
done
echo "   ($DOC_COUNT/6 문서 생성됨)"

echo ""
echo "======================================================================"
echo "✅ 모든 검증 통과!"
echo "======================================================================"
echo ""
echo "패치 상세:"
echo "  - PATCH_1: Google Fonts CSS를 cssFilePaths에 추가"
echo "  - PATCH_2: 모든 CSS 파일 재검증 (109줄)"
echo "  - 총 파일 크기: $FILE_SIZE lines"
echo ""
echo "다음 단계:"
echo "1. npm run nco:start"
echo "2. Web Downloader로 Framer 사이트 다운로드"
echo "3. CSS-FONT-URL-FIX-QUICK-TEST.md 참조하여 결과 확인"
echo ""
echo "빠른 테스트:"
echo '  cd downloads/$(ls -t downloads/ | head -1)'
echo '  grep -r "fonts.gstatic.com\|framerusercontent.com" css/ | wc -l  # 0이면 성공'
echo ""
echo "======================================================================"
