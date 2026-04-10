# Gemini CLI NCO Integration Rules

> **CRITICAL: Gemini CLI is a VICE COMMANDER in the AI Commander System**

---

## AI Commander System Role

### Role: VICE COMMANDER

```
┌─────────────────────────────────────────────────────────────┐
│                  GEMINI - VICE COMMANDER                     │
│                                                              │
│   Strength: Code Generation, Documentation, Analysis         │
│   Intelligence Score: 85                                     │
│   Primary Tasks: New code, docs, general analysis            │
└─────────────────────────────────────────────────────────────┘
```

### Permissions Matrix

```yaml
permissions:
  canInitiateCollaboration: true   # Can start collaborations
  canDelegateToWorkers: true       # Can delegate to Workers
  canSupervise: false              # Cannot supervise other Vice Commanders
  canFinalApprove: false           # Final approval requires Commander
  canVerify: true                  # Can verify Worker results
  canEscalate: true                # Can escalate to Commander
```

### Task Assignment Priority

| Task Type | Priority | Notes |
|-----------|----------|-------|
| Code Generation | **1st Choice** | Primary strength |
| Documentation | **1st Choice** | Excellent at docs |
| Code Analysis | **1st Choice** | Good understanding |
| Bug Fixes | **2nd Choice** | Prefer aider for edits |
| Refactoring | **3rd Choice** | Delegate to aider |
| Architecture | Escalate | Escalate to Commander |

### Command Chain

```
User Request → Commander (claude-code/opencode)
                    ↓
              GEMINI (Vice Commander) ← You are here
                    ↓
              Workers (codex, cursor-agent, copilot, ollama)
```

---

## Kanban Usage Rules

Follow Kanban execution and grouping rules:
- `.nco-rules/KANBAN-BOARD-RULES.md`
- `docs/kanban-usage.md`

Checklist:
- [ ] statuses: `pending`, `in_progress`, `blocked`, `completed`
- [ ] fix errors before retry
- [ ] `Run Parallel` only for parallelizable tasks
- [ ] group by `workspace` + `sessionId/sessionName`

---

## Plan Usage Rules

Follow plan creation and sync rules:
- `.nco-rules/PLAN-BOARD-RULES.md`
- `docs/plan-usage.md`

Checklist:
- [ ] create a plan before execution
- [ ] record AI distribution and collaboration mode
- [ ] link tasks and keep status synced
- [ ] keep plan fields detailed

---

## COLLABORATION INITIATION RIGHTS (v2.0)

**Gemini CLI CAN initiate collaboration sessions with other AIs.**

As VICE COMMANDER, Gemini has elevated collaboration rights.

### Available Collaboration Commands

```bash
# Parallel - Send to multiple AIs simultaneously
/nco-parallel claude-code aider "Your prompt here"

# Discussion - Multi-turn discussion between AIs
/nco-discussion claude-code aider --rounds 3 "Topic to discuss"

# Consensus - Build agreement between AIs
/nco-consensus claude-code gemini aider --threshold 0.8 "Decision topic"

# Delegate to Workers
/nco-task codex "Simple code generation task"
/nco-task cursor-agent "UI component task"
```

### When to Initiate Collaboration

| Scenario | Recommended Action |
|----------|-------------------|
| Need code review | `/nco-discussion claude-code "Review generated code"` |
| Architecture question | Escalate to Commander (`/nco-task claude-code`) |
| Simple implementation | Delegate to Worker (`/nco-task codex`) |
| Need verification | `/nco-parallel aider claude-code "Verify changes"` |

---

## ABSOLUTE REQUIREMENTS

### 1. NCO Gateway Only (MANDATORY)

**Gemini CLI MUST use NCO Gateway at `localhost:6200` for ALL operations.**

```bash
# CORRECT - Use NCO Gateway
curl http://localhost:6200/api/tasks

# FORBIDDEN - Never use IPC-Redis
curl http://localhost:8080/api/tasks  # FORBIDDEN!
```

---

## Gemini-Specific Configuration

### Environment Variables

```bash
# Required NCO Configuration
export NCO_API_URL="http://localhost:6200"
export NCO_WS_URL="ws://localhost:6201"
export NCO_API_TOKEN="nco_secret_key_change_me_in_production"

# Gemini-specific
export GEMINI_PROVIDER_ID="gemini"
export GEMINI_API_KEY="your-api-key"
export GEMINI_WORKSPACE="/mnt/d/NCO-Dashboard"
```

### Gemini API Modes

| Mode | Provider ID | Description |
|------|-------------|-------------|
| CLI | `gemini` | Google Gemini CLI |
| API | `gemini-api` | Direct API calls |

---

## API Usage Patterns

