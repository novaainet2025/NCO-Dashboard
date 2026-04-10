# MANDATORY-FILE-MANAGEMENT-RULES.md

**Version:** 1.0.0
**Created:** 2026-02-01
**Source:** NCO AI Discussion (8 AIs, 3 rounds, 24 responses)
**Discussion ID:** a493f079-f20c-45af-b055-bad2d66a6e67

---

## Overview

AI CLI 도구(Claude Code, Gemini, Codex 등)가 파일을 생성/수정/삭제할 때 반드시 따라야 하는 규칙.
이 규칙은 NCO AI 토론을 통해 8개 AI(gemini, gemini-api, ollama, claude-code, copilot, cursor-agent, aider, opencode)가 3라운드에 걸쳐 합의한 결과입니다.

---

## Rule FM-1: Edit > Create (수정 우선 원칙)

**Priority: P0 (ABSOLUTE)**

기존 파일 수정을 새 파일 생성보다 항상 우선한다.

### 생성 허용 조건 (모두 충족해야 함)

| # | 조건 | 설명 |
|---|------|------|
| FM-1a | **새로운 책임** | 기존 파일의 책임 범위를 벗어나는 완전히 새로운 기능/모듈/컴포넌트 |
| FM-1b | **사전 검색 완료** | 대상 디렉토리 + 상위 레이어에서 동일/유사 책임 파일이 없음을 확인 |
| FM-1c | **구조적 필요** | 사용자 명시 요청, 또는 기존 파일의 응집도가 낮아져 분리가 필요한 경우 |

### 수정 우선 조건

| 상황 | 행동 |
|------|------|
| 기존 기능 개선/확장 | **수정** |
| 버그 수정 | **수정** |
| 리팩토링 (책임 변경 없음) | **수정** |
| 유틸/타입 추가 (기존 파일 범위 내) | **수정** |
| 성능 최적화 | **수정** |

### 파일 분리 판단 기준

**줄 수보다 응집도와 책임 수가 우선:**

```
IF 파일 내 책임이 2개 이상 → 분리 고려
IF 테스트/이해가 어려울 정도로 복잡 → 분리 고려
IF 단일 책임이고 응집도가 높음 → 줄 수 무관하게 유지
```

### 금지 패턴

```
# 불필요한 파일 증식
src/utils/helper.ts
src/utils/helper-v2.ts      # FORBIDDEN
src/utils/helper-new.ts     # FORBIDDEN
src/utils/helper-final.ts   # FORBIDDEN

# 올바른 방식: 기존 파일 지속 개선
src/utils/helper.ts          # 계속 수정
```

---

## Rule FM-2: Root File Whitelist (루트 파일 화이트리스트)

**Priority: P0 (ABSOLUTE)**

프로젝트 루트에는 화이트리스트에 포함된 파일만 생성할 수 있다.

### 허용되는 루트 파일 (완전한 목록)

| 카테고리 | 파일 |
|----------|------|
| **패키지** | `package.json`, `package-lock.json` |
| **TypeScript** | `tsconfig.json`, `tsconfig.*.json` |
| **빌드** | `vite.config.ts`, `next.config.js`, `webpack.config.*` |
| **린트/포맷** | `eslint.config.*`, `.prettierrc`, `.editorconfig` |
| **Git** | `.gitignore`, `.gitattributes` |
| **환경** | `.env.example` (`.env`는 .gitignore) |
| **문서** | `README.md` (1개만), `LICENSE`, `CLAUDE.md` |
| **CLI 규칙** | `AGENTS.md`, `GEMINI.md`, `ROUTES.md` (AI CLI 규칙 파일) |
| **컨테이너** | `Dockerfile`, `docker-compose.yml` |
| **CI/CD** | `.github/` 디렉토리 |
| **Tailwind** | `tailwind.config.*`, `postcss.config.*` |
| **기타 설정** | `*.config.js`, `*.config.ts`, `*.config.mjs` |

### 루트 생성 금지 파일

```
PLAN.md, NOTES.md, TODO.md, IMPLEMENTATION.md   # → docs/
test.js, debug.log, temp.txt                      # → .gitignore 또는 삭제
utils.ts, helpers.ts                              # → src/utils/ 또는 src/lib/
data.json, fixtures.json                          # → src/data/ 또는 tests/fixtures/
```

---

## Rule FM-3: No Auto-Generated .md (문서 자동 생성 금지)

**Priority: P0 (ABSOLUTE)**

AI는 사용자의 명시적 요청 없이 .md 문서 파일을 생성하지 않는다.

### 금지 행동

| # | 금지 | 설명 |
|---|------|------|
| FM-3a | 작업 계획 문서 자동 생성 | `PLAN.md`, `IMPLEMENTATION.md` 등 |
| FM-3b | README 자동 갱신 | 코드 변경 시 README를 자동으로 수정 |
| FM-3c | 문서 루트 배치 | 문서를 프로젝트 루트에 생성 |

### 허용 조건

| 조건 | 예시 |
|------|------|
| 사용자 명시 요청 | "README 작성해줘", "API 문서화해줘" |
| PDCA 워크플로 | `/pdca plan`, `/pdca design` 등 명시적 실행 |
| CI/자동화 도구 | CHANGELOG 자동 생성 (코드 기반 단일 소스) |

