# Web Downloader Link Management Rules

## Overview

이 문서는 Web Downloader의 링크 관리 시스템 개발 시 준수해야 할 규칙을 정의합니다.

---

## MANDATORY RULES

### 1. 파일명 규칙

```
MUST: 모든 다운로드 파일은 정규화된 파일명 사용
FORMAT: {hash}-{originalName}.{ext}
EXAMPLE: a1b2c3d4-logo.png

FORBIDDEN:
- hash만 사용 (a1b2c3d4.png) ❌
- 원본명만 사용 (logo.png) ❌ (충돌 위험)
```

### 2. URL 매핑 규칙

```
MUST: 모든 다운로드 시 resource-map.json 생성/업데이트
LOCATION: {saveDir}/resource-map.json

REQUIRED FIELDS:
- originalUrl: 원본 URL (필수)
- localPath: 로컬 절대 경로 (필수)
- relativePath: 상대 경로 (필수)
- hash: 파일 해시 (필수)
- originalName: 원본 파일명 (필수)
- type: 파일 타입 (image/css/js/font/html/video/audio/other)
- size: 파일 크기 (bytes)
- downloadedAt: 다운로드 시간 (ISO 8601)
```

### 3. 링크 수정 규칙

```
MUST: HTML 저장 시 즉시 링크 수정 (다운로드 후가 아님)

TARGETS:
- src="..." 속성
- href="..." 속성
- background-image: url('...')
- srcset="..." 속성
- @import url('...')

CONVERSION:
- 절대 URL → 상대 경로
- 원본 파일명 → 정규화된 파일명
```

### 4. 컴포넌트 추출 규칙

```
MUST: 마이그레이션 시 컴포넌트 자동 감지

DETECTION SELECTORS:
- header: header, [role="banner"], .header
- footer: footer, [role="contentinfo"], .footer
- navbar: nav, .navbar, [role="navigation"]
- hero: .hero, .hero-section, .banner
- cards: .card, [class*="card"], article

OUTPUT FORMAT:
- TypeScript React 컴포넌트 (.tsx)
- 'use client' directive 포함 (App Router)
- Props interface 정의
```

---

## API Design Rules

### Endpoint Naming

```
PATTERN: /api/downloader/tasks/:taskId/{action}

ACTIONS:
- verify-links   (POST) - 링크 검증
- repair-links   (POST) - 링크 수정
- normalize-files (POST) - 파일명 정규화
- redownload     (POST) - 누락 파일 재다운로드
- migrate        (POST) - Next.js 마이그레이션
```

### Response Format

```typescript
// Success Response
{
  success: true,
  // action-specific fields
  message: string  // 한국어 결과 메시지
}

// Error Response
{
  error: string    // 에러 메시지
}
```

### Error Handling

```
MUST: 모든 API는 적절한 HTTP 상태 코드 반환

200 - 성공
400 - 잘못된 요청
404 - 리소스 없음
500 - 서버 오류
```

---

## UI Rules

### Button Colors

| 기능 | 색상 | Tailwind Class |
|------|------|----------------|
| 링크 검증 | Teal | bg-teal-600 hover:bg-teal-700 |
| 링크 수정 | Orange | bg-orange-600 hover:bg-orange-700 |
| 다시 다운로드 | Cyan | bg-cyan-600 hover:bg-cyan-700 |
| 파일명 정규화 | Indigo | bg-indigo-600 hover:bg-indigo-700 |
| Next.js | Purple | bg-purple-600 hover:bg-purple-700 |
| 강화 | Yellow | bg-yellow-600 hover:bg-yellow-700 |

### Loading States

```
MUST: 버튼 클릭 시 로딩 상태 표시
- disabled 속성 설정
- Loader2 아이콘 animate-spin
- actionLoading 상태 관리
```

### Result Messages

```
MUST: 작업 완료 후 결과 메시지 표시
- success: 초록색 배경
- error: 빨간색 배경
- info: 파란색 배경
- 5초 후 자동 사라짐
```

---

## Testing Rules

### Integration Test Requirements

```
MUST: 새 기능 추가 시 다음 테스트 포함

1. UI 버튼 존재 확인
2. API 엔드포인트 동작 확인
3. 결과 메시지 표시 확인
4. 에러 처리 확인
```

### Visual Test Requirements

```
MUST: Playwright 스크린샷 테스트

OUTPUT: temp-ing/test-*.png
FORMAT: PNG
VIEWPORT: 1920x1080
```

---

## Multi-AI Collaboration Rules

### Discussion Mode

```
TOPIC FORMAT:
{기능명} - {문제 설명}

PARTICIPANTS: ["gemini", "codex", "ollama"]
ROUNDS: 3 (기본값)
```

### Consensus Mode

```
사용 시점:
- 아키텍처 결정 필요 시
- 여러 해결책 중 선택 필요 시
- 중요한 설계 결정 시
```

### Role Assignment

| AI | 역할 |
|----|------|
| Gemini | 파일 전략 및 URL 매핑 설계 |
| Codex | 컴포넌트 감지 알고리즘 |
| Ollama | 마이그레이션 및 테스트 전략 |

---

## Performance Rules

### File Operations

```
MUST:
- 대용량 파일 처리 시 청크 단위 처리
- 비동기 I/O 사용
- 메모리 사용량 모니터링

FORBIDDEN:
- 동기 파일 I/O
- 전체 파일 메모리 로드 (>10MB)
```

### Batch Processing

```
MUST:
- 여러 파일 처리 시 병렬 처리
- Promise.all 또는 작업 큐 사용
- 실패 시 개별 재시도
```

---

## Documentation Rules

```
MUST: 기능 추가 시 문서 업데이트

FILES:
- .nco-workspace/docs/web-downloader-link-management.md
- .nco-workspace/task-master/projects/web-downloader-link-management.json

CONTENTS:
- API Reference 업데이트
- UI 버튼 Reference 업데이트
- Troubleshooting 추가
```

---

## Version History

| 버전 | 날짜 | 변경 내용 |
|------|------|----------|
| 1.0.0 | 2025-12-22 | 초기 규칙 문서 생성 |
