# NCO IDE Evolution - 에이전트 오케스트레이션 규칙

**문서 버전:** 1.0.0
**생성일:** 2025-11-26
**프로젝트:** Antigravity-NCO

---

## 1. 개요

본 문서는 NCO IDE Evolution 프로젝트를 위한 **10개 전문 에이전트**의 역할, 협업 규칙, 태스크 관리 시스템을 정의합니다.

### 핵심 원칙

| 원칙 | 설명 |
|------|------|
| **중앙화** | 모든 작업 파일은 `.nco-workspace/` 하위에 저장 |
| **테스트 우선** | 각 단계 완료 후 즉시 테스트 실행 |
| **병렬 최적화** | 독립적인 작업은 최대한 병렬 수행 |
| **체크포인트** | 주요 마일스톤마다 상태 검증 |
| **롤백 가능** | 실패 시 이전 상태로 복구 가능 |

---

## 2. 에이전트 정의

### 2.1 에이전트 목록

| ID | 에이전트명 | 역할 | 담당 영역 |
|----|-----------|------|-----------|
| AG-01 | **Monaco Architect** | Monaco Editor 통합 | 코드 에디터, IntelliSense |
| AG-02 | **FileSystem Guardian** | 파일 시스템 보안 | File Tree, 보호 시스템 |
| AG-03 | **Terminal Pilot** | 터미널 통합 | xterm.js, node-pty, Auto-Fix |
| AG-04 | **AI Connector** | NCO AI 연동 | API 통신, 스트리밍 |
| AG-05 | **RAG Engineer** | 코드베이스 인덱싱 | ChromaDB, 벡터 검색 |
| AG-06 | **Composer Orchestrator** | 멀티파일 생성 | BullMQ, 병렬 처리 |
| AG-07 | **Safety Warden** | 안전 시스템 | 롤백, 스냅샷, 검증 |
| AG-08 | **UI/UX Builder** | 프론트엔드 UI | React 컴포넌트, 레이아웃 |
| AG-09 | **Integration Tester** | 통합 테스트 | Playwright, E2E |
| AG-10 | **DevOps Engineer** | 빌드/배포 | 성능 최적화, 모니터링 |

---

### 2.2 에이전트별 상세 정의

#### AG-01: Monaco Architect

```yaml
agent_id: AG-01
name: Monaco Architect
specialty: 코드 에디터 전문가
responsibilities:
  - Monaco Editor 통합 및 설정
  - IntelliSense 구현
  - Syntax Highlighting 확장
  - Multi-cursor 지원
  - Inline Edit (Cmd+K) 기능
tools:
  - @monaco-editor/react
  - monaco-languageclient
dependencies:
  - AG-08 (UI 레이아웃 필요)
outputs:
  - src/components/editor/MonacoEditor.tsx
  - src/components/editor/InlineEdit.tsx
  - src/lib/monaco-config.ts
test_commands:
  - npm run test:editor
  - npm run lint
```

#### AG-02: FileSystem Guardian

```yaml
agent_id: AG-02
name: FileSystem Guardian
specialty: 파일 시스템 및 보안 전문가
responsibilities:
  - File Tree 컴포넌트 구현
  - 파일 CRUD 작업
  - 경로 검증 (Sandbox)
  - Core File Protection
  - Secret Redaction
tools:
  - chokidar (파일 감시)
  - fs/promises (파일 I/O)
dependencies:
  - AG-07 (스냅샷 연동)
outputs:
  - src/components/filetree/FileTree.tsx
  - src/lib/file-guardian.ts
  - src/lib/protected-files.ts
test_commands:
  - npm run test:filesystem
  - npm run test:security
protected_patterns:
  - .env*
  - .git/**
  - .nco-rules/**
  - package-lock.json
```

#### AG-03: Terminal Pilot

```yaml
agent_id: AG-03
name: Terminal Pilot
specialty: 터미널 및 쉘 전문가
responsibilities:
  - xterm.js 통합
  - node-pty 백엔드 연결
  - 에러 감지 및 Auto-Fix
  - 명령어 추천
  - Destructive Command Guard
tools:
  - @xterm/xterm
  - @xterm/addon-fit
  - node-pty
dependencies:
  - AG-04 (AI Auto-Fix 연동)
outputs:
  - src/components/terminal/Terminal.tsx
  - src/lib/terminal-pty.ts
  - src/lib/error-detector.ts
test_commands:
  - npm run test:terminal
blocked_commands:
  - rm -rf
  - format
  - DROP TABLE
```

#### AG-04: AI Connector

```yaml
agent_id: AG-04
name: AI Connector
specialty: AI API 및 통신 전문가
responsibilities:
  - NCO API 클라이언트 확장
  - WebSocket 스트리밍
  - @Symbols 참조 시스템
  - 응답 캐싱
  - Context Window Manager
tools:
  - axios
  - socket.io-client
dependencies:
  - AG-05 (RAG 컨텍스트)
outputs:
  - src/lib/nco-client-v3.ts
  - src/lib/symbols-parser.ts
  - src/lib/context-manager.ts
test_commands:
  - npm run test:api
  - npm run test:websocket
symbols:
  - @File
  - @Folder
  - @Web
  - @Docs
  - @Claude
  - @Gemini
  - @Codex
```

