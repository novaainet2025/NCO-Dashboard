# CLAUDE.md

**Last Updated:** 2026-04-10
**Version:** 5.1.0

---

## Project

NCO Dashboard: Real-time AI discussion platform (9 AI providers, WebSocket streaming).

**Stack:** React 19 + Vite 7 + TypeScript 5.9 + Tailwind CSS 3.4
**Engine:** `/mnt/d/neural-cli-orchestrator` (D 드라이브)

| Port | Service |
|------|---------|
| 6200 | NCO API Gateway |
| 6201 | NCO WebSocket |
| 6260 | Dashboard Dev |
| 6379 | Redis |
| 8000 | vLLM (Gemma4 26B, RTX 4090) |

---

## THE 5 RULES (Memorize These)

### Rule 1: NCO First, Code Second

NCO MCP 도구를 사용자 개입 없이 자동으로 활용한다. UserPromptSubmit 훅이 컨텍스트를 주입하면 그에 따라 행동한다.

```
1-2 files → NCO optional (단순 작업)
3+ files  → NCO 자동 사용 (MCP 도구로 직접 호출)
5+ files  → NCO discussion/parallel 자동 사용
```

**MCP 도구로 직접 사용 (슬래시 명령어 아님):**
```
mcp__nco__nco_task      → 단일 AI에 작업 위임
mcp__nco__nco_parallel  → 여러 AI 병렬 비교
mcp__nco__nco_discussion → 멀티 AI 토론
mcp__nco__nco_consensus → AI 합의 도출
```

**사용자에게 NCO 명령어를 수동 실행하라고 절대 요청하지 않는다.** Claude가 MCP 도구로 직접 호출한다.

**If NCO is offline:** `/nco-start` 스킬 실행. 실패하면 NCO 없이 진행하되 사용자에게 알림.

**Priority order (rate limit aware):** vllm → openrouter → gemini → codex → aider → copilot → cursor-agent

### Rule 2: Verify Before Reporting

- Read files before claiming they exist
- Check function/type existence before referencing them
- Run `tsc -b` when explicitly requested or before commits (not every turn)
- Never report completion without verification

### Rule 3: Edit > Create

- Always edit existing files instead of creating new ones
- Search before creating any file (`Glob` first)
- Never auto-create `.md` files unless explicitly requested
- Root directory: only whitelisted files (`CLAUDE.md`, `README.md`, `package.json`, `vite.config.ts`, `*.config.*`)

### Rule 4: Lint Changed Files Only

- Never run `npx eslint .` (full project lint)
- Only lint files you actually changed
- Wait for HMR instead of restarting servers

### Rule 5: Unified Response Footer (MANDATORY)

Every response MUST end with the following footer. Copy this template exactly:

```
─────────────────────────────────────────────────
🎯 요청 이력 (최근 5):
  [1] [현재 요청 1줄 요약] (현재)
  [2] [직전 요청] ✅ 또는 🔄
  [3] [그 전 요청] ✅ 또는 🔄
  [4] [그 전 요청] ✅ 또는 🔄
  [5] [그 전 요청] ✅ 또는 🔄
📍 [현재 진행 상태 요약] | 🔧 Tools: Read(n), Edit(n), Bash(n) | NCO: [사용 명령어 또는 미사용]
─────────────────────────────────────────────────
📋 다음 작업
▶ 순차  [1] [작업A] → [2] [작업B]
▶ 병렬  [3] [작업C] ∥ [4] [작업D]
▶ NCO   [5] /nco-명령어 <AI> "프롬프트" ← 추천
[0] 자유 입력
─────────────────────────────────────────────────
```

**Footer Rules (절대 규칙 - 예외 없음):**
- 2개 블록 필수 (이력+상태 / 다음 작업). 생략 불가.
- 요청 이력: 최근 5개, 역순 (최신=[1]), ✅=완료 🔄=진행중.
- 다음 작업: [1]=추천, [0]=자유 입력. 숫자만 입력 시 즉시 실행.