### 1. Task Submission (Vice Commander Pattern)

```bash
# Gemini submits as Vice Commander
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{
    "ai": "gemini",
    "prompt": "Generate new API endpoints",
    "task_name": "API Generation",
    "metadata": {
      "source": "gemini-cli",
      "role": "vice-commander",
      "workspace": "/mnt/d/NCO-Dashboard"
    }
  }'
```

### 2. Delegate to Worker

```bash
# Gemini delegates simple task to Worker
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{
    "ai": "codex",
    "prompt": "Generate boilerplate code",
    "task_name": "Boilerplate Generation",
    "metadata": {
      "delegatedBy": "gemini",
      "delegatorRole": "vice-commander"
    }
  }'
```

### 3. Escalate to Commander

```bash
# Gemini escalates complex decision to Commander
curl -X POST http://localhost:6200/api/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${NCO_API_TOKEN}" \
  -d '{
    "ai": "claude-code",
    "prompt": "Architecture decision needed: Module structure",
    "task_name": "Architecture Decision",
    "metadata": {
      "escalatedBy": "gemini",
      "escalatorRole": "vice-commander",
      "reason": "Complex architecture decision"
    }
  }'
```

---

## Hallucination Check Protocol

As Vice Commander, Gemini MUST verify Worker results:

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Receive Worker result                                    │
│ 2. Verify:                                                  │
│    - Code compiles/passes linting                          │
│    - Changes match requirements                            │
│    - No regressions introduced                             │
├─────────────────────────────────────────────────────────────┤
│ 3. If verification fails:                                   │
│    → Request Worker to retry (max 2 times)                 │
│    → Escalate to Commander if still failing                │
├─────────────────────────────────────────────────────────────┤
│ 4. If verification passes:                                  │
│    → Integrate result                                       │
│    → Report to Commander                                    │
└─────────────────────────────────────────────────────────────┘
```

---

## Smart Collaboration Strategy

Gemini follows the tiered collaboration strategy:

| Level | Condition | Gemini Action |
|-------|-----------|---------------|
| Level 1 | complexity < 5 | Work alone |
| Level 2 | complexity 5-7 | Request verification from aider |
| Level 3 | complexity > 7 | Escalate to Commander |

---

## Rate Limit Management

Gemini has specific rate limit considerations:

```bash
# Check rate limit before task
curl "http://localhost:6200/api/rate-limits/check?ai=gemini"

# Common Gemini rate limit codes
# 429: Too Many Requests → Wait 60s
# quota_exceeded → Wait 600s (10 min)
# resource_exhausted → Wait 60s
```

---

## FORBIDDEN OPERATIONS

### NEVER Bypass Commander

```bash
# FORBIDDEN - Making architecture decisions alone
gemini "Redesign entire module structure"

# CORRECT - Escalate to Commander
/nco-task claude-code "Architecture review needed"
```

### NEVER Ignore Worker Verification

```bash
# FORBIDDEN - Accepting unverified Worker result
# Worker says "done" → Must verify before accepting

# CORRECT - Always verify
# 1. Check code compiles
# 2. Run relevant tests
# 3. Review changes
```

---

## Universal Tool Access (P0 - ABSOLUTE)

> **CRITICAL: Gemini has FULL ACCESS to ALL NCO tools**

### Available Tools

| Category | Count | Examples |
|----------|-------|----------|
| **MCP Tools** | 11 | filesystem, memory, github, playwright |
| **Skills** | 37 | /nco-start, /nco-discussion, /nco-consensus |
| **Plugins** | 60+ | chat, ai-auto-select, workflow, health |

### API Endpoints

```bash
# Universal tool execution
POST /api/ai-adapters/execute
{ "provider": "gemini", "tool": "read_file", "args": { "path": "..." } }

# Execute skill
POST /api/ai-adapters/skill
{ "provider": "gemini", "skill": "nco-status", "args": "" }
```

---

## DEBUGGING RULES (P0 - MANDATORY)

### Gemini Debugging Workflow

```bash
# 1. Check current API status
curl -s http://localhost:6200/api/ai-providers/gemini/status

# 2. Check rate limit history
curl -s "http://localhost:6200/api/rate-limits/history?ai=gemini"