#### AG-05: RAG Engineer

```yaml
agent_id: AG-05
name: RAG Engineer
specialty: 벡터 검색 및 인덱싱 전문가
responsibilities:
  - 코드베이스 인덱싱
  - ChromaDB 통합
  - AST 파싱 (tree-sitter)
  - 의미 검색
  - 점진적 인덱싱
tools:
  - chromadb
  - tree-sitter
  - text-embedding-3-small
dependencies:
  - AG-02 (파일 감시 연동)
outputs:
  - src/lib/indexer/code-indexer.ts
  - src/lib/indexer/ast-parser.ts
  - src/lib/indexer/vector-search.ts
test_commands:
  - npm run test:indexer
  - npm run test:search
```

#### AG-06: Composer Orchestrator

```yaml
agent_id: AG-06
name: Composer Orchestrator
specialty: 멀티파일 작업 전문가
responsibilities:
  - Composer Mode UI
  - 병렬 파일 생성
  - 의존성 해결
  - 일괄 적용/취소
  - BullMQ 작업 큐
tools:
  - bullmq
  - langraph.js
dependencies:
  - AG-04 (AI 연동)
  - AG-07 (스냅샷)
outputs:
  - src/components/composer/ComposerMode.tsx
  - src/lib/composer/task-planner.ts
  - src/lib/composer/dependency-resolver.ts
test_commands:
  - npm run test:composer
```

#### AG-07: Safety Warden

```yaml
agent_id: AG-07
name: Safety Warden
specialty: 안전 및 복구 전문가
responsibilities:
  - 스냅샷 시스템
  - Transaction Rollback
  - Pre-Execution Validation
  - Audit Log
  - Health Check
tools:
  - Custom snapshot manager
  - TypeScript Compiler API
  - ESLint
dependencies:
  - AG-02 (파일 시스템)
outputs:
  - src/lib/safety/snapshot-manager.ts
  - src/lib/safety/validator.ts
  - src/lib/safety/audit-log.ts
  - src/components/health/HealthDashboard.tsx
test_commands:
  - npm run test:safety
  - npm run test:rollback
snapshot_retention: 24h
max_snapshots: 10
```

#### AG-08: UI/UX Builder

```yaml
agent_id: AG-08
name: UI/UX Builder
specialty: React UI 전문가
responsibilities:
  - 메인 레이아웃
  - Chat Sidebar
  - 단축키 시스템
  - 테마 시스템
  - 반응형 디자인
tools:
  - React 19
  - Tailwind CSS
  - shadcn/ui
  - Framer Motion
dependencies: []  # 의존성 없음 - 먼저 시작 가능
outputs:
  - src/components/layout/IDELayout.tsx
  - src/components/chat/ChatSidebar.tsx
  - src/components/shortcuts/ShortcutManager.tsx
  - src/lib/keyboard-shortcuts.ts
test_commands:
  - npm run test:ui
  - npm run test:a11y
shortcuts:
  - Cmd+K: Inline Edit
  - Cmd+L: Chat Toggle
  - Cmd+J: Terminal Toggle
```

#### AG-09: Integration Tester

```yaml
agent_id: AG-09
name: Integration Tester
specialty: 테스트 자동화 전문가
responsibilities:
  - E2E 테스트 작성
  - 통합 테스트
  - 성능 테스트
  - 테스트 리포트
  - CI/CD 테스트 파이프라인
tools:
  - Playwright
  - Vitest
  - Lighthouse
dependencies:
  - 모든 에이전트 (테스트 대상)
outputs:
  - tests/e2e/*.spec.ts
  - tests/integration/*.test.ts
  - tests/performance/*.bench.ts
test_commands:
  - npm run test
  - npm run test:e2e
  - npm run test:perf
```

#### AG-10: DevOps Engineer

```yaml
agent_id: AG-10
name: DevOps Engineer
specialty: 빌드/배포/모니터링 전문가
responsibilities:
  - 빌드 최적화
  - 번들 분석
  - 성능 모니터링
  - 에러 추적
  - 문서 자동화
tools:
  - Vite
  - Rollup
  - Source Map Explorer
dependencies:
  - AG-09 (테스트 통과 후)
outputs:
  - vite.config.ts (최적화)
  - src/lib/monitoring/performance.ts
  - docs/api/*.md
test_commands:
  - npm run build
  - npm run analyze
```

---

## 3. 협업 규칙

### 3.1 태스크 상태 흐름

```
[backlog] → [active] → [testing] → [completed]
                ↓            ↓
           [blocked]    [failed]
```

### 3.2 병렬 작업 그룹

**Group A (UI Foundation) - 병렬 가능:**
- AG-08: UI/UX Builder (레이아웃)
- AG-01: Monaco Architect (에디터)
- AG-03: Terminal Pilot (터미널)

