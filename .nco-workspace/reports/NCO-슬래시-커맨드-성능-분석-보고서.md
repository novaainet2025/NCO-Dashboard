# NCO 슬래시 커맨드 성능 분석 보고서

**분석일:** 2026-01-29
**대상:** NCO Dashboard 커스텀 슬래시 커맨드 전체 (43개)
**분석 기반:** `.claude/commands/*.md`, `.nco-workspace/skills-stats.json`, `.nco-workspace/tool-usage.json`, `.nco-workspace/learning-data.json`

---

## 1. 전체 현황

| 항목 | 값 |
|------|------|
| 총 커맨드 수 | **43개** |
| 카테고리 | 7개 (시스템, AI 협업, 디버깅, 워크스페이스, OpenCode, 규칙, 유틸리티) |
| AI 프로바이더 | 9개 |
| 통신 프로토콜 | WebSocket(6), REST(35), SSE(2), MCP(4), CLI(4) |

---

## 2. 카테고리별 최고 성과 커맨드

### A. AI 협업 (핵심 기능) — 11개 커맨드

| 순위 | 커맨드 | 최적 용도 | 품질 | 속도 | 추천도 |
|------|--------|-----------|------|------|--------|
| 1 | `/nco-discussion` | 다중 AI 토론 (기본 모드) | ★★★★★ | ★★★★ | **필수** |
| 2 | `/nco-realtime` | 빠른 실시간 토론 시작 | ★★★★ | ★★★★★ | **최우선** |
| 3 | `/nco-consensus` | AI 합의 도출 | ★★★★★ | ★★★ | 높음 |
| 4 | `/nco-hive` | 9 AI = 1 집단지성 | ★★★★★ | ★★ | 복잡 작업 |
| 5 | `/nco-commander` | 계층적 AI 지휘 | ★★★★ | ★★★ | 대규모 작업 |
| 6 | `/nco-parallel` | 독립 작업 병렬 처리 | ★★★★ | ★★★★★ | 높음 |
| 7 | `/nco-conductor` | 자동 AI 선택/파견 | ★★★★ | ★★★★ | 자동화 |
| 8 | `/nco-task` | 단일 AI 위임 | ★★★ | ★★★★★ | 단순 작업 |
| 9 | `/nco-broadcast` | 전체 AI 방송 | ★★★ | ★★ | 비추천* |

> *`/nco-broadcast`는 `/nco-parallel` 또는 `/nco-realtime`으로 대체 권장

**최적 선택 가이드:**

| 작업 복잡도 | 추천 커맨드 | AI 수 |
|-------------|------------|-------|
| 단순 (1-4) | `/nco-task` | 1-2 |
| 중간 (5-7) | `/nco-discussion` 또는 `/nco-parallel` | 2-3 |
| 복잡 (8-10) | `/nco-consensus` 또는 `/nco-hive` | 3-9 |

---

### B. 디버깅 — 7개 커맨드

| 커맨드 | 최적 용도 | 도구 | 추천도 |
|--------|-----------|------|--------|
| `/nco-debug` | **종합 디버깅 (필수)** | MCP Playwright 11개 | ★★★★★ |
| `/nco-debug-browser` | CDP 심층 브라우저 디버깅 | Playwright CDP | ★★★★ |
| `/nco-debug-console` | 런타임 에러 추적 | Console Messages | ★★★★ |
| `/nco-debug-network` | API/CORS/네트워크 분석 | HAR, curl | ★★★★ |
| `/nco-hmr` | HMR 상태 확인 | WebSocket, PM2 | ★★★ |
| `/nco-test-api` | API 엔드포인트 검증 | curl | ★★★ |
| `/nco-tools` | 사용 가능 도구 탐색 | curl | ★★★ |

**디버깅 우선순위:** `/nco-debug` → `/nco-debug-console` → `/nco-debug-network` → `/nco-debug-browser`

---

### C. 시스템 관리 — 8개 커맨드

| 커맨드 | 최적 용도 | 추천도 |
|--------|-----------|--------|
| `/nco-start` | 풀스택 시작 (9개 모드) | ★★★★★ |
| `/nco-status` | 전체 헬스체크 | ★★★★★ |
| `/nco-stop` | 서비스 종료 | ★★★★ |
| `/nco-init` | 최초 워크스페이스 설정 | ★★★★ |
| `/nco-verify` | 글로벌 설정 검증 | ★★★ |
| `/nco-optimize` | 최적화 마스터플랜 | ★★★★★ |
| `/nco-dashboard` | 대시보드 개발 서버 시작 | ★★★★ |
| `/nco-logs` | 엔진 로그 조회 | ★★★ |