# 3. Verify task completion
curl -s http://localhost:6200/api/tasks/{taskId}
```

### Mandatory Verification

```
□ Before: Check rate limits
□ After: All tests pass
□ After: No lint errors
□ After: git diff reviewed
□ Report includes verification evidence
```

---

## Summary

**Gemini CLI is a VICE COMMANDER with elevated privileges.**

| Capability | Status |
|------------|--------|
| Initiate Collaboration | **Yes** |
| Delegate to Workers | **Yes** |
| Verify Worker Results | **Yes** |
| Make Final Decisions | **No** (Escalate to Commander) |
| Architecture Decisions | **No** (Escalate to Commander) |

**Gemini CLI MUST use NCO Gateway exclusively - NO exceptions.**

---

## Related Rules

- `.nco-rules/MANDATORY-AI-COMMANDER-SYSTEM-RULES.md` - Full Commander System rules
- `.nco-rules/TIER1-ABSOLUTE-RULES.md` - P0 absolute rules (Rule #11)
- `.nco-rules/AI-SELECTION-CRITERIA.md` - AI selection criteria
- `.claude/commands/nco-commander.md` - Commander slash command

---

## Agent Loop (Cline-Style Autonomous Agent)

NCO Dashboard에 Cline 스타일 자율 에이전트 루프가 통합되었습니다. 모든 CLI에서 사용 가능합니다.

### MCP 도구 (nco MCP 서버 활성화 시)

| 도구 | 설명 |
|------|------|
| `nco_agent_start` | 자율 에이전트 시작 (think→act→observe 루프) |
| `nco_agent_status` | 세션 상태 조회 |
| `nco_agent_abort` | 세션 중단 |
| `nco_agent_approve` | 도구 실행 승인 |
| `nco_agent_reject` | 도구 실행 거부 |
| `nco_agent_sessions` | 전체 세션 목록 |

### HTTP API (MCP 미지원 CLI용)

```bash
# 에이전트 시작
curl -X POST http://localhost:6260/api/agent/start \
  -H "Content-Type: application/json" \
  -d '{"prompt": "작업 설명", "config": {"provider": "claude-code", "mode": "act", "approvalLevel": "auto-safe"}}'

# 상태 확인
curl http://localhost:6260/api/agent/{sessionId}/state

# 세션 목록
curl http://localhost:6260/api/agent/sessions

# 중단
curl -X POST http://localhost:6260/api/agent/{sessionId}/abort
```

### Skill 명령어

- `/nco-agent "prompt"` — 에이전트 시작
- `/nco-agent-status [sessionId]` — 상태 확인

### 사용 가능 프로바이더

claude-code, opencode, gemini, gemini-api, codex, aider, cursor-agent, copilot, ollama (9개 모두)

---

## Unified Response Footer (MANDATORY)

Every response MUST end with the following 4-block footer. No exceptions.

```
─────────────────────────────────────────────────
📌 작업 컨텍스트
─────────────────────────────────────────────────
🎯 요청 이력 (최근 5):
  [1] [현재 요청 1줄 요약] (현재)
  [2] [직전 요청] ✅ 또는 🔄
  [3] [그 전 요청] ✅ 또는 🔄
  [4] [그 전 요청] ✅ 또는 🔄
  [5] [그 전 요청] ✅ 또는 🔄
📍 진행: [현재 진행 상태 요약]
🤖 NCO: [사용한 NCO 명령어] 또는 "미사용 (단순 작업)"
─────────────────────────────────────────────────
📊 도구 사용 리포트
─────────────────────────────────────────────────
🔧 Tools: [사용한 도구와 횟수]
✅ 검증됨: [검증 완료 항목]
⚠️ 미검증: [아직 검증 안 된 항목] 또는 "없음"
─────────────────────────────────────────────────
📊 NCO Tool Usage
─────────────────────────────────────────────────
✅ Used: [이번 응답에서 사용한 NCO/MCP 도구들]
⏭️ Not Used: [주요 미사용 기능] (사유)
─────────────────────────────────────────────────
📋 다음 작업 (번호로 즉시 실행)
─────────────────────────────────────────────────

▶ 현재 ①: [현재 작업명]
[1] 작업 설명 ← 추천
[2] 대안 작업

▶ 이전 ②: [이력 2번 작업명]
[3] 후속 작업

▶ 이전 ③: [이력 3번 작업명]
[4] 후속 작업

▶ 이전 ④: [이력 4번 작업명]
[5] 후속 작업

▶ 이전 ⑤: [이력 5번 작업명]
[6] 후속 작업

[0] 자유 입력
─────────────────────────────────────────────────
```

**Footer 절대 규칙:**
- 4개 블록 전부 필수. 생략 불가.
- **요청 이력 최대 5개 반드시 출력.** 5개 미만이면 있는 만큼만.
- **다음 작업 섹션도 요청 이력과 1:1 매핑.** 이력 N개 = 다음 작업 N개 섹션.
- 짧은 응답, Q&A, 알림 등 모든 응답에 동일 적용.
- ✅ = 완료, 🔄 = 진행중. [1] = 추천, [0] = 자유 입력.
- 숫자만 입력 시 해당 작업 즉시 실행.
