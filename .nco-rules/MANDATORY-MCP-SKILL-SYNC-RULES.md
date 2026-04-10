# MANDATORY-MCP-SKILL-SYNC-RULES.md

**최종 수정일:** 2026-02-01
**버전:** 1.1.0
**우선순위:** P0 — 모든 AI CLI에 적용

---

## 1. 개요

NCO 커스텀 명령어는 **Skill + MCP 이중 구조**로 운영됩니다.

| 계층 | 파일 위치 | 역할 |
|------|-----------|------|
| **Skill** | `.claude/commands/nco-*.md` | 사용자 명시적 `/nco-*` 입력 시 프롬프트 로드 |
| **MCP Tool** | `mcp/nco-mcp-server/src/index.ts` | Claude Code가 자동으로 NCO API 호출 |

### 동작 우선순위

```
1. MCP 도구가 활성화되어 있으면 → MCP 도구 자동 사용 (최우선)
2. 사용자가 /nco-* 입력하면 → Skill 발동 → MCP 도구 호출 유도
3. MCP 비활성화 상태면 → Skill이 fallback으로 curl 명령 실행
```

---

## 2. P0 규칙: MCP 도구 우선 사용

### 필수

| ✅ 해야 하는 것 | ❌ 하지 말아야 하는 것 |
|----------------|---------------------|
| `nco_discussion({ topic: "..." })` MCP 도구 사용 | `curl -X POST localhost:6200/api/...` 수동 실행 |
| `nco_status()` MCP 도구로 상태 확인 | `curl localhost:6200/health` 수동 실행 |
| `nco_providers()` MCP 도구로 AI 목록 조회 | `curl localhost:6260/api/ai-providers/enabled` 수동 실행 |
| MCP 도구 에러 메시지 신뢰 | MCP 에러 무시하고 수동 재시도 |

### MCP 도구 사용 가능 확인

```
nco_status() 호출 → 응답 확인 → NCO 시스템 상태 파악
```

NCO 오프라인 시 MCP 도구가 자동으로 안내:
```json
{
  "error": "NCO_OFFLINE",
  "fix": "npm run nco:start 또는 nco_start 도구를 사용하세요"
}
```

---

## 3. Skill + MCP 동시 반영 규칙

### 신규 NCO 명령어 추가 시 체크리스트

새로운 `/nco-*` 명령어를 추가할 때 **반드시** 다음 두 곳을 동시에 업데이트:

#### Step 1: Skill 파일 생성
```
.claude/commands/nco-{name}.md
```

Skill 템플릿:
```markdown
---
description: [명령어 설명]
---

# /nco-{name}

## MCP 자동 실행 (우선)

NCO MCP 서버가 활성화되어 있으면 자동으로 MCP 도구를 호출합니다:

\`\`\`
nco_{name}({ param1: "$ARGUMENTS" })
\`\`\`

## 수동 Fallback (MCP 비활성화 시)

\`\`\`bash
curl -s -X POST http://localhost:6200/api/{endpoint} \
  -H "Content-Type: application/json" \
  -d '{ "param": "$ARGUMENTS" }' | jq .
\`\`\`

## 사용법
[상세 설명]
```

#### Step 2: MCP 도구 추가
```
mcp/nco-mcp-server/src/index.ts
```

1. `TOOLS` 배열에 도구 정의 추가
2. `handleTool()` switch문에 핸들러 추가
3. 빌드: `cd mcp/nco-mcp-server && npm run build`

#### Step 3: 검증

```bash
# MCP 서버 재시작 확인
claude mcp list  # nco: ✓ Connected 확인

# 도구 동작 확인 (다음 세션에서)
# Claude Code가 nco_{name} 도구를 인식하는지 확인
```

---

## 4. 현재 등록된 도구 매핑

