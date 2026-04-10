# CSS 폰트 URL 변환 - 빠른 테스트 가이드

## 🚀 1분 테스트

```bash
# 1. NCO 재시작
npm run nco:start

# 2. 브라우저에서 다운로드
# http://localhost:6260 → Web Downloader → Framer 사이트 다운로드

# 3. 결과 확인 (최신 downloads 폴더)
cd downloads/$(ls -t downloads/ | head -1)

# 4. 외부 URL 검사 (0개면 성공)
grep -r "fonts.gstatic.com\|framerusercontent.com" css/ | wc -l

# 5. 로컬 경로 확인 (1개 이상이면 성공)
grep -r "url(../fonts/" css/ | wc -l
```

## ✅ 성공 기준

### Console 로그
```json
{
  "type": "css-reprocess-summary",
  "totalReprocessed": 3,
  "totalUrlsFixed": 18
}
```

### CSS 파일 예시
```css
/* Before */
src: url(https://fonts.gstatic.com/s/inter/v12/abc.woff2);

/* After */
src: url(../fonts/abc.woff2);
```

### 폰트 로딩 확인
```bash
cd downloads/<task-id>/
python3 -m http.server 8000
# http://localhost:8000 접속 → 폰트 정상 표시
```

## 🐛 트러블슈팅

| 증상 | 원인 | 해결 |
|------|------|------|
| 외부 URL 잔존 | resourceMap 미등록 | downloadUrl() 로그 확인 |
| 404 폰트 에러 | 상대경로 오류 | CSS 파일 위치 확인 |
| 로그 없음 | 폰트 다운로드 실패 | 네트워크 에러 확인 |

## 📝 패치 위치

- **PATCH_1**: Line 2128-2129
- **PATCH_2**: Line 2163-2271

```bash
grep -n "✅ PATCH" vite-web-downloader-plugin.ts
```