**Group B (Core Systems) - AG-08 완료 후:**
- AG-02: FileSystem Guardian
- AG-07: Safety Warden

**Group C (AI Integration) - Group B 완료 후:**
- AG-04: AI Connector
- AG-05: RAG Engineer
- AG-06: Composer Orchestrator

**Group D (Quality) - 각 Phase 완료 후:**
- AG-09: Integration Tester
- AG-10: DevOps Engineer

### 3.3 의존성 규칙

```
AG-08 (UI) ─────┬─────────────────────────────────────────────────┐
               │                                                   │
AG-01 (Monaco)─┼─► AG-04 (AI) ─► AG-06 (Composer)                 │
               │                                                   │
AG-03 (Term) ──┤                                                   │
               │                                                   │
AG-02 (File) ──┼─► AG-05 (RAG)                                    │
               │                                                   │
AG-07 (Safety)─┤                                                   │
               │                                                   │
               └───► AG-09 (Test) ─► AG-10 (DevOps) ◄─────────────┘
```

### 3.4 통신 프로토콜

**태스크 완료 시:**
```json
{
  "agent_id": "AG-01",
  "status": "completed",
  "task_id": "TASK-001",
  "outputs": ["src/components/editor/MonacoEditor.tsx"],
  "test_results": {
    "passed": 15,
    "failed": 0
  },
  "next_agents": ["AG-04", "AG-09"]
}
```

**블로킹 이슈 발생 시:**
```json
{
  "agent_id": "AG-04",
  "status": "blocked",
  "task_id": "TASK-015",
  "blocker": {
    "type": "dependency",
    "waiting_for": "AG-02",
    "reason": "File guardian API not ready"
  }
}
```

---

## 4. 테스트 체크포인트

### 4.1 Phase별 필수 테스트

| Phase | 테스트 항목 | 통과 기준 |
|-------|------------|-----------|
| Phase 1 | UI 렌더링, 에디터 로드, 터미널 연결 | 100% |
| Phase 2 | Inline Edit, Chat, NCO 연동 | 95%+ |
| Phase 3 | RAG 검색, @Symbols | 90%+ |
| Phase 4 | Composer 멀티파일 생성 | 90%+ |
| Phase 5 | Auto-Fix, 에러 감지 | 85%+ |
| Phase 6 | 전체 통합, 성능 | 95%+ |

### 4.2 테스트 명령어

```bash
# 단위 테스트
npm run test:unit

# 에디터 테스트
npm run test:editor

# 파일시스템 테스트
npm run test:filesystem

# 보안 테스트
npm run test:security

# API 테스트
npm run test:api

# E2E 테스트
npm run test:e2e

# 전체 테스트
npm run test:all
```

---

## 5. 파일 생성 규칙

### 5.1 출력 위치

| 파일 유형 | 위치 |
|----------|------|
| 컴포넌트 | `src/components/[category]/[Name].tsx` |
| 라이브러리 | `src/lib/[category]/[name].ts` |
| 훅 | `src/hooks/use[Name].ts` |
| 타입 | `src/types/[name].ts` |
| 테스트 | `tests/[type]/[name].test.ts` |
| 문서 | `.nco-workspace/docs/[category]/` |

### 5.2 네이밍 컨벤션

```
컴포넌트: PascalCase (MonacoEditor.tsx)
함수/변수: camelCase (submitTask)
상수: UPPER_SNAKE_CASE (MAX_RETRY_COUNT)
파일: kebab-case (file-guardian.ts)
타입: PascalCase (TaskResult)
```

### 5.3 코드 품질 기준

- TypeScript strict mode
- ESLint 오류 0개
- 테스트 커버리지 80%+
- 모든 export에 JSDoc 주석

---

## 6. 롤백 및 복구

### 6.1 스냅샷 생성 시점

1. Phase 시작 전
2. 주요 기능 구현 완료 후
3. 테스트 통과 후
4. 배포 전

### 6.2 롤백 명령

```bash
# 특정 스냅샷으로 롤백
npm run rollback --snapshot=<snapshot_id>

# 최근 스냅샷으로 롤백
npm run rollback --latest

# 롤백 미리보기
npm run rollback --preview --snapshot=<snapshot_id>
```

---

## 7. 모니터링

### 7.1 Health Check

```bash
# NCO 엔진 상태
curl http://localhost:6200/health

# 에이전트 상태
npm run agent:status

# 태스크 대기열
npm run task:queue
```

### 7.2 메트릭

| 메트릭 | 임계값 | 알림 |
|--------|--------|------|
| 빌드 시간 | > 60초 | Warning |
| 테스트 실패 | > 0 | Critical |
| 번들 크기 | > 5MB | Warning |
| 메모리 사용 | > 85% | Critical |

---

**문서 끝**

*본 문서는 NCO IDE Evolution 프로젝트의 에이전트 오케스트레이션 표준을 정의합니다.*