---

### D. OpenCode 전용 — 5개 커맨드

| 커맨드 | 최적 용도 | 특이사항 |
|--------|-----------|----------|
| `/ultrawork` | 복잡 작업 전자동화 | 모든 OpenCode 기능 활성 |
| `/opencode-agents` | Sisyphus 에이전트 오케스트레이션 | "완료까지 반복" 철학 |
| `/opencode-run` | 직접 모델 실행 | 36개 무료 모델 |
| `/opencode-models` | 모델 목록 확인 | Antigravity+Gemini+Native |
| `/opencode-help` | 레퍼런스 | 문서만 |

---

### E. 워크스페이스 관리 — 4개 커맨드

| 커맨드 | 최적 용도 | 추천도 |
|--------|-----------|--------|
| `/nco-workspace` | 멀티 프로젝트 관리 | ★★★★ |
| `/nco-plan-sync` | 플랜 양방향 동기화 | ★★★★ |
| `/nco-skills` | 스킬 탐색/관리 | ★★★ |
| `/nco-daemons` | AI 데몬 라이프사이클 | ★★★ |

---

### F. 규칙 & 레퍼런스 — 3개 커맨드

| 커맨드 | 최적 용도 | 로딩 방식 |
|--------|-----------|----------|
| `/nco-tier1` | 절대 규칙 (14개) | 매 세션 자동 로드 |
| `/nco-tier2` | 세션 규칙 | 작업 유형별 자동 로드 |
| `/nco-tier3` | 참조 색인 | 필요시 수동 로드 |

---

### G. 유틸리티 — 6개 커맨드

| 커맨드 | 최적 용도 |
|--------|-----------|
| `/nco` | 글로벌 메뉴 (진입점) |
| `/nco-help` | 전체 커맨드 레퍼런스 |
| `/nco-comm-methods` | 통신 방식 가이드 (REST/WS/SSE) |
| `/nco-comm-compare` | 통신 성능 비교표 |
| `/nco-issue` | 이슈 로깅 |
| `/nco-verify` | 글로벌 설정 검증 |

---

## 3. 실사용 데이터 기반 분석

### AI 프로바이더 사용 빈도 (tool-usage.json 기반)

| 순위 | 프로바이더 | 점수 | 역할 | 사용 빈도 |
|------|-----------|------|------|----------|
| 1 | **gemini** | 85 | Supervisor | **가장 높음** |
| 2 | **claude-code** | 95 | Commander | 높음 |
| 3 | **opencode** | 90 | Super Provider | 중간-높음 |
| 4 | **cursor-agent** | 78 | Analyst | 중간 |
| 5 | **aider** | 82 | Worker | 중간 |
| 6 | **codex** | 83 | Worker | 낮음 |
| 7 | **copilot** | 75 | Worker | 낮음 |
| 8 | **ollama** | 70 | Worker | 낮음 |
| 9 | **gemini-api** | 85 | Supervisor | API 기반 (14-key rotation) |

> **주목:** gemini가 사용 빈도 1위인 이유는 discussion/parallel의 기본 참여자이며 응답 속도가 빠르기 때문

### 스킬 사용량 (skills-stats.json 기반)

- 총 다운로드: **56건** / 고유 스킬: **25종**
- 학습 성공률: **높음** (대부분 작업 성공)
- 일반적 토론 라운드: **3라운드**

---

## 4. 작업 유형별 최적 커맨드 매트릭스

| 작업 유형 | 1순위 | 2순위 | 이유 |
|-----------|-------|-------|------|
| **코드 리뷰** | `/nco-discussion` | `/nco-consensus` | 다양한 관점 확보 |
| **버그 수정** | `/nco-debug` → `/nco-task` | `/nco-parallel` | 자가 진단 후 위임 |
| **새 기능 개발** | `/nco-commander` | `/nco-hive` | 계층적 분업 |
| **리팩토링** | `/nco-parallel` | `/nco-task aider` | 병렬 처리 효율적 |
| **아키텍처 설계** | `/nco-consensus` | `/nco-hive` | 합의 도출 필수 |
| **성능 최적화** | `/nco-optimize` | `/nco-discussion` | 전문 최적화 플랜 |
| **UI 디버깅** | `/nco-debug-browser` | `/nco-debug-console` | CDP 직접 접근 |
| **API 문제** | `/nco-debug-network` | `/nco-test-api` | 네트워크 분석 |
| **단순 코드 생성** | `/nco-task codex` | `/opencode-run` | 단일 AI로 충분 |
| **문서화** | `/nco-task gemini` | `/nco-parallel` | gemini 문서 작성 우수 |
| **대규모 복잡 작업** | `/nco-hive` | `/ultrawork` | 집단지성 또는 전자동화 |

