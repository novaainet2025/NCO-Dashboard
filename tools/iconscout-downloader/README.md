# Iconscout Bulk Downloader

Iconscout 유료 구독자를 위한 아이콘 일괄 다운로드 도구입니다.

## 두 가지 방식 지원

| 방식 | 설명 | 비용 |
|------|------|------|
| **Playwright** (권장) | 웹 브라우저 자동화로 다운로드 | 무료 (유료 구독만 필요) |
| API | REST API 사용 | 별도 API 요금 ($499/월~) |

## 사전 요구사항

- **Node.js 18+**
- **Iconscout 유료 구독** (무제한 다운로드 플랜)

## 설치

```bash
cd tools/iconscout-downloader
npm install
```

---

# Playwright 방식 (권장)

## 1. 로그인 (최초 1회)

```bash
npm run login
```

브라우저가 열리면 Iconscout에 로그인하세요. 세션이 자동 저장됩니다.

## 2. 다운로드

```bash
# 카테고리별 다운로드
node playwright-downloader.js --category ui --limit 500

# 검색어로 다운로드
node playwright-downloader.js --search "arrow" --limit 200

# 아이콘 팩 다운로드
node playwright-downloader.js --pack feather-icons

# PNG 형식
node playwright-downloader.js --search "user" --format png --limit 100

# 브라우저 보이게 실행 (디버깅)
node playwright-downloader.js --category business --headed
```

## 3. 배치 다운로드 (50개 카테고리)

```bash
node batch-playwright.js
```

`batch-playwright.js` 파일 상단의 `DOWNLOAD_TASKS`를 수정하여 원하는 카테고리 설정 가능.

## 옵션

| 옵션 | 설명 | 기본값 |
|------|------|--------|
| `--login` | 로그인 (세션 저장) | - |
| `-c, --category <name>` | 카테고리 | - |
| `-s, --search <query>` | 검색어 | - |
| `-p, --pack <name>` | 아이콘 팩 | - |
| `-f, --format <format>` | svg 또는 png | svg |
| `-l, --limit <number>` | 최대 다운로드 수 | 500 |
| `-o, --output <dir>` | 출력 폴더 | ./downloads |
| `--headed` | 브라우저 표시 | false |

---

# API 방식 (별도 요금)

## 설정

1. `.env` 파일 생성:

```bash
cp .env.example .env
```

2. API 키 입력:

```env
ICONSCOUT_CLIENT_ID=your_client_id_here
ICONSCOUT_CLIENT_SECRET=your_client_secret_here
DOWNLOAD_DIR=./downloads
DOWNLOAD_FORMAT=svg
CONCURRENT_DOWNLOADS=5
```

## 사용법

### 기본 명령어

```bash
# 검색어로 다운로드
node index.js --query "arrow" --limit 100

# 카테고리별 다운로드
node index.js --category "ui" --limit 500

# 스타일 지정
node index.js --query "user" --style "line" --limit 100

# PNG 형식으로 다운로드
node index.js --category "business" --format png --limit 200

# 무료 아이콘만
node index.js --query "social" --price free --limit 100
```

### 옵션

| 옵션 | 설명 | 기본값 |
|------|------|--------|
| `-q, --query <query>` | 검색어 | - |
| `-c, --category <category>` | 카테고리 | - |
| `-s, --style <style>` | 스타일 (line, solid, flat 등) | - |
| `-f, --format <format>` | 형식 (svg, png) | svg |
| `-l, --limit <number>` | 최대 다운로드 개수 | 무제한 |
| `-o, --output <dir>` | 출력 디렉토리 | ./downloads |
| `--concurrent <number>` | 동시 다운로드 수 | 5 |
| `--price <price>` | 가격 필터 (free, premium) | - |
| `--search-only` | 검색만 (다운로드 안함) | - |
| `--list-categories` | 카테고리 목록 표시 | - |

### 카테고리 목록 확인

```bash
node index.js --list-categories
```

### 검색만 하기 (다운로드 없이)

```bash
node index.js --query "arrow" --search-only
```

## 배치 다운로드

여러 카테고리를 한번에 다운로드하려면 `batch-download.js` 사용:

```bash
node batch-download.js
```

### 카테고리 설정

`batch-download.js` 파일 상단의 `CATEGORIES` 배열을 수정:

```javascript
const CATEGORIES = [
  { name: 'ui', query: '', limit: 500 },
  { name: 'arrow', query: 'arrow', limit: 200 },
  { name: 'business', query: '', limit: 500 },
  // ... 원하는 카테고리 추가
];
```

## 다운로드 구조

```
downloads/
├── ui/
│   ├── home-icon.svg
│   ├── settings-icon.svg
│   └── ...
├── business/
│   ├── chart-icon.svg
│   ├── money-icon.svg
│   └── ...
└── arrow/
    ├── arrow-up.svg
    ├── arrow-down.svg
    └── ...
```

## API 크레딧

| 에셋 타입 | 크레딧 |
|----------|--------|
| Icon | 1 |
| Illustration | 10 |
| 3D Icon | 15 |
| Lottie Animation | 20 |

## 요금제

| 플랜 | 크레딧/월 | 가격 |
|------|----------|------|
| Startup | 10,000 | $499/월 |
| Growth | 25,000 | $999/월 |
| Growth+ | 55,000 | $1,999/월 |

## 주의사항

1. **Rate Limiting**: API 호출 간 적절한 딜레이가 적용되어 있음
2. **중복 방지**: 이미 다운로드된 파일은 자동 스킵
3. **크레딧 소모**: 다운로드마다 크레딧 소모됨 (아이콘 1개 = 1 크레딧)
4. **저작권**: 다운로드한 아이콘은 Iconscout 라이선스 정책 준수 필요

## 문제 해결

### "Missing API credentials" 오류
→ `.env` 파일에 API 키가 올바르게 설정되었는지 확인

### "Rate limit exceeded" 오류
→ `--concurrent` 값을 낮추거나 잠시 후 재시도

### 다운로드가 느림
→ `--concurrent` 값을 높이거나 (최대 10 권장) 네트워크 확인

## 예시 스크립트

### UI 아이콘 전체 다운로드

```bash
node index.js --category "ui" --format svg --limit 1000 --concurrent 10
```

### 여러 스타일로 다운로드

```bash
# Line 스타일
node index.js --query "user" --style "line" -o ./downloads/user-line

# Solid 스타일
node index.js --query "user" --style "solid" -o ./downloads/user-solid

# Flat 스타일
node index.js --query "user" --style "flat" -o ./downloads/user-flat
```

### 무료 아이콘만 다운로드

```bash
node index.js --category "social" --price free --limit 500
```