### 문서 배치 규칙 (생성 시)

```
docs/
├── 01-plan/          # 계획 문서
├── 02-design/        # 설계 문서
├── 03-analysis/      # 분석/갭 분석
└── 04-report/        # 완료 리포트

.nco-workspace/docs/  # NCO 프로젝트 문서
```

---

## Rule FM-4: Temporary & Config File Isolation (임시/설정 파일 격리)

**Priority: P1 (HIGH)**

임시 파일과 민감 설정은 격리하고 버전 관리에서 제외한다.

### 파일 분류 및 관리

| 유형 | 위치 | Git 추적 | TTL |
|------|------|----------|-----|
| **임시/캐시** | `.cache/`, `tmp/`, `node_modules/` | X | 세션 종료 시 삭제 |
| **빌드 산출물** | `dist/`, `build/` | X | 빌드마다 재생성 |
| **로컬 설정** | `.env.local`, `.env.development.local` | X | 영구 (로컬) |
| **민감 정보** | `.env` (시크릿 포함) | X | 시크릿 스토어 관리 |
| **공유 설정 템플릿** | `.env.example` | O | 영구 |
| **IDE 설정** | `.vscode/settings.json` | 선택 | 영구 |

### 민감 정보 규칙

```
NEVER commit:
  .env (실제 시크릿)
  credentials.json
  *.key, *.pem

ALWAYS commit:
  .env.example (시크릿 값 없이 키만)
```

---

## Rule FM-5: Directory Placement (디렉토리별 배치 규칙)

**Priority: P1 (HIGH)**

모든 파일은 용도에 맞는 디렉토리에 배치한다.

### 프로젝트 구조 매핑

| 파일 유형 | 배치 디렉토리 | 예시 |
|-----------|--------------|------|
| React 컴포넌트 | `src/components/` | `Button.tsx`, `Modal.tsx` |
| 페이지 | `src/pages/` | `DashboardPage.tsx` |
| 커스텀 훅 | `src/hooks/` | `useVibeProject.ts` |
| 유틸리티/라이브러리 | `src/lib/` | `nco-client.ts`, `utils.ts` |
| 타입 정의 | `src/types/` | `chat.ts`, `ai-provider.ts` |
| 상태 관리 | `src/stores/` | `chat-store.ts` |
| Vite 플러그인 | `plugins/` | `vite-chat-plugin.ts` |
| 유닛 테스트 | `src/**/__tests__/` (co-located) | `nco-client.test.ts` |
| E2E 테스트 | `tests/e2e/` | `dashboard.spec.ts` |
| 스크립트 | `scripts/` | `nco-mesh-client.sh` |
| 문서 | `docs/` 또는 `.nco-workspace/docs/` | 설계서, 가이드 |
| NCO 규칙 | `.nco-rules/` | 이 파일 |
| Claude 설정 | `.claude/` | hooks, commands |

### 생성 전 체크리스트

```
1. [ ] 대상 디렉토리에 유사 파일이 있는가? → 있으면 수정 우선
2. [ ] 파일이 올바른 디렉토리에 배치되는가? → 위 매핑 참조
3. [ ] 루트에 생성하려는 경우 화이트리스트에 있는가? → FM-2 확인
4. [ ] .md 파일인 경우 사용자가 명시 요청했는가? → FM-3 확인
5. [ ] 민감 정보를 포함하는가? → FM-4 확인
```

---

## Rule FM-6: Pre-Creation Search (생성 전 검색 의무)

**Priority: P0 (ABSOLUTE)**

새 파일을 생성하기 전에 반드시 기존 파일을 검색한다.

### 검색 절차

```
1. Glob: 대상 디렉토리에서 유사 이름 파일 검색
2. Grep: 유사 기능/책임을 가진 코드 검색
3. 판단: 기존 파일에 추가 가능하면 → 수정
         기존 파일이 없거나 책임이 다르면 → 생성
```

### 검색 범위

| 검색 대상 | 범위 |
|-----------|------|
| 컴포넌트 | `src/components/` 전체 |
| 훅 | `src/hooks/` 전체 |
| 유틸리티 | `src/lib/` 전체 |
| 타입 | `src/types/` 전체 |
| 플러그인 | `plugins/` 전체 |

---

## Quick Reference

| Rule | 요약 | Priority |
|------|------|----------|
| FM-1 | Edit > Create (수정 우선) | P0 |
| FM-2 | Root Whitelist (루트 화이트리스트) | P0 |
| FM-3 | No Auto .md (문서 자동 생성 금지) | P0 |
| FM-4 | Temp/Config Isolation (임시/설정 격리) | P1 |
| FM-5 | Directory Placement (디렉토리 배치) | P1 |
| FM-6 | Pre-Creation Search (생성 전 검색) | P0 |

---

## Appendix: Discussion Source

- **Discussion ID:** `a493f079-f20c-45af-b055-bad2d66a6e67`
- **Participants:** gemini, gemini-api, ollama, claude-code, copilot, cursor-agent, aider, opencode
- **Rounds:** 3
- **Total Responses:** 24
- **Date:** 2026-02-01
- **API:** `GET http://localhost:6200/api/chat/discussion/a493f079-f20c-45af-b055-bad2d66a6e67`