---

## 5. 커맨드별 상세 명세

### AI 협업 커맨드 상세

#### `/nco-discussion` (PRIMARY MODE)
- **프로토콜:** WebSocket-first, REST fallback
- **기본 참여자:** gemini, claude-code (커스텀 가능)
- **기능:** 라이브 스트리밍, 개입, 감정 수렴
- **엔드포인트:** `ws://localhost:6201`

#### `/nco-realtime` (INSTANT START)
- **프로토콜:** WebSocket
- **기본 참여자:** gemini, claude-code
- **기능:** 토큰별 스트리밍, 감정 분석, 토픽 트래킹
- **특징:** 가장 빠른 시작 속도

#### `/nco-consensus`
- **프로토콜:** WebSocket
- **기본 참여자:** gemini, claude-code, cursor-agent
- **기능:** 합의 추적, 반대 의견 기록, 신뢰도 레벨

#### `/nco-hive`
- **프로토콜:** WebSocket + Redis + SQLite
- **기본 참여자:** gemini, claude-code, aider (전체 확장 가능)
- **5원칙:** 컨텍스트 공유, 실시간 동기화, 대화 공유, 단일 정체성, 집단지성
- **엔드포인트:** `/api/orchestrator/hive`

#### `/nco-commander`
- **계층 구조:**
  - Commander: claude-code, opencode
  - Vice Commander: gemini, aider
  - Worker: codex, cursor-agent, copilot, ollama
- **엔드포인트:** `/api/orchestrator/mission`

#### `/nco-conductor`
- **특징:** 작업 분석 → 복잡도 스코어링 → 자동 에스컬레이션
- **AI 선택:** 작업 특성에 따라 자동

#### `/nco-parallel`
- **프로토콜:** WebSocket (내부적으로 discussion 세션 생성)
- **기본 참여자:** gemini, claude-code, cursor-agent
- **기능:** 집계 비교, 성능 메트릭

#### `/nco-task`
- **프로토콜:** REST → 실시간 세션 생성
- **구문:** `/nco-task <provider> <prompt>`
- **특징:** 오버헤드 최소, 단일 AI 직접 위임

---

### 디버깅 커맨드 상세

#### `/nco-debug` (COMPREHENSIVE)
- **도구:** MCP Playwright 11개 도구
- **카테고리:** UI, API, WebSocket, Performance
- **P0 규칙:** AI가 직접 디버깅, 사용자에게 확인 요청 금지

#### `/nco-debug-browser`
- **도구:** Chrome DevTools Protocol (CDP)
- **도메인:** Runtime, DOM, Network, Page
- **도구 목록:** `browser_evaluate`, `browser_snapshot`, `browser_console_messages` 등

#### `/nco-debug-console`
- **레벨:** error, warning, info, debug
- **워크플로우:** 캡처 → 스택 트레이스 분석 → 수정 → 검증

#### `/nco-debug-network`
- **기능:** HAR 생성, 성능 메트릭, 타임아웃 진단

---

### 시스템 관리 커맨드 상세

#### `/nco-start`
- **9개 모드:** Smart, Quick, Backend Only, Dev Dashboard, Prod Dashboard 등
- **도구:** PM2, Redis, curl

#### `/nco-init`
- **10단계:**
  1. NCO API 연결 확인
  2. 기존 워크스페이스 확인
  3. 워크스페이스 등록
  4. `.nco/config.json` 생성
  5. `.nco-workspace/` 구조 생성
  6. 설정 검증
  7. Claude Code statusline 설정 (9 AI)
  8. 글로벌 NCO 커맨드 동기화
  9. 전체 CLI 동기화 (Cursor, OpenCode, Aider 등)
  10. NCO 시스템 자동 시작

---

## 6. 통신 프로토콜 비교