**NCO 명령 선택 알고리즘 (내부 판단 기준):**

| 조건 | 명령 |
|------|------|
| 브로드캐스트 필요 | `/nco-broadcast` |
| 여러 단계 장기 작업 | `/nco-agent` |
| 아키텍처 영향 or 5+ files, 멀티AI 필요 | `/nco-discussion` |
| 아키텍처 영향 or 5+ files, 단일 결론 | `/nco-consensus` |
| 3+ files, 비교 필요 | `/nco-parallel` |
| 3+ files, 단일 위임 | `/nco-task` |
| 단순 QnA or 0-2 files | `/nco-task` |

**AI Provider 우선순위:** vllm → openrouter → gemini → codex → aider → copilot → cursor-agent
(사용자가 명시적으로 지정하면 그것 우선)

---

## Architecture

```
Dashboard → Vite Proxy → NCO Gateway (6200) → BullMQ → AI CLI
         ↘ WebSocket → NCO WS (6201) → Real-time streaming
```

**9 AI Providers:** claude-code, opencode, gemini, codex, aider, cursor-agent, copilot, openrouter, vllm

**Worker Concurrency (per AI):**

| AI | Concurrency | Rate Limit | 이유 |
|----|-------------|------------|------|
| **vllm** | **1** (순차) | 5/분 | 로컬 GPU (RTX 4090 24GB), Gemma4 26B NVFP4 |
| **openrouter** | **2** (병렬) | 10/분 | 무료 tier, 18개 키 롤링 |
| 나머지 7개 | **4** (병렬) | 20/분 | CLI/API 기반 |

> 설정 파일: `/mnt/d/neural-cli-orchestrator/config/ai-providers.json`

**Key Files:**

| Purpose | Location |
|---------|----------|
| NCO API client | `src/lib/nco-client.ts` |
| WebSocket client | `src/lib/nco-websocket.ts` |
| Chat store | `src/stores/chat-store.ts` |
| Constants | `src/lib/constants.ts` |

**Path Alias:** `@/*` → `./src/*`

**Safe to modify:** `src/hooks/`, `src/lib/`, `src/types/`, `src/components/`, `src/pages/`, `src/stores/`
**Protected:** `src/core/fixed/` (use plugins instead)

---

## Commands

```bash
npm run dev                          # Dev server (localhost:6260)
npm run build                        # Production build
tsc -b                               # Type check
npm run nco:start                    # Start NCO full stack
npm run nco:stop                     # Stop all
curl -s localhost:6200/health | jq . # Health check
```

**NCO Slash Commands (most used):**

| Command | When to use |
|---------|-------------|
| `/nco-discussion "topic"` | Multi-AI discussion (DEFAULT for complex tasks) |
| `/nco-parallel "task"` | Compare multiple AI responses |
| `/nco-task <ai> "prompt"` | Delegate to single AI |
| `/nco-consensus "topic"` | Need AI agreement on decision |
| `/nco-status` | Check system health |
| `/nco-start` | Start NCO if offline |

---

## Hooks (Non-blocking)

| Hook | Purpose | Behavior |
|------|---------|----------|
| **Stop** | 세션 상태 기록 (변경 파일 수, NCO 사용 여부) | 기록만, 차단 없음 |
| **UserPromptSubmit** | NCO 컨텍스트 주입 (상태 + 사용 권장) | 컨텍스트 주입, 차단 없음 |
| **SessionStart** | Git status, 세션 초기화 | 정보성 |

**핵심:** 모든 훅은 `exit 0`으로 끝남. `exit 2` (차단) 절대 사용 안 함.

---

## Detailed Rules (load on demand)

Full documentation in `.nco-rules/` directory. Load with `/nco-tier1`, `/nco-tier2`, `/nco-tier3`.
Complete guide: `docs/NCO-COMPLETE-GUIDE.md`