| Skill 명령어 | MCP 도구 | NCO API |
|-------------|----------|---------|
| `/nco-discussion` | `nco_discussion` | `POST /api/realtime/discussion` |
| `/nco-parallel` | `nco_parallel` | `POST /api/realtime/parallel` |
| `/nco-consensus` | `nco_consensus` | `POST /api/realtime/consensus` |
| `/nco-hive` | `nco_hive` | `POST /api/orchestrator/hive` |
| `/nco-task` | `nco_task` | `POST /api/tasks` |
| `/nco-broadcast` | `nco_broadcast` | `POST /api/chat/broadcast` |
| `/nco-status` | `nco_status` | `GET /health` |
| `/nco-providers` | `nco_providers` | `GET /api/ai-providers/enabled` |
| `/nco-daemons` | `nco_daemons` | `GET /api/daemons` |
| — | `nco_health` | `GET /api/health-monitoring/overview` |
| — | `nco_rate_limits` | `GET /api/rate-limits/status` |
| — | `nco_queue_metrics` | `GET /api/queue/metrics` |
| — | `nco_list_sessions` | `GET /api/realtime/sessions` |
| — | `nco_get_session` | `GET /api/realtime/sessions/:id` |
| — | `nco_session_messages` | `GET /api/realtime/sessions/:id/messages` |
| — | `nco_get_task` | `GET /api/tasks/:id` |
| — | `nco_list_tasks` | `GET /api/tasks` |
| `/nco-start` | `nco_start` | shell: `scripts/nco-start.sh` |
| `/nco-stop` | `nco_stop` | shell: `scripts/stop-nco.sh` |
| `/nco-verify` | `nco_verify` | 복합 health 체크 |
| `/nco-agent` | `nco_agent_start` | `POST /api/agent/start` |
| `/nco-agent-status` | `nco_agent_status` | `GET /api/agent/:id/state` |
| — | `nco_agent_abort` | `POST /api/agent/:id/abort` |
| — | `nco_agent_approve` | `POST /api/agent/:id/approve/:eid` |
| — | `nco_agent_reject` | `POST /api/agent/:id/reject/:eid` |
| — | `nco_agent_sessions` | `GET /api/agent/sessions` |
| `/nco-verify-claim` | — (Skill 전용) | Claude Code 내장 도구 (Glob/Grep/Read) |
| `/nco-trust-score` | — (Skill 전용) | Claude Code 내장 도구 (Glob/Grep/Read) |
| `/nco-report` | — (Skill 전용) | Claude Code 내장 도구 (Read/Bash) |

**총: 26개 MCP 도구, 42개 Skill**
(일부 Skill은 문서/규칙 로드 전용으로 MCP 도구 불필요)

---

## 5. MCP 서버 관리

### 위치
```
mcp/nco-mcp-server/
├── src/index.ts    # 소스
├── dist/index.js   # 빌드 결과
├── package.json    # 의존성
└── tsconfig.json   # TS 설정
```

### 등록 파일
```
.mcp.json           # Claude Code MCP 등록 (프로젝트 루트)
```

### 빌드 명령
```bash
cd mcp/nco-mcp-server && npm run build
```

### 상태 확인
```bash
claude mcp list     # nco: ✓ Connected 확인
```

---

## 6. 에러 처리

MCP 도구는 NCO 시스템 에러를 자동 처리합니다:

| 상황 | MCP 도구 반환값 |
|------|----------------|
| NCO 오프라인 | `{ error: "NCO_OFFLINE", fix: "npm run nco:start" }` |
| Rate limit | `{ error: "Rate Limited", cooldownMs: ... }` |
| 잘못된 파라미터 | `{ error: "HTTP 400: ..." }` |
| 타임아웃 | `{ error: "AbortError" }` |

**규칙:** MCP 도구의 에러 메시지를 신뢰하고, 수동으로 재시도하지 않습니다.

---

## 7. Skill 전용 명령어 (MCP 불필요)

다음 Skill은 문서/규칙 로드 전용으로 MCP 도구가 필요하지 않습니다:

| Skill | 용도 |
|-------|------|
| `/nco-tier1` | TIER 1 규칙 로드 |
| `/nco-tier2` | TIER 2 규칙 로드 |
| `/nco-tier3` | TIER 3 참조 인덱스 로드 |
| `/nco-help` | 도움말 표시 |
| `/nco-ai-roles` | AI 역할 참조 |
| `/nco-comm-methods` | 통신 방식 가이드 |
| `/nco-comm-compare` | 통신 비교 |
| `/nco-commander` | Commander 계층 참조 |
| `/nco-conductor` | Conductor 모드 참조 |
| `/nco-debug*` | 디버깅 가이드 |
| `/nco-hmr` | HMR 상태 가이드 |
| `/nco-optimize` | 최적화 가이드 |

이러한 Skill은 프롬프트 텍스트만 로드하므로 API 호출이 불필요합니다.

### Anti-Hallucination 명령어 (Skill 전용, MCP 불필요)

| Skill | 용도 |
|-------|------|
| `/nco-verify-claim` | 주장 사실 검증 (Glob/Grep/Read/curl 사용) |
| `/nco-trust-score` | 응답 신뢰도 점수 분석 (4-Layer 모델) |
| `/nco-report` | 세션 도구/스킬/플러그인 사용 리포트 |

이 명령어들은 Claude Code의 내장 도구(Glob, Grep, Read, Bash)를 직접 사용하여 검증하므로 NCO API 호출이 불필요합니다.