| 프로토콜 | 사용 커맨드 수 | 주요 엔드포인트 | 속도 | 안정성 |
|----------|---------------|----------------|------|--------|
| **WebSocket** | 6 | `ws://localhost:6201` | ★★★★★ | ★★★★ |
| **REST API** | 35 | `http://localhost:6200` | ★★★ | ★★★★★ |
| **SSE** | 2 | 로그 스트림 | ★★★★ | ★★★ |
| **MCP Tools** | 4 | Playwright CDP | ★★★★ | ★★★★ |
| **Direct CLI** | 4 | opencode 바이너리 | ★★★ | ★★★ |

---

## 7. 복잡도 분포

| 복잡도 | 커맨드 수 | 해당 커맨드 |
|--------|----------|------------|
| 1-2 (Low) | 15 | status, help, providers, logs, tier1-3, models 등 |
| 3-5 (Medium-Low) | 10 | verify, hmr, test-api, workspace, skills 등 |
| 5-7 (Medium) | 11 | discussion, parallel, task, realtime, plan-sync 등 |
| 7-9 (High) | 5 | debug, consensus, commander, conductor, hive |
| 9-10 (Very High) | 2 | optimize, ultrawork |

---

## 8. 핵심 결론

### 가장 높은 품질 보장 커맨드 TOP 5

| 순위 | 커맨드 | 이유 |
|------|--------|------|
| 1 | **`/nco-discussion`** | 기본 모드, WebSocket 실시간, 다중 AI 관점 → 품질 최고 |
| 2 | **`/nco-consensus`** | 합의 도달까지 반복 → 결정 품질 최고 |
| 3 | **`/nco-debug`** | MCP Playwright 11개 도구 → 자가 디버깅 품질 최고 |
| 4 | **`/nco-hive`** | 9 AI 집단지성 → 복잡 작업 품질 최고 |
| 5 | **`/nco-commander`** | 계층적 분업 → 대규모 작업 관리 최고 |

### 가장 높은 성과(속도) 보장 커맨드 TOP 5

| 순위 | 커맨드 | 이유 |
|------|--------|------|
| 1 | **`/nco-realtime`** | 즉시 시작, WebSocket 스트리밍 |
| 2 | **`/nco-parallel`** | 동시 병렬 처리 |
| 3 | **`/nco-task`** | 단일 AI 직접 위임, 오버헤드 최소 |
| 4 | **`/nco-status`** | 1초 이내 전체 상태 확인 |
| 5 | **`/ultrawork`** | OpenCode 전기능 자동 활성화 |

### 비추천 / 대체 필요

| 커맨드 | 문제 | 대체 |
|--------|------|------|
| `/nco-broadcast` | 느리고 비효율적 | `/nco-parallel` |
| `/nco-logs` (단독) | 수동 로그 확인 | `/nco-debug` |

---

## 9. 필수 보고 형식 (모든 커맨드 공통)

```markdown
## NCO 실행 보고서

### 참여 AI
| AI Provider | 역할 | 사용한 도구 | 수행한 작업 | 결과 |
|-------------|------|------------|------------|------|
| (AI 이름) | Commander/Vice/Worker | curl, Bash, Read 등 | 작업 내용 | ✅/❌ |

### 실패한 AI (있는 경우)
| AI Provider | 실패 원인 | 에러 메시지 |
|-------------|----------|------------|
| (AI 이름) | timeout/rate-limit/error | 에러 내용 |

### 결과 요약
- 성공: N개 AI / 총 N개 AI
- 소요 시간: Nms
- 출처: (provider) via (method)
- 검증: (검증 방법)
```

---

## 10. Commander 계층 구조 참조

```
User (Supreme Commander)
  └── Claude Code (Commander) — 점수 95
        ├── OpenCode (Super Provider) — 점수 90, 75+ LLMs
        ├── Gemini (Vice Commander) — 점수 85
        ├── Gemini API (Vice Commander) — 점수 85, 14-key rotation
        ├── Aider (Vice Commander) — 점수 82
        ├── Codex (Worker) — 점수 83
        ├── Cursor Agent (Analyst) — 점수 78
        ├── Copilot (Worker) — 점수 75
        └── Ollama (Worker) — 점수 70, 로컬 실행
```

---

*이 보고서는 NCO Dashboard의 `.claude/commands/` 43개 커맨드 파일, `.nco-workspace/skills-stats.json`, `.nco-workspace/tool-usage.json`, `.nco-workspace/learning-data.json` 데이터를 기반으로 작성되었습니다.*
